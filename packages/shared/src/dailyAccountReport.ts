/**
 * Daily Account Report — shared types, normalizers, validators, labels.
 * Desktop + mobile both consume this; no DOM / Electron / fetch here.
 * Ported from admin-panel-domains DailyAccountReport (dailyAccountApi /
 * midAllotmentApi / midDailyBalanceApi) onto the ganesha secureApi contract.
 */
import { asList } from './api/parse';

export type UpdatedBy = {
  userId: string;
  userName: string;
};

export type BankAccount = {
  _id: string;
  bankName: string;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  accountType: string;
  displayName: string;
  status: string;
};

export type MidChargeKind = 'gst' | 'commission';
export type MidChargePaymentStatus = 'paid' | 'pending';

export type MidChargeInfo = {
  applicable: boolean;
  percentage: number | null;
  paymentStatus: MidChargePaymentStatus | '';
  paidOn: string | null;
  effectiveFrom: string;
};

export type MidRecord = {
  _id: string;
  mid: string;
  displayName: string;
  phoneNumber: string;
  upiId: string;
  bankAccountId: string;
  bankLabel: string;
  source: string;
  sourceAccountId: string;
  status: string;
  gst: MidChargeInfo | null;
  commission: MidChargeInfo | null;
};

export type MidAllotment = {
  _id: string;
  midId: string;
  mid: string;
  subAdminId: string;
  subAdminName: string;
  empCode: string;
  active: boolean;
  assignedAt: string;
  remark: string;
  previousAllotmentId: string;
  deactivatedAt: string;
  deactivateReason: string;
  replacedBy: string;
  assignedByName: string;
  updatedByName: string;
};

export type BalanceType = 'open' | 'close';

export type BalanceImage = {
  key: string;
  url: string;
};

export type DailyBalanceRow = {
  _id: string;
  midAllotmentId: string;
  midId: string;
  mid: string;
  subAdminId: string;
  subAdminName: string;
  date: string;
  type: BalanceType | string;
  amount: number;
  image: BalanceImage | null;
  remark: string;
  updatedByName: string;
  createdOn: string;
  updatedOn: string;
};

export type DaySheetItem = {
  midId: string;
  mid: string;
  subAdminId: string;
  subAdminName: string;
  date: string;
  open: DailyBalanceRow | null;
  close: DailyBalanceRow | null;
  gst: MidChargeInfo | null;
  commission: MidChargeInfo | null;
};

/** Renamed from `SubAdminOption` to avoid colliding with `midLimits.ts`'s export of the same name. */
export type DarSubAdminOption = {
  id: string;
  label: string;
  name: string;
  empCode: string;
  /** Prefer for allotment search / option primary line. */
  realName: string;
  /** Pseudo / chat name when different from realName. */
  pseudoName: string;
};

export type ListResult<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
};

export const PAGE_SIZE = 20;
export const ACCOUNT_TYPES = ['savings', 'current'] as const;
export const MID_SOURCES = ['manual', 'payoutAccount', 'payinAccount'] as const;

export const SOURCE_LABELS: Record<string, string> = {
  manual: 'Manual',
  payoutAccount: 'Payout account',
  payinAccount: 'Payin account',
};

const text = (value: unknown): string => {
  if (value == null) return '';
  if (typeof value === 'object') return '';
  return String(value).trim();
};

/** Resolve Mongo / nested `_id` / `$oid` / plain string ids safely. */
export function idOf(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const nestedId = obj._id;
    if (nestedId && typeof nestedId === 'object') {
      const nested = nestedId as Record<string, unknown>;
      return text(nested.$oid || nested.id || nested._id);
    }
    return text(obj._id || obj.id || obj.$oid);
  }
  return '';
}

const toAmount = (value: unknown): number | null => {
  if (value === '' || value == null) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const toDateOnly = (value: unknown): string => {
  const raw = text(value);
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
};

const firstText = (...values: unknown[]): string => {
  for (const value of values) {
    if (value == null || value === '') continue;
    if (typeof value === 'object') {
      const nested = value as Record<string, unknown>;
      const id = text(String(nested._id || nested.id || ''));
      if (id) return id;
      continue;
    }
    const next = text(value);
    if (next) return next;
  }
  return '';
};

const firstAmount = (...values: unknown[]): number | null => {
  for (const value of values) {
    const amount = toAmount(value);
    if (amount != null) return amount;
  }
  return null;
};

const asObject = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

/** Secure API already unwraps `{payload: ...}` / decrypted envelopes — this handles any remaining nesting. */
function unwrapListPayload(data: unknown): Record<string, unknown> {
  if (!data || typeof data !== 'object') return {};
  let cur = data as Record<string, unknown>;
  for (let i = 0; i < 3; i += 1) {
    if (Array.isArray(cur)) return { items: cur };
    if (
      Array.isArray(cur.items) ||
      Array.isArray(cur.docs) ||
      Array.isArray(cur.list) ||
      Array.isArray(cur.data)
    ) {
      return cur;
    }
    if (cur.payload && typeof cur.payload === 'object') {
      cur = cur.payload as Record<string, unknown>;
      continue;
    }
    break;
  }
  return cur;
}

function pickItems(payload: Record<string, unknown>): unknown[] {
  if (Array.isArray(payload.items)) return payload.items;
  if (Array.isArray(payload.docs)) return payload.docs;
  if (Array.isArray(payload.list)) return payload.list;
  if (Array.isArray(payload.data)) return payload.data as unknown[];
  return asList(payload);
}

function toList<T extends { _id: string }>(
  data: unknown,
  mapRow: (row: unknown) => T,
  page: number,
  limit: number,
): ListResult<T> {
  const payload = unwrapListPayload(data);
  const items = pickItems(payload).map(mapRow).filter((item) => item._id);
  return {
    items,
    total: Number(payload.total ?? payload.totalCount ?? items.length) || 0,
    page: Number(payload.page) || page,
    limit: Number(payload.limit) || limit,
  };
}

/** Drop empty optional string fields before create (keeps payloads lean). */
export function omitEmpty<T extends Record<string, unknown>>(body: T): Partial<T> {
  const next: Partial<T> = {};
  (Object.entries(body) as Array<[keyof T, unknown]>).forEach(([key, value]) => {
    if (value === '' || value === undefined || value === null) return;
    next[key] = value as T[keyof T];
  });
  return next;
}

function bankIdOf(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  const obj = value as Record<string, unknown>;
  return text(obj._id || obj.id);
}

function bankLabelOf(value: unknown): string {
  if (!value || typeof value === 'string') return '';
  const obj = value as Record<string, unknown>;
  const name = text(obj.displayName || obj.bankName);
  const number = text(obj.accountNumber);
  return [name, number].filter(Boolean).join(' · ');
}

export function bankOptionLabel(account: BankAccount): string {
  const name = account.displayName || account.bankName || 'Bank';
  const number = account.accountNumber ? ` · ${account.accountNumber}` : '';
  const status = account.status && account.status !== 'active' ? ` (${account.status})` : '';
  return `${name}${number}${status}`;
}

export function sourceLabel(value: string): string {
  return SOURCE_LABELS[value] || value || 'Manual';
}

/** Normalize a raw `gst` / `commission` sub-document into `MidChargeInfo` (or null when absent). */
export function normalizeMidCharge(value: unknown): MidChargeInfo | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const paymentStatusRaw = text(row.paymentStatus).toLowerCase();
  const paymentStatus: MidChargePaymentStatus | '' =
    paymentStatusRaw === 'paid' || paymentStatusRaw === 'pending' ? paymentStatusRaw : '';
  return {
    applicable: Boolean(row.applicable),
    percentage: toAmount(row.percentage),
    paymentStatus,
    paidOn: text(row.paidOn) || null,
    effectiveFrom: text(row.effectiveFrom),
  };
}

