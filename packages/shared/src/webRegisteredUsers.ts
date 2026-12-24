/**
 * Web-registered users — POST /User/web-registered-users
 * Opened from Dashboard KPI "Total Registered Users Web Today".
 */

export const WEB_REGISTERED_USERS_HREF = '/web-registered-users';
export const WEB_REGISTERED_USERS_DEFAULT_PAGE_SIZE = 10;

export type WebRegisteredUsersFilters = {
  name: string;
  mobile: string;
  state: string;
  city: string;
  clientName: string;
  played: string;
  blockUser: boolean;
  min: string;
  max: string;
};

export type WebRegisteredUser = {
  _id: string;
  name: string;
  mobile: string;
  email: string;
  city: string;
  state: string;
  clientName: string;
  played: string;
  balance: number | null;
  bonusWalletBalance: number | null;
  createdOn: string;
  activeUser: string;
  deviceType: string;
  empCode: string;
  blockUser: boolean;
};

export type WebRegisteredUsersResult = {
  items: WebRegisteredUser[];
  total: number;
  totalPages: number;
};

export type WebRegisteredUsersPayload = {
  startDate: string;
  endDate: string;
  pageNo: number;
  itemsPerPage: number;
  filter?: Record<string, unknown>;
};

const LIST_KEYS = ['items', 'users', 'user', 'list', 'data', 'rows'] as const;
const TOTAL_KEYS = ['total', 'count', 'totalCount', 'totalUsers'] as const;
const PAGE_KEYS = ['totalPages', 'pages', 'pageCount'] as const;

const text = (value: unknown) => String(value ?? '').trim();

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const toAmount = (value: unknown): number | null => {
  if (value === '' || value == null) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const toBool = (value: unknown): boolean =>
  value === true || value === 'true' || value === 1 || value === '1';

export const emptyWebRegisteredUsersFilters = (): WebRegisteredUsersFilters => ({
  name: '',
  mobile: '',
  state: '',
  city: '',
  clientName: '',
  played: '',
  blockUser: false,
  min: '',
  max: '',
});

/** Match the live Web Registered Users panel: omit empty filter keys. */
export function buildWebRegisteredUsersPayload(opts: {
  startDate: string;
  endDate: string;
  pageNo: number;
  itemsPerPage: number;
  filter: WebRegisteredUsersFilters;
}): WebRegisteredUsersPayload {
  const payload: WebRegisteredUsersPayload = {
    startDate: text(opts.startDate),
    endDate: text(opts.endDate),
    pageNo: Math.max(1, Number(opts.pageNo) || 1),
    itemsPerPage: Math.max(1, Number(opts.itemsPerPage) || WEB_REGISTERED_USERS_DEFAULT_PAGE_SIZE),
  };

  const filter: Record<string, unknown> = {};
  const name = text(opts.filter.name);
  const mobile = text(opts.filter.mobile);
  const state = text(opts.filter.state);
  const city = text(opts.filter.city);
  const clientName = text(opts.filter.clientName);
  const played = text(opts.filter.played);
  const min = text(opts.filter.min);
  const max = text(opts.filter.max);

  if (name) filter.name = name;
  if (mobile) filter.mobile = mobile;
  if (state) filter.state = state;
  if (city) filter.city = city;
  if (clientName) filter.clientName = clientName;
  if (played) filter.played = played;
  if (opts.filter.blockUser) filter.blockUser = true;
  if (min) {
    const num = Number(min);
    if (Number.isFinite(num)) filter.min = num;
  }
  if (max) {
    const num = Number(max);
    if (Number.isFinite(num)) filter.max = num;
  }

  if (Object.keys(filter).length) payload.filter = filter;
  return payload;
}

function collectEnvelopes(raw: unknown): Record<string, unknown>[] {
  const envelopes: Record<string, unknown>[] = [];
  const seen = new Set<Record<string, unknown>>();
  const push = (value: unknown) => {
    const rec = asRecord(value);
    if (!rec || seen.has(rec)) return;
    seen.add(rec);
    envelopes.push(rec);
  };

  push(raw);
  for (const envelope of [...envelopes]) {
    for (const key of ['payload', 'data', 'result']) push(envelope[key]);
  }
  for (const envelope of [...envelopes]) {
    for (const key of ['payload', 'data']) push(envelope[key]);
  }
  return envelopes;
}

function firstArray(raw: unknown, envelopes: Record<string, unknown>[]): unknown[] {
  if (Array.isArray(raw)) return raw;
  for (const envelope of envelopes) {
    for (const key of LIST_KEYS) {
      const value = envelope[key];
      if (Array.isArray(value)) return value;
    }
  }
  return [];
}

function firstNumber(envelopes: Record<string, unknown>[], keys: readonly string[]): number {
  for (const envelope of envelopes) {
    for (const key of keys) {
      const num = Number(envelope[key]);
      if (Number.isFinite(num) && num >= 0) return num;
    }
  }
  return 0;
}

function mapUser(raw: unknown): WebRegisteredUser | null {
  const row = asRecord(raw);
  if (!row) return null;
  const nested = asRecord(row.user) || asRecord(row.payload);
  const src = nested ? { ...nested, ...row } : row;
  const id = text(src._id ?? src.id ?? src.userId);
  const name = text(src.name ?? src.userName);
  const mobile = text(src.mobile ?? src.phone);
  if (!id && !name && !mobile) return null;
  return {
    _id: id,
    name,
    mobile,
    email: text(src.email),
    city: text(src.city),
    state: text(src.state),
    clientName: text(src.clientName ?? src.appName),
    played: Array.isArray(src.played) ? src.played.map(text).filter(Boolean).join(', ') : text(src.played),
    balance: toAmount(src.balance),
    bonusWalletBalance: toAmount(src.bonusWalletBalance ?? src.bonusBalance),
    createdOn: text(src.createdOn ?? src.createdAt),
    activeUser: text(src.activeUser ?? src.lastActivity),
    deviceType: text(src.deviceType),
    empCode: text(src.empCode ?? src.emp_code),
    blockUser: toBool(src.blockUser),
  };
}

export function parseWebRegisteredUsersResponse(
  raw: unknown,
  fallback: { pageNo: number; itemsPerPage: number },
): WebRegisteredUsersResult {
  const envelopes = collectEnvelopes(raw);
  const items = firstArray(raw, envelopes)
    .map(mapUser)
    .filter((row): row is WebRegisteredUser => Boolean(row));
  const itemsPerPage = Math.max(1, fallback.itemsPerPage || WEB_REGISTERED_USERS_DEFAULT_PAGE_SIZE);
  const total = firstNumber(envelopes, TOTAL_KEYS) || items.length;
  const explicitPages = firstNumber(envelopes, PAGE_KEYS);
  const totalPages = explicitPages || Math.max(1, Math.ceil(total / itemsPerPage) || 1);
  return { items, total, totalPages };
}

export function formatWebRegisteredAmount(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `₹${value.toLocaleString('en-IN')}`;
}
