/**
 * Secure API executor — MAIN PROCESS ONLY.
 * Renderer calls named actions; never sees base URL, paths, or ENTK.
 */
const axios = require('axios');
const { getApiBaseUrl, useViteDevServer } = require('../config.cjs');
const { createPinnedAgent } = require('../certPin.cjs');
const { assertHttpsUrl, attachHttpsOnlyInterceptor } = require('../httpsOnly.cjs');

// Single shared agent so pinned connections can be keep-alive pooled.
const pinnedAgent = createPinnedAgent();
const { encrypt, decrypt } = require('./crypto.cjs');
const { sanitizeBridgePayload, sanitizeToken, isSafeId } = require('./bridgeSanitize.cjs');
const { attachAxiosDevLog } = require('./devHttpLog.cjs');

const REGISTRY_PATH = require.resolve('./registry.cjs');
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
/** Packaged / production: cache once. Dev (`npm run dev`) reloads so new actions apply without restart. */
let cachedRegistry = null;

function getRegistry() {
  const hotReload = useViteDevServer || process.env.SECURE_HOT_REGISTRY === '1';
  if (hotReload) {
    delete require.cache[REGISTRY_PATH];
    cachedRegistry = null;
    return require('./registry.cjs');
  }
  if (!cachedRegistry) {
    cachedRegistry = require('./registry.cjs');
  }
  return cachedRegistry;
}

const CDN_BASE = assertHttpsUrl(
  process.env.MOBILE_CDN_BASE || 'https://d2opi4jisa0j0o.cloudfront.net',
  { label: 'MOBILE_CDN_BASE' },
);

/** Same order/codes as src/constants/clientNames.ts (AS + code for registration URLs). */
const APP_DETAILS = [
  { name: 'Astro Admin', key: 'osGames', code: '01' },
  { name: 'SM Games', key: 'smGames', code: '02' },
  { name: 'SG Games', key: 'sgGames_new', code: '03' },
  { name: 'PS Games', key: 'psGames', code: '04' },
  { name: 'LS Games', key: 'lsGames', code: '05' },
  { name: 'LM Games', key: 'lmGames', code: '06' },
  { name: 'KS Games', key: 'ksGames_new', code: '07' },
  { name: 'AB Games', key: 'abGames', code: '08' },
  { name: 'PM Games', key: 'pmGames', code: '09' },
  { name: 'SB Games', key: 'sbGames', code: '10' },
  { name: 'OM Games', key: 'omGames', code: '11' },
  { name: 'Fairbets Games', key: 'fairbets', code: '12' },
  { name: 'SB247 Games', key: 'sb247', code: '13' },
];

/** Shared axios for API + dialer so one interceptor covers all outbound HTTPS. */
const http = attachHttpsOnlyInterceptor(
  attachAxiosDevLog(
    axios.create({
      maxBodyLength: Infinity,
      timeout: 60000,
      httpsAgent: pinnedAgent,
    }),
    { source: 'secure' },
  ),
);

function apiClient(action) {
  return {
    request: (config) =>
      http.request({
        ...config,
        baseURL: getApiBaseUrl(),
        httpsAgent: pinnedAgent,
        metadata: { ...(config.metadata || {}), action, start: Date.now() },
      }),
    get: (url, config = {}) =>
      http.get(url, {
        ...config,
        baseURL: getApiBaseUrl(),
        httpsAgent: pinnedAgent,
        metadata: { ...(config.metadata || {}), action, start: Date.now() },
      }),
    post: (url, data, config = {}) =>
      http.post(url, data, {
        ...config,
        baseURL: getApiBaseUrl(),
        httpsAgent: pinnedAgent,
        metadata: { ...(config.metadata || {}), action, start: Date.now() },
      }),
  };
}

/**
 * Panel session tokens belong only to the configured panel API origin.
 * Registry actions may call explicitly configured external services, but those
 * services must never receive the panel's Bearer token by accident.
 */
function shouldAttachPanelToken(def) {
  const pathValue = String(def?.path || '');
  if (!/^https?:\/\//i.test(pathValue)) return true;
  try {
    return new URL(pathValue).origin === new URL(getApiBaseUrl()).origin;
  } catch {
    return false;
  }
}

function buildMobileLinks(empCode = '001') {
  return APP_DETAILS.map((item) => {
    const registrationAppName = `AS${item.code}`;
    return {
      name: item.name,
      key: item.key,
      code: item.code,
      registrationAppName,
      // Registration + deposit both use AS{code} path segments
      registrationLink: `${CDN_BASE}/${registrationAppName}/${empCode}`,
      depositLink: `${CDN_BASE}/deposit/${registrationAppName}/${empCode}`,
    };
  });
}

const DIALER_SERVER_MAP = {
  1: 'api2',
  3: 'api',
  // Campaign list serverId values (laxminarayan NewRegisterUsers SERVER_MAP_BY_IP)
  '49.206.26.7': 'api2',
  '3.200': 'api',
  default: 'api',
};
const ALLOWED_DIALER_PREFIXES = new Set(['api', 'api2']);

/**
 * Resolve dialer host (laxminarayan CallingBtn + Users addDialerCalls).
 * Prefer campaign id: K_3001 / 3001 → api.ganesha999.com; 1011 → api2.
 * Fall back to admin/campaign serverId map.
 */
function dialerPrefixFromCampaignId(campaignId) {
  const raw = String(campaignId ?? '').trim();
  if (!raw) return null;
  // K_3001 → 3001; keep leading digits after optional letter prefix
  const stripped = raw.replace(/^[A-Za-z]+_/i, '');
  if (/^3/.test(stripped)) return 'api';
  if (/^1/.test(stripped)) return 'api2';
  return null;
}

function dialerBaseUrl(serverId, campaignId) {
  let prefix = dialerPrefixFromCampaignId(campaignId);
  if (!prefix) {
    const key = String(serverId ?? '').trim();
    prefix = DIALER_SERVER_MAP[key];
    if (!prefix) {
      if (key.startsWith('49.')) prefix = 'api2';
      else if (key.startsWith('3.')) prefix = 'api';
      else if (key.startsWith('1.')) prefix = 'api2';
      else prefix = DIALER_SERVER_MAP.default;
    }
  }
  if (!ALLOWED_DIALER_PREFIXES.has(prefix)) {
    return null;
  }
  return `https://${prefix}.ganesha999.com/API/`;
}

/** Dialer hosts return `{ status: "success", inserted }` (not always `success: true`). */
function isDialerSuccess(data) {
  if (!data || typeof data !== 'object') return false;
  if (data.success === true || data.success === 'true' || data.success === 1) {
    return true;
  }
  const status = String(data.status || '')
    .trim()
    .toLowerCase();
  return status === 'success' || status === 'ok';
}

function dialerResultMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback;
  if (typeof data.message === 'string' && data.message.trim()) return data.message;
  if (isDialerSuccess(data) && data.inserted != null) {
    return `Added to dialer (${data.inserted} inserted)`;
  }
  return fallback;
}

