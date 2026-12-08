/**
 * Deposit App Notifications — shared helpers
 * (admin-panel-domains Deposit/AppNotifications parity).
 */

export type AppNotificationItem = {
  _id?: string;
  notificationBody?: string;
  source?: string;
  date?: string;
  time?: string;
  createdOn?: string;
  utr?: string;
  UTR?: string;
  gatewayName?: string | null;
  mid?: string | null;
  transactionStatus?: string;
  [key: string]: unknown;
};

export type MidWiseRow = {
  mid?: string | null;
  count?: number;
  totalAmount?: number | string | null;
};

export type GatewayWiseRow = {
  gatewayName?: string | null;
  count?: number;
  totalAmount?: number | string | null;
  midWise?: MidWiseRow[];
};

export type AppNotificationSummaryField = {
  key: string;
  label: string;
  value: string;
};

export type AppNotificationBreakdownMetric = {
  label: string;
  count: number;
  totalAmount: number;
};

export type AppNotificationBreakdownRow = {
  key: string;
  label: string;
  count: number;
  totalAmount: number;
  nested: AppNotificationBreakdownMetric[];
  nestedPrefix?: string;
};

export type SourceIconKind =
  | 'gpay'
  | 'phonepe'
  | 'paytm'
  | 'airtel'
  | 'jio'
  | 'bhim'
  | 'bharatpe'
  | 'other';

export type AppNotifStatusKind = 'success' | 'pending' | 'failed' | 'other';

export const APP_NOTIF_ITEMS_PER_PAGE = 10;
export const APP_NOTIF_PAGE_SIZES = [10, 25, 50, 75, 100] as const;

export const APP_NOTIF_SOURCE_FILTER_OPTIONS = [
  'GPay',
  'PhonePe',
  'Paytm',
  'Airtel',
  'Jio',
  'BHIM',
  'BharatPe',
] as const;

export const APP_NOTIF_SOURCE_COLORS: Record<SourceIconKind, string> = {
  gpay: '#4285F4',
  phonepe: '#5f259f',
  paytm: '#00baf2',
  airtel: '#ed1c24',
  jio: '#0a2885',
  bhim: '#0072bc',
  bharatpe: '#00afec',
  other: '#78909c',
};

const SHOWN_ITEM_KEYS = new Set([
  '_id',
  '__v',
  'notificationbody',
  'source',
  'date',
  'time',
  'createdon',
  'updatedon',
  'note',
  'utr',
  'transactionstatus',
  'gateway',
  'gatewayname',
  'mid',
]);

const HIDDEN_ROOT_KEYS = new Set([
  'items',
  'totalpages',
  'total',
  'success',
  'message',
  'payload',
  'data',
  'startdate',
  'enddate',
  'pageno',
  'itemsperpage',
  'filter',
  'page',
  'limit',
  'gatewaywise',
  'midwise',
  'totals',
]);

const SOURCE_MATCHERS: Array<[SourceIconKind, string[]]> = [
  ['gpay', ['gpay', 'googlepay', 'google']],
  ['phonepe', ['phonepe', 'phonepay']],
  ['paytm', ['paytm']],
  ['airtel', ['airtel']],
  ['jio', ['jio']],
  ['bhim', ['bhim']],
  ['bharatpe', ['bharatpe', 'bharatpay']],
];

export function uniqSorted(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b));
}

export function withSelectedOption(options: string[], selected: string): string[] {
  const value = selected.trim();
  if (!value || options.includes(value)) return options;
  return uniqSorted([...options, value]);
}

export function labelOrUnassigned(value?: string | null): string {
  return String(value ?? '').trim() || 'Unassigned';
}

export function toAmount(value?: number | string | null): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

export function formatNotifAmount(value?: number | string | null): string {
  return toAmount(value).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function fieldLabel(key: string): string {
  return key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function displayNotifValue(value: unknown): string {
  if (value == null || value === '') return '';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return '';
    }
  }
  return String(value);
}

export function normalizeSourceKey(source?: string): string {
  return String(source || '')
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
}

export function resolveSourceIconKind(source?: string): SourceIconKind {
  const key = normalizeSourceKey(source);
  if (!key) return 'other';
  for (const [kind, aliases] of SOURCE_MATCHERS) {
    if (aliases.some((alias) => (alias === 'google' ? key === alias : key.includes(alias)))) {
      return kind;
    }
  }
  return 'other';
}

export function appNotifTransactionStatus(item: AppNotificationItem): string {
  return String(
    item.transactionStatus ??
      item.TransactionStatus ??
      item.status ??
      item.Status ??
      '',
  ).trim();
}

export function appNotifGatewayName(item: AppNotificationItem): string {
  return String(
    item.gatewayName ?? item.GatewayName ?? item.gateway ?? item.Gateway ?? '',
  ).trim();
}

export function appNotifMid(item: AppNotificationItem): string {
  return String(item.mid ?? item.MID ?? '').trim();
}