/** Parse a GST / commission percentage input (0–100), returns `undefined` when invalid. */
export function parseChargePercentage(raw: string): number | undefined {
  const value = Number(String(raw || '').trim());
  if (!Number.isFinite(value) || value < 0 || value > 100) return undefined;
  return value;
}

export type ChargeFormSlice = {
  applicable: boolean;
  percentage: string;
};

/** One POST `/midCharges` op produced by `planMidChargeSync`. */
export type MidChargeSyncOp =
  | { kind: MidChargeKind; applicable: false }
  | { kind: MidChargeKind; applicable: true; percentage: number };

export function emptyChargeForm(): ChargeFormSlice {
  return { applicable: false, percentage: '' };
}

export function chargeFormFromInfo(info: MidChargeInfo | null | undefined): ChargeFormSlice {
  return {
    applicable: Boolean(info?.applicable),
    percentage:
      info?.percentage == null || Number.isNaN(Number(info.percentage)) ? '' : String(info.percentage),
  };
}

export function midChargeKindLabel(kind: MidChargeKind): string {
  return kind === 'gst' ? 'GST' : 'Commission';
}

export function formatMidChargeLabel(info: MidChargeInfo | null | undefined): string {
  if (!info) return 'Add';
  if (!info.applicable) return 'Off · Add';
  const pct = info.percentage == null ? '—' : `${Number(info.percentage)}%`;
  const pay = info.paymentStatus || 'pending';
  return `${pct} · ${pay}`;
}

export function defaultMidChargeInfo(): MidChargeInfo {
  return {
    applicable: false,
    percentage: null,
    paymentStatus: '',
    paidOn: null,
    effectiveFrom: '',
  };
}

/**
 * Prefer the server's charge document when present; otherwise keep local patch fields.
 * Accepts common envelopes: `{ charge }`, `{ gst }`, `{ commission }`, `{ data }`, or the doc itself.
 */
export function midChargeFromApiPayload(data: unknown): MidChargeInfo | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;
  const nested =
    obj.charge ??
    obj.value ??
    obj.gst ??
    obj.commission ??
    (obj.data && typeof obj.data === 'object' ? obj.data : undefined) ??
    obj;
  return normalizeMidCharge(nested);
}

/**
 * Pure planner for MID create/edit charge sync.
 * Callers execute each op via their platform `setMidCharge` (desktop secureApi / mobile).
 */
export function planMidChargeSync(input: {
  gst: ChargeFormSlice;
  commission: ChargeFormSlice;
  previous?: {
    gst: MidChargeInfo | null;
    commission: MidChargeInfo | null;
  };
}): MidChargeSyncOp[] {
  const ops: MidChargeSyncOp[] = [];

  const queue = (kind: MidChargeKind, slice: ChargeFormSlice, prior: MidChargeInfo | null | undefined) => {
    if (!slice.applicable) {
      // First create: leave null until set. Edit: turn off if it was on.
      if (prior?.applicable) ops.push({ kind, applicable: false });
      return;
    }
    const percentage = parseChargePercentage(slice.percentage);
    if (percentage == null) {
      throw new Error(
        kind === 'gst'
          ? 'Enter a valid GST percentage (0–100)'
          : 'Enter a valid commission percentage (0–100)',
      );
    }
    ops.push({ kind, applicable: true, percentage });
  };

  queue('gst', input.gst, input.previous?.gst);
  queue('commission', input.commission, input.previous?.commission);
  return ops;
}

export function normalizeBankAccount(row: unknown): BankAccount {
  const obj = (row || {}) as Record<string, unknown>;
  return {
    _id: text(obj._id || obj.id),
    bankName: text(obj.bankName ?? obj.bank_name ?? obj.bank),
    accountHolderName: text(obj.accountHolderName ?? obj.account_holder_name ?? obj.holderName),
    accountNumber: text(obj.accountNumber ?? obj.account_number),
    ifscCode: text(obj.ifscCode ?? obj.ifsc_code ?? obj.ifsc),
    accountType: text(obj.accountType ?? obj.account_type),
    displayName: text(obj.displayName ?? obj.display_name),
    status: text(obj.status) || 'active',
  };
}

export function normalizeMid(row: unknown): MidRecord {
  const obj = (row || {}) as Record<string, unknown>;
  return {
    _id: text(obj._id || obj.id),
    mid: text(obj.mid),
    displayName: text(obj.displayName),
    phoneNumber: text(obj.phoneNumber),
    upiId: text(obj.upiId),
    bankAccountId: bankIdOf(obj.bankAccountId ?? obj.bankAccount),
    bankLabel: bankLabelOf(obj.bankAccount ?? obj.bankAccountId),
    source: text(obj.source) || 'manual',
    sourceAccountId: text(obj.sourceAccountId),
    status: text(obj.status) || 'active',
    gst: normalizeMidCharge(obj.gst),
    commission: normalizeMidCharge(obj.commission),
  };
}

