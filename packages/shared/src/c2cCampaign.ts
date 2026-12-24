/**
 * C2C Campaign Data — shared types & parsers
 * (admin-panel-domains C2cCampaignData / campaignApi parity).
 */

import { pickEngagementLastActivity, pickLastActivityRaw } from './lastActivity';

export type C2cCampaignCaller = {
  _id: string;
  name: string;
  empCode?: string;
  extensionId?: string | string[];
  assignedOn?: string;
};

export type C2cCampaignCreatedBy = {
  _id?: string;
  name?: string;
  empCode?: string;
};

export type C2cCampaignStats = {
  total: number;
  pending: number;
  assigned: number;
  completed: number;
};

export type C2cCampaign = {
  _id: string;
  campaignName: string;
  isActive: boolean;
  isLead?: boolean;
  createdBy?: C2cCampaignCreatedBy;
  updatedBy?: C2cCampaignCreatedBy;
  callers: C2cCampaignCaller[];
  data: C2cCampaignStats;
  createdAt?: string;
  updatedAt?: string;
};

export type C2cCampaignLeadInput = {
  mobile: string;
  name?: string;
  source?: string;
};

export function isC2cLeadCampaign(campaign: { isLead?: boolean } | null | undefined): boolean {
  return campaign?.isLead === true;
}

export type C2cCustomerStatus = 'pending' | 'assigned' | 'completed' | '';

export type C2cCampaignCustomer = {
  _id: string;
  dp_id?: string;
  userId?: string;
  name?: string;
  mobile?: string;
  phone?: string;
  appName?: string;
  lastActivity?: string;
  status?: string;
  assignedTo?: unknown;
  assignedAt?: string;
  completedAt?: string;
  callId?: string;
  [key: string]: unknown;
};

export type C2cCallerOption = {
  id: string;
  name: string;
  empCode?: string;
};

export type C2cNextCampaignCall = {
  campaignDataId: string;
  userId: string;
  phoneNumber: string;
  name?: string;
  appName?: string;
  lastActivity?: string;
  balance?: string | number;
  bonusBalance?: string | number;
  createdAt?: string;
  previousNote?: unknown;
  authUrl?: string;
  userMobile?: string;
  raw?: unknown;
};

export type C2cLeadFetchers = {
  fetchUserById?: (userId: string) => Promise<unknown>;
  fetchUserByMobile?: (mobile: string) => Promise<unknown>;
  fetchEncryptedUser?: (userId: string) => Promise<unknown>;
  fetchWalletSummary?: (userId: string) => Promise<unknown>;
};

export type C2cAddCustomersResult = {
  requested?: number;
  inserted?: number;
  skipped?: {
    notFound?: { count?: number; sample?: string[] };
    blocked?: { count?: number; sample?: string[] };
    alreadyInCampaign?: { count?: number; sample?: string[] };
    inOtherCampaign?: { count?: number; sample?: string[] };
  };
  summary?: string;
};

export const C2C_EMPTY_STATS: C2cCampaignStats = {
  total: 0,
  pending: 0,
  assigned: 0,
  completed: 0,
};

export const C2C_CAMPAIGN_PAGE_SIZE = 25;

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function firstString(...values: unknown[]): string {
  for (const value of values) {
    const text = String(value ?? '').trim();
    if (text) return text;
  }
  return '';
}

function pickList(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  const p = payload as Record<string, unknown>;
  const data = p.data;
  const dataObj = data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  const candidates = [
    p.items,
    p.docs,
    p.list,
    p.records,
    p.results,
    p.rows,
    p.customers,
    p.campaignData,
    Array.isArray(data) ? data : dataObj?.items,
    dataObj?.docs,
    dataObj?.list,
  ];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate;
  }
  return [];
}

function looksLikeCampaignRow(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return (
    row.campaignName != null ||
    (row._id != null && (Array.isArray(row.callers) || row.isActive != null || row.active != null))
  );
}

