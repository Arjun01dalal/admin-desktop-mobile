import { cn } from '@/lib/utils';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { toast } from 'react-toastify';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  TextField,
  Tooltip,
} from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import PieChartOutlineIcon from '@mui/icons-material/PieChartOutline';
import PostAddOutlinedIcon from '@mui/icons-material/PostAddOutlined';
import {
  categoryLabel,
  darTodayIstDate,
  dayBalanceStatus,
  formatBalanceAmount,
  isAbortError,
  mergeDaySheetWithAllotments,
  PAYMENT_ENTRY_CATEGORY_OPTIONS,
  PAYMENT_ENTRY_TYPE_OPTIONS,
  validateBalanceImageFile,
  validatePaymentImageFile,
  type BalanceType,
  type MidChargeInfo,
  type PaymentEntryCategory,
  type PaymentEntryType,
} from '@astro/shared/dailyAccountReport';
import {
  correctDailyBalance,
  createPaymentEntry,
  darApiErrorMessage,
  fetchActiveAllotments,
  fetchDaySheet,
  fetchMids,
  getDailyBalanceById,
  loadSubAdminOptions,
  upsertDailyBalance,
} from './api';
import type { DailyBalanceRow, DaySheetItem, SubAdminOption, UpdatedBy } from './api';
import { DarVirtualTable } from './DarVirtualTable';
import MidDayReportPanel from './MidDayReportPanel';
import MidLedgerPanel from './MidLedgerPanel';
import { EmptyState, PanelShell, SoftPill, TableLoader } from './darUi';
import { dar } from './darStyles';
import {
  MidChargeChips,
  MidChargeEditorDialog,
  type MidChargeEditState,
  type MidChargeTarget,
} from './MidChargeControls';

type Props = {
  updatedBy: UpdatedBy;
  step?: number | string;
  allotmentVersion?: number;
  /** Full-access roles see every allotted phone; others only their own. */
  viewAllAllotments?: boolean;
};

type EntryMode = 'open' | 'close' | 'correct';

type EntryForm = {
  mode: EntryMode;
  midId: string;
  midLabel: string;
  date: string;
  amount: string;
  remark: string;
  rowId: string;
  existingImageUrl: string;
};

const emptyEntry = (date: string): EntryForm => ({
  mode: 'open',
  midId: '',
  midLabel: '',
  date,
  amount: '',
  remark: '',
  rowId: '',
  existingImageUrl: '',
});

type RequestForm = {
  midId: string;
  midLabel: string;
  type: PaymentEntryType;
  category: PaymentEntryCategory | '';
  instrument: string;
  payeeName: string;
  accountNumber: string;
  ifscCode: string;
  upiId: string;
  amount: string;
  utr: string;
  txnDate: string;
  text: string;
  withdrawalId: string;
  remark: string;
};

type MidChargeMap = Map<string, { gst: MidChargeInfo | null; commission: MidChargeInfo | null }>;

const emptyRequest = (): RequestForm => ({
  midId: '',
  midLabel: '',
  type: 'debit',
  category: '',
  instrument: '',
  payeeName: '',
  accountNumber: '',
  ifscCode: '',
  upiId: '',
  amount: '',
  utr: '',
  txnDate: '',
  text: '',
  withdrawalId: '',
  remark: '',
});

