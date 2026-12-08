/**
 * Caller Break System — shared helpers for status / history / summary / C2C gate.
 * Admin-panel-domains GtelCalls breakApi + callerBreakGate parity.
 */

import { display } from './display';
import {
  CALLER_ROLE_IDS,
  isGtelAssignedCxRole,
  matchesCallerHeadName,
} from './callerRoles';

/** True if byRole entry is a plain caller role (by id or name). Excludes caller_head*. */
function isCallerRoleGroup(item: {
  roleId?: unknown;
  _id?: unknown;
  Role_ID?: unknown;
  roleName?: unknown;
  Name?: unknown;
  name?: unknown;
  role?: unknown;
}): boolean {
  const roleId = String(item.roleId || item._id || item.Role_ID || '').trim();
  if (roleId && CALLER_ROLE_IDS.has(roleId)) return true;
  const key = String(item.roleName || item.Name || item.name || item.role || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (!key || key.includes('caller_head') || key.includes('callerhead')) return false;
  // Includes caller_new_more_bot_record* and other plain caller_* variants.
  return key === 'caller' || key === 'caller_new' || key.startsWith('caller_');
}

export const BREAK_BLOCK_MESSAGE = 'You are on break. End break to make calls.';

export type BreakStatus = {
  onBreak: boolean;
  startedAt?: string;
  breakId?: string;
  message?: string;
  raw?: unknown;
};

export type BreakListQuery = {
  subAdminId?: string;
  empCode?: string;
  officeLocation?: string;
  name?: string;
  startDate: string;
  endDate: string;
  pageNo: number;
  itemPerPage: number;
};

export type BreakPagedResult = {
  items: Record<string, unknown>[];
  total: number;
  totalPages: number;
  payload?: unknown;
};

export type DashboardCallerScope = {
  empCodes: Set<string>;
  subAdminIds: Set<string>;
  /** true = show all break rows (no client filter) */
  unrestricted: boolean;
};

/** First non-empty display value, else em dash. */
export function displayBreak(...values: unknown[]): string {
  for (const value of values) {
    const text = display(value);
    if (text !== '—') return text;
  }
  return '—';
}

export function readOnBreak(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const row = payload as Record<string, unknown>;
  if (typeof row.onBreak === 'boolean') return row.onBreak;
  if (typeof row.isOnBreak === 'boolean') return row.isOnBreak;
  if (typeof row.inBreak === 'boolean') return row.inBreak;
  const status = String(row.status || row.breakStatus || '').toUpperCase();
  return (
    status === 'ON_BREAK' ||
    status === 'BREAK' ||
    status === 'STARTED' ||
    status === 'IN_BREAK'
  );
}

/** Unwrap secureApi / nested SubAdmin payload shapes. */
export function resolveBreakPayload(body: unknown): Record<string, unknown> | null {
  if (!body || typeof body !== 'object') return null;
  const root = body as Record<string, unknown>;
  const nested =
    (root.payload && typeof root.payload === 'object'
      ? (root.payload as Record<string, unknown>)
      : null) ||
    (root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : null) ||
    root;
  if (nested.payload && typeof nested.payload === 'object') {
    return nested.payload as Record<string, unknown>;
  }
  return nested;
}

export function parseBreakStatus(body: unknown, message = ''): BreakStatus {
  const payload = resolveBreakPayload(body) || {};
  return {
    onBreak: readOnBreak(payload),
    startedAt: String(
      payload.startedAt ||
        payload.breakStartedAt ||
        payload.startTime ||
        payload.startDate ||
        '',
    ),
    breakId: String(payload.breakId || payload._id || ''),
    message,
    raw: payload,
  };
}

export function cleanBreakQuery(query: BreakListQuery): Record<string, unknown> {
  return {
    subAdminId: query.subAdminId || '',
    empCode: query.empCode || '',
    officeLocation: query.officeLocation || '',
    startDate: query.startDate,
    endDate: query.endDate,
    pageNo: query.pageNo,
    itemPerPage: query.itemPerPage,
  };
}

function pickList(payload: unknown, keys: string[]): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  const row = payload as Record<string, unknown>;
  for (const key of keys) {
    if (Array.isArray(row[key])) return row[key] as unknown[];
  }
  return [];
}

export function normalizeBreakPagedResult(
  body: unknown,
  query: BreakListQuery,
  listKeys: string[],
): BreakPagedResult {
  const payload = resolveBreakPayload(body) || body;
  const allItems = pickList(payload, listKeys).filter(
    (item): item is Record<string, unknown> =>
      !!item && typeof item === 'object' && !Array.isArray(item),
  );
  const perPage = Math.max(1, Number(query.itemPerPage) || 20);
  const pageNo = Math.max(1, Number(query.pageNo) || 1);
  const payloadObj =
    payload && typeof payload === 'object' && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : {};

  const total =
    Number(
      payloadObj.total ??
        payloadObj.totalCount ??
        payloadObj.totalRecords ??
        payloadObj.count ??
        allItems.length,
    ) || allItems.length;

  const apiPages = Number(
    payloadObj.totalPages ?? payloadObj.pages ?? payloadObj.pageCount ?? 0,
  );

  let items = allItems;
  if (allItems.length > perPage && allItems.length >= total) {
    const start = (pageNo - 1) * perPage;
    items = allItems.slice(start, start + perPage);
  }

  const totalPages = Math.max(
    1,
    apiPages || Math.ceil((total || allItems.length) / perPage) || 1,
  );

  return { items, total: total || allItems.length, totalPages, payload };
}

