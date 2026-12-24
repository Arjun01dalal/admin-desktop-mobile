/**
 * Web Registered Users — opened from Dashboard KPI
 * "Total Registered Users Web Today". POST /User/web-registered-users
 */
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import RefreshIcon from '@mui/icons-material/Refresh';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Pagination,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  WEB_REGISTERED_USERS_DEFAULT_PAGE_SIZE,
  buildWebRegisteredUsersPayload,
  emptyWebRegisteredUsersFilters,
  formatWebRegisteredAmount,
  parseWebRegisteredUsersResponse,
  type WebRegisteredUser,
  type WebRegisteredUsersFilters,
} from '@astro/shared';
import { CLIENT_NAMES } from '@/constants/clientNames';
import { CollapsibleFilterPanel } from '@/components/CollapsibleFilterPanel';
import { CommonTable, type CommonTableColumn } from '@/components/CommonTable';
import { TablePanel } from '@/components/TablePanel';
import { hasPermission } from '@/auth/permissions';
import { formatDisplayDate, formatDisplayTime, todayIST } from '@/utils/dates';
import { display, maskMobile, useReportQuery } from '@/screens/panel/shared';
import { DEPOSIT_STATES, PLAY_IN_OPTIONS } from '@/screens/panel/newRegisters/constants';
import { FilterInput } from '@/screens/panel/users/FilterControls';
import { ITEMS_PER_PAGE_OPTIONS } from '@/utils/pagination';

const fieldSx = {
  width: 150,
  maxWidth: 150,
  flex: '0 0 150px',
  '& .MuiInputBase-root': { width: 150 },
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
  const time = formatDisplayTime(raw);
  return (
    <Typography variant="body2" fontWeight={600} sx={{ whiteSpace: 'nowrap' }}>
      {date || raw}
      {time ? ` · ${time}` : ''}
    </Typography>
  );
}

function readNavDates(state: unknown): { startDate: string; endDate: string } {
  const rec = state && typeof state === 'object' ? (state as Record<string, unknown>) : {};
  const startDate = typeof rec.startDate === 'string' && rec.startDate ? rec.startDate : todayIST();
  const endDate = typeof rec.endDate === 'string' && rec.endDate ? rec.endDate : todayIST();
  return { startDate, endDate };
}

