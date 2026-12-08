/**
 * Withdrawal Fund — shared parsers (admin-panel-domains WithdrawalFund parity).
 * Desktop NestedFundTable + mobile WithdrawalFundScreen both consume this.
 */

export type WithdrawalFundBankSheet = {
  latestUploadAt?: string | null;
  matched?: number;
  unmatched?: number;
};

export type WithdrawalFundHandledBy = { name: string; amount: number };

export type WithdrawalFundDoc = Record<string, unknown> & {
  _id?: string;
  amount?: number;
  name?: string;
  accountHolderName?: string;
  userName?: string;
  mobile?: string;
  userMobile?: string;
  empCode?: string;
  matchStatus?: string;
  matchReason?: string;
  matchedReportId?: string;
  lockBy?: { name?: string; status?: string; date?: string } | string;
  action?: { name?: string; status?: string | boolean; date?: string };
  approved?: unknown;
  Approved?: unknown;
  updatedBy?: { name?: string };
  approvedBy?: { name?: string };
};

export type WithdrawalFundMidRow = {
  mid: string;
  totalAmount: number;
  count: number;
  matched: number;
  dbNotInSheet: number;
  sheetNotInDb: number;
  bankSheet: WithdrawalFundBankSheet | null;
  handledBy: WithdrawalFundHandledBy[];
  withdrawals: WithdrawalFundDoc[];
  providerName: string;
};

export type WithdrawalFundGatewayGroup = {
  gatewayName: string;
  totalAmount: number;
  mids: WithdrawalFundMidRow[];
};

export type WithdrawalFundProviderRow = {
  type: string;
  withdrewalProviderName: string;
  totalAmount: number;
  gatewayNames: WithdrawalFundGatewayGroup[];
  /** Mobile flattens mids onto provider for simpler drill-down. */
  mids?: WithdrawalFundMidRow[];
};

export type WithdrawalFundTypeGroup = {
  type: string;
  providers: WithdrawalFundProviderRow[];
};

export type WithdrawalFundTotals = {
  totalAmount: number;
  count: number;
  matched: number;
  dbNotInSheet: number;
  sheetNotInDb: number;
};

export function pickDocList<T = WithdrawalFundDoc>(source: unknown): T[] {
  if (!source || typeof source !== 'object') return [];
  const s = source as Record<string, unknown>;
  for (const key of ['docs', 'approvedItems', 'withdrawals', 'items', 'list'] as const) {
    const v = s[key];
    if (Array.isArray(v)) return v as T[];
  }
  // Nested docs under data/payload
  for (const nestKey of ['data', 'payload'] as const) {
    const nested = s[nestKey];
    if (nested && typeof nested === 'object') {
      const docs = (nested as Record<string, unknown>).docs;
      if (Array.isArray(docs)) return docs as T[];
    }
  }
  return [];
}

export function sumGroupedTotal(grouped: unknown): number {
  if (!grouped || typeof grouped !== 'object') return 0;
  let amount = 0;
  Object.values(grouped as Record<string, unknown>).forEach((type) => {
    Object.values((type as Record<string, unknown>) || {}).forEach((bank) => {
      Object.values((bank as Record<string, unknown>) || {}).forEach((item) => {
        amount += Number((item as { totalAmount?: number })?.totalAmount || 0);
      });
    });
  });
  return amount;
}

export type WithdrawalAgentSummary<T = WithdrawalFundDoc> = {
  name: string;
  approvedCount: number;
  lockCount: number;
  totalApprovedAmount: number;
  withdrawals: T[];
};

export function parseAgentSummaries<T = WithdrawalFundDoc>(
  agentWiseSummary: unknown,
): WithdrawalAgentSummary<T>[] {
  if (!agentWiseSummary || typeof agentWiseSummary !== 'object') return [];
  return Object.entries(agentWiseSummary as Record<string, unknown>).map(([name, summary]) => {
    const s = summary as {
      approvedCount?: number;
      lockCount?: number;
      totalApprovedAmount?: number;
    };
    const withdrawals = pickDocList<T>(s);
    return {
      name,
      approvedCount: Number(s?.approvedCount ?? withdrawals.length ?? 0),
      lockCount: Number(s?.lockCount ?? 0),
      totalApprovedAmount: Number(s?.totalApprovedAmount ?? 0),
      withdrawals,
    };
  });
}

const toNum = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/** Extract approver display name from a withdrawal doc / approved blob. */
export function withdrawalFundApprovedName(doc: unknown): string {
  if (!doc || typeof doc !== 'object') return '';
  const row = doc as WithdrawalFundDoc;
  const approved = row.approved ?? row.Approved;
  if (typeof approved === 'string') return approved.trim();
  if (approved && typeof approved === 'object') {
    const a = approved as Record<string, unknown>;
    const nestedUser = a.user && typeof a.user === 'object' ? (a.user as Record<string, unknown>) : null;
    const fromApproved = String(
      a.name || a.userName || nestedUser?.name || '',
    ).trim();
    if (fromApproved) return fromApproved;
  }
  return String(
    row.action?.name || row.updatedBy?.name || row.approvedBy?.name || '',
  ).trim();
}