function resolvePayload(body: unknown): unknown {
  if (!body || typeof body !== 'object') return body;
  if (Array.isArray(body)) return body;
  const b = body as Record<string, unknown>;

  // After secureApi unwrap, the body is often the campaign itself. Campaign.stats
  // live under `.data` — do not treat that as another envelope.
  if (
    looksLikeCampaignRow(body) ||
    b.campaign != null ||
    Array.isArray(b.items) ||
    Array.isArray(b.docs) ||
    Array.isArray(b.list) ||
    Array.isArray(b.records) ||
    Array.isArray(b.customers) ||
    Array.isArray(b.campaignData)
  ) {
    return body;
  }

  const outer = b.data ?? b.payload ?? body;
  if (outer && typeof outer === 'object' && !Array.isArray(outer)) {
    const o = outer as Record<string, unknown>;
    if (
      looksLikeCampaignRow(outer) ||
      Array.isArray(o.items) ||
      Array.isArray(o.docs) ||
      Array.isArray(o.list) ||
      Array.isArray(o.records) ||
      o.campaign != null
    ) {
      return outer;
    }
    const nested = o.payload ?? o.data;
    if (nested !== undefined && !looksLikeCampaignRow(outer)) return nested;
  }
  return outer;
}

function coerceDateField(value: unknown): string | undefined {
  if (value == null || value === '') return undefined;
  if (typeof value === 'string') {
    const text = value.trim();
    return text || undefined;
  }
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (obj.$date != null) return coerceDateField(obj.$date);
  }
  return undefined;
}

