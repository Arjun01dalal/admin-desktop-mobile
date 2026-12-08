/** Desktop adapters for Caller Break APIs (secureApi). */

import {
  cleanBreakQuery,
  normalizeBreakHistory,
  normalizeBreakSummary,
  parseBreakStatus,
  type BreakListQuery,
  type BreakPagedResult,
  type BreakStatus,
} from '@astro/shared';
import { secureApi } from '@/api/secureClient';

export async function fetchBreakStatus(): Promise<BreakStatus> {
  const res = await secureApi('caller.breakStatus', {});
  return parseBreakStatus(res.data, res.message || '');
}

export async function toggleBreak(): Promise<BreakStatus & { success: boolean; message: string }> {
  const res = await secureApi('caller.toggleBreak', {});
  const status = parseBreakStatus(res.data, res.message || '');
  return {
    ...status,
    success: res.ok !== false,
    message: res.message || status.message || '',
  };
}

export async function fetchBreakHistory(query: BreakListQuery): Promise<BreakPagedResult & { success: boolean; message: string }> {
  const res = await secureApi('caller.breakHistory', cleanBreakQuery(query));
  const paged = normalizeBreakHistory(res.data, query);
  return {
    ...paged,
    success: res.ok !== false,
    message: res.message || '',
  };
}

export async function fetchBreakSummary(query: BreakListQuery): Promise<BreakPagedResult & { success: boolean; message: string }> {
  const res = await secureApi('caller.breakSummary', cleanBreakQuery(query));
  const paged = normalizeBreakSummary(res.data, query);
  return {
    ...paged,
    success: res.ok !== false,
    message: res.message || '',
  };
}
