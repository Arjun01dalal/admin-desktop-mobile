/**
 * Gateway-eligible users — parsers for POST /User/gateway-eligible-users.
 * Parity with desktop users/gatewayEligible.ts.
 * Payload: { pageNo, itemPerPage, played?: string[], sortBy?, sortOrder?, ... }
 */

export type GatewayEligibleSortBy = 'pnl';

export type GatewayEligibleFilters = {
  empCode?: string;
  state?: string;
  name?: string;
  mobile?: string;
  /** API expects `played` as string[] e.g. ["E","C"]. */
  played?: string[];
  eligibilityReason?: string;
  sortBy?: GatewayEligibleSortBy | '';
  sortOrder?: 'asc' | 'desc' | '';
};

export type GatewayEligibleUser = {
  _id: string;
  name: string;
  mobile: string;
  empCode: string;
  state: string;
  clientName: string;
  createdOn: string;
  activeUser: string;
  played: string[];
  totalDeposit: number | null;
  totalWithdrawal: number | null;
  pnl: number | null;
  eligibilityReason: string;
};

export type GatewayEligibleResult = {
  items: GatewayEligibleUser[];
  total: number;
  pageNo: number;
  itemPerPage: number;
};

export type GatewayEligiblePayload = {
  pageNo: number;
  itemPerPage: number;
  empCode?: string;
  state?: string;
  name?: string;
  mobile?: string;
  played?: string[];
  eligibilityReason?: string;
  sortBy?: string;
  sortOrder?: string;
};

const text = (value: unknown) => String(value ?? '').trim();

const toAmount = (value: unknown): number | null => {
  if (value === '' || value == null) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const toStringList = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.map((item) => text(item)).filter(Boolean);
  }
  const single = text(value);
  return single ? [single] : [];
};

export const emptyGatewayEligibleFilters = (): GatewayEligibleFilters => ({
  empCode: '',
  state: '',
  name: '',
  mobile: '',
  played: [],
  eligibilityReason: '',
  sortBy: '',
  sortOrder: '',
});

export const compactGatewayEligibleFilters = (
  filters: GatewayEligibleFilters,
): Omit<GatewayEligiblePayload, 'pageNo' | 'itemPerPage'> => {
  const next: Omit<GatewayEligiblePayload, 'pageNo' | 'itemPerPage'> = {};
  const empCode = text(filters.empCode);
  const state = text(filters.state);
  const name = text(filters.name);
  const mobile = text(filters.mobile);
  const played = toStringList(filters.played);
  const eligibilityReason = text(filters.eligibilityReason);
  const sortBy = text(filters.sortBy);
  const sortOrder = text(filters.sortOrder);
  if (empCode) next.empCode = empCode;
  if (state) next.state = state;
  if (name) next.name = name;
  if (mobile) next.mobile = mobile;
  if (played.length) next.played = played;
  if (eligibilityReason) next.eligibilityReason = eligibilityReason;
  if (sortBy) next.sortBy = sortBy;
  if (sortOrder) next.sortOrder = sortOrder;
  return next;
};

export const buildGatewayEligiblePayload = (
  pageNo: number,
  itemPerPage: number,
  filters: GatewayEligibleFilters,
): GatewayEligiblePayload => ({
  pageNo: Math.max(1, Number(pageNo) || 1),
  itemPerPage: Math.max(1, Number(itemPerPage) || 20),
  ...compactGatewayEligibleFilters(filters),
});

export const normalizeGatewayEligibleUser = (row: unknown): GatewayEligibleUser => {
  const source = row && typeof row === 'object' ? (row as Record<string, unknown>) : {};
  return {
    _id: text(source._id || source.id || source.userId || source.dp_id),
    name: text(source.name || source.userName || source.fullName || source.customerName),
    mobile: text(source.mobile || source.phone || source.mobileNumber),
    empCode: text(source.empCode || source.employeeCode),
    state: text(source.state),
    clientName: text(source.clientName || source.app || source.appName || source.client),
    createdOn: text(source.createdOn || source.createdAt),
    activeUser: text(source.activeUser || source.lastActive || source.lastActivity),
    played: toStringList(source.played),
    totalDeposit: toAmount(source.totalDeposit),
    totalWithdrawal: toAmount(source.totalWithdrawal),
    pnl: toAmount(source.pnl),
    eligibilityReason: text(source.eligibilityReason || source.reason || source.eligibility),
  };
};

const pickItems = (payload: Record<string, unknown>): unknown[] => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.items)) return payload.items;
  if (Array.isArray(payload.docs)) return payload.docs;
  if (Array.isArray(payload.list)) return payload.list;
  if (Array.isArray(payload.users)) return payload.users;
  return [];
};

const asRecord = (value: unknown): Record<string, unknown> => {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    if (obj.payload && typeof obj.payload === 'object' && !Array.isArray(obj.payload)) {
      return obj.payload as Record<string, unknown>;
    }
    return obj;
  }
  return {};
};

export const parseGatewayEligibleResponse = (
  data: unknown,
  fallback: { pageNo: number; itemPerPage: number },
): GatewayEligibleResult => {
  const payload = asRecord(data);
  const items = pickItems(payload)
    .map(normalizeGatewayEligibleUser)
    .filter((item) => item._id || item.mobile || item.name);

  return {
    items,
    total: Number(payload.total ?? payload.totalCount ?? items.length) || 0,
    pageNo: Number(payload.pageNo ?? payload.page) || fallback.pageNo,
    itemPerPage: Number(payload.itemPerPage ?? payload.limit) || fallback.itemPerPage,
  };
};

export const formatInrAmount = (value: number | null | undefined) => {
  if (value == null || Number.isNaN(Number(value))) return '—';
  return Number(value).toLocaleString('en-IN');
};

export const formatEligibilityLabel = (reason: string) => {
  const raw = reason.trim();
  if (!raw) return '';
  if (raw.toLowerCase() === 'pnl') return 'PnL';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
};
