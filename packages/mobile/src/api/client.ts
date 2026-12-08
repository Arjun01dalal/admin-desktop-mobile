/**
 * Secure API client — mirrors electron/secure/index.cjs `execute()`.
 * Body for encrypted actions: { token: encrypt(payload) }.
 * Encrypted responses arrive as response.data.data (string) and are decrypted,
 * then unwrapped to `.payload` unless keepDataEnvelope.
 */
import { isAuthFailureMessage, networkForbiddenUserMessage } from '@astro/shared';
import {
  buildPaymentEntryBody,
  paymentEntryFormFields,
  type PaymentEntryInput,
} from '@astro/shared/dailyAccountReport';
import { REGISTRY, type SecureAction } from './registry.generated';
import { encryptPayload, decryptPayload } from './crypto';
import { getApiBaseUrl } from '../config';
import { appStorage } from '../lib/webShim';

function unwrapDarBalanceJson(json: unknown): ApiResult {
  let data = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
  if (data?.data != null && typeof data.data === 'string') {
    try {
      data = { ...data, data: decryptPayload(data.data as string) };
    } catch {
      /* plain body */
    }
  }
  const nested = data?.data;
  const payloadOut =
    nested && typeof nested === 'object' && !Array.isArray(nested)
      ? ((nested as Record<string, unknown>).payload ?? nested)
      : (data?.payload ?? nested ?? data);
  return {
    ok: true,
    success: data.success !== false,
    message: typeof data.message === 'string' ? data.message : undefined,
    data: payloadOut,
  };
}

async function upsertDarBalance(
  payload: Record<string, unknown> = {},
  tokenOverride?: string | null,
): Promise<ApiResult> {
  const midId = String(payload.midId || '').trim();
  const type = String(payload.type || '').trim();
  const amountNum = Number(payload.amount);
  if (!midId) return { ok: false, message: 'MID is required' };
  if (type !== 'open' && type !== 'close') {
    return { ok: false, message: 'Balance type must be open or close' };
  }
  if (!Number.isFinite(amountNum) || amountNum < 0) {
    return { ok: false, message: 'Enter a valid amount' };
  }

  const userId = String(payload.userId || '').slice(0, 64);
  const userName = String(payload.userName || '').slice(0, 120);
  const date = payload.date ? String(payload.date).slice(0, 32) : '';
  const remark = payload.remark ? String(payload.remark).slice(0, 500) : '';
  const imageUri = typeof payload.imageUri === 'string' ? payload.imageUri.trim() : '';
  const imageName = String(payload.imageName || 'balance.jpg').replace(/[^A-Za-z0-9._-]/g, '_');
  const imageMime = String(payload.imageMime || 'image/jpeg').slice(0, 80);
  const token = tokenOverride ?? appStorage.getItem('token');
  const url = `${getApiBaseUrl()}/midAllotmentDailyBalances`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent':
      'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    let res: Response;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 120_000);
    try {
      if (imageUri) {
        const form = new FormData();
        form.append('image', { uri: imageUri, name: imageName, type: imageMime } as unknown as Blob);
        form.append('midId', midId);
        form.append('type', type);
        form.append('amount', String(amountNum));
        if (date) form.append('date', date);
        if (remark) form.append('remark', remark);
        form.append('userId', userId);
        form.append('userName', userName);
        res = await fetch(url, { method: 'POST', headers, body: form, signal: controller.signal });
      } else {
        headers['Content-Type'] = 'application/json';
        res = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            midId,
            type,
            amount: amountNum,
            ...(date ? { date } : {}),
            ...(remark ? { remark } : {}),
            updatedBy: { userId, userName },
            userId,
            userName,
          }),
          signal: controller.signal,
        });
      }
    } finally {
      clearTimeout(timer);
    }

    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      /* non-JSON */
    }
    if (!res.ok) {
      const message = pickMessage(json, `Request failed (${res.status})`);
      maybeAuthFailure('dailyAccountReport.balances.upsert', Boolean(token), res.status, message);
      return { ok: false, message, status: res.status };
    }
    return { ...unwrapDarBalanceJson(json), status: res.status };
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'Request timed out'
        : err instanceof Error
          ? err.message
          : 'Failed to save balance';
    return { ok: false, message };
  }
}

