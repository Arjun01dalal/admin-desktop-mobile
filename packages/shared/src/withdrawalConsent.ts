/**
 * Withdrawal Consent — shared parsers (admin-panel-domains WithdrawalConsent parity).
 */

export type ConsentUpdatedBy = {
  _id?: string;
  name?: string;
  userName?: string;
  date?: string;
  status?: string;
};

export type WithdrawalConsentItem = {
  _id?: string;
  transactionId?: string;
  orderId?: string;
  userId?: string;
  userName?: string;
  mobile?: string;
  mobileNo?: string;
  mobileNumber?: string;
  phone?: string;
  phoneNumber?: string;
  amount?: number | string;
  mid?: string;
  gatewayName?: string;
  withdrawalGet?: boolean;
  remark?: string;
  remarks?: string;
  updatedBy?: ConsentUpdatedBy;
  lockBy?: ConsentUpdatedBy | string;
  approvedBy?: ConsentUpdatedBy | string;
  consentedBy?: ConsentUpdatedBy | string;
  consentDate?: string;
  createdOn?: string;
  updatedOn?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
};

export type ConsentListQuery = {
  startDate: string;
  endDate: string;
  userId: string;
  transactionId: string;
  mid: string;
  gatewayName: string;
  /** "" = all, "true" | "false" */
  withdrawalGet: '' | 'true' | 'false';
  pageNo: number;
  itemsPerPage: number;
};

export type ConsentListResult = {
  items: WithdrawalConsentItem[];
  total: number;
  totalPages: number;
};

export const WITHDRAWAL_CONSENT_PAGE_SIZES = [20, 50, 100, 200] as const;

export function formatConsentDateTime(value?: unknown): string {
  if (value == null || value === '') return '—';
  let raw: unknown = value;
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    raw = obj.$date || obj.date || obj.time || obj.value || value;
  }
  if (typeof raw === 'number' || /^\d{10,13}$/.test(String(raw))) {
    const n = Number(raw);
    raw = n < 1e12 ? n * 1000 : n;
  }
  const date = new Date(raw as string | number);
  if (Number.isNaN(date.getTime())) return String(value);
  try {
    return date.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(value);
  }
}

export function formatConsentAmount(value?: unknown): string {
  if (value == null || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function extractConsentList(payload: unknown): ConsentListResult {
  const root = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>;
  const nested =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root;

  const raw =
    (Array.isArray(nested) && nested) ||
    nested.items ||
    nested.list ||
    nested.records ||
    nested.docs ||
    nested.result ||
    [];

  const items = (Array.isArray(raw) ? raw : []) as WithdrawalConsentItem[];
  const total =
    Number(
      nested.total ?? nested.totalCount ?? nested.totalRecords ?? nested.count ?? items.length,
    ) || items.length;
  const perPage = Math.max(1, Number(nested.itemsPerPage) || 50);
  const totalPages = Math.max(
    1,
    Number(nested.totalPages) || Math.ceil(total / perPage) || 1,
  );

  return { items, total, totalPages };
}

export function buildConsentGetAllBody(query: ConsentListQuery): Record<string, unknown> {
  const body: Record<string, unknown> = {
    startDate: query.startDate,
    endDate: query.endDate,
    userId: query.userId.trim(),
    transactionId: query.transactionId.trim(),
    mid: query.mid.trim(),
    gatewayName: query.gatewayName.trim(),
    pageNo: query.pageNo,
    itemsPerPage: query.itemsPerPage,
  };
  if (query.withdrawalGet === 'true') body.withdrawalGet = true;
  if (query.withdrawalGet === 'false') body.withdrawalGet = false;
  return body;
}

export function pickConsentTxnId(item: WithdrawalConsentItem): string {
  return String(item?.transactionId || item?.orderId || item?._id || '').trim();
}

export function pickConsentRemark(item: WithdrawalConsentItem): string {
  return String(item?.remark || item?.remarks || '').trim();
}

/** Normalize API withdrawalGet (bool / "true"|"false" / 0|1). */
export function isConsentWithdrawalGet(item: WithdrawalConsentItem): boolean {
  const value = item?.withdrawalGet as unknown;
  if (value === true || value === 1) return true;
  if (value === false || value === 0 || value == null || value === '') return false;
  const s = String(value).trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'yes') return true;
  if (s === 'false' || s === '0' || s === 'no') return false;
  return Boolean(value);
}

export function pickConsentMobile(item: WithdrawalConsentItem): string {
  const nested =
    item?.user && typeof item.user === 'object'
      ? (item.user as Record<string, unknown>)
      : null;
  return String(
    item?.mobile ||
      item?.mobileNo ||
      item?.mobileNumber ||
      item?.userMobile ||
      item?.UserMobile ||
      item?.phone ||
      item?.phoneNumber ||
      item?.contactNumber ||
      nested?.mobile ||
      nested?.mobileNo ||
      nested?.mobileNumber ||
      nested?.userMobile ||
      nested?.phone ||
      nested?.phoneNumber ||
      '',
  ).trim();
}

/** lockBy / approvedBy / consentedBy may be string or { name, userName, date }. */
export function pickConsentActorName(value?: unknown): string {
  if (value == null || value === '') return '';
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value).trim();
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return String(obj.name || obj.userName || obj.realName || obj._id || '').trim();
  }
  return '';
}

function unwrapDateRaw(raw: unknown): unknown {
  if (raw == null || raw === '') return '';
  if (typeof raw === 'object') {
    const nested = raw as Record<string, unknown>;
    return nested.$date || nested.date || nested.time || nested.value || nested._seconds || '';
  }
  return raw;
}

export function pickConsentActorDate(value?: unknown, fallbacks: unknown[] = []): string {
  const candidates: unknown[] = [];
  if (value != null && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    candidates.push(
      obj.date,
      obj.Date,
      obj.time,
      obj.timestamp,
      obj.lockedAt,
      obj.approvedAt,
      obj.consentedAt,
      obj.updatedOn,
      obj.updatedAt,
      obj.createdOn,
      obj.createdAt,
      obj.at,
      obj.on,
    );
    Object.entries(obj).forEach(([key, val]) => {
      if (/date|time|at$/i.test(key) && val != null && val !== '') {
        candidates.push(val);
      }
    });
  }
  candidates.push(...fallbacks);

  for (const candidate of candidates) {
    const raw = unwrapDateRaw(candidate);
    if (raw == null || raw === '') continue;
    if (typeof raw === 'number' || /^\d{10,13}$/.test(String(raw))) {
      const n = Number(raw);
      const ms = n < 1e12 ? n * 1000 : n;
      const formatted = formatConsentDateTime(ms);
      if (formatted && formatted !== '—') return formatted;
      continue;
    }
    const formatted = formatConsentDateTime(raw);
    if (formatted && formatted !== '—') return formatted;
  }
  return '';
}

export function consentLockByRaw(item: WithdrawalConsentItem): unknown {
  return item.lockBy ?? item.LockBy ?? item.lock_by ?? null;
}

export function consentApprovedByRaw(item: WithdrawalConsentItem): unknown {
  return item.approvedBy ?? item.ApprovedBy ?? item.approved_by ?? null;
}

export function consentConsentedByRaw(item: WithdrawalConsentItem): unknown {
  return item.consentedBy ?? item.ConsentedBy ?? item.consented_by ?? null;
}