function normalizeCreatedBy(raw: unknown): C2cCampaignCreatedBy | undefined {
  if (raw == null || raw === '') return undefined;
  if (typeof raw === 'string') {
    const name = raw.trim();
    return name ? { name } : undefined;
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const row = raw as Record<string, unknown>;
  const _id = firstString(row._id, row.id) || undefined;
  const name =
    firstString(
      row.name,
      row.userName,
      row.fullName,
      row.createdByName,
      row.updatedByName,
    ) || undefined;
  const empCode = firstString(row.empCode) || undefined;
  if (!_id && !name) return undefined;
  return { _id, name, empCode };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function unwrapLeadPayload(source: unknown): Record<string, unknown> | null {
  const rec = asRecord(source);
  if (!rec) return null;
  const nested = asRecord(rec.payload) || asRecord(rec.data);
  return nested || rec;
}

const NESTED_USER_KEYS = [
  'snapshot',
  'userSnapshot',
  'user',
  'userDetails',
  'userData',
  'customer',
  'User',
] as const;

function collectLeadSources(...roots: unknown[]): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const seen = new Set<Record<string, unknown>>();
  const push = (value: unknown) => {
    const rec = asRecord(value);
    if (!rec || seen.has(rec)) return;
    seen.add(rec);
    out.push(rec);
    for (const key of NESTED_USER_KEYS) push(rec[key]);
  };
  for (const root of roots) {
    push(root);
    const unwrapped = unwrapLeadPayload(root);
    if (unwrapped) push(unwrapped);
  }
  return out;
}

function stringifyLeadDate(value: unknown): string | undefined {
  const fromCoerce = coerceDateField(value);
  if (fromCoerce) return fromCoerce;
  const parsed = pickLastActivityRaw(
    value && typeof value === 'object' ? value : { lastActivity: value },
  );
  return coerceDateField(parsed);
}

function pickLastActivityFromSources(sources: Record<string, unknown>[]): string | undefined {
  for (const source of sources) {
    const text = stringifyLeadDate(pickEngagementLastActivity(source.engagement));
    if (text) return text;
  }
  for (const source of sources) {
    const raw = pickLastActivityRaw(source);
    const text = stringifyLeadDate(raw);
    if (text) return text;
  }
  return undefined;
}

function pickPresent(sources: Record<string, unknown>[], keys: string[]): string | number | undefined {
  for (const source of sources) {
    for (const key of keys) {
      const value = source[key];
      if (value == null) continue;
      if (typeof value === 'number' && Number.isFinite(value)) return value;
      const text = String(value).trim();
      if (text) return value as string | number;
    }
  }
  return undefined;
}

function tryCreatedAtFields(obj: Record<string, unknown>): string | undefined {
  // Prefer createdOn (user registration) over createdAt (often campaign/wallet row time).
  return stringifyLeadDate(
    obj.createdOn ??
      obj.created_on ??
      obj.registeredOn ??
      obj.registrationDate ??
      obj.createdAt ??
      obj.created_at,
  );
}

/** Campaign next-call / campaignData docs — their top-level createdAt is lead-assign time, not user DOJ. */
function isLikelyCampaignLeadDoc(row: Record<string, unknown>): boolean {
  if (row.campaignName != null || row.assignedTo != null || row.assignedAt != null) return true;
  if (row.campaignDataId != null && row.raw != null) return true; // hydrated C2cNextCampaignCall shape
  if (row.userId != null && row.status != null && (row.snapshot != null || row.userSnapshot != null || row.userMobile != null)) {
    return true;
  }
  return false;
}

function isLikelyWalletSummary(row: Record<string, unknown>): boolean {
  if (row.walletHistory != null || row.totalDeposit != null || row.totalWithdrawal != null) return true;
  // Balance-only hydrate blob without identity fields.
  if (
    (row.balance != null || row.bonusWalletBalance != null) &&
    row._id == null &&
    row.mobile == null &&
    row.name == null &&
    row.userId == null &&
    row.engagement == null
  ) {
    return true;
  }
  return false;
}

/**
 * User registration date only.
 * Prefer nested live/user/snapshot (admin parity), then getAll/encrypted user rows.
 * Never use campaign-lead or wallet-summary top-level createdAt.
 */
function pickCreatedAtFromSources(sources: Record<string, unknown>[]): string | undefined {
  const nestedKeys = [
    'live',
    'user',
    'userDetails',
    'userData',
    'snapshot',
    'userSnapshot',
    'User',
  ] as const;

  for (const source of sources) {
    for (const key of nestedKeys) {
      const nested = asRecord(source[key]);
      if (!nested) continue;
      const text = tryCreatedAtFields(nested);
      if (text) return text;
    }
  }

  for (const source of sources) {
    if (isLikelyCampaignLeadDoc(source) || isLikelyWalletSummary(source)) continue;
    const text = tryCreatedAtFields(source);
    if (text) return text;
  }

  return undefined;
}

function pickBalanceFromSources(sources: Record<string, unknown>[]): string | number | undefined {
  return pickPresent(sources, [
    'balance',
    'walletBalance',
    'wallet_balance',
    'availableBalance',
    'currentBalance',
  ]);
}

function pickBonusFromSources(sources: Record<string, unknown>[]): string | number | undefined {
  return pickPresent(sources, [
    'bonusWalletBalance',
    'bonusBalance',
    'bonus_balance',
    'bonus',
  ]);
}

function pickPhone(row: Record<string, unknown>): string {
  const snap =
    (row.snapshot as Record<string, unknown> | undefined) ||
    (row.userSnapshot as Record<string, unknown> | undefined) ||
    (row.user as Record<string, unknown> | undefined) ||
    (row.userDetails as Record<string, unknown> | undefined) ||
    {};
  return firstString(
    row.userMobile,
    row.mobile,
    row.phone,
    row.phoneNumber,
    row.mobileNumber,
    row.contact,
    row.Mobile,
    snap.userMobile,
    snap.mobile,
    snap.phone,
    snap.phoneNumber,
    snap.mobileNumber,
    snap.contact,
  ).replace(/\D/g, '');
}

function toStats(raw: unknown): C2cCampaignStats {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    total: Number(r.total ?? 0) || 0,
    pending: Number(r.pending ?? 0) || 0,
    assigned: Number(r.assigned ?? 0) || 0,
    completed: Number(r.completed ?? 0) || 0,
  };
}

export function normalizeC2cCampaign(row: unknown): C2cCampaign {
  const r = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
  const rawCallers = asArray(r.callers ?? r.callerList ?? r.assignedCallers);
  return {
    _id: String(r._id || r.id || ''),
    campaignName: String(r.campaignName || r.name || '').trim(),
    isActive: Boolean(r.isActive ?? r.active ?? false),
    isLead:
      r.isLead === true || String(r.type || '').trim().toLowerCase() === 'lead',
    createdBy: normalizeCreatedBy(r.createdBy ?? r.created_by ?? r.creator),
    updatedBy: normalizeCreatedBy(r.updatedBy ?? r.updated_by ?? r.updater),
    callers: rawCallers
      .map((c) => {
        if (typeof c === 'string') {
          const id = c.trim();
          return id ? { _id: id, name: id } : null;
        }
        const caller = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
        const _id = String(caller._id || caller.id || '').trim();
        const name = firstString(caller.name, caller.userName, caller.fullName);
        if (!_id && !name) return null;
        return {
          _id: _id || name,
          name: name || _id || 'Caller',
          empCode: firstString(caller.empCode) || undefined,
          extensionId: caller.extensionId as string | string[] | undefined,
          assignedOn: coerceDateField(caller.assignedOn),
        };
      })
      .filter((c): c is C2cCampaignCaller => Boolean(c)),
    data: toStats(r.data || r.stats || C2C_EMPTY_STATS),
    createdAt: coerceDateField(r.createdAt ?? r.createdOn),
    updatedAt: coerceDateField(r.updatedAt ?? r.updatedOn),
  };
}

