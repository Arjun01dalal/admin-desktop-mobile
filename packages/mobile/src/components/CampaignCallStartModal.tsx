/**
 * C2C Campaign "Call Start" — fetch next lead, then dial via GtelClick2CallModal
 * (admin-panel-domains CampaignCallStartModal parity, mobile-optimized).
 * Hangup → Call Ended + Next (does not auto-load next lead).
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {
  extractC2cNextCampaignCall,
  hydrateC2cNextCampaignCall,
  sanitizeGtelPhone,
  type C2cNextCampaignCall,
} from '@astro/shared';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '../theme';
import { secureApi } from '../api/client';
import { maskMobile } from '../utils/display';
import { formatDisplayDate, formatDisplayTime } from '../utils/dates';
import { GtelClick2CallModal, type GtelC2cTarget } from './GtelClick2CallModal';
import { styles } from './CampaignCallStartModal.styles';

type Phase = 'preview' | 'ended';

function formatLeadStamp(value?: string): string {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const date = formatDisplayDate(raw);
  const time = formatDisplayTime(raw);
  if (date && time) return `${date} ${time}`;
  return date || time || raw;
}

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

type Props = {
  open: boolean;
  onClose: () => void;
  canShowMobile: boolean;
};

export function CampaignCallStartModal({ open, onClose, canShowMobile }: Props) {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [next, setNext] = useState<C2cNextCampaignCall | null>(null);
  const [c2cTarget, setC2cTarget] = useState<GtelC2cTarget | null>(null);
  const [phase, setPhase] = useState<Phase>('preview');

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
      setC2cTarget(null);
      setPhase('preview');
      return;
    }
    void loadNext();
  }, [open, loadNext]);

  const startDial = () => {
    if (phase !== 'preview' || !next?.phoneNumber) return;
    setC2cTarget({
      phoneNumber: next.phoneNumber,
      userId: next.userId,
      userName: next.name,
      appName: next.appName,
      lastActivity: next.lastActivity,
      createdAt: next.createdAt,
      balance: next.balance,
      bonusBalance: next.bonusBalance,
      campaignDataId: next.campaignDataId,
      source: 'Campaign',
    });
  };

  const handleNext = () => {
    if (loading || c2cTarget) return;
    void loadNext();
  };

  const openAuth = () => {
    const url = String(next?.authUrl || '').trim();
    if (url) void Linking.openURL(url);
  };

  return (
    <>
      <Modal visible={open && !c2cTarget} transparent animationType="slide" onRequestClose={onClose}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing(4)) }]}>
            <View style={styles.handle} />
            <Text style={styles.title}>
              {phase === 'ended' ? 'Call Ended' : 'Campaign Call Start'}
            </Text>
            <Text style={styles.sub}>
              {phase === 'ended'
                ? 'Load the next assigned campaign lead'
                : 'Next assigned lead from active C2C campaigns'}
            </Text>

            {loading ? (
              <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing(6) }} />
            ) : next ? (
              <View style={styles.card}>
                <Text style={styles.name}>{next.name || '—'}</Text>
                <Text style={styles.line}>
                  {maskMobile(next.phoneNumber, canShowMobile)}
                  {next.appName ? ` · ${next.appName}` : ''}
                </Text>
                {next.userId ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={[styles.muted, { flex: 1 }]}>User: {next.userId}</Text>
                    <TouchableOpacity
                      onPress={() => {
                        void Clipboard.setStringAsync(String(next.userId)).then(() => {
                          Alert.alert('Copied', 'DP ID copied');
                        });
                      }}
                    >
                      <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>
                        Copy
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
                {next.lastActivity ? (
                  <Text style={styles.muted}>Last activity: {formatLeadStamp(next.lastActivity)}</Text>
                ) : null}
                {next.createdAt ? (
                  <Text style={styles.muted}>Created at: {formatLeadStamp(next.createdAt)}</Text>
                ) : null}
                {next.balance != null ? (
                  <Text style={styles.muted}>Balance: {String(next.balance)}</Text>
                ) : null}
                {next.bonusBalance != null ? (
                  <Text style={styles.muted}>Bonus: {String(next.bonusBalance)}</Text>
                ) : null}
              </View>
            ) : (
              <Text style={styles.empty}>{error || 'No calls in queue'}</Text>
            )}

            {error && next ? <Text style={styles.err}>{error}</Text> : null}

            <View style={styles.actions}>
              <TouchableOpacity style={[styles.btn, styles.btnGhost]} onPress={onClose}>
                <Text style={styles.btnGhostText}>Close</Text>
              </TouchableOpacity>

              {phase === 'ended' || !next ? (
                <TouchableOpacity
                  style={styles.btn}
                  onPress={handleNext}
                  disabled={loading}
                >
                  <Text style={styles.btnText}>{loading ? 'Loading…' : next ? 'Next' : 'Try Next'}</Text>
                </TouchableOpacity>
              ) : (
                <>
                  {next?.authUrl ? (
                    <TouchableOpacity style={[styles.btn, styles.btnGhost]} onPress={openAuth}>
                      <Text style={styles.btnGhostText}>Auth URL</Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    style={[styles.btn, styles.btnGhost]}
                    disabled
                  >
                    <Text style={styles.btnGhostText}>Next</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.btn}
                    onPress={startDial}
                    disabled={!next?.phoneNumber || loading}
                  >
                    <Text style={styles.btnText}>Call</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </View>
      </Modal>

      <GtelClick2CallModal
        target={c2cTarget}
        canShowMobile={canShowMobile}
        onClose={() => setC2cTarget(null)}
        onEnded={() => {
          setC2cTarget(null);
          setPhase('ended');
        }}
      />
    </>
  );
}