export function normalizeBreakHistory(
  body: unknown,
  query: BreakListQuery,
): BreakPagedResult {
  return normalizeBreakPagedResult(body, query, ['items', 'list', 'history', 'docs']);
}

export function normalizeBreakSummary(
  body: unknown,
  query: BreakListQuery,
): BreakPagedResult {
  return normalizeBreakPagedResult(body, query, ['items', 'list', 'summary', 'docs']);
}

/** seconds / ms / "HH:MM:SS" → readable */
export function formatBreakDuration(value: unknown): string {
  if (value == null || value === '') return '—';
  if (typeof value === 'string' && /:/.test(value) && !/^\d+$/.test(value)) {
    return value;
  }
  let seconds = Number(value);
  if (!Number.isFinite(seconds)) return String(value);
  if (seconds > 100000) seconds = Math.floor(seconds / 1000);
  seconds = Math.max(0, Math.floor(seconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function parseBreakStartMs(value: unknown): number | null {
  if (value == null || value === '') return null;
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value > 1e12 ? value : value * 1000;
  }
  const text = String(value).trim();
  if (!text) return null;
  const ms = Date.parse(text);
  if (!Number.isNaN(ms)) return ms;
  const match = text.match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/,
  );
  if (match) {
    const dt = new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
      Number(match[4]),
      Number(match[5]),
      Number(match[6] || 0),
    );
    if (!Number.isNaN(dt.getTime())) return dt.getTime();
  }
  return null;
}

export function formatBreakElapsedClock(totalSeconds: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatBreakWhen(value: unknown): string {
  const text = displayBreak(value);
  if (text === '—') return '—';
  const ms = parseBreakStartMs(text);
  if (ms == null) return text;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(new Date(ms));
  } catch {
    return text;
  }
}

function empLookupKeys(value: unknown): string[] {
  const raw = String(value ?? '').trim();
  if (!raw) return [];
  const keys = new Set<string>([raw, raw.toLowerCase()]);
  const digits = raw.replace(/\D/g, '');
  if (digits) keys.add(digits);
  return Array.from(keys);
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    const text = String(value ?? '').trim();
    if (text) return text;
  }
  return '';
}

function samePerson(
  admin: Record<string, unknown>,
  roleId: string,
  userId: string,
  empCode: string,
): boolean {
  const adminId = String(admin._id || '').trim();
  const adminRoleId = String(admin.Role_ID || admin.roleId || '').trim();
  const adminEmp = String(admin.empCode || '').trim();
  if (userId && adminId === userId) return true;
  if (empCode && adminEmp && adminEmp === empCode && (!roleId || adminRoleId === roleId)) {
    return true;
  }
  return Boolean(roleId && adminRoleId === roleId && userId && adminId === userId);
}

function selfNamesFromDirectory(
  byRole: unknown[],
  roleId: string,
  userId: string,
  empCode: string,
): string[] {
  const names: string[] = [];
  for (const role of byRole) {
    if (!role || typeof role !== 'object') continue;
    const subAdmins = (role as { subAdmins?: unknown[] }).subAdmins;
    if (!Array.isArray(subAdmins)) continue;
    for (const admin of subAdmins) {
      if (!admin || typeof admin !== 'object') continue;
      const row = admin as Record<string, unknown>;
      if (!samePerson(row, roleId, userId, empCode)) continue;
      for (const name of [row.name, row.realName, row.chatName]) {
        const text = String(name || '').trim();
        if (text) names.push(text);
      }
    }
  }
  return names;
}

function roleNameForId(
  groups: unknown[],
  roleId: string,
  userId: string,
  empCode: string,
): string {
  const wanted = roleId.trim().toLowerCase();
  const byId = wanted
    ? groups.find((role) => {
        if (!role || typeof role !== 'object') return false;
        const row = role as Record<string, unknown>;
        const id = String(row.roleId || row._id || row.Role_ID || '')
          .trim()
          .toLowerCase();
        return id === wanted;
      })
    : undefined;
  const match =
    byId ||
    groups.find((role) => {
      if (!role || typeof role !== 'object') return false;
      const subAdmins = (role as { subAdmins?: unknown[] }).subAdmins;
      return (
        Array.isArray(subAdmins) &&
        subAdmins.some(
          (admin) =>
            admin &&
            typeof admin === 'object' &&
            samePerson(admin as Record<string, unknown>, roleId, userId, empCode),
        )
      );
    });
  if (!match || typeof match !== 'object') return '';
  const row = match as Record<string, unknown>;
  return firstText(row.roleName, row.Name, row.name, row.role);
}

