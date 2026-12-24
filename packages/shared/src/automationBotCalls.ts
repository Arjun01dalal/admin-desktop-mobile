/**
 * Automation Bot Calls — detail helpers (admin-panel-domains AutomationBotCalls parity).
 */

export type AutomationBotCallRow = Record<string, unknown>;

export type AutomationBotCommentMeta = {
  text: string;
  /** Display name for the comment author. */
  by: string;
  name: string;
  at: string;
};

const COMMENT_OBJECT_ID = /^[a-f0-9]{24}$/i;

function commentText(value: unknown): string {
  return String(value ?? '').trim();
}

function pickCommentAuthorName(...values: unknown[]): string {
  for (const value of values) {
    const text = commentText(value);
    if (text && !COMMENT_OBJECT_ID.test(text)) return text;
  }
  return '';
}

function pickCommentAt(...values: unknown[]): string {
  for (const value of values) {
    const text = commentText(value);
    if (text) return text;
  }
  return '';
}

export function formatAutomationBotCommentedAt(value: unknown): string {
  const raw = commentText(value);
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleString('en-IN');
}

export type AutomationBotRecordingUrls = {
  streamUrl: string;
  downloadUrl: string;
};

export type AutomationBotTranscriptView = {
  text: string;
  segments: Array<Record<string, unknown>>;
  raw: unknown;
};

export function automationBotCallId(row: AutomationBotCallRow): string {
  return String(row._id || row.id || row.callId || row.call_id || '').trim();
}

export function automationBotCallSid(row: AutomationBotCallRow): string {
  return String(row.call_sid || row.callSid || row.sid || '').trim();
}

export function automationBotHasRecordingActions(row: AutomationBotCallRow): boolean {
  const statusKey = String(row.status || '')
    .trim()
    .toLowerCase();
  const recording =
    row.recording && typeof row.recording === 'object'
      ? (row.recording as Record<string, unknown>)
      : null;
  return (
    statusKey === 'completed' ||
    Number(row.call_duration) > 0 ||
    Boolean(
      row.recording_url ||
        recording?.stream_url ||
        recording?.streamUrl ||
        recording?.download_url ||
        recording?.downloadUrl,
    )
  );
}

