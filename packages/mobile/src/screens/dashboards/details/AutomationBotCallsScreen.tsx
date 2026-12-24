/**
 * Automation Bot Calls — list opened from Caller Responsibility summary cards.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import {
  AUTOMATION_BOT_LANGUAGE_OPTIONS,
  AUTOMATION_BOT_STATE_OPTIONS,
  CLIENT_NAMES,
  OUTCOME_YES_FILTER_KEYS,
  automationBotCallId,
  automationBotCallSid,
  automationBotHasRecordingActions,
  automationBotOutcomeTone,
  automationBotRecordingUrls,
  buildOutcomeYesFilterPayload,
  durationPresetParams,
  durationSortParams,
  emptyOutcomeYesFilters,
  filterAutomationBotCallsByLanguage,
  formatAutomationBotLabel,
  formatAutomationBotOutcomeLanguages,
  formatAutomationBotOutcomeSummary,
  formatAutomationBotOutcomeValue,
  formatAutomationBotRowLanguage,
  formatAutomationBotWhatsappSummary,
  formatAutomationBotCommentedAt,
  formatOutcomeYesFilterLabel,
  humanizeOutcomeKey,
  pickAutomationBotCommentMeta,
  pickAutomationBotOutcome,
  pickAutomationBotOutcomeField,
  pickAutomationBotTranscript,
  pickLinkRequestedWhatsappMeta,
  toDdMmYyyy,
  unwrapAutomationBotCallDetail,
  type AutomationBotDurationPreset,
  type AutomationBotDurationSort,
  type OutcomeYesFilters,
} from '@astro/shared';
import { secureApi } from '../../../api/client';
import { getSessionUser, hasPermission, Permissions } from '../../../auth/permissions';
import { RecordingPlayerModal } from '../../../components/RecordingPlayerModal';
import { colors } from '../../../theme';
import { todayIST } from '../../../utils/dates';
import { getApiBaseUrl } from '../../../config';
import { prepareAutomationBotRecording } from '../../../utils/recordingPlayback';
import { ScreenFlatList } from '../../../dashboards/ui/ScreenFlatList';
import { DetailFilterBar } from './DetailFilterBar';
import { maskMobile } from '../../../utils/display';
import { styles } from './AutomationBotCallsScreen.styles';

type NavParams = {
  reason?: string;
  label?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
};

type CallRow = Record<string, unknown>;

type StatusCount = { status: string; count: number };

type CallCounts = {
  successful: number;
  unsuccessful: number;
  total: number;
  statuses: StatusCount[];
};

const BAD_STATUSES = new Set(['unsuccessful', 'busy', 'failed', 'no-answer', 'deleted']);

function toInputDate(value?: string): string {
  if (!value) return '';
  if (value.includes('-') && value.length === 10) return value;
  if (value.includes('/')) return value.split('/').reverse().join('-');
  return String(value).slice(0, 10);
}

function callIdOf(row: CallRow): string {
  return automationBotCallId(row);
}

function formatStatusLabel(status: string): string {
  return String(status || '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function unwrapPayload(body: unknown): Record<string, unknown> {
  let payload: unknown = body;
  for (let i = 0; i < 4; i++) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) break;
    const o = payload as Record<string, unknown>;
    if (
      Array.isArray(o.reasons) ||
      Array.isArray(o.bots) ||
      Array.isArray(o.calls) ||
      Array.isArray(o.items) ||
      Array.isArray(o.list) ||
      o.successful != null ||
      o.total != null ||
      o.pagination
    ) {
      break;
    }
    const next = o.payload ?? o.data ?? o.counts ?? o.result;
    if (next && typeof next === 'object') payload = next;
    else break;
  }
  return (payload && typeof payload === 'object' && !Array.isArray(payload)
    ? payload
    : {}) as Record<string, unknown>;
}

function parseCallList(body: unknown): {
  calls: CallRow[];
  totalPages: number;
  totalCount: number;
} {
  const payload = unwrapPayload(body);
  const list =
    (payload.calls as unknown) ||
    payload.items ||
    payload.list ||
    (Array.isArray(body) ? body : []);
  const pagination =
    (payload.pagination && typeof payload.pagination === 'object'
      ? (payload.pagination as Record<string, unknown>)
      : {}) || {};
  const calls = Array.isArray(list) ? (list as CallRow[]) : [];
  return {
    calls,
    totalPages: Math.max(1, Number(pagination.totalPages || pagination.pages || 1) || 1),
    totalCount: Number(pagination.totalCount ?? pagination.total ?? calls.length) || 0,
  };
}

function parseCallCounts(body: unknown, reason: string): CallCounts {
  const num = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  let payload = unwrapPayload(body);
  const reasonKey = reason.toLowerCase().replace(/\s+/g, '_');

  if (Array.isArray(payload.reasons) && payload.reasons.length) {
    const matched =
      (payload.reasons as Array<Record<string, unknown>>).find(
        (r) =>
          String(r?.reason || '')
            .toLowerCase()
            .replace(/\s+/g, '_') === reasonKey,
      ) || (payload.reasons as Array<Record<string, unknown>>)[0];
    const statuses = (Array.isArray(matched?.statuses) ? matched.statuses : [])
      .map((s) => {
        const row = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
        return {
          status: String(row.status || '')
            .toLowerCase()
            .trim(),
          count: num(row.count ?? row.total),
        };
      })
      .filter((s) => Boolean(s.status));
    const countOf = (...keys: string[]) =>
      statuses.filter((s) => keys.includes(s.status)).reduce((sum, s) => sum + s.count, 0);
    return {
      successful: countOf('completed'),
      unsuccessful: countOf('unsuccessful', 'busy', 'failed', 'no-answer'),
      total:
        num(matched?.total) ||
        num(payload.total) ||
        statuses.reduce((sum, s) => sum + s.count, 0),
      statuses,
    };
  }

  if (Array.isArray(payload.bots) && payload.bots.length) {
    const matched =
      (payload.bots as Array<Record<string, unknown>>).find(
        (b) =>
          String(b?.bot || b?.reason || '')
            .toLowerCase()
            .replace(/\s+/g, '_') === reasonKey,
      ) || (payload.bots as Array<Record<string, unknown>>)[0];
    payload = matched || {};
  }

  const successful = num(payload.successful ?? payload.success ?? payload.answered);
  const unsuccessful = num(
    payload.unsuccessful ?? payload.failed ?? payload.noAnswer ?? payload.no_answer,
  );
  const statuses: StatusCount[] = Array.isArray(payload.statuses)
    ? (payload.statuses as unknown[])
        .map((s) => {
          const row = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
          return {
            status: String(row.status || '')
              .toLowerCase()
              .trim(),
            count: num(row.count ?? row.total),
          };
        })
        .filter((s) => Boolean(s.status))
    : [
        { status: 'completed', count: successful },
        { status: 'unsuccessful', count: unsuccessful },
      ];

  return {
    successful,
    unsuccessful,
    total: num(payload.total ?? payload.totalCount ?? payload.count ?? successful + unsuccessful),
    statuses,
  };
}

function statusPillColors(status: string): { bg: string; color: string; border: string } {
  const key = status.toLowerCase();
  if (key === 'completed') {
    return { bg: 'rgba(34,197,94,0.14)', color: colors.success, border: 'rgba(34,197,94,0.4)' };
  }
  if (BAD_STATUSES.has(key)) {
    return {
      bg: 'rgba(239,68,68,0.14)',
      color: colors.destructive,
      border: 'rgba(239,68,68,0.4)',
    };
  }
  if (key === 'queued' || key === 'dialing' || key === 'dialed' || key === 'in-progress') {
    return { bg: 'rgba(96,165,250,0.14)', color: colors.info, border: 'rgba(96,165,250,0.4)' };
  }
  return { bg: colors.surfaceAlt, color: colors.muted, border: colors.border };
}

function CountCard({
  label,
  value,
  active,
  tone = 'default',
  onPress,
}: {
  label: string;
  value: number;
  active?: boolean;
  tone?: 'ok' | 'bad' | 'default';
  onPress: () => void;
}) {
  const cardStyle = [
    styles.countCard,
    tone === 'ok' && styles.countCardOk,
    tone === 'bad' && styles.countCardBad,
    active && tone === 'default' && styles.countCardActive,
    active && tone === 'ok' && styles.countCardOkActive,
    active && tone === 'bad' && styles.countCardBadActive,
  ];
  const valueStyle = [
    styles.countValue,
    tone === 'ok' && styles.countValueOk,
    tone === 'bad' && styles.countValueBad,
    active && tone === 'default' && styles.countValueActive,
  ];
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.75} style={cardStyle}>
      <Text style={styles.countLabel}>{label}</Text>
      <Text style={valueStyle}>{value}</Text>
    </TouchableOpacity>
  );
}

function FilterChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

export function AutomationBotCallsScreen() {
  const nav = (useRoute().params ?? {}) as NavParams;
  const insets = useSafeAreaInsets();
  const user = getSessionUser();
  const canShowMobile = hasPermission(Permissions.show_mobile, user);
  const sheetBottomPad = Math.max(insets.bottom, 16) + 24;
  const listBottomPad = Math.max(insets.bottom, 16) + 28;

  const reason = String(nav.reason || 'yesterday_not_today')
    .toLowerCase()
    .replace(/\s+/g, '_')
    .trim();
  const pageLabel = nav.label || formatAutomationBotLabel(reason);

  const [draftStart, setDraftStart] = useState(() => toInputDate(nav.startDate) || todayIST());
  const [draftEnd, setDraftEnd] = useState(() => toInputDate(nav.endDate) || todayIST());
  const [startDate, setStartDate] = useState(() => toInputDate(nav.startDate) || todayIST());
  const [endDate, setEndDate] = useState(() => toInputDate(nav.endDate) || todayIST());
  const [status, setStatus] = useState(() => String(nav.status || '').trim());
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [dpId, setDpId] = useState('');
  const [mobile, setMobile] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [appNameFilter, setAppNameFilter] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');
  const [botNoFilter, setBotNoFilter] = useState('');
  const [durationPreset, setDurationPreset] = useState<AutomationBotDurationPreset>('all');
  const [durationSort, setDurationSort] = useState<AutomationBotDurationSort>('default');
  const [outcomeYesFilters, setOutcomeYesFilters] = useState<OutcomeYesFilters>(emptyOutcomeYesFilters);
  const [appliedDpId, setAppliedDpId] = useState('');
  const [appliedMobile, setAppliedMobile] = useState('');
  const [appliedState, setAppliedState] = useState('');
  const [appliedCity, setAppliedCity] = useState('');
  const [appliedAppName, setAppliedAppName] = useState('');
  const [appliedBotNo, setAppliedBotNo] = useState('');
  const [outcomeOpen, setOutcomeOpen] = useState(false);
  const [outcomeTitle, setOutcomeTitle] = useState('');
  const [outcomeDetail, setOutcomeDetail] = useState<Record<string, unknown>>({});
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [countsLoading, setCountsLoading] = useState(false);
  const [calls, setCalls] = useState<CallRow[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [callCounts, setCallCounts] = useState<CallCounts | null>(null);
  const loadGenRef = useRef(0);
  const [busyKey, setBusyKey] = useState('');
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [localRecordingUri, setLocalRecordingUri] = useState<string | null>(null);
  const [playOpen, setPlayOpen] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [transcriptLoading, setTranscriptLoading] = useState(false);
  const [transcriptText, setTranscriptText] = useState('');
  const [transcriptTitle, setTranscriptTitle] = useState('');
  const [commentOpen, setCommentOpen] = useState(false);
  const [commentSaving, setCommentSaving] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentCallSid, setCommentCallSid] = useState('');
  const [commentRowKey, setCommentRowKey] = useState('');
  const [commentUserLabel, setCommentUserLabel] = useState('');

  const fetchCallById = useCallback(async (id: string) => {
    const res = await secureApi('caller.getAutomationBotCallById', { id });
    if (!res.ok) throw new Error(res.message || 'Failed to load call detail');
    return unwrapAutomationBotCallDetail(res.data, id);
  }, []);

  const openComment = useCallback((row: CallRow) => {
    const callSid = automationBotCallSid(row);
    if (!callSid) {
      Alert.alert('Call SID missing for comment');
      return;
    }
    setCommentCallSid(callSid);
    setCommentRowKey(callIdOf(row) || callSid);
    setCommentUserLabel(
      String(row.client_name || row.userName || row.customerId || callSid).trim(),
    );
    setCommentText(pickAutomationBotCommentMeta(row).text);
    setCommentOpen(true);
  }, []);

  const submitComment = useCallback(async () => {
    if (!commentCallSid) {
      Alert.alert('Call SID missing');
      return;
    }
    if (!commentText.trim()) {
      Alert.alert('Please enter a comment');
      return;
    }
    const saved = commentText.trim();
    const commentedBy = String(
      (user as { _id?: string; name?: string } | null)?._id ||
        (user as { name?: string } | null)?.name ||
        '',
    ).trim();
    const commentedByName = String((user as { name?: string } | null)?.name || '').trim();
    const commentedAt = new Date().toISOString();
    setCommentSaving(true);
    try {
      const res = await secureApi('callLogs.updateCallData', {
        call_sid: commentCallSid,
        comments: saved,
        commented_by: commentedBy,
      });
      if (!res.ok) {
        Alert.alert(res.message || 'Failed to add comment');
        return;
      }
      setCalls((prev) =>
        prev.map((row) => {
          const key = callIdOf(row) || automationBotCallSid(row);
          if (key !== commentRowKey) return row;
          return {
            ...row,
            comment: saved,
            comments: saved,
            commented_by: commentedBy,
            commented_by_id: commentedBy,
            commented_by_name: commentedByName || commentedBy,
            commented_at: commentedAt,
          };
        }),
      );
      setCommentOpen(false);
      setCommentText('');
      Alert.alert('Success', 'Comment added');
    } finally {
      setCommentSaving(false);
    }
  }, [commentCallSid, commentRowKey, commentText, user]);

  const openTranscript = useCallback(
    async (row: CallRow) => {
      const id = callIdOf(row);
      if (!id) {
        Alert.alert('Call id missing');
        return;
      }
      setBusyKey(`transcript:${id}`);
      setTranscriptOpen(true);
      setTranscriptLoading(true);
      setTranscriptText('');
      setTranscriptTitle(String(row.client_name || row.userName || id));
      try {
        const detail = await fetchCallById(id);
        const view = pickAutomationBotTranscript(detail);
        if (view.segments.length) {
          setTranscriptText(
            view.segments
              .map((seg, idx) => {
                const who = String(seg.speaker || seg.role || `Segment ${idx + 1}`);
                const body = String(seg.text || seg.content || JSON.stringify(seg));
                return `${who}\n${body}`;
              })
              .join('\n\n'),
          );
        } else if (view.text) {
          setTranscriptText(view.text);
        } else if (view.raw) {
          setTranscriptText(JSON.stringify(view.raw, null, 2));
        } else {
          setTranscriptText('No transcript available');
        }
      } catch (error) {
        setTranscriptOpen(false);
        Alert.alert(error instanceof Error ? error.message : 'Failed to load transcript');
      } finally {
        setTranscriptLoading(false);
        setBusyKey('');
      }
    },
    [fetchCallById],
  );

  const playRecording = useCallback(
    async (row: CallRow) => {
      const id = callIdOf(row);
      if (!id) {
        Alert.alert('Call id missing');
        return;
      }
      setBusyKey(`play:${id}`);
      try {
        // Prefer auth recording endpoint (admin parity) so play always works on-device.
        // Public streamUrl often fails allowlist / Basic-auth checks on mobile.
        const detail = await fetchCallById(id);
        const { streamUrl, downloadUrl } = automationBotRecordingUrls(detail, getApiBaseUrl());
        if (!streamUrl && !downloadUrl && !automationBotHasRecordingActions(row)) {
          Alert.alert('Recording not available for this call');
          return;
        }
        const uri = await prepareAutomationBotRecording(id);
        setRecordingUrl(null);
        setLocalRecordingUri(uri);
        setPlayOpen(true);
      } catch (error) {
        Alert.alert(error instanceof Error ? error.message : 'Failed to load recording');
      } finally {
        setBusyKey('');
      }
    },
    [fetchCallById],
  );

  const downloadRecording = useCallback(
    async (row: CallRow) => {
      const id = callIdOf(row);
      if (!id) {
        Alert.alert('Call id missing');
        return;
      }
      setBusyKey(`download:${id}`);
      try {
        const uri = await prepareAutomationBotRecording(id);
        const dest = `${FileSystem.documentDirectory || ''}automation-bot-${id}.mp3`;
        await FileSystem.copyAsync({ from: uri, to: dest });
        Alert.alert('Saved', `Recording saved to\n${dest}`);
      } catch (error) {
        Alert.alert(error instanceof Error ? error.message : 'Failed to download recording');
      } finally {
        setBusyKey('');
      }
    },
    [],
  );

  const stateOptions = AUTOMATION_BOT_STATE_OPTIONS;
  const durationFilter = useMemo(() => durationPresetParams(durationPreset), [durationPreset]);
  const sortFilter = useMemo(() => durationSortParams(durationSort), [durationSort]);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (appliedDpId) n += 1;
    if (appliedMobile) n += 1;
    if (appliedState) n += 1;
    if (appliedCity) n += 1;
    if (appliedAppName) n += 1;
    if (appliedBotNo) n += 1;
    if (languageFilter) n += 1;
    if (durationPreset !== 'all') n += 1;
    if (durationSort !== 'default') n += 1;
    for (const key of OUTCOME_YES_FILTER_KEYS) {
      if (outcomeYesFilters[key] === 'yes') n += 1;
    }
    return n;
  }, [
    appliedDpId,
    appliedMobile,
    appliedState,
    appliedCity,
    appliedAppName,
    appliedBotNo,
    languageFilter,
    durationPreset,
    durationSort,
    outcomeYesFilters,
  ]);

  const fetchCalls = useCallback(async () => {
    const gen = ++loadGenRef.current;
    setLoading(true);
    try {
      const filter: Record<string, unknown> = {
        reason,
        startDate: toDdMmYyyy(startDate),
        endDate: toDdMmYyyy(endDate),
        index: Math.max(1, page),
        limit: 50,
        ...durationFilter,
        ...sortFilter,
      };
      if (status) filter.status = status;
      if (appliedDpId) filter.customerId = appliedDpId;
      if (canShowMobile && appliedMobile) filter.mobileNo = appliedMobile;
      if (appliedState) filter.state = appliedState;
      if (appliedCity) filter.city = appliedCity;
      if (appliedAppName) filter.app_name = appliedAppName;
      if (appliedBotNo) {
        const botNum = Number(appliedBotNo);
        filter.botId =
          Number.isFinite(botNum) && appliedBotNo !== '' ? botNum : appliedBotNo;
      }
      const outcome = buildOutcomeYesFilterPayload(outcomeYesFilters);
      if (outcome) filter.outcome = outcome;

      const res = await secureApi('caller.getAutomationBotCalls', { filter });
      if (gen !== loadGenRef.current) return;
      if (!res.ok || res.success === false) {
        setCalls([]);
        setTotalPages(1);
        setTotalCount(0);
        return;
      }
      const parsed = parseCallList(res.data);
      setCalls(parsed.calls);
      setTotalPages(parsed.totalPages);
      setTotalCount(parsed.totalCount);
    } finally {
      if (gen === loadGenRef.current) setLoading(false);
    }
  }, [
    reason,
    startDate,
    endDate,
    status,
    page,
    appliedDpId,
    appliedMobile,
    appliedState,
    appliedCity,
    appliedAppName,
    appliedBotNo,
    outcomeYesFilters,
    canShowMobile,
    durationFilter,
    sortFilter,
  ]);

  const fetchCounts = useCallback(async () => {
    setCountsLoading(true);
    try {
      const res = await secureApi('caller.automationBotCallsCounts', {
        startDate: toDdMmYyyy(startDate),
        endDate: toDdMmYyyy(endDate),
        reason,
        ...durationFilter,
      });
      if (!res.ok || res.success === false) {
        setCallCounts(null);
        return;
      }
      let next = parseCallCounts(res.data, reason);
      if (Object.keys(durationFilter).length) {
        try {
          const summaryRes = await secureApi('caller.automationBotCallsSummary', {
            startDate: toDdMmYyyy(startDate),
            endDate: toDdMmYyyy(endDate),
            ...durationFilter,
          });
          if (summaryRes.ok) {
            const payload = unwrapPayload(summaryRes.data);
            const bots = Array.isArray(payload.bots)
              ? (payload.bots as Array<Record<string, unknown>>)
              : [];
            const matched =
              bots.find(
                (b) =>
                  String(b?.bot || b?.reason || '')
                    .toLowerCase()
                    .replace(/\s+/g, '_') === reason,
              ) || null;
            if (matched) {
              const successful = Number(matched.successful ?? 0) || 0;
              const unsuccessful = Number(matched.unsuccessful ?? 0) || 0;
              const total = Number(matched.total ?? successful + unsuccessful) || 0;
              next = { ...next, successful, unsuccessful, total };
            }
          }
        } catch {
          /* keep counts */
        }
      }
      setCallCounts(next);
    } finally {
      setCountsLoading(false);
    }
  }, [startDate, endDate, reason, durationFilter]);

  useEffect(() => {
    void fetchCalls();
  }, [fetchCalls]);

  useEffect(() => {
    void fetchCounts();
  }, [fetchCounts]);

  const filteredCalls = useMemo(
    () => filterAutomationBotCallsByLanguage(calls, languageFilter),
    [calls, languageFilter],
  );

  const openOutcomeDetails = useCallback((row: CallRow) => {
    const outcome = pickAutomationBotOutcome(row);
    if (!Object.keys(outcome).length) {
      Alert.alert('No outcome details for this call');
      return;
    }
    setOutcomeTitle(String(row.client_name || row.userName || row.customerId || 'Call'));
    setOutcomeDetail(outcome);
    setOutcomeOpen(true);
  }, []);

  const applyFilters = useCallback(() => {
    setPage(1);
    setStartDate(draftStart);
    setEndDate(draftEnd);
    setAppliedDpId(dpId.trim());
    setAppliedMobile(canShowMobile ? mobile.trim() : '');
    setAppliedState(stateFilter.trim());
    setAppliedCity(cityFilter.trim());
    setAppliedAppName(appNameFilter.trim());
    setAppliedBotNo(botNoFilter.trim());
    setFiltersOpen(false);
  }, [
    draftStart,
    draftEnd,
    dpId,
    mobile,
    stateFilter,
    cityFilter,
    appNameFilter,
    botNoFilter,
    canShowMobile,
  ]);

  const clearExtraFilters = useCallback(() => {
    setDpId('');
    setMobile('');
    setStateFilter('');
    setCityFilter('');
    setAppNameFilter('');
    setLanguageFilter('');
    setBotNoFilter('');
    setDurationPreset('all');
    setDurationSort('default');
    setOutcomeYesFilters(emptyOutcomeYesFilters());
    setAppliedDpId('');
    setAppliedMobile('');
    setAppliedState('');
    setAppliedCity('');
    setAppliedAppName('');
    setAppliedBotNo('');
    setPage(1);
  }, []);

  const setStatusFilter = (next: string) => {
    setPage(1);
    setStatus(next);
  };

  const extraStatuses = useMemo(
    () =>
      (callCounts?.statuses || []).filter(
        (s) => !['completed', 'unsuccessful'].includes(s.status),
      ),
    [callCounts],
  );

  const listHeader = useMemo(
    () => (
      <View>
        <View style={styles.header}>
          <Text style={styles.title}>{pageLabel}</Text>
          <Text style={styles.meta}>
            {startDate === endDate ? startDate : `${startDate} – ${endDate}`}
            {' · '}
            {totalCount} call{totalCount === 1 ? '' : 's'}
            {status ? ` · ${formatStatusLabel(status)}` : ''}
          </Text>
        </View>

        {countsLoading && !callCounts ? (
          <View style={styles.loadingCounts}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.meta}>Loading counts…</Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.countsScroll}
          >
            <View style={styles.countsRow}>
              <CountCard
                label="Total"
                value={callCounts?.total ?? totalCount}
                active={status === ''}
                onPress={() => setStatusFilter('')}
              />
              <CountCard
                label="Successful"
                value={callCounts?.successful ?? 0}
                tone="ok"
                active={status === 'completed'}
                onPress={() => setStatusFilter('completed')}
              />
              <CountCard
                label="Unsuccessful"
                value={callCounts?.unsuccessful ?? 0}
                tone="bad"
                active={status === 'unsuccessful'}
                onPress={() => setStatusFilter('unsuccessful')}
              />
              {extraStatuses.map((s) => (
                <CountCard
                  key={s.status}
                  label={formatStatusLabel(s.status)}
                  value={s.count}
                  tone={BAD_STATUSES.has(s.status) ? 'bad' : 'default'}
                  active={status === s.status}
                  onPress={() => setStatusFilter(s.status)}
                />
              ))}
            </View>
          </ScrollView>
        )}

        <TouchableOpacity
          style={styles.filtersToggle}
          onPress={() => setFiltersOpen((v) => !v)}
          activeOpacity={0.75}
        >
          <View style={styles.filtersToggleLeft}>
            <MaterialCommunityIcons name="filter-variant" size={18} color={colors.primary} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.filtersToggleTitle}>
                Filters{activeFilterCount ? ` · ${activeFilterCount}` : ''}
              </Text>
              <Text style={styles.filtersToggleHint} numberOfLines={1}>
                Duration, outcome, language, region
              </Text>
            </View>
          </View>
          <MaterialCommunityIcons
            name={filtersOpen ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={colors.muted}
          />
        </TouchableOpacity>

        {filtersOpen ? (
          <View style={styles.filtersBody}>
            <DetailFilterBar
              startDate={draftStart}
              endDate={draftEnd}
              loading={loading}
              onStartDateChange={setDraftStart}
              onEndDateChange={setDraftEnd}
              onApply={applyFilters}
              onClearAllFilters={clearExtraFilters}
            />

            <View>
              <Text style={styles.fieldLabel}>Customer ID</Text>
              <TextInput
                value={dpId}
                onChangeText={setDpId}
                placeholder="Search DPI / customer id"
                placeholderTextColor={colors.muted}
                style={styles.input}
                autoCapitalize="none"
              />
            </View>

            {canShowMobile ? (
              <View>
                <Text style={styles.fieldLabel}>Mobile</Text>
                <TextInput
                  value={mobile}
                  onChangeText={setMobile}
                  placeholder="Mobile number"
                  keyboardType="phone-pad"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              </View>
            ) : null}

            <View>
              <Text style={styles.fieldLabel}>City</Text>
              <TextInput
                value={cityFilter}
                onChangeText={setCityFilter}
                placeholder="City"
                placeholderTextColor={colors.muted}
                style={styles.input}
              />
            </View>

            <View>
              <Text style={styles.fieldLabel}>Bot no</Text>
              <TextInput
                value={botNoFilter}
                onChangeText={setBotNoFilter}
                placeholder="Bot number"
                keyboardType="number-pad"
                placeholderTextColor={colors.muted}
                style={styles.input}
              />
            </View>

            <View>
              <Text style={styles.fieldLabel}>Duration</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                <View style={styles.chipRow}>
                  {(
                    [
                      ['all', 'All'],
                      ['gte_1min', '≥1 min'],
                      ['range_1_3min', '1–3 min'],
                    ] as const
                  ).map(([value, label]) => (
                    <FilterChip
                      key={value}
                      label={label}
                      active={durationPreset === value}
                      onPress={() => {
                        setPage(1);
                        setDurationPreset(value);
                        if (value === 'range_1_3min' && durationSort === 'default') {
                          setDurationSort('duration_asc');
                        }
                      }}
                    />
                  ))}
                </View>
              </ScrollView>
            </View>

            <View>
              <Text style={styles.fieldLabel}>Sort</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                <View style={styles.chipRow}>
                  {(
                    [
                      ['default', 'Default'],
                      ['duration_desc', 'Longest'],
                      ['duration_asc', 'Shortest'],
                    ] as const
                  ).map(([value, label]) => (
                    <FilterChip
                      key={value}
                      label={label}
                      active={durationSort === value}
                      onPress={() => {
                        setPage(1);
                        setDurationSort(value);
                      }}
                    />
                  ))}
                </View>
              </ScrollView>
            </View>

            <View>
              <Text style={styles.fieldLabel}>Region</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipScroll}
              >
                <View style={styles.chipRow}>
                  <FilterChip
                    label="All"
                    active={!stateFilter}
                    onPress={() => setStateFilter('')}
                  />
                  {stateOptions.map((s) => (
                    <FilterChip
                      key={s}
                      label={s}
                      active={stateFilter === s}
                      onPress={() => setStateFilter(s)}
                    />
                  ))}
                </View>
              </ScrollView>
            </View>

            <View>
              <Text style={styles.fieldLabel}>Language</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                <View style={styles.chipRow}>
                  <FilterChip
                    label="All"
                    active={!languageFilter}
                    onPress={() => setLanguageFilter('')}
                  />
                  {AUTOMATION_BOT_LANGUAGE_OPTIONS.map((lang) => (
                    <FilterChip
                      key={lang}
                      label={lang.replace(/\b\w/g, (c) => c.toUpperCase())}
                      active={languageFilter === lang}
                      onPress={() => setLanguageFilter(lang)}
                    />
                  ))}
                </View>
              </ScrollView>
            </View>

            <View>
              <Text style={styles.fieldLabel}>App</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipScroll}
              >
                <View style={styles.chipRow}>
                  <FilterChip
                    label="All"
                    active={!appNameFilter}
                    onPress={() => setAppNameFilter('')}
                  />
                  {CLIENT_NAMES.map((name) => (
                    <FilterChip
                      key={name}
                      label={name}
                      active={appNameFilter === name}
                      onPress={() => setAppNameFilter(name)}
                    />
                  ))}
                </View>
              </ScrollView>
            </View>

            <View>
              <Text style={styles.fieldLabel}>Outcome Yes</Text>
              <View style={styles.outcomeFilterGrid}>
                {OUTCOME_YES_FILTER_KEYS.map((key) => {
                  const active = outcomeYesFilters[key] === 'yes';
                  return (
                    <FilterChip
                      key={key}
                      label={formatOutcomeYesFilterLabel(key)}
                      active={active}
                      onPress={() => {
                        setPage(1);
                        setOutcomeYesFilters((prev) => ({
                          ...prev,
                          [key]: active ? '' : 'yes',
                        }));
                      }}
                    />
                  );
                })}
              </View>
            </View>
          </View>
        ) : null}
      </View>
    ),
    [
      pageLabel,
      startDate,
      endDate,
      totalCount,
      status,
      countsLoading,
      callCounts,
      extraStatuses,
      filtersOpen,
      activeFilterCount,
      draftStart,
      draftEnd,
      loading,
      applyFilters,
      clearExtraFilters,
      dpId,
      mobile,
      cityFilter,
      botNoFilter,
      canShowMobile,
      stateOptions,
      stateFilter,
      appNameFilter,
      languageFilter,
      durationPreset,
      durationSort,
      outcomeYesFilters,
    ],
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<CallRow>) => {
      const id = callIdOf(item);
      const name = String(item.client_name || item.clientName || item.name || item.userName || '—');
      const customerId = String(item.customerId || item.dpId || item.userId || '—');
      const mob = String(
        item.phone_number || item.mobile || item.mobileNo || item.userMobile || '',
      );
      const statusValue = String(item.status || '—');
      const pill = statusPillColors(statusValue);
      const botNo = String(item.bot_id ?? item.botId ?? item.bot_no ?? item.botNo ?? '—');
      const place = [item.state, item.city, item.app_name || item.appName]
        .map((v) => String(v || '').trim())
        .filter(Boolean)
        .join(' · ');
      const comment = pickAutomationBotCommentMeta(item);
      const outcome = pickAutomationBotOutcome(item);
      const summary = formatAutomationBotOutcomeSummary(outcome);
      const wa = formatAutomationBotWhatsappSummary(outcome);
      const rowLang = formatAutomationBotRowLanguage(item);
      const showRecording = automationBotHasRecordingActions(item);
      const playBusy = busyKey === `play:${id}`;
      const downloadBusy = busyKey === `download:${id}`;
      const transcriptBusy = busyKey === `transcript:${id}`;

      return (
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.cardName} numberOfLines={2}>
              {name}
            </Text>
            <View
              style={[
                styles.statusPill,
                { backgroundColor: pill.bg, borderColor: pill.border },
              ]}
            >
              <Text style={[styles.statusPillText, { color: pill.color }]}>{statusValue}</Text>
            </View>
          </View>
          <Text style={styles.cardId}>ID · {customerId}</Text>
          {mob ? (
            <Text style={styles.cardLine}>Mobile · {maskMobile(mob, canShowMobile)}</Text>
          ) : null}
          {place ? <Text style={styles.cardLine}>{place}</Text> : null}
          <Text style={styles.cardLine}>
            Bot {botNo}
            {rowLang !== '—' ? ` · ${rowLang}` : ''}
          </Text>
          <View style={styles.outcomeRow}>
            {OUTCOME_YES_FILTER_KEYS.map((key) => {
              const field = pickAutomationBotOutcomeField(outcome, key);
              const value = formatAutomationBotOutcomeValue(field);
              const tone = automationBotOutcomeTone(value);
              if (key === 'linkRequested' && value === 'yes') {
                const meta = pickLinkRequestedWhatsappMeta(item, outcome);
                return (
                  <View key={key} style={[styles.outcomeChip, styles.outcomeChipDefault]}>
                    <Text style={styles.outcomeChipLabel}>{formatOutcomeYesFilterLabel(key)}</Text>
                    <Text style={styles.outcomeChipMeta} numberOfLines={1}>
                      {meta.template || 'sent'}
                    </Text>
                  </View>
                );
              }
              return (
                <View
                  key={key}
                  style={[
                    styles.outcomeChip,
                    tone === 'yes' && styles.outcomeChipYes,
                    tone === 'no' && styles.outcomeChipNo,
                    tone === 'unclear' && styles.outcomeChipUnclear,
                    tone === 'default' && styles.outcomeChipDefault,
                  ]}
                >
                  <Text style={styles.outcomeChipLabel}>{formatOutcomeYesFilterLabel(key)}</Text>
                  <Text
                    style={[
                      styles.outcomeChipValue,
                      tone === 'yes' && styles.outcomeChipValueYes,
                      tone === 'no' && styles.outcomeChipValueNo,
                      tone === 'unclear' && styles.outcomeChipValueUnclear,
                    ]}
                  >
                    {value}
                  </Text>
                </View>
              );
            })}
          </View>
          {summary !== '—' ? (
            <Text style={styles.cardLine} numberOfLines={2}>
              Summary · {summary}
            </Text>
          ) : null}
          {wa.label !== '—' ? (
            <Text style={styles.cardLine} numberOfLines={1}>
              WhatsApp · {wa.label}
              {canShowMobile && wa.primary ? ` · ${wa.primary}` : ''}
            </Text>
          ) : null}
          {comment.text ? (
            <Text style={styles.cardLine} numberOfLines={2}>
              Comment · {comment.text}
            </Text>
          ) : null}
          {comment.name ? (
            <Text style={styles.cardLine} numberOfLines={1}>
              {comment.name}
            </Text>
          ) : null}
          {comment.at ? (
            <Text style={styles.cardLine} numberOfLines={1}>
              {formatAutomationBotCommentedAt(comment.at)}
            </Text>
          ) : null}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => openOutcomeDetails(item)}
              accessibilityLabel="Outcome details"
            >
              <MaterialCommunityIcons name="information-outline" size={16} color={colors.primary} />
              <Text style={styles.actionBtnText}>Outcome</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => openComment(item)}
              accessibilityLabel="Add comment"
            >
              <MaterialCommunityIcons name="comment-outline" size={16} color={colors.primary} />
              <Text style={styles.actionBtnText}>Comment</Text>
            </TouchableOpacity>
            {showRecording ? (
              <>
                <TouchableOpacity
                  style={[styles.actionBtn, Boolean(busyKey) && styles.actionBtnDisabled]}
                  disabled={Boolean(busyKey)}
                  onPress={() => void playRecording(item)}
                  accessibilityLabel="Play recording"
                >
                  {playBusy ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <MaterialCommunityIcons name="play" size={16} color={colors.primary} />
                  )}
                  <Text style={styles.actionBtnText}>Play</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, Boolean(busyKey) && styles.actionBtnDisabled]}
                  disabled={Boolean(busyKey)}
                  onPress={() => void downloadRecording(item)}
                  accessibilityLabel="Download recording"
                >
                  {downloadBusy ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <MaterialCommunityIcons name="download" size={16} color={colors.primary} />
                  )}
                  <Text style={styles.actionBtnText}>Save</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, Boolean(busyKey) && styles.actionBtnDisabled]}
                  disabled={Boolean(busyKey)}
                  onPress={() => void openTranscript(item)}
                  accessibilityLabel="Transcript"
                >
                  {transcriptBusy ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <MaterialCommunityIcons
                      name="file-document-outline"
                      size={16}
                      color={colors.primary}
                    />
                  )}
                  <Text style={styles.actionBtnText}>Transcript</Text>
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        </View>
      );
    },
    [
      busyKey,
      canShowMobile,
      downloadRecording,
      openComment,
      openOutcomeDetails,
      openTranscript,
      playRecording,
    ],
  );

  const listFooter = useMemo(() => {
    if (totalPages <= 1) return null;
    return (
      <View style={styles.footer}>
        <TouchableOpacity
          disabled={page <= 1 || loading}
          onPress={() => setPage((p) => Math.max(1, p - 1))}
        >
          <Text style={[styles.footerBtn, (page <= 1 || loading) && styles.footerBtnDisabled]}>
            Prev
          </Text>
        </TouchableOpacity>
        <Text style={styles.footerMeta}>
          {page} / {totalPages}
        </Text>
        <TouchableOpacity
          disabled={page >= totalPages || loading}
          onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
        >
          <Text
            style={[
              styles.footerBtn,
              (page >= totalPages || loading) && styles.footerBtnDisabled,
            ]}
          >
            Next
          </Text>
        </TouchableOpacity>
      </View>
    );
  }, [totalPages, page, loading]);

  return (
    <>
      <ScreenFlatList
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: listBottomPad }]}
        data={filteredCalls}
        keyExtractor={(item, index) => callIdOf(item) || String(index)}
        renderItem={renderItem}
        listHeader={listHeader}
        listFooter={listFooter}
        loading={loading}
        emptyMessage="No automation bot calls"
        refreshing={loading}
        onRefresh={() => {
          void fetchCalls();
          void fetchCounts();
        }}
        extraData={`${busyKey}:${languageFilter}`}
      />

      <RecordingPlayerModal
        visible={playOpen && Boolean(recordingUrl || localRecordingUri)}
        url={recordingUrl}
        localUri={localRecordingUri}
        onClose={() => {
          setPlayOpen(false);
          setRecordingUrl(null);
          setLocalRecordingUri(null);
        }}
      />

      <Modal
        visible={transcriptOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setTranscriptOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <TouchableWithoutFeedback onPress={() => setTranscriptOpen(false)}>
            <View style={styles.modalBackdropTouch} />
          </TouchableWithoutFeedback>
          <View style={[styles.modalSheet, { paddingBottom: sheetBottomPad }]}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeaderRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.modalTitle}>Transcript</Text>
                <Text style={styles.modalHint} numberOfLines={1}>
                  {transcriptTitle}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setTranscriptOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityLabel="Close transcript"
              >
                <Text style={styles.modalCloseX}>✕</Text>
              </TouchableOpacity>
            </View>
            {transcriptLoading ? (
              <ActivityIndicator color={colors.primary} style={{ marginVertical: 24 }} />
            ) : (
              <ScrollView
                style={styles.modalScroll}
                contentContainerStyle={styles.modalScrollContent}
                showsVerticalScrollIndicator
                keyboardShouldPersistTaps="handled"
              >
                <Text style={styles.modalBody} selectable>
                  {transcriptText}
                </Text>
              </ScrollView>
            )}
            <TouchableOpacity
              style={styles.modalPrimaryBtn}
              onPress={() => setTranscriptOpen(false)}
            >
              <Text style={styles.modalPrimaryBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={commentOpen}
        transparent
        animationType="slide"
        onRequestClose={() => !commentSaving && setCommentOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <TouchableWithoutFeedback onPress={() => !commentSaving && setCommentOpen(false)}>
            <View style={styles.modalBackdropTouch} />
          </TouchableWithoutFeedback>
          <View style={[styles.modalSheet, { paddingBottom: sheetBottomPad }]}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeaderRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.modalTitle}>Add Comment</Text>
                <Text style={styles.modalHint} numberOfLines={2}>
                  {commentUserLabel} · {commentCallSid}
                </Text>
              </View>
              <TouchableOpacity
                disabled={commentSaving}
                onPress={() => setCommentOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityLabel="Close comment"
              >
                <Text style={styles.modalCloseX}>✕</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.commentInput}
              value={commentText}
              onChangeText={setCommentText}
              placeholder="Enter comment"
              placeholderTextColor={colors.muted}
              multiline
              editable={!commentSaving}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalGhostBtn}
                disabled={commentSaving}
                onPress={() => setCommentOpen(false)}
              >
                <Text style={styles.modalGhostBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalPrimaryBtn,
                  (commentSaving || !commentText.trim()) && styles.actionBtnDisabled,
                ]}
                disabled={commentSaving || !commentText.trim()}
                onPress={() => void submitComment()}
              >
                <Text style={styles.modalPrimaryBtnText}>
                  {commentSaving ? 'Saving…' : 'Save'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={outcomeOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setOutcomeOpen(false);
          setOutcomeDetail({});
          setOutcomeTitle('');
        }}
      >
        <View style={styles.modalBackdrop}>
          <TouchableWithoutFeedback
            onPress={() => {
              setOutcomeOpen(false);
              setOutcomeDetail({});
              setOutcomeTitle('');
            }}
          >
            <View style={styles.modalBackdropTouch} />
          </TouchableWithoutFeedback>
          <View style={[styles.modalSheet, { paddingBottom: sheetBottomPad }]}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeaderRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.modalTitle}>Outcome Details</Text>
                <Text style={styles.modalHint} numberOfLines={1}>
                  {outcomeTitle}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setOutcomeOpen(false);
                  setOutcomeDetail({});
                  setOutcomeTitle('');
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityLabel="Close outcome"
              >
                <Text style={styles.modalCloseX}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.modalScrollContent}
              showsVerticalScrollIndicator
            >
              {(() => {
                const wa = formatAutomationBotWhatsappSummary(outcomeDetail);
                const waObj =
                  outcomeDetail.whatsapp &&
                  typeof outcomeDetail.whatsapp === 'object' &&
                  !Array.isArray(outcomeDetail.whatsapp)
                    ? (outcomeDetail.whatsapp as Record<string, unknown>)
                    : null;
                const tokens =
                  outcomeDetail.tokens &&
                  typeof outcomeDetail.tokens === 'object' &&
                  !Array.isArray(outcomeDetail.tokens)
                    ? (outcomeDetail.tokens as Record<string, unknown>)
                    : null;
                const judgedAt = outcomeDetail.judgedAt;
                const judgedLabel =
                  judgedAt == null || judgedAt === ''
                    ? '—'
                    : (() => {
                        const d = new Date(String(judgedAt));
                        return Number.isNaN(d.getTime())
                          ? String(judgedAt)
                          : d.toLocaleString();
                      })();
                return (
                  <>
                    <View style={styles.outcomeMetaGrid}>
                      {(
                        [
                          ['Status', String(outcomeDetail.status || '—')],
                          ['Model', String(outcomeDetail.model || '—')],
                          ['Judged At', judgedLabel],
                          [
                            'Bot Speak Language',
                            formatAutomationBotOutcomeLanguages({}, outcomeDetail),
                          ],
                        ] as const
                      ).map(([label, value]) => (
                        <View key={label} style={styles.outcomeDetailPanel}>
                          <Text style={styles.outcomeDetailLabel}>{label}</Text>
                          <Text style={styles.outcomeDetailValue}>{value}</Text>
                        </View>
                      ))}
                    </View>

                    <View style={styles.outcomeDetailPanel}>
                      <Text style={styles.outcomeDetailLabel}>Summary</Text>
                      <Text style={styles.outcomeDetailValue}>
                        {formatAutomationBotOutcomeSummary(outcomeDetail)}
                      </Text>
                    </View>

                    <View style={styles.outcomeRow}>
                      {OUTCOME_YES_FILTER_KEYS.map((key) => {
                        const field = pickAutomationBotOutcomeField(outcomeDetail, key);
                        const value = formatAutomationBotOutcomeValue(field);
                        const tone = automationBotOutcomeTone(value);
                        return (
                          <View
                            key={key}
                            style={[
                              styles.outcomeChip,
                              tone === 'yes' && styles.outcomeChipYes,
                              tone === 'no' && styles.outcomeChipNo,
                              tone === 'unclear' && styles.outcomeChipUnclear,
                              tone === 'default' && styles.outcomeChipDefault,
                            ]}
                          >
                            <View style={styles.outcomeChipHead}>
                              <Text style={styles.outcomeChipTitle}>{humanizeOutcomeKey(key)}</Text>
                              <Text
                                style={[
                                  styles.outcomeChipBadge,
                                  tone === 'yes' && styles.outcomeChipValueYes,
                                  tone === 'no' && styles.outcomeChipValueNo,
                                  tone === 'unclear' && styles.outcomeChipValueUnclear,
                                ]}
                              >
                                {value}
                              </Text>
                            </View>
                            <Text style={styles.outcomeChipMeta}>
                              Confidence: {field.confidence != null ? field.confidence : '—'}
                            </Text>
                            <Text style={styles.outcomeChipMeta}>
                              {field.evidence || 'No evidence'}
                            </Text>
                          </View>
                        );
                      })}
                    </View>

                    <View style={styles.outcomeDetailPanel}>
                      <View style={styles.outcomeChipHead}>
                        <Text style={styles.outcomeChipTitle}>WhatsApp</Text>
                        <Text
                          style={[
                            styles.outcomeChipBadge,
                            automationBotOutcomeTone(wa.label) === 'yes' &&
                              styles.outcomeChipValueYes,
                            automationBotOutcomeTone(wa.label) === 'no' &&
                              styles.outcomeChipValueNo,
                            automationBotOutcomeTone(wa.label) === 'unclear' &&
                              styles.outcomeChipValueUnclear,
                          ]}
                        >
                          {wa.label}
                        </Text>
                      </View>
                      <Text style={styles.outcomeChipMeta}>
                        Primary number: {canShowMobile ? wa.primary || '—' : '••••'}
                      </Text>
                      <Text style={styles.outcomeChipMeta}>
                        Numbers count: {waObj?.numbersCount ?? '—'}
                      </Text>
                      <Text style={styles.outcomeChipMeta}>
                        {String(waObj?.evidence || '').trim() || 'No evidence'}
                      </Text>
                    </View>

                    {tokens ? (
                      <View style={styles.outcomeMetaGrid}>
                        <View style={styles.outcomeDetailPanel}>
                          <Text style={styles.outcomeDetailLabel}>Tokens In</Text>
                          <Text style={styles.outcomeDetailValue}>
                            {String(tokens.input ?? '—')}
                          </Text>
                        </View>
                        <View style={styles.outcomeDetailPanel}>
                          <Text style={styles.outcomeDetailLabel}>Tokens Out</Text>
                          <Text style={styles.outcomeDetailValue}>
                            {String(tokens.output ?? '—')}
                          </Text>
                        </View>
                      </View>
                    ) : null}
                  </>
                );
              })()}
            </ScrollView>
            <TouchableOpacity
              style={styles.modalPrimaryBtn}
              onPress={() => {
                setOutcomeOpen(false);
                setOutcomeDetail({});
                setOutcomeTitle('');
              }}
            >
              <Text style={styles.modalPrimaryBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}
