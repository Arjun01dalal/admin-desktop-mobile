import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import CallIcon from '@mui/icons-material/Call';
import PhoneInTalkOutlinedIcon from '@mui/icons-material/PhoneInTalkOutlined';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { toast } from 'react-toastify';
import {
  AUTOMATION_BOT_LANGUAGE_OPTIONS,
  AUTOMATION_BOT_STATE_OPTIONS,
  CLIENT_NAMES,
  OUTCOME_YES_FILTER_KEYS,
  automationBotCallId,
  automationBotCallSid,
  automationBotHasRecordingActions,
  automationBotOutcomeFieldTooltip,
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
  sanitizeGtelPhone,
  toDdMmYyyy,
  unwrapAutomationBotCallDetail,
  type AutomationBotDurationPreset,
  type AutomationBotDurationSort,
  type AutomationBotOutcomeField,
  type OutcomeYesFilters,
} from '@astro/shared';
import { secureApi } from '@/api/secureClient';
import { hasPermission, Permissions } from '@/auth/permissions';
import { CollapsibleFilterPanel } from '@/components/CollapsibleFilterPanel';
import { CommonTable, CopyText, type CommonTableColumn } from '@/components/CommonTable';
import { RecordingPlayerDialog } from '@/components/RecordingPlayerDialog';
import { TablePanel } from '@/components/TablePanel';
import { useGtelClickToCall } from '@/screens/panel/gtel/useGtelClickToCall';
import { gtelIconBtnSx } from '@/screens/panel/gtel/styles';
import { getStoredUser, todayIST } from '@/utils/dates';
import { maskMobile } from '@/screens/panel/shared';
import type { StoredCallerUser } from './utils';

type NavState = {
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

const STATUS_OPTIONS = [
  '',
  'completed',
  'unsuccessful',
  'queued',
  'dialing',
  'dialed',
  'in-progress',
  'busy',
  'failed',
  'no-answer',
  'deleted',
] as const;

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

function formatDuration(seconds: unknown): string {
  const total = Number(seconds) || 0;
  if (total <= 0) return '—';
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60)
    .toString()
    .padStart(2, '0');
  return `${m}:${s}`;
}

function formatMaybeDate(value: unknown): string {
  if (value == null || value === '') return '—';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN');
}

function formatStatusLabel(status: string): string {
  return String(status || '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function pickLastPlayed(row: CallRow): unknown {
  return (
    row.lastPlayed ||
    row.lastPlayedDate ||
    row.last_played ||
    row.lastPlayedAt ||
    row.last_played_date ||
    ''
  );
}

function pickBotNo(row: CallRow): string {
  const v = row.bot_id ?? row.botId ?? row.bot_no ?? row.botNo;
  if (v == null || v === '') return '—';
  return String(v);
}

function pickBatchId(row: CallRow): string {
  return String(
    row.automation_batch_id ||
      row.automationBatchId ||
      row.batch_id ||
      row.batchId ||
      '—',
  );
}

function pickMobile(row: CallRow): string {
  return String(
    row.phone_number || row.mobile || row.mobileNo || row.userMobile || row.phone || '',
  ).trim();
}

function pickCustomerId(row: CallRow): string {
  return String(row.customerId || row.dpId || row.userId || row._id || '').trim();
}

function pickRowUserId(row: CallRow): string {
  return String(
    row.customerId || row.userId || row.user_id || row.dp_id || row.dpId || '',
  ).trim();
}

function pickClientName(row: CallRow): string {
  return String(row.client_name || row.clientName || row.name || row.userName || '—');
}

function pickCallSid(row: CallRow): string {
  return automationBotCallSid(row);
}

function pickComment(row: CallRow): string {
  return pickAutomationBotCommentMeta(row).text;
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: mimeType || 'audio/mpeg' }));
}

/** Dig through secureApi envelopes until counts/list fields appear. */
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

function statusTone(status: string): { bg: string; color: string; border: string } {
  const key = status.toLowerCase();
  if (key === 'completed') {
    return { bg: 'rgba(34,197,94,0.12)', color: '#4ade80', border: 'rgba(34,197,94,0.35)' };
  }
  if (BAD_STATUSES.has(key)) {
    return { bg: 'rgba(248,113,113,0.12)', color: '#f87171', border: 'rgba(248,113,113,0.35)' };
  }
  if (key === 'in-progress' || key === 'dialing' || key === 'queued' || key === 'dialed') {
    return { bg: 'rgba(96,165,250,0.12)', color: '#60a5fa', border: 'rgba(96,165,250,0.35)' };
  }
  return { bg: 'rgba(148,163,184,0.12)', color: '#cbd5e1', border: 'rgba(148,163,184,0.35)' };
}

function outcomeChipSx(value: string) {
  const tone = automationBotOutcomeTone(value);
  if (tone === 'yes') {
    return { bg: 'rgba(34,197,94,0.14)', color: '#4ade80', border: 'rgba(34,197,94,0.4)' };
  }
  if (tone === 'no') {
    return { bg: 'rgba(248,113,113,0.14)', color: '#f87171', border: 'rgba(248,113,113,0.4)' };
  }
  if (tone === 'unclear') {
    return { bg: 'rgba(251,191,36,0.14)', color: '#fbbf24', border: 'rgba(251,191,36,0.4)' };
  }
  return { bg: 'rgba(148,163,184,0.10)', color: '#94a3b8', border: 'rgba(148,163,184,0.28)' };
}

function OutcomeValueChip({
  field,
  value,
}: {
  field: AutomationBotOutcomeField;
  value: string;
}) {
  const tip = automationBotOutcomeFieldTooltip(field);
  const tone = outcomeChipSx(value);
  const chip = (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        px: 1,
        py: 0.2,
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 700,
        textTransform: 'lowercase',
        bgcolor: tone.bg,
        color: tone.color,
        border: `1px solid ${tone.border}`,
        lineHeight: 1.35,
        flexShrink: 0,
      }}
    >
      {value}
    </Box>
  );
  return tip ? <Tooltip title={tip}>{chip}</Tooltip> : chip;
}