function accumulateHandledBy(
  docs: WithdrawalFundDoc[],
  seed?: Map<string, number>,
): WithdrawalFundHandledBy[] {
  const totals = seed ?? new Map<string, number>();
  const add = (name: unknown, amount = 0) => {
    const text = String(name || '').trim();
    if (!text) return;
    totals.set(text, (totals.get(text) || 0) + toNum(amount));
  };

  for (const doc of docs) {
    const approved = doc.approved ?? doc.Approved;
    const name = withdrawalFundApprovedName(doc);
    add(name, toNum(doc.amount) || toNum((approved as { amount?: unknown })?.amount));
  }
  return Array.from(totals.entries()).map(([name, amount]) => ({ name, amount }));
}

export function peopleFromWithdrawalFundMid(
  mid: Pick<WithdrawalFundMidRow, 'handledBy' | 'withdrawals'>,
): WithdrawalFundHandledBy[] {
  if (mid.handledBy?.length) {
    return mid.handledBy.map((person) => ({
      name: person.name,
      amount: toNum(person.amount),
    }));
  }
  return accumulateHandledBy(mid.withdrawals || []);
}

export function formatWithdrawalFundHandledBy(
  people: WithdrawalFundHandledBy[],
): string {
  const names: string[] = [];
  for (const person of people) {
    const name = String(person.name || '').trim();
    if (name && !names.includes(name)) names.push(name);
  }
  return names.length ? names.join(', ') : '—';
}

export function formatWithdrawalFundUploadAt(value?: string | null): string {
  if (!value) return '';
  try {
    return new Date(value).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(value);
  }
}

export function emptyWithdrawalFundTotals(): WithdrawalFundTotals {
  return { totalAmount: 0, count: 0, matched: 0, dbNotInSheet: 0, sheetNotInDb: 0 };
}

export function addWithdrawalFundTotals(
  left: WithdrawalFundTotals,
  right: WithdrawalFundTotals,
): WithdrawalFundTotals {
  return {
    totalAmount: left.totalAmount + right.totalAmount,
    count: left.count + right.count,
    matched: left.matched + right.matched,
    dbNotInSheet: left.dbNotInSheet + right.dbNotInSheet,
    sheetNotInDb: left.sheetNotInDb + right.sheetNotInDb,
  };
}

export function hasWithdrawalFundBankSheet(
  bankSheet?: WithdrawalFundBankSheet | null,
): boolean {
  if (!bankSheet) return false;
  return (
    bankSheet.matched != null ||
    bankSheet.unmatched != null ||
    Boolean(bankSheet.latestUploadAt)
  );
}

/** Prefer bankSheet match counts when present (admin NestedTable statsOfMid). */
export function statsOfWithdrawalFundMid(
  mid: WithdrawalFundMidRow,
  latestSummary?: {
    bothInSheetAndDbCount?: number;
    dbButNotInSheetCount?: number;
    sheetButNotInDbCount?: number;
  } | null,
): WithdrawalFundTotals {
  const bankSheet = mid.bankSheet;
  const hasBank = hasWithdrawalFundBankSheet(bankSheet);
  return {
    totalAmount: toNum(mid.totalAmount),
    count: toNum(mid.count ?? mid.withdrawals?.length),
    matched: hasBank
      ? toNum(bankSheet?.matched ?? mid.matched)
      : latestSummary
        ? toNum(latestSummary.bothInSheetAndDbCount)
        : toNum(mid.matched),
    dbNotInSheet: hasBank
      ? toNum(bankSheet?.unmatched ?? mid.dbNotInSheet)
      : latestSummary
        ? toNum(latestSummary.dbButNotInSheetCount)
        : toNum(mid.dbNotInSheet),
    sheetNotInDb: hasBank
      ? 0
      : latestSummary
        ? toNum(latestSummary.sheetButNotInDbCount)
        : toNum(mid.sheetNotInDb),
  };
}

export function bankMatchSummaryFromTypes(types: WithdrawalFundTypeGroup[]): string {
  let matched = 0;
  let unmatched = 0;
  let hasBankSheet = false;
  for (const typeItem of types) {
    for (const provider of typeItem.providers || []) {
      const mids =
        provider.mids ||
        (provider.gatewayNames || []).flatMap((g) => g.mids || []);
      for (const mid of mids) {
        if (!mid?.bankSheet) continue;
        hasBankSheet = true;
        matched += toNum(mid.bankSheet.matched);
        unmatched += toNum(mid.bankSheet.unmatched);
      }
    }
  }
  if (!hasBankSheet) return '';
  return `Matched: ${matched} · Unmatched: ${unmatched}`;
}