/** Resolve relative recording paths against API host (admin withHost parity). */
export function absoluteAutomationBotUrl(path: unknown, apiBase = ''): string {
  const raw = String(path || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  const host = String(apiBase || '')
    .trim()
    .replace(/\/$/, '');
  if (!host) return raw.startsWith('/') ? raw : `/${raw}`;
  return `${host}${raw.startsWith('/') ? raw : `/${raw}`}`;
}

export function automationBotRecordingUrls(
  detail: AutomationBotCallRow,
  apiBase = '',
): AutomationBotRecordingUrls {
  const recording =
    detail.recording && typeof detail.recording === 'object'
      ? (detail.recording as Record<string, unknown>)
      : null;
  return {
    streamUrl: absoluteAutomationBotUrl(
      recording?.stream_url || recording?.streamUrl || detail.recording_url || '',
      apiBase,
    ),
    downloadUrl: absoluteAutomationBotUrl(
      recording?.download_url ||
        recording?.downloadUrl ||
        recording?.stream_url ||
        recording?.streamUrl ||
        detail.recording_url ||
        '',
      apiBase,
    ),
  };
}

export function automationBotAuthRecordingPath(id: string): string {
  const safe = String(id || '').trim();
  if (!safe) return '';
  return `/SubAdmin/automation-bot-calls/${encodeURIComponent(safe)}/recording`;
}

export function pickAutomationBotCommentMeta(row: AutomationBotCallRow): AutomationBotCommentMeta {
  const raw = row.comments ?? row.comment ?? row.remarks ?? row.remark;
  const metaFrom = (obj?: Record<string, unknown>) => {
    const name = pickCommentAuthorName(
      obj?.commented_by_name,
      obj?.commentedByName,
      row.commented_by_name,
      row.commentedByName,
      obj?.commented_by,
      obj?.commentedBy,
      row.commented_by,
      row.commentedBy,
    );
    const at = pickCommentAt(
      obj?.commented_at,
      obj?.commentedAt,
      row.commented_at,
      row.commentedAt,
    );
    return { by: name, name, at };
  };
  const fromObj = (obj: Record<string, unknown>) => ({
    text: commentText(obj.comments || obj.comment || obj.text || obj.message),
    ...metaFrom(obj),
  });

  if (raw == null || raw === '') return { text: '', ...metaFrom() };
  if (typeof raw === 'string' || typeof raw === 'number') {
    return { text: String(raw).trim(), ...metaFrom() };
  }
  if (Array.isArray(raw) && raw.length) {
    const last = raw[raw.length - 1];
    if (typeof last === 'string' || typeof last === 'number') {
      return { text: String(last).trim(), ...metaFrom() };
    }
    if (last && typeof last === 'object') return fromObj(last as Record<string, unknown>);
  }
  if (typeof raw === 'object') return fromObj(raw as Record<string, unknown>);
  return { text: '', ...metaFrom() };
}

export function pickAutomationBotTranscript(detail: AutomationBotCallRow): AutomationBotTranscriptView {
  const transcript = detail.transcript;
  if (transcript == null || transcript === '') {
    return { text: '', segments: [], raw: null };
  }
  if (typeof transcript === 'string') {
    return { text: transcript, segments: [], raw: transcript };
  }
  if (typeof transcript === 'object') {
    const obj = transcript as Record<string, unknown>;
    const text = typeof obj.text === 'string' ? obj.text : '';
    const segments = Array.isArray(obj.segments)
      ? (obj.segments as Array<Record<string, unknown>>)
      : [];
    return { text, segments, raw: transcript };
  }
  return { text: '', segments: [], raw: transcript };
}

/** Unwrap GET-by-id / list detail payloads. */
export function unwrapAutomationBotCallDetail(body: unknown, fallbackId = ''): AutomationBotCallRow {
  let payload: unknown = body;
  for (let i = 0; i < 4; i++) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) break;
    const o = payload as Record<string, unknown>;
    if (o._id || o.id || o.call_sid || o.callSid || o.transcript || o.recording) break;
    const next = o.payload ?? o.data ?? o.result ?? o.call;
    if (next && typeof next === 'object') payload = next;
    else break;
  }
  const row =
    payload && typeof payload === 'object' && !Array.isArray(payload)
      ? ({ ...(payload as AutomationBotCallRow) } as AutomationBotCallRow)
      : ({} as AutomationBotCallRow);
  if (!automationBotCallId(row) && fallbackId) row._id = fallbackId;
  return row;
}

/* -------------------------------------------------------------------------- */
/* Destination page filters / outcome (admin AutomationBotCalls parity)        */
/* -------------------------------------------------------------------------- */

/** Region buckets used by automation-bot-calls destination filters. */
export const AUTOMATION_BOT_STATE_OPTIONS = ['South', 'North'] as const;

/** Outcome keys that support a Yes API filter on get-automation-bot-calls. */
export const OUTCOME_YES_FILTER_KEYS = [
  'interested',
  'depositIssue',
  'withdrawalIssue',
  'kycIssue',
  'linkRequested',
  'playsLater',
] as const;

export type OutcomeYesFilterKey = (typeof OUTCOME_YES_FILTER_KEYS)[number];

export type OutcomeYesFilters = Record<OutcomeYesFilterKey, string>;

export function emptyOutcomeYesFilters(): OutcomeYesFilters {
  return {
    interested: '',
    depositIssue: '',
    withdrawalIssue: '',
    kycIssue: '',
    linkRequested: '',
    playsLater: '',
  };
}

/** Build `filter.outcome` payload — only keys set to "yes". */
export function buildOutcomeYesFilterPayload(
  filters: OutcomeYesFilters,
): Record<string, string> | undefined {
  const outcome: Record<string, string> = {};
  for (const key of OUTCOME_YES_FILTER_KEYS) {
    if (filters[key] === 'yes') outcome[key] = 'yes';
  }
  return Object.keys(outcome).length ? outcome : undefined;
}

/** Duration presets → API minDurationSec / maxDurationSec */
export type AutomationBotDurationPreset = 'all' | 'gte_1min' | 'range_1_3min';

/** Sort options for get-automation-bot-calls */
export type AutomationBotDurationSort = 'default' | 'duration_desc' | 'duration_asc';

