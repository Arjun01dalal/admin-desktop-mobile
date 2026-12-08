import {
  parseAgentSummaries as parseAgentSummariesShared,
  pickDocList as pickDocListShared,
  sumGroupedTotal,
  transformWithdrawData as transformWithdrawDataShared,
  type WithdrawalFundBankSheet,
  type WithdrawalFundDoc,
  type WithdrawalFundGatewayGroup,
  type WithdrawalFundHandledBy,
  type WithdrawalFundMidRow,
  type WithdrawalFundProviderRow,
  type WithdrawalFundTypeGroup,
} from '@astro/shared/withdrawalFund';

export type WithdrawalDoc = WithdrawalFundDoc & {
  city?: string;
  state?: string;
  clientName?: string;
  status?: string;
  createdOn?: string;
  updatedOn?: string;
  transactionId?: string;
  orderId?: string;
  accountNo?: string;
  accountNumber?: string;
  bankName?: string;
  userBankName?: string;
  ifscCode?: string;
  ifsc?: string;
  commissionAmount?: string | number;
  dp_id?: string;
  gatewayName?: string;
  mid?: string | number;
  comment?: string;
};

export type MidRow = WithdrawalFundMidRow;
export type GatewayGroup = WithdrawalFundGatewayGroup;
export type ProviderRow = WithdrawalFundProviderRow;
export type TypeGroup = WithdrawalFundTypeGroup;
export type BankSheet = WithdrawalFundBankSheet;
export type HandledByPerson = WithdrawalFundHandledBy;

export type AgentSummary = {
  name: string;
  approvedCount: number;
  lockCount: number;
  totalApprovedAmount: number;
  withdrawals: WithdrawalDoc[];
};

export type MidReportSummary = {
  bothInSheetAndDbCount?: number;
  dbButNotInSheetCount?: number;
  sheetButNotInDbCount?: number;
};

export type MidReportPayload = {
  summary?: MidReportSummary;
  bothInSheetAndDb?: WithdrawalDoc[];
  dbButNotInSheet?: WithdrawalDoc[];
  sheetButNotInDb?: WithdrawalDoc[];
  [key: string]: unknown;
};

/** Transform API `grouped` tree → NestedTable rows (admin WithdrawalFund parity). */
export function transformWithdrawData(grouped: unknown): TypeGroup[] {
  return transformWithdrawDataShared(grouped);
}

export { sumGroupedTotal };

/** Prefer docs / approvedItems / items / withdrawals from API mid/agent blobs. */
export function pickDocList(source: unknown): WithdrawalDoc[] {
  return pickDocListShared<WithdrawalDoc>(source);
}

export function parseAgentSummaries(agentWiseSummary: unknown): AgentSummary[] {
  return parseAgentSummariesShared<WithdrawalDoc>(agentWiseSummary);
}
