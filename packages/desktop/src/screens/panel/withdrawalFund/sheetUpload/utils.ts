/** Shared helpers for withdrawal bank-statement sheet upload. */

const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

const pad2 = (n: number) => String(n).padStart(2, '0');

export const formatAmount = (val: unknown): number => {
  if (val == null || val === '') return 0;
  return Number(String(val).replace(/,/g, '').replace(/-/g, '').trim()) || 0;
};

export const cleanName = (name: string) =>
  String(name || '')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();

export const toYmd = (raw: unknown): string | null => {
  if (raw == null || raw === '') return null;

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return `${raw.getFullYear()}-${pad2(raw.getMonth() + 1)}-${pad2(raw.getDate())}`;
  }

  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);

  const ymdSlash = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (ymdSlash) {
    const year = Number(ymdSlash[1]);
    const month = Number(ymdSlash[2]);
    const day = Number(ymdSlash[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    let year = Number(dmy[3]);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  const monMatch = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})$/);
  if (monMatch) {
    const day = Number(monMatch[1]);
    const month = MONTHS[monMatch[2].slice(0, 3).toLowerCase()];
    const year = Number(monMatch[3]);
    if (month != null && day >= 1 && day <= 31) {
      return `${year}-${pad2(month + 1)}-${pad2(day)}`;
    }
  }

  const parsed = Date.parse(s);
  if (Number.isNaN(parsed)) return null;
  const dt = new Date(parsed);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
};

export const unwrapApiData = (responseData: unknown): Record<string, unknown> => {
  let root: unknown = responseData;
  for (let i = 0; i < 4; i += 1) {
    if (!root || typeof root !== 'object' || Array.isArray(root)) break;
    const o = root as Record<string, unknown>;
    if (
      Array.isArray(o.items) ||
      Array.isArray(o.unmatchedWithdrawals) ||
      o.payload != null ||
      o.message != null
    ) {
      break;
    }
    const next = o.data ?? o.payload ?? o.result;
    if (next && typeof next === 'object') root = next;
    else break;
  }
  return (root && typeof root === 'object' && !Array.isArray(root)
    ? root
    : {}) as Record<string, unknown>;
};

export const pickUnmatchedWithdrawals = (root: Record<string, unknown>): Array<Record<string, unknown>> => {
  const payload =
    root.payload && typeof root.payload === 'object' && !Array.isArray(root.payload)
      ? (root.payload as Record<string, unknown>)
      : null;
  const list =
    root.unmatchedWithdrawals ||
    payload?.unmatchedWithdrawals ||
    (root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>).unmatchedWithdrawals
      : null) ||
    [];
  return Array.isArray(list) ? (list as Array<Record<string, unknown>>) : [];
};

export const isSuccessStatus = (status: unknown) => {
  const s = String(status || '')
    .trim()
    .toUpperCase();
  return s === 'SUCCESS' || s === 'SUCCESSFUL';
};

/** Run async work in fixed-size batches (avoids stampeding the API). */
export const mapInBatches = async <T, R>(
  items: T[],
  batchSize: number,
  mapper: (item: T, index: number) => Promise<R>,
  onBatchDone?: (done: R[], remaining: T[]) => void,
): Promise<R[]> => {
  const size = Math.max(1, batchSize);
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) {
    const batch = items.slice(i, i + size);
    const batchResult = await Promise.all(batch.map((item, idx) => mapper(item, i + idx)));
    out.push(...batchResult);
    onBatchDone?.(out, items.slice(out.length));
  }
  return out;
};

export const sheetDateRange = (
  rows: Array<Record<string, unknown>>,
  fallback: { startDate: string; endDate: string },
) => {
  const ymdds = (rows || [])
    .map((row) => toYmd(row?.date ?? row?.Date ?? row?.txnDate))
    .filter(Boolean) as string[];
  if (!ymdds.length) {
    return { ...fallback, fromSheet: false };
  }
  ymdds.sort();
  return {
    startDate: ymdds[0],
    endDate: ymdds[ymdds.length - 1],
    fromSheet: true,
  };
};
