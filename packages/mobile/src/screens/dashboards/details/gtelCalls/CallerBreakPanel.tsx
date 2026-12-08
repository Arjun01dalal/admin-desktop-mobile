/** Caller Break — start/end + live timer (admin CallerBreakPanel parity). */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  formatBreakElapsedClock,
  formatBreakWhen,
  parseBreakStartMs,
  setCallerOnBreak,
} from '@astro/shared';
import { colors, radius, spacing } from '../../../../theme';
import { fetchBreakStatus, toggleBreak } from '../callerDashboard/breakApi';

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
      /* keep last */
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
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [onBreak, breakStartedAtMs]);

  const handleToggle = async () => {
    if (toggling) return;
    setToggling(true);
    try {
      const result = await toggleBreak();
      setOnBreak(result.onBreak);
      setCallerOnBreak(result.onBreak);
      if (result.onBreak) {
        const raw = (result.raw || {}) as Record<string, unknown>;
        const ms =
          parseBreakStartMs(raw.startedAt) ||
          parseBreakStartMs(raw.breakStartedAt) ||
          parseBreakStartMs(raw.startTime) ||
          Date.now();
        setBreakStartedAtMs(ms);
        setStartedAt(String(raw.startedAt || raw.breakStartedAt || new Date(ms).toISOString()));
        setElapsedSeconds(Math.max(0, Math.floor((Date.now() - ms) / 1000)));
        Alert.alert(result.message || 'Break started');
      } else {
        setBreakStartedAtMs(null);
        setElapsedSeconds(0);
        setStartedAt('');
        Alert.alert(result.message || 'Break ended');
      }
      await loadStatus();
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message || '')
          : '';
      Alert.alert(message || 'Break toggle fail');
    } finally {
      setToggling(false);
    }
  };

  const statusLabel = useMemo(() => {
    if (statusLoading) return 'Checking…';
    return onBreak ? 'On Break' : 'Available';
  }, [onBreak, statusLoading]);

  return (
    <View
      style={{
        marginTop: spacing(3),
        marginBottom: spacing(2),
        borderWidth: 1,
        borderColor: onBreak ? '#ed6c02' : colors.border,
        backgroundColor: onBreak ? 'rgba(237,108,2,0.08)' : colors.surface,
        borderRadius: radius.md,
        padding: spacing(3),
        gap: spacing(2),
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing(2) }}>
        <MaterialIcons
          name="free-breakfast"
          size={20}
          color={onBreak ? '#ed6c02' : colors.muted}
        />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.foreground, fontWeight: '800', fontSize: 14 }}>
            Caller Break
          </Text>
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
            Start or end your break. Timer runs until you stop.
            {lockedEmpCode ? ` · Emp ${lockedEmpCode}` : ''}
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing(2) }}>
        <View
          style={{
            paddingHorizontal: spacing(2.5),
            paddingVertical: spacing(1),
            borderRadius: 999,
            backgroundColor: onBreak ? 'rgba(237,108,2,0.16)' : 'rgba(46,125,50,0.12)',
          }}
        >
          <Text
            style={{
              color: onBreak ? '#e65100' : '#1b5e20',
              fontWeight: '800',
              fontSize: 12,
            }}
          >
            {statusLabel}
            {onBreak && startedAt ? ` · since ${formatBreakWhen(startedAt)}` : ''}
          </Text>
        </View>

        {onBreak ? (
          <View
            style={{
              paddingHorizontal: spacing(2.5),
              paddingVertical: spacing(1),
              borderRadius: radius.sm,
              borderWidth: 1,
              borderColor: '#ed6c02',
              minWidth: 100,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700' }}>Break time</Text>
            <Text style={{ color: colors.foreground, fontWeight: '900', fontSize: 14 }}>
              {formatBreakElapsedClock(elapsedSeconds)}
            </Text>
          </View>
        ) : null}

        <TouchableOpacity
          style={{
            backgroundColor: onBreak ? '#c62828' : '#ed6c02',
            borderRadius: radius.md,
            paddingHorizontal: spacing(3),
            paddingVertical: spacing(2),
            opacity: toggling || statusLoading ? 0.6 : 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing(1),
          }}
          disabled={toggling || statusLoading}
          onPress={() => void handleToggle()}
        >
          {toggling ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <MaterialIcons
              name={onBreak ? 'stop' : 'play-arrow'}
              size={18}
              color="#fff"
            />
          )}
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>
            {onBreak ? 'End Break' : 'Start Break'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
