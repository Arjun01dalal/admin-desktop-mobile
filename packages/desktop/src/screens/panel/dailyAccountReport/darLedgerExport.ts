import {
  buildMidLedgerExportRows,
  midLedgerExportFileName,
  type MidLedger,
} from '@astro/shared/dailyAccountReport';
import { saveWorkbook, type SaveWorkbookResult } from '@/utils/downloadSheet';

/** Day report / ledger → .xlsx via the OS save dialog (totals remark left blank). */
export function downloadLedgerExcel(
  ledger: MidLedger,
  options?: { sheetName?: string; filePrefix?: string },
): Promise<SaveWorkbookResult> {
  return saveWorkbook(buildMidLedgerExportRows(ledger), {
    sheetName: options?.sheetName || 'Day Report',
    filename: midLedgerExportFileName(ledger, 'xlsx', options?.filePrefix),
  });
}
