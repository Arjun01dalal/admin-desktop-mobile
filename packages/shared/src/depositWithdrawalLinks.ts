/**
 * Deposit ↔ Withdrawal linked records
 * (admin-panel-domains DepositWithdrawalLinks parity).
 */

import { pickPageSizes } from './pagination';

export const DEPOSIT_WITHDRAWAL_LINK_PAGE_SIZES = pickPageSizes([20, 50, 100]);

export const DEPOSIT_LINK_STATUS_OPTIONS = [
  '',
  'Pending',
  'Approved',
  'Failed',
  'Rejected',
  'Processing',
  'Reverse',
  'on hold',
] as const;

export const WITHDRAWAL_LINK_STATUS_OPTIONS = [
  '',
  'IN PROGRESS',
  'Pending',
  'Approved',
  'Rejected',
  'Failed',
  'Processing',
  'on hold',
  'Reverse',
] as const;

export type DepositWithdrawalLinkFilters = {
  depositOrderId: string;
  withdrawalTransactionId: string;
  depositDpId: string;
  withdrawalDpId: string;
  depositStatus: string;
  withdrawalStatus: string;
};

export const EMPTY_DEPOSIT_WITHDRAWAL_LINK_FILTERS: DepositWithdrawalLinkFilters = {
  depositOrderId: '',
  withdrawalTransactionId: '',
  depositDpId: '',
  withdrawalDpId: '',
  depositStatus: '',
  withdrawalStatus: '',
};

export type DepositWithdrawalLinkRow = {
  depositOrderId: string;
  withdrawalTxnId: string;
  depositName: string;
  depositMobile: string;
  depositDpId: string;
  depositAmount: unknown;
  depositStatus: string;
  depositCreatedOn: unknown;
  withdrawalName: string;
  withdrawalMobile: string;
  withdrawalDpId: string;
  withdrawalAmount: unknown;
  commissionAmount: unknown;
  withdrawalStatus: string;
  withdrawalCreatedOn: unknown;
};

function pickList(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload as Record<string, unknown>[];
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  if (Array.isArray(obj.items)) return obj.items as Record<string, unknown>[];
  if (Array.isArray(obj.list)) return obj.list as Record<string, unknown>[];
  if (Array.isArray(obj.records)) return obj.records as Record<string, unknown>[];
  if (Array.isArray(obj.data)) return obj.data as Record<string, unknown>[];
  if (Array.isArray(obj.payload)) return obj.payload as Record<string, unknown>[];
  const nested = obj.payload;
  if (nested && typeof nested === 'object' && Array.isArray((nested as { items?: unknown }).items)) {
    return (nested as { items: Record<string, unknown>[] }).items;
  }
  return [];
}

function pickPagination(payload: unknown): { totalPages: number; totalCount: number } {
  if (!payload || typeof payload !== 'object') {
    return { totalPages: 1, totalCount: 0 };
  }
  const obj = payload as Record<string, unknown>;
  const root =
    (obj.pagination && typeof obj.pagination === 'object'
      ? (obj.pagination as Record<string, unknown>)
      : null) ||
    (obj.payload &&
    typeof obj.payload === 'object' &&
    (obj.payload as { pagination?: unknown }).pagination &&
    typeof (obj.payload as { pagination?: unknown }).pagination === 'object'
      ? ((obj.payload as { pagination: Record<string, unknown> }).pagination as Record<
          string,
          unknown
        >)
      : null) ||
    obj;

  return {
    totalPages: Math.max(1, Number(root.totalPages || root.pages || 1) || 1),
    totalCount: Number(root.totalCount ?? root.total ?? root.count ?? 0) || 0,
  };
}

export function mapDepositWithdrawalLinkRow(
  row: Record<string, unknown>,
): DepositWithdrawalLinkRow {
  return {
    depositOrderId: String(row.depositOrderId || row.linkedDepositOrderId || '').trim(),
    withdrawalTxnId: String(
      row.linkedWithdrawalTransactionId || row.withdrawalTransactionId || '',
    ).trim(),
    depositName: String(row.depositUserName || '—').trim() || '—',
    depositMobile: String(row.depositMobile || '').trim(),
    depositDpId: String(row.depositDpId || '').trim(),
    depositAmount: row.depositAmount,
    depositStatus: String(row.depositStatus || '—').trim() || '—',
    depositCreatedOn: row.depositCreatedOn || '',
    withdrawalName: String(row.withdrawalUserName || '—').trim() || '—',
    withdrawalMobile: String(row.withdrawalMobile || '').trim(),
    withdrawalDpId: String(row.withdrawalDpId || '').trim(),
    withdrawalAmount: row.withdrawalAmount,
    commissionAmount: row.commissionAmount,
    withdrawalStatus: String(row.withdrawalStatus || '—').trim() || '—',
    withdrawalCreatedOn: row.withdrawalCreatedOn || '',
  };
}

export function normalizeDepositWithdrawalLinksPayload(raw: unknown): {
  rows: DepositWithdrawalLinkRow[];
  totalPages: number;
  totalCount: number;
} {
  const list = pickList(raw);
  const pager = pickPagination(raw);
  const rows = list.map(mapDepositWithdrawalLinkRow);
  return {
    rows,
    totalPages: pager.totalPages,
    totalCount: pager.totalCount || rows.length,
  };
}

export function buildDepositWithdrawalLinksBody(args: {
  pageNo: number;
  itemsPerPage: number;
  filters: DepositWithdrawalLinkFilters;
}): Record<string, string | number> {
  const body: Record<string, string | number> = {
    pageNo: args.pageNo,
    itemsPerPage: args.itemsPerPage,
  };
  for (const [key, value] of Object.entries(args.filters)) {
    const trimmed = String(value || '').trim();
    if (trimmed) body[key] = trimmed;
  }
  return body;
}

export function depositWithdrawalLinkStatusTone(
  status: unknown,
): 'ok' | 'bad' | 'warn' | 'neutral' {
  const s = String(status || '')
    .trim()
    .toLowerCase();
  if (!s || s === '-' || s === '—') return 'neutral';
  if (s.includes('approv') || s === 'success') return 'ok';
  if (s.includes('fail') || s.includes('reject')) return 'bad';
  if (s.includes('pend') || s.includes('progress') || s.includes('process')) return 'warn';
  return 'neutral';
}

export function formatDepositWithdrawalLinkAmount(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return num.toLocaleString('en-IN');
}