export function extractC2cCampaignList(body: unknown): { items: C2cCampaign[]; total: number } {
  const payload = (resolvePayload(body) ?? {}) as Record<string, unknown>;
  const rawList = pickList(payload);
  const items = rawList.map(normalizeC2cCampaign).filter((c) => c._id);
  const dataObj =
    payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
      ? (payload.data as Record<string, unknown>)
      : null;
  const total =
    Number(payload.total ?? payload.totalCount ?? payload.count ?? dataObj?.total ?? items.length) ||
    items.length;
  return { items, total };
}

export function extractC2cCampaign(body: unknown): C2cCampaign | null {
  const payload = resolvePayload(body);
  if (!payload || typeof payload !== 'object') return null;
  const p = payload as Record<string, unknown>;
  const row = p.campaign ?? p.item ?? payload;
  const campaign = normalizeC2cCampaign(row);
  return campaign._id ? campaign : null;
}

export function extractC2cCampaignCustomers(body: unknown): {
  items: C2cCampaignCustomer[];
  total: number;
} {
  const payload = (resolvePayload(body) ?? {}) as Record<string, unknown>;
  const rawList = pickList(payload);
  const items: C2cCampaignCustomer[] = rawList.map((rowUnknown) => {
    const row = (rowUnknown && typeof rowUnknown === 'object' ? rowUnknown : {}) as Record<
      string,
      unknown
    >;
    const snap =
      (row.snapshot as Record<string, unknown> | undefined) ||
      (row.userSnapshot as Record<string, unknown> | undefined) ||
      (row.user as Record<string, unknown> | undefined) ||
      {};
    const phone = pickPhone(row);
    const userId = firstString(
      row.userId,
      row.dp_id,
      row.dpId,
      snap.userId,
      snap._id,
      snap.dp_id,
    );
    return {
      ...row,
      _id: String(row._id || row.id || ''),
      dp_id: userId,
      userId,
      name: firstString(row.name, row.userName, row.username, snap.name, snap.userName, snap.username),
      mobile: phone,
      phone,
      appName: firstString(row.appName, row.clientName, snap.appName, snap.clientName),
      lastActivity: firstString(row.lastActivity, row.activeUser, snap.lastActivity, snap.activeUser),
      status: String(row.status || '').toLowerCase(),
      assignedTo: row.assignedTo ?? row.assigned_to ?? null,
      assignedAt: firstString(row.assignedAt, row.assigned_at),
      completedAt: firstString(row.completedAt, row.completed_at),
      callId: firstString(row.callId, row.call_id),
    };
  });
  const dataObj =
    payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
      ? (payload.data as Record<string, unknown>)
      : null;
  const total =
    Number(payload.total ?? payload.totalCount ?? payload.count ?? dataObj?.total ?? items.length) ||
    items.length;
  return { items, total };
}

