/**
 * Withdrawal Fund sheet upload — admin FileUploadModal parity
 * (Shyam / Nautics PDF parse + IMPS-RTN drop + enrich + comparison).
 */
import { useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { toast } from 'react-toastify';
import { normalizeWithdrawalSheetRow } from '@astro/shared/withdrawalFund';
import { secureApi } from '@/api/secureClient';
import { orangeBtnSx, unpackPayload } from '@/screens/panel/transactions/shared';
import { readSpreadsheetRows } from '@/utils/spreadsheet';
import {
  buildVerifySheet,
  collectImpsRtnAmounts,
  dropImpsRtnMatchedRows,
  enrichByMatchWithdrawal,
  enrichByUserBankName,
  enrichPayshakSheet,
  extractPdfTextWithPassword,
  isAxisGateway,
  isKotakGateway,
  isPayshakLikeGateway,
  isShyamTradingGateway,
  parseAllBanks,
  parsePayshakPdfText,
  pdfPasswordForMid,
  rowsLookLikePayshak,
  sheetDateRange,
} from './sheetUpload';

type Props = {
  open: boolean;
  startDate: string;
  endDate: string;
  gateway: string;
  mid: string;
  onClose: () => void;
  onDone?: () => void;
};

type SheetRow = Record<string, unknown>;

const isPdfFile = (f: File) => String(f?.name || '').toLowerCase().endsWith('.pdf');
const isExcelOrCsvFile = (f: File) => /\.(xlsx|xls|csv)$/i.test(String(f?.name || ''));

export function SheetUploadDialog({
  open,
  startDate,
  endDate,
  gateway,
  mid,
  onClose,
  onDone,
}: Props) {
  const [rows, setRows] = useState<SheetRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [parseError, setParseError] = useState('');
  const [pdfPassword, setPdfPassword] = useState('');
  const [pendingPdfFiles, setPendingPdfFiles] = useState<File[]>([]);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const parseGenRef = useRef(0);

  const busy = saving || parsing || enriching;

  const summary = useMemo(() => {
    if (!result) return null;
    return (result.summary || result) as Record<string, unknown>;
  }, [result]);

  const matchedCount = useMemo(
    () => rows.filter((r) => Boolean(r.matched)).length,
    [rows],
  );

  const getRange = (list: SheetRow[]) =>
    sheetDateRange(list, { startDate, endDate });

  const withBusy = async <T,>(fn: () => Promise<T>): Promise<T> => {
    setEnriching(true);
    try {
      return await fn();
    } finally {
      setEnriching(false);
    }
  };

  const resolvePdfPasswords = (override?: string) => {
    const pwd = String(override ?? pdfPassword ?? '').trim();
    const midPwd = pdfPasswordForMid(mid);
    return [pwd, midPwd].filter(Boolean);
  };

  const reset = () => {
    setRows([]);
    setResult(null);
    setParseError('');
    setPendingPdfFiles([]);
    setPdfPassword('');
  };

  const handleClose = () => {
    if (busy) return;
    parseGenRef.current += 1;
    reset();
    onClose();
  };

  const enrichBankPdfRows = async (merged: SheetRow[], rtnAmounts: number[]) => {
    const useMatchApi =
      isKotakGateway(gateway) ||
      isAxisGateway(gateway) ||
      isShyamTradingGateway(gateway) ||
      merged.some(
        (r) => r?.enrichMode === 'accountNoLast4' || r?.enrichMode === 'shyamFcm',
      );

    const nameIdx: number[] = [];
    const matchIdx: number[] = [];
    merged.forEach((row, i) => {
      if (row?.enrichMode === 'userBankName') nameIdx.push(i);
      else if (useMatchApi) matchIdx.push(i);
    });

    if (!nameIdx.length && !matchIdx.length) {
      setRows(dropImpsRtnMatchedRows(merged, rtnAmounts));
      return;
    }

    const finalRows = await withBusy(async () => {
      const out = [...merged];
      if (nameIdx.length) {
        const enriched = await enrichByUserBankName(
          nameIdx.map((i) => merged[i]),
          setRows,
        );
        nameIdx.forEach((i, j) => {
          out[i] = enriched[j];
        });
      }
      if (matchIdx.length) {
        const enriched = await enrichByMatchWithdrawal(
          matchIdx.map((i) => merged[i]),
          getRange(merged),
          setRows,
        );
        matchIdx.forEach((i, j) => {
          out[i] = enriched[j];
        });
      }
      return out;
    });
    setRows(dropImpsRtnMatchedRows(finalRows, rtnAmounts));
  };

  const handlePdfFiles = async (files: File[], passwords?: string[]) => {
    const gen = ++parseGenRef.current;
    try {
      setParsing(true);
      setParseError('');
      setRows([]);
      setResult(null);
      const rtnAmountsAll: number[] = [];
      const results = await Promise.all(
        files.map(async (file) => {
          const text = await extractPdfTextWithPassword(file, passwords ?? resolvePdfPasswords());
          if (!text?.trim()) {
            throw new Error(
              `PDF text empty: ${file?.name || 'file'} (password/scanned PDF?)`,
            );
          }
          rtnAmountsAll.push(...collectImpsRtnAmounts(text));
          return parseAllBanks(text, { onBusy: setEnriching });
        }),
      );
      if (gen !== parseGenRef.current) return;
      const merged = dropImpsRtnMatchedRows(results.flat(), rtnAmountsAll);
      if (!merged.length) {
        setRows([]);
        setParseError('PDF padha gaya, lekin koi IMPS/WDRL transaction match nahi hua.');
        return;
      }
      setRows(merged);
      setParsing(false);
      await enrichBankPdfRows(merged, rtnAmountsAll);
    } catch (err) {
      if (gen !== parseGenRef.current) return;
      setParseError(err instanceof Error ? err.message : 'PDF parse fail ho gaya');
      setRows([]);
    } finally {
      if (gen === parseGenRef.current) setParsing(false);
    }
  };

  const handlePayshakPdfFiles = async (files: File[], passwords?: string[]) => {
    const gen = ++parseGenRef.current;
    try {
      setParsing(true);
      setParseError('');
      setRows([]);
      setResult(null);
      const results = await Promise.all(
        files.map(async (file) => {
          const text = await extractPdfTextWithPassword(file, passwords ?? resolvePdfPasswords());
          if (!text?.trim()) {
            throw new Error(
              `PDF text empty: ${file?.name || 'file'} (password/scanned PDF?)`,
            );
          }
          return parsePayshakPdfText(text);
        }),
      );
      if (gen !== parseGenRef.current) return;
      const merged = results.flat();
      if (!merged.length) {
        setRows([]);
        setParseError('PDF padha gaya, lekin amount + transaction id wali rows nahi mili.');
        return;
      }
      setRows(merged);
      setParsing(false);
      const enriched = await withBusy(() => enrichPayshakSheet(merged, setRows));
      if (gen !== parseGenRef.current) return;
      setRows(enriched);
    } catch (err) {
      if (gen !== parseGenRef.current) return;
      setParseError(err instanceof Error ? err.message : 'Payshak PDF parse fail ho gaya');
      setRows([]);
    } finally {
      if (gen === parseGenRef.current) setParsing(false);
    }
  };

  const handleSpreadsheet = async (file: File) => {
    const gen = ++parseGenRef.current;
    try {
      setParsing(true);
      setParseError('');
      setResult(null);
      const parsed = await readSpreadsheetRows(file, { allSheets: true });
      const finalData = parsed.map((row) =>
        normalizeWithdrawalSheetRow(row, gateway),
      ) as SheetRow[];
      if (!finalData.length) {
        setRows([]);
        setParseError('Sheet me koi valid rows nahi mile.');
        return;
      }
      if (gen !== parseGenRef.current) return;

      const hasTxnIds = finalData.some((r) =>
        String(r?.orderId || r?.['Order Id'] || r?.transactionId || r?.TxnID || '').trim(),
      );
      if (hasTxnIds || isPayshakLikeGateway(gateway) || rowsLookLikePayshak(finalData)) {
        setRows(finalData);
        setParsing(false);
        const enriched = await withBusy(() => enrichPayshakSheet(finalData, setRows));
        if (gen !== parseGenRef.current) return;
        setRows(enriched);
      } else {
        setRows(finalData);
        setParseError(
          'Sheet me Order Id / Transaction Id column nahi mila — enrich skip ho gaya.',
        );
      }
    } catch (err) {
      if (gen !== parseGenRef.current) return;
      setParseError(err instanceof Error ? err.message : 'Excel/CSV parse fail');
      setRows([]);
    } finally {
      if (gen === parseGenRef.current) setParsing(false);
    }
  };

  const handleFiles = async (fileList: FileList | null) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const pdfFiles = files.filter(isPdfFile);
    const sheetFiles = files.filter(isExcelOrCsvFile);
    setPendingPdfFiles(pdfFiles);
    setParseError('');

    if (isPayshakLikeGateway(gateway)) {
      if (sheetFiles.length && !pdfFiles.length) {
        await handleSpreadsheet(sheetFiles[0]);
        return;
      }
      if (pdfFiles.length) {
        await handlePayshakPdfFiles(pdfFiles);
        return;
      }
      setParseError('Payshak/Payhunt ke liye .xlsx / .xls / .csv / .pdf upload karo.');
      return;
    }

    if (pdfFiles.length) {
      await handlePdfFiles(pdfFiles);
      return;
    }

    if (sheetFiles.length) {
      await handleSpreadsheet(sheetFiles[0]);
      return;
    }

    setParseError(
      `Is gateway (${gateway || 'empty'}) ke liye Excel/CSV ya PDF upload karo.`,
    );
  };

  const retryWithPassword = async () => {
    if (!pendingPdfFiles.length) return;
    const passwords = resolvePdfPasswords(pdfPassword);
    if (isPayshakLikeGateway(gateway)) {
      await handlePayshakPdfFiles(pendingPdfFiles, passwords);
      return;
    }
    await handlePdfFiles(pendingPdfFiles, passwords);
  };

  const submit = async () => {
    if (!gateway || !mid) {
      toast.warn('Gateway / Mid missing');
      return;
    }
    if (!rows.length) {
      toast.warn('Upload a sheet first');
      return;
    }
    setSaving(true);
    try {
      const range = getRange(rows);
      const withdrawalSheet = buildVerifySheet(rows);
      const res = await secureApi('withdrawalFund.sheetComparison', {
        withdrawalSheet,
        startDate: range.startDate,
        endDate: range.endDate,
        gatewayName: gateway,
        mid,
      });
      if (!res.ok) {
        toast.error(res.message || 'Comparison failed');
        return;
      }
      const body = unpackPayload(res.data);
      setResult(body);
      toast.success(res.message || 'Comparison done');
      onDone?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullWidth
      maxWidth="md"
      PaperProps={{ sx: { bgcolor: 'background.paper', borderRadius: 2 } }}
    >
      <DialogTitle>Upload File</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ mt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Gateway: <b style={{ color: '#ff9f0a' }}>{gateway || '—'}</b>
            {' · '}
            Mid: <b style={{ color: '#ff9f0a' }}>{mid || '—'}</b>
            {' · '}
            Date: <b>{startDate || '—'}</b>
            {endDate && endDate !== startDate ? (
              <>
                {' → '}
                <b>{endDate}</b>
              </>
            ) : null}
          </Typography>

          <Stack direction="row" spacing={1} alignItems="flex-start" flexWrap="wrap" useFlexGap>
            <TextField
              size="small"
              type="password"
              label="PDF Password (if protected)"
              value={pdfPassword}
              onChange={(e) => setPdfPassword(e.target.value)}
              onBlur={() => {
                if (pendingPdfFiles.length && pdfPassword.trim()) {
                  void retryWithPassword();
                }
              }}
              sx={{ minWidth: 220, flex: 1 }}
              disabled={busy}
            />
            <Button
              variant="outlined"
              disabled={busy || !pendingPdfFiles.length}
              onClick={() => void retryWithPassword()}
              sx={{ textTransform: 'none', height: 40 }}
            >
              Retry PDF
            </Button>
            <Button
              variant="outlined"
              component="label"
              disabled={busy}
              sx={{ textTransform: 'none', height: 40 }}
            >
              Choose PDF / XLSX / CSV
              <input
                hidden
                type="file"
                multiple
                accept=".pdf,.xlsx,.xls,.csv"
                onChange={(e) => {
                  void handleFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </Button>
          </Stack>

          <Typography variant="body2" color="text.secondary">
            Rows loaded: {rows.length}
            {matchedCount ? ` · Matched: ${matchedCount}` : ''}
            {busy ? ' · Working…' : ''}
          </Typography>

          {parseError ? (
            <Typography variant="body2" color="error.main">
              {parseError}
            </Typography>
          ) : null}

          {summary ? (
            <Box
              sx={{
                p: 1.5,
                borderRadius: 1,
                bgcolor: 'rgba(148,163,184,0.06)',
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Typography variant="subtitle2" fontWeight={700} mb={1}>
                Comparison result
              </Typography>
              <Typography variant="body2">
                Matched: {String(summary.bothInSheetAndDbCount ?? '—')}
              </Typography>
              <Typography variant="body2">
                In system not in sheet: {String(summary.dbButNotInSheetCount ?? '—')}
              </Typography>
              <Typography variant="body2">
                In sheet not in system: {String(summary.sheetButNotInDbCount ?? '—')}
              </Typography>
            </Box>
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose} disabled={busy} sx={{ textTransform: 'none' }}>
          Close
        </Button>
        <Button
          variant="contained"
          disabled={busy || !rows.length}
          onClick={() => void submit()}
          sx={orangeBtnSx}
        >
          {busy ? <CircularProgress size={18} color="inherit" /> : 'Validate'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
