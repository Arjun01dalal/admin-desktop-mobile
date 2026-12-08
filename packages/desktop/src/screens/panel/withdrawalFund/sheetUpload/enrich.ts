import { compactShyamMatchName, parseSlashBankName, repairIndusBankName } from './nameUtils';
import { buildSheetRow } from './sheetBuilders'
import {
  fetchWithdrawalByOrderId,
  fetchWithdrawalByUserBankName,
  matchWithdrawalTransaction,
} from './api';
import {
  formatAmount,
  isSuccessStatus,
  mapInBatches,
  toYmd,
} from './utils';

const ENRICH_BATCH = 5;

type ProgressCb = (partial: Array<Record<string, unknown>>) => void;
type SheetRow = Record<string, unknown>;

const pickTxnName = (txn: Record<string, unknown>, fallback = '') =>
  String(
    txn?.userBankName ||
      txn?.accountHolderName ||
      txn?.userName ||
      txn?.name ||
      fallback ||
      '',
  );

/** Pick best getAllTransaction item for amount (prefer success/approved). */
const pickTxnFromGetAll = (allItems: SheetRow[], amount: number) => {
  const successItems = allItems.filter((item) => isSuccessStatus(item?.status));
  const approvedItems = allItems.filter((item) =>
    /approved/i.test(String(item?.status || '')),
  );
  const pool = successItems.length
    ? successItems
    : approvedItems.length
      ? approvedItems
      : allItems;
  return (
    (amount ? pool.find((item) => Number(item?.amount) === Number(amount)) : undefined) ||
    pool[0]
  );
};

/** Aura / IndusInd / Nautics IFT: filter by userBankName only */
export const enrichByUserBankName = async (rows: SheetRow[], onProgress?: ProgressCb) =>
  mapInBatches(
    rows,
    ENRICH_BATCH,
    async (row) => {
      const amount = formatAmount(row?.Amount ?? row?.amount);
      const userBankName = String(
        row?.userBankName ||
          repairIndusBankName(String(row?.Name || row?.name || '').trim()) ||
          '',
      ).trim();
      const fail = (matchError: string) =>
        buildSheetRow(row, {
          Name: userBankName || String(row?.Name || ''),
          Amount: amount,
          matchError,
        });

      if (!userBankName) return fail('Sheet me userBankName missing');

      try {
        const { items: allItems, message } = await fetchWithdrawalByUserBankName(userBankName);
        const txn = pickTxnFromGetAll(allItems, amount);
        if (!txn) {
          return fail(message || `No withdrawal found for userBankName: ${userBankName}`);
        }
        return buildSheetRow(row, {
          Name: pickTxnName(txn, userBankName),
          Amount: amount,
          'Ac No': String(txn.accountNo || txn.accountNumber || ''),
          IFSC: String(txn.ifscCode || txn.ifsc || ''),
          Number: String(txn.mobile || txn.userMobile || ''),
          matched: true,
        });
      } catch (err) {
        return fail(err instanceof Error ? err.message : 'getAllTransaction failed');
      }
    },
    (done, remaining) => onProgress?.([...done, ...remaining]),
  );

/** Payshak / Payhunt: sheet Order Id → getAllTransaction(orderId) */
export const enrichPayshakSheet = async (rows: SheetRow[], onProgress?: ProgressCb) =>
  mapInBatches(
    rows,
    ENRICH_BATCH,
    async (row) => {
      const amount = formatAmount(row?.Amount ?? row?.amount);
      const orderId = String(
        row?.orderId ?? row?.['Order Id'] ?? row?.OrderId ?? row?.order_id ?? '',
      )
        .replace(/[\u200B-\u200D\uFEFF]/g, '')
        .trim();
      const transactionId = String(
        row?.transactionId ??
          row?.['Transaction Id'] ??
          row?.TransactionId ??
          row?.txnId ??
          '',
      )
        .replace(/[\u200B-\u200D\uFEFF]/g, '')
        .trim();
      const matchId = orderId || transactionId;

      if (!matchId) {
        return buildSheetRow(row, { Amount: amount, matchError: 'Sheet me Order Id missing' });
      }

      const fail = (matchError: string) =>
        buildSheetRow(
          { ...row, orderId: orderId || matchId, transactionId },
          { Amount: amount, matchError },
        );

      try {
        const { items: allItems, message } = await fetchWithdrawalByOrderId(matchId);
        const idLower = matchId.toLowerCase();
        const matchesOrderId = (item: SheetRow) =>
          [item?.orderId, item?.transactionId, item?.txnId, item?.UTR].some(
            (v) =>
              String(v || '')
                .trim()
                .toLowerCase() === idLower,
          );

        const successItems = allItems.filter((item) => isSuccessStatus(item?.status));
        const pool = successItems.length ? successItems : allItems;
        const txn =
          pool.find(matchesOrderId) ||
          pool.find((item) => amount > 0 && Number(item?.amount) === Number(amount)) ||
          pool[0];

        if (!txn) {
          return fail(
            message ||
              `No withdrawal found for orderId: ${matchId} (items: ${allItems.length})`,
          );
        }

        const name = pickTxnName(txn);
        const acNo = String(txn.accountNo || txn.accountNumber || '');
        const ifsc = String(txn.ifscCode || txn.ifsc || '');
        const mobile = String(txn.mobile || txn.Number || '');

        if (!name && !acNo && !ifsc) {
          return fail(
            `Txn mila (status: ${String(txn.status || '—')}) lekin Name/Ac No/IFSC empty — orderId: ${matchId}`,
          );
        }

        return buildSheetRow(
          {
            ...row,
            orderId: orderId || matchId,
            transactionId: transactionId || matchId,
          },
          {
            Name: name,
            Amount: amount || formatAmount(txn.amount),
            'Ac No': acNo,
            IFSC: ifsc,
            Number: mobile,
            matched: true,
          },
        );
      } catch (err) {
        return fail(err instanceof Error ? err.message : 'getAllTransaction failed');
      }
    },
    (done, remaining) => onProgress?.([...done, ...remaining]),
  );

