import { secureApi } from '@/api/secureClient';
import { unwrapApiData } from './utils';

type TxnFetchResult = {
  items: Array<Record<string, unknown>>;
  message: string;
};

function pickItems(body: unknown): TxnFetchResult {
  const root = unwrapApiData(body);
  const payload =
    root.payload && typeof root.payload === 'object' && !Array.isArray(root.payload)
      ? (root.payload as Record<string, unknown>)
      : null;
  const items =
    (Array.isArray(payload?.items) && payload.items) ||
    (Array.isArray(root.items) && root.items) ||
    (Array.isArray(root.payload) && root.payload) ||
    [];
  return {
    items: items as Array<Record<string, unknown>>,
    message: String(root.message || payload?.message || ''),
  };
}

async function postGetAllTransaction(filter: Record<string, unknown>): Promise<TxnFetchResult> {
  const res = await secureApi('withdrawals.transactions', {
    type: 'withdrawal',
    itemsPerPage: 10,
    pageNo: 1,
    filter,
  });
  if (!res.ok) {
    return { items: [], message: res.message || 'getAllTransaction failed' };
  }
  return pickItems(res.data);
}

export const fetchWithdrawalByOrderId = (transactionId: string) =>
  postGetAllTransaction({ orderId: transactionId, isUnique: false });

export const fetchWithdrawalByUserBankName = (userBankName: string) =>
  postGetAllTransaction({ userBankName: String(userBankName || '').trim() });

export type MatchWithdrawalParams = {
  startDate: string;
  endDate: string;
  amount: number;
  accountNoLast4?: string;
  userName?: string;
  ifscFirst4?: string;
};

export async function matchWithdrawalTransaction(
  params: MatchWithdrawalParams,
): Promise<{ items: Array<Record<string, unknown>>; message: string; root: Record<string, unknown> }> {
  const body: Record<string, unknown> = {
    startDate: params.startDate,
    endDate: params.endDate,
    amount: params.amount,
    status: 'Approved',
    pageNo: 1,
    itemsPerPage: 100,
  };
  if (params.accountNoLast4) body.accountNoLast4 = params.accountNoLast4;
  else if (params.userName) body.userName = params.userName;
  if (params.ifscFirst4) body.ifscFirst4 = params.ifscFirst4;

  const res = await secureApi('withdrawals.matchTransaction', body);
  if (!res.ok) {
    return { items: [], message: res.message || 'match API failed', root: {} };
  }
  const root = unwrapApiData(res.data);
  const payload =
    root.payload && typeof root.payload === 'object' && !Array.isArray(root.payload)
      ? (root.payload as Record<string, unknown>)
      : null;
  const list =
    root.unmatchedWithdrawals ||
    payload?.unmatchedWithdrawals ||
    root.items ||
    payload?.items ||
    [];
  return {
    items: Array.isArray(list) ? (list as Array<Record<string, unknown>>) : [],
    message: String(root.message || payload?.message || ''),
    root,
  };
}