export function normalizeAllotment(row: unknown): MidAllotment {
  const obj = (row || {}) as Record<string, unknown>;
  const midIdRaw = obj.midId as Record<string, unknown> | string | undefined;
  const midRaw = obj.mid as Record<string, unknown> | string | undefined;
  const subAdminIdRaw = obj.subAdminId as Record<string, unknown> | string | undefined;
  return {
    _id: text(obj._id || obj.id),
    midId: text(
      (typeof midIdRaw === 'object' ? midIdRaw?._id : midIdRaw) ??
        (typeof midRaw === 'object' ? midRaw?._id : undefined),
    ),
    mid: text(
      (typeof midRaw === 'object' ? midRaw?.mid || midRaw?.displayName : midRaw) ?? obj.midName,
    ),
    subAdminId: text(typeof subAdminIdRaw === 'object' ? subAdminIdRaw?._id : subAdminIdRaw),
    subAdminName: text(
      obj.subAdminName ??
        (typeof subAdminIdRaw === 'object' ? subAdminIdRaw?.name : undefined) ??
        (obj.subAdmin as Record<string, unknown> | undefined)?.name ??
        '',
    ),
    empCode: text(obj.empCode ?? (typeof subAdminIdRaw === 'object' ? subAdminIdRaw?.empCode : undefined)),
    active: obj.active !== false,
    assignedAt: text(obj.assignedAt ?? obj.createdOn),
    remark: text(obj.remark),
    previousAllotmentId: text(obj.previousAllotmentId),
    deactivatedAt: text(obj.deactivatedAt),
    deactivateReason: text(obj.deactivateReason),
    replacedBy: text(obj.replacedBy),
    assignedByName: text(
      (obj.assignedBy as Record<string, unknown> | undefined)?.userName ||
        (obj.assignedBy as Record<string, unknown> | undefined)?.name,
    ),
    updatedByName: text(
      (obj.updatedBy as Record<string, unknown> | undefined)?.userName ||
        (obj.updatedBy as Record<string, unknown> | undefined)?.name,
    ),
  };
}

function normalizeImage(value: unknown): BalanceImage | null {
  if (!value) return null;
  if (typeof value === 'string') {
    const url = value.trim();
    return url ? { key: '', url } : null;
  }
  const obj = value as Record<string, unknown>;
  const url = text(obj.url || obj.location || obj.path);
  const key = text(obj.key || obj.Key);
  if (!url && !key) return null;
  return { key, url };
}

export function normalizeDailyBalance(row: unknown): DailyBalanceRow {
  const obj = (row || {}) as Record<string, unknown>;
  const midRaw = obj.mid as Record<string, unknown> | string | undefined;
  const subAdminIdRaw = obj.subAdminId as Record<string, unknown> | string | undefined;
  return {
    _id: idOf(obj._id) || idOf(obj.id) || text(obj._id || obj.id),
    midAllotmentId: idOf(obj.midAllotmentId) || text(obj.midAllotmentId),
    midId: idOf(obj.midId) || idOf(obj.mid),
    mid: text(
      (typeof midRaw === 'object' ? midRaw?.mid : midRaw) ||
        (typeof midRaw === 'object' ? midRaw?.displayName : undefined) ||
        obj.midName,
    ),
    subAdminId: idOf(obj.subAdminId) || idOf(obj.subAdmin),
    subAdminName: text(
      obj.subAdminName ??
        (typeof subAdminIdRaw === 'object' ? subAdminIdRaw?.name : undefined) ??
        (obj.subAdmin as Record<string, unknown> | undefined)?.name,
    ),
    date: toDateOnly(obj.date),
    type: text(obj.type).toLowerCase() || 'open',
    amount: Number(obj.amount) || 0,
    image: normalizeImage(obj.image),
    remark: text(obj.remark),
    updatedByName: text(
      (obj.updatedBy as Record<string, unknown> | undefined)?.userName ||
        (obj.updatedBy as Record<string, unknown> | undefined)?.name,
    ),
    createdOn: text(obj.createdOn),
    updatedOn: text(obj.updatedOn),
  };
}

export function normalizeDaySheetItem(row: unknown): DaySheetItem {
  const obj = (row || {}) as Record<string, unknown>;
  const openRaw = obj.open ?? obj.opening ?? null;
  const closeRaw = obj.close ?? obj.closing ?? null;
  const open = openRaw ? normalizeDailyBalance(openRaw) : null;
  const close = closeRaw ? normalizeDailyBalance(closeRaw) : null;
  const midRaw = obj.mid as Record<string, unknown> | string | undefined;
  const midObj = asObject(midRaw);
  return {
    midId:
      idOf(obj.midId) ||
      open?.midId ||
      close?.midId ||
      idOf(obj.mid) ||
      '',
    mid: text(
      (typeof midRaw === 'object' ? midRaw?.mid : midRaw) ?? open?.mid ?? close?.mid,
    ),
    subAdminId:
      idOf(obj.subAdminId) ||
      open?.subAdminId ||
      close?.subAdminId ||
      idOf(obj.subAdmin) ||
      '',
    subAdminName: text(obj.subAdminName ?? open?.subAdminName ?? close?.subAdminName),
    date: toDateOnly(obj.date ?? open?.date ?? close?.date),
    open,
    close,
    gst: normalizeMidCharge(obj.gst ?? midObj?.gst),
    commission: normalizeMidCharge(obj.commission ?? midObj?.commission),
  };
}

