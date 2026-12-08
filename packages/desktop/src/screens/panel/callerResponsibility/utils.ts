import {
  CALLER_HEAD_ROLE_IDS,
  CALLER_ROLE_IDS,
  FULL_ALLOTMENT_ROLE_IDS,
  RESP_TOTAL_DEPOSIT,
  matchesCallerHeadName as sharedMatchesCallerHeadName,
  type CallerRow,
} from './constants';
import { isPlainCallerRole } from '@astro/shared';
import { formatAmount } from '@/utils/dates';
import { getRoleName } from '@/auth/permissions';

export type StoredCallerUser = {
  _id?: string;
  name?: string;
  realName?: string;
  chatName?: string;
  Role_ID?: string;
  empCode?: string;
  Responsibilities?: string[];
  extensionId?: string[] | string;
  serverId?: string | number;
  roles?: Record<string, unknown>;
  accessibleStates?: string[];
};

export function roundAmt(value: unknown): number | string {
  const n = Number(value);
  if (!Number.isFinite(n)) return '-';
  return formatAmount(Math.round(n));
}

/** Safe table cell text — `Record` fields are `unknown` (not ReactNode). */
export function cellText(value: unknown, empty = '-'): string {
  if (value === null || value === undefined || value === '') return empty;
  return String(value);
}

export function pnl(deposit: unknown, withdrawApproved: unknown): number | string {
  const d = Number(deposit);
  const w = Number(withdrawApproved);
  if (!Number.isFinite(d) || !Number.isFinite(w)) return '-';
  return formatAmount(Math.round(d - w));
}

export function displayName(value: unknown, empty = '-'): string {
  const s = String(value ?? '').trim();
  if (!s || s === 'not_assigned' || s === 'not assigned') return empty;
  return s;
}

/** Match caller-head assignment (array or comma/pipe-separated names) — delegates to shared. */
export const matchesCallerHeadName = sharedMatchesCallerHeadName;

/** Look up minutes for the page startDate inside inactiveTime/activeTime arrays. */
export function minutesForDate(data: unknown, startDate: string): string {
  if (!Array.isArray(data)) return '-';
  const entry = data.find((item) => item && typeof item === 'object' && startDate in item) as
    Record<string, { minutes?: number }> | undefined;
  const minutes = entry?.[startDate]?.minutes;
  return minutes !== undefined ? `${Number(minutes).toFixed(2)} mins` : '-';
}

export function roleFlags(roleId?: string, roleName?: string) {
  const id = String(roleId || '');
  const name = roleName ?? getRoleName();
  const isCaller = CALLER_ROLE_IDS.has(id) || isPlainCallerRole(id, name);
  const isCallerHead = CALLER_HEAD_ROLE_IDS.has(id);
  const isCallerOrHead = isCaller || isCallerHead;
  const isFullAllotment = FULL_ALLOTMENT_ROLE_IDS.has(id);
  return { isCaller, isCallerHead, isCallerOrHead, isFullAllotment };
}

/** Show Summary / By Office when permission present, or when no permissions are configured. */
export function canSeeTotalDeposit(user: StoredCallerUser | null): boolean {
  const list = user?.Responsibilities;
  if (!Array.isArray(list) || list.length === 0) return true;
  return list.includes(RESP_TOTAL_DEPOSIT);
}

export function ecs(row: CallerRow): Record<string, unknown> {
  return (row.activePlayersECS || {}) as Record<string, unknown>;
}
