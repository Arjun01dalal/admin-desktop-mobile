/**
 * Withdrawal Fund — mobile port of desktop WithdrawalFundPage (route
 * /withdrawal-fund), NestedFundTable and WithdrawUserDataPage.
 *
 * Views (drill-down):
 *  report      → total amount + agent chips + Type list (withdrawalFund.report)
 *  types(prov) → providers under a tapped type
 *  mids        → MID list + Upload Sheet (per MID)
 *  withdrawals → docs for agent / MID / match bucket; Upload Sheet when MID context
 *
 * Row detail sheet: "Add Comment" edits the local-only comment field on the row
 * (desktop does not persist it either).
 */
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import {
  appCodeForName,
  bankMatchSummaryFromTypes,
  filterWithdrawalsByMatchStatus,
  formatWithdrawalFundHandledBy,
  formatWithdrawalFundUploadAt,
  hasWithdrawalFundBankSheet,
  matchReasonLabel,
  matchStatusOf,
  matchToneOf,
  parseAgentSummaries,
  peopleFromWithdrawalFundMid,
  statsOfWithdrawalFundMid,
  sumGroupedTotal,
  transformWithdrawData,
  unpackPayload,
  type WithdrawalFundBankSheet,
  type WithdrawalFundDoc,
  type WithdrawalFundMidRow,
  type WithdrawalFundProviderRow,
  type WithdrawalFundTypeGroup,
} from '@astro/shared';
import { colors } from '../../../theme';
import { toDisplayText } from '../../../dashboards/jyotish/jyotishMapping';
import type { DataTableColumn } from '../../../dashboards/ui/DataTable';
import { ScreenFlatList } from '../../../dashboards/ui/ScreenFlatList';
import { secureApi } from '../../../api/client';
import {
  getRoleName,
  getSessionUser,
  hasPermission,
  isSosExemptRole,
} from '../../../auth/permissions';
import { appStorage } from '../../../lib/webShim';
import { formatDisplayDate, formatDisplayTime, todayIST } from '../../../utils/dates';
import { DetailFilterBar } from './DetailFilterBar';
import { EmpCodePieChartModal, type ChartCountRow } from './EmpCodePieChartModal';
import { RowDetailSheet, type SheetAction, type SheetField } from './RowDetailSheet';
import { styles } from './WithdrawalFundScreen.styles';
import { display } from '../../../utils/display';

function CardSeparator() {
  return <View style={styles.cardSeparator} />;
}

/** Current Month Chart — 9608010101 + full_access / dev_full_access. */
const WITHDRAWAL_FUND_CHART_MOBILES = new Set(['9608010101']);

function canShowCurrentMonthChart(
  user: {
    mobile?: string;
    Role_ID?: string;
    Role_Name?: string;
    roleName?: string;
    role?: string;
    roles?: Record<string, string> | unknown;
  } | null,
): boolean {
  const mobile = String(user?.mobile || appStorage.getItem('mobile') || '').trim();
  if (WITHDRAWAL_FUND_CHART_MOBILES.has(mobile)) return true;
  if (isSosExemptRole(user)) return true;

  const role = String(getRoleName(user) || '')
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, '_');
  return (
    role === 'dev_full_access' ||
    role.includes('dev_full_access') ||
    role === 'full_access' ||
    role.endsWith('_full_access')
  );
}

type WithdrawalDoc = WithdrawalFundDoc & {
  city?: string;
  state?: string;
  clientName?: string;
  status?: string;
  createdOn?: string;
  updatedOn?: string;
  transactionId?: string;
  orderId?: string;
  accountNo?: string;
  accountNumber?: string;
  bankName?: string;
  userBankName?: string;
  ifscCode?: string;
  ifsc?: string;
  commissionAmount?: string | number;
  dp_id?: string;
  gatewayName?: string;
  mid?: string | number;
  comment?: string;
};

type MidRow = WithdrawalFundMidRow;
type ProviderRow = WithdrawalFundProviderRow;
type TypeGroup = WithdrawalFundTypeGroup;

type AgentSummary = {
  name: string;
  approvedCount: number;
  lockCount: number;
  totalApprovedAmount: number;
  withdrawals: WithdrawalDoc[];
};

type MidReportSummary = {
  bothInSheetAndDbCount?: number;
  dbButNotInSheetCount?: number;
  sheetButNotInDbCount?: number;
};

type MidReportPayload = {
  summary?: MidReportSummary;
  bothInSheetAndDb?: WithdrawalDoc[];
  dbButNotInSheet?: WithdrawalDoc[];
  sheetButNotInDb?: WithdrawalDoc[];
  [key: string]: unknown;
};

type Bucket = {
  title: string;
  rows: WithdrawalDoc[];
  totalAmount?: number;
  count?: number;
  lockCount?: number;
};