export function durationPresetParams(
  preset: AutomationBotDurationPreset,
): { minDurationSec?: number; maxDurationSec?: number } {
  if (preset === 'gte_1min') return { minDurationSec: 60 };
  if (preset === 'range_1_3min') return { minDurationSec: 60, maxDurationSec: 180 };
  return {};
}

export function durationSortParams(
  sort: AutomationBotDurationSort,
): { sortBy?: string; sortOrder?: string } {
  if (sort === 'duration_desc') return { sortBy: 'call_duration', sortOrder: 'desc' };
  if (sort === 'duration_asc') return { sortBy: 'call_duration', sortOrder: 'asc' };
  return {};
}

export type AutomationBotOutcomeField = {
  value?: string;
  confidence?: number;
  evidence?: string;
};

export type AutomationBotWhatsappSummary = {
  label: string;
  primary: string;
  tip: string;
};

export type AutomationBotLinkRequestedWhatsapp = {
  sentAt: unknown;
  template: string;
};

const LANGUAGE_CODE_LABELS: Record<string, string> = {
  hi: 'hindi',
  hin: 'hindi',
  en: 'english',
  eng: 'english',
  ta: 'tamil',
  tam: 'tamil',
  te: 'telugu',
  tel: 'telugu',
  kn: 'kannada',
  kan: 'kannada',
  ml: 'malayalam',
  mal: 'malayalam',
  mr: 'marathi',
  mar: 'marathi',
  gu: 'gujarati',
  guj: 'gujarati',
  bn: 'bengali',
  ben: 'bengali',
  pa: 'punjabi',
  pan: 'punjabi',
  or: 'odia',
  ori: 'odia',
};

/** Unique language labels derived from India state→language map (admin parity). */
const STATE_LANGUAGE_VALUES = [
  'hindi',
  'gujarati',
  'kannada',
  'tamil',
  'telugu',
  'malayalam',
  'bengali',
  'punjabi',
  'urdu',
  'konkani',
  'odia',
  'assamese',
  'meitei',
  'english',
  'mizo',
  'nepali',
] as const;

export const AUTOMATION_BOT_LANGUAGE_OPTIONS: string[] = [...STATE_LANGUAGE_VALUES].sort((a, b) =>
  a.localeCompare(b),
);

export function pickAutomationBotOutcome(row: AutomationBotCallRow): Record<string, unknown> {
  const raw = row.outcome ?? row.Outcome ?? null;
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>;
  return {};
}

export function pickAutomationBotOutcomeField(
  outcome: Record<string, unknown>,
  key: string,
): AutomationBotOutcomeField {
  const field = outcome?.[key];
  if (field == null) return {};
  if (typeof field === 'string' || typeof field === 'boolean' || typeof field === 'number') {
    return { value: String(field) };
  }
  if (typeof field === 'object' && !Array.isArray(field)) {
    const obj = field as Record<string, unknown>;
    return {
      value: obj.value != null && obj.value !== '' ? String(obj.value) : undefined,
      confidence:
        obj.confidence != null && Number.isFinite(Number(obj.confidence))
          ? Number(obj.confidence)
          : undefined,
      evidence:
        obj.evidence != null && String(obj.evidence).trim()
          ? String(obj.evidence).trim()
          : undefined,
    };
  }
  return {};
}

export function formatAutomationBotOutcomeValue(field: AutomationBotOutcomeField): string {
  const value = String(field.value || '')
    .trim()
    .toLowerCase();
  return value || '—';
}

export type AutomationBotOutcomeTone = 'yes' | 'no' | 'unclear' | 'default';

export function automationBotOutcomeTone(value: string): AutomationBotOutcomeTone {
  const key = String(value || '')
    .trim()
    .toLowerCase();
  if (key === 'yes') return 'yes';
  if (key === 'no') return 'no';
  if (key === 'unclear') return 'unclear';
  return 'default';
}

export function automationBotOutcomeFieldTooltip(field: AutomationBotOutcomeField): string {
  if (field.evidence) return field.evidence;
  if (field.confidence != null) return `Confidence: ${field.confidence}`;
  return '';
}