async function correctDarBalance(
  payload: Record<string, unknown> = {},
  tokenOverride?: string | null,
): Promise<ApiResult> {
  const id = String(payload._id || '').trim();
  const amountNum = Number(payload.amount);
  const remark = String(payload.remark || '').trim().slice(0, 500);
  if (!id) return { ok: false, message: 'Balance id is required' };
  if (!Number.isFinite(amountNum) || amountNum < 0) {
    return { ok: false, message: 'Enter a valid amount' };
  }
  if (!remark) return { ok: false, message: 'Remark is required for correction' };

  const userId = String(payload.userId || '').slice(0, 64);
  const userName = String(payload.userName || '').slice(0, 120);
  const imageUri = typeof payload.imageUri === 'string' ? payload.imageUri.trim() : '';
  const imageName = String(payload.imageName || 'balance.jpg').replace(/[^A-Za-z0-9._-]/g, '_');
  const imageMime = String(payload.imageMime || 'image/jpeg').slice(0, 80);
  const token = tokenOverride ?? appStorage.getItem('token');
  const url = `${getApiBaseUrl()}/midAllotmentDailyBalances/update`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent':
      'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const form = new FormData();
    form.append('_id', id);
    form.append('amount', String(amountNum));
    form.append('remark', remark);
    form.append('userId', userId);
    form.append('userName', userName);
    if (imageUri) {
      form.append('image', { uri: imageUri, name: imageName, type: imageMime } as unknown as Blob);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 120_000);
    let res: Response;
    try {
      res = await fetch(url, { method: 'POST', headers, body: form, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }

    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      /* non-JSON */
    }
    if (!res.ok) {
      const message = pickMessage(json, `Request failed (${res.status})`);
      maybeAuthFailure('dailyAccountReport.balances.correct', Boolean(token), res.status, message);
      return { ok: false, message, status: res.status };
    }
    return { ...unwrapDarBalanceJson(json), status: res.status };
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'Request timed out'
        : err instanceof Error
          ? err.message
          : 'Failed to correct balance';
    return { ok: false, message };
  }
}

/** DAR payment entry create — JSON, or multipart (flattened payment note) when a screenshot is attached. */
async function createDarPaymentEntry(
  payload: Record<string, unknown> = {},
  tokenOverride?: string | null,
): Promise<ApiResult> {
  const body = buildPaymentEntryBody(payload as PaymentEntryInput);
  if (!body.midId) return { ok: false, message: 'MID is required' };

  const userId = String(payload.userId || '').slice(0, 64);
  const userName = String(payload.userName || '').slice(0, 120);
  const imageUri = typeof payload.imageUri === 'string' ? payload.imageUri.trim() : '';
  const imageName = String(payload.imageName || 'payment.jpg').replace(/[^A-Za-z0-9._-]/g, '_');
  const imageMime = String(payload.imageMime || 'image/jpeg').slice(0, 80);
  const token = tokenOverride ?? appStorage.getItem('token');
  const url = `${getApiBaseUrl()}/midAllotmentEntries`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent':
      'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 120_000);
    let res: Response;
    try {
      if (imageUri) {
        const form = new FormData();
        form.append('image', { uri: imageUri, name: imageName, type: imageMime } as unknown as Blob);
        for (const [key, value] of Object.entries(paymentEntryFormFields(body))) form.append(key, value);
        form.append('userId', userId);
        form.append('userName', userName);
        res = await fetch(url, { method: 'POST', headers, body: form, signal: controller.signal });
      } else {
        headers['Content-Type'] = 'application/json';
        res = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({ ...body, updatedBy: { userId, userName }, userId, userName }),
          signal: controller.signal,
        });
      }
    } finally {
      clearTimeout(timer);
    }

    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      /* non-JSON */
    }
    if (!res.ok) {
      const message = pickMessage(json, `Request failed (${res.status})`);
      maybeAuthFailure('dailyAccountReport.entries.create', Boolean(token), res.status, message);
      return { ok: false, message, status: res.status };
    }
    return { ...unwrapDarBalanceJson(json), status: res.status };
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'Request timed out'
        : err instanceof Error
          ? err.message
          : 'Failed to create payment request';
    return { ok: false, message };
  }
}