function parseMidRow(
  midName: string,
  midData: unknown,
  providerName: string,
): WithdrawalFundMidRow {
  const md = (midData && typeof midData === 'object' ? midData : {}) as Record<string, unknown>;
  const summary =
    md.summary && typeof md.summary === 'object'
      ? (md.summary as Record<string, unknown>)
      : {};
  const withdrawals = pickDocList<WithdrawalFundDoc>(md);
  const handledBy = accumulateHandledBy(withdrawals);
  const bankSheetRaw = md.bankSheet;
  const bankSheet =
    bankSheetRaw && typeof bankSheetRaw === 'object'
      ? (bankSheetRaw as WithdrawalFundBankSheet)
      : null;
  const bankMatched = Number(bankSheet?.matched);
  const bankUnmatched = Number(bankSheet?.unmatched);

  return {
    mid: midName,
    totalAmount: toNum(md.totalAmount),
    count: toNum(md.count ?? md.totalCount) || withdrawals.length,
    matched: Number.isFinite(bankMatched)
      ? bankMatched
      : toNum(
          md.bothInSheetAndDbCount ?? md.matchedCount ?? summary.bothInSheetAndDbCount,
        ),
    dbNotInSheet: Number.isFinite(bankUnmatched)
      ? bankUnmatched
      : toNum(md.dbButNotInSheetCount ?? summary.dbButNotInSheetCount),
    sheetNotInDb: toNum(md.sheetButNotInDbCount ?? summary.sheetButNotInDbCount),
    bankSheet,
    handledBy,
    withdrawals,
    providerName,
  };
}

/**
 * Transform API `grouped` tree → Type → Provider → Gateway → MID.
 * Set `flatMids` for mobile (mids on provider, no gatewayNames nesting).
 */
export function transformWithdrawData(
  grouped: unknown,
  options?: { flatMids?: boolean },
): WithdrawalFundTypeGroup[] {
  if (!grouped || typeof grouped !== 'object') return [];
  const flatMids = Boolean(options?.flatMids);
  const groupedByType: Record<string, WithdrawalFundTypeGroup> = {};

  Object.entries(grouped as Record<string, unknown>).forEach(([typeKey, providers]) => {
    Object.entries((providers as Record<string, unknown>) || {}).forEach(
      ([providerName, midsObj]) => {
        const mids = Object.entries((midsObj as Record<string, unknown>) || {}).map(
          ([midName, midData]) => parseMidRow(midName, midData, providerName),
        );
        const totalAmount = mids.reduce((sum, m) => sum + m.totalAmount, 0);
        const provider: WithdrawalFundProviderRow = {
          type: typeKey,
          withdrewalProviderName: providerName,
          totalAmount,
          gatewayNames: flatMids
            ? []
            : [{ gatewayName: providerName, totalAmount, mids }],
          ...(flatMids ? { mids } : {}),
        };
        if (!groupedByType[typeKey]) {
          groupedByType[typeKey] = { type: typeKey, providers: [] };
        }
        groupedByType[typeKey].providers.push(provider);
      },
    );
  });

  return Object.values(groupedByType);
}

export function filterWithdrawalsByMatchStatus(
  docs: WithdrawalFundDoc[],
  filter?: 'matched' | 'unmatched' | 'all',
): WithdrawalFundDoc[] {
  if (!filter || filter === 'all') return docs;
  return docs.filter((d) => String(d?.matchStatus || '').toLowerCase() === filter);
}

export function lockByLabel(lockBy: WithdrawalFundDoc['lockBy']): string {
  if (!lockBy) return '—';
  if (typeof lockBy === 'string') return lockBy.trim() || '—';
  const name = String(lockBy.name || '').trim();
  return name || '—';
}

/** Admin WithdrawUserData match-reason codes → human labels. */
export const WITHDRAWAL_MATCH_REASON_LABELS: Record<string, string> = {
  NO_SHEET_FOR_MID: 'no sheet uploaded for this MID on this date',
  MISSING_ACCOUNT_DETAILS: 'our record has no account number or IFSC',
  NOT_IN_BANK_SHEET: "sheet uploaded, this payout isn't in it",
  AMOUNT_DIFFERS: 'bank paid this account a different amount',
  IFSC_DIFFERS: 'bank paid this account via a different IFSC',
  APPROVED_AFTER_LAST_UPLOAD:
    'sheet was uploaded before this withdrawal was approved',
  UNRESOLVED: 'in no bucket, rerun the comparison',
};