export function normalizeSubAdminOption(row: unknown): DarSubAdminOption | null {
  const obj = (row || {}) as Record<string, unknown>;
  const id = idOf(obj._id) || idOf(obj.id) || text(obj._id || obj.id);
  if (!id) return null;
  // Same as admin: realName = real, name = pseudo
  const realName = text(obj.realName || obj.RealName || obj.userName || obj.user_name);
  const pseudoName = text(obj.pseudoName || obj.PseudoName || obj.name || obj.Name);
  const name = realName || pseudoName || text(obj.fullName) || id;
  const empCode = text(obj.empCode || obj.employeeCode || obj.emp_code);
  const display =
    realName && pseudoName && realName !== pseudoName
      ? `${realName} (${pseudoName})`
      : name;
  const label = [display, empCode ? `Emp ${empCode}` : '', id.slice(-6)]
    .filter(Boolean)
    .join(' · ');
  return {
    id,
    label,
    name,
    empCode,
    realName: realName || pseudoName || id,
    pseudoName,
  };
}

function isBlockedSubAdmin(row: unknown): boolean {
  const obj = (row || {}) as Record<string, unknown>;
  return obj.block === true || obj.Block === true;
}

/** `/SubAdmin/subadmins-by-role` → dropdown options (same source as Mid Limits / Funds). */
export function parseSubAdminsFromByRole(data: unknown): DarSubAdminOption[] {
  const root =
    data && typeof data === 'object' && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : {};
  const nested =
    root.payload && typeof root.payload === 'object' && !Array.isArray(root.payload)
      ? (root.payload as Record<string, unknown>)
      : root;
  const byRole = Array.isArray(nested.byRole)
    ? (nested.byRole as Array<{ subAdmins?: unknown[] }>)
    : Array.isArray(root.byRole)
      ? (root.byRole as Array<{ subAdmins?: unknown[] }>)
      : [];
  const seen = new Set<string>();
  const out: DarSubAdminOption[] = [];
  for (const group of byRole) {
    for (const row of group.subAdmins || []) {
      if (isBlockedSubAdmin(row)) continue;
      const option = normalizeSubAdminOption(row);
      if (!option || seen.has(option.id)) continue;
      seen.add(option.id);
      out.push(option);
    }
  }
  return out.sort((a, b) => a.label.localeCompare(b.label));
}

/** `users.getSubAdmins` response → dropdown options (filters blocked users). */
export function parseSubAdminOptions(data: unknown): DarSubAdminOption[] {
  const payload = unwrapListPayload(data);
  const rows = pickItems(payload);
  const fromItems = rows
    .filter((row) => !isBlockedSubAdmin(row))
    .map(normalizeSubAdminOption)
    .filter((option): option is DarSubAdminOption => option !== null);
  if (fromItems.length) return fromItems;
  // Some envelopes only expose `users` / `user` — asList covers those.
  return asList(data)
    .filter((row) => !isBlockedSubAdmin(row))
    .map(normalizeSubAdminOption)
    .filter((option): option is DarSubAdminOption => option !== null);
}

export function listBankAccounts(data: unknown, page: number, limit: number): ListResult<BankAccount> {
  return toList(data, normalizeBankAccount, page, limit);
}

export function listMids(data: unknown, page: number, limit: number): ListResult<MidRecord> {
  return toList(data, normalizeMid, page, limit);
}

export function listAllotments(data: unknown, page: number, limit: number): ListResult<MidAllotment> {
  return toList(data, normalizeAllotment, page, limit);
}

export function listDailyBalances(
  data: unknown,
  page: number,
  limit: number,
): ListResult<DailyBalanceRow> {
  return toList(data, normalizeDailyBalance, page, limit);
}

export function listDaySheet(data: unknown): { items: DaySheetItem[]; total: number } {
  const payload = unwrapListPayload(data);
  const items = pickItems(payload)
    .map(normalizeDaySheetItem)
    .filter((item) => item.midId || item.mid);
  return { items, total: Number(payload.total ?? items.length) || 0 };
}

/**
 * Merge active allotments with day-sheet rows in O(n).
 * Every held phone appears even when the sheet has no open/close yet;
 * orphan sheet rows (no longer allotted) are kept at the end.
 */
export function mergeDaySheetWithAllotments(input: {
  allotments: MidAllotment[];
  sheetItems: DaySheetItem[];
  date: string;
  fallbackSubAdminId?: string;
  fallbackSubAdminName?: string;
}): DaySheetItem[] {
  const byMid = new Map<string, DaySheetItem>();
  for (const item of input.sheetItems) {
    if (item.midId) byMid.set(item.midId, item);
  }

  const seen = new Set<string>();
  const merged: DaySheetItem[] = [];

  for (const phone of input.allotments) {
    if (!phone.midId || seen.has(phone.midId)) continue;
    seen.add(phone.midId);
    const existing = byMid.get(phone.midId);
    if (existing) {
      merged.push(existing);
      continue;
    }
    merged.push({
      midId: phone.midId,
      mid: phone.mid || phone.midId,
      subAdminId: phone.subAdminId || input.fallbackSubAdminId || '',
      subAdminName: phone.subAdminName || input.fallbackSubAdminName || '',
      date: input.date,
      open: null,
      close: null,
      gst: null,
      commission: null,
    });
  }

  for (const item of input.sheetItems) {
    if (!item.midId || seen.has(item.midId)) continue;
    seen.add(item.midId);
    merged.push(item);
  }

  return merged;
}

export type DayBalanceStatus = 'done' | 'open' | 'pending';

export function dayBalanceStatus(item: DaySheetItem): DayBalanceStatus {
  if (item.open && item.close) return 'done';
  if (item.open) return 'open';
  return 'pending';
}

export const isAbortError = (error: unknown): boolean => {
  const err = error as { code?: string; name?: string; message?: string } | null | undefined;
  return Boolean(
    err &&
      (err.code === 'ERR_CANCELED' ||
        err.name === 'CanceledError' ||
        err.name === 'AbortError' ||
        err.message === 'canceled'),
  );
};

export function isValidAccountNumber(value: string): boolean {
  return /^\d{9,18}$/.test(value);
}

export function isValidIfsc(value: string): boolean {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value);
}