export type ApiResult<T = unknown> = {
  ok: boolean;
  success?: boolean;
  data?: T;
  message?: string;
  status?: number;
  /** Outer envelope token (e.g. verify-otp returns the session token at response.data.token). */
  token?: string;
};

/**
 * Global auth-failure handler. The API layer cannot touch React state directly,
 * so AuthProvider registers its logout() here. Invoked whenever the server
 * rejects the session (HTTP 401 or a "token blacklist"/expired message), so the
 * user is signed out and returned to the login screen automatically.
 */
type AuthFailureHandler = (reason: string) => void;
let authFailureHandler: AuthFailureHandler | null = null;

export function setAuthFailureHandler(handler: AuthFailureHandler | null): void {
  authFailureHandler = handler;
}

/** Login/OTP — never treat failures as an existing-session logout. */
const SKIP_SESSION_LOGOUT = new Set<SecureAction>([
  'auth.sendOtp',
  'auth.verifyOtp',
  'auth.getResponsibility',
  'auth.inactivityLogoutStatus',
]);

/** True when the response signals an invalid/blacklisted/expired session. */
function isAuthFailure(status: number | undefined, message: string): boolean {
  return isAuthFailureMessage(status, message);
}

function pickMessage(body: unknown, fallback: string): string {
  if (body && typeof body === 'object') {
    const b = body as Record<string, unknown>;
    if (typeof b.message === 'string') return b.message;
    if (typeof b.error === 'string') return b.error;
  }
  return fallback;
}

/** Match electron/secure/index.cjs execute() payload unwrapping. */
function resolvePayloadOut(data: Record<string, unknown>, keepDataEnvelope?: boolean): unknown {
  if (Array.isArray(data)) return data;
  if (keepDataEnvelope) return data?.data ?? data;

  const inner =
    data?.data && typeof data.data === 'object' && !Array.isArray(data.data)
      ? (data.data as Record<string, unknown>)
      : undefined;

  let payloadOut: unknown;
  if (Array.isArray(data?.data)) payloadOut = data.data;
  else if (Array.isArray(data?.payload)) payloadOut = data.payload;
  else payloadOut = inner?.payload ?? data?.data ?? data?.payload ?? data;

  // Live Match books add a sibling `filters` catalog. Keep it when the list
  // itself is unwrapped to a bare array.
  if (Array.isArray(payloadOut)) {
    const host = inner?.filters != null ? inner : data;
    if (host.filters != null) {
      payloadOut = { data: payloadOut, filters: host.filters };
    }
  }
  return payloadOut;
}

function maybeAuthFailure(
  action: SecureAction,
  hadToken: boolean,
  status: number | undefined,
  message: string,
): void {
  if (SKIP_SESSION_LOGOUT.has(action)) return;
  if (!hadToken) return;
  if (!isAuthFailure(status, message)) return;
  authFailureHandler?.(message || 'Session expired. Please login again.');
}

const BANNER_VIDEO_TYPES = new Set(['tutorialVideo', 'howToDepositVideo']);

/**
 * Multipart upload for banner tutorial videos — mirrors desktop
 * electron/secure `uploadBannerVideo`. Accepts either a file URI (preferred on
 * RN) or a base64 string.
 */
