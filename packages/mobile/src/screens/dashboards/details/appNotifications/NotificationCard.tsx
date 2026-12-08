import React, { memo } from 'react';
import { Text, View } from 'react-native';
import {
  APP_NOTIF_SOURCE_COLORS,
  appNotifGatewayName,
  appNotifMid,
  appNotifStatusKind,
  appNotifTransactionStatus,
  appNotifUtr,
  resolveSourceIconKind,
  type AppNotificationItem,
} from '@astro/shared';
import { colors } from '../../../../theme';
import { styles } from './styles';

export const NotificationCard = memo(function NotificationCard({
  item,
  index,
  pageNo,
  itemsPerPage,
}: {
  item: AppNotificationItem;
  index: number;
  pageNo: number;
  itemsPerPage: number;
}) {
  const kind = resolveSourceIconKind(item.source);
  const color = APP_NOTIF_SOURCE_COLORS[kind] || APP_NOTIF_SOURCE_COLORS.other;
  const status = appNotifTransactionStatus(item);
  const statusKind = appNotifStatusKind(status);
  const ok = statusKind === 'success';
  const pending = statusKind === 'pending';
  const failed = statusKind === 'failed';
  const utr = appNotifUtr(item);
  const gateway = appNotifGatewayName(item);
  const midValue = appNotifMid(item);
  const body = String(item.notificationBody || '').trim();
  const when = [item.date || '', item.time || ''].filter(Boolean).join(' ');

  const statusBg = ok
    ? 'rgba(16,185,129,0.18)'
    : failed
      ? 'rgba(239,68,68,0.14)'
      : pending
        ? 'rgba(237,108,2,0.16)'
        : colors.surfaceAlt;
  const statusColor = ok
    ? '#15803d'
    : failed
      ? '#b91c1c'
      : pending
        ? '#ed6c02'
        : colors.muted;
  const statusBorder = ok
    ? 'rgba(16,185,129,0.35)'
    : failed
      ? 'rgba(239,68,68,0.3)'
      : pending
        ? 'rgba(237,108,2,0.3)'
        : colors.border;

  return (
    <View style={[styles.notifCard, ok ? styles.notifCardSuccess : styles.notifCardIdle]}>
      <View style={styles.notifTop}>
        <View style={styles.notifTopLeft}>
          <Text style={styles.sr}>#{(pageNo - 1) * itemsPerPage + index + 1}</Text>
          <View
            style={[
              styles.sourcePill,
              { backgroundColor: `${color}22`, borderColor: `${color}55` },
            ]}
          >
            <Text style={[styles.sourcePillText, { color }]}>{item.source || '—'}</Text>
          </View>
        </View>
        {status ? (
          <View
            style={[
              styles.statusPill,
              { backgroundColor: statusBg, borderColor: statusBorder },
            ]}
          >
            <Text style={[styles.statusPillText, { color: statusColor }]}>{status}</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.body}>{body || '—'}</Text>
      {when ? <Text style={styles.when}>{when}</Text> : null}

      <View style={styles.metaBlock}>
        <View style={styles.metaRow}>
          <View style={styles.metaCol}>
            <Text style={styles.metaLabel}>GATEWAY</Text>
            <Text style={styles.metaValue} numberOfLines={1}>
              {gateway || '—'}
            </Text>
          </View>
          <View style={styles.metaCol}>
            <Text style={styles.metaLabel}>MID</Text>
            <View style={styles.midBadge}>
              <Text style={styles.midBadgeText} numberOfLines={1}>
                {midValue || '—'}
              </Text>
            </View>
          </View>
        </View>

        {utr ? (
          <View style={{ gap: 2 }}>
            <Text style={styles.metaLabel}>UTR</Text>
            <Text style={styles.utrValue} selectable>
              {utr}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
});
