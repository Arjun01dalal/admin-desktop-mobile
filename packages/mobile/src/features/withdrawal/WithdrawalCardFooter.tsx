/** Withdrawal card footer: checks, bot report, beneficiary, and delay reason. */
import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { sanitizeGtelPhone } from '@astro/shared';
import { GtelC2cCallButton } from '../../components/GtelC2cCallButton';
import { colors } from '../../theme';
import { formatDisplayDate, formatDisplayTime } from '../../utils/dates';
import { BOT_CHECK_HIDDEN_STATUSES, DELAY_REASONS } from './constants';
import {
  checkOf,
  checksAllowedFor,
  display,
  extractBeneficiaryAccounts,
  fmtAmount,
  isTerminal,
  num,
  type Rec,
} from './helpers';
import { styles } from './WithdrawalScreen.styles';

type WithdrawalCardFooterProps = {
  row: Rec;
  checksDisabled: boolean;
  bulkMode: boolean;
  actionBusy: boolean;
  addBeneBusy: boolean;
  canAddBeneficiary: boolean;
  canDelay?: boolean;
  canShowC2c?: boolean;
  onC2cCall?: (row: Rec) => void;
  onBotReport: (row: Rec) => void;
  onAddBeneficiary: (row: Rec) => Promise<void>;
  onCheck: (row: Rec, side: 'first' | 'second', value: boolean) => Promise<void>;
  onSetDelayReason?: (row: Rec, reason: string) => Promise<void>;
};

