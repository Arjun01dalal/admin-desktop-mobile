/**
 * Gateway Eligible Users — users who can see gateway payment options.
 * Opened from Users toolbar; UI mirrors Users / DumpUsers list patterns.
 */
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import ArrowDropUpIcon from '@mui/icons-material/ArrowDropUp';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import RefreshIcon from '@mui/icons-material/Refresh';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  MenuItem,
  Pagination,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { CollapsibleFilterPanel } from '@/components/CollapsibleFilterPanel';
import { CommonTable, type CommonTableColumn } from '@/components/CommonTable';
import { TablePanel } from '@/components/TablePanel';
import { hasPermission } from '@/auth/permissions';
import { formatDisplayDate } from '@/utils/dates';
import { display, maskMobile, useReportQuery } from '@/screens/panel/shared';
import { DEPOSIT_STATES } from '@/screens/panel/newRegisters/constants';
import { FilterInput } from '@/screens/panel/users/FilterControls';
import {
  buildGatewayEligiblePayload,
  emptyGatewayEligibleFilters,
  formatInrAmount,
  parseGatewayEligibleResponse,
  type GatewayEligibleFilters,
  type GatewayEligibleSortBy,
  type GatewayEligibleUser,
} from '@/screens/panel/users/gatewayEligible';

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const PLAYED_OPTIONS = ['E', 'C', 'S'] as const;

const fieldSx = {
  width: 160,
  maxWidth: 160,
  flex: '0 0 160px',
  '& .MuiInputBase-root': { width: 160 },
};

const orangeBtnSx = {
  bgcolor: '#f1a144',
  color: '#000',
  fontWeight: 700,
  textTransform: 'uppercase' as const,
  boxShadow: 'none',
  px: 1.75,
  py: 0.75,
  fontSize: 11.5,
  borderRadius: 1.5,
  whiteSpace: 'nowrap' as const,
  '&:hover': { bgcolor: '#e09030', boxShadow: 'none' },
  '&.Mui-disabled': { bgcolor: '#f7d2a8', color: '#666' },
};

const secondaryBtnSx = {
  ...orangeBtnSx,
  bgcolor: 'transparent',
  color: 'text.secondary',
  border: '1px solid',
  borderColor: 'divider',
  '&:hover': {
    bgcolor: 'action.hover',
    borderColor: '#f1a144',
    boxShadow: 'none',
  },
};

const filterCellSx = { px: 0.75, py: 0.5, minWidth: 0, width: '100%' };

const pillSelectSx = {
  minWidth: 0,
  width: '100%',
  '& .MuiInputBase-root': {
    bgcolor: '#fff',
    color: '#111',
    fontSize: 11,
    minHeight: 28,
    height: 28,
    borderRadius: '999px',
  },
  '& .MuiInputBase-input': { py: 0.35, px: 1.25 },
  '& .MuiSelect-select': {
    py: 0.35,
    pr: '24px !important',
  },
};

function FilterCell({ children }: { children: ReactNode }) {
  return <Box sx={filterCellSx}>{children}</Box>;
}

const PLAYED_CHIP_SX: Record<string, { bgcolor: string; color: string; border: string }> = {
  E: {
    bgcolor: 'rgba(79,195,247,0.16)',
    color: '#4fc3f7',
    border: '1px solid rgba(79,195,247,0.45)',
  },
  C: {
    bgcolor: 'rgba(129,199,132,0.16)',
    color: '#81c784',
    border: '1px solid rgba(129,199,132,0.45)',
  },
  S: {
    bgcolor: 'rgba(241,161,68,0.16)',
    color: '#f1a144',
    border: '1px solid rgba(241,161,68,0.45)',
  },
};