/**
 * Break History/Summary visibility:
 * - Normal roles → unrestricted
 * - Assigned-CX → only callers allotted via callerHead (dashboard parity)
 */
export function buildBreakDashboardScope(args: {
  byRole: unknown;
  empCodeFilter?: string;
  roleId: string;
  userId: string;
  loginEmpCode: string;
  loginNames: string[];
  userRoles?: unknown;
}): DashboardCallerScope {
  const empty: DashboardCallerScope = {
    empCodes: new Set(),
    subAdminIds: new Set(),
    unrestricted: false,
  };

  const byRole = Array.isArray(args.byRole) ? args.byRole : [];
  const roleName = roleNameForId(byRole, args.roleId, args.userId, args.loginEmpCode);
  const restrictToOwnCallers = isGtelAssignedCxRole(
    args.roleId,
    args.userRoles && typeof args.userRoles === 'object' && !Array.isArray(args.userRoles)
      ? (args.userRoles as Record<string, unknown>)
      : null,
    roleName,
  );

  if (!restrictToOwnCallers) {
    return { ...empty, unrestricted: true };
  }

  const matchNames = Array.from(
    new Set([
      ...args.loginNames.map((n) => String(n || '').trim()).filter(Boolean),
      ...selfNamesFromDirectory(byRole, args.roleId, args.userId, args.loginEmpCode),
    ]),
  );

  const empCodes = new Set<string>();
  const subAdminIds = new Set<string>();
  const empFilter = String(args.empCodeFilter || '')
    .trim()
    .toLowerCase();

  for (const role of byRole) {
    if (!role || typeof role !== 'object') continue;
    if (!isCallerRoleGroup(role as { roleName?: unknown; Name?: unknown; name?: unknown })) {
      continue;
    }
    const subAdmins = (role as { subAdmins?: unknown[] }).subAdmins;
    if (!Array.isArray(subAdmins)) continue;
    for (const admin of subAdmins) {
      if (!admin || typeof admin !== 'object') continue;
      const row = admin as Record<string, unknown>;
      const allotted = matchNames.some((name) => matchesCallerHeadName(row.callerHead, name));
      if (!allotted) continue;
      const code = String(row.empCode || '').trim();
      if (empFilter) {
        const keys = empLookupKeys(code).map((k) => k.toLowerCase());
        if (!keys.includes(empFilter) && !keys.some((k) => k.includes(empFilter))) {
          continue;
        }
      }
      empLookupKeys(code).forEach((k) => empCodes.add(k));
      const id = String(row._id || row.subAdminId || '').trim();
      if (id) {
        subAdminIds.add(id);
        subAdminIds.add(id.toLowerCase());
      }
    }
  }

  if (!empCodes.size && !subAdminIds.size) {
    return { empCodes, subAdminIds, unrestricted: true };
  }

  return { empCodes, subAdminIds, unrestricted: false };
}

export function isBreakRowInDashboardScope(
  row: Record<string, unknown> | null | undefined,
  scope: DashboardCallerScope,
): boolean {
  if (scope.unrestricted) return true;
  if (!row) return false;
  const emp = String(row.empCode || row.emp_code || '').trim();
  const subId = String(row.subAdminId || row._id || '').trim();
  for (const key of empLookupKeys(emp)) {
    if (scope.empCodes.has(key)) return true;
  }
  if (subId && (scope.subAdminIds.has(subId) || scope.subAdminIds.has(subId.toLowerCase()))) {
    return true;
  }
  return false;
}

/* —— In-memory C2C break gate (admin callerBreakGate parity) —— */

let onBreakFlag = false;
let lastFetchedAt = 0;
let fetchInFlight: Promise<boolean> | null = null;
const listeners = new Set<() => void>();
const BREAK_STATUS_TTL_MS = 15_000;

const notifyBreakListeners = () => {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      /* ignore */
    }
  });
};

export function isCallerOnBreak(): boolean {
  return onBreakFlag;
}

export function setCallerOnBreak(value: boolean): void {
  if (onBreakFlag === value) {
    lastFetchedAt = Date.now();
    return;
  }
  onBreakFlag = value;
  lastFetchedAt = Date.now();
  notifyBreakListeners();
}

export function subscribeCallerBreak(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Fresh status via injected fetcher (secureApi adapter). Cached briefly.
 */
export async function ensureCallerBreakStatus(
  fetchStatus: () => Promise<BreakStatus>,
): Promise<boolean> {
  const now = Date.now();
  if (fetchInFlight) return fetchInFlight;
  if (now - lastFetchedAt < BREAK_STATUS_TTL_MS) return onBreakFlag;

  fetchInFlight = (async () => {
    try {
      const status = await fetchStatus();
      setCallerOnBreak(status.onBreak);
      return status.onBreak;
    } catch {
      return onBreakFlag;
    } finally {
      fetchInFlight = null;
    }
  })();

  return fetchInFlight;
}