function resolveAuthUrl(row: Record<string, unknown>, payload: Record<string, unknown>): string {
  const direct = firstString(
    row.authUrl,
    row.auth_url,
    row.loginUrl,
    row.login_url,
    row.url,
    row.redirectUrl,
    payload.authUrl,
    payload.loginUrl,
  );
  if (direct) return direct;

  const token = firstString(row.token, row.authToken, row.loginToken, payload.token, payload.authToken);
  if (!token) return '';
  if (/^https?:\/\//i.test(token)) return token;

  const base = firstString(row.authBaseUrl, row.appBaseUrl, payload.authBaseUrl, 'https://laxmi.powerplay247.com').replace(
    /\/$/,
    '',
  );
  return `${base}/auth?token=${encodeURIComponent(token)}`;
}

export function extractC2cNextCampaignCall(body: unknown): C2cNextCampaignCall | null {
  const payload = (resolvePayload(body) ?? {}) as Record<string, unknown>;
  const rowCandidate =
    payload.call ||
    payload.campaignData ||
    payload.nextCall ||
    payload.item ||
    payload.data ||
    payload;
  const row =
    rowCandidate && typeof rowCandidate === 'object' && !Array.isArray(rowCandidate)
      ? (rowCandidate as Record<string, unknown>)
      : null;
  if (!row) return null;

  const sources = collectLeadSources(row, payload);
  const snap = sources.find((s) => s !== row && s !== payload) || {};
  const campaignDataId = firstString(
    row._id,
    row.campaignDataId,
    (row.campaignData as Record<string, unknown> | undefined)?._id,
    row.id,
    payload.campaignDataId,
  );
  const userId = firstString(
    row.userId,
    row.dp_id,
    row.dpId,
    row.user_id,
    snap.userId,
    snap._id,
    snap.dp_id,
    payload.userId,
  );
  const phoneNumber = firstString(pickPhone(row), pickPhone(snap), pickPhone(payload));
  const name = firstString(row.name, row.userName, row.username, snap.name, snap.userName);
  const appName = firstString(row.appName, row.clientName, snap.appName, snap.clientName);
  const lastActivity = pickLastActivityFromSources(sources);
  const balance = pickBalanceFromSources(sources);
  const bonusBalance = pickBonusFromSources(sources);
  const createdAt = pickCreatedAtFromSources(sources);
  const authUrl = resolveAuthUrl(row, payload);

  if (!phoneNumber && !campaignDataId && !userId) return null;

  return {
    campaignDataId,
    userId,
    phoneNumber,
    userMobile: phoneNumber,
    name: name || undefined,
    appName: appName || undefined,
    lastActivity: lastActivity || undefined,
    balance,
    bonusBalance,
    createdAt,
    previousNote: row.previousNote ?? snap.previousNote ?? payload.previousNote,
    authUrl: authUrl || undefined,
    raw: row,
  };
}

export function extractUserRowsFromGetAll(data: unknown): Record<string, unknown>[] {
  const queue: unknown[] = [data];
  const seen = new Set<unknown>();
  while (queue.length) {
    const cur = queue.shift();
    if (cur == null || seen.has(cur)) continue;
    seen.add(cur);
    if (Array.isArray(cur)) {
      return cur.filter((row): row is Record<string, unknown> => Boolean(asRecord(row)));
    }
    const rec = asRecord(cur);
    if (!rec) continue;
    for (const key of ['user', 'users', 'items', 'docs', 'list', 'records', 'payload', 'data']) {
      if (rec[key] != null) queue.push(rec[key]);
    }
  }
  return [];
}

export function unpackC2cWalletSummary(data: unknown): Record<string, unknown> {
  let cur: unknown = data;
  for (let i = 0; i < 4; i += 1) {
    const obj = asRecord(cur);
    if (!obj) break;
    if (
      obj.totalDeposit != null ||
      obj.totalWithdrawal != null ||
      obj.balance != null ||
      obj.bonusWalletBalance != null ||
      obj.walletHistory != null
    ) {
      // Strip timestamps so wallet row dates never overwrite user Created At.
      const {
        createdAt: _c1,
        createdOn: _c2,
        created_at: _c3,
        created_on: _c4,
        updatedAt: _u1,
        updatedOn: _u2,
        ...rest
      } = obj;
      return rest;
    }
    if (obj.payload && typeof obj.payload === 'object' && !Array.isArray(obj.payload)) {
      cur = obj.payload;
      continue;
    }
    if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
      cur = obj.data;
      continue;
    }
    break;
  }
  return asRecord(cur) || {};
}

function pickMatchingUserRow(
  rows: Record<string, unknown>[],
  next: C2cNextCampaignCall,
): Record<string, unknown> | null {
  if (!rows.length) return null;
  const userId = String(next.userId || '').trim();
  const phone = String(next.phoneNumber || '').replace(/\D/g, '').slice(-10);
  const match = rows.find((row) => {
    const id = firstString(row._id, row.userId, row.dp_id, row.dpId);
    if (userId && id && id === userId) return true;
    const mobile = firstString(row.mobile, row.userMobile, row.phone).replace(/\D/g, '').slice(-10);
    return Boolean(phone && mobile && mobile === phone);
  });
  return match || rows[0] || null;
}

