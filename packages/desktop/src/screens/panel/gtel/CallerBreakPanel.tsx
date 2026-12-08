/**
 * Caller Break panel — start/end break + live timer (admin CallerBreakPanel parity).
 * History/Summary live on BreakReportsPage for non-callers.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import FreeBreakfastOutlinedIcon from '@mui/icons-material/FreeBreakfastOutlined';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import { toast } from 'react-toastify';
import {
  formatBreakElapsedClock,
  formatBreakWhen,
  parseBreakStartMs,
  setCallerOnBreak,
} from '@astro/shared';

import { fetchBreakStatus, toggleBreak } from './breakApi';

type Props = {
  lockedEmpCode?: string;
};

export function CallerBreakPanel({ lockedEmpCode = '' }: Props) {
  const [onBreak, setOnBreak] = useState(false);
  const [startedAt, setStartedAt] = useState('');
  const [breakStartedAtMs, setBreakStartedAtMs] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [statusLoading, setStatusLoading] = useState(false);
  const [toggling, setToggling] = useState(false);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const status = await fetchBreakStatus();
      setOnBreak(status.onBreak);
      setCallerOnBreak(status.onBreak);
      setStartedAt(status.startedAt || '');
      if (status.onBreak) {
        setBreakStartedAtMs(parseBreakStartMs(status.startedAt) || Date.now());
      } else {
        setBreakStartedAtMs(null);
        setElapsedSeconds(0);
      }
    } catch {
      /* keep last known */
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (!onBreak || !breakStartedAtMs) {
      if (!onBreak) setElapsedSeconds(0);
      return;
    }
    const tick = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - breakStartedAtMs) / 1000)));
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [onBreak, breakStartedAtMs]);

  const handleToggle = async () => {
    if (toggling) return;
    setToggling(true);
    try {
      const result = await toggleBreak();
      if (!result.success && result.message) {
        toast.error(result.message);
      }
      setOnBreak(result.onBreak);
      setCallerOnBreak(result.onBreak);
      if (result.onBreak) {
        const fromApi =
          parseBreakStartMs((result.raw as { startedAt?: unknown } | undefined)?.startedAt) ||
          parseBreakStartMs(
            (result.raw as { breakStartedAt?: unknown } | undefined)?.breakStartedAt,
          ) ||
          parseBreakStartMs((result.raw as { startTime?: unknown } | undefined)?.startTime);
        const ms = fromApi || Date.now();
        setBreakStartedAtMs(ms);
        setStartedAt(
          String(
            (result.raw as { startedAt?: unknown } | undefined)?.startedAt ||
              (result.raw as { breakStartedAt?: unknown } | undefined)?.breakStartedAt ||
              new Date(ms).toISOString(),
          ),
        );
        setElapsedSeconds(Math.max(0, Math.floor((Date.now() - ms) / 1000)));
        toast.success(result.message || 'Break started');
      } else {
        setBreakStartedAtMs(null);
        setElapsedSeconds(0);
        setStartedAt('');
        toast.success(result.message || 'Break ended');
      }
      await loadStatus();
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message || '')
          : '';
      toast.error(message || 'Break toggle fail');
    } finally {
      setToggling(false);
    }
  };

  const statusLabel = useMemo(() => {
    if (statusLoading) return 'Checking…';
    return onBreak ? 'On Break' : 'Available';
  }, [onBreak, statusLoading]);

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.5,
        borderRadius: 2,
        borderColor: onBreak ? 'warning.main' : 'divider',
        bgcolor: onBreak ? 'rgba(237,108,2,0.06)' : 'background.paper',
      }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
      >
        <Stack direction="row" spacing={1.25} alignItems="flex-start">
          <FreeBreakfastOutlinedIcon color={onBreak ? 'warning' : 'action'} sx={{ mt: 0.25 }} />
          <Box>
            <Typography variant="subtitle1" fontWeight={800}>
              Caller Break
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Start or end your break. Timer runs until you stop.
              {lockedEmpCode ? ` · Emp ${lockedEmpCode}` : ''}
            </Typography>
          </Box>
        </Stack>

        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          flexWrap="wrap"
          useFlexGap
          justifyContent={{ xs: 'flex-start', sm: 'flex-end' }}
        >
          <Box
            sx={{
              px: 1.25,
              py: 0.5,
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 800,
              bgcolor: onBreak ? 'rgba(237,108,2,0.16)' : 'rgba(46,125,50,0.12)',
              color: onBreak ? 'warning.dark' : 'success.dark',
            }}
          >
            {statusLabel}
            {onBreak && startedAt ? (
              <Typography component="span" variant="caption" sx={{ ml: 0.75, fontWeight: 600 }}>
                since {formatBreakWhen(startedAt)}
              </Typography>
            ) : null}
          </Box>

          {onBreak ? (
            <Box
              sx={{
                px: 1.25,
                py: 0.5,
                borderRadius: 1.5,
                border: '1px solid',
                borderColor: 'warning.main',
                minWidth: 110,
                textAlign: 'center',
              }}
              aria-live="polite"
            >
              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
                fontWeight={700}
              >
                Break time
              </Typography>
              <Typography variant="body2" fontWeight={900} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatBreakElapsedClock(elapsedSeconds)}
              </Typography>
            </Box>
          ) : null}

          <Button
            variant="contained"
            color={onBreak ? 'error' : 'warning'}
            disabled={toggling || statusLoading}
            startIcon={
              toggling ? (
                <CircularProgress size={16} color="inherit" />
              ) : onBreak ? (
                <StopRoundedIcon fontSize="small" />
              ) : (
                <PlayArrowRoundedIcon fontSize="small" />
              )
            }
            onClick={() => void handleToggle()}
            sx={{ textTransform: 'none', fontWeight: 800 }}
          >
            {onBreak ? 'End Break' : 'Start Break'}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
