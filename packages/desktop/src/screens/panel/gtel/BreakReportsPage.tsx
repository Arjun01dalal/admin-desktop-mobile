/**
 * Break History / Summary — admin BreakReportsPage parity.
 * Visible to non-caller roles (from Gtel Dashboard buttons).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Pagination,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { toast } from 'react-toastify';
import {
  OFFICE_LOCATIONS,
  buildBreakDashboardScope,
  displayBreak,
  formatBreakDuration,
  formatBreakWhen,
  isBreakRowInDashboardScope,
} from '@astro/shared';
import { secureApi } from '@/api/secureClient';
import { CommonTable, type CommonTableColumn } from '@/components/CommonTable';
import { PanelAccessDenied } from '@/components/PanelAccessDenied';
import { fieldSx } from '@/screens/panel/transactions/shared';
import { todayIST } from '@/utils/dates';
import { useGtelAuth } from './useGtelAuth';
import { fetchBreakHistory, fetchBreakSummary } from './breakApi';

type Tab = 'history' | 'summary';

const PAGE_SIZES = [10, 20, 50, 100];

export function BreakReportsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    isCaller,
    canShowGtelDashboard,
    roleId,
    loginUserId,
    loginEmpCode,
    admin,
  } = useGtelAuth();

  const tabParam = searchParams.get('tab');
  const initialTab: Tab = tabParam === 'summary' ? 'summary' : 'history';

  const [tab, setTab] = useState<Tab>(initialTab);
  const [startDate, setStartDate] = useState(() => searchParams.get('from') || todayIST());
  const [endDate, setEndDate] = useState(() => searchParams.get('to') || todayIST());
  const [subAdminId, setSubAdminId] = useState(() => searchParams.get('subAdminId') || '');
  const [empCode, setEmpCode] = useState(() => searchParams.get('empCode') || '');
  const [location, setLocation] = useState(() => searchParams.get('officeLocation') || '');
  const [pageNo, setPageNo] = useState(() => {
    const n = Number(searchParams.get('pageNo') || 1);
    return Number.isFinite(n) && n > 0 ? n : 1;
  });
  const [itemPerPage, setItemPerPage] = useState(() => {
    const n = Number(searchParams.get('itemPerPage') || 20);
    return Number.isFinite(n) && n > 0 ? n : 20;
  });
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const loginNames = useMemo(
    () =>
      [admin?.name, (admin as { realName?: string } | null)?.realName, admin?.chatName]
        .map((n) => String(n || '').trim())
        .filter(Boolean),
    [admin],
  );

  useEffect(() => {
    if (isCaller) navigate('/gtel-calls', { replace: true });
  }, [isCaller, navigate]);

  useEffect(() => {
    setTab(tabParam === 'summary' ? 'summary' : 'history');
  }, [tabParam]);

  const syncQuery = useCallback(
    (nextTab: Tab) => {
      const params = new URLSearchParams();
      params.set('tab', nextTab);
      if (startDate) params.set('from', startDate);
      if (endDate) params.set('to', endDate);
      if (subAdminId.trim()) params.set('subAdminId', subAdminId.trim());
      if (empCode.trim()) params.set('empCode', empCode.trim());
      if (location.trim()) params.set('officeLocation', location.trim());
      params.set('pageNo', String(pageNo));
      params.set('itemPerPage', String(itemPerPage));
      setSearchParams(params, { replace: true });
    },
    [startDate, endDate, subAdminId, empCode, location, pageNo, itemPerPage, setSearchParams],
  );

  const loadList = useCallback(async () => {
    if (isCaller) return;
    setLoading(true);
    try {
      const API_PAGE_SIZE = 500;
      const baseQuery = {
        subAdminId: subAdminId.trim(),
        empCode: empCode.trim(),
        officeLocation: location.trim(),
        startDate,
        endDate,
        pageNo: 1,
        itemPerPage: API_PAGE_SIZE,
      };

      const fetchPage = (page: number) =>
        tab === 'history'
          ? fetchBreakHistory({ ...baseQuery, pageNo: page })
          : fetchBreakSummary({ ...baseQuery, pageNo: page });

      const [byRoleRes, first] = await Promise.all([
        secureApi<{ byRole?: unknown }>('caller.subadminsByRole', { filter: {} }),
        fetchPage(1),
      ]);

      const scope = buildBreakDashboardScope({
        byRole: byRoleRes.ok ? byRoleRes.data?.byRole : [],
        empCodeFilter: empCode.trim(),
        roleId,
        userId: loginUserId,
        loginEmpCode,
        loginNames,
        userRoles: (admin as { roles?: unknown } | null)?.roles,
      });

      let fullList: Record<string, unknown>[] = [...first.items];
      const apiTotal = Number(first.total) || fullList.length;
      const apiPages = Math.max(
        1,
        Number(first.totalPages) || Math.ceil(apiTotal / API_PAGE_SIZE) || 1,
      );

      if (apiPages > 1 && fullList.length < apiTotal) {
        const rest = await Promise.all(
          Array.from({ length: apiPages - 1 }, (_, i) => fetchPage(i + 2)),
        );
        rest.forEach((pageResult) => {
          fullList = fullList.concat(pageResult.items);
        });
      }

      const scoped = fullList.filter((row) => isBreakRowInDashboardScope(row, scope));
      const totalCount = scoped.length;
      const pages = Math.max(1, Math.ceil(totalCount / itemPerPage) || 1);
      const safePage = Math.min(Math.max(1, pageNo), pages);
      const start = (safePage - 1) * itemPerPage;
      setRows(scoped.slice(start, start + itemPerPage));
      setTotal(totalCount);
      setTotalPages(pages);
      if (safePage !== pageNo) setPageNo(safePage);
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message || '')
          : '';
      toast.error(message || 'Break report load fail');
      setRows([]);
      setTotalPages(1);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [
    isCaller,
    tab,
    subAdminId,
    empCode,
    location,
    startDate,
    endDate,
    pageNo,
    itemPerPage,
    roleId,
    loginUserId,
    loginEmpCode,
    loginNames,
    admin,
  ]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const applyFilters = () => {
    syncQuery(tab);
    if (pageNo !== 1) setPageNo(1);
    else void loadList();
  };

  const switchTab = (_: unknown, next: Tab | null) => {
    if (!next) return;
    setTab(next);
    setPageNo(1);
    syncQuery(next);
  };

  const historyColumns = useMemo<CommonTableColumn<Record<string, unknown>>[]>(
    () => [
      {
        id: '#',
        label: '#',
        render: (_r, i) => (pageNo - 1) * itemPerPage + i + 1,
      },
      {
        id: 'name',
        label: 'Name',
        render: (r) => displayBreak(r.name, r.subAdminName),
      },
      { id: 'realName', label: 'Real Name', render: (r) => displayBreak(r.realName) },
      {
        id: 'subAdminId',
        label: 'SubAdmin Id',
        render: (r) => displayBreak(r.subAdminId, r._id),
      },
      {
        id: 'empCode',
        label: 'Emp Code',
        render: (r) => displayBreak(r.empCode, r.emp_code),
      },
      {
        id: 'location',
        label: 'Location',
        render: (r) => displayBreak(r.officeLocation, r.location, r.office),
      },
      {
        id: 'start',
        label: 'Start',
        render: (r) =>
          formatBreakWhen(r.startTime || r.startedAt || r.breakStart || r.startDate),
      },
      {
        id: 'end',
        label: 'End',
        render: (r) => formatBreakWhen(r.endTime || r.endedAt || r.breakEnd || r.endDate),
      },
      {
        id: 'duration',
        label: 'Duration',
        render: (r) =>
          formatBreakDuration(
            r.duration ?? r.durationSeconds ?? r.totalSeconds ?? r.breakDuration,
          ),
      },
      {
        id: 'onBreak',
        label: 'On Break',
        render: (r) => {
          const on = Boolean(r.onBreak ?? r.isOnBreak ?? r.inBreak);
          return (
            <Chip
              size="small"
              label={on ? 'Yes' : 'No'}
              color={on ? 'warning' : 'default'}
              sx={{ fontWeight: 700 }}
            />
          );
        },
      },
      {
        id: 'status',
        label: 'Status',
        render: (r) =>
          displayBreak(
            r.status,
            r.breakStatus,
            r.endTime || r.endedAt ? 'ENDED' : 'ACTIVE',
          ),
      },
    ],
    [itemPerPage, pageNo],
  );

  const summaryColumns = useMemo<CommonTableColumn<Record<string, unknown>>[]>(
    () => [
      {
        id: '#',
        label: '#',
        render: (_r, i) => (pageNo - 1) * itemPerPage + i + 1,
      },
      {
        id: 'name',
        label: 'Name',
        render: (r) => displayBreak(r.name, r.subAdminName),
      },
      { id: 'realName', label: 'Real Name', render: (r) => displayBreak(r.realName) },
      {
        id: 'subAdminId',
        label: 'SubAdmin Id',
        render: (r) => displayBreak(r.subAdminId, r._id),
      },
      {
        id: 'empCode',
        label: 'Emp Code',
        render: (r) => displayBreak(r.empCode, r.emp_code),
      },
      {
        id: 'location',
        label: 'Location',
        render: (r) => displayBreak(r.officeLocation, r.location, r.office),
      },
      {
        id: 'totalBreak',
        label: 'Total Break',
        render: (r) =>
          formatBreakDuration(
            r.totalDurationSeconds ??
              r.totalBreakTime ??
              r.totalDuration ??
              r.totalSeconds ??
              r.duration ??
              r.breakDuration,
          ),
      },
      {
        id: 'totalMin',
        label: 'Total Duration (min)',
        render: (r) => {
          const sec = Number(r.totalDurationSeconds ?? r.totalSeconds);
          if (!Number.isFinite(sec)) return '—';
          const mins = sec / 60;
          return Number.isInteger(mins) ? String(mins) : mins.toFixed(1);
        },
      },
      {
        id: 'sessions',
        label: 'Sessions',
        render: (r) => displayBreak(r.breakCount, r.sessionCount, r.count, r.totalBreaks),
      },
      {
        id: 'onBreak',
        label: 'On Break',
        render: (r) => {
          const on = Boolean(r.onBreak ?? r.isOnBreak ?? r.inBreak);
          return (
            <Chip
              size="small"
              label={on ? 'Yes' : 'No'}
              color={on ? 'warning' : 'default'}
              sx={{ fontWeight: 700 }}
            />
          );
        },
      },
      {
        id: 'currentStart',
        label: 'Current Break Start',
        render: (r) =>
          formatBreakWhen(
            r.currentBreakStartTime ||
              r.currentBreakStartedAt ||
              r.breakStartedAt ||
              r.startedAt,
          ),
      },
    ],
    [itemPerPage, pageNo],
  );

  if (isCaller || !canShowGtelDashboard) {
    return <PanelAccessDenied title="Break Reports" />;
  }

  return (
    <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1.5, minHeight: 0 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
        <Box>
          <Typography variant="h5" fontWeight={900}>
            {tab === 'history' ? 'Break History' : 'Break Summary'}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Caller break sessions and totals (IST dates).
          </Typography>
        </Box>
        <Button
          variant="outlined"
          size="small"
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/gtel-caller-dashboard')}
          sx={{ textTransform: 'none', fontWeight: 700 }}
        >
          Back to Dashboard
        </Button>
      </Stack>

      <Paper variant="outlined" sx={{ p: 1.5 }}>
        <Stack spacing={1.5}>
          <ToggleButtonGroup exclusive size="small" value={tab} onChange={switchTab}>
            <ToggleButton value="history" sx={{ textTransform: 'none', fontWeight: 700, px: 2 }}>
              History
            </ToggleButton>
            <ToggleButton value="summary" sx={{ textTransform: 'none', fontWeight: 700, px: 2 }}>
              Summary
            </ToggleButton>
          </ToggleButtonGroup>

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
            <TextField
              label="Start Date"
              type="date"
              size="small"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
              sx={{ ...fieldSx, width: 160 }}
            />
            <TextField
              label="End Date"
              type="date"
              size="small"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
              sx={{ ...fieldSx, width: 160 }}
            />
            <TextField
              label="SubAdmin Id"
              size="small"
              value={subAdminId}
              onChange={(e) => setSubAdminId(e.target.value)}
              sx={{ ...fieldSx, width: 160 }}
            />
            <TextField
              label="Emp Code"
              size="small"
              value={empCode}
              onChange={(e) => setEmpCode(e.target.value)}
              sx={{ ...fieldSx, width: 140 }}
            />
            <TextField
              select
              label="Office Location"
              size="small"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              sx={{ ...fieldSx, width: 160 }}
            >
              <MenuItem value="">All locations</MenuItem>
              {OFFICE_LOCATIONS.map((loc) => (
                <MenuItem key={loc} value={loc}>
                  {loc}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Per page"
              size="small"
              value={itemPerPage}
              onChange={(e) => {
                setItemPerPage(Number(e.target.value) || 20);
                setPageNo(1);
              }}
              sx={{ ...fieldSx, width: 110 }}
            >
              {PAGE_SIZES.map((n) => (
                <MenuItem key={n} value={n}>
                  {n}
                </MenuItem>
              ))}
            </TextField>
            <Button
              variant="contained"
              disabled={loading}
              onClick={applyFilters}
              sx={{ textTransform: 'none', fontWeight: 800, height: 40 }}
            >
              {loading ? 'Loading…' : 'Search'}
            </Button>
          </Stack>

          <Typography variant="body2" color="text.secondary">
            {tab === 'history' ? 'Sessions' : 'Callers'}: <b>{total}</b>
            {totalPages > 1 ? (
              <>
                {' '}
                · Page <b>{pageNo}</b> / <b>{totalPages}</b> (showing {rows.length})
              </>
            ) : null}
          </Typography>
        </Stack>
      </Paper>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress size={32} />
        </Box>
      ) : (
        <CommonTable
          columns={tab === 'history' ? historyColumns : summaryColumns}
          rows={rows}
          getRowKey={(r, i) => String(r._id || r.breakId || r.subAdminId || r.empCode || i)}
          emptyMessage="No break records found."
        />
      )}

      {total > itemPerPage || totalPages > 1 ? (
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <Pagination
            count={Math.max(totalPages, Math.ceil(total / itemPerPage) || 1)}
            page={pageNo}
            onChange={(_, page) => setPageNo(page)}
            color="secondary"
            size="small"
            showFirstButton
            showLastButton
          />
        </Box>
      ) : null}
    </Box>
  );
}
