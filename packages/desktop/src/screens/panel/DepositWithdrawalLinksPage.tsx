/**
 * Deposit ↔ Withdrawal linked records.
 * admin-panel-domains DepositWithdrawalLinks parity.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import LinkOutlinedIcon from '@mui/icons-material/LinkOutlined';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  MenuItem,
  Pagination,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { toast } from 'react-toastify';
import {
  DEPOSIT_LINK_STATUS_OPTIONS,
  DEPOSIT_WITHDRAWAL_LINK_PAGE_SIZES,
  EMPTY_DEPOSIT_WITHDRAWAL_LINK_FILTERS,
  WITHDRAWAL_LINK_STATUS_OPTIONS,
  buildDepositWithdrawalLinksBody,
  depositWithdrawalLinkStatusTone,
  formatDepositWithdrawalLinkAmount,
  normalizeDepositWithdrawalLinksPayload,
  type DepositWithdrawalLinkFilters,
  type DepositWithdrawalLinkRow,
} from '@astro/shared';
import { secureApi } from '@/api/secureClient';
import { hasPermission, Permissions } from '@/auth/permissions';
import { CollapsibleFilterPanel } from '@/components/CollapsibleFilterPanel';
import { orangeBtnSx, fieldSx } from '@/screens/panel/transactions/shared';
import { copyToClipboard } from '@/utils/clipboard';
import { formatDisplayDate, formatDisplayTime } from '@/utils/dates';

function statusChipColor(status: unknown): 'success' | 'error' | 'warning' | 'default' {
  const tone = depositWithdrawalLinkStatusTone(status);
  if (tone === 'ok') return 'success';
  if (tone === 'bad') return 'error';
  if (tone === 'warn') return 'warning';
  return 'default';
}

function formatCreated(value: unknown): string {
  if (!value) return '—';
  const d = formatDisplayDate(value);
  const t = formatDisplayTime(value);
  return [d, t].filter(Boolean).join(' ') || '—';
}

function CopyCell({ value, label }: { value: string; label: string }) {
  if (!value) return <Typography color="text.secondary">—</Typography>;
  return (
    <Stack direction="row" alignItems="center" spacing={0.5} sx={{ minWidth: 0 }}>
      <Typography
        fontSize={12}
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        noWrap
        title={value}
      >
        {value}
      </Typography>
      <Tooltip title={`Copy ${label}`}>
        <IconButton
          size="small"
          onClick={() => {
            void copyToClipboard(value, { successMessage: `${label} copied` });
          }}
        >
          <ContentCopyIcon sx={{ fontSize: 14 }} />
        </IconButton>
      </Tooltip>
    </Stack>
  );
}

export function DepositWithdrawalLinksPage() {
  const canShowMobile = hasPermission(Permissions.show_mobile);
  const [draft, setDraft] = useState<DepositWithdrawalLinkFilters>(
    EMPTY_DEPOSIT_WITHDRAWAL_LINK_FILTERS,
  );
  const [applied, setApplied] = useState<DepositWithdrawalLinkFilters>(
    EMPTY_DEPOSIT_WITHDRAWAL_LINK_FILTERS,
  );
  const [pageNo, setPageNo] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<DepositWithdrawalLinkRow[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await secureApi(
        'deposits.depositWithdrawalLinks',
        buildDepositWithdrawalLinksBody({ pageNo, itemsPerPage, filters: applied }),
      );
      if (!res.ok) {
        setRows([]);
        setTotalPages(1);
        setTotalCount(0);
        toast.error(res.message || 'Failed to load deposit-withdrawal links');
        return;
      }
      const normalized = normalizeDepositWithdrawalLinksPayload(res.data);
      setRows(normalized.rows);
      setTotalPages(normalized.totalPages);
      setTotalCount(normalized.totalCount);
    } finally {
      setLoading(false);
    }
  }, [applied, pageNo, itemsPerPage]);

  useEffect(() => {
    void load();
  }, [load]);

  const applySearch = () => {
    setPageNo(1);
    setApplied({
      depositOrderId: draft.depositOrderId.trim(),
      withdrawalTransactionId: draft.withdrawalTransactionId.trim(),
      depositDpId: draft.depositDpId.trim(),
      withdrawalDpId: draft.withdrawalDpId.trim(),
      depositStatus: draft.depositStatus.trim(),
      withdrawalStatus: draft.withdrawalStatus.trim(),
    });
  };

  const clearFilters = () => {
    setDraft(EMPTY_DEPOSIT_WITHDRAWAL_LINK_FILTERS);
    setApplied(EMPTY_DEPOSIT_WITHDRAWAL_LINK_FILTERS);
    setPageNo(1);
  };

  const depositColSpan = canShowMobile ? 7 : 6;
  const withdrawalColSpan = canShowMobile ? 8 : 7;

  const headCellSx = useMemo(
    () => ({
      fontSize: 11,
      fontWeight: 800,
      whiteSpace: 'nowrap' as const,
      bgcolor: 'background.paper',
    }),
    [],
  );

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1.5 }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 1.5,
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'action.hover',
            color: 'text.secondary',
          }}
        >
          <LinkOutlinedIcon fontSize="small" />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="h5" fontWeight={800} sx={{ lineHeight: 1.2 }}>
            Linked Records
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Deposit and withdrawal linked transactions
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Chip size="small" label={`Total ${totalCount}`} />
          <Chip size="small" label={`Page ${pageNo}/${totalPages}`} />
        </Stack>
      </Stack>

      <CollapsibleFilterPanel title="Filters" defaultOpen={false}>
        <Box
          sx={{
            display: 'grid',
            gap: 1.25,
            gridTemplateColumns: {
              xs: '1fr',
              sm: '1fr 1fr',
              md: 'repeat(3, minmax(0, 1fr))',
              lg: 'repeat(4, minmax(0, 1fr))',
            },
          }}
        >
          {(
            [
              ['depositOrderId', 'Deposit Order Id'],
              ['withdrawalTransactionId', 'Withdrawal Transaction Id'],
              ['depositDpId', 'Deposit DP Id'],
              ['withdrawalDpId', 'Withdrawal DP Id'],
            ] as const
          ).map(([key, label]) => (
            <TextField
              key={key}
              size="small"
              label={label}
              value={draft[key]}
              onChange={(e) => setDraft((p) => ({ ...p, [key]: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') applySearch();
              }}
              sx={fieldSx}
            />
          ))}
          <TextField
            select
            size="small"
            label="Deposit Status"
            value={draft.depositStatus}
            onChange={(e) => setDraft((p) => ({ ...p, depositStatus: e.target.value }))}
            sx={fieldSx}
          >
            {DEPOSIT_LINK_STATUS_OPTIONS.map((status) => (
              <MenuItem key={`d-${status || 'all'}`} value={status}>
                {status || 'All'}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Withdrawal Status"
            value={draft.withdrawalStatus}
            onChange={(e) => setDraft((p) => ({ ...p, withdrawalStatus: e.target.value }))}
            sx={fieldSx}
          >
            {WITHDRAWAL_LINK_STATUS_OPTIONS.map((status) => (
              <MenuItem key={`w-${status || 'all'}`} value={status}>
                {status || 'All'}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Items / page"
            value={String(itemsPerPage)}
            onChange={(e) => {
              setItemsPerPage(Number(e.target.value) || 20);
              setPageNo(1);
            }}
            sx={fieldSx}
          >
            {DEPOSIT_WITHDRAWAL_LINK_PAGE_SIZES.map((size) => (
              <MenuItem key={size} value={size}>
                {size}
              </MenuItem>
            ))}
          </TextField>
        </Box>
        <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
          <Button
            variant="contained"
            sx={orangeBtnSx}
            disabled={loading}
            onClick={applySearch}
          >
            {loading ? 'Searching…' : 'Search'}
          </Button>
          <Button variant="outlined" disabled={loading} onClick={clearFilters}>
            Clear
          </Button>
        </Stack>
      </CollapsibleFilterPanel>

      <Box
        sx={{
          mt: 1.5,
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 1.5,
          overflow: 'hidden',
          bgcolor: 'background.paper',
        }}
      >
        {loading ? (
          <Stack alignItems="center" justifyContent="center" spacing={1} sx={{ py: 6 }}>
            <CircularProgress size={28} />
            <Typography color="text.secondary" fontSize={13}>
              Loading linked records…
            </Typography>
          </Stack>
        ) : rows.length ? (
          <Box sx={{ overflow: 'auto', maxHeight: '70vh' }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell rowSpan={2} sx={headCellSx}>
                    #
                  </TableCell>
                  <TableCell
                    colSpan={depositColSpan}
                    align="center"
                    sx={{ ...headCellSx, bgcolor: 'rgba(34,197,94,0.08)' }}
                  >
                    Deposit
                  </TableCell>
                  <TableCell
                    colSpan={withdrawalColSpan}
                    align="center"
                    sx={{ ...headCellSx, bgcolor: 'rgba(59,130,246,0.08)' }}
                  >
                    Withdrawal
                  </TableCell>
                </TableRow>
                <TableRow>
                  {[
                    'Order Id',
                    'Name',
                    'DP ID',
                    ...(canShowMobile ? ['Mobile'] : []),
                    'Amount',
                    'Status',
                    'Created',
                  ].map((label) => (
                    <TableCell key={`d-${label}`} sx={headCellSx}>
                      {label}
                    </TableCell>
                  ))}
                  {[
                    'Txn Id',
                    'Name',
                    'DP ID',
                    ...(canShowMobile ? ['Mobile'] : []),
                    'Amount',
                    'Commission',
                    'Status',
                    'Created',
                  ].map((label) => (
                    <TableCell key={`w-${label}`} sx={headCellSx}>
                      {label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((item, index) => (
                  <TableRow key={`${item.depositOrderId}-${item.withdrawalTxnId}-${index}`} hover>
                    <TableCell sx={{ fontSize: 12, color: 'text.secondary' }}>
                      {(pageNo - 1) * itemsPerPage + index + 1}
                    </TableCell>
                    <TableCell>
                      <CopyCell value={item.depositOrderId} label="Deposit order id" />
                    </TableCell>
                    <TableCell sx={{ fontSize: 12, maxWidth: 140 }} title={item.depositName}>
                      {item.depositName}
                    </TableCell>
                    <TableCell>
                      <CopyCell value={item.depositDpId} label="Deposit DP ID" />
                    </TableCell>
                    {canShowMobile ? (
                      <TableCell>
                        <CopyCell value={item.depositMobile} label="Deposit mobile" />
                      </TableCell>
                    ) : null}
                    <TableCell sx={{ fontSize: 12, fontWeight: 700 }}>
                      {formatDepositWithdrawalLinkAmount(item.depositAmount)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        color={statusChipColor(item.depositStatus)}
                        label={item.depositStatus}
                      />
                    </TableCell>
                    <TableCell sx={{ fontSize: 11, whiteSpace: 'nowrap' }}>
                      {formatCreated(item.depositCreatedOn)}
                    </TableCell>
                    <TableCell>
                      <CopyCell value={item.withdrawalTxnId} label="Withdrawal txn id" />
                    </TableCell>
                    <TableCell sx={{ fontSize: 12, maxWidth: 140 }} title={item.withdrawalName}>
                      {item.withdrawalName}
                    </TableCell>
                    <TableCell>
                      <CopyCell value={item.withdrawalDpId} label="Withdrawal DP ID" />
                    </TableCell>
                    {canShowMobile ? (
                      <TableCell>
                        <CopyCell value={item.withdrawalMobile} label="Withdrawal mobile" />
                      </TableCell>
                    ) : null}
                    <TableCell sx={{ fontSize: 12, fontWeight: 700 }}>
                      {formatDepositWithdrawalLinkAmount(item.withdrawalAmount)}
                    </TableCell>
                    <TableCell sx={{ fontSize: 12, color: 'text.secondary' }}>
                      {formatDepositWithdrawalLinkAmount(item.commissionAmount)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        color={statusChipColor(item.withdrawalStatus)}
                        label={item.withdrawalStatus}
                      />
                    </TableCell>
                    <TableCell sx={{ fontSize: 11, whiteSpace: 'nowrap' }}>
                      {formatCreated(item.withdrawalCreatedOn)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        ) : (
          <Stack alignItems="center" spacing={0.75} sx={{ py: 6, px: 2 }}>
            <LinkOutlinedIcon color="disabled" />
            <Typography fontWeight={700}>No linked records found</Typography>
            <Typography color="text.secondary" fontSize={13} textAlign="center">
              Try clearing filters or search with a different order / transaction id.
            </Typography>
          </Stack>
        )}
      </Box>

      <Stack direction="row" justifyContent="flex-end" sx={{ mt: 1.5 }}>
        <Pagination
          count={totalPages}
          page={pageNo}
          onChange={(_e, page) => setPageNo(page)}
          color="primary"
          size="small"
          disabled={loading}
        />
      </Stack>
    </Box>
  );
}