function sanitizeDialerLead(item = {}) {
  return {
    first_name: String(item.first_name || item.client_name || item.name || '').slice(0, 120),
    last_name: String(item.last_name || '').slice(0, 120),
    phone_number: String(item.phone_number || item.mobile || '')
      .replace(/\D/g, '')
      .slice(0, 20),
    city: String(item.city ?? '').slice(0, 80),
    state: String(item.state ?? '').slice(0, 80),
    email: String(item.email || item.clientName || item.app_name || '').slice(0, 120),
    comments: String(item.comments || item.clientName || item.app_name || '').slice(0, 200),
    province: String(item.province || item._id || item.caller_user_id || '').slice(0, 80),
  };
}

function randomDialerListId() {
  // Match laxminarayan NewRegisterUsers: Math.floor(10000 + Math.random() * 90000)
  return Math.floor(10000 + Math.random() * 90000);
}

/**
 * Persist dialer push on admin API before hitting api|api2.ganesha999.com
 * (admin-panel-domains postGaneshaDialerApi).
 */
async function postAddDialerData(body, token) {
  const safeToken = sanitizeToken(token);
  if (!safeToken) {
    return { ok: false, message: 'Auth token missing. Please login again.' };
  }
  try {
    const response = await apiClient('callLogs.addDialerData').post(
      '/SubAdmin/add-dialer-data',
      body,
      {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${safeToken}`,
        },
        timeout: 60000,
      },
    );
    const data = response?.data || {};
    if (data.success === false) {
      return {
        ok: false,
        message: data.message || 'Failed to save dialer data',
        data,
      };
    }
    return { ok: true, data, message: data.message };
  } catch (error) {
    return {
      ok: false,
      message: error?.response?.data?.message || error?.message || 'Failed to save dialer data',
    };
  }
}

async function addToDialer(payload = {}, token = null) {
  const { campaignName, users = [], extensionId = [], adminName = 'ADMIN', serverId } = payload;

  if (!campaignName) {
    return { ok: false, message: 'Campaign Name should not be empty' };
  }
  if (!Array.isArray(users) || users.length === 0) {
    return { ok: false, message: 'No users to add to dialer' };
  }

  const ids = Array.isArray(extensionId) ? extensionId.map(String) : [];
  const numericId = ids.find((val) => /^\d+$/.test(val));
  if (!numericId) {
    return { ok: false, message: 'Dialer extension ID not found for this admin' };
  }

  const leads = users.map((item) => sanitizeDialerLead(item)).filter((l) => l.phone_number);
  if (!leads.length) {
    return { ok: false, message: 'No valid phone numbers to add to dialer' };
  }

  const url = dialerBaseUrl(serverId, campaignName || numericId);
  if (!url) return { ok: false, message: 'Invalid dialer server' };

  const dialerBody = {
    list_id: `9${numericId}`,
    list_name: `${String(adminName).toUpperCase()} BOT CALLING LIST`,
    campaign_id: numericId,
    leads,
  };

  const logged = await postAddDialerData(dialerBody, token);
  if (!logged.ok) return logged;

  try {
    const response = await http.post(url, dialerBody, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 60000,
      metadata: { action: 'users.addToDialer', start: Date.now() },
    });
    const data = response?.data || {};
    if (isDialerSuccess(data)) {
      return {
        ok: true,
        message: dialerResultMessage(data, 'Added to dialer'),
        data,
      };
    }
    return {
      ok: false,
      message: dialerResultMessage(data, 'Failed to add to dialer'),
      data,
    };
  } catch (error) {
    return {
      ok: false,
      message: error?.response?.data?.message || error?.message || 'Failed to add to dialer',
    };
  }
}

async function externalDialerBatch(payload = {}, token = null) {
  const campaignId = String(payload.campaignId || payload.campaign_id || '').trim();
  const { leads = [], serverId } = payload;
  if (!campaignId) {
    return { ok: false, message: 'Campaign Name should not be empty' };
  }
  if (!Array.isArray(leads) || leads.length === 0) {
    return { ok: false, message: 'No selected rows' };
  }

  const safeLeads = leads.map(sanitizeDialerLead).filter((l) => l.phone_number);
  if (!safeLeads.length) {
    return { ok: false, message: 'No valid phone numbers selected' };
  }

  const url = dialerBaseUrl(serverId, campaignId);
  if (!url) return { ok: false, message: 'Invalid dialer server' };

  // Prefer explicit list id; otherwise 5-digit random like web panel.
  const rawListId = payload.listId ?? payload.list_id;
  const listId =
    rawListId != null && String(rawListId).trim() !== ''
      ? Number.parseInt(String(rawListId).replace(/\D/g, '').slice(0, 12), 10) ||
        randomDialerListId()
      : randomDialerListId();

  // Web panel uses campaign display name as list_name.
  const listName = String(payload.listName || payload.list_name || campaignId).slice(0, 120);

  const dialerBody = {
    list_id: listId,
    list_name: listName,
    campaign_id: campaignId.slice(0, 64),
    leads: safeLeads,
  };

  const logged = await postAddDialerData(dialerBody, token);
  if (!logged.ok) return logged;

  try {
    const response = await http.post(url, dialerBody, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 60000,
      metadata: { action: 'callLogs.externalDialerBatch', start: Date.now() },
    });
    const data = response?.data || {};
    if (isDialerSuccess(data)) {
      return {
        ok: true,
        message: dialerResultMessage(
          data,
          `${data.inserted ?? safeLeads.length} inserted successfully.`,
        ),
        data: {
          ...(data && typeof data === 'object' ? data : {}),
          list_id: listId,
          campaign_id: campaignId.slice(0, 64),
        },
      };
    }
    return {
      ok: false,
      message: dialerResultMessage(data, 'Dialer call failed'),
      data,
    };
  } catch (error) {
    return {
      ok: false,
      message: error?.response?.data?.message || error?.message || 'Dialer call failed',
    };
  }
}

async function externalDialerSingle(payload = {}, token = null) {
  const { details = {}, extensionId = [], adminName = 'ADMIN', serverId } = payload;
  const ids = Array.isArray(extensionId)
    ? extensionId.map((v) => String(v ?? '').trim()).filter(Boolean)
    : typeof extensionId === 'string' && String(extensionId).trim()
      ? [String(extensionId).trim()]
      : [];

  // Prefer alphanumeric login campaign (K_1009); else pure numeric.
  // list_id = 90 + digits (e.g. K_1009 → 901009).
  const HAS_LETTER_AND_DIGIT = /^(?=.*[A-Za-z])(?=.*\d).+$/;
  const alpha = ids.find((val) => HAS_LETTER_AND_DIGIT.test(val));
  const numericOnly = ids.find((val) => /^\d+$/.test(val));
  const campaignId = alpha || numericOnly || '';
  const numericPart = (alpha || '').replace(/\D/g, '') || numericOnly || '';
  if (!campaignId || !numericPart) {
    return { ok: false, message: 'Dialer extension ID not found for this admin' };
  }

  // 3xxx → api.ganesha999.com; 1xxx → api2.ganesha999.com
  const url = dialerBaseUrl(serverId, campaignId);
  if (!url) return { ok: false, message: 'Invalid dialer server' };

  const dialerBody = {
    list_id: `90${numericPart}`,
    list_name: `${String(adminName).toUpperCase()} BOT CALLING LIST`,
    campaign_id: campaignId,
    leads: [
      sanitizeDialerLead({
        first_name: details?.client_name,
        phone_number: details?.phone_number,
        city: details?.city,
        state: details?.state,
        email: details?.clientName || details?.app_name,
        comments: details?.clientName || details?.app_name,
        province: details?.caller_user_id,
      }),
    ],
  };

  const logged = await postAddDialerData(dialerBody, token);
  if (!logged.ok) return logged;

  try {
    const response = await http.post(url, dialerBody, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 60000,
      metadata: { action: 'callLogs.externalDialerSingle', start: Date.now() },
    });
    const data = response?.data || {};
    return {
      ok: isDialerSuccess(data) || data.success !== false,
      message: dialerResultMessage(data, 'Connected to dialer'),
      data,
    };
  } catch (error) {
    return {
      ok: false,
      message: error?.response?.data?.message || error?.message || 'Connect dialer failed',
    };
  }
}

async function processCallSummary(payload = {}) {
  const callSid = payload.call_sid || payload.callSid;
  if (!isSafeId(String(callSid || ''), { min: 8, max: 128 })) {
    return { ok: false, message: 'Invalid call_sid' };
  }

  try {
    const response = await http.post(
      'https://helper.callingbot.live/process-call',
      { call_sid: callSid },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 60000,
        metadata: { action: 'callLogs.processCall', start: Date.now() },
      },
    );
    const data = response?.data || {};
    if (data.status === 'failed') {
      return { ok: false, message: data.message || 'Analysis failed', data };
    }
    return { ok: true, data, message: data.message };
  } catch (error) {
    return {
      ok: false,
      message: error?.response?.data?.message || 'Analysis is in progress.',
    };
  }
}

async function listIncomingBotCalls(payload = {}) {
  const since = String(payload.since || '').slice(0, 64);
  if (!since) {
    return { ok: false, message: 'since date is required' };
  }
  const until = String(payload.until || '').slice(0, 64);
  try {
    const params = until ? { since, until } : { since };
    const response = await http.get('https://helper.callingbot.live/incoming-calls', {
      params,
      timeout: 60000,
      metadata: { action: 'incomingBot.list', start: Date.now() },
    });
    const data = response?.data || {};
    return { ok: true, data, message: data.message };
  } catch (error) {
    return {
      ok: false,
      message: error?.response?.data?.message || error?.message || 'Failed to load incoming calls',
    };
  }
}

async function uploadDiallerData(payload = {}, token = null) {
  const { fileBase64, fileName, dateOfData, uploadedBy } = payload;
  if (!fileBase64 || !fileName) {
    return { ok: false, message: 'Please select a CSV file first' };
  }
  if (!dateOfData) {
    return { ok: false, message: 'Please select date' };
  }
  const safeName = String(fileName)
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .slice(0, 120);
  if (!/\.csv$/i.test(safeName)) {
    return { ok: false, message: 'Only CSV uploads are allowed' };
  }

  try {
    const buffer = Buffer.from(String(fileBase64), 'base64');
    if (buffer.length > MAX_UPLOAD_BYTES) {
      return { ok: false, message: 'Upload exceeds 5MB limit' };
    }
    const blob = new Blob([buffer], { type: 'text/csv' });
    const form = new FormData();
    form.append('file', blob, safeName);
    form.append('dateOfData', String(dateOfData).slice(0, 32));
    form.append(
      'uploadedBy',
      typeof uploadedBy === 'string'
        ? uploadedBy.slice(0, 500)
        : JSON.stringify(uploadedBy || {}).slice(0, 2000),
    );

    const response = await apiClient('caller.uploadDiallerData').post(
      '/SubAdmin/upload-dialler-data',
      form,
      {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        maxBodyLength: Infinity,
      },
    );

    return {
      ok: true,
      success: response.data?.success !== false,
      message: response.data?.message,
      data: response.data?.data ?? response.data,
    };
  } catch (error) {
    return {
      ok: false,
      message: error?.response?.data?.message || error?.message || 'Upload failed',
      status: error?.response?.status,
    };
  }
}

const MAX_BANNER_VIDEO_BYTES = 50 * 1024 * 1024;
const BANNER_VIDEO_TYPES = new Set(['tutorialVideo', 'howToDepositVideo']);
const MAX_LLM_VOICE_BYTES = 10 * 1024 * 1024;

async function uploadBannerVideo(payload = {}, token = null) {
  const { videoBase64, fileName, videoType, mimeType } = payload;
  if (!videoBase64 || !fileName) {
    return { ok: false, message: 'Please select a video file first' };
  }
  const type = String(videoType || '').trim();
  if (!BANNER_VIDEO_TYPES.has(type)) {
    return { ok: false, message: 'Please select a valid video type' };
  }
  const safeName = String(fileName)
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .slice(0, 120);
  if (!/\.(mp4|webm|mov|m4v|avi)$/i.test(safeName)) {
    return { ok: false, message: 'Only video uploads are allowed (mp4, webm, mov, m4v, avi)' };
  }

  try {
    const raw = String(videoBase64).includes(',')
      ? String(videoBase64).split(',').pop()
      : String(videoBase64);
    const buffer = Buffer.from(raw, 'base64');
    if (buffer.length > MAX_BANNER_VIDEO_BYTES) {
      return { ok: false, message: 'Video exceeds 50MB limit' };
    }
    const blob = new Blob([buffer], {
      type: String(mimeType || 'video/mp4').slice(0, 80),
    });
    const form = new FormData();
    form.append('File_Name', 'tutorialVideo');
    form.append('video', blob, safeName);
    form.append('category', 'others');
    form.append('deepLink', 'true');
    form.append('gameName', 'NA');
    form.append('iframeUrlMob', 'NA');
    form.append('mobileOptions', '');
    form.append('mobileRouter', '');
    form.append('type', type);
    form.append('iframeUrl', 'NA');

    const response = await apiClient('ops.bannersUploadVideo').post(
      '/bannerGames/upload_video',
      form,
      {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        maxBodyLength: Infinity,
      },
    );

    let data = response.data?.data ?? response.data;
    if (typeof data === 'string') {
      try {
        data = decrypt(data);
      } catch {
        /* leave as-is */
      }
    }

    return {
      ok: true,
      success: response.data?.success !== false,
      message: response.data?.message || 'Tutorial video uploaded successfully',
      data,
    };
  } catch (error) {
    return {
      ok: false,
      message: error?.response?.data?.message || error?.message || 'Video upload failed',
      status: error?.response?.status,
    };
  }
}

/**
 * Admin LLM voice — multipart /llm-chat/send-voice (audio + encrypted history).
 * Renderer sends audioBase64; main encrypts history and posts FormData.
 */
async function uploadLlmVoice(payload = {}, token = null) {
  const { audioBase64, mimeType, fileName, history } = payload;
  if (!audioBase64) {
    return { ok: false, message: 'No audio captured' };
  }
  const safeToken = sanitizeToken(token);
  if (!safeToken) {
    return { ok: false, message: 'Auth token missing. Please login again.' };
  }

  try {
    const raw = String(audioBase64).includes(',')
      ? String(audioBase64).split(',').pop()
      : String(audioBase64);
    const buffer = Buffer.from(raw, 'base64');
    if (!buffer.length) {
      return { ok: false, message: 'No audio captured' };
    }
    if (buffer.length > MAX_LLM_VOICE_BYTES) {
      return { ok: false, message: 'Voice recording exceeds 10MB limit' };
    }

    const mime = String(mimeType || 'audio/webm').slice(0, 80);
    const ext = mime.includes('ogg')
      ? 'ogg'
      : mime.includes('mp4') || mime.includes('m4a')
        ? 'm4a'
        : 'webm';
    const safeName = String(fileName || `voice.${ext}`)
      .replace(/[^A-Za-z0-9._-]/g, '_')
      .slice(0, 120);

    const form = new FormData();
    form.append('audio', new Blob([buffer], { type: mime }), safeName);
    form.append('token', encrypt({ history: Array.isArray(history) ? history : [] }));

    const response = await apiClient('llmChat.sendVoice').post('/llm-chat/send-voice', form, {
      headers: {
        Authorization: `Bearer ${safeToken}`,
      },
      maxBodyLength: Infinity,
      timeout: 180000,
      metadata: { action: 'llmChat.sendVoice', start: Date.now() },
    });

    let data = response.data;
    if (data?.data != null && typeof data.data === 'string') {
      try {
        data = { ...data, data: decrypt(data.data) };
      } catch (err) {
        return {
          ok: false,
          message: err?.message || 'Decrypt failed',
          status: response.status,
        };
      }
    }

    const payloadOut = data?.data?.payload ?? data?.data ?? data?.payload ?? data;

    return {
      ok: true,
      success: data?.success !== false,
      message: typeof data?.message === 'string' ? data.message : undefined,
      data: payloadOut,
      status: response.status,
    };
  } catch (error) {
    return {
      ok: false,
      message: error?.response?.data?.message || error?.message || 'Failed to send voice message',
      status: error?.response?.status,
    };
  }
}

const MAX_BALANCE_IMAGE_BYTES = 10 * 1024 * 1024;
/** Reject oversized base64 before allocating a Buffer (~10MB binary → 4/3 chars). */
const MAX_BALANCE_IMAGE_BASE64_CHARS = Math.ceil((MAX_BALANCE_IMAGE_BYTES * 4) / 3) + 64;
const BALANCE_IMAGE_MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Sniff real image type from magic bytes — do not trust renderer-declared mime alone. */
function sniffBalanceImageMime(buffer) {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

/** Decode a renderer `image` base64 string (plain or `data:...;base64,` prefixed) into a Buffer. */
function decodeBalanceImage(imageBase64, imageMime) {
  if (imageBase64 == null || typeof imageBase64 !== 'string') {
    return { ok: false, message: 'Image data is empty' };
  }
  const claimedMime = String(imageMime || '').trim();
  if (claimedMime && !BALANCE_IMAGE_MIME_TO_EXT[claimedMime]) {
    return { ok: false, message: 'Image must be jpeg, png, or webp' };
  }
  const raw = imageBase64.includes(',') ? imageBase64.split(',').pop() || '' : imageBase64;
  if (!raw || raw.length > MAX_BALANCE_IMAGE_BASE64_CHARS) {
    return {
      ok: false,
      message: raw ? 'Image must be 10MB or less' : 'Image data is empty',
    };
  }
  // Reject obvious non-base64 early to avoid huge Buffer allocations from garbage.
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(raw.slice(0, 256))) {
    return { ok: false, message: 'Image data is invalid' };
  }
  let buffer;
  try {
    buffer = Buffer.from(raw, 'base64');
  } catch {
    return { ok: false, message: 'Image data is invalid' };
  }
  if (!buffer.length) {
    return { ok: false, message: 'Image data is empty' };
  }
  if (buffer.length > MAX_BALANCE_IMAGE_BYTES) {
    return { ok: false, message: 'Image must be 10MB or less' };
  }
  const sniffed = sniffBalanceImageMime(buffer);
  if (!sniffed) {
    return { ok: false, message: 'Image must be jpeg, png, or webp' };
  }
  // If renderer claimed a mime, it must match the sniffed type.
  if (claimedMime && claimedMime !== sniffed) {
    return { ok: false, message: 'Image type does not match file contents' };
  }
  return { ok: true, buffer, mime: sniffed, ext: BALANCE_IMAGE_MIME_TO_EXT[sniffed] };
}

/** Unwrap a Daily Account Report response — mirrors the generic registry decrypt/unwrap step. */
function unwrapDarResponse(responseData) {
  let data = responseData;
  if (data?.data != null && typeof data.data === 'string') {
    try {
      data = { ...data, data: decrypt(data.data) };
    } catch {
      /* backend returned a plain (non-encrypted) string body — keep as-is */
    }
  }
  const payloadOut = data?.data?.payload ?? data?.data ?? data?.payload ?? data;
  return {
    ok: true,
    success: data?.success !== false,
    message: typeof data?.message === 'string' ? data.message : undefined,
    data: payloadOut,
  };
}

/**
 * Daily Account Report — open/close balance create (idempotent per MID+date+type).
 * Renderer sends `image` as base64 (+ `imageMime`) when a screenshot is attached;
 * main builds multipart FormData so the upload never needs a public URL.
 */
function clampDarActor(userId, userName) {
  return {
    userId: String(userId || '').slice(0, 64),
    userName: String(userName || '').slice(0, 120),
  };
}

async function upsertDailyAccountBalance(payload = {}, token = null) {
  const { midId, type, amount, date, remark, image, imageMime, userId, userName } = payload;
  const mid = String(midId || '').trim();
  if (!mid) return { ok: false, message: 'MID is required' };
  if (type !== 'open' && type !== 'close') {
    return { ok: false, message: 'Balance type must be open or close' };
  }
  const amountNum = Number(amount);
  if (!Number.isFinite(amountNum) || amountNum < 0) {
    return { ok: false, message: 'Enter a valid amount' };
  }
  const actor = clampDarActor(userId, userName);
  const safeDate = date ? String(date).slice(0, 32) : '';
  const safeRemark = remark ? String(remark).slice(0, 500) : '';

  try {
    let response;
    if (image) {
      const decoded = decodeBalanceImage(image, imageMime);
      if (!decoded.ok) return { ok: false, message: decoded.message };

      const form = new FormData();
      form.append('image', new Blob([decoded.buffer], { type: decoded.mime }), `balance.${decoded.ext}`);
      form.append('midId', mid);
      form.append('type', type);
      form.append('amount', String(amountNum));
      if (safeDate) form.append('date', safeDate);
      if (safeRemark) form.append('remark', safeRemark);
      form.append('userId', actor.userId);
      form.append('userName', actor.userName);

      response = await apiClient('dailyAccountReport.balances.upsert').post(
        '/midAllotmentDailyBalances',
        form,
        {
          headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          maxBodyLength: MAX_BALANCE_IMAGE_BYTES + 256 * 1024,
        },
      );
    } else {
      response = await apiClient('dailyAccountReport.balances.upsert').post(
        '/midAllotmentDailyBalances',
        {
          midId: mid,
          type,
          amount: amountNum,
          ...(safeDate ? { date: safeDate } : {}),
          ...(safeRemark ? { remark: safeRemark } : {}),
          updatedBy: actor,
          userId: actor.userId,
          userName: actor.userName,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
      );
    }

    return unwrapDarResponse(response.data);
  } catch (error) {
    return {
      ok: false,
      message: error?.response?.data?.message || error?.message || 'Failed to save balance',
      status: error?.response?.status,
    };
  }
}

/**
 * Daily Account Report — create payment / expense entry.
 * Renderer may send `image` as base64 (+ `imageMime`); main rebuilds multipart.
 */
async function createDailyAccountPaymentEntry(payload = {}, token = null) {
  const {
    midId,
    payment,
    withdrawalId,
    remark,
    type,
    category,
    instrument,
    image,
    imageMime,
    userId,
    userName,
  } = payload;
  const mid = String(midId || '').trim();
  if (!mid) return { ok: false, message: 'MID is required' };
  const actor = clampDarActor(userId, userName);
  const safeType = String(type || 'debit').trim() || 'debit';
  const safeCategory = String(category || '').trim();
  const safeInstrument = String(instrument || '').trim();
  const safeWithdrawalId = String(withdrawalId || '').trim();
  const safeRemark = String(remark || '').trim().slice(0, 500);
  const paymentObj =
    payment && typeof payment === 'object' && !Array.isArray(payment) ? payment : null;

  try {
    let response;
    if (image) {
      const decoded = decodeBalanceImage(image, imageMime);
      if (!decoded.ok) return { ok: false, message: decoded.message };

      const form = new FormData();
      form.append('image', new Blob([decoded.buffer], { type: decoded.mime }), `payment.${decoded.ext}`);
      form.append('midId', mid);
      form.append('type', safeType);
      if (safeCategory) form.append('category', safeCategory);
      if (safeInstrument) form.append('instrument', safeInstrument);
      if (safeWithdrawalId) form.append('withdrawalId', safeWithdrawalId);
      if (safeRemark) form.append('remark', safeRemark);
      if (paymentObj) {
        for (const [key, value] of Object.entries(paymentObj)) {
          if (value == null || value === '') continue;
          form.append(key, String(value));
        }
      }
      form.append('userId', actor.userId);
      form.append('userName', actor.userName);

      response = await apiClient('dailyAccountReport.entries.create').post(
        '/midAllotmentEntries',
        form,
        {
          headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          maxBodyLength: MAX_BALANCE_IMAGE_BYTES + 256 * 1024,
        },
      );
    } else {
      response = await apiClient('dailyAccountReport.entries.create').post(
        '/midAllotmentEntries',
        {
          midId: mid,
          type: safeType,
          ...(safeCategory ? { category: safeCategory } : {}),
          ...(safeInstrument ? { instrument: safeInstrument } : {}),
          ...(safeWithdrawalId ? { withdrawalId: safeWithdrawalId } : {}),
          ...(safeRemark ? { remark: safeRemark } : {}),
          ...(paymentObj ? { payment: paymentObj } : {}),
          updatedBy: actor,
          userId: actor.userId,
          userName: actor.userName,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
      );
    }

    return unwrapDarResponse(response.data);
  } catch (error) {
    return {
      ok: false,
      message: error?.response?.data?.message || error?.message || 'Failed to create payment entry',
      status: error?.response?.status,
    };
  }
}

/** Daily Account Report — correct an existing open/close balance row (always multipart; image optional). */
async function correctDailyAccountBalance(payload = {}, token = null) {
  const { _id, amount, remark, image, imageMime, userId, userName } = payload;
  const id = String(_id || '').trim();
  if (!id) return { ok: false, message: 'Balance id is required' };
  const amountNum = Number(amount);
  if (!Number.isFinite(amountNum) || amountNum < 0) {
    return { ok: false, message: 'Enter a valid amount' };
  }
  const safeRemark = String(remark || '').trim().slice(0, 500);
  if (!safeRemark) {
    return { ok: false, message: 'Remark is required for correction' };
  }
  const actor = clampDarActor(userId, userName);

  try {
    const form = new FormData();
    form.append('_id', id);
    form.append('amount', String(amountNum));
    form.append('remark', safeRemark);
    form.append('userId', actor.userId);
    form.append('userName', actor.userName);

    if (image) {
      const decoded = decodeBalanceImage(image, imageMime);
      if (!decoded.ok) return { ok: false, message: decoded.message };
      form.append('image', new Blob([decoded.buffer], { type: decoded.mime }), `balance.${decoded.ext}`);
    }

    const response = await apiClient('dailyAccountReport.balances.correct').post(
      '/midAllotmentDailyBalances/update',
      form,
      {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        maxBodyLength: MAX_BALANCE_IMAGE_BYTES + 256 * 1024,
      },
    );

    return unwrapDarResponse(response.data);
  } catch (error) {
    return {
      ok: false,
      message: error?.response?.data?.message || error?.message || 'Failed to correct balance',
      status: error?.response?.status,
    };
  }
}

const MAX_AUTOMATION_BOT_RECORDING_BYTES = 15 * 1024 * 1024;

/** Auth recording stream for Automation Bot Calls → base64 for renderer playback/download. */
async function fetchAutomationBotRecording(payload = {}, token = null) {
  const id = String(payload?.id || '').trim();
  if (!id) return { ok: false, message: 'Call id missing' };
  if (!isSafeId(id)) return { ok: false, message: 'Invalid call id' };
  try {
    const response = await apiClient('caller.getAutomationBotRecording').get(
      `/SubAdmin/automation-bot-calls/${encodeURIComponent(id)}/recording`,
      {
        headers: {
          Accept: 'audio/*,*/*;q=0.8',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        responseType: 'arraybuffer',
        timeout: 120000,
        maxContentLength: MAX_AUTOMATION_BOT_RECORDING_BYTES,
        maxBodyLength: MAX_AUTOMATION_BOT_RECORDING_BYTES,
      },
    );
    const buf = Buffer.from(response.data || []);
    if (!buf.length) return { ok: false, message: 'Recording is empty' };
    if (buf.length > MAX_AUTOMATION_BOT_RECORDING_BYTES) {
      return { ok: false, message: 'Recording is too large to load in-app' };
    }
    const mimeType = String(response.headers?.['content-type'] || 'audio/mpeg')
      .split(';')[0]
      .trim() || 'audio/mpeg';
    return {
      ok: true,
      data: {
        base64: buf.toString('base64'),
        mimeType,
        byteLength: buf.length,
      },
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error?.response?.data?.message ||
        error?.message ||
        'Failed to load recording',
      status: error?.response?.status,
    };
  }
}

/**
 * @param {string} action - registry key
 * @param {object} payload
 * @param {string|null} token - Bearer token
 */
async function execute(action, payload = {}, token = null) {
  if (typeof action !== 'string' || !/^[a-zA-Z][a-zA-Z0-9._-]{1,80}$/.test(action)) {
    return { ok: false, message: 'Invalid action' };
  }

  const REGISTRY = getRegistry();
  const def = REGISTRY[action];
  if (!def) {
    return { ok: false, message: `Unknown secure action: ${action}` };
  }

  const cleaned = sanitizeBridgePayload(payload);
  if (!cleaned.ok) {
    return { ok: false, message: cleaned.message };
  }
  const safePayload = cleaned.value;
  const safeToken = sanitizeToken(token);

  if (def.type === 'local') {
    if (action === 'mobileApp.getLinks') {
      const empCode =
        String(safePayload?.empCode || '001')
          .replace(/\D/g, '')
          .slice(0, 12) || '001';
      return {
        ok: true,
        data: buildMobileLinks(empCode),
      };
    }
    if (action === 'users.addToDialer') {
      return addToDialer(safePayload, safeToken);
    }
    if (action === 'callLogs.externalDialerBatch') {
      return externalDialerBatch(safePayload, safeToken);
    }
    if (action === 'callLogs.externalDialerSingle') {
      return externalDialerSingle(safePayload, safeToken);
    }
    if (action === 'callLogs.processCall') {
      return processCallSummary(safePayload);
    }
    if (action === 'incomingBot.processCall') {
      return processCallSummary(safePayload);
    }
    if (action === 'incomingBot.list') {
      return listIncomingBotCalls(safePayload);
    }
    if (action === 'caller.uploadDiallerData') {
      return uploadDiallerData(safePayload, safeToken);
    }
    if (action === 'ops.bannersUploadVideo') {
      return uploadBannerVideo(safePayload, safeToken);
    }
    if (action === 'llmChat.sendVoice') {
      return uploadLlmVoice(safePayload, safeToken);
    }
    if (action === 'dailyAccountReport.balances.upsert') {
      return upsertDailyAccountBalance(safePayload, safeToken);
    }
    if (action === 'dailyAccountReport.balances.correct') {
      return correctDailyAccountBalance(safePayload, safeToken);
    }
    if (action === 'dailyAccountReport.entries.create') {
      return createDailyAccountPaymentEntry(safePayload, safeToken);
    }
    if (action === 'caller.getAutomationBotRecording') {
      return fetchAutomationBotRecording(safePayload, safeToken);
    }
    return { ok: false, message: `Unhandled local action: ${action}` };
  }

  try {
    // Optional meta: `_clientName` → HTTP `client-name` header (KYC bank/UPI calls).
    // Stripped from the encrypted/plain body so it never hits the API payload.
    let requestPayload = safePayload;
    let clientNameHeader = '';
    if (
      safePayload &&
      typeof safePayload === 'object' &&
      !Array.isArray(safePayload) &&
      safePayload._clientName != null
    ) {
      const { _clientName, ...rest } = safePayload;
      requestPayload = rest;
      clientNameHeader = String(_clientName || '')
        .trim()
        .toUpperCase();
    }

    // Registry paths may include `{param}` placeholders (e.g. /dialer/call/{callId}).
    let resolvedPath = String(def.path || '');
    if (
      resolvedPath.includes('{') &&
      requestPayload &&
      typeof requestPayload === 'object' &&
      !Array.isArray(requestPayload)
    ) {
      const nextPayload = { ...requestPayload };
      resolvedPath = resolvedPath.replace(/\{(\w+)\}/g, (_match, key) => {
        const value = nextPayload[key];
        delete nextPayload[key];
        return encodeURIComponent(String(value ?? ''));
      });
      requestPayload = nextPayload;
    }

    const method = String(def.method || 'POST').toUpperCase();
    const isGet = method === 'GET';
    const body = def.encryptRequest ? { token: encrypt(requestPayload) } : requestPayload;
    const headers = {
      'Content-Type': 'application/json',
      ...(safeToken && shouldAttachPanelToken(def) ? { Authorization: `Bearer ${safeToken}` } : {}),
      ...(clientNameHeader ? { 'client-name': clientNameHeader } : {}),
      ...(def.headers && typeof def.headers === 'object' ? def.headers : {}),
      // Env override for sportBook xcheck (registry has Laxmi default).
      ...(action === 'dashboard.sportBook' && process.env.XCHECK_HEADER
        ? { xcheck: process.env.XCHECK_HEADER }
        : {}),
      // Env override for Narad Ask bearer (registry has default).
      ...(action === 'gtel.naradAsk' && process.env.NARAD_ASK_TOKEN
        ? {
            Authorization: `Bearer ${String(process.env.NARAD_ASK_TOKEN).trim()}`,
          }
        : {}),
    };

    // Match laxminarayan Live Match calls: dates go in the query string for GET.
    let url = resolvedPath;
    if (isGet) {
      const entries = Object.entries(requestPayload || {}).filter(
        ([, v]) => v != null && String(v).length > 0,
      );
      if (entries.length > 0) {
        const qs = new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
        url = `${resolvedPath}${resolvedPath.includes('?') ? '&' : '?'}${qs}`;
      }
    }

    const response = await apiClient(action).request({
      method,
      url,
      ...(isGet ? {} : { data: body }),
      headers,
      // Per-action override for heavy reports (e.g. Funds payin MID dump).
      timeout: Number(def.timeout) > 0 ? Number(def.timeout) : 60000,
    });

    let data = response.data;

    if (def.decryptResponse && data?.data != null) {
      try {
        if (typeof data.data === 'string') {
          // Match laxminarayan decryptData — keep full envelope ({ payload: ... }).
          const decrypted = decrypt(data.data);
          data = { ...data, data: decrypted };
        } else if (!def.keepDataEnvelope && data.data?.payload !== undefined) {
          data = { ...data, data: data.data.payload };
        }
      } catch (err) {
        if (typeof data.data === 'string') {
          return {
            ok: false,
            message: err?.message || 'Decrypt failed',
            status: response.status,
          };
        }
      }
    }

    // Arrays (Live Match finalBook) must not go through `.data` / `.payload` unwrap.
    let payloadOut;
    if (Array.isArray(data)) {
      payloadOut = data;
    } else if (def.keepDataEnvelope) {
      payloadOut = data?.data ?? data;
    } else if (Array.isArray(data?.data)) {
      payloadOut = data.data;
    } else if (Array.isArray(data?.payload)) {
      payloadOut = data.payload;
    } else {
      payloadOut = data?.data?.payload ?? data?.data ?? data?.payload ?? data;
    }

    // Live Match books add a sibling `filters` catalog. Keep it when the list
    // itself is unwrapped to a bare array.
    if (Array.isArray(payloadOut)) {
      const inner = data?.data;
      const host =
        inner && typeof inner === 'object' && !Array.isArray(inner) && inner.filters != null
          ? inner
          : data;
      if (host && typeof host === 'object' && host.filters != null) {
        payloadOut = { data: payloadOut, filters: host.filters };
      }
    }

    return {
      ok: true,
      success: data?.success !== false,
      message: typeof data?.message === 'string' ? data.message : undefined,
      data: payloadOut,
      status: response.status,
    };
  } catch (error) {
    const raw = error?.response?.data?.message;
    let apiMessage =
      typeof raw === 'string'
        ? raw
        : raw && typeof raw === 'object'
          ? JSON.stringify(raw)
          : undefined;
    if (!apiMessage && error?.response?.data?.error) {
      const err = error.response.data.error;
      apiMessage = typeof err === 'string' ? err : JSON.stringify(err);
    }
    const code = error?.code || error?.cause?.code;
    const timedOut =
      code === 'ETIMEDOUT' ||
      code === 'ECONNABORTED' ||
      /timeout|etimedout|econnaborted/i.test(String(error?.message || ''));

    return {
      ok: false,
      message:
        apiMessage ||
        (timedOut ? 'Request timed out. Try again or use a shorter date range.' : error?.message) ||
        'Secure API request failed',
      status: error?.response?.status,
    };
  }
}

module.exports = { execute, buildMobileLinks };