function flattenLeadSource(source: unknown, next: C2cNextCampaignCall): unknown[] {
  if (source == null) return [];
  const rows = extractUserRowsFromGetAll(source);
  if (rows.length) {
    const match = pickMatchingUserRow(rows, next);
    return match ? [match] : rows;
  }
  const unwrapped = unwrapLeadPayload(source);
  return unwrapped ? [source, unwrapped] : [source];
}

export function c2cNextCallMissingLeadFields(next: C2cNextCampaignCall | null | undefined): boolean {
  if (!next) return true;
  return (
    !String(next.lastActivity || '').trim() ||
    next.balance == null ||
    next.bonusBalance == null ||
    !String(next.createdAt || '').trim()
  );
}

export function mergeC2cNextCampaignCall(
  next: C2cNextCampaignCall,
  ...sources: unknown[]
): C2cNextCampaignCall {
  const collected = collectLeadSources(
    next,
    next.raw,
    ...sources.flatMap((source) => flattenLeadSource(source, next)),
  );
  const lastActivity = pickLastActivityFromSources(collected) || next.lastActivity;
  const balance = pickBalanceFromSources(collected) ?? next.balance;
  const bonusBalance = pickBonusFromSources(collected) ?? next.bonusBalance;
  const createdAt = pickCreatedAtFromSources(collected) || next.createdAt;
  const name =
    next.name ||
    firstString(...collected.flatMap((row) => [row.name, row.userName, row.username])) ||
    undefined;
  const appName =
    next.appName ||
    firstString(...collected.flatMap((row) => [row.appName, row.clientName, row.app_name])) ||
    undefined;
  return {
    ...next,
    name,
    appName,
    lastActivity: lastActivity || undefined,
    balance,
    bonusBalance,
    createdAt,
  };
}

export async function hydrateC2cNextCampaignCall(
  next: C2cNextCampaignCall,
  fetchers: C2cLeadFetchers,
): Promise<C2cNextCampaignCall> {
  const sources: unknown[] = [];
  const jobs: Array<Promise<void>> = [];

  const pushResult = (value: unknown) => {
    if (value != null) sources.push(value);
  };

  if (next.userId && fetchers.fetchUserById) {
    jobs.push(
      fetchers
        .fetchUserById(next.userId)
        .then(pushResult)
        .catch(() => undefined),
    );
  } else if (next.phoneNumber && fetchers.fetchUserByMobile) {
    jobs.push(
      fetchers
        .fetchUserByMobile(next.phoneNumber)
        .then(pushResult)
        .catch(() => undefined),
    );
  }
  if (next.userId && fetchers.fetchEncryptedUser) {
    jobs.push(
      fetchers
        .fetchEncryptedUser(next.userId)
        .then((value) => pushResult(unwrapLeadPayload(value) || value))
        .catch(() => undefined),
    );
  }
  if (next.userId && fetchers.fetchWalletSummary) {
    jobs.push(
      fetchers
        .fetchWalletSummary(next.userId)
        .then((value) => pushResult(unpackC2cWalletSummary(value)))
        .catch(() => undefined),
    );
  }

  if (jobs.length) await Promise.all(jobs);
  return mergeC2cNextCampaignCall(next, ...sources);
}

export function extractC2cAddCustomersResult(body: unknown): C2cAddCustomersResult {
  const b = (body && typeof body === 'object' && !Array.isArray(body) ? body : {}) as Record<
    string,
    unknown
  >;
  const payload = (resolvePayload(body) ?? {}) as Record<string, unknown>;
  const nested =
    (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
      ? (payload.data as Record<string, unknown>)
      : null) ||
    (b.data && typeof b.data === 'object' && !Array.isArray(b.data)
      ? (b.data as Record<string, unknown>)
      : null);
  const src = { ...nested, ...payload, ...b };
  const inserted = Number(src.inserted ?? src.added ?? src.count ?? nested?.inserted ?? 0) || 0;
  const requested = Number(src.requested ?? src.total ?? nested?.requested ?? 0) || 0;
  return {
    requested,
    inserted,
    skipped: (src.skipped as C2cAddCustomersResult['skipped']) || {},
    summary: firstString(
      b.message,
      payload.message,
      nested?.message,
      typeof src.summary === 'string' ? src.summary : '',
    ),
  };
}

