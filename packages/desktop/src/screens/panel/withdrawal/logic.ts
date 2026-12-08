import type { WithdrawalRow } from './types';
import { EXTRA_MID, TERMINAL_STATUSES } from './types';

export function orderIdOf(row: WithdrawalRow): string {
  return String(row.orderId || row.order_id || row.transactionId || row._id || '');
}

/** API may send boolean, string "true", or 1. */
export function isRedFlag(row: WithdrawalRow | Record<string, unknown> | null | undefined): boolean {
  const v = row?.redFlag;
  return v === true || v === 'true' || v === 1;
}

export function midLabel(m: {
  paymentGatewayName?: string;
  name?: string;
  mid?: string | number;
}): string {
  const mid = String(m.mid ?? '').trim();
  if (mid === EXTRA_MID) return EXTRA_MID;
  const gw = String(m.paymentGatewayName || m.name || '').trim();
  if (gw && mid && gw !== mid) return `${gw} - ${mid}`;
  return mid || gw || '—';
}

/** Prepend CashDeposit mid option (admin-panel-domains Withdrawal.tsx). */
export function withExtraMids<T extends { mid?: string | number }>(mids: T[]): T[] {
  const has = mids.some((m) => String(m.mid ?? '').trim() === EXTRA_MID);
  if (has) return mids;
  return [{ mid: EXTRA_MID } as T, ...mids];
}

export function extractBeneficiaryAccounts(row: WithdrawalRow): string[] {
  const accounts = row.beneficiaryAccounts;
  if (Array.isArray(accounts)) return accounts.map(String).filter(Boolean);
  if (typeof accounts === 'string' && accounts.trim()) return [accounts.trim()];
  return [];
}

export function sendToBankName(row: WithdrawalRow): string {
  // transactionId for Name (Send to Bank) + UPI Note (not name-dp_id).
  const txn = String(row.transactionId || row.orderId || row.order_id || row._id || '').trim();
  return txn || '—';
}

export function displayUserName(row: WithdrawalRow): string {
  return String(row.accountHolderName || row.userName || '').trim() || '—';
}

export {
  resolveWithdrawalReportUserId,
  showWithdrawalMidReport,
} from '@astro/shared/depositWithdrawalReport';

/**
 * Admin Withdrawal: first "Check By" removed — Cross Check alone gates lock/approve.
 * Kept name for call-site compatibility.
 */
export function bothChecksOk(row: WithdrawalRow): boolean {
  return Boolean(row.crossCheckBy?.status);
}

export function isTerminal(row: WithdrawalRow): boolean {
  return TERMINAL_STATUSES.has(row.status || '');
}

/** Lock only after Cross Check OK (admin parity). */
export function canLockRow(row: WithdrawalRow): boolean {
  if (isTerminal(row)) return false;
  if (row.status === 'IN PROGRESS') return false;
  return bothChecksOk(row);
}

export function canUnlockRow(row: WithdrawalRow): boolean {
  return row.status === 'IN PROGRESS' || row.status === 'Lock';
}

/** Approve / Manual / QR when IN PROGRESS or Lock + Cross Check OK. */
export function canShowApproveAction(row: WithdrawalRow): boolean {
  if (isTerminal(row)) return false;
  if (row.status === 'IN PROGRESS') return true;
  if ((row.status === 'Lock' || row.status === 'Pending') && bothChecksOk(row)) {
    return true;
  }
  return bothChecksOk(row) || ['on hold', 'Processing', 'IN PROGRESS'].includes(row.status || '');
}

export function canRejectRow(row: WithdrawalRow): boolean {
  if (row.status === 'Approved' || row.status === 'Rejected' || row.status === 'Reverse') {
    return false;
  }
  if (row.status === 'on hold') return true;
  return bothChecksOk(row) || Boolean(row.crossCheckBy?.status) || Boolean(row.checkBy?.status);
}

export function pendingAgeColor(createdOn?: string): string | undefined {
  if (!createdOn) return undefined;
  const ms = Date.now() - new Date(createdOn).getTime();
  if (!Number.isFinite(ms) || ms < 0) return undefined;
  const hours = ms / (1000 * 60 * 60);
  if (hours <= 1) return '#29b6f6';
  if (hours <= 2) return '#ffa726';
  return '#ef5350';
}

export function withdrawalRowBg(
  row: WithdrawalRow,
  mode: 'light' | 'dark' = 'dark',
): string | undefined {
  const status = row.status || '';
  const light = mode === 'light';
  // Opaque tints so sticky name columns stay solid while others scroll.
  // Light mode uses pale pastel fills so dark greens/reds don't flood the table.
  if (status === 'Approved') return light ? '#e3f6ea' : '#14352a';
  if (status === 'Rejected' || status === 'Failed' || status === 'Cancel') {
    return light ? '#fde8e8' : '#3d1b1b';
  }
  if (status === 'Reverse') return light ? '#f3e8fb' : '#2e1b3d';
  if (status === 'on hold') return light ? '#fff6e0' : '#3d3520';
  if (status === 'IN PROGRESS' || status === 'Processing') {
    return light ? '#e8f0fb' : '#1b2a3d';
  }
  if (
    row.validationCheckedAt &&
    Number(row.passedPoints ?? 0) >= 13 &&
    !TERMINAL_STATUSES.has(status)
  ) {
    return light ? '#fff3e0' : '#3d2e14';
  }
  return undefined;
}

export function maskAccount(value?: string): string {
  const s = String(value || '');
  if (s.length <= 4) return s || '—';
  return `${'*'.repeat(Math.max(0, s.length - 4))}${s.slice(-4)}`;
}

export function maskIfsc(value?: string): string {
  const s = String(value || '');
  if (s.length <= 4) return s || '—';
  return `${s.slice(0, 4)}${'*'.repeat(Math.max(0, s.length - 4))}`;
}
