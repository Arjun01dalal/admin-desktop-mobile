/**
 * Mobile Dashboard control for deposit eligibility PnL gate.
 * GET/POST /User/deposit-eligibility-config
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  DEPOSIT_ELIGIBILITY_PNL_DEFAULT,
  DEPOSIT_ELIGIBILITY_PNL_PRESETS,
  buildDepositEligibilityPnlPayload,
  formatPnlThresholdLabel,
  parseDepositEligibilityPnlConfig,
  type DepositEligibilityPnlConfig,
} from '@astro/shared';
import { secureApi } from '../../api/client';
import { colors, spacing } from '../../theme';
import { styles } from './DepositEligibilityPnlPanel.styles';

const DEFAULT_CONFIG = DEPOSIT_ELIGIBILITY_PNL_DEFAULT;

function parseNonNegativeInt(raw: string): number {
  const n = Number(String(raw).replace(/,/g, '').trim());
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : NaN;
}

export function DepositEligibilityPnlPanel() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [config, setConfig] = useState<DepositEligibilityPnlConfig>(DEFAULT_CONFIG);
  const [draftEnabled, setDraftEnabled] = useState(DEFAULT_CONFIG.enabled);
  const [draftSkipSatta, setDraftSkipSatta] = useState(DEFAULT_CONFIG.skipPnlForSattaMatkaPlayers);
  const [draftThreshold, setDraftThreshold] = useState(String(DEFAULT_CONFIG.pnlThreshold));
  const [draftSattaDays, setDraftSattaDays] = useState(String(DEFAULT_CONFIG.daysForSattaMatkaPlayers));
  const [draftOtherDays, setDraftOtherDays] = useState(String(DEFAULT_CONFIG.daysForOtherUsers));

  const applyParsed = useCallback((parsed: DepositEligibilityPnlConfig) => {
    setConfig(parsed);
    setDraftEnabled(parsed.enabled);
    setDraftSkipSatta(parsed.skipPnlForSattaMatkaPlayers);
    setDraftThreshold(String(parsed.pnlThreshold));
    setDraftSattaDays(String(parsed.daysForSattaMatkaPlayers));
    setDraftOtherDays(String(parsed.daysForOtherUsers));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setMsg('');
    try {
      const res = await secureApi('depositEligibility.getPnlConfig', {});
      if (!res.ok) {
        setMsg(res.message || 'Failed to load PnL config');
        return;
      }
      applyParsed(parseDepositEligibilityPnlConfig(res.data) || DEFAULT_CONFIG);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to load PnL config');
    } finally {
      setLoading(false);
    }
  }, [applyParsed]);

  useEffect(() => {
    void load();
  }, [load]);

  const openModal = () => {
    setDraftEnabled(config.enabled);
    setDraftSkipSatta(config.skipPnlForSattaMatkaPlayers);
    setDraftThreshold(String(config.pnlThreshold));
    setDraftSattaDays(String(config.daysForSattaMatkaPlayers));
    setDraftOtherDays(String(config.daysForOtherUsers));
    setMsg('');
    setOpen(true);
  };

  const parsedDraftThreshold = useMemo(
    () => parseNonNegativeInt(draftThreshold),
    [draftThreshold],
  );
  const parsedSattaDays = useMemo(() => parseNonNegativeInt(draftSattaDays), [draftSattaDays]);
  const parsedOtherDays = useMemo(() => parseNonNegativeInt(draftOtherDays), [draftOtherDays]);
  const daysInvalid = !Number.isFinite(parsedSattaDays) || !Number.isFinite(parsedOtherDays);
  const thresholdInvalid = !Number.isFinite(parsedDraftThreshold);

  const dirty = useMemo(() => {
    if (thresholdInvalid || daysInvalid) return true;
    return (
      draftEnabled !== config.enabled ||
      draftSkipSatta !== config.skipPnlForSattaMatkaPlayers ||
      parsedDraftThreshold !== config.pnlThreshold ||
      parsedSattaDays !== config.daysForSattaMatkaPlayers ||
      parsedOtherDays !== config.daysForOtherUsers
    );
  }, [
    config.daysForOtherUsers,
    config.daysForSattaMatkaPlayers,
    config.enabled,
    config.pnlThreshold,
    config.skipPnlForSattaMatkaPlayers,
    daysInvalid,
    draftEnabled,
    draftSkipSatta,
    parsedDraftThreshold,
    parsedOtherDays,
    parsedSattaDays,
    thresholdInvalid,
  ]);

  const save = async () => {
    if (thresholdInvalid) {
      setMsg('Enter a valid PnL threshold');
      return;
    }
    if (daysInvalid) {
      setMsg('Enter valid lookback days');
      return;
    }
    const next: DepositEligibilityPnlConfig = {
      enabled: draftEnabled,
      pnlThreshold: parsedDraftThreshold,
      skipPnlForSattaMatkaPlayers: draftSkipSatta,
      daysForSattaMatkaPlayers: parsedSattaDays,
      daysForOtherUsers: parsedOtherDays,
    };
    setSaving(true);
    setMsg('');
    try {
      const res = await secureApi(
        'depositEligibility.setPnlConfig',
        buildDepositEligibilityPnlPayload(next),
      );
      if (!res.ok) {
        setMsg(res.message || 'Failed to save PnL config');
        return;
      }
      applyParsed(parseDepositEligibilityPnlConfig(res.data) || next);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.cardCopy}>
          <Text style={styles.title}>Deposit Eligibility · PnL</Text>
          <Text style={styles.sub}>Gate deposits when player PnL crosses the threshold.</Text>
          <View style={styles.chipRow}>
            {loading ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <>
                <View
                  style={[styles.chip, config.enabled ? styles.chipOn : styles.chipOff]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      config.enabled ? styles.chipTextOn : styles.chipTextOff,
                    ]}
                  >
                    {config.enabled ? 'Enabled' : 'Disabled'}
                  </Text>
                </View>
                <View style={[styles.chip, styles.chipOutline]}>
                  <Text style={styles.chipTextOff}>
                    {formatPnlThresholdLabel(config.pnlThreshold)}
                  </Text>
                </View>
                <View style={[styles.chip, styles.chipOutline]}>
                  <Text style={styles.chipTextOff}>
                    {config.skipPnlForSattaMatkaPlayers
                      ? 'Skip Satta/Matka'
                      : 'Include Satta/Matka'}
                  </Text>
                </View>
                <View style={[styles.chip, styles.chipOutline]}>
                  <Text style={styles.chipTextOff}>
                    Satta/Matka {config.daysForSattaMatkaPlayers}d
                  </Text>
                </View>
                <View style={[styles.chip, styles.chipOutline]}>
                  <Text style={styles.chipTextOff}>Others {config.daysForOtherUsers}d</Text>
                </View>
              </>
            )}
          </View>
        </View>
        <TouchableOpacity
          style={[styles.configureBtn, loading && styles.btnDisabled]}
          disabled={loading}
          onPress={openModal}
        >
          <Text style={styles.configureBtnText}>Configure</Text>
        </TouchableOpacity>
      </View>
      {msg && !open ? <Text style={styles.error}>{msg}</Text> : null}

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => !saving && setOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>Deposit Eligibility · PnL Config</Text>
              <Text style={styles.modalCurrent}>
                Current: {config.enabled ? 'Enabled' : 'Disabled'} ·{' '}
                {formatPnlThresholdLabel(config.pnlThreshold)}
                {config.skipPnlForSattaMatkaPlayers ? ' · Skip Satta/Matka' : ''}
                {` · Satta/Matka ${config.daysForSattaMatkaPlayers}d · Others ${config.daysForOtherUsers}d`}
              </Text>

              <View style={styles.switchRow}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.fieldLabel}>Enable PnL eligibility gate</Text>
                  <Text style={styles.fieldHint}>
                    When on, deposits can be blocked above the threshold.
                  </Text>
                </View>
                <Switch
                  value={draftEnabled}
                  onValueChange={setDraftEnabled}
                  disabled={saving}
                  trackColor={{ false: colors.border, true: 'rgba(255,159,10,0.55)' }}
                  thumbColor={draftEnabled ? colors.primary : colors.muted}
                />
              </View>

              <View style={styles.switchRow}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.fieldLabel}>Skip PnL for Satta/Matka players</Text>
                  <Text style={styles.fieldHint}>
                    When on, Satta/Matka players are not blocked by this PnL gate.
                  </Text>
                </View>
                <Switch
                  value={draftSkipSatta}
                  onValueChange={setDraftSkipSatta}
                  disabled={saving}
                  trackColor={{ false: colors.border, true: 'rgba(255,159,10,0.55)' }}
                  thumbColor={draftSkipSatta ? colors.primary : colors.muted}
                />
              </View>

              <Text style={styles.fieldLabel}>PnL Threshold</Text>
              <View style={styles.inputRow}>
                <Text style={styles.rupee}>₹</Text>
                <TextInput
                  style={styles.input}
                  value={draftThreshold}
                  onChangeText={(v) => setDraftThreshold(v.replace(/[^\d]/g, ''))}
                  keyboardType="number-pad"
                  editable={!saving}
                  placeholder="250000"
                  placeholderTextColor={colors.muted}
                />
              </View>
              <Text style={styles.fieldHint}>
                {thresholdInvalid
                  ? 'Enter amount in rupees'
                  : formatPnlThresholdLabel(parsedDraftThreshold)}
              </Text>

              <Text style={[styles.fieldLabel, { marginTop: spacing(2) }]}>
                Days for Satta / Matka players
              </Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  value={draftSattaDays}
                  onChangeText={(v) => setDraftSattaDays(v.replace(/[^\d]/g, ''))}
                  keyboardType="number-pad"
                  editable={!saving}
                  placeholder="0"
                  placeholderTextColor={colors.muted}
                />
              </View>
              <Text style={styles.fieldHint}>Lookback days for satta/matka players</Text>

              <Text style={[styles.fieldLabel, { marginTop: spacing(2) }]}>Days for other users</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  value={draftOtherDays}
                  onChangeText={(v) => setDraftOtherDays(v.replace(/[^\d]/g, ''))}
                  keyboardType="number-pad"
                  editable={!saving}
                  placeholder="60"
                  placeholderTextColor={colors.muted}
                />
              </View>
              <Text style={styles.fieldHint}>Lookback days for other users</Text>

              <Text style={[styles.fieldLabel, { marginTop: spacing(2) }]}>Quick presets</Text>
              <View style={styles.presetRow}>
                {DEPOSIT_ELIGIBILITY_PNL_PRESETS.map((preset) => {
                  const active = parsedDraftThreshold === preset.value;
                  return (
                    <TouchableOpacity
                      key={preset.value}
                      style={[styles.presetChip, active && styles.presetChipActive]}
                      disabled={saving}
                      onPress={() => setDraftThreshold(String(preset.value))}
                    >
                      <Text style={[styles.presetText, active && styles.presetTextActive]}>
                        {preset.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {msg ? <Text style={styles.error}>{msg}</Text> : null}

              <View style={styles.actions}>
                <TouchableOpacity
                  style={[styles.cancelBtn, saving && styles.btnDisabled]}
                  disabled={saving}
                  onPress={() => setOpen(false)}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.saveBtn,
                    (saving || !dirty || thresholdInvalid || daysInvalid) && styles.btnDisabled,
                  ]}
                  disabled={saving || !dirty || thresholdInvalid || daysInvalid}
                  onPress={() => void save()}
                >
                  {saving ? (
                    <ActivityIndicator color={colors.primaryForeground} />
                  ) : (
                    <Text style={styles.saveText}>Save</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
