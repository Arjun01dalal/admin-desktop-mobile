/**
 * Withdrawal Consent — admin-panel-domains WithdrawalConsent parity.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Pagination,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import CallIcon from '@mui/icons-material/Call';
import RefreshIcon from '@mui/icons-material/Refresh';
import { toast } from 'react-toastify';
import {
  WITHDRAWAL_CONSENT_PAGE_SIZES,
  buildConsentGetAllBody,
  consentApprovedByRaw,
  consentConsentedByRaw,
  consentLockByRaw,
  extractConsentList,
  formatConsentAmount,
  formatConsentDateTime,
  isConsentWithdrawalGet,
  pickConsentActorDate,
  pickConsentActorName,
  pickConsentMobile,
  pickConsentRemark,
  pickConsentTxnId,
  type ConsentListQuery,
  type WithdrawalConsentItem,
} from '@astro/shared/withdrawalConsent';
import { sanitizeGtelPhone } from '@astro/shared';
import { secureApi } from '@/api/secureClient';
import { hasPermission } from '@/auth/permissions';
import { CommonTable, type CommonTableColumn } from '@/components/CommonTable';
import { CollapsibleFilterPanel } from '@/components/CollapsibleFilterPanel';
import { TablePanel } from '@/components/TablePanel';
import { useGtelClickToCall } from '@/screens/panel/gtel/useGtelClickToCall';
import { gtelIconBtnSx } from '@/screens/panel/gtel/styles';
import { display } from '@/screens/panel/shared';
import {
  chipSx,
  fieldSx,
  orangeBtnSx,
  toolbarBoxSx,
  unpackPayload,
} from '@/screens/panel/transactions/shared';
import { getStoredUser, todayIST } from '@/utils/dates';

const filterFieldSx = { ...fieldSx, width: 160, flexShrink: 0 };

function ActorCell({ name, date }: { name: string; date: string }) {
  if (!name && !date) return <>—</>;
  return (
    <Stack spacing={0.15}>
      <Typography variant="body2" sx={{ fontSize: 11 }}>
        {name || '—'}
      </Typography>
      {date ? (
        <Typography variant="caption" color="text.secondary">
          {date}
        </Typography>
      ) : null}
    </Stack>
  );
}

export function WithdrawalConsentPage() {
  const admin = getStoredUser<{ _id?: string; name?: string }>();
  const canShowMobile = hasPermission('show_mobile');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<WithdrawalConsentItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [startDate, setStartDate] = useState(todayIST());
  const [endDate, setEndDate] = useState(todayIST());
  const [userId, setUserId] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [mid, setMid] = useState('');
  const [gatewayName, setGatewayName] = useState('');
  const [withdrawalGet, setWithdrawalGet] = useState<ConsentListQuery['withdrawalGet']>('');
  const [pageNo, setPageNo] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(50);

  const [remarkOpen, setRemarkOpen] = useState(false);
  const [activeItem, setActiveItem] = useState<WithdrawalConsentItem | null>(null);
  const [remarkText, setRemarkText] = useState('');
  const [updateWithdrawalGet, setUpdateWithdrawalGet] = useState(false);
  const [hungUpTxnIds, setHungUpTxnIds] = useState<Set<string>>(() => new Set());
  const pendingTxnRef = useRef('');

  const markHungUp = useCallback((txnId: string) => {
    const id = String(txnId || '').trim();
    if (!id) return;
    setHungUpTxnIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const { canShowC2c, startC2c, isCalling } = useGtelClickToCall({
    onSuccess: () => {
      if (pendingTxnRef.current) markHungUp(pendingTxnRef.current);
    },
  });

  const fetchList = useCallback(
    async (page: number) => {
      if (!startDate || !endDate) {
        toast.error('Please select start and end date');
        return;
      }
      setLoading(true);
      try {
        const query: ConsentListQuery = {
          startDate,
          endDate,
          userId,
          transactionId,
          mid,
          gatewayName,
          withdrawalGet,
          pageNo: page,
          itemsPerPage,
        };
        const res = await secureApi('withdrawalConsent.getAll', buildConsentGetAllBody(query));
        if (!res.ok) {
          toast.error(res.message || 'Failed to load withdrawal consent');
          setItems([]);
          setTotal(0);
          setTotalPages(1);
          return;
        }
        const body = unpackPayload(res.data);
        const parsed = extractConsentList(body);
        setItems(parsed.items);
        setTotal(parsed.total);
        setTotalPages(parsed.totalPages);
        setPageNo(page);
      } finally {
        setLoading(false);
      }
    },
    [
      startDate,
      endDate,
      userId,
      transactionId,
      mid,
      gatewayName,
      withdrawalGet,
      itemsPerPage,
    ],
  );

  useEffect(() => {
    void fetchList(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial load
  }, []);

  const openRemark = (item: WithdrawalConsentItem) => {
    setActiveItem(item);
    setRemarkText(pickConsentRemark(item));
    setUpdateWithdrawalGet(isConsentWithdrawalGet(item));
    setRemarkOpen(true);
  };

  const closeRemark = () => {
    if (saving) return;
    setRemarkOpen(false);
    setActiveItem(null);
    setRemarkText('');
  };

  const submitRemark = async () => {
    const txnId = pickConsentTxnId(activeItem || {});
    if (!txnId) {
      toast.error('transactionId missing');
      return;
    }
    if (!remarkText.trim()) {
      toast.error('Please enter a remark / comment');
      return;
    }
    setSaving(true);
    try {
      const res = await secureApi('withdrawalConsent.update', {
        transactionId: txnId,
        withdrawalGet: updateWithdrawalGet,
        updatedBy: {
          _id: admin?._id || '',
          name: admin?.name || 'Admin',
        },
        remark: remarkText.trim(),
      });
      if (!res.ok) {
        toast.error(res.message || 'Failed to update consent');
        return;
      }
      toast.success(res.message || 'Consent updated successfully');
      setRemarkOpen(false);
      setActiveItem(null);
      setRemarkText('');
      await fetchList(pageNo);
    } finally {
      setSaving(false);
    }
  };

  const columns = useMemo<CommonTableColumn<WithdrawalConsentItem>[]>(
    () => [
      {
        id: 'index',
        label: '#',
        width: 48,
        render: (_r, i) => (pageNo - 1) * itemsPerPage + i + 1,
      },
      {
        id: 'transactionId',
        label: 'Transaction ID',
        width: 150,
        render: (r) => display(pickConsentTxnId(r)),
      },
      { id: 'userId', label: 'User ID', width: 110, render: (r) => display(r.userId) },
      { id: 'userName', label: 'User Name', width: 120, render: (r) => display(r.userName) },
      {
        id: 'mobile',
        label: 'Mobile',
        width: 120,
        render: (r) => {
          const mobile = pickConsentMobile(r);
          return canShowMobile ? display(mobile) : mobile ? '**********' : '—';
        },
      },
      {
        id: 'amount',
        label: 'Amount',
        width: 90,
        render: (r) => formatConsentAmount(r.amount),
      },
      { id: 'gatewayName', label: 'Gateway', width: 110, render: (r) => display(r.gatewayName) },
      { id: 'mid', label: 'MID', width: 90, render: (r) => display(r.mid) },
      {
        id: 'withdrawalGet',
        label: 'Withdrawal Get',
        width: 100,
        render: (r) => {
          const flag = isConsentWithdrawalGet(r);
          return (
            <Chip
              size="small"
              label={flag ? 'True' : 'False'}
              sx={{
                ...chipSx,
                bgcolor: flag ? 'rgba(76,175,80,0.18)' : 'rgba(244,67,54,0.15)',
                color: flag ? '#81c784' : '#ef9a9a',
                height: 22,
                fontSize: 10,
                fontWeight: 800,
              }}
            />
          );
        },
      },
      {
        id: 'lockBy',
        label: 'Lock By',
        width: 120,
        render: (r) => {
          const raw = consentLockByRaw(r);
          return (
            <ActorCell
              name={pickConsentActorName(raw)}
              date={pickConsentActorDate(raw, [
                r.lockDate,
                r.LockDate,
                r.lockedOn,
                r.lockedAt,
                r.lockByDate,
                r.lock_date,
              ])}
            />
          );
        },
      },
      {
        id: 'approvedBy',
        label: 'Approved By',
        width: 120,
        render: (r) => {
          const raw = consentApprovedByRaw(r);
          return (
            <ActorCell
              name={pickConsentActorName(raw)}
              date={pickConsentActorDate(raw, [
                r.approvedDate,
                r.ApprovedDate,
                r.approvedOn,
                r.approvedAt,
                r.approveDate,
                r.approved_date,
              ])}
            />
          );
        },
      },
      {
        id: 'consentDate',
        label: 'Consent Date',
        width: 130,
        render: (r) => (r.consentDate ? formatConsentDateTime(r.consentDate) : '—'),
      },
      {
        id: 'consentedBy',
        label: 'Consented By',
        width: 110,
        render: (r) => display(pickConsentActorName(consentConsentedByRaw(r))),
      },
      {
        id: 'remark',
        label: 'Remark',
        width: 160,
        render: (r) => display(pickConsentRemark(r)),
      },
      {
        id: 'updatedBy',
        label: 'Updated By',
        width: 110,
        render: (r) => display(r.updatedBy?.name),
      },
      {
        id: 'updatedOn',
        label: 'Updated On',
        width: 130,
        render: (r) =>
          formatConsentDateTime(r.updatedOn || r.updatedAt || r.createdOn || r.createdAt),
      },
      {
        id: 'action',
        label: 'Action',
        width: 150,
        render: (r) => {
          const txnId = pickConsentTxnId(r);
          const mobile = pickConsentMobile(r);
          // Admin parity: Action only when withdrawalGet is false.
          if (isConsentWithdrawalGet(r)) return '—';
          if (txnId && hungUpTxnIds.has(txnId)) {
            return (
              <Button
                size="small"
                variant="outlined"
                color="warning"
                sx={{ textTransform: 'none', fontSize: 11, fontWeight: 700 }}
                onClick={() => openRemark(r)}
              >
                Add Comment
              </Button>
            );
          }
          // Admin Click2CallBtn parity: disable only when phone missing / calling
          // (`disabled={!mobile}`); permission is checked inside startC2c.
          const phone = sanitizeGtelPhone(mobile);
          const calling = Boolean(phone) && isCalling(mobile);
          const disabled = calling || !mobile;
          const tip = !mobile
            ? 'Mobile number missing'
            : !canShowC2c
              ? 'C2C not available for your account'
              : calling
                ? 'Call in progress'
                : 'C2C — hang up to unlock Add Comment';
          return (
            <Tooltip title={tip}>
              <span>
                <IconButton
                  size="small"
                  aria-label="Call"
                  disabled={disabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    pendingTxnRef.current = txnId;
                    void startC2c(mobile, String(r.userId || ''));
                  }}
                  sx={{
                    ...gtelIconBtnSx,
                    width: 30,
                    height: 30,
                    p: 0.35,
                  }}
                >
                  {calling ? (
                    <CircularProgress size={12} color="inherit" />
                  ) : (
                    <CallIcon sx={{ fontSize: 16 }} />
                  )}
                </IconButton>
              </span>
            </Tooltip>
          );
        },
      },
    ],
    [canShowC2c, hungUpTxnIds, isCalling, itemsPerPage, pageNo, startC2c],
  );

  return (
    <Box sx={{ width: '100%', maxWidth: '100%', minWidth: 0, px: 1.5, py: 1.25 }}>
      <CollapsibleFilterPanel
        title="Withdrawal Consent"
        summary={`${startDate} → ${endDate} · ${total} records`}
      >
        <Stack direction="row" spacing={1.25} alignItems="flex-end" flexWrap="wrap" useFlexGap>
          <TextField
            size="small"
            type="date"
            label="Start Date"
            InputLabelProps={{ shrink: true }}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            sx={filterFieldSx}
          />
          <TextField
            size="small"
            type="date"
            label="End Date"
            InputLabelProps={{ shrink: true }}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            sx={filterFieldSx}
          />
          <TextField
            size="small"
            label="User ID"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            sx={{ ...filterFieldSx, width: 140 }}
          />
          <TextField
            size="small"
            label="Transaction ID"
            value={transactionId}
            onChange={(e) => setTransactionId(e.target.value)}
            sx={{ ...filterFieldSx, width: 160 }}
          />
          <TextField
            size="small"
            label="MID"
            value={mid}
            onChange={(e) => setMid(e.target.value)}
            sx={{ ...filterFieldSx, width: 120 }}
          />
          <TextField
            size="small"
            label="Gateway"
            value={gatewayName}
            onChange={(e) => setGatewayName(e.target.value)}
            sx={{ ...filterFieldSx, width: 140 }}
          />
          <TextField
            select
            size="small"
            label="Withdrawal Get"
            value={withdrawalGet}
            onChange={(e) =>
              setWithdrawalGet(e.target.value as ConsentListQuery['withdrawalGet'])
            }
            sx={{ ...filterFieldSx, width: 130 }}
          >
            <MenuItem value="">All</MenuItem>
            <MenuItem value="true">True</MenuItem>
            <MenuItem value="false">False</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="Items / Page"
            value={String(itemsPerPage)}
            onChange={(e) => {
              setItemsPerPage(Number(e.target.value) || 50);
              setPageNo(1);
            }}
            sx={{ ...filterFieldSx, width: 120 }}
          >
            {WITHDRAWAL_CONSENT_PAGE_SIZES.map((size) => (
              <MenuItem key={size} value={String(size)}>
                {size}
              </MenuItem>
            ))}
          </TextField>
          <Button
            variant="contained"
            disabled={loading}
            onClick={() => void fetchList(1)}
            sx={orangeBtnSx}
          >
            Search
          </Button>
          <Button
            variant="outlined"
            color="warning"
            startIcon={loading ? <CircularProgress size={14} color="inherit" /> : <RefreshIcon />}
            disabled={loading}
            onClick={() => void fetchList(pageNo)}
          >
            Refresh
          </Button>
        </Stack>
      </CollapsibleFilterPanel>

      <Box sx={toolbarBoxSx}>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Chip label={`Total: ${total}`} sx={chipSx} />
          <Chip label={`Page: ${pageNo}/${totalPages}`} sx={chipSx} />
        </Stack>
      </Box>

      <TablePanel>
        <CommonTable
          columns={columns}
          rows={items}
          getRowKey={(row, index) => String(row._id || pickConsentTxnId(row) || index)}
          loading={loading}
          emptyMessage="No consent records found"
          stickyHeader
          dense
          minWidth={2200}
          maxHeight="100%"
        />
      </TablePanel>

      {totalPages > 1 ? (
        <Stack alignItems="center" py={1.5}>
          <Pagination
            count={totalPages}
            page={pageNo}
            color="primary"
            onChange={(_e, page) => void fetchList(page)}
          />
        </Stack>
      ) : null}

      <Dialog
        open={remarkOpen}
        onClose={closeRemark}
        fullWidth
        maxWidth="sm"
        PaperProps={{ sx: { bgcolor: 'background.paper' } }}
      >
        <DialogTitle>Add Comment / Remark</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" mb={1.5}>
            Transaction ID: <b>{pickConsentTxnId(activeItem || {}) || '—'}</b>
          </Typography>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={3}
            label="Remark"
            value={remarkText}
            onChange={(e) => setRemarkText(e.target.value)}
            placeholder="e.g. user called back"
            disabled={saving}
            sx={{ '& .MuiInputBase-root': { bgcolor: '#121218' } }}
          />
          <FormControlLabel
            sx={{ mt: 1.5 }}
            control={
              <Switch
                checked={updateWithdrawalGet}
                onChange={(e) => setUpdateWithdrawalGet(e.target.checked)}
                disabled={saving}
                color="warning"
              />
            }
            label={`withdrawalGet: ${updateWithdrawalGet ? 'true' : 'false'}`}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={closeRemark} disabled={saving} sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={saving || !remarkText.trim()}
            onClick={() => void submitRemark()}
            sx={orangeBtnSx}
          >
            {saving ? <CircularProgress size={18} color="inherit" /> : 'Save Comment'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