type MidSummaryState = {
  mid: string;
  providerName: string;
  payload: MidReportPayload;
  matched: number;
  dbNotSheet: number;
  sheetNotDb: number;
  bankSheet?: WithdrawalFundBankSheet | null;
  useBankSheet?: boolean;
  /** Full MID docs — match chips filter from this, not the current bucket. */
  allDocs?: WithdrawalDoc[];
} | null;

function formatAmount(value: unknown): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('en-IN');
}

function dt(value: unknown): string {
  if (value == null || value === '') return '—';
  try {
    return `${formatDisplayDate(String(value))} ${formatDisplayTime(String(value))}`;
  } catch {
    return display(value);
  }
}

function istDateTime(utcDate?: string): string {
  if (!utcDate) return '';
  const dateObj = new Date(utcDate);
  if (Number.isNaN(dateObj.getTime())) return '';
  return dateObj.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function providerMids(provider: WithdrawalFundProviderRow | null | undefined): MidRow[] {
  if (!provider) return [];
  if (provider.mids?.length) return provider.mids;
  return (provider.gatewayNames || []).flatMap((g) => g.mids || []);
}

function countEmpCodes(rows: WithdrawalDoc[]): { empCode: string; count: number }[] {
  const map = new Map<string, number>();
  rows.forEach((r) => {
    const code = String(r.empCode || '').trim() || 'Unassigned';
    map.set(code, (map.get(code) || 0) + 1);
  });
  return Array.from(map.entries())
    .map(([empCode, count]) => ({ empCode, count }))
    .sort((a, b) => b.count - a.count);
}

function currentMonthRangeIst(): { start: string; end: string } {
  const end = todayIST();
  const start = `${end.slice(0, 7)}-01`;
  return { start, end };
}

function typeTotal(typeItem: TypeGroup): number {
  return typeItem.providers.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
}

export function WithdrawalFundScreen() {
  // Read once — getSessionUser returns a fresh object each call; using it directly
  // in hook deps retriggers load() every render (infinite API polling).
  const sessionUser = useMemo(
    () =>
      getSessionUser() as {
        serverId?: string | number;
        mobile?: string;
        Role_ID?: string;
        Role_Name?: string;
        roleName?: string;
        role?: string;
        roles?: Record<string, string> | unknown;
      } | null,
    [],
  );
  const canShowMobile = hasPermission('show_mobile');
  const canViewChart = canShowCurrentMonthChart(sessionUser);

  const [draftStart, setDraftStart] = useState(todayIST());
  const [draftEnd, setDraftEnd] = useState(todayIST());
  const [startDate, setStartDate] = useState(todayIST());
  const [endDate, setEndDate] = useState(todayIST());

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [grouped, setGrouped] = useState<unknown>(null);
  const [agentWise, setAgentWise] = useState<AgentSummary[]>([]);
  const [totalAmount, setTotalAmount] = useState(0);
  const genRef = useRef(0);

  // Drill-down navigation state.
  const [view, setView] = useState<'report' | 'providers' | 'mids' | 'withdrawals'>('report');
  const [drillType, setDrillType] = useState<TypeGroup | null>(null);
  const [drillProvider, setDrillProvider] = useState<ProviderRow | null>(null);
  const [bucket, setBucket] = useState<Bucket | null>(null);
  const [row, setRow] = useState<WithdrawalDoc | null>(null);
  // Where "Back" returns from the withdrawals view (report vs mids).
  const [bucketBackView, setBucketBackView] = useState<'report' | 'mids'>('mids');
  // Sheet-comparison summary + payload for the currently opened MID.
  const [midSummary, setMidSummary] = useState<MidSummaryState>(null);

  // Per-MID latestReport cache (mid → payload) + loading state.
  const [midCache, setMidCache] = useState<Record<string, MidReportPayload>>({});
  const [midLoading, setMidLoading] = useState(false);
  const midGenRef = useRef(0);

  // Row actions (desktop WithdrawUserDataPage parity): dialer call + local comment.
  const [commentOpen, setCommentOpen] = useState(false);
  const [commentText, setCommentText] = useState('');

  // Current Month Chart (emp / agent pie).
  const [chartOpen, setChartOpen] = useState(false);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartStart, setChartStart] = useState(() => currentMonthRangeIst().start);
  const [chartEnd, setChartEnd] = useState(() => currentMonthRangeIst().end);
  const [chartEmpRows, setChartEmpRows] = useState<ChartCountRow[]>([]);
  const [chartAgentRows, setChartAgentRows] = useState<ChartCountRow[]>([]);
  const chartGenRef = useRef(0);


  const saveComment = useCallback(() => {
    const trimmed = commentText.trim();
    if (!trimmed) return;
    setRow((prev) => (prev ? { ...prev, comment: trimmed } : prev));
    setBucket((prev) =>
      prev
        ? {
            ...prev,
            rows: prev.rows.map((r) => (r === row ? { ...r, comment: trimmed } : r)),
          }
        : prev,
    );
    setCommentOpen(false);
    Alert.alert('Comment', 'Comment added successfully');
  }, [commentText, row]);

  const types = useMemo(
    () => transformWithdrawData(grouped, { flatMids: true }) as TypeGroup[],
    [grouped],
  );
  const bankMatchSummary = useMemo(() => bankMatchSummaryFromTypes(types), [types]);

  const load = useCallback(async () => {
    const gen = ++genRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await secureApi<unknown>('withdrawalFund.report', {
        startDate: startDate || todayIST(),
        endDate: endDate || todayIST(),
        includeBankMatch: true,
      });
      if (gen !== genRef.current) return;
      if (!res.ok) {
        setError(res.message || 'Failed to load withdrawal fund report');
        setGrouped(null);
        setAgentWise([]);
        setTotalAmount(0);
        return;
      }
      const body = unpackPayload(res.data);
      const g = body.grouped ?? null;
      setGrouped(g);
      setAgentWise(parseAgentSummaries<WithdrawalDoc>(body.agentWiseSummary));
      setTotalAmount(sumGroupedTotal(g));
    } finally {
      if (gen === genRef.current) setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadChartReport = useCallback(async (start: string, end: string) => {
    if (!start || !end) {
      Alert.alert('Chart', 'Select from and to dates');
      return;
    }
    if (start > end) {
      Alert.alert('Chart', 'From date cannot be after To date');
      return;
    }
    const gen = ++chartGenRef.current;
    setChartLoading(true);
    try {
      const res = await secureApi<unknown>('withdrawalFund.report', {
        startDate: start,
        endDate: end,
        includeBankMatch: true,
      });
      if (gen !== chartGenRef.current) return;
      if (!res.ok) {
        Alert.alert('Chart', res.message || 'Failed to load chart data');
        return;
      }
      const body = unpackPayload(res.data);
      const agents = parseAgentSummaries<WithdrawalDoc>(body.agentWiseSummary);
      const agentRows: ChartCountRow[] = agents
        .map((a) => ({ name: a.name, count: a.approvedCount || a.withdrawals.length }))
        .sort((a, b) => b.count - a.count);
      const allDocs = agents.flatMap((a) => a.withdrawals);
      const empRows: ChartCountRow[] = countEmpCodes(allDocs).map((e) => ({
        name: e.empCode,
        count: e.count,
      }));
      setChartAgentRows(agentRows);
      setChartEmpRows(empRows);
    } catch {
      if (gen === chartGenRef.current) {
        Alert.alert('Chart', 'Failed to load chart data');
      }
    } finally {
      if (gen === chartGenRef.current) setChartLoading(false);
    }
  }, []);

  const openCurrentMonthChart = useCallback(() => {
    const { start, end } = currentMonthRangeIst();
    setChartStart(start);
    setChartEnd(end);
    setChartEmpRows([]);
    setChartAgentRows([]);
    setChartOpen(true);
    void loadChartReport(start, end);
  }, [loadChartReport]);

  const loadMidReports = useCallback(
    async (provider: ProviderRow) => {
      const gen = ++midGenRef.current;
      setMidLoading(true);
      try {
        const mids = providerMids(provider);
        // Skip latestReport when bankSheet already carries match counts.
        const results = await Promise.all(
          mids.map(async (m) => {
            if (midCache[m.mid]) return { mid: m.mid, payload: midCache[m.mid] };
            if (hasWithdrawalFundBankSheet(m.bankSheet)) {
              return { mid: m.mid, payload: {} as MidReportPayload };
            }
            try {
              const res = await secureApi<unknown>('withdrawalFund.latestReport', {
                mid: m.mid,
                startDate: startDate || todayIST(),
                endDate: endDate || todayIST(),
              });
              if (!res.ok) return { mid: m.mid, payload: {} as MidReportPayload };
              return { mid: m.mid, payload: unpackPayload(res.data) as MidReportPayload };
            } catch {
              return { mid: m.mid, payload: {} as MidReportPayload };
            }
          }),
        );
        if (gen !== midGenRef.current) return;
        setMidCache((prev) => {
          const next = { ...prev };
          results.forEach((r) => {
            next[r.mid] = r.payload;
          });
          return next;
        });
      } finally {
        if (gen === midGenRef.current) setMidLoading(false);
      }
    },
    [midCache, startDate, endDate],
  );

  const openType = useCallback((typeItem: TypeGroup) => {
    setDrillType(typeItem);
    setView('providers');
  }, []);

  const openProvider = useCallback(
    (provider: ProviderRow) => {
      setDrillProvider(provider);
      setView('mids');
      void loadMidReports(provider);
    },
    [loadMidReports],
  );

  const openBucket = useCallback((b: Bucket) => {
    setBucket(b);
    setRow(null);
    setView('withdrawals');
  }, []);

  // ---------- Withdrawal-doc columns (used for detail sheet fields) ----------
  const wdColumns = useMemo<DataTableColumn<WithdrawalDoc>[]>(
    () => [
      { key: 'idx', label: '#', width: 34, render: (_r, i) => String(i + 1) },
      {
        key: 'accountHolderName',
        label: 'Account Holder',
        width: 140,
        render: (r) => display(r.accountHolderName || r.userName || r.name),
      },
      {
        key: 'amount',
        label: 'Amount',
        width: 100,
        align: 'right',
        render: (r) => formatAmount(r.amount ?? 0),
      },
      {
        key: 'mobile',
        label: 'Mobile',
        width: 120,
        render: (r) =>
          canShowMobile
            ? display(r.mobile ?? r.userMobile)
            : r.mobile || r.userMobile
              ? '**********'
              : '—',
      },
      {
        key: 'clientName',
        label: 'App Code',
        width: 90,
        render: (r) => appCodeForName(r.clientName),
      },
      { key: 'status', label: 'Status', width: 100, render: (r) => display(r.status) },
      { key: 'empCode', label: 'Emp Code', width: 90, render: (r) => display(r.empCode) },
      {
        key: 'accountNo',
        label: 'Account No',
        width: 130,
        render: (r) => display(r.accountNo || r.accountNumber),
      },
      {
        key: 'bankName',
        label: 'Bank Name',
        width: 130,
        render: (r) => display(r.bankName || r.userBankName),
      },
      { key: 'ifsc', label: 'IFSC', width: 120, render: (r) => display(r.ifscCode || r.ifsc) },
      {
        key: 'commissionAmount',
        label: 'Commission Amount',
        width: 120,
        render: (r) => display(r.commissionAmount),
      },
      { key: 'dp_id', label: 'DP ID', width: 110, render: (r) => display(r.dp_id) },
      {
        key: 'matchedReportId',
        label: 'Matched Report Id',
        width: 130,
        render: (r) => display(r.matchedReportId),
      },
      {
        key: 'matchStatus',
        label: 'Match Status',
        width: 100,
        render: (r) => display(matchStatusOf(r) || '—'),
      },
      {
        key: 'matchReason',
        label: 'Reason',
        width: 160,
        render: (r) =>
          matchStatusOf(r) === 'unmatched' ? display(matchReasonLabel(r) || '—') : '—',
      },
      {
        key: 'action',
        label: 'Action',
        width: 150,
        render: (r) => {
          const a = r.action;
          if (!a || typeof a !== 'object') return '—';
          const parts = [
            display(a.name),
            display(a.status),
            a.date ? istDateTime(a.date) : '',
          ].filter((p) => p && p !== '—');
          return parts.length ? parts.join(' · ') : '—';
        },
      },
      {
        key: 'lockBy',
        label: 'Lock By',
        width: 120,
        render: (r) => {
          const lockBy = r.lockBy;
          if (!lockBy) return '—';
          if (typeof lockBy === 'string') return display(lockBy);
          const parts = [
            display(lockBy.name),
            lockBy.date ? istDateTime(lockBy.date) : '',
          ].filter((p) => p && p !== '—');
          return parts.length ? parts.join(' · ') : '—';
        },
      },
      {
        key: 'gatewayName',
        label: 'Given By (Bank)',
        width: 140,
        render: (r) => display(r.gatewayName),
      },
      { key: 'mid', label: 'MID', width: 90, render: (r) => display(r.mid) },
      {
        key: 'transactionId',
        label: 'Transaction ID',
        width: 160,
        render: (r) => display(r.transactionId || r.orderId),
      },
      { key: 'comment', label: 'Comment', width: 150, render: (r) => display(r.comment) },
      {
        key: 'updatedOn',
        label: 'Updated On',
        width: 150,
        render: (r) => dt(r.updatedOn ?? r.createdOn),
      },
    ],
    [canShowMobile],
  );

  const rowActions = useMemo<SheetAction[]>(() => {
    if (!row) return [];
    return [
      {
        label: 'Add Comment',
        tone: 'default',
        onPress: () => {
          setCommentText(String(row.comment || ''));
          setCommentOpen(true);
        },
      },
    ];
  }, [row]);

  const sheetFields = useMemo<SheetField[]>(() => {
    if (!row) return [];
    return wdColumns
      .filter((c) => c.key !== 'idx')
      .map<SheetField>((c) => ({
        label: c.label,
        value: c.render(row, 0),
        multiline: c.key === 'transactionId' || c.key === 'comment' || c.key === 'action',
      }));
  }, [row, wdColumns]);

  const openSheetUpload = useCallback((gateway: string, mid: string) => {
    // Native document picker is NOT in the current binary — importing it hard-crashes.
    // Keep CTA visible; upload stays on desktop until a native rebuild ships ExpoDocumentPicker.
    Alert.alert(
      'Upload Sheet',
      `Sheet upload for ${mid} (${gateway || 'gateway'}) is available on desktop for now.\n\nMobile upload needs a new app install with document picker.`,
    );
  }, []);

  // ---------- Providers view ----------
  if (view === 'providers' && drillType) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity onPress={() => setView('report')}>
          <Text style={styles.backLink}>‹ Back to Withdrawal Fund</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{String(drillType.type).toUpperCase()}</Text>
        <Text style={styles.sub}>
          {startDate} → {endDate} · {drillType.providers.length} providers
        </Text>
        {drillType.providers.length === 0 ? <Text style={styles.hint}>No providers</Text> : null}
        <View style={styles.listStack}>
          {drillType.providers.map((r, index) => (
            <TouchableOpacity
              key={`${r.withdrewalProviderName}-${index}`}
              style={[styles.card, styles.cardGap]}
              activeOpacity={0.75}
              onPress={() => openProvider(r)}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.cardIndex}>#{index + 1}</Text>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {display(r.withdrewalProviderName)}
                </Text>
              </View>
              <View style={styles.cardSplitRow}>
                <Text style={styles.cardSplitLeft}>Amount: {formatAmount(r.totalAmount)}</Text>
                <Text style={styles.cardSplitRight}>MIDs: {providerMids(r).length}</Text>
              </View>
              <Text style={styles.cardHint}>Tap card to see MIDs</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    );
  }

  // ---------- MID list view ----------
  if (view === 'mids' && drillProvider) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={midLoading}
            onRefresh={() => void loadMidReports(drillProvider)}
            tintColor={colors.primary}
          />
        }
      >
        <TouchableOpacity onPress={() => setView('providers')}>
          <Text style={styles.backLink}>‹ Back to Providers</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{display(drillProvider.withdrewalProviderName)}</Text>
        <Text style={styles.sub}>
          {startDate} → {endDate} · {providerMids(drillProvider).length} MIDs
          {midLoading ? ' · loading sheet comparison…' : ''}
        </Text>
        {providerMids(drillProvider).length === 0 && !midLoading ? (
          <Text style={styles.hint}>No MIDs</Text>
        ) : null}
        <View style={styles.listStack}>
          {providerMids(drillProvider).map((m, index) => {
            const payload = midCache[m.mid];
            const midStats = statsOfWithdrawalFundMid(m, payload?.summary);
            const handledBy = formatWithdrawalFundHandledBy(peopleFromWithdrawalFundMid(m));
            const lastSheet = formatWithdrawalFundUploadAt(m.bankSheet?.latestUploadAt);
            const useBank = hasWithdrawalFundBankSheet(m.bankSheet);
            return (
              <TouchableOpacity
                key={`${m.mid}-${index}`}
                style={[styles.card, styles.cardGap]}
                activeOpacity={0.75}
                onPress={() => {
                  setBucketBackView('mids');
                  openBucket({
                    title: `${m.mid} — Refunds`,
                    rows: m.withdrawals as WithdrawalDoc[],
                    totalAmount: m.totalAmount,
                    count: m.withdrawals?.length || m.count || 0,
                  });
                  setMidSummary({
                    mid: String(m.mid),
                    providerName: drillProvider.withdrewalProviderName,
                    payload: (payload || {}) as MidReportPayload,
                    matched: midStats.matched,
                    dbNotSheet: midStats.dbNotInSheet,
                    sheetNotDb: midStats.sheetNotInDb,
                    bankSheet: m.bankSheet,
                    useBankSheet: useBank,
                    allDocs: (m.withdrawals || []) as WithdrawalDoc[],
                  });
                }}
              >
                <View style={styles.cardHeader}>
                  <Text style={styles.cardIndex}>#{index + 1}</Text>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {display(m.mid)}
                  </Text>
                </View>
                <View style={styles.kvRow}>
                  <Text style={styles.kvLabel}>Amount</Text>
                  <Text style={styles.kvValue}>{formatAmount(m.totalAmount)}</Text>
                </View>
                <View style={styles.kvRow}>
                  <Text style={styles.kvLabel}>Count</Text>
                  <Text style={styles.kvValue}>{midStats.count}</Text>
                </View>
                <View style={styles.kvRow}>
                  <Text style={styles.kvLabel}>Handled by</Text>
                  <Text style={styles.kvValue} numberOfLines={2}>
                    {handledBy}
                  </Text>
                </View>
                <View style={styles.kvRow}>
                  <Text style={styles.kvLabel}>Matched</Text>
                  <Text style={styles.kvValue}>{midStats.matched}</Text>
                </View>
                <View style={styles.kvRow}>
                  <Text style={styles.kvLabel}>Unmatched</Text>
                  <Text style={styles.kvValue}>{midStats.dbNotInSheet}</Text>
                </View>
                {lastSheet ? (
                  <View style={styles.kvRow}>
                    <Text style={styles.kvLabel}>Last sheet</Text>
                    <Text style={styles.kvValue} numberOfLines={2}>
                      {lastSheet}
                    </Text>
                  </View>
                ) : null}
                <TouchableOpacity
                  style={styles.uploadBtn}
                  activeOpacity={0.85}
                  onPress={() => openSheetUpload(drillProvider.withdrewalProviderName, m.mid)}
                >
                  <Text style={styles.uploadBtnText}>Upload Sheet</Text>
                </TouchableOpacity>
                <Text style={styles.cardHint}>Tap card for withdrawals</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    );
  }

  // ---------- Withdrawal-doc list view ----------
  if (view === 'withdrawals' && bucket) {
    const bucketHeader = (
      <View style={styles.detailsHeaderBottom}>
        <TouchableOpacity
          onPress={() => {
            setBucket(null);
            setMidSummary(null);
            setView(bucketBackView);
          }}
        >
          <Text style={styles.backLink}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{bucket.title}</Text>

        <View style={styles.chipsRow}>
          {bucket.totalAmount != null ? (
            <View style={styles.kpiChip}>
              <Text style={styles.kpiChipText}>Total: {formatAmount(bucket.totalAmount)}</Text>
            </View>
          ) : null}
          <View style={styles.kpiChip}>
            <Text style={styles.kpiChipText}>Count: {bucket.count ?? bucket.rows.length}</Text>
          </View>
          {bucket.lockCount != null ? (
            <View style={styles.kpiChip}>
              <Text style={styles.kpiChipText}>Lock: {bucket.lockCount}</Text>
            </View>
          ) : null}
        </View>

        {midSummary ? (
          <>
            <View style={styles.chipsRow}>
              <TouchableOpacity
                style={[styles.chip, styles.chipMatched]}
                onPress={() => {
                  if (midSummary.useBankSheet) {
                    openMatchFilter(
                      midSummary.allDocs || bucket.rows,
                      'matched',
                      'Matched Records',
                    );
                    return;
                  }
                  openFilteredRecord(midSummary.payload, 'bothInSheetAndDb', 'Matched Records');
                }}
              >
                <Text style={styles.chipText}>Matched ({midSummary.matched})</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.chip, styles.chipWarn]}
                onPress={() => {
                  if (midSummary.useBankSheet) {
                    openMatchFilter(
                      midSummary.allDocs || bucket.rows,
                      'unmatched',
                      'Unmatched vs last sheet',
                    );
                    return;
                  }
                  openFilteredRecord(
                    midSummary.payload,
                    'dbButNotInSheet',
                    'In System, not in Statement',
                  );
                }}
              >
                <Text style={styles.chipText}>
                  {midSummary.useBankSheet
                    ? `Unmatched (${midSummary.dbNotSheet})`
                    : `In system not in sheet (${midSummary.dbNotSheet})`}
                </Text>
              </TouchableOpacity>
              {!midSummary.useBankSheet ? (
                <TouchableOpacity
                  style={[styles.chip, styles.chipDanger]}
                  onPress={() =>
                    openFilteredRecord(
                      midSummary.payload,
                      'sheetButNotInDb',
                      'In Statement, not in System',
                    )
                  }
                >
                  <Text style={styles.chipText}>
                    In sheet not in system ({midSummary.sheetNotDb})
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <TouchableOpacity
              style={styles.uploadBtnWide}
              activeOpacity={0.85}
              onPress={() =>
                openSheetUpload(
                  midSummary.providerName || drillProvider?.withdrewalProviderName || '',
                  midSummary.mid,
                )
              }
            >
              <Text style={styles.uploadBtnText}>Upload Sheet</Text>
            </TouchableOpacity>
          </>
        ) : null}
      </View>
    );

    return (
      <View style={styles.screen}>
        <ScreenFlatList
          style={styles.screen}
          contentContainerStyle={styles.content}
          data={bucket.rows}
          keyExtractor={(r, index) =>
            `row-${index}-${String(r._id || r.transactionId || r.orderId || '')}`
          }
          renderItem={({ item: r, index }: ListRenderItemInfo<WithdrawalDoc>) => (
            <WithdrawalFundDocCard
              row={r}
              index={index}
              canShowMobile={canShowMobile}
              onPress={() => setRow(r)}
            />
          )}
          ItemSeparatorComponent={CardSeparator}
          listHeader={bucketHeader}
          emptyMessage="No withdrawals found"
        />

        <RowDetailSheet
          visible={row !== null && !commentOpen}
          title={row ? display(row.accountHolderName || row.userName || row.name) : ''}
          fields={sheetFields}
          onClose={() => setRow(null)}
          actions={rowActions}
        />

        <Modal
          visible={commentOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setCommentOpen(false)}
        >
          <View style={styles.commentBackdrop}>
            <TouchableWithoutFeedback onPress={() => setCommentOpen(false)}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>
            <View style={styles.commentCard}>
              <Text style={styles.commentTitle}>Add Comment</Text>
              <Text style={styles.commentHint}>Please enter a valid comment.</Text>
              <TextInput
                style={styles.commentInput}
                placeholder="Enter your comment..."
                placeholderTextColor={colors.muted}
                value={commentText}
                onChangeText={setCommentText}
                multiline
              />
              <View style={styles.commentBtnRow}>
                <TouchableOpacity
                  style={styles.commentCancelBtn}
                  onPress={() => setCommentOpen(false)}
                >
                  <Text style={styles.commentCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.commentSaveBtn,
                    !commentText.trim() && styles.commentSaveBtnDisabled,
                  ]}
                  onPress={saveComment}
                  disabled={!commentText.trim()}
                >
                  <Text style={styles.commentSaveText}>Add</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  // ---------- Main report view ----------
  const mainHeader = (
    <View style={styles.mainHeaderBottom}>
      <Text style={styles.title}>{toDisplayText('Refund Fund')}</Text>
      <Text style={styles.sub}>
        {startDate} → {endDate} · Total Amount: {formatAmount(totalAmount)}
      </Text>
      {bankMatchSummary ? <Text style={styles.bankMatchSummary}>{bankMatchSummary}</Text> : null}

      {canViewChart ? (
        <TouchableOpacity
          style={styles.chartBtn}
          onPress={openCurrentMonthChart}
          activeOpacity={0.85}
        >
          <Text style={styles.chartBtnText}>Current Month Chart</Text>
        </TouchableOpacity>
      ) : null}

      <DetailFilterBar
        startDate={draftStart}
        endDate={draftEnd}
        loading={loading}
        onStartDateChange={setDraftStart}
        onEndDateChange={setDraftEnd}
        onApply={() => {
          setStartDate(draftStart);
          setEndDate(draftEnd);
        }}
      />

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {agentWise.length > 0 ? (
        <View style={styles.agentWrap}>
          <Text style={styles.rowLabel}>Agent-wise (tap to open list)</Text>
          <View style={styles.agentGrid}>
            {agentWise.map((agent, ai) => (
              <TouchableOpacity
                key={`agent-${ai}-${agent.name || ''}`}
                style={styles.agentCard}
                activeOpacity={0.75}
                onPress={() => {
                  setBucketBackView('report');
                  setMidSummary(null);
                  openBucket({
                    title: agent.name,
                    rows: agent.withdrawals,
                    totalAmount: agent.totalApprovedAmount,
                    count: agent.approvedCount,
                    lockCount: agent.lockCount,
                  });
                }}
              >
                <Text style={styles.agentName} numberOfLines={1}>
                  {agent.name}
                </Text>
                <Text style={styles.agentCount}>Count: {agent.approvedCount}</Text>
                <Text style={styles.agentAmount} numberOfLines={1}>
                  {formatAmount(agent.totalApprovedAmount)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.screen}>
      <ScreenFlatList
        style={styles.screen}
        contentContainerStyle={styles.content}
        data={types}
        keyExtractor={(t, index) => `${t.type}-${index}`}
        renderItem={({ item: t, index }: ListRenderItemInfo<TypeGroup>) => (
          <WithdrawalFundTypeCard
            typeItem={t}
            index={index}
            onPress={() => {
              setBucketBackView('mids');
              openType(t);
            }}
          />
        )}
        ItemSeparatorComponent={CardSeparator}
        listHeader={mainHeader}
        loading={loading}
        emptyMessage="No withdrawal fund data for this date range"
        refreshing={loading}
        onRefresh={() => void load()}
        refreshEnabled={!chartOpen}
      />

      <EmpCodePieChartModal
        visible={chartOpen}
        onClose={() => !chartLoading && setChartOpen(false)}
        loading={chartLoading}
        empCodeRows={chartEmpRows}
        agentRows={chartAgentRows}
        startDate={chartStart}
        endDate={chartEnd}
        onStartDateChange={setChartStart}
        onEndDateChange={setChartEnd}
        onApply={() => void loadChartReport(chartStart, chartEnd)}
      />
    </View>
  );

  // (Helpers below use closures; declared as function statements so they hoist.)
  function openFilteredRecord(
    payload: MidReportPayload,
    key: keyof MidReportPayload,
    title: string,
  ) {
    const nested =
      payload && payload.payload && typeof payload.payload === 'object'
        ? (payload.payload as Record<string, unknown>)
        : (payload as Record<string, unknown>);
    const list = nested?.[key as string];
    const rows = Array.isArray(list) ? (list as WithdrawalDoc[]) : [];
    setBucketBackView('mids');
    // keep midSummary so buckets stay switchable
    setBucket({ title, rows, count: rows.length });
    setRow(null);
    setView('withdrawals');
  }

  function openMatchFilter(
    source: WithdrawalDoc[],
    filter: 'matched' | 'unmatched',
    title: string,
  ) {
    const rows = filterWithdrawalsByMatchStatus(source, filter) as WithdrawalDoc[];
    setBucketBackView('mids');
    setBucket({ title, rows, count: rows.length });
    setRow(null);
    setView('withdrawals');
  }
}

type WithdrawalFundTypeCardProps = {
  typeItem: TypeGroup;
  index: number;
  onPress: () => void;
};

const WithdrawalFundTypeCard = memo(function WithdrawalFundTypeCard({
  typeItem: t,
  index,
  onPress,
}: WithdrawalFundTypeCardProps) {
  return (
    <TouchableOpacity style={[styles.card, styles.cardGap]} activeOpacity={0.75} onPress={onPress}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardIndex}>#{index + 1}</Text>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {String(t.type).toUpperCase()}
        </Text>
      </View>
      <View style={styles.cardSplitRow}>
        <Text style={styles.cardSplitLeft}>Amount: {formatAmount(typeTotal(t))}</Text>
        <Text style={styles.cardSplitRight}>Providers: {t.providers.length}</Text>
      </View>
      <Text style={styles.cardHint}>Tap card for providers → MIDs</Text>
    </TouchableOpacity>
  );
});

type WithdrawalFundDocCardProps = {
  row: WithdrawalDoc;
  index: number;
  canShowMobile: boolean;
  onPress: () => void;
};

const WithdrawalFundDocCard = memo(function WithdrawalFundDocCard({
  row: r,
  index,
  canShowMobile,
  onPress,
}: WithdrawalFundDocCardProps) {
  const holder = display(r.accountHolderName || r.userName || r.name);
  const mobile = canShowMobile
    ? display(r.mobile ?? r.userMobile)
    : r.mobile || r.userMobile
      ? '**********'
      : '—';
  const tone = matchToneOf(r);
  const matchStatus = matchStatusOf(r);
  const appCode = appCodeForName(r.clientName);
  return (
    <TouchableOpacity
      style={[
        styles.card,
        styles.cardGap,
        tone === 'matched' && styles.cardMatched,
        tone === 'unmatched' && styles.cardUnmatched,
      ]}
      activeOpacity={0.75}
      onPress={onPress}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.cardIndex}>#{index + 1}</Text>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {holder}
        </Text>
        {matchStatus ? (
          <Text
            style={[
              styles.matchBadge,
              tone === 'matched' && styles.matchBadgeOk,
              tone === 'unmatched' && styles.matchBadgeBad,
            ]}
          >
            {matchStatus}
          </Text>
        ) : null}
      </View>
      <View style={styles.kvRow}>
        <Text style={styles.kvLabel}>Amount</Text>
        <Text style={styles.kvValue}>{formatAmount(r.amount ?? 0)}</Text>
      </View>
      <View style={styles.kvRow}>
        <Text style={styles.kvLabel}>Emp Code</Text>
        <Text style={styles.kvValue}>{display(r.empCode)}</Text>
      </View>
      {appCode && appCode !== '—' && appCode !== '-' ? (
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>App Code</Text>
          <Text style={styles.kvValue}>{appCode}</Text>
        </View>
      ) : null}
      <View style={styles.kvRow}>
        <Text style={styles.kvLabel}>Mobile</Text>
        <Text style={styles.kvValue}>{mobile}</Text>
      </View>
      <View style={styles.kvRow}>
        <Text style={styles.kvLabel}>Date</Text>
        <Text style={styles.kvValue}>{dt(r.updatedOn ?? r.createdOn)}</Text>
      </View>
      <Text style={styles.cardHint}>Tap for details</Text>
    </TouchableOpacity>
  );
});