/** Human-readable result for POST /campaign/{id}/data (add userIds). */
export function formatC2cAddCustomersMessage(result: C2cAddCustomersResult): string {
  if (result.summary?.trim()) return result.summary.trim();
  const inserted = result.inserted ?? 0;
  const requested = result.requested ?? 0;
  const skipped = result.skipped || {};
  const skipParts: string[] = [];
  if (skipped.alreadyInCampaign?.count) {
    skipParts.push(`${skipped.alreadyInCampaign.count} already in campaign`);
  }
  if (skipped.inOtherCampaign?.count) {
    skipParts.push(`${skipped.inOtherCampaign.count} in other campaign`);
  }
  if (skipped.blocked?.count) skipParts.push(`${skipped.blocked.count} blocked`);
  if (skipped.notFound?.count) skipParts.push(`${skipped.notFound.count} not found`);
  const base =
    requested > 0
      ? `Inserted ${inserted} of ${requested}`
      : inserted > 0
        ? `Inserted ${inserted} user${inserted === 1 ? '' : 's'} successfully`
        : skipParts.length
          ? 'No new users inserted'
          : 'Users added to C2C campaign successfully';
  return skipParts.length ? `${base} (${skipParts.join(', ')})` : base;
}

/** Normalize mongo / row ids for campaign.addData userIds. */
export function collectC2cUserIds(values: unknown[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const id = String(value ?? '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function formatC2cAssignedLabel(assignedTo: unknown): string {
  if (!assignedTo) return '';
  if (typeof assignedTo === 'string') return assignedTo;
  if (typeof assignedTo !== 'object') return '';
  const a = assignedTo as Record<string, unknown>;
  const name = String(a.name || '').trim();
  const emp = a.empCode ? ` (${a.empCode})` : '';
  if (name) return `${name}${emp}`;
  return String(a._id || '').trim();
}

export function formatC2cPersonLabel(person?: C2cCampaignCreatedBy | null): string {
  const name = String(person?.name || '').trim();
  const emp = String(person?.empCode || '').trim();
  if (name && emp) return `${name} (${emp})`;
  return name || emp || '—';
}

export function formatC2cCreatorLabel(campaign: Pick<C2cCampaign, 'createdBy'>): string {
  return formatC2cPersonLabel(campaign.createdBy);
}

export function formatC2cUpdaterLabel(campaign: Pick<C2cCampaign, 'updatedBy'>): string {
  return formatC2cPersonLabel(campaign.updatedBy);
}

export function formatC2cCallerChipLabel(caller: {
  name?: string;
  empCode?: string;
}): string {
  const name = String(caller.name || '').trim();
  const emp = String(caller.empCode || '').trim();
  if (name && emp) return `${name} · ${emp}`;
  return name || emp || 'Caller';
}

export function c2cCustomerStatusTone(
  status?: string | null,
): 'pending' | 'assigned' | 'completed' | 'muted' {
  const s = String(status || '').toLowerCase();
  if (s === 'completed') return 'completed';
  if (s === 'assigned') return 'assigned';
  if (s === 'pending') return 'pending';
  return 'muted';
}

export function buildC2cCampaignListQuery(params: {
  pageNo?: number;
  itemsPerPage?: number;
  isActive?: boolean | '';
  callerId?: string;
  search?: string;
}): Record<string, string | number | boolean> {
  const query: Record<string, string | number | boolean> = {
    pageNo: params.pageNo ?? 1,
    itemsPerPage: params.itemsPerPage ?? C2C_CAMPAIGN_PAGE_SIZE,
  };
  if (params.isActive === true || params.isActive === false) query.isActive = params.isActive;
  if (params.callerId?.trim()) query.callerId = params.callerId.trim();
  if (params.search?.trim()) query.search = params.search.trim();
  return query;
}

export function buildC2cCampaignDataQuery(params: {
  pageNo?: number;
  itemsPerPage?: number;
  status?: C2cCustomerStatus;
  assignedTo?: string;
  search?: string;
}): Record<string, string | number> {
  const query: Record<string, string | number> = {
    pageNo: params.pageNo ?? 1,
    itemsPerPage: params.itemsPerPage ?? C2C_CAMPAIGN_PAGE_SIZE,
  };
  if (params.status) query.status = params.status;
  if (params.assignedTo?.trim()) query.assignedTo = params.assignedTo.trim();
  if (params.search?.trim()) query.search = params.search.trim();
  return query;
}
