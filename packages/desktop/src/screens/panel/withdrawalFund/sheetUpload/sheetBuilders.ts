import { formatAmount } from "./utils";

export type SheetRowOverrides = {
  Name?: string;
  Amount?: number;
  "Ac No"?: string;
  IFSC?: string;
  Number?: string;
  matched?: boolean;
  matchError?: string;
};

export const buildSheetRow = (row: any, overrides: SheetRowOverrides = {}) => ({
  date: row?.date || row?.Date || "",
  orderId: row?.orderId || row?.["Order Id"] || row?.OrderId || "",
  transactionId: row?.transactionId || row?.TransactionId || row?.txnId || "",
  Name: overrides.Name ?? row?.Name ?? row?.name ?? "",
  Amount: overrides.Amount ?? formatAmount(row?.Amount ?? row?.amount),
  "Ac No": overrides["Ac No"] ?? row?.["Ac No"] ?? "",
  IFSC: overrides.IFSC ?? row?.IFSC ?? "",
  Number: overrides.Number ?? row?.Number ?? row?.mobile ?? "",
  matched: overrides.matched ?? false,
  ...(overrides.matchError ? { matchError: overrides.matchError } : {}),
  ...(row?.accountNoLast4 ? { accountNoLast4: row.accountNoLast4 } : {}),
  ...(row?.userBankName ? { userBankName: row.userBankName } : {}),
  ...(row?.enrichMode ? { enrichMode: row.enrichMode } : {}),
});

export const buildVerifySheet = (rows: any[] = []) =>
  (rows || []).map((row) => ({
    Name: row?.Name ?? row?.name ?? "",
    Amount: formatAmount(row?.Amount ?? row?.amount),
    "Ac No": row?.["Ac No"] ?? row?.accountNo ?? "",
    IFSC: row?.IFSC ?? row?.ifsc ?? row?.ifscCode ?? "",
    Number: row?.Number ?? row?.mobile ?? "",
  }));

export const buildVerifySheetPreview = (rows: any[] = []) =>
  (rows || []).map((row) => ({
    ...buildVerifySheet([row])[0],
    orderId:
      row?.orderId ||
      row?.["Order Id"] ||
      row?.transactionId ||
      "",
    matched: !!row?.matched,
    matchError: row?.matchError || "",
  }));
