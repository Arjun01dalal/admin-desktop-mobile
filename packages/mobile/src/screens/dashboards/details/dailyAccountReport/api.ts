import {
  buildCreatePaymentEntryPayload,
  listAllotments,
  listBankAccounts,
  listDaySheet,
  listMidCharges as listMidChargesFromPayload,
  listMids,
  normalizeDailyBalance,
  normalizeMidLedger,
  parseSubAdminOptions,
  parseSubAdminsFromByRole,
  validatePaymentImageFile,
  type BankAccount,
  type CreatePaymentEntryFields,
  type DailyBalanceRow,
  type DarSubAdminOption,
  type DaySheetItem,
  type ListResult,
  type MidAllotment,
  type MidChargeHistoryItem,
  type MidChargeInfo,
  type MidChargeKind,
  type MidChargePaymentStatus,
  type MidLedger,
  type MidLedgerQuery,
  type MidRecord,
  type UpdatedBy,
} from '@astro/shared/dailyAccountReport';

import { secureApi } from '../../../../api/client';

export type {
  BankAccount,
  DailyBalanceRow,
  DaySheetItem,
  ListResult,
  MidAllotment,
  MidChargeHistoryItem,
  MidChargeInfo,
  MidChargeKind,
  MidChargePaymentStatus,
  MidLedger,
  MidRecord,
  UpdatedBy,
};
export type SubAdminOption = DarSubAdminOption;

function throwIfFailed(message: string | undefined, fallback: string): never {
  throw new Error(message || fallback);
}

export function darApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export async function fetchBankAccounts(query: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
}): Promise<ListResult<BankAccount>> {
  const page = query.page || 1;
  const limit = query.limit || 50;
  const res = await secureApi('dailyAccountReport.bankAccounts.list', {
    page,
    limit,
    ...(query.search ? { search: query.search } : {}),
    ...(query.status ? { status: query.status } : {}),
  });
  if (!res.ok) throwIfFailed(res.message, 'Failed to load bank accounts');
  return listBankAccounts(res.data, page, limit);
}

export async function createBankAccount(body: Record<string, unknown>) {
  const res = await secureApi('dailyAccountReport.bankAccounts.create', body);
  if (!res.ok) throwIfFailed(res.message, 'Failed to create bank account');
  return res;
}

export async function updateBankAccount(body: Record<string, unknown>) {
  const res = await secureApi('dailyAccountReport.bankAccounts.update', body);
  if (!res.ok) throwIfFailed(res.message, 'Failed to update bank account');
  return res;
}

export async function fetchMids(query: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  source?: string;
}): Promise<ListResult<MidRecord>> {
  const page = query.page || 1;
  const limit = query.limit || 50;
  const res = await secureApi('dailyAccountReport.mids.list', {
    page,
    limit,
    ...(query.search ? { search: query.search } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.source ? { source: query.source } : {}),
  });
  if (!res.ok) throwIfFailed(res.message, 'Failed to load MIDs');
  return listMids(res.data, page, limit);
}

export async function createMid(body: Record<string, unknown>) {
  const res = await secureApi('dailyAccountReport.mids.create', body);
  if (!res.ok) throwIfFailed(res.message, 'Failed to create MID');
  return res;
}

export async function updateMid(body: Record<string, unknown>) {
  const res = await secureApi('dailyAccountReport.mids.update', body);
  if (!res.ok) throwIfFailed(res.message, 'Failed to update MID');
  return res;
}

// ---------------------------------------------------------------------------
// MID GST / commission charges
// ---------------------------------------------------------------------------

export type SetMidChargeInput = {
  midId: string;
  kind: MidChargeKind;
  applicable: boolean;
  percentage?: number | null;
  updatedBy: UpdatedBy;
};

