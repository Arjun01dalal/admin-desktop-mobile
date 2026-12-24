/**
 * Campaign Call Start — bottom-right dock (admin CampaignCallStartModal parity).
 * Preview next lead → Call → Active Call dock → hangup → Next (load next lead).
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'react-toastify';
import CallIcon from '@mui/icons-material/Call';
import CloseIcon from '@mui/icons-material/Close';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  extractC2cNextCampaignCall,
  formatGtelBalanceDisplay,
  hydrateC2cNextCampaignCall,
  isNegativeGtelBalance,
  maskGtelPhone,
  sanitizeGtelPhone,
  type C2cNextCampaignCall,
} from '@astro/shared';
import { secureApi } from '@/api/secureClient';
import { copyToClipboard } from '@/utils/clipboard';
import { UserReportModal } from '@/screens/panel/userReport/UserReportModal';
import { useGtelAuth } from './useGtelAuth';
import { useGtelCallSession } from './GtelCallSession';
import { GtelBusyDock } from './GtelBusyDock';
import { GTEL_Z } from './gtelOverlayZIndex';
import { formatGtelStamp } from './helpers';

type Props = {
  open: boolean;
  onClose: () => void;
  canShowMobile: boolean;
  onCalled?: () => void;
};

type Phase = 'preview' | 'ended';

async function hydrateNextCall(parsed: C2cNextCampaignCall): Promise<C2cNextCampaignCall> {
  return hydrateC2cNextCampaignCall(parsed, {
    fetchUserById: async (userId) => {
      const res = await secureApi('users.getAll', {
        itemsPerPage: 10,
        pageNo: 1,
        filter: { _id: userId },
      });
      return res.ok ? res.data : null;
    },
    fetchUserByMobile: async (mobile) => {
      const digits = sanitizeGtelPhone(mobile);
      if (digits.length !== 10) return null;
      const res = await secureApi('users.getAll', {
        itemsPerPage: 10,
        pageNo: 1,
        filter: { mobile: digits },
      });
      return res.ok ? res.data : null;
    },
    fetchEncryptedUser: async (userId) => {
      const res = await secureApi('userReport.encryptedId', { userId });
      return res.ok ? res.data : null;
    },
    fetchWalletSummary: async (userId) => {
      const res = await secureApi('userReport.walletHistory', {
        itemsPerPage: 1,
        pageNo: 1,
        filter: { userId },
      });
      return res.ok ? res.data : null;
    },
  });
}

export function CampaignCallStartModal({
  open,
  onClose,
  canShowMobile,
  onCalled,
}: Props) {
  const { canShowC2c } = useGtelAuth();
  const { startC2c, callingPhone } = useGtelCallSession();
  const [loading, setLoading] = useState(false);
  const [calling, setCalling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [next, setNext] = useState<C2cNextCampaignCall | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('preview');
  /** True after this dock successfully started a C2C call; hangup → show Next. */
  const awaitingResumeRef = useRef(false);

  const loadNext = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNext(null);
    try {
      const res = await secureApi('campaign.nextCall', {});
      if (!res.ok) {
        setError(res.message || 'No next call available');
        return;
      }
      const parsed = extractC2cNextCampaignCall(res.data);
      if (!parsed) {
        setError('No pending campaign call found');
        return;
      }
      const hydrated = await hydrateNextCall(parsed);
      setNext(hydrated);
      setPhase('preview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load next call');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setNext(null);
      setError(null);
      setCalling(false);
      setReportOpen(false);
      setPhase('preview');
      awaitingResumeRef.current = false;
      return;
    }
    void loadNext();
  }, [open, loadNext]);

  const busyByActiveCall = Boolean(callingPhone);

  // After hangup, Active Call clears callingPhone — resume Call Start with Next.
  useEffect(() => {
    if (!open || busyByActiveCall) return;
    if (!awaitingResumeRef.current) return;
    awaitingResumeRef.current = false;
    setPhase('ended');
  }, [open, busyByActiveCall]);

  const startDial = async () => {
    if (phase === 'ended') {
      toast.error('Click Next to load the next lead');
      return;
    }
    if (!next?.phoneNumber || !next.campaignDataId) {
      toast.error('No campaign lead to dial');
      return;
    }
    if (!canShowC2c) {
      toast.error('C2C not available for your account');
      return;
    }
    setCalling(true);
    try {
      const ok = startC2c(
        {
          phoneNumber: next.phoneNumber,
          campaignDataId: next.campaignDataId,
          userId: next.userId || '',
          userName: next.name || '',
          appName: next.appName || '',
          lastActivity: next.lastActivity || '',
          createdAt: next.createdAt || '',
          balance: next.balance,
          bonusBalance: next.bonusBalance,
          source: 'Campaign',
        },
        undefined,
        () => {
          onCalled?.();
        },
      );
      if (!ok) {
        toast.error('Call could not be initiated');
        return;
      }
      // Keep Call Start open (paused dock) so hangup can surface Next.
      awaitingResumeRef.current = true;
    } finally {
      setCalling(false);
    }
  };

  const handleNext = async () => {
    if (loading || calling) return;
    if (busyByActiveCall) {
      toast.error('Please hang up the current call first');
      return;
    }
    await loadNext();
  };

  const openAuth = () => {
    const url = String(next?.authUrl || '').trim();
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const phoneDisplay = next
    ? maskGtelPhone(next.phoneNumber, canShowMobile)
    : '—';
  const cxName = String(next?.name || '').trim() || '—';
  const dpId = String(next?.userId || '').trim();
  const balanceRaw = next?.balance;
  const bonusRaw = next?.bonusBalance;
  const canDial =
    Boolean(next?.phoneNumber) &&
    !loading &&
    !calling &&
    canShowC2c &&
    phase === 'preview';

  const metaRow = (
    label: string,
    value: ReactNode,
    opts?: {
      danger?: boolean;
      onClick?: () => void;
      copyText?: string;
      fullWidth?: boolean;
      wrap?: boolean;
    },
  ) => (
    <Box sx={{ minWidth: 0, gridColumn: opts?.fullWidth ? '1 / -1' : undefined }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5}>
        <Typography fontSize={9} color="text.secondary" fontWeight={700} letterSpacing={0.3}>
          {label}
        </Typography>
        {opts?.copyText ? (
          <Tooltip title="Copy">
            <IconButton
              size="small"
              aria-label={`Copy ${label}`}
              onClick={(e) => {
                e.stopPropagation();
                void copyToClipboard(opts.copyText!, {
                  successMessage: `${label} copied`,
                });
              }}
              sx={{
                width: 22,
                height: 22,
                color: 'text.secondary',
                '&:hover': { color: 'text.primary', bgcolor: 'action.hover' },
              }}
            >
              <ContentCopyIcon sx={{ fontSize: 13 }} />
            </IconButton>
          </Tooltip>
        ) : null}
      </Stack>
      <Typography
        fontSize={11}
        fontWeight={700}
        noWrap={!opts?.wrap}
        onClick={opts?.onClick}
        sx={{
          color: opts?.danger
            ? 'error.main'
            : opts?.onClick
              ? 'primary.main'
              : 'text.primary',
          cursor: opts?.onClick ? 'pointer' : 'default',
          textDecoration: opts?.onClick ? 'underline' : 'none',
          wordBreak: 'break-all',
          whiteSpace: opts?.wrap ? 'normal' : undefined,
        }}
      >
        {value}
      </Typography>
    </Box>
  );

  if (!open) return null;

  if (busyByActiveCall) {
    return (
      <GtelBusyDock
        title="Call Start paused"
        phoneMasked={maskGtelPhone(String(callingPhone || ''), canShowMobile)}
        onClose={onClose}
      />
    );
  }

  return (
    <>
      <Paper
        elevation={8}
        sx={{
          position: 'fixed',
          right: 16,
          bottom: 16,
          zIndex: GTEL_Z.dock,
          width: 300,
          maxWidth: 'calc(100vw - 32px)',
          borderRadius: 2.5,
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
          overflow: 'hidden',
          boxShadow: '0 12px 40px rgba(0,0,0,0.45)',
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{
            px: 1.25,
            py: 1,
            bgcolor: (t) =>
              t.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Box
            sx={{
              width: 8,
              height: 8,
              flexShrink: 0,
              borderRadius: '50%',
              bgcolor: phase === 'ended' ? '#64748b' : '#f59e0b',
              boxShadow:
                phase === 'ended' ? '0 0 0 3px #64748b33' : '0 0 0 3px #f59e0b33',
            }}
          />
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography fontWeight={800} fontSize={12} noWrap>
              {phase === 'ended' ? 'Call Ended' : 'Call Start'}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', lineHeight: 1.2 }}
              noWrap
            >
              {loading
                ? 'Loading next lead…'
                : phase === 'ended'
                  ? 'Load the next campaign lead'
                  : next
                    ? phoneDisplay
                    : error || 'No lead'}
            </Typography>
          </Box>

          {loading ? <CircularProgress size={16} sx={{ mx: 0.5 }} /> : null}

          {next?.authUrl && phase === 'preview' ? (
            <Tooltip title="Auth URL">
              <IconButton size="small" onClick={openAuth}>
                <OpenInNewIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : null}

          {phase === 'preview' ? (
            <Tooltip title={calling ? 'Calling…' : 'Call'}>
              <span>
                <IconButton
                  size="small"
                  color="primary"
                  disabled={!canDial}
                  onClick={() => void startDial()}
                  sx={{
                    bgcolor: 'primary.main',
                    color: '#000',
                    '&:hover': { bgcolor: 'primary.dark' },
                    '&.Mui-disabled': { bgcolor: 'action.disabledBackground' },
                  }}
                >
                  {calling ? (
                    <CircularProgress size={16} color="inherit" />
                  ) : (
                    <CallIcon fontSize="small" />
                  )}
                </IconButton>
              </span>
            </Tooltip>
          ) : null}

          <IconButton size="small" onClick={onClose} disabled={calling || loading}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>

        {loading && !next ? (
          <Stack alignItems="center" py={2.5}>
            <CircularProgress size={22} />
          </Stack>
        ) : null}

        {!loading && next ? (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 0.75,
              px: 1.25,
              pt: 1,
              pb: phase === 'ended' ? 0.5 : 1.25,
            }}
          >
            {metaRow('DP ID', dpId || '—', {
              onClick: dpId ? () => setReportOpen(true) : undefined,
              copyText: dpId || undefined,
              fullWidth: true,
              wrap: true,
            })}
            {metaRow('CX Name', cxName)}
            {metaRow('Balance', formatGtelBalanceDisplay(balanceRaw), {
              danger: isNegativeGtelBalance(balanceRaw),
            })}
            {metaRow('Bonus Balance', formatGtelBalanceDisplay(bonusRaw), {
              danger: isNegativeGtelBalance(bonusRaw),
            })}
            {metaRow(
              'Last Activity',
              next.lastActivity ? formatGtelStamp(next.lastActivity) : '—',
            )}
            {metaRow('Created At', next.createdAt ? formatGtelStamp(next.createdAt) : '—')}
            {next.appName ? metaRow('App Name', next.appName) : null}
          </Box>
        ) : null}

        {!loading && !next ? (
          <Box sx={{ px: 1.25, py: 1.5 }}>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', mb: 1 }}
            >
              {error || 'No calls in queue'}
            </Typography>
            <Button
              fullWidth
              size="small"
              variant="contained"
              disabled={loading}
              onClick={() => void handleNext()}
              startIcon={
                loading ? <CircularProgress size={14} color="inherit" /> : <NavigateNextIcon />
              }
              sx={{ textTransform: 'none', fontWeight: 800 }}
            >
              {loading ? 'Loading…' : 'Try Next'}
            </Button>
          </Box>
        ) : null}

        {phase === 'ended' && !loading ? (
          <Box sx={{ px: 1.25, pb: 1.25, pt: 0.5 }}>
            <Typography
              fontSize={11}
              color="text.secondary"
              fontWeight={700}
              sx={{ mb: 0.75 }}
            >
              Call ended
            </Typography>
            <Button
              fullWidth
              size="small"
              variant="contained"
              color="primary"
              disabled={loading}
              onClick={() => void handleNext()}
              startIcon={
                loading ? (
                  <CircularProgress size={14} color="inherit" />
                ) : (
                  <NavigateNextIcon />
                )
              }
              sx={{ textTransform: 'none', fontWeight: 800 }}
            >
              {loading ? 'Loading…' : 'Next'}
            </Button>
          </Box>
        ) : null}

        {phase === 'preview' && next && !loading ? (
          <Box sx={{ px: 1.25, pb: 1.25 }}>
            <Tooltip title="Call and hang up first">
              <span>
                <Button
                  fullWidth
                  size="small"
                  variant="outlined"
                  disabled
                  startIcon={<NavigateNextIcon />}
                  sx={{ textTransform: 'none', fontWeight: 700 }}
                >
                  Next
                </Button>
              </span>
            </Tooltip>
          </Box>
        ) : null}
      </Paper>

      <UserReportModal
        open={reportOpen && Boolean(dpId)}
        userId={dpId}
        userName={cxName !== '—' ? cxName : dpId}
        onClose={() => setReportOpen(false)}
      />
    </>
  );
}