function formatEligibilityLabel(reason: string) {
  const raw = reason.trim();
  if (!raw) return '';
  if (raw.toLowerCase() === 'pnl') return 'PnL';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function AmountCell({ value }: { value: number | null | undefined }) {
  const label = formatInrAmount(value);
  if (label === '—' || value == null) {
    return (
      <Typography variant="body2" color="text.secondary">
        —
      </Typography>
    );
  }
  const color = value > 0 ? 'success.main' : value < 0 ? 'error.main' : 'text.primary';
  return (
    <Typography variant="body2" fontWeight={700} sx={{ color, fontVariantNumeric: 'tabular-nums' }}>
      {label}
    </Typography>
  );
}

function DateTimeCell({ value }: { value?: string }) {
  const raw = String(value || '').trim();
  if (!raw) {
    return (
      <Typography variant="body2" color="text.secondary">
        —
      </Typography>
    );
  }
  const date = formatDisplayDate(raw);
  return (
    <Typography variant="body2" fontWeight={600} sx={{ whiteSpace: 'nowrap' }}>
      {date || raw}
    </Typography>
  );
}

function SortButtons({
  field,
  sortBy,
  sortOrder,
  onSort,
}: {
  field: GatewayEligibleSortBy;
  sortBy?: string;
  sortOrder?: string;
  onSort: (field: GatewayEligibleSortBy, order: 'asc' | 'desc') => void;
}) {
  const activeAsc = sortBy === field && sortOrder === 'asc';
  const activeDesc = sortBy === field && sortOrder === 'desc';
  return (
    <Stack direction="row" spacing={0} alignItems="center" sx={{ ml: 0.25 }}>
      <Tooltip title="Sort ascending">
        <IconButton
          size="small"
          onClick={() => onSort(field, 'asc')}
          sx={{
            p: 0.1,
            color: activeAsc ? '#1a1200' : 'rgba(26,18,0,0.45)',
            bgcolor: activeAsc ? 'rgba(26,18,0,0.12)' : 'transparent',
            borderRadius: 0.75,
          }}
        >
          <ArrowDropUpIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Tooltip>
      <Tooltip title="Sort descending">
        <IconButton
          size="small"
          onClick={() => onSort(field, 'desc')}
          sx={{
            p: 0.1,
            color: activeDesc ? '#1a1200' : 'rgba(26,18,0,0.45)',
            bgcolor: activeDesc ? 'rgba(26,18,0,0.12)' : 'transparent',
            borderRadius: 0.75,
          }}
        >
          <ArrowDropDownIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Tooltip>
    </Stack>
  );
}

export function GatewayEligibleUsersPage() {
  const navigate = useNavigate();
  const canShowMobile = hasPermission('show_mobile');
  const canOpenUserReport = hasPermission('wallet_history');

  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [draft, setDraft] = useState<GatewayEligibleFilters>(emptyGatewayEligibleFilters);
  const [applied, setApplied] = useState<GatewayEligibleFilters>(emptyGatewayEligibleFilters);

  const buildPayload = useCallback(
    () => buildGatewayEligiblePayload(page, itemsPerPage, applied),
    [page, itemsPerPage, applied],
  );

  const unpack = useCallback(
    (res: { data?: unknown }) => {
      const parsed = parseGatewayEligibleResponse(res.data, {
        pageNo: page,
        itemPerPage: itemsPerPage,
      });
      return {
        rows: parsed.items,
        total: parsed.total,
        totalPages: Math.max(1, Math.ceil(parsed.total / itemsPerPage) || 1),
      };
    },
    [page, itemsPerPage],
  );

  const { rows, total, totalPages, loading, load } = useReportQuery<GatewayEligibleUser>({
    action: 'users.gatewayEligible',
    buildPayload,
    unpack,
    autoDeps: [page, itemsPerPage, applied],
    errorMessage: 'Failed to load gateway eligible users',
  });

  const search = useCallback(() => {
    setApplied({ ...draft });
    setPage(1);
  }, [draft]);

  const clearFilters = useCallback(() => {
    const next = emptyGatewayEligibleFilters();
    setDraft(next);
    setApplied(next);
    setPage(1);
  }, []);

  const setDraftField = useCallback(
    (key: keyof GatewayEligibleFilters) => (value: string) =>
      setDraft((prev) => ({ ...prev, [key]: value })),
    [],
  );

  const handleSort = useCallback((field: GatewayEligibleSortBy, order: 'asc' | 'desc') => {
    const next = { ...draft, sortBy: field, sortOrder: order };
    setDraft(next);
    setApplied(next);
    setPage(1);
  }, [draft]);

  const filterSummary = useMemo(() => {
    const bits: string[] = [`${itemsPerPage}/page`, `${total.toLocaleString('en-IN')} users`];
    if (applied.name) bits.push(`name`);
    if (applied.mobile) bits.push(`mobile`);
    if (applied.empCode) bits.push(`emp`);
    if (applied.state) bits.push(`state`);
    if (applied.played?.length) bits.push(`played:${applied.played.join(',')}`);
    if (applied.sortBy) bits.push(`${applied.sortBy} ${applied.sortOrder || ''}`.trim());
    return bits.join(' · ');
  }, [applied, itemsPerPage, total]);

  const columns = useMemo<CommonTableColumn<GatewayEligibleUser>[]>(
    () => [
      {
        id: 'index',
        label: '#',
        width: 48,
        render: (_row, index) => (page - 1) * itemsPerPage + index + 1,
      },
      {
        id: 'name',
        label: 'Name',
        width: 150,
        filter: (
          <FilterCell>
            <FilterInput
              value={draft.name || ''}
              onChange={setDraftField('name')}
              onSearch={search}
              placeholder="Name"
            />
          </FilterCell>
        ),
        render: (row) =>
          canOpenUserReport && row._id && row.name ? (
            <Typography
              component="button"
              type="button"
              title={row.name}
              onClick={() =>
                navigate(
                  `/users/report/${encodeURIComponent(row._id)}/${encodeURIComponent(row.name)}`,
                )
              }
              sx={{
                all: 'unset',
                cursor: 'pointer',
                color: '#4fc3f7',
                fontSize: 12,
                fontWeight: 600,
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                '&:hover': { textDecoration: 'underline' },
              }}
            >
              {display(row.name)}
            </Typography>
          ) : (
            <Typography variant="body2">{display(row.name)}</Typography>
          ),
      },
      {
        id: 'mobile',
        label: 'Mobile',
        width: 150,
        filter: (
          <FilterCell>
            <FilterInput
              value={draft.mobile || ''}
              onChange={setDraftField('mobile')}
              onSearch={search}
              placeholder="Mobile"
            />
          </FilterCell>
        ),
        render: (row) => (
          <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {maskMobile(row.mobile, canShowMobile)}
          </Typography>
        ),
      },
      {
        id: 'empCode',
        label: 'Emp Code',
        width: 130,
        filter: (
          <FilterCell>
            <FilterInput
              value={draft.empCode || ''}
              onChange={setDraftField('empCode')}
              onSearch={search}
              placeholder="Emp"
            />
          </FilterCell>
        ),
        render: (row) => display(row.empCode),
      },
      {
        id: 'state',
        label: 'State',
        width: 140,
        filter: (
          <FilterCell>
            <TextField
              select
              size="small"
              fullWidth
              value={draft.state || ''}
              onChange={(e) => {
                const state = e.target.value;
                setDraft((prev) => ({ ...prev, state }));
                setApplied((prev) => ({ ...prev, state }));
                setPage(1);
              }}
              SelectProps={{
                displayEmpty: true,
                MenuProps: { PaperProps: { sx: { maxHeight: 320 } } },
              }}
              sx={pillSelectSx}
            >
              <MenuItem value="">All</MenuItem>
              {DEPOSIT_STATES.map((state) => (
                <MenuItem key={state} value={state}>
                  {state}
                </MenuItem>
              ))}
            </TextField>
          </FilterCell>
        ),
        render: (row) => display(row.state),
      },
      {
        id: 'clientName',
        label: 'Client',
        render: (row) =>
          row.clientName ? (
            <Chip
              size="small"
              label={row.clientName}
              sx={{
                height: 22,
                fontWeight: 700,
                fontSize: 11,
                bgcolor: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.16)',
              }}
            />
          ) : (
            <Typography variant="body2" color="text.secondary">
              —
            </Typography>
          ),
      },
      {
        id: 'createdOn',
        label: 'Created On',
        render: (row) => <DateTimeCell value={row.createdOn} />,
      },
      {
        id: 'activeUser',
        label: 'Last Active',
        render: (row) => <DateTimeCell value={row.activeUser} />,
      },
      {
        id: 'played',
        label: 'Played',
        width: 130,
        filter: (
          <FilterCell>
            <TextField
              select
              size="small"
              fullWidth
              value={draft.played || []}
              onChange={(e) => {
                const raw = e.target.value;
                const played = typeof raw === 'string' ? raw.split(',').filter(Boolean) : raw;
                setDraft((prev) => ({ ...prev, played }));
                setApplied((prev) => ({ ...prev, played }));
                setPage(1);
              }}
              SelectProps={{
                multiple: true,
                displayEmpty: true,
                renderValue: (selected) => {
                  const list = selected as string[];
                  return list.length ? list.join(', ') : 'All';
                },
              }}
              sx={pillSelectSx}
            >
              {PLAYED_OPTIONS.map((opt) => (
                <MenuItem key={opt} value={opt}>
                  {opt}
                </MenuItem>
              ))}
            </TextField>
          </FilterCell>
        ),
        render: (row) =>
          row.played.length ? (
            <Stack direction="row" spacing={0.4} justifyContent="center" flexWrap="wrap" useFlexGap>
              {row.played.map((item) => {
                const tone = PLAYED_CHIP_SX[item] || {
                  bgcolor: 'rgba(255,255,255,0.08)',
                  color: '#e8e8ea',
                  border: '1px solid rgba(255,255,255,0.18)',
                };
                return (
                  <Box
                    key={item}
                    component="span"
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: 22,
                      height: 22,
                      px: 0.6,
                      borderRadius: '999px',
                      fontSize: 11,
                      fontWeight: 800,
                      lineHeight: 1,
                      ...tone,
                    }}
                  >
                    {item}
                  </Box>
                );
              })}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              —
            </Typography>
          ),
      },
      {
        id: 'totalDeposit',
        label: 'Total Deposit',
        render: (row) => <AmountCell value={row.totalDeposit} />,
      },
      {
        id: 'totalWithdrawal',
        label: 'Total Withdrawal',
        render: (row) => <AmountCell value={row.totalWithdrawal} />,
      },
      {
        id: 'pnl',
        label: (
          <Stack direction="row" alignItems="center" justifyContent="center" spacing={0}>
            <span>PnL</span>
            <SortButtons
              field="pnl"
              sortBy={applied.sortBy}
              sortOrder={applied.sortOrder}
              onSort={handleSort}
            />
          </Stack>
        ),
        render: (row) => <AmountCell value={row.pnl} />,
      },
      {
        id: 'eligibility',
        label: 'Eligibility',
        render: (row) => {
          const label = formatEligibilityLabel(row.eligibilityReason);
          if (!label) {
            return (
              <Typography variant="body2" color="text.secondary">
                —
              </Typography>
            );
          }
          return (
            <Chip
              size="small"
              label={label}
              sx={{
                height: 24,
                fontWeight: 800,
                fontSize: 11,
                letterSpacing: 0.2,
                color: '#1a1200',
                bgcolor: '#f1a144',
                border: '1px solid rgba(0,0,0,0.12)',
                '& .MuiChip-label': { px: 1 },
              }}
            />
          );
        },
      },
    ],
    [
      page,
      itemsPerPage,
      draft,
      applied.sortBy,
      applied.sortOrder,
      canOpenUserReport,
      canShowMobile,
      handleSort,
      navigate,
      search,
      setDraftField,
    ],
  );

  return (
    <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 0, minHeight: 0 }}>
      <CollapsibleFilterPanel
        title="Gateway Eligible Users"
        summary={filterSummary}
        defaultOpen={false}
        contentSx={{ py: 1.25 }}
        headerActions={
          <Stack direction="row" alignItems="center" spacing={0.75} onClick={(e) => e.stopPropagation()}>
            <Button
              size="small"
              startIcon={<ArrowBackIcon sx={{ fontSize: 16 }} />}
              onClick={() => navigate('/users')}
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                py: 0.25,
                px: 1,
                minWidth: 0,
                color: 'text.secondary',
              }}
            >
              Users
            </Button>
            <Chip
              size="small"
              label={`${total.toLocaleString('en-IN')} users`}
              sx={{
                height: 24,
                fontWeight: 700,
                color: '#c77a18',
                bgcolor: 'rgba(241,161,68,0.12)',
                border: '1px solid rgba(241,161,68,0.35)',
              }}
            />
            <Button
              size="small"
              variant="outlined"
              startIcon={
                loading ? (
                  <CircularProgress size={12} color="inherit" />
                ) : (
                  <RefreshIcon sx={{ fontSize: 16 }} />
                )
              }
              disabled={loading}
              onClick={() => void load()}
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                py: 0.25,
                px: 1,
                minWidth: 0,
                color: '#c77a18',
                borderColor: '#f1a144',
                bgcolor: 'rgba(241,161,68,0.10)',
                '&:hover': {
                  borderColor: '#e09030',
                  bgcolor: 'rgba(241,161,68,0.2)',
                },
              }}
            >
              Refresh
            </Button>
          </Stack>
        }
      >
        <Stack
          direction="row"
          spacing={1.25}
          alignItems="center"
          flexWrap="nowrap"
          sx={{ width: 'fit-content', maxWidth: '100%' }}
        >
          <TextField
            select
            label="Items Per Page"
            size="small"
            value={String(itemsPerPage)}
            onChange={(e) => {
              setItemsPerPage(Number(e.target.value) || 20);
              setPage(1);
            }}
            sx={fieldSx}
          >
            {PAGE_SIZE_OPTIONS.map((n) => (
              <MenuItem key={n} value={n}>
                {n}
              </MenuItem>
            ))}
          </TextField>
          <Button sx={orangeBtnSx} onClick={search} disabled={loading}>
            Search
          </Button>
          <Button size="small" onClick={clearFilters} sx={secondaryBtnSx}>
            Clear
          </Button>
        </Stack>
      </CollapsibleFilterPanel>

      <TablePanel
        footer={
          <>
            <Typography variant="body2" color="text.secondary">
              Total: {total.toLocaleString('en-IN')}
            </Typography>
            <Pagination
              count={totalPages}
              page={page}
              onChange={(_e, p) => setPage(p)}
              color="primary"
              size="medium"
              disabled={loading}
            />
          </>
        }
      >
        <CommonTable
          columns={columns}
          rows={rows}
          loading={loading}
          emptyMessage="No gateway eligible users found"
          getRowKey={(row, index) => row._id || `${row.mobile}-${index}`}
          stickyHeader
          minWidth={1560}
          maxHeight="100%"
        />
      </TablePanel>
    </Box>
  );
}