async function uploadBannerVideo(
  payload: Record<string, unknown> = {},
  tokenOverride?: string | null,
): Promise<ApiResult> {
  const videoUri = typeof payload.videoUri === 'string' ? payload.videoUri.trim() : '';
  const fileName = String(payload.fileName || '').trim();
  const videoType = String(payload.videoType || '').trim();
  const mimeType = String(payload.mimeType || 'video/mp4').slice(0, 80);

  if (!fileName || !videoUri) {
    return { ok: false, message: 'Please select a video file first' };
  }
  if (!BANNER_VIDEO_TYPES.has(videoType)) {
    return { ok: false, message: 'Please select a valid video type' };
  }
  const safeName = fileName.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120);
  if (!/\.(mp4|webm|mov|m4v|avi)$/i.test(safeName)) {
    return { ok: false, message: 'Only video uploads are allowed (mp4, webm, mov, m4v, avi)' };
  }

  try {
    const token = tokenOverride ?? appStorage.getItem('token');
    const form = new FormData();
    form.append('File_Name', 'tutorialVideo');
    form.append('category', 'others');
    form.append('deepLink', 'true');
    form.append('gameName', 'NA');
    form.append('iframeUrlMob', 'NA');
    form.append('mobileOptions', '');
    form.append('mobileRouter', '');
    form.append('type', videoType);
    form.append('iframeUrl', 'NA');

    if (videoUri) {
      // React Native FormData file part
      form.append('video', {
        uri: videoUri,
        name: safeName,
        type: mimeType,
      } as unknown as Blob);
    } else {
      return { ok: false, message: 'Please select a video file first' };
    }

    const url = `${getApiBaseUrl()}/bannerGames/upload_video`;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent':
        'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 180_000);
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers,
        body: form,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      /* non-JSON */
    }
    if (!res.ok) {
      const message = pickMessage(json, `Request failed (${res.status})`);
      maybeAuthFailure('ops.bannersUploadVideo', Boolean(token), res.status, message);
      return { ok: false, message, status: res.status };
    }
    const data = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
    return {
      ok: true,
      success: data.success !== false,
      message:
        typeof data.message === 'string' ? data.message : 'Tutorial video uploaded successfully',
      data: data.data ?? data,
      status: res.status,
    };
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'Request timed out'
        : err instanceof Error
          ? err.message
          : 'Video upload failed';
    return { ok: false, message };
  }
}

/**
 * Admin LLM voice — multipart /llm-chat/send-voice (audio URI + encrypted history).
 */
async function uploadLlmVoice(
  payload: Record<string, unknown> = {},
  tokenOverride?: string | null,
): Promise<ApiResult> {
  const audioUri = typeof payload.audioUri === 'string' ? payload.audioUri.trim() : '';
  const audioBase64 = typeof payload.audioBase64 === 'string' ? payload.audioBase64.trim() : '';
  const mimeType = String(payload.mimeType || 'audio/m4a').slice(0, 80);
  const history = Array.isArray(payload.history) ? payload.history : [];

  const ext = mimeType.includes('ogg')
    ? 'ogg'
    : mimeType.includes('webm')
      ? 'webm'
      : mimeType.includes('mp4') || mimeType.includes('m4a')
        ? 'm4a'
        : 'm4a';
  const fileName = String(payload.fileName || `voice.${ext}`)
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .slice(0, 120);

  if (!audioUri && !audioBase64) {
    return { ok: false, message: 'No audio captured' };
  }

  try {
    const token = tokenOverride ?? appStorage.getItem('token');
    const form = new FormData();
    form.append('token', encryptPayload({ history }));

    if (audioUri) {
      form.append('audio', {
        uri: audioUri,
        name: fileName,
        type: mimeType,
      } as unknown as Blob);
    } else {
      // Fallback for rare base64 path (tests / web).
      const raw = audioBase64.includes(',') ? audioBase64.split(',').pop()! : audioBase64;
      form.append('audio', {
        uri: `data:${mimeType};base64,${raw}`,
        name: fileName,
        type: mimeType,
      } as unknown as Blob);
    }

    const url = `${getApiBaseUrl()}/llm-chat/send-voice`;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent':
        'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 180_000);
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers,
        body: form,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      /* non-JSON */
    }
    if (!res.ok) {
      const message = pickMessage(json, `Request failed (${res.status})`);
      maybeAuthFailure('llmChat.sendVoice', Boolean(token), res.status, message);
      return { ok: false, message, status: res.status };
    }

    let data = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
    if (data?.data != null && typeof data.data === 'string') {
      try {
        data = { ...data, data: decryptPayload(data.data as string) };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Decrypt failed',
          status: res.status,
        };
      }
    }
    const payloadOut = resolvePayloadOut(data);
    return {
      ok: true,
      success: data.success !== false,
      message: typeof data.message === 'string' ? data.message : undefined,
      data: payloadOut,
      status: res.status,
    };
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'Request timed out'
        : err instanceof Error
          ? err.message
          : 'Failed to send voice message';
    return { ok: false, message };
  }
}