/**
 * Kotak / Nautics / Ashok / Shyam:
 * 1) match-withdrawal-transaction (last4 preferred; else compact userName)
 * 2) Shyam fallback: getAllTransaction({ userBankName }) with spaced sheet name
 */
export const enrichByMatchWithdrawal = async (
  rows: SheetRow[],
  range: { startDate: string; endDate: string },
  onProgress?: ProgressCb,
) =>
  mapInBatches(
    rows,
    ENRICH_BATCH,
    async (row) => {
      const spacedName = String(row?.userBankName || row?.Name || row?.name || '')
        .replace(/\s+/g, ' ')
        .trim();
      const isShyamFcm = row?.enrichMode === 'shyamFcm';
      const compactName = isShyamFcm
        ? compactShyamMatchName(spacedName) || spacedName.toLowerCase()
        : spacedName.toLowerCase();
      const displayName = spacedName || compactName;
      const amount = formatAmount(row?.Amount ?? row?.amount);
      if (!displayName || !amount) return buildSheetRow(row);

      const fail = (matchError: string) =>
        buildSheetRow(row, { Name: displayName, Amount: amount, matchError });

      const mapMatched = (txn: SheetRow, fallbackName: string) =>
        buildSheetRow(row, {
          Name: pickTxnName(txn, fallbackName),
          Amount: amount,
          'Ac No': String(txn.accountNo || txn.accountNumber || ''),
          IFSC: String(txn.ifscCode || txn.ifsc || ''),
          Number: String(txn.mobile || txn.userMobile || ''),
          matched: true,
        });

      try {
        const nameParts = parseSlashBankName(compactName);
        const accountNoLast4 = String(
          row?.accountNoLast4 || nameParts.accountNoLast4 || '',
        ).trim();
        const userName = String(row?.userName || nameParts.userName || compactName)
          .trim()
          .toLowerCase();
        const slashTail = compactName.includes('/')
          ? compactName.split('/').slice(1).join('/').replace(/\s+/g, '')
          : '';
        const ifscFromName =
          nameParts.ifscFirst4 && /\d/.test(slashTail) ? nameParts.ifscFirst4 : '';
        const ifscFirst4 = String(
          row?.ifscFirst4 || String(row?.IFSC || '').trim().slice(0, 4) || ifscFromName || '',
        )
          .trim()
          .toUpperCase();

        const { items, message, root } = await matchWithdrawalTransaction({
          startDate: toYmd(range.startDate) || range.startDate,
          endDate: toYmd(range.endDate) || range.endDate,
          amount,
          ...(accountNoLast4 ? { accountNoLast4 } : { userName }),
          ...(ifscFirst4 ? { ifscFirst4 } : {}),
        });

        const txn =
          items.find((item) => Number(item?.amount) === Number(amount)) || items[0];

        if (txn) return mapMatched(txn, displayName);

        if (isShyamFcm && spacedName) {
          try {
            const { items: allItems, message: fallbackMsg } =
              await fetchWithdrawalByUserBankName(spacedName);
            const fallbackTxn = pickTxnFromGetAll(allItems, amount);
            if (fallbackTxn) return mapMatched(fallbackTxn, spacedName);
            return fail(
              fallbackMsg ||
                message ||
                `No matching withdrawal found (userBankName: ${spacedName})`,
            );
          } catch (fallbackErr) {
            return fail(
              fallbackErr instanceof Error ? fallbackErr.message : 'getAllTransaction failed',
            );
          }
        }

        const payload =
          root.payload && typeof root.payload === 'object' && !Array.isArray(root.payload)
            ? (root.payload as Record<string, unknown>)
            : null;
        return fail(
          String(root.message || payload?.message || message || 'No matching withdrawal found'),
        );
      } catch (err) {
        if (isShyamFcm && spacedName) {
          try {
            const { items: allItems, message: fallbackMsg } =
              await fetchWithdrawalByUserBankName(spacedName);
            const fallbackTxn = pickTxnFromGetAll(allItems, amount);
            if (fallbackTxn) return mapMatched(fallbackTxn, spacedName);
            return fail(
              fallbackMsg ||
                (err instanceof Error ? err.message : '') ||
                'No matching withdrawal found',
            );
          } catch {
            /* fall through */
          }
        }
        return fail(err instanceof Error ? err.message : 'match API failed');
      }
    },
    (done, remaining) => onProgress?.([...done, ...remaining]),
  );