export function formatAutomationBotWhatsappSummary(
  outcome: Record<string, unknown>,
): AutomationBotWhatsappSummary {
  const wa = outcome?.whatsapp;
  if (!wa || typeof wa !== 'object' || Array.isArray(wa)) {
    return { label: '—', primary: '', tip: '' };
  }
  const obj = wa as Record<string, unknown>;
  const same = String(obj.sameAsRegistered ?? '')
    .trim()
    .toLowerCase() || '—';
  const primary = String(obj.primaryNumber ?? '').trim();
  const count = Number(obj.numbersCount);
  const tipParts = [
    obj.evidence ? String(obj.evidence).trim() : '',
    Number.isFinite(count) && count > 0 ? `Numbers: ${count}` : '',
    obj.confidence != null ? `Confidence: ${obj.confidence}` : '',
  ].filter(Boolean);
  return { label: same, primary, tip: tipParts.join(' · ') };
}

export function formatAutomationBotOutcomeSummary(outcome: Record<string, unknown>): string {
  const summary = String(outcome?.summary ?? '').trim();
  return summary || '—';
}

export function pickLinkRequestedWhatsappMeta(
  row: AutomationBotCallRow,
  outcome?: Record<string, unknown>,
): AutomationBotLinkRequestedWhatsapp {
  const o = outcome && Object.keys(outcome).length ? outcome : pickAutomationBotOutcome(row);
  const sentAt =
    row.linkRequestedLeadWhatsappSentAt ?? o.linkRequestedLeadWhatsappSentAt ?? null;
  const templateRaw =
    row.linkRequestedLeadWhatsappTemplate ?? o.linkRequestedLeadWhatsappTemplate ?? '';
  return {
    sentAt,
    template: String(templateRaw || '').trim(),
  };
}

function normalizeLanguageLabel(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return normalizeLanguageLabel(
      obj.code ?? obj.language ?? obj.lang ?? obj.name ?? obj.value ?? '',
    );
  }
  const raw = String(value).trim();
  if (!raw) return '';
  const key = raw.toLowerCase();
  return LANGUAGE_CODE_LABELS[key] || raw;
}

function collectLanguageValues(...sources: unknown[]): string[] {
  const out: string[] = [];
  for (const source of sources) {
    if (source == null || source === '') continue;
    if (Array.isArray(source)) {
      for (const entry of source) {
        const label = normalizeLanguageLabel(entry);
        if (label) out.push(label);
      }
      continue;
    }
    if (typeof source === 'string' && source.includes(',')) {
      for (const part of source.split(',')) {
        const label = normalizeLanguageLabel(part);
        if (label) out.push(label);
      }
      continue;
    }
    const label = normalizeLanguageLabel(source);
    if (label) out.push(label);
  }
  return Array.from(new Set(out.map((v) => v.toLowerCase())));
}

/** Row-level language (client-side language filter source). */
export function formatAutomationBotRowLanguage(row: AutomationBotCallRow): string {
  const labels = collectLanguageValues(
    row.language,
    row.Language,
    row.detected_language,
    row.detectedLanguage,
  );
  return labels.length ? labels.join(', ') : '—';
}

/** Languages from outcome object only (Bot Speak Language column). */
export function formatAutomationBotOutcomeLanguages(
  row: AutomationBotCallRow,
  outcome?: Record<string, unknown>,
): string {
  const o = outcome && Object.keys(outcome).length ? outcome : pickAutomationBotOutcome(row);
  const labels = collectLanguageValues(o.languages, o.Languages, o.language, o.Language);
  return labels.length ? labels.join(', ') : '—';
}

/** Client-side language filter against the current page list. */
export function filterAutomationBotCallsByLanguage<T extends AutomationBotCallRow>(
  calls: T[],
  languageFilter: string,
): T[] {
  const wanted = languageFilter.trim().toLowerCase();
  if (!wanted) return calls;
  return calls.filter((item) => {
    const lang = formatAutomationBotRowLanguage(item).trim().toLowerCase();
    if (lang === '—' || !lang) return false;
    return lang === wanted || lang.split(',').some((part) => part.trim() === wanted);
  });
}

export function humanizeOutcomeKey(key: string): string {
  return String(key || '')
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
}

export function formatOutcomeYesFilterLabel(key: OutcomeYesFilterKey): string {
  return humanizeOutcomeKey(key);
}