export function WebRegisteredUsersPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialDates = useMemo(() => readNavDates(location.state), [location.state]);
  const canShowMobile = hasPermission('show_mobile');
  const canOpenUserReport = hasPermission('wallet_history');
  const hideContact = hasPermission('contact_visibility_none');

  const [startDate, setStartDate] = useState(initialDates.startDate);
  const [endDate, setEndDate] = useState(initialDates.endDate);
  const [appliedStart, setAppliedStart] = useState(initialDates.startDate);
  const [appliedEnd, setAppliedEnd] = useState(initialDates.endDate);
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(WEB_REGISTERED_USERS_DEFAULT_PAGE_SIZE);
  const [draft, setDraft] = useState<WebRegisteredUsersFilters>(emptyWebRegisteredUsersFilters);
  const [applied, setApplied] = useState<WebRegisteredUsersFilters>(emptyWebRegisteredUsersFilters);

  const buildPayload = useCallback(
    () =>
      buildWebRegisteredUsersPayload({
        startDate: appliedStart,
        endDate: appliedEnd,
        pageNo: page,
        itemsPerPage,
        filter: applied,
      }),
    [applied, appliedEnd, appliedStart, itemsPerPage, page],
  );

  const unpack = useCallback(
    (res: { data?: unknown }) => {
      const parsed = parseWebRegisteredUsersResponse(res.data, {
        pageNo: page,
        itemsPerPage,
      });
      return {
        rows: parsed.items,
        total: parsed.total,
        totalPages: parsed.totalPages,
      };
    },
    [itemsPerPage, page],
  );

  const { rows, total, totalPages, loading, load } = useReportQuery<WebRegisteredUser>({
    action: 'users.webRegisteredUsers',
    buildPayload,
    unpack,
    autoDeps: [page, itemsPerPage, applied, appliedStart, appliedEnd],
    errorMessage: 'Failed to load web registered users',
  });

  const search = useCallback(() => {
    setApplied({ ...draft });
    setAppliedStart(startDate || todayIST());
    setAppliedEnd(endDate || todayIST());
    setPage(1);
  }, [draft, endDate, startDate]);

  const clearFilters = useCallback(() => {
    const next = emptyWebRegisteredUsersFilters();
    setDraft(next);
    setApplied(next);
    setStartDate(initialDates.startDate);
    setEndDate(initialDates.endDate);
    setAppliedStart(initialDates.startDate);
    setAppliedEnd(initialDates.endDate);
    setPage(1);
  }, [initialDates.endDate, initialDates.startDate]);

  const setDraftField = useCallback(
    <K extends keyof WebRegisteredUsersFilters>(key: K, value: WebRegisteredUsersFilters[K]) =>
      setDraft((prev) => ({ ...prev, [key]: value })),
    [],
  );

  const applySelect = useCallback(
    <K extends keyof WebRegisteredUsersFilters>(key: K, value: WebRegisteredUsersFilters[K]) => {
      setDraft((prev) => ({ ...prev, [key]: value }));
      setApplied((prev) => ({ ...prev, [key]: value }));
      setPage(1);
    },
    [],
  );

  const filterSummary = useMemo(() => {
    const bits: string[] = [
      `${appliedStart} → ${appliedEnd}`,
      `${itemsPerPage}/page`,
      `${total.toLocaleString('en-IN')} users`,
    ];
    if (applied.name) bits.push('name');
    if (applied.mobile) bits.push('mobile');
    if (applied.state) bits.push(applied.state);
    if (applied.city) bits.push(applied.city);
    if (applied.clientName) bits.push(applied.clientName);
    if (applied.played) bits.push(`played:${applied.played}`);
    if (applied.blockUser) bits.push('blocked');
    return bits.join(' · ');
  }, [applied, appliedEnd, appliedStart, itemsPerPage, total]);

  const columns = useMemo<CommonTableColumn<WebRegisteredUser>[]>(() => {
    const cols: CommonTableColumn<WebRegisteredUser>[] = [
      {
        id: 'index',
        label: '#',
        width: 48,
        render: (_row, index) => (page - 1) * itemsPerPage + index + 1,
      },
      {
        id: 'name',
        label: 'Name',
        width: 160,
        filter: (
          <FilterCell>
            <FilterInput
              value={draft.name}
              onChange={(value) => setDraftField('name', value)}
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
                fontWeight: 700,
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                '&:hover': { textDecoration: 'underline' },
              }}
            >
              {row.name}
            </Typography>
          ) : (
            display(row.name)
          ),
      },
    ];

    if (!hideContact) {
      cols.push({
        id: 'mobile',
        label: 'Mobile',
        width: 130,
        filter: (
          <FilterCell>
            <FilterInput
              value={draft.mobile}
              onChange={(value) => setDraftField('mobile', value)}
              onSearch={search}
              placeholder="Mobile"
            />
          </FilterCell>
        ),
        render: (row) => maskMobile(row.mobile, canShowMobile),
      });
    }

    cols.push(
      {
        id: 'app',
        label: 'App',
        width: 110,
        filter: (
          <FilterCell>
            <TextField
              select
              size="small"
              fullWidth
              value={draft.clientName}
              onChange={(e) => applySelect('clientName', e.target.value)}
              sx={pillSelectSx}
            >
              <MenuItem value="">All</MenuItem>
              {CLIENT_NAMES.map((name) => (
                <MenuItem key={name} value={name}>
                  {name}
                </MenuItem>
              ))}
            </TextField>
          </FilterCell>
        ),
        render: (row) => display(row.clientName),
      },
      {
        id: 'city',
        label: 'City',
        width: 120,
        filter: (
          <FilterCell>
            <FilterInput
              value={draft.city}
              onChange={(value) => setDraftField('city', value)}
              onSearch={search}
              placeholder="City"
            />
          </FilterCell>
        ),
        render: (row) => display(row.city),
      },
      {
        id: 'state',
        label: 'State',
        width: 150,
        filter: (
          <FilterCell>
            <TextField
              select
              size="small"
              fullWidth
              value={draft.state}
              onChange={(e) => applySelect('state', e.target.value)}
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
        id: 'played',
        label: 'Played',
        width: 90,
        filter: (
          <FilterCell>
            <TextField
              select
              size="small"
              fullWidth
              value={draft.played}
              onChange={(e) => applySelect('played', e.target.value)}
              sx={pillSelectSx}
            >
              <MenuItem value="">All</MenuItem>
              {PLAY_IN_OPTIONS.map((code) => (
                <MenuItem key={code} value={code}>
                  {code}
                </MenuItem>
              ))}
            </TextField>
          </FilterCell>
        ),
        render: (row) =>
          row.played ? (
            <Chip
              size="small"
              label={row.played}
              sx={{
                height: 22,
                fontWeight: 800,
                fontSize: 11,
                color: '#4fc3f7',
                bgcolor: 'rgba(79,195,247,0.16)',
                border: '1px solid rgba(79,195,247,0.45)',
              }}
            />
          ) : (
            <Typography variant="body2" color="text.secondary">
              —
            </Typography>
          ),
      },
      {
        id: 'balance',
        label: 'Balance',
        width: 110,
        filter: (
          <FilterCell>
            <Stack direction="row" spacing={0.5}>
              <FilterInput
                compact
                value={draft.min}
                onChange={(value) => setDraftField('min', value)}
                onSearch={search}
                placeholder="Min"
              />
              <FilterInput
                compact
                value={draft.max}
                onChange={(value) => setDraftField('max', value)}
                onSearch={search}
                placeholder="Max"
              />
            </Stack>
          </FilterCell>
        ),
        render: (row) => (
          <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatWebRegisteredAmount(row.balance)}
          </Typography>
        ),
      },
      {
        id: 'bonus',
        label: 'Bonus Balance',
        width: 120,
        render: (row) => (
          <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatWebRegisteredAmount(row.bonusWalletBalance)}
          </Typography>
        ),
      },
      {
        id: 'empCode',
        label: 'Employee Code',
        width: 120,
        render: (row) => display(row.empCode),
      },
      {
        id: 'deviceType',
        label: 'Device Type',
        width: 100,
        render: (row) => display(row.deviceType),
      },
      {
        id: 'created',
        label: 'Created',
        width: 150,
        render: (row) => <DateTimeCell value={row.createdOn} />,
      },
      {
        id: 'lastActivity',
        label: 'Last Activity',
        width: 150,
        render: (row) => <DateTimeCell value={row.activeUser} />,
      },
      {
        id: 'blocked',
        label: 'Blocked',
        width: 90,
        filter: (
          <FilterCell>
            <TextField
              select
              size="small"
              fullWidth
              value={draft.blockUser ? '1' : '0'}
              onChange={(e) => applySelect('blockUser', e.target.value === '1')}
              sx={pillSelectSx}
            >
              <MenuItem value="0">No</MenuItem>
              <MenuItem value="1">Yes</MenuItem>
            </TextField>
          </FilterCell>
        ),
        render: (row) =>
          row.blockUser ? (
            <Chip
              size="small"
              label="Yes"
              sx={{
                height: 22,
                fontWeight: 800,
                fontSize: 11,
                color: '#ef9a9a',
                bgcolor: 'rgba(239,154,154,0.14)',
              }}
            />
          ) : (
            <Typography variant="body2" color="text.secondary">
              No
            </Typography>
          ),
      },
    );

    return cols;
  }, [
    applySelect,
    canOpenUserReport,
    canShowMobile,
    draft,
    hideContact,
    itemsPerPage,
    navigate,
    page,
    search,
    setDraftField,
  ]);

  return (
    <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 0, minHeight: 0 }}>
      <CollapsibleFilterPanel
        title="Registered Users Web Today"
        summary={filterSummary}
        defaultOpen
        contentSx={{ py: 1.25 }}
        headerActions={
          <Stack
            direction="row"
            alignItems="center"
            spacing={0.75}
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              size="small"
              startIcon={<ArrowBackIcon sx={{ fontSize: 16 }} />}
              onClick={() => navigate('/dashboard')}
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                py: 0.25,
                px: 1,
                minWidth: 0,
                color: 'text.secondary',
              }}
            >
              Dashboard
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
          flexWrap="wrap"
          useFlexGap
          sx={{ width: '100%' }}
        >
          <TextField
            type="date"
            label="From Date"
            size="small"
            InputLabelProps={{ shrink: true }}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            sx={fieldSx}
          />
          <TextField
            type="date"
            label="To Date"
            size="small"
            InputLabelProps={{ shrink: true }}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            sx={fieldSx}
          />
          <TextField
            select
            label="Items Per Page"
            size="small"
            value={String(itemsPerPage)}
            onChange={(e) => {
              setItemsPerPage(Number(e.target.value) || WEB_REGISTERED_USERS_DEFAULT_PAGE_SIZE);
              setPage(1);
            }}
            sx={fieldSx}
          >
            {ITEMS_PER_PAGE_OPTIONS.map((n) => (
              <MenuItem key={n} value={n}>
                {n}
              </MenuItem>
            ))}
          </TextField>
          <Button sx={orangeBtnSx} onClick={search} disabled={loading}>
            Apply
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
              Total Users Count: {total.toLocaleString('en-IN')}
            </Typography>
            <Pagination
              count={totalPages}
              page={page}
              onChange={(_e, next) => setPage(next)}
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
          emptyMessage="No web registered users found"
          getRowKey={(row, index) => row._id || `${row.mobile}-${index}`}
          stickyHeader
          minWidth={1480}
          maxHeight="100%"
        />
      </TablePanel>
    </Box>
  );
}
