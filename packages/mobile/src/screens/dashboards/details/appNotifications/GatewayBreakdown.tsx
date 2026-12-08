import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  formatNotifAmount,
  type AppNotificationBreakdownRow,
} from '@astro/shared';
import { colors } from '../../../../theme';
import { styles } from './styles';

export function GatewayBreakdown({
  rows,
  gatewayName,
  mid,
  onSelectGateway,
  onSelectMid,
  onClearFilters,
}: {
  rows: AppNotificationBreakdownRow[];
  gatewayName: string;
  mid: string;
  onSelectGateway: (gateway: string) => void;
  onSelectMid: (gateway: string, mid: string) => void;
  onClearFilters: () => void;
}) {
  if (!rows.length) return null;

  return (
    <View style={styles.breakdownShell}>
      <View style={styles.breakdownHead}>
        <View style={styles.breakdownHeadLeft}>
          <View style={styles.breakdownIcon}>
            <MaterialIcons name="account-tree" size={15} color="#ed6c02" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.breakdownTitle}>Gateway Wise</Text>
            <Text style={styles.breakdownSub}>Tap card to filter · {rows.length} groups</Text>
          </View>
        </View>
        {gatewayName || mid ? (
          <TouchableOpacity onPress={onClearFilters}>
            <Text style={styles.clearText}>Clear</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.cardsRow}>
          {rows.map((row) => {
            const activeGateway =
              gatewayName.trim().toLowerCase() === row.label.toLowerCase() &&
              row.label !== 'Unassigned';
            return (
              <TouchableOpacity
                key={row.key}
                activeOpacity={0.85}
                onPress={() => {
                  const next = activeGateway
                    ? ''
                    : row.label === 'Unassigned'
                      ? ''
                      : row.label;
                  onSelectGateway(next);
                }}
                style={[styles.card, activeGateway ? styles.cardActive : styles.cardIdle]}
              >
                <View style={styles.cardTitleRow}>
                  <MaterialIcons
                    name="storefront"
                    size={16}
                    color={activeGateway ? '#ed6c02' : colors.muted}
                    style={{ marginTop: 1 }}
                  />
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {row.label}
                  </Text>
                </View>

                <View style={styles.metricsRow}>
                  <View style={styles.metricAccent}>
                    <Text style={styles.metricAccentLabel}>COUNT</Text>
                    <Text style={styles.metricAccentValue}>{row.count}</Text>
                  </View>
                  <View style={styles.metricInfo}>
                    <Text style={styles.metricInfoLabel}>AMOUNT</Text>
                    <Text style={styles.metricInfoValue}>
                      ₹{formatNotifAmount(row.totalAmount)}
                    </Text>
                  </View>
                </View>

                {row.nested.length ? (
                  <View style={styles.nestedBlock}>
                    <View style={styles.nestedHead}>
                      <Text style={styles.nestedHeadText}>MID BREAKDOWN</Text>
                      <Text style={styles.nestedHeadText}>{row.nested.length}</Text>
                    </View>
                    {row.nested.slice(0, 6).map((n, i) => {
                      const midActive = mid.trim() === n.label;
                      return (
                        <TouchableOpacity
                          key={`${n.label}-${i}`}
                          onPress={() => {
                            const nextGateway =
                              row.label !== 'Unassigned' ? row.label : gatewayName;
                            const nextMid = midActive ? '' : n.label;
                            onSelectMid(nextGateway, nextMid);
                          }}
                          style={[styles.nestedRow, midActive ? styles.nestedRowActive : null]}
                        >
                          <Text
                            style={[
                              styles.nestedName,
                              {
                                color: midActive ? '#3b82f6' : colors.muted,
                                fontWeight: midActive ? '800' : '600',
                              },
                            ]}
                            numberOfLines={1}
                          >
                            {n.label}
                          </Text>
                          <Text style={styles.nestedCount}>{n.count}</Text>
                          <Text style={styles.nestedAmount}>
                            ₹{formatNotifAmount(n.totalAmount)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                    {row.nested.length > 6 ? (
                      <Text style={styles.moreMids}>+{row.nested.length - 6} more MIDs</Text>
                    ) : null}
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