export default function MidDailyBalancePanel({
  updatedBy,
  step = 4,
  allotmentVersion = 0,
  viewAllAllotments = false,
}: Props) {
  const meId = updatedBy.userId;
  const [date, setDate] = useState(darTodayIstDate());
  const [midFilter, setMidFilter] = useState('');
  const [subAdminFilter, setSubAdminFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<DaySheetItem[]>([]);
  const [phoneCount, setPhoneCount] = useState(0);
  const [holders, setHolders] = useState<SubAdminOption[]>([]);
  const chargeCacheRef = useRef<{ key: string; map: MidChargeMap } | null>(null);

  const [entryOpen, setEntryOpen] = useState(false);
  const [entry, setEntry] = useState<EntryForm>(() => emptyEntry(darTodayIstDate()));
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailRow, setDetailRow] = useState<DailyBalanceRow | null>(null);

  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [ledgerMidId, setLedgerMidId] = useState('');
  const [ledgerMidLabel, setLedgerMidLabel] = useState('');

  const [reportOpen, setReportOpen] = useState(false);
  const [reportMidId, setReportMidId] = useState('');
  const [reportMidLabel, setReportMidLabel] = useState('');

  const [requestOpen, setRequestOpen] = useState(false);
  const [requestForm, setRequestForm] = useState<RequestForm>(emptyRequest);
  const [requestImage, setRequestImage] = useState<File | null>(null);
  const [requestSaving, setRequestSaving] = useState(false);
  const [chargeEdit, setChargeEdit] = useState<MidChargeEditState | null>(null);

  const loadGenRef = useRef(0);
  const detailGenRef = useRef(0);
  const userNameRef = useRef(updatedBy.userName);
  userNameRef.current = updatedBy.userName;

  // Holder dropdown for managers — once per mount / when allot roster changes.
  useEffect(() => {
    if (!viewAllAllotments) {
      setHolders([]);
      return;
    }
    let cancelled = false;
    loadSubAdminOptions()
      .then((options) => {
        if (!cancelled) setHolders(options);
      })
      .catch(() => {
        if (!cancelled) setHolders([]);
      });
    return () => {
      cancelled = true;
    };
  }, [viewAllAllotments, allotmentVersion]);

  const openDetail = async (rowId?: string) => {
    const id = String(rowId || '').trim();
    if (!id) {
      toast.error('Balance id missing');
      return;
    }
    const gen = ++detailGenRef.current;
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailRow(null);
    try {
      const row = await getDailyBalanceById(id);
      if (gen !== detailGenRef.current) return;
      setDetailRow(row);
    } catch (error) {
      if (gen !== detailGenRef.current) return;
      toast.error(darApiErrorMessage(error, 'Failed to load balance detail'));
      setDetailOpen(false);
    } finally {
      if (gen === detailGenRef.current) setDetailLoading(false);
    }
  };

  /**
   * Charge fallback map for allotted MIDs.
   * Reuses cache when it already covers the needed midIds; surfaces fetch errors instead of silent empty.
   */
  const loadMidChargeMap = useCallback(async (midIds: string[]): Promise<MidChargeMap> => {
    const needed = [...new Set(midIds.filter(Boolean))].sort();
    const cacheKey = needed.join(',');
    const cached = chargeCacheRef.current;

    if (cached?.key === cacheKey) return cached.map;
    if (cached && needed.every((id) => cached.map.has(id))) {
      const subset: MidChargeMap = new Map(
        needed.map((id) => [id, cached.map.get(id) || { gst: null, commission: null }]),
      );
      chargeCacheRef.current = { key: cacheKey, map: subset };
      return subset;
    }

    if (!needed.length) {
      const empty: MidChargeMap = new Map();
      chargeCacheRef.current = { key: cacheKey, map: empty };
      return empty;
    }

    try {
      const midsResult = await fetchMids({ page: 1, limit: Math.max(500, needed.length) });
      const map: MidChargeMap = new Map(
        midsResult.items.map((mid) => [mid._id, { gst: mid.gst, commission: mid.commission }]),
      );
      // Keep prior entries that this page might not have returned.
      if (cached) {
        for (const [id, value] of cached.map) {
          if (!map.has(id)) map.set(id, value);
        }
      }
      chargeCacheRef.current = { key: cacheKey, map };
      return map;
    } catch (error) {
      toast.warn(darApiErrorMessage(error, 'Failed to load MID charges — using day-sheet values'));
      return cached?.map ?? new Map();
    }
  }, []);

  const loadSheet = useCallback(async () => {
    if (!viewAllAllotments && !meId) return;

    const gen = ++loadGenRef.current;
    setLoading(true);

    // Holders: only my phones. Managers: optional server-side sub-admin scope.
    const scopeSubAdminId = viewAllAllotments
      ? subAdminFilter.trim() || undefined
      : meId || undefined;

    try {
      const [active, sheet] = await Promise.all([
        fetchActiveAllotments({ ...(scopeSubAdminId ? { subAdminId: scopeSubAdminId } : {}) }),
        fetchDaySheet({ date, ...(scopeSubAdminId ? { subAdminId: scopeSubAdminId } : {}) }),
      ]);
      if (gen !== loadGenRef.current) return;

      const merged = mergeDaySheetWithAllotments({
        allotments: active.items,
        sheetItems: sheet.items,
        date,
        fallbackSubAdminId: meId,
        fallbackSubAdminName: userNameRef.current,
      });

      const midIds = [
        ...active.items.map((row) => row.midId),
        ...merged.map((row) => row.midId),
      ];
      const chargeByMidId = await loadMidChargeMap(midIds);
      if (gen !== loadGenRef.current) return;

      // Day-sheet rows may not carry a charge yet (e.g. phone just allotted) — fall back to the MID's rate.
      const withCharges = merged.map((item) => {
        const fromMid = chargeByMidId.get(item.midId);
        return {
          ...item,
          gst: item.gst ?? fromMid?.gst ?? null,
          commission: item.commission ?? fromMid?.commission ?? null,
        };
      });

      setItems(withCharges);
      setPhoneCount(active.total || active.items.length);
    } catch (error) {
      if (gen !== loadGenRef.current) return;
      if (!isAbortError(error)) {
        toast.error(darApiErrorMessage(error, 'Failed to load day sheet'));
      }
      setItems([]);
      setPhoneCount(0);
    } finally {
      if (gen === loadGenRef.current) setLoading(false);
    }
  }, [date, meId, subAdminFilter, viewAllAllotments, loadMidChargeMap]);

  useEffect(() => {
    // Allotment roster change can introduce new MIDs — drop charge cache.
    chargeCacheRef.current = null;
    void loadSheet();
    return () => {
      loadGenRef.current += 1;
    };
  }, [loadSheet, allotmentVersion]);

  const openEntry = (item: DaySheetItem, mode: EntryMode, row?: DailyBalanceRow | null) => {
    setEntry({
      mode,
      midId: item.midId,
      midLabel: item.mid || item.midId,
      date: item.date || date,
      amount: row ? String(row.amount) : '',
      remark: mode === 'correct' ? '' : row?.remark || '',
      rowId: row?._id || '',
      existingImageUrl: row?.image?.url || '',
    });
    setImageFile(null);
    setEntryOpen(true);
  };

  const onPickImage = (file: File | null) => {
    if (!file) {
      setImageFile(null);
      return;
    }
    const error = validateBalanceImageFile(file);
    if (error) {
      toast.error(error);
      return;
    }
    setImageFile(file);
  };

  const openLedger = (item: DaySheetItem) => {
    const midId = String(item.midId || '').trim();
    if (!midId) {
      toast.error('MID missing');
      return;
    }
    setLedgerMidId(midId);
    setLedgerMidLabel(item.mid || midId);
    setLedgerOpen(true);
  };

  const openDayReport = (item: DaySheetItem) => {
    const midId = String(item.midId || '').trim();
    if (!midId) {
      toast.error('MID missing');
      return;
    }
    setReportMidId(midId);
    setReportMidLabel(item.mid || midId);
    setReportOpen(true);
  };

  const openCreateRequest = (item: DaySheetItem) => {
    const midId = String(item.midId || '').trim();
    setRequestForm({
      ...emptyRequest(),
      midId,
      midLabel: item.mid || midId,
    });
    setRequestImage(null);
    setRequestOpen(true);
  };

  const onPickRequestImage = (file: File | null) => {
    if (!file) {
      setRequestImage(null);
      return;
    }
    const error = validatePaymentImageFile(file);
    if (error) {
      toast.error(error);
      return;
    }
    setRequestImage(file);
  };

  const submitCreateRequest = async (event: FormEvent) => {
    event.preventDefault();
    if (!requestForm.midId) {
      toast.error('Select a MID / phone');
      return;
    }
    if (!meId) {
      toast.error('User session missing');
      return;
    }

    setRequestSaving(true);
    try {
      await createPaymentEntry({
        midId: requestForm.midId,
        image: requestImage,
        withdrawalId: requestForm.withdrawalId.trim() || undefined,
        remark: requestForm.remark.trim() || undefined,
        type: requestForm.type || 'debit',
        category: requestForm.category || undefined,
        instrument: requestForm.instrument.trim() || undefined,
        payment: {
          payeeName: requestForm.payeeName,
          accountNumber: requestForm.accountNumber,
          ifscCode: requestForm.ifscCode,
          upiId: requestForm.upiId,
          amount: requestForm.amount,
          utr: requestForm.utr,
          txnDate: requestForm.txnDate,
          text: requestForm.text,
        },
        updatedBy,
      });
      toast.success('Payment request created');
      setRequestOpen(false);
      setRequestForm(emptyRequest());
      setRequestImage(null);
    } catch (error) {
      toast.error(darApiErrorMessage(error, 'Failed to create payment request'));
    } finally {
      setRequestSaving(false);
    }
  };

  const submitEntry = async (event: FormEvent) => {
    event.preventDefault();
    if (!entry.midId) {
      toast.error('MID is required');
      return;
    }
    const amountNum = Number(String(entry.amount).replace(/,/g, ''));
    if (!Number.isFinite(amountNum) || amountNum < 0) {
      toast.error('Enter a valid amount');
      return;
    }
    if (entry.mode === 'correct' && !entry.remark.trim()) {
      toast.error('Remark is required for correction');
      return;
    }

    setSaving(true);
    try {
      if (entry.mode === 'correct') {
        await correctDailyBalance({
          _id: entry.rowId,
          amount: amountNum,
          remark: entry.remark.trim(),
          image: imageFile,
          updatedBy,
        });
        toast.success('Balance corrected');
      } else {
        try {
          await upsertDailyBalance({
            midId: entry.midId,
            type: entry.mode as BalanceType,
            amount: amountNum,
            date: entry.date || date,
            remark: entry.remark.trim() || undefined,
            image: imageFile,
            updatedBy,
          });
          toast.success(entry.mode === 'open' ? 'Opening balance saved' : 'Closing balance saved');
        } catch (error) {
          const status = (error as { status?: number })?.status;
          if (status === 409) {
            const message = darApiErrorMessage(error, 'Already recorded for this day');
            toast.info(`${message}. Update with a remark.`);
            const sheet = await fetchDaySheet({
              date: entry.date || date,
              midId: entry.midId,
              ...(meId ? { subAdminId: meId } : {}),
            });
            const sheetRow = sheet.items.find((row) => row.midId === entry.midId) || sheet.items[0];
            const existing = entry.mode === 'open' ? sheetRow?.open : sheetRow?.close;
            if (existing?._id) {
              setEntry((current) => ({
                ...current,
                mode: 'correct',
                rowId: existing._id,
                amount: String(amountNum),
                existingImageUrl: existing.image?.url || '',
                remark: '',
              }));
              return;
            }
          }
          throw error;
        }
      }
      setEntryOpen(false);
      await loadSheet();
    } catch (error) {
      toast.error(darApiErrorMessage(error, 'Failed to save balance'));
    } finally {
      setSaving(false);
    }
  };

  const midOptions = useMemo(
    () =>
      Array.from(
        new Map(
          items.filter((item) => item.midId).map((item) => [item.midId, item.mid || item.midId]),
        ).entries(),
      ),
    [items],
  );

  const visibleItems = useMemo(
    () => (midFilter ? items.filter((item) => item.midId === midFilter) : items),
    [items, midFilter],
  );

  const holderOptions = useMemo(() => {
    if (holders.length) {
      return holders.map((holder) => [holder.id, holder.label || holder.name || holder.id] as const);
    }
    // Fallback from sheet rows if sub-admin list hasn't loaded yet.
    return Array.from(
      new Map(
        items
          .filter((item) => item.subAdminId)
          .map((item) => [item.subAdminId, item.subAdminName || item.subAdminId]),
      ).entries(),
    );
  }, [holders, items]);

  return (
    <>
    <PanelShell
      step={step}
      title="Daily Balances"
      subtitle={
        viewAllAllotments
          ? 'Open / close for allotted phones (IST). Full-access roles see the full roster.'
          : 'Open / close for your allotted phones (IST).'
      }
      actionLabel="Refresh"
      onAction={() => void loadSheet()}
    >
      <div className={dar.balanceToolbar}>
        <TextField
          className={dar.date}
          type="date"
          size="small"
          fullWidth={false}
          label="Date (IST)"
          InputLabelProps={{ shrink: true }}
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            setMidFilter('');
          }}
        />
        {viewAllAllotments ? (
          <TextField
            className={dar.midFilter}
            select
            size="small"
            fullWidth={false}
            label="Sub-admin"
            value={subAdminFilter}
            InputLabelProps={{ shrink: true }}
            SelectProps={{ displayEmpty: true }}
            onChange={(event) => {
              setSubAdminFilter(event.target.value);
              setMidFilter('');
            }}
          >
            <MenuItem value="">All</MenuItem>
            {holderOptions.map(([id, label]) => (
              <MenuItem key={id} value={id}>
                {label}
              </MenuItem>
            ))}
          </TextField>
        ) : null}
        <TextField
          className={dar.midFilter}
          select
          size="small"
          fullWidth={false}
          label="MID"
          value={midFilter}
          InputLabelProps={{ shrink: true }}
          SelectProps={{ displayEmpty: true }}
          onChange={(event) => setMidFilter(event.target.value)}
        >
          <MenuItem value="">All</MenuItem>
          {midOptions.map(([midId, midLabel]) => (
            <MenuItem key={midId} value={midId}>
              {midLabel}
            </MenuItem>
          ))}
        </TextField>
        <span className={dar.balanceMeta}>
          {phoneCount
            ? `${phoneCount} phone${phoneCount === 1 ? '' : 's'} allotted`
            : 'No phones allotted'}
        </span>
      </div>

      {loading ? (
        <TableLoader />
      ) : visibleItems.length ? (
        <DarVirtualTable
          rows={visibleItems}
          colSpan={8}
          estimateSize={72}
          threshold={20}
          wrapClassName={dar.balanceWrap}
          tableClassName={dar.balanceTable}
          getRowKey={(item, index) => item.midId || `${item.mid}-${index}`}
          head={
            <>
              <colgroup>
                <col className={dar.colSr} />
                <col className={dar.colMid} />
                <col className={dar.colSub} />
                <col className={dar.colDate} />
                <col className={dar.colOpen} />
                <col className={dar.colClose} />
                <col className={dar.colStatus} />
                <col className={dar.colAction} />
              </colgroup>
              <thead>
                <tr>
                  <th className={dar.balanceTh}>Sr. No</th>
                  <th className={dar.balanceTh}>MID</th>
                  <th className={dar.balanceTh}>SubAdmin Details</th>
                  <th className={dar.balanceTh}>Date</th>
                  <th className={dar.balanceTh}>Open</th>
                  <th className={dar.balanceTh}>Close</th>
                  <th className={dar.balanceTh}>Status</th>
                  <th className={dar.balanceTh}>Action</th>
                </tr>
              </thead>
            </>
          }
          renderRow={(item, index) => {
            const status = dayBalanceStatus(item);
            return (
              <>
                <td className={dar.srNo}>{index + 1}</td>
                <td className={dar.balanceTdMid}>
                  <MidChargeChips
                    row={{
                      _id: item.midId,
                      mid: item.mid || item.midId,
                      displayName: item.mid || item.midId,
                      gst: item.gst,
                      commission: item.commission,
                    }}
                    onEdit={(kind) =>
                      setChargeEdit({
                        row: {
                          _id: item.midId,
                          mid: item.mid || item.midId,
                          displayName: item.mid || item.midId,
                          gst: item.gst,
                          commission: item.commission,
                        },
                        kind,
                      })
                    }
                    trailing={
                      <>
                        <Tooltip title="Payment entries / Ledger">
                          <IconButton
                            className={dar.infoBtn}
                            size="small"
                            aria-label="Payment entries"
                            onClick={() => openLedger(item)}
                          >
                            <InfoOutlinedIcon fontSize="inherit" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Day report (pie + Excel)">
                          <IconButton
                            className={dar.infoBtn}
                            size="small"
                            aria-label="Day report"
                            onClick={() => openDayReport(item)}
                          >
                            <PieChartOutlineIcon fontSize="inherit" />
                          </IconButton>
                        </Tooltip>
                      </>
                    }
                  />
                </td>
                <td className={dar.balanceTd}>
                  <div className={dar.subadmin}>
                    <span className={dar.subadminName}>{item.subAdminName || '-'}</span>
                    <Tooltip title={item.subAdminId || ''}>
                      <span className={dar.subadminId}>{item.subAdminId || '-'}</span>
                    </Tooltip>
                  </div>
                </td>
                <td className={dar.balanceTd}>
                  <span className="dar-date-cell">{item.date || date || '-'}</span>
                </td>
                <td className={dar.balanceTd}>
                  {item.open ? (
                    <div className={dar.balanceCell}>
                      <span className={dar.balanceAmount}>{formatBalanceAmount(item.open.amount)}</span>
                      <Tooltip title="Open detail">
                        <IconButton
                          className={dar.infoBtn}
                          size="small"
                          onClick={() => void openDetail(item.open?._id)}
                        >
                          <InfoOutlinedIcon fontSize="inherit" />
                        </IconButton>
                      </Tooltip>
                    </div>
                  ) : (
                    <span className={dar.muted}>—</span>
                  )}
                </td>
                <td className={dar.balanceTd}>
                  {item.close ? (
                    <div className={dar.balanceCell}>
                      <span className={dar.balanceAmount}>{formatBalanceAmount(item.close.amount)}</span>
                      <Tooltip title="Close detail">
                        <IconButton
                          className={dar.infoBtn}
                          size="small"
                          onClick={() => void openDetail(item.close?._id)}
                        >
                          <InfoOutlinedIcon fontSize="inherit" />
                        </IconButton>
                      </Tooltip>
                    </div>
                  ) : item.open ? (
                    <span className="dar-pending">Pending</span>
                  ) : (
                    <span className={dar.muted}>—</span>
                  )}
                </td>
                <td className={dar.balanceTd}>
                  {status === 'done' ? (
                    <SoftPill tone="on">Done</SoftPill>
                  ) : status === 'open' ? (
                    <SoftPill tone="warn">Open only</SoftPill>
                  ) : (
                    <SoftPill tone="off">Not started</SoftPill>
                  )}
                </td>
                <td className={dar.actionCell}>
                  <div className={dar.actionsBalance}>
                    {!item.open ? (
                      <Button className={dar.link} size="small" onClick={() => openEntry(item, 'open')}>
                        Open
                      </Button>
                    ) : null}
                    {item.open && !item.close ? (
                      <Button className={dar.link} size="small" onClick={() => openEntry(item, 'close')}>
                        Close
                      </Button>
                    ) : null}
                    {item.open && item.close ? <span className={dar.completeLabel}>Complete</span> : null}
                    <Tooltip title="Create payment request">
                      <span className={dar.requestWrap}>
                        <Button
                          className={dar.requestLink}
                          size="small"
                          aria-label="Create Request"
                          onClick={() => openCreateRequest(item)}
                        >
                          <PostAddOutlinedIcon className={dar.requestIcon} />
                          <span className="dar-request-label">Request</span>
                        </Button>
                      </span>
                    </Tooltip>
                  </div>
                </td>
              </>
            );
          }}
        />
      ) : (
        <EmptyState
          title={(midFilter || subAdminFilter) && items.length ? 'No MID match' : 'No phones for today'}
          subtitle={
            (midFilter || subAdminFilter) && items.length
              ? 'Try another filter.'
              : viewAllAllotments
                ? 'Allot a MID to a sub-admin first, then refresh.'
                : 'Ask supervisor to allot a MID to you, then open the day balance.'
          }
        />
      )}

      <Dialog
        open={entryOpen}
        onClose={() => !saving && setEntryOpen(false)}
        fullWidth
        maxWidth="sm"
        PaperProps={{ className: dar.dialog }} slotProps={{ backdrop: { className: dar.dialogBackdrop } }}
      >
        <form onSubmit={submitEntry}>
          <DialogTitle className={dar.dialogTitle}>
            <strong className={dar.dialogTitleStrong}>
              {entry.mode === 'correct'
                ? 'Correct balance'
                : entry.mode === 'open'
                  ? 'Open balance'
                  : 'Close balance'}
            </strong>
            <span className={dar.dialogTitleSpan}>
              {entry.midLabel}
              {entry.date ? ` · ${entry.date}` : ''}
              {entry.mode === 'correct'
                ? ' · Remark is required'
                : ' · Image optional (jpeg/png/webp ≤10MB)'}
            </span>
          </DialogTitle>
          <DialogContent className={dar.form}>
            <TextField
              className={dar.span2}
              size="small"
              label="Amount"
              type="number"
              required
              value={entry.amount}
              onChange={(event) => setEntry((current) => ({ ...current, amount: event.target.value }))}
              inputProps={{ min: 0, step: '0.01' }}
            />
            <TextField
              className={dar.span2}
              size="small"
              label="Remark"
              required={entry.mode === 'correct'}
              value={entry.remark}
              onChange={(event) => setEntry((current) => ({ ...current, remark: event.target.value }))}
              placeholder={entry.mode === 'correct' ? 'Why are you correcting?' : 'Optional'}
            />
            <div className={cn(dar.span2, dar.fileField)}>
              <label>Screenshot (optional)</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => onPickImage(event.target.files?.[0] || null)}
              />
              {imageFile ? (
                <span className={dar.fileName}>{imageFile.name}</span>
              ) : entry.existingImageUrl ? (
                <a href={entry.existingImageUrl} target="_blank" rel="noreferrer" className={dar.imgLink}>
                  View current image
                </a>
              ) : null}
            </div>
          </DialogContent>
          <DialogActions className={dar.dialogActions}>
            <Button className={dar.btnGhost} onClick={() => setEntryOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button className={dar.btn} type="submit" variant="contained" disabled={saving}>
              {saving ? 'Saving...' : entry.mode === 'correct' ? 'Update' : 'Save'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog
        open={requestOpen}
        onClose={() => !requestSaving && setRequestOpen(false)}
        fullWidth
        maxWidth="md"
        PaperProps={{ className: dar.dialogWide }}
        slotProps={{ backdrop: { className: dar.dialogBackdrop } }}
      >
        <form onSubmit={submitCreateRequest} className="dar-request-form">
          <DialogTitle className={cn(dar.dialogTitle, 'dar-request-form__title')}>
            <strong className={dar.dialogTitleStrong}>Create payment request</strong>
            <span className={dar.dialogTitleSpan}>
              {requestForm.midLabel
                ? `${requestForm.midLabel} · optional screenshot`
                : 'Allotted phone · payment details · optional screenshot'}
            </span>
          </DialogTitle>
          <DialogContent className={dar.formRequest}>
            <TextField
              select
              size="small"
              label="MID / Phone"
              required
              value={requestForm.midId}
              InputLabelProps={{ shrink: true }}
              onChange={(event) => {
                const midId = event.target.value;
                const match = items.find((row) => row.midId === midId);
                setRequestForm((current) => ({
                  ...current,
                  midId,
                  midLabel: match?.mid || midId,
                }));
              }}
            >
              {items
                .filter((item) => item.midId)
                .map((item) => (
                  <MenuItem key={item.midId} value={item.midId}>
                    {item.mid || item.midId}
                  </MenuItem>
                ))}
            </TextField>
            <TextField
              size="small"
              select
              label="Type"
              required
              value={requestForm.type}
              InputLabelProps={{ shrink: true }}
              onChange={(event) =>
                setRequestForm((current) => ({
                  ...current,
                  type: event.target.value as PaymentEntryType,
                }))
              }
            >
              {PAYMENT_ENTRY_TYPE_OPTIONS.map((option) => (
                <MenuItem key={option} value={option}>
                  {option}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              select
              label="Category"
              value={requestForm.category}
              InputLabelProps={{ shrink: true }}
              onChange={(event) =>
                setRequestForm((current) => ({
                  ...current,
                  category: event.target.value as PaymentEntryCategory | '',
                }))
              }
            >
              <MenuItem value="">Select category</MenuItem>
              {PAYMENT_ENTRY_CATEGORY_OPTIONS.map((option) => (
                <MenuItem key={option} value={option}>
                  {categoryLabel(option)}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              size="small"
              label="Instrument"
              value={requestForm.instrument}
              InputLabelProps={{ shrink: true }}
              onChange={(event) =>
                setRequestForm((current) => ({ ...current, instrument: event.target.value }))
              }
              placeholder='e.g. "HDFC 4321"'
            />
            <TextField
              size="small"
              label="Payee name"
              value={requestForm.payeeName}
              InputLabelProps={{ shrink: true }}
              onChange={(event) =>
                setRequestForm((current) => ({ ...current, payeeName: event.target.value }))
              }
            />
            <TextField
              size="small"
              label="Amount"
              type="text"
              value={requestForm.amount}
              InputLabelProps={{ shrink: true }}
              onChange={(event) =>
                setRequestForm((current) => ({
                  ...current,
                  amount: event.target.value.replace(/[^\d.,]/g, ''),
                }))
              }
              inputProps={{ inputMode: 'decimal', autoComplete: 'off' }}
              placeholder="e.g. 1,500.00"
            />

            <TextField
              size="small"
              label="Account number"
              value={requestForm.accountNumber}
              InputLabelProps={{ shrink: true }}
              onChange={(event) =>
                setRequestForm((current) => ({ ...current, accountNumber: event.target.value }))
              }
            />
            <TextField
              size="small"
              label="IFSC"
              value={requestForm.ifscCode}
              InputLabelProps={{ shrink: true }}
              onChange={(event) =>
                setRequestForm((current) => ({ ...current, ifscCode: event.target.value.toUpperCase() }))
              }
              placeholder="e.g. HDFC0001234"
            />
            <TextField
              size="small"
              label="UPI ID"
              value={requestForm.upiId}
              InputLabelProps={{ shrink: true }}
              onChange={(event) =>
                setRequestForm((current) => ({ ...current, upiId: event.target.value }))
              }
              placeholder="name@upi"
            />

            <TextField
              size="small"
              label="UTR"
              value={requestForm.utr}
              InputLabelProps={{ shrink: true }}
              onChange={(event) =>
                setRequestForm((current) => ({ ...current, utr: event.target.value }))
              }
            />
            <TextField
              size="small"
              label="Txn date"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={requestForm.txnDate}
              onChange={(event) =>
                setRequestForm((current) => ({ ...current, txnDate: event.target.value }))
              }
            />
            <TextField
              size="small"
              label="Withdrawal ID"
              value={requestForm.withdrawalId}
              InputLabelProps={{ shrink: true }}
              onChange={(event) =>
                setRequestForm((current) => ({ ...current, withdrawalId: event.target.value }))
              }
              placeholder="Optional"
            />

            <TextField
              size="small"
              label="Note"
              value={requestForm.text}
              InputLabelProps={{ shrink: true }}
              onChange={(event) =>
                setRequestForm((current) => ({ ...current, text: event.target.value }))
              }
              placeholder="Optional"
            />
            <TextField
              size="small"
              label="Remark"
              value={requestForm.remark}
              InputLabelProps={{ shrink: true }}
              onChange={(event) =>
                setRequestForm((current) => ({ ...current, remark: event.target.value }))
              }
              placeholder="Optional"
            />
            <div className={cn(dar.fileFieldCard, 'dar-file-field--inline', requestImage && 'has-file')}>
              <div className="dar-file-field__head">
                <label htmlFor="dar-request-image">Screenshot</label>
                <span className="dar-file-field__hint">jpeg/png/webp ≤10MB</span>
              </div>
              <input
                id="dar-request-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => onPickRequestImage(event.target.files?.[0] || null)}
              />
              {requestImage ? (
                <div className="dar-file-field__meta">
                  <span className={dar.fileName}>{requestImage.name}</span>
                  <button
                    type="button"
                    className="dar-file-field__clear"
                    onClick={() => setRequestImage(null)}
                  >
                    Remove
                  </button>
                </div>
              ) : null}
            </div>
          </DialogContent>
          <DialogActions className={dar.dialogActions}>
            <Button className={dar.btnGhost} onClick={() => setRequestOpen(false)} disabled={requestSaving}>
              Cancel
            </Button>
            <Button className={dar.btn} type="submit" variant="contained" disabled={requestSaving}>
              {requestSaving ? 'Submitting...' : 'Create request'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog
        open={detailOpen}
        onClose={() => {
          detailGenRef.current += 1;
          setDetailOpen(false);
        }}
        fullWidth
        maxWidth="sm"
        PaperProps={{ className: dar.dialog }} slotProps={{ backdrop: { className: dar.dialogBackdrop } }}
      >
        <DialogTitle className={dar.dialogTitle}>
          <strong className={dar.dialogTitleStrong}>Balance detail</strong>
          <span className={dar.dialogTitleSpan}>Open or close entry for this MID</span>
        </DialogTitle>
        <DialogContent className={dar.detailContent}>
          {detailLoading ? (
            <TableLoader />
          ) : detailRow ? (
            <div className={dar.detailCard}>
              <div className={dar.detailHero}>
                <div className={dar.detailHeroTop}>
                  <div>
                    <span className={dar.detailEyebrow}>MID</span>
                    <h3 className={dar.detailHeroTitle}>{detailRow.mid || detailRow.midId || '-'}</h3>
                  </div>
                  <SoftPill>{detailRow.type || '-'}</SoftPill>
                </div>
                <div className={dar.detailAmount}>
                  <span className={dar.detailAmountLabel}>Amount</span>
                  <strong className={dar.detailAmountValue}>{formatBalanceAmount(detailRow.amount)}</strong>
                </div>
              </div>

              <div className={dar.detailBody}>
                <div className={dar.detailField}>
                  <span className={dar.detailFieldLabel}>Date</span>
                  <strong className={dar.detailFieldValue}>{detailRow.date || '-'}</strong>
                </div>
                <div className={dar.detailField}>
                  <span className={dar.detailFieldLabel}>Updated by</span>
                  <strong className={dar.detailFieldValue}>{detailRow.updatedByName || '-'}</strong>
                </div>
                <div className={cn(dar.detailField, dar.detailFieldFull)}>
                  <span className={dar.detailFieldLabel}>SubAdmin Details</span>
                  <strong className={dar.detailFieldValue}>{detailRow.subAdminName || '-'}</strong>
                  <em className={cn(dar.mono, dar.detailFieldId)}>{detailRow.subAdminId || '-'}</em>
                </div>
                <div className={cn(dar.detailField, dar.detailFieldFull)}>
                  <span className={dar.detailFieldLabel}>Remark</span>
                  <strong className={dar.detailFieldValue}>{detailRow.remark || '-'}</strong>
                </div>
                <div className={cn(dar.detailField, dar.detailFieldFull)}>
                  <span className={dar.detailFieldLabel}>Image</span>
                  {detailRow.image?.url ? (
                    <a href={detailRow.image.url} target="_blank" rel="noreferrer" className={dar.detailImage}>
                      <img src={detailRow.image.url} alt="Balance proof" className={dar.detailImageImg} />
                    </a>
                  ) : (
                    <strong className={cn(dar.muted, dar.detailFieldValue)}>No image</strong>
                  )}
                </div>
              </div>

              <div className={dar.detailFooter}>
                <span className={dar.detailFieldLabel}>Id</span>
                <strong className={dar.mono}>{detailRow._id}</strong>
              </div>
            </div>
          ) : (
            <EmptyState title="No detail" subtitle="Balance row not found." />
          )}
        </DialogContent>
        <DialogActions className={dar.dialogActions}>
          {detailRow?._id ? (
            <Button
              className={dar.btnGhost}
              onClick={() => {
                const sheetItem = items.find(
                  (item) => item.open?._id === detailRow._id || item.close?._id === detailRow._id,
                );
                if (!sheetItem) {
                  setDetailOpen(false);
                  return;
                }
                setDetailOpen(false);
                openEntry(sheetItem, 'correct', detailRow);
              }}
            >
              Correct
            </Button>
          ) : null}
          <Button className={dar.btn} variant="contained" onClick={() => setDetailOpen(false)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </PanelShell>

    <MidLedgerPanel
      open={ledgerOpen}
      onClose={() => setLedgerOpen(false)}
      midId={ledgerMidId}
      midLabel={ledgerMidLabel}
      initialDate={date}
    />
    <MidDayReportPanel
      open={reportOpen}
      onClose={() => setReportOpen(false)}
      midId={reportMidId}
      midLabel={reportMidLabel}
      initialDate={date}
    />
    <MidChargeEditorDialog
      open={Boolean(chargeEdit)}
      row={chargeEdit?.row ?? null}
      kind={chargeEdit?.kind ?? 'gst'}
      updatedBy={updatedBy}
      onClose={() => setChargeEdit(null)}
      onUpdated={(next: MidChargeTarget) => {
        const cached = chargeCacheRef.current?.map;
        if (cached) cached.set(next._id, { gst: next.gst, commission: next.commission });
        setItems((current) =>
          current.map((row) =>
            row.midId === next._id ? { ...row, gst: next.gst, commission: next.commission } : row,
          ),
        );
        setChargeEdit((current) => (current ? { ...current, row: next } : current));
      }}
    />
    </>
  );
}