export function isValidBalanceAmount(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

/**
 * Today in Asia/Kolkata as YYYY-MM-DD.
 * Named `darTodayIstDate` (not `todayIstDate`) to avoid colliding with `ggrAlert.ts`'s export.
 */
export function darTodayIstDate(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

export function formatBalanceAmount(value?: number | null): string {
  if (value == null || Number.isNaN(Number(value))) return '-';
  return Number(value).toLocaleString('en-IN');
}

export function formatAllotmentTime(value?: string): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const MAX_BALANCE_IMAGE_BYTES = 10 * 1024 * 1024;
export const ALLOWED_BALANCE_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export function validateBalanceImageFile(file: { type: string; size: number } | null): string {
  if (!file) return '';
  if (!(ALLOWED_BALANCE_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return 'Image must be jpeg, png, or webp';
  }
  if (file.size > MAX_BALANCE_IMAGE_BYTES) {
    return 'Image must be 10MB or less';
  }
  return '';
}

export type MidChargeHistoryItem = {
  _id: string;
  midId: string;
  kind: MidChargeKind | '';
  applicable: boolean;
  percentage: number | null;
  paymentStatus: MidChargePaymentStatus | '';
  effectiveFrom: string;
  createdOn: string;
};

function normalizeMidChargeHistoryItem(row: unknown): MidChargeHistoryItem {
  const obj = (row || {}) as Record<string, unknown>;
  const paymentStatusRaw = text(obj.paymentStatus).toLowerCase();
  const kindRaw = text(obj.kind).toLowerCase();
  return {
    _id: text(obj._id || obj.id),
    midId: idOf(obj.midId) || text(obj.midId),
    kind: kindRaw === 'gst' || kindRaw === 'commission' ? (kindRaw as MidChargeKind) : '',
    applicable: Boolean(obj.applicable),
    percentage: toAmount(obj.percentage),
    paymentStatus:
      paymentStatusRaw === 'paid' || paymentStatusRaw === 'pending' ? paymentStatusRaw : '',
    effectiveFrom: text(obj.effectiveFrom),
    createdOn: text(obj.createdOn || obj.createdAt),
  };
}

/** `/midCharges` history list → `MidChargeHistoryItem[]` (filter/sort is caller's job). */
export function listMidCharges(data: unknown): MidChargeHistoryItem[] {
  const payload = unwrapListPayload(data);
  return pickItems(payload)
    .map(normalizeMidChargeHistoryItem)
    .filter((item) => item._id);
}

/** Generic `{ok:false, message}` extractor for secureApi results (mirrors apiFailed callers). */
export function darErrorMessage(message: string | undefined, fallback: string): string {
  return message || fallback;
}

/** Autocomplete filter for DAR sub-admin options (real/pseudo/emp/id). */
export function filterDarSubAdminOptions(
  options: readonly DarSubAdminOption[],
  inputValue: string,
): DarSubAdminOption[] {
  const q = inputValue.trim().toLowerCase();
  if (!q) return [...options];
  return options.filter((option) => {
    const haystack = [
      option.realName,
      option.pseudoName,
      option.name,
      option.empCode,
      option.id,
      option.label,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/** Primary line for Autocomplete option / chip (real · pseudo · Emp). */
export function formatDarSubAdminOptionTitle(option: DarSubAdminOption): string {
  const primary = option.realName || option.pseudoName || option.id;
  const secondary =
    option.pseudoName && option.realName && option.pseudoName !== option.realName
      ? ` · ${option.pseudoName}`
      : '';
  const emp = option.empCode ? ` · Emp ${option.empCode}` : '';
  return `${primary}${secondary}${emp}`;
}

// ---------------------------------------------------------------------------
// MID ledger (admin MidLedgerPanel / midAllotmentEntries/ledger)
// ---------------------------------------------------------------------------

export type MidLedgerOpening = {
  amount: number | null;
  time: string;
};

export type MidLedgerTotalsBucket = {
  count: number | null;
  amount: number | null;
};

export type MidLedgerTotals = {
  withdrawals: MidLedgerTotalsBucket;
  entries: MidLedgerTotalsBucket;
  debits: number | null;
};

export type LedgerLineKind = 'withdrawal' | 'entry' | 'other';

export type PaymentEntryType = 'debit' | 'credit';

export type PaymentEntryCategory =
  | 'thirdPartyPayment'
  | 'externalExpense'
  | 'personalCard'
  | 'internalTransfer'
  | 'other';

export const PAYMENT_ENTRY_TYPE_OPTIONS: PaymentEntryType[] = ['debit', 'credit'];

export const PAYMENT_ENTRY_CATEGORY_OPTIONS: PaymentEntryCategory[] = [
  'thirdPartyPayment',
  'externalExpense',
  'personalCard',
  'internalTransfer',
  'other',
];

export type PaymentNoteInput = {
  payeeName?: string;
  accountNumber?: string;
  ifscCode?: string;
  upiId?: string;
  amount?: number | string;
  utr?: string;
  txnDate?: string;
  text?: string;
};

export type CreatePaymentEntryFields = {
  midId: string;
  payment?: PaymentNoteInput;
  withdrawalId?: string;
  remark?: string;
  type?: PaymentEntryType | string;
  category?: PaymentEntryCategory | string;
  instrument?: string;
  updatedBy: UpdatedBy;
};

export type MidLedgerLine = {
  id: string;
  seq: number | null;
  kind: LedgerLineKind;
  /** debit | credit (entry type) */
  type: string;
  category: string;
  direction: string;
  amount: number | null;
  runningBalance: number | null;
  time: string;
  label: string;
  utr: string;
  withdrawalId: string;
  entryId: string;
  midAllotmentId: string;
  remark: string;
  payeeName: string;
  accountHolderName: string;
  accountNo: string;
  accountNumber: string;
  bankName: string;
  transactionId: string;
  ifscCode: string;
  upiId: string;
  imageUrl: string;
  approvedByName: string;
  dpId: string;
  instrument: string;
};

export type MidLedgerChartPoint = {
  key: string;
  label: string;
  amount: number;
  count: number;
  color: string;
};

export type MidLedgerQuery = {
  midId: string;
  date: string;
  type?: string;
  category?: string;
};

/** Trim + lowercase MID key (admin MidPanel create / dedupe). */
export function normalizeMidKey(mid: unknown): string {
  return String(mid ?? '')
    .trim()
    .toLowerCase();
}

export type MidLedger = {
  midId: string;
  mid: string;
  displayName: string;
  date: string;
  opening: MidLedgerOpening;
  expectedClosing: number | null;
  enteredClosing: number | null;
  closing: number | null;
  difference: number | null;
  status: string;
  generatedAt: string;
  lines: MidLedgerLine[];
  withdrawals: MidLedgerLine[];
  entries: MidLedgerLine[];
  otherLines: MidLedgerLine[];
  totals: MidLedgerTotals;
  window: { from: string; to: string };
  unmatchedEvidence: unknown[];
};

const resolveLineKind = (
  type: string,
  withdrawalId: string,
  entryId: string,
  imageUrl: string,
): LedgerLineKind => {
  const normalized = type.toLowerCase();
  if (normalized.includes('withdraw')) return 'withdrawal';
  if (normalized.includes('entr')) return 'entry';
  if (withdrawalId && !entryId) return 'withdrawal';
  if (entryId || imageUrl) return 'entry';
  return 'other';
};

const normalizeTotalsBucket = (value: unknown): MidLedgerTotalsBucket => {
  if (value == null) return { count: null, amount: null };
  if (typeof value === 'number' || typeof value === 'string') {
    return { count: null, amount: toAmount(value) };
  }
  if (typeof value === 'object') {
    const row = value as Record<string, unknown>;
    return {
      count: toAmount(row.count ?? row.totalCount ?? row.qty ?? row.n),
      amount: toAmount(row.amount ?? row.total ?? row.sum ?? row.value ?? row.debits),
    };
  }
  return { count: null, amount: null };
};

const normalizeLedgerLine = (row: unknown, index: number): MidLedgerLine => {
  const source = asObject(row) || {};
  const withdrawal = asObject(source.withdrawal);
  const entry = asObject(source.entry);
  const evidence = asObject(source.evidence);
  const payment =
    asObject(source.payment) ||
    asObject(entry?.payment) ||
    asObject(evidence?.payment) ||
    asObject(asObject(source.midAllotmentEntry)?.payment);

  const image = normalizeImage(
    source.image || entry?.image || payment?.image || evidence?.image,
  );
  const rawType = firstText(source.type, entry?.type);
  const category = firstText(source.category, entry?.category, source.entryCategory);
  const kindHint = firstText(source.kind, source.lineType, source.source, entry?.kind);
  const direction = firstText(
    source.direction,
    rawType === 'debit' || rawType === 'credit' ? rawType : '',
    source.side,
    source.flow,
    withdrawal?.direction,
    entry?.direction,
    payment?.direction,
  );
  const type =
    rawType === 'debit' || rawType === 'credit'
      ? rawType
      : direction === 'debit' || direction === 'credit'
        ? direction
        : firstText(rawType, kindHint);
  const payeeName = firstText(
    payment?.payeeName,
    payment?.payee,
    payment?.name,
    source.payeeName,
    entry?.payeeName,
    asObject(entry?.payment)?.payeeName,
    evidence?.payeeName,
    asObject(evidence?.payment)?.payeeName,
  );
  const accountHolderName = firstText(
    source.accountHolderName,
    withdrawal?.accountHolderName,
    payeeName,
  );
  const withdrawalId = firstText(source.withdrawalId, withdrawal?._id, withdrawal);
  const entryId = firstText(
    source.entryId,
    entry?._id,
    entry?.entryId,
    source.midAllotmentEntryId,
    kindHint.toLowerCase().includes('entr') || type.toLowerCase().includes('entr')
      ? source._id
      : '',
  );
  const imageUrl = text(image?.url);
  // `rawType` (e.g. "withdrawal"/"entry") carries the kind signal even when `type`
  // above gets normalized to a debit/credit direction — prefer it over `type`.
  const kind = resolveLineKind(kindHint || rawType || type, withdrawalId, entryId, imageUrl);
  const approvedBy = asObject(source.approvedBy);

  return {
    id: firstText(source._id, source.id, source.entryId, `line-${index + 1}`),
    seq: toAmount(source.seq ?? index + 1),
    kind,
    type: type || direction || kind,
    category,
    direction,
    amount: firstAmount(
      source.amount,
      source.debit,
      source.credit,
      source.value,
      withdrawal?.amount,
      payment?.amount,
    ),
    runningBalance: firstAmount(source.runningBalance, source.balance, source.closingBalance),
    time: firstText(
      source.time,
      source.at,
      source.createdOn,
      source.txnDate,
      withdrawal?.createdOn,
      payment?.txnDate,
      source.date,
    ),
    label: firstText(
      source.label,
      source.title,
      source.description,
      source.note,
      source.text,
      accountHolderName,
      payeeName,
      payment?.text,
    ),
    utr: firstText(source.utr, payment?.utr, withdrawal?.utr),
    withdrawalId,
    entryId,
    midAllotmentId: firstText(source.midAllotmentId, entry?.midAllotmentId),
    remark: firstText(source.remark, source.comments, source.comment),
    payeeName: payeeName || accountHolderName,
    accountHolderName,
    accountNo: firstText(
      source.accountNo,
      withdrawal?.accountNo,
      withdrawal?.accountNumber,
      source.accountNumber,
    ),
    accountNumber: firstText(
      payment?.accountNumber,
      asObject(entry?.payment)?.accountNumber,
      source.accountNumber,
      source.accountNo,
    ),
    bankName: firstText(source.bankName, withdrawal?.bankName, payment?.bankName),
    transactionId: firstText(
      source.transactionId,
      withdrawal?.transactionId,
      source.txnId,
      withdrawal?.txnId,
      source.utr,
      payment?.utr,
    ),
    ifscCode: firstText(payment?.ifscCode, withdrawal?.ifscCode, source.ifscCode),
    upiId: firstText(payment?.upiId, source.upiId),
    imageUrl,
    approvedByName: firstText(approvedBy?.name, source.approvedByName, source.updatedByName),
    dpId: firstText(source.dp_id, source.dpId, source.userId),
    instrument: firstText(source.instrument, entry?.instrument),
  };
};

const partitionLedgerLines = (lines: MidLedgerLine[]) => {
  const withdrawals: MidLedgerLine[] = [];
  const entries: MidLedgerLine[] = [];
  const otherLines: MidLedgerLine[] = [];
  for (const line of lines) {
    if (line.kind === 'withdrawal') withdrawals.push(line);
    else if (line.kind === 'entry') entries.push(line);
    else otherLines.push(line);
  }
  return { withdrawals, entries, otherLines };
};

export function normalizeMidLedger(payload: unknown): MidLedger {
  const row = asObject(payload) || {};
  const openingRaw = asObject(row.opening) || {};
  const linesRaw = Array.isArray(row.lines)
    ? row.lines
    : Array.isArray(row.entries)
      ? row.entries
      : [];
  const windowRaw = asObject(row.window) || {};
  const totalsRaw = asObject(row.totals) || {};
  const lines = linesRaw
    .map((item, index) => normalizeLedgerLine(item, index))
    .sort((a, b) => {
      const seqA = a.seq ?? Number.MAX_SAFE_INTEGER;
      const seqB = b.seq ?? Number.MAX_SAFE_INTEGER;
      if (seqA !== seqB) return seqA - seqB;
      const timeA = a.time ? new Date(a.time).getTime() : 0;
      const timeB = b.time ? new Date(b.time).getTime() : 0;
      return timeA - timeB;
    });
  const { withdrawals, entries, otherLines } = partitionLedgerLines(lines);

  return {
    midId: idOf(row.midId),
    mid: firstText(row.mid, row.displayName),
    displayName: firstText(row.displayName, row.mid),
    date: toDateOnly(row.date),
    opening: {
      amount: toAmount(openingRaw.amount ?? row.openingAmount),
      time: firstText(openingRaw.time, openingRaw.at),
    },
    expectedClosing: toAmount(row.expectedClosing),
    enteredClosing: toAmount(row.enteredClosing),
    closing: toAmount(row.closing ?? row.enteredClosing),
    difference: toAmount(row.difference),
    status: text(row.status),
    generatedAt: text(row.generatedAt),
    lines,
    withdrawals,
    entries,
    otherLines,
    totals: {
      withdrawals: normalizeTotalsBucket(totalsRaw.withdrawals),
      entries: normalizeTotalsBucket(totalsRaw.entries),
      debits: toAmount(totalsRaw.debits),
    },
    window: {
      from: text(windowRaw.from),
      to: text(windowRaw.to),
    },
    unmatchedEvidence: Array.isArray(row.unmatchedEvidence) ? row.unmatchedEvidence : [],
  };
}

export function formatDarLedgerStatus(status?: string): string {
  const raw = String(status || '').trim();
  if (!raw) return '-';
  return raw
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function darLedgerStatusTone(status?: string): 'on' | 'off' | 'soft' {
  const value = String(status || '').toLowerCase();
  if (value.includes('match') || value === 'ok' || value === 'closed') return 'on';
  if (
    value.includes('no_closing') ||
    value.includes('mismatch') ||
    value.includes('fail') ||
    value.includes('open')
  ) {
    return 'off';
  }
  return 'soft';
}

export function darLedgerDirectionTone(
  direction?: string,
  type?: string,
): 'debit' | 'credit' | '' {
  const value = `${direction || ''} ${type || ''}`.toLowerCase();
  if (value.includes('debit') || value.includes('withdraw') || value.includes('out')) {
    return 'debit';
  }
  if (value.includes('credit') || value.includes('entr') || /\bin\b/.test(value)) {
    return 'credit';
  }
  return '';
}

export function categoryLabel(value: string): string {
  return String(value || '')
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (char) => char.toUpperCase())
    .trim();
}

export function ledgerLineParty(line: MidLedgerLine): string {
  return String(line.accountHolderName || line.payeeName || line.label || line.bankName || '').trim();
}

export function ledgerLineAccount(line: MidLedgerLine): string {
  return String(line.accountNo || line.accountNumber || '').trim();
}

export function ledgerLineRef(line: MidLedgerLine): string {
  return String(line.transactionId || line.utr || line.entryId || line.withdrawalId || '').trim();
}

export function lineMatchesFilters(
  line: MidLedgerLine,
  typeFilter: string,
  categoryFilter: string,
): boolean {
  if (typeFilter) {
    const typeValue = String(line.type || line.direction || '')
      .trim()
      .toLowerCase();
    if (typeValue !== typeFilter.toLowerCase()) return false;
  }
  if (categoryFilter) {
    const categoryValue = String(line.category || '').trim();
    if (categoryValue !== categoryFilter) return false;
  }
  return true;
}

export function filterLedgerLines(
  lines: MidLedgerLine[],
  typeFilter: string,
  categoryFilter: string,
): MidLedgerLine[] {
  if (!typeFilter && !categoryFilter) return lines;
  return lines.filter((line) => lineMatchesFilters(line, typeFilter, categoryFilter));
}

/** Summary buckets for day graph: withdrawals / expenses / credits / deposits */
export function buildMidLedgerChart(ledger: MidLedger): MidLedgerChartPoint[] {
  let creditAmount = 0;
  let creditCount = 0;
  let depositAmount = 0;
  let depositCount = 0;
  for (const line of ledger.lines) {
    const amount = Number(line.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const dir = String(line.direction || '').toLowerCase();
    const kind = String(line.kind || line.type || '').toLowerCase();
    if (kind.includes('deposit') || kind.includes('opening')) {
      depositAmount += amount;
      depositCount += 1;
      continue;
    }
    if (dir.includes('credit') || dir.includes('in') || kind.includes('credit')) {
      creditAmount += amount;
      creditCount += 1;
    }
  }

  const withdrawalsAmt = Number(ledger.totals.withdrawals.amount || 0);
  const entriesAmt = Number(ledger.totals.entries.amount || 0);
  const withdrawalsCount = Number(
    ledger.totals.withdrawals.count || ledger.withdrawals.length || 0,
  );
  const entriesCount = Number(ledger.totals.entries.count || ledger.entries.length || 0);

  return [
    {
      key: 'withdrawals',
      label: 'Withdrawals',
      amount: withdrawalsAmt,
      count: withdrawalsCount,
      color: '#dc2626',
    },
    {
      key: 'expenses',
      label: 'Other expenses',
      amount: entriesAmt,
      count: entriesCount,
      color: '#ea580c',
    },
    {
      key: 'credits',
      label: 'Credits',
      amount: creditAmount,
      count: creditCount,
      color: '#16a34a',
    },
    {
      key: 'deposits',
      label: 'Deposits',
      amount: depositAmount,
      count: depositCount,
      color: '#2563eb',
    },
  ];
}

function safeFilePart(value: string, fallback: string): string {
  return String(value || fallback)
    .replace(/[^\w-]+/g, '_')
    .slice(0, 40);
}

export function midLedgerExportFileName(
  ledger: MidLedger,
  ext = 'xlsx',
  filePrefix = 'mid-day-report',
): string {
  const safeName = safeFilePart(ledger.displayName || ledger.mid || 'mid', 'mid');
  return `${filePrefix}_${safeName}_${ledger.date || 'day'}.${ext}`;
}

/** Platform-agnostic Excel rows for day report / ledger export. */
export function buildMidLedgerExportRows(ledger: MidLedger): Record<string, string | number>[] {
  return [
    {
      Sr: 0,
      Time: ledger.opening.time ? new Date(ledger.opening.time).toLocaleString('en-IN') : '',
      Kind: 'opening',
      Direction: 'credit',
      Amount: ledger.opening.amount ?? '',
      'Running Balance': ledger.opening.amount ?? '',
      Party: '',
      Account: '',
      Bank: '',
      IFSC: '',
      'Txn / UTR': '',
      'Approved By': '',
      Remark: 'Opening Balance',
      'DP Id': '',
      Category: '',
      Instrument: '',
    },
    ...ledger.lines.map((line, index) => ({
      Sr: line.seq ?? index + 1,
      Time: line.time ? new Date(line.time).toLocaleString('en-IN') : '',
      Kind: line.kind || line.type || '',
      Direction: line.direction || '',
      Amount: line.amount ?? '',
      'Running Balance': line.runningBalance ?? '',
      Party: line.accountHolderName || line.payeeName || line.label || '',
      Account: line.accountNo || line.accountNumber || '',
      Bank: line.bankName || '',
      IFSC: line.ifscCode || '',
      'Txn / UTR': line.transactionId || line.utr || line.entryId || line.withdrawalId || '',
      'Approved By': line.approvedByName || '',
      Remark: line.remark || '',
      'DP Id': line.dpId || '',
      Category: line.category || '',
      Instrument: line.instrument || '',
    })),
    {
      Sr: '',
      Time: '',
      Kind: 'TOTALS',
      Direction: '',
      Amount: ledger.totals.debits ?? '',
      'Running Balance':
        ledger.expectedClosing ?? ledger.enteredClosing ?? ledger.closing ?? '',
      Party: '',
      Account: '',
      Bank: '',
      IFSC: '',
      'Txn / UTR': '',
      'Approved By': '',
      Remark: '',
      'DP Id': '',
      Category: '',
      Instrument: '',
    },
  ];
}

export const MAX_PAYMENT_IMAGE_BYTES = MAX_BALANCE_IMAGE_BYTES;
export const ALLOWED_PAYMENT_IMAGE_TYPES = ALLOWED_BALANCE_IMAGE_TYPES;

export function validatePaymentImageFile(file: { type: string; size: number } | null): string {
  return validateBalanceImageFile(file);
}

/** Mobile (RN fetch/FormData) payment entry input — same fields as desktop, image is a file-uri part. */
export type PaymentEntryInput = CreatePaymentEntryFields & {
  imageUri?: string;
  imageName?: string;
  imageMime?: string;
};

/** Normalize a raw secureApi payload into the JSON body for `/midAllotmentEntries` (mobile client.ts). */
export function buildPaymentEntryBody(input: PaymentEntryInput): Record<string, unknown> {
  return buildCreatePaymentEntryPayload(input);
}

/**
 * Flatten a payment-entry JSON body (incl. nested `payment`) into string fields for
 * `multipart/form-data` — mirrors the desktop Electron handler's flat form fields.
 * `updatedBy`/`userId`/`userName` are appended separately by the caller.
 */
export function paymentEntryFormFields(body: Record<string, unknown>): Record<string, string> {
  const { payment, updatedBy, userId, userName, ...rest } = body as Record<string, unknown> & {
    payment?: Record<string, unknown>;
  };
  void updatedBy;
  void userId;
  void userName;
  const fields: Record<string, string> = {};
  const assign = (key: string, value: unknown) => {
    if (value == null || value === '') return;
    fields[key] = String(value);
  };
  Object.entries(rest).forEach(([key, value]) => assign(key, value));
  if (payment && typeof payment === 'object') {
    Object.entries(payment).forEach(([key, value]) => assign(key, value));
  }
  return fields;
}

function compactPaymentNote(payment?: PaymentNoteInput): Record<string, string | number> {
  if (!payment) return {};
  const next: Record<string, string | number> = {};
  const payeeName = text(payment.payeeName);
  const accountNumber = text(payment.accountNumber);
  const ifscCode = text(payment.ifscCode);
  const upiId = text(payment.upiId);
  const utr = text(payment.utr);
  const txnDate = text(payment.txnDate);
  const noteText = text(payment.text);
  const amount = toAmount(payment.amount);
  if (payeeName) next.payeeName = payeeName;
  if (accountNumber) next.accountNumber = accountNumber;
  if (ifscCode) next.ifscCode = ifscCode;
  if (upiId) next.upiId = upiId;
  if (utr) next.utr = utr;
  if (txnDate) next.txnDate = txnDate;
  if (noteText) next.text = noteText;
  if (amount != null) next.amount = amount;
  return next;
}

/** Build JSON / IPC payload for create payment entry (image encoded separately by host). */
export function buildCreatePaymentEntryPayload(
  input: CreatePaymentEntryFields,
): Record<string, unknown> {
  const payment = compactPaymentNote(input.payment);
  const remark = text(input.remark);
  const withdrawalId = text(input.withdrawalId);
  const type = text(input.type) || 'debit';
  const category = text(input.category);
  const instrument = text(input.instrument);
  return {
    midId: text(input.midId),
    ...(Object.keys(payment).length ? { payment } : {}),
    ...(withdrawalId ? { withdrawalId } : {}),
    ...(remark ? { remark } : {}),
    type,
    ...(category ? { category } : {}),
    ...(instrument ? { instrument } : {}),
    updatedBy: input.updatedBy,
    userId: input.updatedBy.userId,
    userName: input.updatedBy.userName,
  };
}