/** POST /midCharges — set GST or commission rate for a MID. */
export async function setMidCharge(input: SetMidChargeInput) {
  const body: Record<string, unknown> = {
    midId: input.midId,
    kind: input.kind,
    applicable: Boolean(input.applicable),
    updatedBy: input.updatedBy,
  };
  if (input.applicable && input.percentage != null) {
    body.percentage = input.percentage;
  }
  const res = await secureApi('dailyAccountReport.midCharges.set', body);
  if (!res.ok) throwIfFailed(res.message, 'Failed to save charge');
  return res;
}

export type SetMidChargePaymentStatusInput = {
  midId: string;
  kind: MidChargeKind;
  paymentStatus: MidChargePaymentStatus;
  updatedBy: UpdatedBy;
};

/** POST /midCharges/payment-status — mark GST / commission paid or pending. */
export async function setMidChargePaymentStatus(input: SetMidChargePaymentStatusInput) {
  const res = await secureApi('dailyAccountReport.midCharges.paymentStatus', {
    midId: input.midId,
    kind: input.kind,
    paymentStatus: input.paymentStatus,
    updatedBy: input.updatedBy,
  });
  if (!res.ok) throwIfFailed(res.message, 'Failed to update payment status');
  return res;
}

/** GET /midCharges — charge rate / payment history for a MID. */
export async function listMidCharges(query: {
  midId: string;
  kind?: MidChargeKind;
}): Promise<MidChargeHistoryItem[]> {
  const res = await secureApi('dailyAccountReport.midCharges.list', {
    midId: query.midId,
    ...(query.kind ? { kind: query.kind } : {}),
  });
  if (!res.ok) throwIfFailed(res.message, 'Failed to load charge history');
  return listMidChargesFromPayload(res.data);
}

export type AllotmentMutationBody = {
  midId: string;
  subAdminId?: string;
  remark?: string;
  updatedBy: UpdatedBy;
};

