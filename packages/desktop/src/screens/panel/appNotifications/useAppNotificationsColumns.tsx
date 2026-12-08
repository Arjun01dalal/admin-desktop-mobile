/**
 * Column defs for App Notifications CommonTable.
 */
import { useMemo } from 'react';
import { Typography } from '@mui/material';
import {
  appNotifGatewayName,
  appNotifMid,
  appNotifTransactionStatus,
  appNotifUtr,
  extraItemKeys,
  formatAppNotifExtraValue,
  type AppNotificationItem,
} from '@astro/shared';
import type { CommonTableColumn } from '@/components/CommonTable';
import { formatDisplayDate, formatDisplayTime } from '@/utils/dates';
import {
  EmptyCell,
  IdCell,
  MidBadge,
  SourceMark,
  StatusPill,
  UtrCode,
  isIdLikeKey,
} from './cells';

export function useAppNotificationsColumns(opts: {
  items: AppNotificationItem[];
  pageNo: number;
  itemsPerPage: number;
  isLight: boolean;
}): CommonTableColumn<AppNotificationItem>[] {
  const { items, pageNo, itemsPerPage, isLight } = opts;
  const extraColumns = useMemo(() => extraItemKeys(items), [items]);

  return useMemo(() => {
    const muted = isLight ? '#5b6b82' : 'rgba(255,255,255,0.55)';
    const ink = isLight ? '#152033' : '#e8e8ea';
    const base: CommonTableColumn<AppNotificationItem>[] = [
      {
        id: 'sr',
        label: '#',
        width: 48,
        cellSx: { px: 1 },
        render: (_row, index) => (
          <Typography
            variant="body2"
            sx={{ color: muted, fontWeight: 700, fontVariantNumeric: 'tabular-nums', fontSize: 12 }}
          >
            {(pageNo - 1) * itemsPerPage + index + 1}
          </Typography>
        ),
      },
      {
        id: 'source',
        label: 'Source',
        width: 100,
        render: (row) => <SourceMark source={row.source} />,
      },
      {
        id: 'body',
        label: 'Notification',
        width: 320,
        cellSx: {
          whiteSpace: 'normal',
          textAlign: 'left',
          verticalAlign: 'middle',
          px: 1.5,
          maxWidth: 340,
        },
        render: (row) => {
          const body = String(row.notificationBody || '').trim();
          if (!body) return <EmptyCell />;
          return (
            <Typography
              variant="body2"
              title={body}
              sx={{
                fontWeight: 650,
                fontSize: 12.5,
                lineHeight: 1.4,
                color: ink,
                maxWidth: 320,
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                textAlign: 'left',
                wordBreak: 'break-word',
              }}
            >
              {body}
            </Typography>
          );
        },
      },
      {
        id: 'date',
        label: 'Date',
        width: 150,
        render: (row) => {
          const d = formatDisplayDate(row.createdOn) || row.date || '';
          const t = formatDisplayTime(row.createdOn) || row.time || '';
          const text = [d, t].filter(Boolean).join(' ');
          if (!text) return <EmptyCell />;
          return (
            <Typography
              variant="body2"
              noWrap
              sx={{ fontSize: 12, fontWeight: 600, color: muted, whiteSpace: 'nowrap' }}
            >
              {text}
            </Typography>
          );
        },
      },
      {
        id: 'status',
        label: 'Status',
        width: 110,
        render: (row) => {
          const status = appNotifTransactionStatus(row);
          if (!status) return <EmptyCell />;
          return <StatusPill status={status} isLight={isLight} muted={muted} />;
        },
      },
      {
        id: 'gateway',
        label: 'Gateway Name',
        width: 150,
        render: (row) => {
          const gateway = appNotifGatewayName(row);
          if (!gateway) return <EmptyCell />;
          return (
            <Typography
              variant="body2"
              title={gateway}
              noWrap
              sx={{ fontWeight: 700, fontSize: 12, color: ink, maxWidth: 148 }}
            >
              {gateway}
            </Typography>
          );
        },
      },
      {
        id: 'mid',
        label: 'MID',
        width: 160,
        render: (row) => {
          const value = appNotifMid(row);
          if (!value) return <EmptyCell />;
          return <MidBadge value={value} isLight={isLight} />;
        },
      },
      {
        id: 'utr',
        label: 'UTR',
        width: 180,
        render: (row) => {
          const utr = appNotifUtr(row);
          if (!utr) return <EmptyCell />;
          return <UtrCode value={utr} isLight={isLight} ink={ink} />;
        },
      },
      {
        id: 'createdOn',
        label: 'Created On',
        width: 158,
        render: (row) => {
          const d = formatDisplayDate(row.createdOn);
          const t = formatDisplayTime(row.createdOn);
          const text = d && t ? `${d} ${t}` : d || t || '';
          if (!text) return <EmptyCell />;
          return (
            <Typography
              variant="body2"
              noWrap
              sx={{ fontSize: 12, fontWeight: 600, color: muted, whiteSpace: 'nowrap' }}
            >
              {text}
            </Typography>
          );
        },
      },
    ];

    for (const key of extraColumns) {
      const idLike = isIdLikeKey(key);
      const colW = idLike ? 240 : 180;
      base.push({
        id: `extra-${key}`,
        label: key,
        width: colW,
        cellSx: idLike
          ? {
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              maxWidth: colW,
              minWidth: colW,
            }
          : {
              whiteSpace: 'normal',
              textAlign: 'left',
              maxWidth: colW,
            },
        render: (row) => {
          const text = formatAppNotifExtraValue(key, row[key]);
          if (!text) return <EmptyCell />;
          if (idLike) return <IdCell value={text} isLight={isLight} />;
          return (
            <Typography
              variant="body2"
              title={text}
              sx={{
                fontSize: 12,
                fontWeight: 600,
                color: muted,
                maxWidth: colW - 16,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                wordBreak: 'break-word',
                lineHeight: 1.35,
                textAlign: 'left',
              }}
            >
              {text}
            </Typography>
          );
        },
      });
    }
    return base;
  }, [extraColumns, itemsPerPage, pageNo, isLight]);
}