export function matchStatusOf(item: unknown): string {
  if (!item || typeof item !== 'object') return '';
  return String((item as WithdrawalFundDoc).matchStatus || '')
    .trim()
    .toLowerCase();
}

export function matchReasonOf(item: unknown): string {
  if (!item || typeof item !== 'object') return '';
  const row = item as Record<string, unknown>;
  return String(
    row.reason || row.matchReason || row.unmatchedReason || row.mismatchReason || '',
  ).trim();
}

export function matchReasonLabel(item: unknown): string {
  const code = matchReasonOf(item);
  if (!code) return '';
  const key = code.toUpperCase().replace(/\s+/g, '_');
  return (
    WITHDRAWAL_MATCH_REASON_LABELS[key] ||
    WITHDRAWAL_MATCH_REASON_LABELS[code] ||
    code
  );
}

export type WithdrawalMatchTone = 'matched' | 'unmatched' | 'none';

export function matchToneOf(item: unknown): WithdrawalMatchTone {
  const status = matchStatusOf(item);
  if (status === 'matched') return 'matched';
  if (status === 'unmatched') return 'unmatched';
  return 'none';
}

/* -------------------------------------------------------------------------- */
/* Sheet upload helpers (Payshack / column map) — admin 3542b02 / 8027c55     */
/* -------------------------------------------------------------------------- */

export function normalizeWithdrawalSheetGateway(gateway: string): string {
  return String(gateway || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

export function isPayshakLikeGateway(gateway: string): boolean {
  const g = normalizeWithdrawalSheetGateway(gateway);
  return (
    g.includes('payshack') ||
    g.includes('payshak') ||
    g.includes('payhunt') ||
    g.includes('pskpayout') ||
    g === 'psk' ||
    g.startsWith('psk')
  );
}

export function pickPayshakOrderId(value: unknown): string {
  const raw = String(value ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();
  if (!raw) return '';
  const psk = raw.match(/PSKPAYOUT[A-Z0-9]{8,64}/i);
  if (psk?.[0]) return psk[0].toUpperCase();
  if (/^[A-Z0-9]{12,64}$/i.test(raw) && /[A-Za-z]/.test(raw)) return raw;
  return '';
}

export function rowsLookLikePayshak(rows: Record<string, unknown>[] = []): boolean {
  return (rows || []).some((row) => {
    if (String(row?.orderId || row?.['Order Id'] || '').trim()) return true;
    if (pickPayshakOrderId(row?.transactionId)) return true;
    return Object.values(row || {}).some((v) => Boolean(pickPayshakOrderId(v)));
  });
}

const SHEET_COLUMN_MAP: Record<string, string[]> = {
  Name: ['name', 'beneficiaryname', 'beneficiary', 'accountholder'],
  Number: ['number', 'phone', 'mobile', 'contact'],
  Amount: ['amount', 'amt', 'value', 'payoutamount', 'transactionamount'],
  'Ac No': ['accountno', 'accno', 'accountnumber'],
  IFSC: ['ifsc', 'ifsccode'],
  TxnID: ['txnid', 'transactionid', 'utr', 'upi transaction id', 'upitransactionid'],
  orderId: ['orderid', 'order id', 'merchantorderid', 'merchanttxnid'],
  date: ['date', 'txndate', 'transactiondate', 'paymentdate', 'createdat'],
};

function cleanSheetKey(key: string): string {
  return key
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

/** Normalize a raw spreadsheet row into comparison fields (+ Payshack orderId). */
export function normalizeWithdrawalSheetRow(
  row: Record<string, unknown>,
  gateway = '',
): Record<string, string> {
  const newRow: Record<string, string> = {};
  Object.keys(row).forEach((key) => {
    const cleanedKey = cleanSheetKey(key);
    for (const field of Object.keys(SHEET_COLUMN_MAP)) {
      const match = SHEET_COLUMN_MAP[field].some((col) => cleanedKey === cleanSheetKey(col));
      if (match && !newRow[field]) {
        newRow[field] = String(row[key] ?? '');
      }
    }
  });

  // Payshack: prefer Order Id; fall back to PSK… token embedded in any cell
  if (isPayshakLikeGateway(gateway) || !newRow.orderId) {
    const fromMapped = pickPayshakOrderId(newRow.orderId || newRow.TxnID);
    if (fromMapped) {
      newRow.orderId = fromMapped;
      if (!newRow.TxnID) newRow.TxnID = fromMapped;
    } else {
      for (const value of Object.values(row)) {
        const orderId = pickPayshakOrderId(value);
        if (orderId) {
          newRow.orderId = orderId;
          if (!newRow.TxnID) newRow.TxnID = orderId;
          break;
        }
      }
    }
  }

  return newRow;
}