export async function allotMid(body: AllotmentMutationBody) {
  const res = await secureApi('dailyAccountReport.allotments.create', body);
  if (!res.ok) {
    const err = new Error(res.message || 'Allotment failed') as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return res;
}

export async function reassignMid(body: AllotmentMutationBody) {
  const res = await secureApi('dailyAccountReport.allotments.reassign', body);
  if (!res.ok) throwIfFailed(res.message, 'Failed to reassign MID');
  return res;
}

export async function revokeMid(body: { midId: string; remark?: string; updatedBy: UpdatedBy }) {
  const res = await secureApi('dailyAccountReport.allotments.revoke', body);
  if (!res.ok) throwIfFailed(res.message, 'Failed to revoke MID');
  return res;
}

export async function fetchActiveAllotments(query: {
  subAdminId?: string;
  midId?: string;
} = {}): Promise<ListResult<MidAllotment>> {
  const res = await secureApi('dailyAccountReport.allotments.active', {
    ...(query.subAdminId ? { subAdminId: query.subAdminId } : {}),
    ...(query.midId ? { midId: query.midId } : {}),
  });
  if (!res.ok) throwIfFailed(res.message, 'Failed to load roster');
  return listAllotments(res.data, 1, 50);
}

export async function fetchDaySheet(query: {
  date?: string;
  midId?: string;
  subAdminId?: string;
}): Promise<{ items: DaySheetItem[]; total: number }> {
  const res = await secureApi('dailyAccountReport.balances.daySheet', {
    ...(query.date ? { date: query.date } : {}),
    ...(query.midId ? { midId: query.midId } : {}),
    ...(query.subAdminId ? { subAdminId: query.subAdminId } : {}),
  });
  if (!res.ok) throwIfFailed(res.message, 'Failed to load day sheet');
  return listDaySheet(res.data);
}

export async function getDailyBalanceById(id: string): Promise<DailyBalanceRow> {
  const res = await secureApi('dailyAccountReport.balances.getById', { id });
  if (!res.ok) throwIfFailed(res.message, 'Failed to load balance detail');
  return normalizeDailyBalance(res.data);
}

export type BalanceImagePart = {
  uri: string;
  name: string;
  type: string;
  size?: number;
};

export async function upsertDailyBalance(input: {
  midId: string;
  type: 'open' | 'close';
  amount: number | string;
  date?: string;
  remark?: string;
  image?: BalanceImagePart | null;
  updatedBy: UpdatedBy;
}) {
  const res = await secureApi('dailyAccountReport.balances.upsert', {
    midId: input.midId,
    type: input.type,
    amount: Number(input.amount),
    ...(input.date ? { date: input.date } : {}),
    ...(input.remark ? { remark: input.remark } : {}),
    ...(input.image ? { imageUri: input.image.uri, imageName: input.image.name, imageMime: input.image.type } : {}),
    userId: input.updatedBy.userId,
    userName: input.updatedBy.userName,
  });
  if (!res.ok) {
    const err = new Error(res.message || 'Failed to save balance') as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return res;
}

export async function correctDailyBalance(input: {
  _id: string;
  amount: number | string;
  remark: string;
  image?: BalanceImagePart | null;
  updatedBy: UpdatedBy;
}) {
  const res = await secureApi('dailyAccountReport.balances.correct', {
    _id: input._id,
    amount: Number(input.amount),
    remark: input.remark,
    ...(input.image ? { imageUri: input.image.uri, imageName: input.image.name, imageMime: input.image.type } : {}),
    userId: input.updatedBy.userId,
    userName: input.updatedBy.userName,
  });
  if (!res.ok) throwIfFailed(res.message, 'Failed to save balance');
  return res;
}

export async function fetchMidLedger(
  midIdOrQuery: string | MidLedgerQuery,
  dateMaybe?: string,
): Promise<MidLedger> {
  const query: MidLedgerQuery =
    typeof midIdOrQuery === 'string'
      ? { midId: midIdOrQuery, date: String(dateMaybe || '') }
      : midIdOrQuery;
  const lockedMidId = String(query.midId || '').trim();
  const lockedDate = String(query.date || '').trim();
  const type = String(query.type || '').trim();
  const category = String(query.category || '').trim();
  if (!lockedMidId) throw new Error('midId is required');
  if (!lockedDate) throw new Error('date is required');
  const res = await secureApi('dailyAccountReport.entries.ledger', {
    midId: lockedMidId,
    date: lockedDate,
    ...(type ? { type } : {}),
    ...(category ? { category } : {}),
  });
  if (!res.ok) throwIfFailed(res.message, 'Failed to load ledger');
  return normalizeMidLedger(res.data);
}

export type CreatePaymentEntryInput = CreatePaymentEntryFields & {
  image?: BalanceImagePart | null;
};

export async function createPaymentEntry(input: CreatePaymentEntryInput) {
  if (input.image) {
    const validationError = validatePaymentImageFile({
      type: input.image.type,
      size: input.image.size || 1,
    });
    if (validationError) throw new Error(validationError);
  }
  const body = buildCreatePaymentEntryPayload(input);
  const res = await secureApi('dailyAccountReport.entries.create', {
    ...body,
    ...(input.image
      ? { imageUri: input.image.uri, imageName: input.image.name, imageMime: input.image.type }
      : {}),
  });
  if (!res.ok) throwIfFailed(res.message, 'Failed to create payment entry');
  return res;
}

export async function loadSubAdminOptions(): Promise<SubAdminOption[]> {
  try {
    const byRoleRes = await secureApi('caller.subadminsByRole', { filter: {} });
    if (byRoleRes.ok) {
      const fromRoles = parseSubAdminsFromByRole(byRoleRes.data);
      if (fromRoles.length) return fromRoles;
    }
  } catch {
    /* fall through */
  }
  try {
    const res = await secureApi('users.getSubAdmins', { pageNo: 1, itemPerPage: 1000 });
    if (!res.ok) return [];
    return parseSubAdminOptions(res.data);
  } catch {
    return [];
  }
}