const outcomePanelSx = {
  bgcolor: 'rgba(148,163,184,0.06)',
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: 2,
  p: 1.25,
} as const;

const outcomeLabelSx = {
  display: 'block',
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.03em',
  textTransform: 'uppercase',
  color: 'text.secondary',
  mb: 0.5,
} as const;

type CountCardProps = {
  label: string;
  value: number;
  active?: boolean;
  tone?: 'default' | 'ok' | 'bad';
  icon?: ReactNode;
  onClick: () => void;
};

function CountCard({ label, value, active, tone = 'default', icon, onClick }: CountCardProps) {
  const accent =
    tone === 'ok' ? '#4ade80' : tone === 'bad' ? '#f87171' : active ? '#ff9f0a' : '#94a3b8';
  return (
    <Box
      component="button"
      type="button"
      onClick={onClick}
      sx={{
        minWidth: 118,
        px: 1.5,
        py: 1.1,
        borderRadius: 2,
        border: '1px solid',
        borderColor: active ? accent : 'divider',
        bgcolor:
          tone === 'ok'
            ? 'rgba(34,197,94,0.08)'
            : tone === 'bad'
              ? 'rgba(248,113,113,0.08)'
              : active
                ? 'rgba(255,159,10,0.10)'
                : 'rgba(255,255,255,0.03)',
        boxShadow: active ? `inset 0 0 0 1px ${accent}` : 'none',
        cursor: 'pointer',
        textAlign: 'left',
        font: 'inherit',
        color: 'inherit',
        transition: 'border-color 0.15s ease, background-color 0.15s ease, transform 0.1s ease',
        '&:hover': {
          borderColor: accent,
          transform: 'translateY(-1px)',
        },
      }}
    >
      <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mb: 0.25 }}>
        {icon}
        <Typography variant="caption" color="text.secondary" fontWeight={700}>
          {label}
        </Typography>
      </Stack>
      <Typography variant="h6" fontWeight={800} sx={{ lineHeight: 1.15, color: accent }}>
        {value}
      </Typography>
    </Box>
  );
}