export async function secureApi<T = unknown>(
  action: SecureAction,
  payload: Record<string, unknown> = {},
  tokenOverride?: string | null,
): Promise<ApiResult<T>> {
  const entry = REGISTRY[action];
  if (!entry) return { ok: false, message: `Unknown action: ${String(action)}` };

  // Multipart video upload — desktop does this in Electron; mirror on mobile.
  if (action === 'ops.bannersUploadVideo') {
    return uploadBannerVideo(payload, tokenOverride) as Promise<ApiResult<T>>;
  }
  if (action === 'llmChat.sendVoice') {
    return uploadLlmVoice(payload, tokenOverride) as Promise<ApiResult<T>>;
  }
  if (action === 'dailyAccountReport.balances.upsert') {
    return upsertDarBalance(payload, tokenOverride) as Promise<ApiResult<T>>;
  }
  if (action === 'dailyAccountReport.balances.correct') {
    return correctDarBalance(payload, tokenOverride) as Promise<ApiResult<T>>;
  }
  if (action === 'dailyAccountReport.entries.create') {
    return createDarPaymentEntry(payload, tokenOverride) as Promise<ApiResult<T>>;
  }

  if (entry.type === 'local' || !entry.method || !entry.path) {
    return { ok: false, message: `Action not supported on mobile: ${String(action)}` };
  }

  try {
    const token = tokenOverride ?? appStorage.getItem('token');
    const hadToken = Boolean(token);

    // _clientName -> client-name header (mirrors desktop behaviour)
    const { _clientName, ...restIn } = payload ?? {};
    const rest: Record<string, unknown> = { ...restIn };
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      // The API's firewall may block non-browser user agents (mobile fetch
      // defaults to okhttp/CFNetwork); present a browser-like UA instead.
      'User-Agent':
        'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (typeof _clientName === 'string' && _clientName.trim()) {
      headers['client-name'] = _clientName.trim().toUpperCase();
    }
    const staticHeaders = (entry as { headers?: Record<string, string> }).headers;
    if (staticHeaders && typeof staticHeaders === 'object') {
      for (const [k, v] of Object.entries(staticHeaders)) headers[k] = String(v);
    }

    // Registry paths may include `{param}` placeholders (e.g. /dialer/call/{callId}).
    let resolvedPath = entry.path;
    if (resolvedPath.includes('{')) {
      resolvedPath = resolvedPath.replace(/\{(\w+)\}/g, (_match, key: string) => {
        const value = rest[key];
        delete rest[key];
        return encodeURIComponent(String(value ?? ''));
      });
    }

    const body = entry.encryptRequest ? { token: encryptPayload(rest) } : rest;

    const isGet = entry.method === 'GET';
    // Registry paths may be absolute (other backends, e.g. Live Match book/odds).
    let url = /^https?:\/\//i.test(resolvedPath) ? resolvedPath : `${getApiBaseUrl()}${resolvedPath}`;
    // Match desktop: GET payload goes in the query string (e.g. startDate/endDate).
    if (isGet) {
      const entries = Object.entries(rest || {}).filter(
        ([, v]) => v != null && String(v).length > 0,
      );
      if (entries.length > 0) {
        const qs = new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
        url = `${url}${url.includes('?') ? '&' : '?'}${qs}`;
      }
    }

    const controller = new AbortController();
    // Honor per-action registry timeouts (e.g. Funds reports use 180s); default 60s.
    const timeoutMs =
      typeof (entry as { timeout?: unknown }).timeout === 'number'
        ? (entry as { timeout: number }).timeout
        : 60_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    try {
      res = await fetch(url, {
        method: entry.method,
        headers,
        body: isGet ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      /* non-JSON response */
    }

    if (!res.ok) {
      // Surfaced in tunnel logs so failing actions can be diagnosed remotely.
      console.log(
        `[api] ${action} failed: HTTP ${res.status} body=${JSON.stringify(json)?.slice(0, 300)}`,
      );
      let message = pickMessage(json, `Request failed (${res.status})`);
      if (res.status === 403 && !isAuthFailureMessage(res.status, message)) {
        message = networkForbiddenUserMessage(message);
      }
      maybeAuthFailure(action, hadToken, res.status, message);
      return { ok: false, status: res.status, message };
    }

    // Mirrors electron/secure/index.cjs execute() exactly.
    let data = (json ?? {}) as Record<string, unknown>;

    if (entry.decryptResponse && data?.data != null) {
      try {
        if (typeof data.data === 'string') {
          // Match desktop decryptData — keep full envelope ({ payload: ... }).
          data = { ...data, data: decryptPayload(data.data as string) };
        } else if (
          !entry.keepDataEnvelope &&
          (data.data as Record<string, unknown>)?.payload !== undefined
        ) {
          data = { ...data, data: (data.data as Record<string, unknown>).payload };
        }
      } catch (err) {
        if (typeof data.data === 'string') {
          // Some mutation endpoints (e.g. upiLists/update) return a plain/non-encrypted
          // body on success. HTTP was OK, so treat as success instead of surfacing a
          // decrypt/JSON-parse error; log the raw body for remote diagnostics.
          console.log(
            `[api] ${action} decrypt failed (${err instanceof Error ? err.message : err}); ` +
              `treating HTTP ${res.status} as success. raw=${String(data.data).slice(0, 200)}`,
          );
          data = { ...data, data: null };
        }
      }
    }

    const payloadOut = resolvePayloadOut(data, entry.keepDataEnvelope);

    // Some backends return HTTP 200 with success:false + a blacklist/expired
    // message instead of a 401. Catch that here too.
    const okMessage = typeof data?.message === 'string' ? data.message : '';
    if (data?.success === false) {
      maybeAuthFailure(action, hadToken, undefined, okMessage);
    }

    // Opportunistic single-session check after authenticated panel actions.
    if (hadToken && !SKIP_SESSION_LOGOUT.has(action) && action !== 'auth.checkTokenBlacklisted') {
      void import('../auth/sessionCheck')
        .then(async ({ runTokenValidation, wasCheckedRecently }) => {
          if (wasCheckedRecently(10_000)) return;
          const status = await runTokenValidation({ force: true });
          if (status === 'invalid') {
            authFailureHandler?.('You were logged in elsewhere. Please login again.');
          }
        })
        .catch(() => {
          /* ignore */
        });
    }

    return {
      ok: true,
      success: data?.success !== false,
      status: res.status,
      message: typeof data?.message === 'string' ? data.message : undefined,
      token: typeof data?.token === 'string' ? data.token : undefined,
      data: payloadOut as T,
    };
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'Request timed out'
        : err instanceof Error
          ? err.message
          : 'Network error';
    return { ok: false, message };
  }
}