export function appNotifUtr(item: AppNotificationItem): string {
  return String(item.utr || item.UTR || '').trim();
}

/** Classify transaction status for UI chips / row tint. */
export function appNotifStatusKind(status?: unknown): AppNotifStatusKind {
  const key = String(status ?? '')
    .trim()
    .toLowerCase();
  if (!key) return 'other';
  if (
    key === 'success' ||
    key === 'successful' ||
    key === 'approved' ||
    key === 'approved-clr' ||
    key.includes('success') ||
    key.includes('approved')
  ) {
    return 'success';
  }
  if (/pending|process/.test(key)) return 'pending';
  if (/fail|reject|cancel|error/.test(key)) return 'failed';
  return 'other';
}

/** True when notification maps to an approved / success transaction (admin green-row parity). */
export function isAppNotifSuccessStatus(status?: unknown): boolean {
  return appNotifStatusKind(status) === 'success';
}

/** Unwrap secureApi decrypted body into the notifications payload root. */
export function resolveAppNotificationsRoot(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object') return {};
  const root = body as Record<string, unknown>;
  if (root.payload && typeof root.payload === 'object' && !Array.isArray(root.payload)) {
    return root.payload as Record<string, unknown>;
  }
  if (root.data && typeof root.data === 'object' && !Array.isArray(root.data)) {
    const nested = root.data as Record<string, unknown>;
    if (nested.payload && typeof nested.payload === 'object' && !Array.isArray(nested.payload)) {
      return nested.payload as Record<string, unknown>;
    }
    return nested;
  }
  return root;
}

export function parseAppNotificationsResponse(body: unknown): {
  items: AppNotificationItem[];
  gatewayWise: GatewayWiseRow[];
  total: number;
  totalPages: number;
  summaryFields: AppNotificationSummaryField[];
} {
  const dataRoot = resolveAppNotificationsRoot(body);
  const list = Array.isArray(dataRoot.items)
    ? (dataRoot.items as AppNotificationItem[])
    : [];
  const nextGatewayWise = Array.isArray(dataRoot.gatewayWise)
    ? (dataRoot.gatewayWise as GatewayWiseRow[])
    : [];
  const totals =
    dataRoot.totals && typeof dataRoot.totals === 'object'
      ? (dataRoot.totals as Record<string, unknown>)
      : {};
  return {
    items: list,
    gatewayWise: nextGatewayWise,
    totalPages: Math.max(1, Number(dataRoot.totalPages) || 1),
    total: Number(dataRoot.total) || Number(totals.count) || list.length,
    summaryFields: summaryFieldsFromRoot(dataRoot),
  };
}

export function extraItemKeys(rows: AppNotificationItem[]): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row || {})) {
      if (seen.has(key) || SHOWN_ITEM_KEYS.has(key.toLowerCase())) continue;
      seen.add(key);
      keys.push(key);
    }
  }
  return keys;
}

function formatExtraValue(key: string, value: unknown): string {
  const text = displayNotifValue(value);
  if (!text) return '';
  if (
    (/(date|time)$/i.test(key) || /On$/.test(key)) &&
    text.includes('T') &&
    !Number.isNaN(Date.parse(text))
  ) {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }).format(new Date(text));
    } catch {
      return text;
    }
  }
  return text;
}

export { formatExtraValue as formatAppNotifExtraValue };

export function summaryFieldsFromRoot(
  dataRoot: Record<string, unknown>,
): AppNotificationSummaryField[] {
  const fields: AppNotificationSummaryField[] = [];
  const visit = (source: Record<string, unknown>, prefix = '') => {
    for (const [key, value] of Object.entries(source || {})) {
      if (!prefix && HIDDEN_ROOT_KEYS.has(key.toLowerCase())) continue;
      const fullKey = prefix ? `${prefix}.${key}` : key;
      if (Array.isArray(value)) continue;
      if (value && typeof value === 'object') {
        visit(value as Record<string, unknown>, fullKey);
        continue;
      }
      const text = displayNotifValue(value);
      if (!text) continue;
      fields.push({
        key: fullKey,
        label: fieldLabel(fullKey),
        value: formatExtraValue(fullKey, value),
      });
    }
  };
  visit(dataRoot);
  return fields;
}

export function buildGatewayBreakdownRows(
  gatewayWise: GatewayWiseRow[],
): AppNotificationBreakdownRow[] {
  return gatewayWise.map((row, index) => {
    const label = labelOrUnassigned(row.gatewayName);
    return {
      key: `gw-${label}-${index}`,
      label,
      count: Number(row.count) || 0,
      totalAmount: toAmount(row.totalAmount),
      nestedPrefix: 'MID: ',
      nested: (Array.isArray(row.midWise) ? row.midWise : []).map((midRow) => ({
        label: labelOrUnassigned(midRow.mid),
        count: Number(midRow.count) || 0,
        totalAmount: toAmount(midRow.totalAmount),
      })),
    };
  });
}