export function AutomationBotCallsPage() {
  const location = useLocation();
  const nav = (location.state || {}) as NavState;
  const user = getStoredUser<StoredCallerUser>();
  const canShowMobile = hasPermission(Permissions.show_mobile, user);
  const { startC2c, isCalling } = useGtelClickToCall();
  const stateOptions = AUTOMATION_BOT_STATE_OPTIONS;

  const reason = String(nav.reason || 'yesterday_not_today')
    .toLowerCase()
    .replace(/\s+/g, '_')
    .trim();
  const pageLabel = nav.label || formatAutomationBotLabel(reason);

  const [startDate, setStartDate] = useState(() => toInputDate(nav.startDate) || todayIST());
  const [endDate, setEndDate] = useState(() => toInputDate(nav.endDate) || todayIST());
  const [status, setStatus] = useState(() => String(nav.status || '').trim());
  const [dpId, setDpId] = useState('');
  const [mobile, setMobile] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [appNameFilter, setAppNameFilter] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');
  const [botNoFilter, setBotNoFilter] = useState('');
  const [appliedDpId, setAppliedDpId] = useState('');
  const [appliedMobile, setAppliedMobile] = useState('');
  const [appliedState, setAppliedState] = useState('');
  const [appliedCity, setAppliedCity] = useState('');
  const [appliedAppName, setAppliedAppName] = useState('');
  const [appliedBotNo, setAppliedBotNo] = useState('');
  const [durationPreset, setDurationPreset] = useState<AutomationBotDurationPreset>('all');
  const [durationSort, setDurationSort] = useState<AutomationBotDurationSort>('default');
  const [outcomeYesFilters, setOutcomeYesFilters] = useState<OutcomeYesFilters>(emptyOutcomeYesFilters);
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(50);
  const [loading, setLoading] = useState(false);
  const [countsLoading, setCountsLoading] = useState(false);
  const [calls, setCalls] = useState<CallRow[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [callCounts, setCallCounts] = useState<CallCounts | null>(null);
  const loadGenRef = useRef(0);
  const blobUrlRef = useRef('');
  const [busyKey, setBusyKey] = useState('');
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [blobAudioUrl, setBlobAudioUrl] = useState('');
  const [playOpen, setPlayOpen] = useState(false);
  const [playLabel, setPlayLabel] = useState('');
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [transcriptLoading, setTranscriptLoading] = useState(false);
  const [transcriptCall, setTranscriptCall] = useState<CallRow | null>(null);
  const [commentOpen, setCommentOpen] = useState(false);
  const [commentSaving, setCommentSaving] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentCallSid, setCommentCallSid] = useState('');
  const [commentUserLabel, setCommentUserLabel] = useState('');
  const [commentRowKey, setCommentRowKey] = useState('');
  const [outcomeOpen, setOutcomeOpen] = useState(false);
  const [outcomeTitle, setOutcomeTitle] = useState('');
  const [outcomeDetail, setOutcomeDetail] = useState<Record<string, unknown>>({});

  const clearBlobUrl = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = '';
    }
    setBlobAudioUrl('');
  }, []);

  useEffect(() => () => clearBlobUrl(), [clearBlobUrl]);

  const fetchCallById = useCallback(async (id: string) => {
    const res = await secureApi('caller.getAutomationBotCallById', { id });
    if (!res.ok) throw new Error(res.message || 'Failed to load call detail');
    return unwrapAutomationBotCallDetail(res.data, id);
  }, []);

  const loadRecordingBase64 = useCallback(async (id: string) => {
    const res = await secureApi<{ base64?: string; mimeType?: string }>(
      'caller.getAutomationBotRecording',
      { id },
    );
    if (!res.ok) throw new Error(res.message || 'Failed to load recording');
    const base64 = String(res.data?.base64 || '');
    if (!base64) throw new Error('Recording is empty');
    return {
      base64,
      mimeType: String(res.data?.mimeType || 'audio/mpeg'),
    };
  }, []);

  const openTranscript = useCallback(
    async (row: CallRow) => {
      const id = callIdOf(row);
      if (!id) {
        toast.error('Call id missing');
        return;
      }
      setTranscriptOpen(true);
      setTranscriptLoading(true);
      setTranscriptCall(null);
      setBusyKey(`transcript:${id}`);
      try {
        const detail = await fetchCallById(id);
        setTranscriptCall(detail);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Failed to load transcript');
        setTranscriptOpen(false);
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
        toast.error('Call id missing');
        return;
      }
      setBusyKey(`play:${id}`);
      setPlayLabel(String(row.client_name || row.userName || id));
      setPlayOpen(true);
      clearBlobUrl();
      setRecordingUrl(null);
      try {
        const detail = await fetchCallById(id);
        setPlayLabel(String(detail.client_name || detail.userName || row.client_name || id));
        const { streamUrl, downloadUrl } = automationBotRecordingUrls(detail);
        if (!streamUrl && !downloadUrl) {
          toast.error('Recording URL not available');
          setPlayOpen(false);
          return;
        }
        // Prefer public/CDN stream when allowlisted; else auth blob (admin parity).
        if (streamUrl && /^https:\/\//i.test(streamUrl) && window.gcalc?.recordingUrl(streamUrl)) {
          setRecordingUrl(streamUrl);
          setPlayOpen(false);
          return;
        }
        const { base64, mimeType } = await loadRecordingBase64(id);
        const url = base64ToBlobUrl(base64, mimeType);
        blobUrlRef.current = url;
        setBlobAudioUrl(url);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Failed to load recording');
        setPlayOpen(false);
      } finally {
        setBusyKey('');
      }
    },
    [clearBlobUrl, fetchCallById, loadRecordingBase64],
  );

  const downloadRecording = useCallback(
    async (row: CallRow) => {
      const id = callIdOf(row);
      if (!id) {
        toast.error('Call id missing');
        return;
      }
      setBusyKey(`download:${id}`);
      try {
        const detail = await fetchCallById(id);
        const { downloadUrl, streamUrl } = automationBotRecordingUrls(detail);
        if (!downloadUrl && !streamUrl) {
          toast.error('Recording URL not available');
          return;
        }
        const { base64 } = await loadRecordingBase64(id);
        const filename = `automation-bot-${id}.mp3`;
        if (window.gcalc?.saveDownload) {
          await window.gcalc.saveDownload(filename, base64);
          toast.success('Recording saved');
        } else {
          const url = base64ToBlobUrl(base64, 'audio/mpeg');
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          a.click();
          URL.revokeObjectURL(url);
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Failed to download recording');
      } finally {
        setBusyKey('');
      }
    },
    [fetchCallById, loadRecordingBase64],
  );

  const openComment = useCallback((row: CallRow) => {
    const callSid = pickCallSid(row);
    if (!callSid) {
      toast.error('Call SID missing for comment');
      return;
    }
    setCommentCallSid(callSid);
    setCommentUserLabel(
      String(row.client_name || row.userName || pickCustomerId(row) || callSid).trim(),
    );
    setCommentRowKey(callIdOf(row) || callSid);
    setCommentText(pickComment(row));
    setCommentOpen(true);
  }, []);

  const closeComment = () => {
    if (commentSaving) return;
    setCommentOpen(false);
    setCommentText('');
    setCommentCallSid('');
    setCommentUserLabel('');
    setCommentRowKey('');
  };

  const submitComment = useCallback(async () => {
    if (!commentCallSid) {
      toast.error('Call SID missing');
      return;
    }
    if (!commentText.trim()) {
      toast.error('Please enter a comment');
      return;
    }
    const savedComment = commentText.trim();
    const rowKey = commentRowKey;
    const commentedBy = String(user?._id || user?.name || '').trim();
    const commentedByName = String(user?.name || '').trim();
    const commentedAt = new Date().toISOString();
    setCommentSaving(true);
    try {
      const res = await secureApi('callLogs.updateCallData', {
        call_sid: commentCallSid,
        comments: savedComment,
        commented_by: commentedBy,
      });
      if (!res.ok) {
        toast.error(res.message || 'Failed to add comment');
        return;
      }
      if (rowKey) {
        setCalls((prev) =>
          prev.map((row) => {
            const key = callIdOf(row) || pickCallSid(row);
            if (key !== rowKey) return row;
            return {
              ...row,
              comment: savedComment,
              comments: savedComment,
              commented_by: commentedBy,
              commented_by_id: commentedBy,
              commented_by_name: commentedByName || commentedBy,
              commented_at: commentedAt,
            };
          }),
        );
      }
      toast.success('Comment added');
      setCommentOpen(false);
      setCommentText('');
      setCommentCallSid('');
      setCommentUserLabel('');
      setCommentRowKey('');
    } finally {
      setCommentSaving(false);
    }
  }, [commentCallSid, commentRowKey, commentText, user?._id, user?.name]);



  const durationFilter = useMemo(() => durationPresetParams(durationPreset), [durationPreset]);
  const sortFilter = useMemo(() => durationSortParams(durationSort), [durationSort]);

  const fetchCalls = useCallback(async () => {
    const gen = ++loadGenRef.current;
    setLoading(true);
    try {
      const filter: Record<string, unknown> = {
        reason,
        startDate: toDdMmYyyy(startDate),
        endDate: toDdMmYyyy(endDate),
        index: Math.max(1, page),
        limit: itemsPerPage,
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
      if (!res.ok) {
        toast.error(res.message || 'Failed to load automation bot calls');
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
    itemsPerPage,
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
      if (!res.ok) {
        setCallCounts(null);
        toast.error(res.message || 'Failed to load call counts');
        return;
      }
      let next = parseCallCounts(res.data, reason);

      // Align tiles with list when duration filter is active (admin parity).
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
              next = {
                ...next,
                successful,
                unsuccessful,
                total,
              };
            }
          }
        } catch {
          /* keep counts response */
        }
      }

      setCallCounts(next);
    } catch {
      setCallCounts(null);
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

  /** Language filter is client-side only (current page list). */
  const filteredCalls = useMemo(
    () => filterAutomationBotCallsByLanguage(calls, languageFilter),
    [calls, languageFilter],
  );

  const openOutcomeDetails = useCallback((row: CallRow) => {
    const outcome = pickAutomationBotOutcome(row);
    if (!Object.keys(outcome).length) {
      toast.info('No outcome details for this call');
      return;
    }
    setOutcomeTitle(String(row.client_name || row.userName || pickCustomerId(row) || 'Call'));
    setOutcomeDetail(outcome);
    setOutcomeOpen(true);
  }, []);

  const outcomeFieldRows = useMemo(
    () =>
      OUTCOME_YES_FILTER_KEYS.map((key) => {
        const field = pickAutomationBotOutcomeField(outcomeDetail, key);
        return {
          key,
          label: humanizeOutcomeKey(key),
          value: formatAutomationBotOutcomeValue(field),
          confidence: field.confidence != null ? Number(field.confidence) : null,
          evidence: field.evidence || '',
        };
      }),
    [outcomeDetail],
  );

  const applySearch = () => {
    setPage(1);
    setAppliedDpId(dpId.trim());
    setAppliedMobile(canShowMobile ? mobile.trim() : '');
    setAppliedState(stateFilter.trim());
    setAppliedCity(cityFilter.trim());
    setAppliedAppName(appNameFilter.trim());
    setAppliedBotNo(botNoFilter.trim());
  };

  const setStatusFilter = (next: string) => {
    setPage(1);
    setStatus(next);
  };

  const setOutcomeYesFilter = (key: (typeof OUTCOME_YES_FILTER_KEYS)[number], value: string) => {
    setPage(1);
    setOutcomeYesFilters((prev) => ({ ...prev, [key]: value }));
  };

  const extraStatuses = useMemo(
    () =>
      (callCounts?.statuses || []).filter(
        (s) => !['completed', 'unsuccessful'].includes(s.status),
      ),
    [callCounts],
  );

  const columns = useMemo<CommonTableColumn<CallRow>[]>(() => {
    const cols: CommonTableColumn<CallRow>[] = [
      {
        id: 'sr',
        label: '#',
        width: 56,
        render: (_r, i) => (page - 1) * itemsPerPage + i + 1,
      },
      {
        id: 'client',
        label: 'Client',
        render: (r) => pickClientName(r),
      },
      {
        id: 'customerId',
        label: 'Customer ID',
        render: (r) => {
          const id = pickCustomerId(r);
          return id ? <CopyText value={id} /> : '—';
        },
      },
    ];
    // Admin parity: Mobile column always present; number gated by show_mobile, C2C by phone.
    cols.push({
      id: 'mobile',
      label: 'Mobile',
      width: 150,
      cellSx: { whiteSpace: 'nowrap', overflow: 'hidden', maxWidth: 160 },
      render: (r) => {
        const mob = pickMobile(r);
        if (!mob) return '—';
        const phone = sanitizeGtelPhone(mob);
        const calling = Boolean(phone) && isCalling(mob);
        return (
          <Stack alignItems="center" justifyContent="center" spacing={0.4} sx={{ minWidth: 0 }}>
            {canShowMobile ? <CopyText value={mob} /> : (
              <Typography sx={{ fontSize: 12, fontWeight: 600 }}>{maskMobile(mob, false)}</Typography>
            )}
            {phone ? (
              <Tooltip title="C2C Call">
                <span>
                  <IconButton
                    size="small"
                    aria-label="C2C Call"
                    disabled={calling}
                    onClick={(e) => {
                      e.stopPropagation();
                      void startC2c(mob, pickRowUserId(r) || undefined);
                    }}
                    sx={{
                      ...gtelIconBtnSx,
                      width: 26,
                      height: 26,
                      p: 0.3,
                    }}
                  >
                    {calling ? (
                      <CircularProgress size={11} color="inherit" />
                    ) : (
                      <CallIcon sx={{ fontSize: 14 }} />
                    )}
                  </IconButton>
                </span>
              </Tooltip>
            ) : null}
          </Stack>
        );
      },
    });
    cols.push(
      { id: 'state', label: 'State', render: (r) => String(r.state || '—') },
      { id: 'city', label: 'City', render: (r) => String(r.city || '—') },
      {
        id: 'app',
        label: 'App Name',
        render: (r) => String(r.app_name || r.appName || '—'),
      },
      {
        id: 'language',
        label: 'Language',
        render: (r) => formatAutomationBotRowLanguage(r),
      },
      {
        id: 'botSpeakLanguage',
        label: 'Bot Speak Language',
        width: 120,
        render: (r) => formatAutomationBotOutcomeLanguages(r),
      },
      {
        id: 'botNo',
        label: 'Bot No',
        render: (r) => pickBotNo(r),
      },
      {
        id: 'batch',
        label: 'Batch ID',
        render: (r) => pickBatchId(r),
      },
      {
        id: 'lastPlayed',
        label: 'Last Played',
        render: (r) => formatMaybeDate(pickLastPlayed(r)),
      },
      {
        id: 'status',
        label: 'Status',
        render: (r) => {
          const value = String(r.status || '—');
          const tone = statusTone(value);
          return (
            <Box
              component="span"
              sx={{
                display: 'inline-block',
                px: 0.9,
                py: 0.25,
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 700,
                bgcolor: tone.bg,
                color: tone.color,
                border: `1px solid ${tone.border}`,
                textTransform: 'capitalize',
              }}
            >
              {value}
            </Box>
          );
        },
      },
      ...OUTCOME_YES_FILTER_KEYS.map((key) => ({
        id: `outcome_${key}`,
        label: formatOutcomeYesFilterLabel(key),
        width: key === 'linkRequested' ? 140 : 110,
        render: (r: CallRow) => {
          const outcome = pickAutomationBotOutcome(r);
          const field = pickAutomationBotOutcomeField(outcome, key);
          const value = formatAutomationBotOutcomeValue(field);
          if (key === 'linkRequested' && value === 'yes') {
            const wa = pickLinkRequestedWhatsappMeta(r, outcome);
            return (
              <Tooltip title={automationBotOutcomeFieldTooltip(field) || 'Link requested'}>
                <Stack spacing={0.15} sx={{ minWidth: 0 }}>
                  <Typography variant="caption" sx={{ fontSize: 10, color: 'text.secondary' }}>
                    {wa.sentAt == null || wa.sentAt === '' ? '—' : formatMaybeDate(wa.sentAt)}
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ fontSize: 10, fontWeight: 600, color: '#93c5fd' }}
                    noWrap
                  >
                    {wa.template || '—'}
                  </Typography>
                </Stack>
              </Tooltip>
            );
          }
          return <OutcomeValueChip field={field} value={value} />;
        },
      })),
      {
        id: 'whatsapp',
        label: 'WhatsApp',
        width: 120,
        render: (r) => {
          const outcome = pickAutomationBotOutcome(r);
          const wa = formatAutomationBotWhatsappSummary(outcome);
          return (
            <Tooltip title={wa.tip} disableHoverListener={!wa.tip}>
              <Stack spacing={0.2} alignItems="flex-start">
                <OutcomeValueChip field={{ value: wa.label }} value={wa.label} />
                {canShowMobile ? (
                  <Typography variant="caption" sx={{ fontSize: 10, color: 'text.secondary' }}>
                    {wa.primary || '—'}
                  </Typography>
                ) : null}
              </Stack>
            </Tooltip>
          );
        },
      },
      {
        id: 'outcomeSummary',
        label: 'Summary',
        width: 180,
        render: (r) => {
          const summary = formatAutomationBotOutcomeSummary(pickAutomationBotOutcome(r));
          return (
            <Tooltip title={summary !== '—' ? summary : ''} disableHoverListener={summary === '—'}>
              <Typography
                variant="body2"
                sx={{
                  fontSize: 11,
                  maxWidth: 180,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {summary}
              </Typography>
            </Tooltip>
          );
        },
      },
      {
        id: 'duration',
        label: 'Duration',
        render: (r) =>
          formatDuration(r.call_duration ?? r.duration ?? r.callDuration ?? r.talkTime),
      },
      {
        id: 'reason',
        label: 'Reason',
        render: (r) => formatAutomationBotLabel(String(r.reason || reason)),
      },
      {
        id: 'completed',
        label: 'Completed',
        render: (r) =>
          formatMaybeDate(r.completed_at || r.completedAt || r.updatedAt || r.updated_at),
      },
      {
        id: 'callSid',
        label: 'Call SID',
        render: (r) => {
          const sid = pickCallSid(r);
          return sid ? <CopyText value={sid} /> : '—';
        },
      },
      {
        id: 'comment',
        label: 'Comment',
        width: 160,
        render: (r) => {
          const meta = pickAutomationBotCommentMeta(r);
          const commentedAt = formatAutomationBotCommentedAt(meta.at);
          if (!meta.text && !meta.name && !commentedAt) return '—';
          return (
            <Stack spacing={0.15}>
              <Typography variant="body2" sx={{ fontSize: 11 }}>
                {meta.text || '—'}
              </Typography>
              {meta.name ? (
                <Typography variant="caption" color="text.secondary">
                  {meta.name}
                </Typography>
              ) : null}
              {commentedAt ? (
                <Typography variant="caption" color="text.secondary">
                  {commentedAt}
                </Typography>
              ) : null}
            </Stack>
          );
        },
      },
      {
        id: 'action',
        label: 'Action',
        width: 160,
        cellSx: {
          whiteSpace: 'nowrap',
          overflow: 'visible',
          textOverflow: 'clip',
        },
        render: (r) => {
          const id = callIdOf(r);
          const playBusy = busyKey === `play:${id}`;
          const downloadBusy = busyKey === `download:${id}`;
          const transcriptBusy = busyKey === `transcript:${id}`;
          const showRecording = automationBotHasRecordingActions(r);
          return (
            <Stack direction="row" spacing={0.25} alignItems="center">
              <Tooltip title="Outcome details">
                <span>
                  <IconButton
                    size="small"
                    onClick={() => openOutcomeDetails(r)}
                    aria-label="Outcome details"
                    sx={{ color: '#67e8f9' }}
                  >
                    <InfoOutlinedIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="Add comment">
                <span>
                  <IconButton
                    size="small"
                    onClick={() => openComment(r)}
                    aria-label="Add comment"
                    sx={{ color: '#fbbf24' }}
                  >
                    <ChatBubbleOutlineIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                </span>
              </Tooltip>
              {showRecording ? (
                <>
                  <Tooltip title="Play recording">
                    <span>
                      <IconButton
                        size="small"
                        disabled={Boolean(busyKey)}
                        onClick={() => void playRecording(r)}
                        aria-label="Play recording"
                        sx={{ color: '#4ade80' }}
                      >
                        {playBusy ? (
                          <CircularProgress size={16} />
                        ) : (
                          <PlayArrowIcon sx={{ fontSize: 18 }} />
                        )}
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title="Download recording">
                    <span>
                      <IconButton
                        size="small"
                        disabled={Boolean(busyKey)}
                        onClick={() => void downloadRecording(r)}
                        aria-label="Download recording"
                        sx={{ color: '#93c5fd' }}
                      >
                        {downloadBusy ? (
                          <CircularProgress size={16} />
                        ) : (
                          <DownloadOutlinedIcon sx={{ fontSize: 18 }} />
                        )}
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title="Transcript">
                    <span>
                      <IconButton
                        size="small"
                        disabled={Boolean(busyKey)}
                        onClick={() => void openTranscript(r)}
                        aria-label="Transcript"
                        sx={{ color: '#c4b5fd' }}
                      >
                        {transcriptBusy ? (
                          <CircularProgress size={16} color="inherit" />
                        ) : (
                          <ArticleOutlinedIcon sx={{ fontSize: 18 }} />
                        )}
                      </IconButton>
                    </span>
                  </Tooltip>
                </>
              ) : null}
            </Stack>
          );
        },
      },
    );
    return cols;
  }, [
    busyKey,
    canShowMobile,
    downloadRecording,
    isCalling,
    itemsPerPage,
    openComment,
    openOutcomeDetails,
    openTranscript,
    page,
    playRecording,
    reason,
    startC2c,
  ]);

  const filterSummary = [
    startDate && endDate ? `${startDate} → ${endDate}` : null,
    languageFilter
      ? `${filteredCalls.length} / ${calls.length} on page`
      : `${totalCount} call${totalCount === 1 ? '' : 's'}`,
    status ? formatStatusLabel(status) : null,
    durationPreset !== 'all'
      ? durationPreset === 'gte_1min'
        ? '≥1 min'
        : '1–3 min'
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Box sx={{ width: '100%', maxWidth: '100%', minWidth: 0, px: 1.5, py: 1.25 }}>
      <CollapsibleFilterPanel
        title={`Automation Bot Calls · ${pageLabel}`}
        summary={filterSummary}
        defaultOpen={false}
        headerActions={
          loading || countsLoading ? <CircularProgress size={18} sx={{ mr: 0.5 }} /> : null
        }
      >
        <Stack spacing={1.75}>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
            <TextField
              size="small"
              type="date"
              label="From"
              InputLabelProps={{ shrink: true }}
              value={startDate}
              onChange={(e) => {
                setPage(1);
                setStartDate(e.target.value);
              }}
              sx={{ width: 150 }}
            />
            <TextField
              size="small"
              type="date"
              label="To"
              InputLabelProps={{ shrink: true }}
              value={endDate}
              onChange={(e) => {
                setPage(1);
                setEndDate(e.target.value);
              }}
              sx={{ width: 150 }}
            />
            <TextField
              size="small"
              select
              label="Per page"
              value={itemsPerPage}
              onChange={(e) => {
                setPage(1);
                setItemsPerPage(Number(e.target.value) || 50);
              }}
              sx={{ width: 110 }}
            >
              {[25, 50, 100, 200].map((n) => (
                <MenuItem key={n} value={n}>
                  {n}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              select
              label="Status"
              value={status}
              onChange={(e) => setStatusFilter(e.target.value)}
              sx={{ width: 150 }}
            >
              {STATUS_OPTIONS.map((s) => (
                <MenuItem key={s || 'all'} value={s}>
                  {s ? formatStatusLabel(s) : 'All'}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              select
              label="Duration"
              value={durationPreset}
              onChange={(e) => {
                setPage(1);
                const next = e.target.value as AutomationBotDurationPreset;
                setDurationPreset(next);
                if (next === 'range_1_3min' && durationSort === 'default') {
                  setDurationSort('duration_asc');
                }
              }}
              sx={{ width: 150 }}
            >
              <MenuItem value="all">All durations</MenuItem>
              <MenuItem value="gte_1min">1 min and above</MenuItem>
              <MenuItem value="range_1_3min">1–3 minutes</MenuItem>
            </TextField>
            <TextField
              size="small"
              select
              label="Sort"
              value={durationSort}
              onChange={(e) => {
                setPage(1);
                setDurationSort(e.target.value as AutomationBotDurationSort);
              }}
              sx={{ width: 150 }}
            >
              <MenuItem value="default">Default</MenuItem>
              <MenuItem value="duration_desc">Longest first</MenuItem>
              <MenuItem value="duration_asc">Shortest first</MenuItem>
            </TextField>
            <TextField
              size="small"
              label="Customer ID"
              value={dpId}
              onChange={(e) => setDpId(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') applySearch();
              }}
              sx={{ width: 150 }}
            />
            {canShowMobile ? (
              <TextField
                size="small"
                label="Mobile"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') applySearch();
                }}
                sx={{ width: 140 }}
              />
            ) : null}
            <TextField
              size="small"
              select
              label="Region"
              value={stateFilter}
              onChange={(e) => {
                const value = e.target.value;
                setStateFilter(value);
                setPage(1);
                setAppliedState(value.trim());
              }}
              sx={{ width: 120 }}
            >
              <MenuItem value="">All</MenuItem>
              {stateOptions.map((s) => (
                <MenuItem key={s} value={s}>
                  {s}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              label="City"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') applySearch();
              }}
              sx={{ width: 130 }}
            />
            <TextField
              size="small"
              select
              label="App"
              value={appNameFilter}
              onChange={(e) => {
                const value = e.target.value;
                setAppNameFilter(value);
                setPage(1);
                setAppliedAppName(value.trim());
              }}
              sx={{ width: 130 }}
            >
              <MenuItem value="">All</MenuItem>
              {CLIENT_NAMES.map((name) => (
                <MenuItem key={name} value={name}>
                  {name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              select
              label="Language"
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              sx={{ width: 140 }}
            >
              <MenuItem value="">All</MenuItem>
              {AUTOMATION_BOT_LANGUAGE_OPTIONS.map((lang) => (
                <MenuItem key={lang} value={lang}>
                  {lang.replace(/\b\w/g, (c) => c.toUpperCase())}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              label="Bot no"
              value={botNoFilter}
              onChange={(e) => setBotNoFilter(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') applySearch();
              }}
              sx={{ width: 110 }}
            />
            <Button
              variant="contained"
              onClick={applySearch}
              disabled={loading}
              sx={{ fontWeight: 700, textTransform: 'none', height: 40 }}
            >
              Search
            </Button>
          </Stack>

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
            <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ mr: 0.5 }}>
              Outcome Yes
            </Typography>
            {OUTCOME_YES_FILTER_KEYS.map((key) => (
              <TextField
                key={key}
                size="small"
                select
                label={formatOutcomeYesFilterLabel(key)}
                value={outcomeYesFilters[key]}
                onChange={(e) => setOutcomeYesFilter(key, e.target.value)}
                sx={{ width: 140 }}
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="yes">Yes</MenuItem>
              </TextField>
            ))}
          </Stack>

          <Box>
            {countsLoading && !callCounts ? (
              <Stack direction="row" spacing={1} alignItems="center">
                <CircularProgress size={14} />
                <Typography variant="caption" color="text.secondary">
                  Loading counts…
                </Typography>
              </Stack>
            ) : (
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <CountCard
                  label="Total"
                  value={callCounts?.total ?? totalCount}
                  active={status === ''}
                  icon={<PhoneInTalkOutlinedIcon sx={{ fontSize: 14, color: '#94a3b8' }} />}
                  onClick={() => setStatusFilter('')}
                />
                <CountCard
                  label="Successful"
                  value={callCounts?.successful ?? 0}
                  tone="ok"
                  active={status === 'completed'}
                  icon={<CheckCircleOutlineIcon sx={{ fontSize: 14, color: '#4ade80' }} />}
                  onClick={() => setStatusFilter('completed')}
                />
                <CountCard
                  label="Unsuccessful"
                  value={callCounts?.unsuccessful ?? 0}
                  tone="bad"
                  active={status === 'unsuccessful'}
                  icon={<HighlightOffIcon sx={{ fontSize: 14, color: '#f87171' }} />}
                  onClick={() => setStatusFilter('unsuccessful')}
                />
                {extraStatuses.map((s) => (
                  <CountCard
                    key={s.status}
                    label={formatStatusLabel(s.status)}
                    value={s.count}
                    tone={BAD_STATUSES.has(s.status) ? 'bad' : 'default'}
                    active={status === s.status}
                    onClick={() => setStatusFilter(s.status)}
                  />
                ))}
              </Stack>
            )}
          </Box>
        </Stack>
      </CollapsibleFilterPanel>

      <TablePanel
        footer={
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            justifyContent="space-between"
            sx={{ width: '100%' }}
          >
            <Typography variant="caption" color="text.secondary" fontWeight={600}>
              {languageFilter
                ? `Showing ${filteredCalls.length} of ${calls.length} on page · ${totalCount} total`
                : `Showing ${filteredCalls.length} of ${totalCount}`}
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              <Button
                size="small"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </Button>
              <Typography variant="caption" fontWeight={700}>
                Page {page} / {totalPages}
              </Typography>
              <Button
                size="small"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </Stack>
          </Stack>
        }
      >
        <CommonTable
          columns={columns}
          rows={filteredCalls}
          getRowKey={(r, i) => callIdOf(r) || String(i)}
          loading={loading}
          emptyMessage="No automation bot calls"
          maxHeight="100%"
        />
      </TablePanel>

      <RecordingPlayerDialog url={recordingUrl} onClose={() => setRecordingUrl(null)} />

      <Dialog
        open={playOpen}
        onClose={() => {
          setPlayOpen(false);
          clearBlobUrl();
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          Play recording
          {playLabel ? (
            <Typography component="span" variant="body2" color="text.secondary" display="block">
              {playLabel}
            </Typography>
          ) : null}
        </DialogTitle>
        <DialogContent dividers>
          {blobAudioUrl ? (
            <Box
              component="audio"
              src={blobAudioUrl}
              controls
              autoPlay
              preload="metadata"
              sx={{ display: 'block', width: '100%' }}
            />
          ) : (
            <Stack alignItems="center" py={3}>
              <CircularProgress size={28} />
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setPlayOpen(false);
              clearBlobUrl();
            }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={transcriptOpen}
        onClose={() => {
          setTranscriptOpen(false);
          setTranscriptCall(null);
        }}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>
          Transcript
          {transcriptCall ? (
            <Typography component="span" variant="body2" color="text.secondary" display="block">
              {String(transcriptCall.client_name || transcriptCall.userName || '—')} ·{' '}
              {callIdOf(transcriptCall) || '—'}
            </Typography>
          ) : null}
        </DialogTitle>
        <DialogContent dividers>
          {transcriptLoading ? (
            <Stack alignItems="center" py={3}>
              <CircularProgress size={28} />
            </Stack>
          ) : transcriptCall ? (
            (() => {
              const view = pickAutomationBotTranscript(transcriptCall);
              if (view.segments.length) {
                return (
                  <Stack spacing={1.25}>
                    {view.segments.map((seg, idx) => (
                      <Box key={idx} sx={{ p: 1, bgcolor: 'rgba(255,255,255,0.04)', borderRadius: 1 }}>
                        <Typography variant="caption" color="text.secondary" fontWeight={700}>
                          {String(seg.speaker || seg.role || `Segment ${idx + 1}`)}
                        </Typography>
                        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                          {String(seg.text || seg.content || JSON.stringify(seg))}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                );
              }
              if (view.text) {
                return (
                  <Typography
                    component="pre"
                    variant="body2"
                    sx={{ whiteSpace: 'pre-wrap', m: 0, fontFamily: 'inherit' }}
                  >
                    {view.text}
                  </Typography>
                );
              }
              if (view.raw) {
                return (
                  <Typography
                    component="pre"
                    variant="body2"
                    sx={{ whiteSpace: 'pre-wrap', m: 0, fontFamily: 'inherit' }}
                  >
                    {JSON.stringify(view.raw, null, 2)}
                  </Typography>
                );
              }
              return (
                <Typography color="text.secondary" variant="body2">
                  No transcript available
                </Typography>
              );
            })()
          ) : (
            <Typography color="text.secondary" variant="body2">
              No transcript
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setTranscriptOpen(false);
              setTranscriptCall(null);
            }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={commentOpen} onClose={closeComment} fullWidth maxWidth="sm">
        <DialogTitle>Add Comment</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" mb={1.5}>
            User: <b>{commentUserLabel || '—'}</b>
            <br />
            Call SID: <b>{commentCallSid || '—'}</b>
          </Typography>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={3}
            label="Comment"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Enter comment"
            disabled={commentSaving}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={closeComment} disabled={commentSaving}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => void submitComment()}
            disabled={commentSaving || !commentText.trim()}
          >
            {commentSaving ? 'Saving…' : 'Save Comment'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={outcomeOpen}
        onClose={() => {
          setOutcomeOpen(false);
          setOutcomeDetail({});
          setOutcomeTitle('');
        }}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, pb: 1 }}>
          Outcome Details
          {outcomeTitle ? (
            <Typography component="span" variant="body2" color="text.secondary" sx={{ fontSize: 12 }}>
              {outcomeTitle}
            </Typography>
          ) : null}
        </DialogTitle>
        <DialogContent dividers>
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
                    return Number.isNaN(d.getTime()) ? String(judgedAt) : d.toLocaleString();
                  })();

            return (
              <Stack spacing={1.75}>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                    gap: 1.25,
                  }}
                >
                  {(
                    [
                      ['Status', String(outcomeDetail.status || '—')],
                      ['Model', String(outcomeDetail.model || '—')],
                      ['Judged At', judgedLabel],
                      ['Bot Speak Language', formatAutomationBotOutcomeLanguages({}, outcomeDetail)],
                    ] as const
                  ).map(([label, value]) => (
                    <Box key={label} sx={outcomePanelSx}>
                      <Typography component="span" sx={outcomeLabelSx}>
                        {label}
                      </Typography>
                      <Typography variant="body2" fontWeight={600} sx={{ color: 'text.primary' }}>
                        {value}
                      </Typography>
                    </Box>
                  ))}
                </Box>

                <Box sx={outcomePanelSx}>
                  <Typography component="span" sx={outcomeLabelSx}>
                    Summary
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.45, color: 'text.primary' }}
                  >
                    {formatAutomationBotOutcomeSummary(outcomeDetail)}
                  </Typography>
                </Box>

                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: 1.25,
                  }}
                >
                  {outcomeFieldRows.map((row) => (
                    <Box key={row.key} sx={outcomePanelSx}>
                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        gap={1}
                        sx={{ mb: 0.75 }}
                      >
                        <Typography variant="body2" fontWeight={700}>
                          {row.label}
                        </Typography>
                        <OutcomeValueChip field={{ value: row.value }} value={row.value} />
                      </Stack>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.35 }}>
                        Confidence: {row.confidence != null ? row.confidence : '—'}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        display="block"
                        sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.4 }}
                      >
                        {row.evidence || 'No evidence'}
                      </Typography>
                    </Box>
                  ))}
                </Box>

                <Box sx={outcomePanelSx}>
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    gap={1}
                    sx={{ mb: 0.75 }}
                  >
                    <Typography variant="body2" fontWeight={700}>
                      WhatsApp
                    </Typography>
                    <OutcomeValueChip field={{ value: wa.label }} value={wa.label} />
                  </Stack>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.35 }}>
                    Primary number: {canShowMobile ? wa.primary || '—' : '••••'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.35 }}>
                    Numbers count:{' '}
                    {waObj?.numbersCount == null || waObj.numbersCount === ''
                      ? '—'
                      : String(waObj.numbersCount)}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    display="block"
                    sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.4 }}
                  >
                    {String(waObj?.evidence || '').trim() || 'No evidence'}
                  </Typography>
                </Box>

                {tokens ? (
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                      gap: 1.25,
                    }}
                  >
                    <Box sx={outcomePanelSx}>
                      <Typography component="span" sx={outcomeLabelSx}>
                        Tokens In
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {tokens.input == null || tokens.input === ''
                          ? '—'
                          : String(tokens.input)}
                      </Typography>
                    </Box>
                    <Box sx={outcomePanelSx}>
                      <Typography component="span" sx={outcomeLabelSx}>
                        Tokens Out
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {tokens.output == null || tokens.output === ''
                          ? '—'
                          : String(tokens.output)}
                      </Typography>
                    </Box>
                  </Box>
                ) : null}
              </Stack>
            );
          })()}
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setOutcomeOpen(false);
              setOutcomeDetail({});
              setOutcomeTitle('');
            }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