export function WithdrawalCardFooter({
  row: r,
  checksDisabled,
  bulkMode,
  actionBusy,
  addBeneBusy,
  canAddBeneficiary,
  canDelay,
  canShowC2c,
  onC2cCall,
  onBotReport,
  onAddBeneficiary,
  onCheck,
  onSetDelayReason,
}: WithdrawalCardFooterProps) {
  const [delayOpen, setDelayOpen] = useState(false);
  const [delayQuery, setDelayQuery] = useState('');

  const filteredDelayReasons = useMemo(() => {
    const q = delayQuery.trim().toLowerCase();
    if (!q) return [...DELAY_REASONS];
    return DELAY_REASONS.filter((reason) => reason.toLowerCase().includes(q));
  }, [delayQuery]);

  const closeDelayPicker = () => {
    setDelayOpen(false);
    setDelayQuery('');
  };

  if (bulkMode) return null;
  const mobile = String(r.userMobile ?? r.mobile ?? '');
  const showC2c = Boolean(canShowC2c && onC2cCall && sanitizeGtelPhone(mobile));
  const checksAllowed = checksAllowedFor(r, checksDisabled);
  const checkSecond = checkOf(r, 'crossCheckBy');
  const busy = actionBusy;
  const beneList = extractBeneficiaryAccounts(r);
  const showAddBene = canAddBeneficiary;
  const winIn = display(r.playedGames);
  const datePart = r.createdOn ? formatDisplayDate(String(r.createdOn)) : '—';
  const timePart = r.createdOn ? formatDisplayTime(String(r.createdOn)) : '';
  const commission = `₹${fmtAmount(r.commissionAmount)}`;
  const hasBot =
    Boolean(r.validationCheckedAt) && !BOT_CHECK_HIDDEN_STATUSES.has(String(r.status || ''));
  const botPassed = num(r.passedPoints);
  const botTotal = num(r.totalPoints);
  const botOk = botPassed >= 13;
  const delay = (r.delayReason as Rec | undefined) || undefined;
  const delayReasonText = delay && typeof delay === 'object' ? String(delay.reason || '') : '';
  const showDelay = Boolean(canDelay && onSetDelayReason);
  const canPickDelay = showDelay && !isTerminal(r);

  return (
    <View style={styles.checkBlock}>
      {showC2c ? (
        <View style={{ marginBottom: 8, alignSelf: 'flex-start' }}>
          <GtelC2cCallButton onPress={() => onC2cCall?.(r)} />
        </View>
      ) : null}
      <View style={styles.metaPanel}>
        <View style={styles.metaCols}>
          <View style={[styles.metaCol, styles.metaColFirst, styles.metaColCenter]}>
            <View style={[styles.metaHeadRow, styles.metaHeadRowCenter]}>
              <MaterialCommunityIcons name="calendar-clock" size={13} color={colors.muted} />
              <Text style={styles.metaHead} numberOfLines={1}>
                Date/Time
              </Text>
            </View>
            <Text style={[styles.metaVal, styles.metaValCenter]} numberOfLines={1}>
              {datePart}
            </Text>
            {timePart ? (
              <Text style={[styles.metaValSub, styles.metaValCenter]} numberOfLines={1}>
                {timePart}
              </Text>
            ) : null}
          </View>
          <View style={styles.metaDivider} />
          <View style={[styles.metaCol, styles.metaColCenter]}>
            <View style={[styles.metaHeadRow, styles.metaHeadRowCenter]}>
              <MaterialCommunityIcons name="trophy-outline" size={13} color={colors.muted} />
              <Text style={styles.metaHead} numberOfLines={1}>
                Win In
              </Text>
            </View>
            <Text style={[styles.metaVal, styles.metaValCenter]} numberOfLines={2}>
              {winIn}
            </Text>
          </View>
          <View style={styles.metaDivider} />
          <View style={[styles.metaCol, styles.metaColCenter]}>
            <View style={[styles.metaHeadRow, styles.metaHeadRowCenter]}>
              <MaterialCommunityIcons name="cash" size={13} color={colors.muted} />
              <Text style={styles.metaHead} numberOfLines={1}>
                Commission
              </Text>
            </View>
            <Text
              style={[styles.metaVal, styles.metaValEmph, styles.metaValCenter]}
              numberOfLines={1}
            >
              {commission}
            </Text>
          </View>
          <View style={styles.metaDivider} />
          <View style={[styles.metaCol, styles.metaColLast, styles.metaColCenter]}>
            <View style={[styles.metaHeadRow, styles.metaHeadRowCenter]}>
              <MaterialCommunityIcons name="robot-outline" size={13} color={colors.muted} />
              <Text style={styles.metaHead} numberOfLines={1}>
                Bot
              </Text>
            </View>
            {hasBot ? (
              <Text
                style={[
                  styles.metaVal,
                  styles.metaValCenter,
                  botOk ? styles.checkOk : styles.checkNotOk,
                ]}
                numberOfLines={1}
              >
                {botPassed}/{botTotal}
              </Text>
            ) : (
              <Text
                style={[styles.metaVal, styles.metaValSub, styles.metaValCenter]}
                numberOfLines={1}
              >
                —
              </Text>
            )}
          </View>
        </View>
      </View>
      {hasBot ? (
        <View style={styles.botReportRow}>
          <View style={styles.botReportMeta}>
            <Text style={styles.sectionLabel}>Bot Report</Text>
            <Text
              style={[styles.metaVal, botOk ? styles.checkOk : styles.checkNotOk]}
              numberOfLines={1}
            >
              {botPassed}/{botTotal} passed
            </Text>
          </View>
          <TouchableOpacity
            style={styles.botReportBtn}
            onPress={() => onBotReport(r)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <MaterialCommunityIcons
              name="file-document-outline"
              size={14}
              color={colors.primaryForeground}
            />
            <Text style={styles.botReportBtnText}>Bot Report</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {showAddBene ? (
        <View style={styles.beneCardRow}>
          <View style={styles.beneCardMeta}>
            <Text style={styles.sectionLabel}>Beneficiary</Text>
            <Text style={styles.beneCardValue} numberOfLines={1}>
              {beneList.length > 0
                ? beneList.length === 1
                  ? beneList[0]
                  : `${beneList.length} Bene(s)`
                : 'No Bene'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.addBeneBtn, (busy || addBeneBusy) && styles.checkBtnDisabled]}
            disabled={busy || addBeneBusy}
            onPress={() => void onAddBeneficiary(r)}
          >
            <MaterialCommunityIcons
              name="account-plus-outline"
              size={14}
              color={colors.primaryForeground}
            />
            <Text style={styles.addBeneBtnText}>Add Bene</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {showDelay ? (
        <View style={styles.delayBlock}>
          <View style={styles.delayHeadRow}>
            <Text style={styles.sectionLabel}>Delay Reason</Text>
            {canPickDelay ? (
              <TouchableOpacity
                style={[styles.delaySelectBtn, busy && styles.checkBtnDisabled]}
                disabled={busy}
                onPress={() => {
                  setDelayQuery('');
                  setDelayOpen(true);
                }}
              >
                <MaterialCommunityIcons name="timer-sand" size={14} color={colors.primaryForeground} />
                <Text style={styles.delaySelectBtnText}>
                  {delayReasonText ? 'Change' : 'Select'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
          {delayReasonText ? (
            <View style={styles.delayCard}>
              <Text style={styles.delayCardLine} numberOfLines={1}>
                <Text style={styles.delayCardKey}>Name: </Text>
                {display(delay?.name)}
              </Text>
              <Text style={styles.delayCardLine} numberOfLines={3}>
                <Text style={styles.delayCardKey}>Reason: </Text>
                {delayReasonText}
              </Text>
              <Text style={styles.delayCardLine} numberOfLines={1}>
                <Text style={styles.delayCardKey}>Date: </Text>
                {delay?.date
                  ? `${formatDisplayDate(String(delay.date))} ${formatDisplayTime(String(delay.date))}`
                  : '—'}
              </Text>
            </View>
          ) : (
            <Text style={styles.delayEmpty}>No delay reason set</Text>
          )}
        </View>
      ) : null}
      {checksAllowed ? (
        <View style={styles.checkGroup}>
          <Text style={styles.sectionLabel}>Cross Check</Text>
          {checkSecond ? (
            <View style={styles.checkDoneChip}>
              <Text
                style={[
                  styles.checkSymbol,
                  checkSecond.status ? styles.checkOk : styles.checkNotOk,
                ]}
              >
                {checkSecond.status ? '✓' : '✗'}
              </Text>
              <Text style={styles.checkDoneName} numberOfLines={1}>
                by {display(checkSecond.name)}
              </Text>
            </View>
          ) : (
            <View style={styles.checkActions}>
              <TouchableOpacity
                style={[styles.iconBtn, styles.iconBtnOk, busy && styles.checkBtnDisabled]}
                disabled={busy}
                onPress={() => void onCheck(r, 'second', true)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <MaterialCommunityIcons name="check" size={18} color={colors.success} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.iconBtn, styles.iconBtnCross, busy && styles.checkBtnDisabled]}
                disabled={busy}
                onPress={() => void onCheck(r, 'second', false)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <MaterialCommunityIcons name="close" size={18} color={colors.destructive} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      ) : null}

      <Modal visible={delayOpen} transparent animationType="fade" onRequestClose={closeDelayPicker}>
        <View style={styles.modalBackdrop}>
          <View style={styles.selectPickerCard}>
            <Text style={styles.modalTitle}>Select Delay Reason</Text>
            <TextInput
              style={styles.selectSearchInput}
              value={delayQuery}
              onChangeText={setDelayQuery}
              placeholder="Search delay reason…"
              placeholderTextColor={colors.muted}
              autoCorrect={false}
              autoCapitalize="none"
              clearButtonMode="while-editing"
            />
            <ScrollView
              style={styles.selectPickerList}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {filteredDelayReasons.length === 0 ? (
                <Text style={styles.selectPickerEmpty}>No matches</Text>
              ) : (
                filteredDelayReasons.map((reason) => (
                  <TouchableOpacity
                    key={reason}
                    style={[
                      styles.selectPickerItem,
                      delayReasonText === reason && styles.selectPickerItemActive,
                    ]}
                    onPress={() => {
                      closeDelayPicker();
                      void onSetDelayReason?.(r, reason);
                    }}
                  >
                    <Text
                      style={[
                        styles.selectPickerItemText,
                        delayReasonText === reason && styles.selectPickerItemTextActive,
                      ]}
                    >
                      {reason}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.pagerBtn} onPress={closeDelayPicker}>
                <Text style={styles.pagerBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
