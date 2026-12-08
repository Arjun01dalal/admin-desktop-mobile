/**
 * Deposit → Bank Statement Customer Lookup
 * (admin-panel-domains BankStatementCustomerModal parity).
 */

export type BankStatementMode = 'utrs' | 'vpa';

export type BankStatementLookupBody =
  | { utrs: string | string[] }
  | { vpa: string; amount: number; date: string };

export type BankStatementSummary = {
  matchCount?: number;
  uniqueCustomerCount?: number;
  utrMatchCount?: number;
  unmatchedUtrCount?: number;
  [key: string]: unknown;
};

export type BankStatementMatch = {
  matchType?: string;
  utr?: string;
  amount?: number | string;
  paymentGatewayName?: string;
  transaction?: Record<string, unknown>;
  customer?: Record<string, unknown>;
  [key: string]: unknown;
};

export type BankStatementResult = {
  summary?: BankStatementSummary;
  matches?: BankStatementMatch[];
  customers?: Record<string, unknown>[];
  unmatchedUtrs?: unknown[];
  [key: string]: unknown;
};

export function parseBankStatementUtrs(text: string): string[] {
  return String(text || '')
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function buildBankStatementBody(
  mode: BankStatementMode,
  input: { utrsText?: string; vpa?: string; amount?: string; date?: string },
): { ok: true; body: BankStatementLookupBody } | { ok: false; message: string } {
  if (mode === 'utrs') {
    const utrs = parseBankStatementUtrs(input.utrsText || '');
    if (!utrs.length) return { ok: false, message: 'Enter at least one UTR' };
    return { ok: true, body: { utrs: utrs.length === 1 ? utrs[0] : utrs } };
  }

  const vpa = String(input.vpa || '').trim();
  const amountRaw = String(input.amount || '').trim();
  const date = String(input.date || '').trim();
  if (!vpa) return { ok: false, message: 'VPA is required' };
  if (!amountRaw) return { ok: false, message: 'Amount is required' };
  if (!date) return { ok: false, message: 'Date is required' };
  const amount = Number(amountRaw);
  if (!Number.isFinite(amount)) return { ok: false, message: 'Amount must be a number' };
  return { ok: true, body: { vpa, amount, date } };
}

function asList<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value == null || value === '') return [];
  return [value as T];
}

export function normalizeBankStatementPayload(raw: unknown): BankStatementResult {
  const root =
    raw && typeof raw === 'object'
      ? ((raw as { payload?: unknown }).payload &&
        typeof (raw as { payload?: unknown }).payload === 'object'
          ? ((raw as { payload: Record<string, unknown> }).payload as Record<string, unknown>)
          : (raw as Record<string, unknown>))
      : {};

  return {
    ...root,
    summary:
      root.summary && typeof root.summary === 'object'
        ? (root.summary as BankStatementSummary)
        : {},
    matches: asList<BankStatementMatch>(root.matches),
    customers: asList<Record<string, unknown>>(root.customers),
    unmatchedUtrs: asList(root.unmatchedUtrs),
  };
}

export function bankStatementMatchTone(
  type: unknown,
): 'ok' | 'warn' | 'neutral' {
  const t = String(type || '').toLowerCase();
  if (t === 'utr') return 'ok';
  if (t.includes('ambiguous') || t.includes('fallback')) return 'warn';
  return 'neutral';
}

export function formatBankStatementAmount(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return num.toLocaleString('en-IN');
}
