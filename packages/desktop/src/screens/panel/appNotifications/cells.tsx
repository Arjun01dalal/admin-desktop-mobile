/**
 * App Notifications table cell primitives.
 */
import { Box, Chip, Typography } from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';
import {
  APP_NOTIF_SOURCE_COLORS,
  appNotifStatusKind,
  appNotifTransactionStatus,
  isAppNotifSuccessStatus,
  resolveSourceIconKind,
  type AppNotificationItem,
} from '@astro/shared';

const MONO =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';

export function EmptyCell() {
  return (
    <Typography variant="body2" color="text.disabled" fontWeight={500} sx={{ lineHeight: 1.2 }}>
      —
    </Typography>
  );
}

export function SourceMark({ source }: { source?: string }) {
  const label = String(source || '').trim();
  if (!label) return <EmptyCell />;
  const kind = resolveSourceIconKind(label);
  const color = APP_NOTIF_SOURCE_COLORS[kind] || APP_NOTIF_SOURCE_COLORS.other;
  return (
    <Chip
      size="small"
      label={label}
      sx={{
        height: 24,
        fontWeight: 800,
        fontSize: 11,
        letterSpacing: 0.01,
        bgcolor: `${color}18`,
        color,
        border: `1px solid ${color}44`,
        maxWidth: 120,
        '& .MuiChip-label': { px: 0.9 },
      }}
    />
  );
}

export function StatusPill({
  status,
  isLight,
  muted,
}: {
  status: string;
  isLight: boolean;
  muted: string;
}) {
  const kind = appNotifStatusKind(status);
  const palette =
    kind === 'success'
      ? {
          bgcolor: isLight ? '#d1fae5' : 'rgba(16,185,129,0.18)',
          color: isLight ? '#15803d' : '#6ee7b7',
          border: isLight ? '#86efac' : 'rgba(16,185,129,0.35)',
        }
      : kind === 'failed'
        ? {
            bgcolor: isLight ? '#fee2e2' : 'rgba(239,68,68,0.14)',
            color: isLight ? '#b91c1c' : '#fca5a5',
            border: isLight ? '#fecaca' : 'rgba(239,68,68,0.3)',
          }
        : kind === 'pending'
          ? {
              bgcolor: isLight ? '#fff4e5' : 'rgba(237,108,2,0.16)',
              color: isLight ? '#b45309' : '#ffb74d',
              border: isLight ? '#fde6c8' : 'rgba(237,108,2,0.3)',
            }
          : {
              bgcolor: isLight ? '#f1f5f9' : 'rgba(255,255,255,0.06)',
              color: muted,
              border: 'transparent',
            };

  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        px: 1,
        py: '2px',
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 800,
        letterSpacing: 0.01,
        lineHeight: 1.35,
        bgcolor: palette.bgcolor,
        color: palette.color,
        border: '1px solid',
        borderColor: palette.border,
        whiteSpace: 'nowrap',
      }}
    >
      {status}
    </Box>
  );
}

export function MidBadge({ value, isLight }: { value: string; isLight: boolean }) {
  return (
    <Box
      component="span"
      title={value}
      sx={{
        display: 'inline-block',
        maxWidth: 168,
        px: 1,
        py: '2px',
        borderRadius: 1,
        fontSize: 11.5,
        fontWeight: 700,
        fontFamily: MONO,
        color: isLight ? '#1d4f91' : '#93c5fd',
        bgcolor: isLight ? '#eaf2ff' : 'rgba(59,130,246,0.14)',
        border: '1px solid',
        borderColor: isLight ? '#d6e4ff' : 'rgba(59,130,246,0.26)',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        verticalAlign: 'middle',
      }}
    >
      {value}
    </Box>
  );
}

export function UtrCode({ value, isLight, ink }: { value: string; isLight: boolean; ink: string }) {
  return (
    <Typography
      component="code"
      title={value}
      sx={{
        display: 'inline-block',
        maxWidth: 200,
        fontSize: 11.5,
        fontWeight: 700,
        fontFamily: MONO,
        color: ink,
        bgcolor: isLight ? '#f3f6fa' : 'rgba(255,255,255,0.06)',
        border: '1px solid',
        borderColor: isLight ? '#dde5ef' : 'rgba(255,255,255,0.12)',
        borderRadius: 1,
        px: 1,
        py: '2px',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        lineHeight: 1.35,
        verticalAlign: 'middle',
      }}
    >
      {value}
    </Typography>
  );
}

/** Long ids (userId etc.) — single line + ellipsis, never wrap mid-string. */
export function IdCell({ value, isLight }: { value: string; isLight: boolean }) {
  return (
    <Typography
      component="code"
      title={value}
      sx={{
        display: 'block',
        width: '100%',
        maxWidth: 224,
        fontSize: 11.5,
        fontWeight: 650,
        fontFamily: MONO,
        color: isLight ? '#334155' : 'rgba(232,232,234,0.88)',
        bgcolor: isLight ? '#f8fafc' : 'rgba(255,255,255,0.04)',
        border: '1px solid',
        borderColor: isLight ? '#e2e8f0' : 'rgba(255,255,255,0.1)',
        borderRadius: 1,
        px: 1,
        py: '2px',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        lineHeight: 1.35,
        boxSizing: 'border-box',
      }}
    >
      {value}
    </Typography>
  );
}

export function isIdLikeKey(key: string): boolean {
  return /(^|_)(id|userid|user_id|dpid|dp_id)$/i.test(key) || key.toLowerCase() === 'userid';
}

export function getSuccessRowSx(
  row: AppNotificationItem,
  isLight: boolean,
): SxProps<Theme> | undefined {
  if (!isAppNotifSuccessStatus(appNotifTransactionStatus(row))) return undefined;
  // Opaque soft green — rgba leaks scrolled cells under sticky columns.
  const bg = isLight ? '#ecfdf5' : '#17241f';
  const border = isLight
    ? 'rgba(16, 185, 129, 0.22) !important'
    : 'rgba(16, 185, 129, 0.22) !important';
  return {
    bgcolor: `${bg} !important`,
    '& td': {
      bgcolor: `${bg} !important`,
      borderColor: border,
    },
    '& td[data-sticky-left="true"]': {
      bgcolor: `${bg} !important`,
      backgroundColor: `${bg} !important`,
      backgroundImage: 'none !important',
    },
  };
}
