/**
 * Deposit → Read Notifications — admin AppNotifications parity.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Pagination,
  Paper,
  Stack,
  Typography,
  useTheme,
} from '@mui/material';
import { toast } from 'react-toastify';
import {
  APP_NOTIF_ITEMS_PER_PAGE,
  APP_NOTIF_SOURCE_FILTER_OPTIONS,
  Permissions,
  buildGatewayBreakdownRows,
  parseAppNotificationsResponse,
  parseDistinctMidOptions,
  uniqSorted,
  withSelectedOption,
  type AppNotificationItem,
  type AppNotificationSummaryField,
  type GatewayWiseRow,
} from '@astro/shared';
import { secureApi } from '@/api/secureClient';
import { hasPermission } from '@/auth/permissions';
import { CommonTable } from '@/components/CommonTable';
import { PanelAccessDenied } from '@/components/PanelAccessDenied';
import { todayIST } from '@/utils/dates';
import { getSuccessRowSx } from './appNotifications/cells';
import { FiltersToolbar } from './appNotifications/FiltersToolbar';
import { GatewayBreakdown } from './appNotifications/GatewayBreakdown';
import { useAppNotificationsColumns } from './appNotifications/useAppNotificationsColumns';

type NavState = { startDate?: string; endDate?: string };
type FilterOverrides = Partial<{ source: string; gatewayName: string; mid: string }>;

export function AppNotificationsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isLight = theme.palette.mode === 'light';
  const navState = (location.state || {}) as NavState;
  const canAccess = hasPermission(Permissions.show_payment_notification_list);
  const fetchGenRef = useRef(0);

  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<AppNotificationItem[]>([]);
  const [pageNo, setPageNo] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(APP_NOTIF_ITEMS_PER_PAGE);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [summaryFields, setSummaryFields] = useState<AppNotificationSummaryField[]>([]);
  const [gatewayWise, setGatewayWise] = useState<GatewayWiseRow[]>([]);
  const [fromDate, setFromDate] = useState(navState.startDate || todayIST());
  const [toDate, setToDate] = useState(navState.endDate || todayIST());
  const [source, setSource] = useState('');
  const [gatewayName, setGatewayName] = useState('');
  const [mid, setMid] = useState('');
  const [midOptions, setMidOptions] = useState<string[]>([]);
  const [gatewayOptions, setGatewayOptions] = useState<string[]>([]);

  const fetchDistinctMids = useCallback(async () => {
    const res = await secureApi('depositProviders.distinctMids', {});
    if (!res.ok) {
      setMidOptions([]);
      return;
    }
    setMidOptions(parseDistinctMidOptions(res.data));
  }, []);

  const fetchNotifications = useCallback(
    async (page: number, overrides?: FilterOverrides) => {
      if (!fromDate || !toDate) {
        toast.error('Please select start and end date');
        return;
      }
      const nextSource = overrides?.source ?? source;
      const nextGateway = overrides?.gatewayName ?? gatewayName;
      const nextMid = overrides?.mid ?? mid;
      const gen = ++fetchGenRef.current;
      setLoading(true);
      try {
        const filter: Record<string, string> = {};
        if (nextSource.trim()) filter.source = nextSource.trim();
        if (nextGateway.trim()) filter.gatewayName = nextGateway.trim();
        if (nextMid.trim()) filter.mid = nextMid.trim();

        const res = await secureApi('deposits.appNotifications', {
          pageNo: page,
          itemsPerPage,
          startDate: fromDate,
          endDate: toDate,
          filter,
        });
        if (gen !== fetchGenRef.current) return;
        if (!res.ok) {
          setItems([]);
          setGatewayWise([]);
          setSummaryFields([]);
          setTotal(0);
          setTotalPages(1);
          toast.error(res.message || 'Failed to load notifications');
          return;
        }

        const parsed = parseAppNotificationsResponse(res.data);
        setItems(parsed.items);
        setGatewayWise(parsed.gatewayWise);
        setGatewayOptions((prev) =>
          uniqSorted([
            ...prev,
            ...parsed.gatewayWise.map((row) => String(row?.gatewayName ?? '').trim()),
          ]),
        );
        setSummaryFields(parsed.summaryFields);
        setTotalPages(parsed.totalPages);
        setTotal(parsed.total);
        setPageNo(page);
      } finally {
        if (gen === fetchGenRef.current) setLoading(false);
      }
    },
    [fromDate, toDate, source, gatewayName, mid, itemsPerPage],
  );

  useEffect(() => {
    void fetchDistinctMids();
    void fetchNotifications(1);
    return () => {
      fetchGenRef.current += 1;
    };
    // Mount only — Search / filters re-fetch explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const gatewaySelectOptions = useMemo(
    () => withSelectedOption(gatewayOptions, gatewayName),
    [gatewayOptions, gatewayName],
  );
  const midSelectOptions = useMemo(
    () => withSelectedOption(midOptions, mid),
    [midOptions, mid],
  );
  const sourceSelectOptions = useMemo(
    () => withSelectedOption([...APP_NOTIF_SOURCE_FILTER_OPTIONS], source),
    [source],
  );
  const gatewayBreakdownRows = useMemo(
    () => buildGatewayBreakdownRows(gatewayWise),
    [gatewayWise],
  );
  const columns = useAppNotificationsColumns({ items, pageNo, itemsPerPage, isLight });
  const getRowSx = useCallback(
    (row: AppNotificationItem) => getSuccessRowSx(row, isLight),
    [isLight],
  );

  if (!canAccess) {
    return <PanelAccessDenied title="Read Notifications" />;
  }

  return (
    <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1.5, minHeight: 0 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
        <Box>
          <Stack direction="row" alignItems="center" gap={1}>
            <NotificationsActiveOutlinedIcon color="warning" />
            <Typography variant="h5" fontWeight={900}>
              Read Notifications
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            Review notification history by date and source
          </Typography>
        </Box>
        <Button
          variant="outlined"
          size="small"
          startIcon={<ArrowBackIcon />}
          onClick={() =>
            navigate('/deposit', {
              state: { startDate: fromDate, endDate: toDate },
            })
          }
          sx={{ textTransform: 'none', fontWeight: 700 }}
        >
          Back to Deposit
        </Button>
      </Stack>

      <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
        <Chip label={`Total: ${total}`} sx={{ fontWeight: 700 }} />
        <Chip label={`Page: ${pageNo}/${totalPages}`} variant="outlined" />
        {summaryFields.map((field) => (
          <Chip
            key={field.key}
            label={`${field.label}: ${field.value}`}
            variant="outlined"
            size="small"
          />
        ))}
      </Stack>

      <FiltersToolbar
        fromDate={fromDate}
        toDate={toDate}
        source={source}
        gatewayName={gatewayName}
        mid={mid}
        itemsPerPage={itemsPerPage}
        loading={loading}
        sourceOptions={sourceSelectOptions}
        gatewayOptions={gatewaySelectOptions}
        midOptions={midSelectOptions}
        onFromDateChange={setFromDate}
        onToDateChange={setToDate}
        onSourceChange={setSource}
        onGatewayChange={setGatewayName}
        onMidChange={setMid}
        onItemsPerPageChange={(n) => {
          setItemsPerPage(n);
          setPageNo(1);
        }}
        onSearch={() => void fetchNotifications(1)}
      />

      <GatewayBreakdown
        rows={gatewayBreakdownRows}
        gatewayName={gatewayName}
        mid={mid}
        isLight={isLight}
        onSelectGateway={(next) => {
          setGatewayName(next);
          setMid('');
          void fetchNotifications(1, { gatewayName: next, mid: '' });
        }}
        onSelectMid={(nextGateway, nextMid) => {
          setGatewayName(nextGateway);
          setMid(nextMid);
          void fetchNotifications(1, { gatewayName: nextGateway, mid: nextMid });
        }}
        onClearFilters={() => {
          setGatewayName('');
          setMid('');
          void fetchNotifications(1, { gatewayName: '', mid: '' });
        }}
      />

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6, gap: 1, alignItems: 'center' }}>
          <CircularProgress size={28} />
          <Typography color="text.secondary">Loading notifications…</Typography>
        </Box>
      ) : items.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <NotificationsNoneOutlinedIcon sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }} />
          <Typography fontWeight={800}>No notifications found</Typography>
          <Typography variant="body2" color="text.secondary">
            Try a different date range or source, then search again.
          </Typography>
        </Paper>
      ) : (
        <CommonTable
          columns={columns}
          rows={items}
          getRowKey={(row, i) => String(row._id || `${row.date}-${row.time}-${i}`)}
          getRowSx={getRowSx}
          emptyMessage="No notifications found"
        />
      )}

      {totalPages > 1 ? (
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <Pagination
            count={totalPages}
            page={pageNo}
            color="primary"
            size="small"
            disabled={loading}
            onChange={(_e, page) => void fetchNotifications(page)}
          />
        </Box>
      ) : null}
    </Box>
  );
}
