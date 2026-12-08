/**
 * Withdrawal Consent — mobile port of desktop WithdrawalConsentPage.
 * List + filters; C2C hangup unlocks Add Comment (withdrawalGet false only).
 */
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import {
  WITHDRAWAL_CONSENT_PAGE_SIZES,
  buildConsentGetAllBody,
  consentApprovedByRaw,
  consentConsentedByRaw,
  consentLockByRaw,
  extractConsentList,
  formatConsentAmount,
  formatConsentDateTime,
  isConsentWithdrawalGet,
  pickConsentActorDate,
  pickConsentActorName,
  pickConsentMobile,
  pickConsentRemark,
  pickConsentTxnId,
  sanitizeGtelPhone,
  type ConsentListQuery,
  type WithdrawalConsentItem,
} from '@astro/shared';
import { colors } from '../../../theme';
import { ScreenFlatList } from '../../../dashboards/ui/ScreenFlatList';
import { secureApi } from '../../../api/client';
import { hasPermission } from '../../../auth/permissions';
import { getStoredUser } from '../../../lib/webShim';
import { todayIST } from '../../../utils/dates';
import { display, maskMobile } from '../../../utils/display';
import {
  GtelClick2CallModal,
  canShowGtelC2c,
  type GtelC2cTarget,
} from '../../../components/GtelClick2CallModal';
import { GtelC2cCallButton } from '../../../components/GtelC2cCallButton';
import { DetailFilterBar, PAGE_SIZE_OPTIONS } from './DetailFilterBar';
import { RowDetailSheet, type SheetAction, type SheetField } from './RowDetailSheet';
import { styles } from './WithdrawalConsentScreen.styles';

type AppliedFilters = {
  startDate: string;
  endDate: string;
  userId: string;
  transactionId: string;
  mid: string;
  gatewayName: string;
  withdrawalGet: ConsentListQuery['withdrawalGet'];
};

const CONSENT_PAGE_SIZES = PAGE_SIZE_OPTIONS.filter((n) =>
  (WITHDRAWAL_CONSENT_PAGE_SIZES as readonly number[]).includes(n),
);
const PAGE_SIZES =
  CONSENT_PAGE_SIZES.length > 0 ? CONSENT_PAGE_SIZES : ([20, 50] as const);

export function WithdrawalConsentScreen() {
  const admin = getStoredUser<{ _id?: string; name?: string }>();
  const canShowMobile = hasPermission('show_mobile');
  const canShowC2c = canShowGtelC2c(admin);

  const [draftStart, setDraftStart] = useState(todayIST);
  const [draftEnd, setDraftEnd] = useState(todayIST);
  const [draftUserId, setDraftUserId] = useState('');
  const [draftTxnId, setDraftTxnId] = useState('');
  const [draftMid, setDraftMid] = useState('');
  const [draftGateway, setDraftGateway] = useState('');
  const [draftWithdrawalGet, setDraftWithdrawalGet] =
    useState<ConsentListQuery['withdrawalGet']>('');

  const [applied, setApplied] = useState<AppliedFilters>(() => ({
    startDate: todayIST(),
    endDate: todayIST(),
    userId: '',
    transactionId: '',
    mid: '',
    gatewayName: '',
    withdrawalGet: '',
  }));

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0] ?? 20);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [items, setItems] = useState<WithdrawalConsentItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [filtersExpanded, setFiltersExpanded] = useState(false);

  const [sheetRow, setSheetRow] = useState<WithdrawalConsentItem | null>(null);
  const [remarkOpen, setRemarkOpen] = useState(false);
  const [remarkText, setRemarkText] = useState('');
  const [updateWithdrawalGet, setUpdateWithdrawalGet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formMsg, setFormMsg] = useState('');
  const [activeItem, setActiveItem] = useState<WithdrawalConsentItem | null>(null);

  const [hungUpTxnIds, setHungUpTxnIds] = useState<Set<string>>(() => new Set());
  const [c2cTarget, setC2cTarget] = useState<GtelC2cTarget | null>(null);
  const pendingTxnRef = useRef('');

  const markHungUp = useCallback((txnId: string) => {
    const id = String(txnId || '').trim();
    if (!id) return;
    setHungUpTxnIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) setLoading(true);
      setError('');
      try {
        const query: ConsentListQuery = {
          startDate: applied.startDate || todayIST(),
          endDate: applied.endDate || todayIST(),
          userId: applied.userId,
          transactionId: applied.transactionId,
          mid: applied.mid,
          gatewayName: applied.gatewayName,
          withdrawalGet: applied.withdrawalGet,
          pageNo: page,
          itemsPerPage: pageSize,
        };
        const res = await secureApi('withdrawalConsent.getAll', buildConsentGetAllBody(query));
        if (!res.ok) {
          setError(res.message || 'Failed to load withdrawal consent');
          setItems([]);
          setTotal(0);
          setTotalPages(1);
          return;
        }
        const parsed = extractConsentList(res.data);
        setItems(parsed.items);
        setTotal(parsed.total);
        setTotalPages(parsed.totalPages);
      } finally {
        if (!opts?.silent) setLoading(false);
      }
    },
    [applied, page, pageSize],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setSheetRow(null);
  }, [items]);

  const applyFilters = () => {
    setApplied({
      startDate: draftStart || todayIST(),
      endDate: draftEnd || todayIST(),
      userId: draftUserId.trim(),
      transactionId: draftTxnId.trim(),
      mid: draftMid.trim(),
      gatewayName: draftGateway.trim(),
      withdrawalGet: draftWithdrawalGet,
    });
    setPage(1);
    setFiltersExpanded(false);
  };

  const clearAll = () => {
    const today = todayIST();
    setDraftStart(today);
    setDraftEnd(today);
    setDraftUserId('');
    setDraftTxnId('');
    setDraftMid('');
    setDraftGateway('');
    setDraftWithdrawalGet('');
    setApplied({
      startDate: today,
      endDate: today,
      userId: '',
      transactionId: '',
      mid: '',
      gatewayName: '',
      withdrawalGet: '',
    });
    setPage(1);
  };

  const openC2c = useCallback(
    (item: WithdrawalConsentItem) => {
      if (!canShowC2c) {
        Alert.alert('C2C not available for your account');
        return;
      }
      const mobile = pickConsentMobile(item);
      if (!sanitizeGtelPhone(mobile)) {
        Alert.alert('Phone number is required');
        return;
      }
      const txnId = pickConsentTxnId(item);
      pendingTxnRef.current = txnId;
      setSheetRow(null);
      setC2cTarget({
        phoneNumber: mobile,
        userId: String(item.userId || ''),
        userName: String(item.userName || ''),
        source: 'Manual',
      });
    },
    [canShowC2c],
  );

  const openRemark = useCallback((item: WithdrawalConsentItem) => {
    setActiveItem(item);
    setRemarkText(pickConsentRemark(item));
    setUpdateWithdrawalGet(isConsentWithdrawalGet(item));
    setFormMsg('');
    setSheetRow(null);
    setRemarkOpen(true);
  }, []);

  const closeRemark = () => {
    if (saving) return;
    setRemarkOpen(false);
    setActiveItem(null);
    setRemarkText('');
    setFormMsg('');
  };

  const submitRemark = async () => {
    const txnId = pickConsentTxnId(activeItem || {});
    if (!txnId) {
      setFormMsg('transactionId missing');
      return;
    }
    if (!remarkText.trim()) {
      setFormMsg('Please enter a remark / comment');
      return;
    }
    setSaving(true);
    setFormMsg('');
    try {
      const res = await secureApi('withdrawalConsent.update', {
        transactionId: txnId,
        withdrawalGet: updateWithdrawalGet,
        updatedBy: {
          _id: admin?._id || '',
          name: admin?.name || 'Admin',
        },
        remark: remarkText.trim(),
      });
      if (!res.ok) {
        setFormMsg(res.message || 'Failed to update consent');
        return;
      }
      Alert.alert('Success', res.message || 'Consent updated successfully');
      setRemarkOpen(false);
      setActiveItem(null);
      setRemarkText('');
      await load({ silent: true });
    } finally {
      setSaving(false);
    }
  };

  const sheetFields = useMemo<SheetField[]>(() => {
    if (!sheetRow) return [];
    const lockRaw = consentLockByRaw(sheetRow);
    const approvedRaw = consentApprovedByRaw(sheetRow);
    return [
      { label: 'Transaction ID', value: display(pickConsentTxnId(sheetRow)) },
      { label: 'User ID', value: display(sheetRow.userId) },
      { label: 'User Name', value: display(sheetRow.userName) },
      { label: 'Mobile', value: maskMobile(pickConsentMobile(sheetRow), canShowMobile) },
      { label: 'Amount', value: formatConsentAmount(sheetRow.amount) },
      { label: 'Gateway', value: display(sheetRow.gatewayName) },
      { label: 'MID', value: display(sheetRow.mid) },
      { label: 'Withdrawal Get', value: isConsentWithdrawalGet(sheetRow) ? 'True' : 'False' },
      {
        label: 'Lock By',
        value: [
          pickConsentActorName(lockRaw),
          pickConsentActorDate(lockRaw, [
            sheetRow.lockDate,
            sheetRow.LockDate,
            sheetRow.lockedOn,
            sheetRow.lockedAt,
          ]),
        ]
          .filter(Boolean)
          .join(' · ') || '—',
      },
      {
        label: 'Approved By',
        value: [
          pickConsentActorName(approvedRaw),
          pickConsentActorDate(approvedRaw, [
            sheetRow.approvedDate,
            sheetRow.ApprovedDate,
            sheetRow.approvedOn,
            sheetRow.approvedAt,
          ]),
        ]
          .filter(Boolean)
          .join(' · ') || '—',
      },
      {
        label: 'Consent Date',
        value: sheetRow.consentDate ? formatConsentDateTime(sheetRow.consentDate) : '—',
      },
      {
        label: 'Consented By',
        value: display(pickConsentActorName(consentConsentedByRaw(sheetRow))),
      },
      { label: 'Remark', value: display(pickConsentRemark(sheetRow)), multiline: true },
      { label: 'Updated By', value: display(sheetRow.updatedBy?.name) },
      {
        label: 'Updated On',
        value: formatConsentDateTime(
          sheetRow.updatedOn || sheetRow.updatedAt || sheetRow.createdOn || sheetRow.createdAt,
        ),
      },
    ];
  }, [canShowMobile, sheetRow]);

  const sheetActions = useMemo<SheetAction[] | undefined>(() => {
    if (!sheetRow || isConsentWithdrawalGet(sheetRow)) return undefined;
    const txnId = pickConsentTxnId(sheetRow);
    const mobile = pickConsentMobile(sheetRow);
    const actions: SheetAction[] = [];
    if (txnId && hungUpTxnIds.has(txnId)) {
      actions.push({
        label: 'Add Comment',
        tone: 'primary',
        onPress: () => openRemark(sheetRow),
      });
    } else {
      // Admin parity: always offer C2C; openC2c alerts if phone/permission missing.
      actions.push({
        label: 'Call',
        tone: 'primary',
        onPress: () => openC2c(sheetRow),
        // Admin parity: only phone gates the control; permission checked in openC2c.
        disabled: !sanitizeGtelPhone(mobile),
      });
    }
    return actions.length ? actions : undefined;
  }, [hungUpTxnIds, openC2c, openRemark, sheetRow]);

  const keyExtractor = useCallback(
    (row: WithdrawalConsentItem, index: number) =>
      String(row._id || pickConsentTxnId(row) || index),
    [],
  );

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<WithdrawalConsentItem>) => (
      <ConsentCard
        item={item}
        index={index}
        page={page}
        pageSize={pageSize}
        canShowMobile={canShowMobile}
        hungUp={hungUpTxnIds.has(pickConsentTxnId(item))}
        onPress={() => setSheetRow(item)}
        onC2c={() => openC2c(item)}
        onComment={() => openRemark(item)}
      />
    ),
    [canShowMobile, hungUpTxnIds, openC2c, openRemark, page, pageSize],
  );

  const listHeader = (
    <>
      <Text style={styles.title}>Withdrawal Consent</Text>
      <Text style={styles.sub}>
        {total.toLocaleString('en-IN')} records · Page {page}/{totalPages}
      </Text>

      <DetailFilterBar
        startDate={draftStart}
        endDate={draftEnd}
        loading={loading}
        onStartDateChange={setDraftStart}
        onEndDateChange={setDraftEnd}
        onApply={applyFilters}
        onClearAllFilters={clearAll}
        pageSize={pageSize}
        onPageSizeChange={(n) => {
          setPageSize(n);
          setPage(1);
        }}
        pageSizeOptions={PAGE_SIZES}
        collapsible
        filtersExpanded={filtersExpanded}
        onToggleFilters={() => setFiltersExpanded((v) => !v)}
        filtersTitle="Filters"
      >
        <View style={styles.filterExtras}>
          <Text style={styles.filterLabel}>User ID</Text>
          <TextInput
            style={styles.filterInput}
            value={draftUserId}
            onChangeText={setDraftUserId}
            placeholder="User ID"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.filterLabel}>Transaction ID</Text>
          <TextInput
            style={styles.filterInput}
            value={draftTxnId}
            onChangeText={setDraftTxnId}
            placeholder="Transaction ID"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.filterLabel}>MID</Text>
          <TextInput
            style={styles.filterInput}
            value={draftMid}
            onChangeText={setDraftMid}
            placeholder="MID"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.filterLabel}>Gateway</Text>
          <TextInput
            style={styles.filterInput}
            value={draftGateway}
            onChangeText={setDraftGateway}
            placeholder="Gateway"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.filterLabel}>Withdrawal Get</Text>
          <View style={styles.chipRow}>
            {(
              [
                { value: '', label: 'All' },
                { value: 'true', label: 'True' },
                { value: 'false', label: 'False' },
              ] as const
            ).map((opt) => (
              <TouchableOpacity
                key={opt.label}
                style={[styles.chip, draftWithdrawalGet === opt.value && styles.chipActive]}
                onPress={() => setDraftWithdrawalGet(opt.value)}
              >
                <Text
                  style={[
                    styles.chipText,
                    draftWithdrawalGet === opt.value && styles.chipTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </DetailFilterBar>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </>
  );

  const listFooter = (
    <View style={styles.pager}>
      <Text
        style={[styles.pagerBtn, page <= 1 && styles.pagerDisabled]}
        onPress={() => page > 1 && setPage((p) => p - 1)}
      >
        ‹ Prev
      </Text>
      <Text style={styles.pagerLabel}>
        Page {page} / {totalPages}
      </Text>
      <Text
        style={[styles.pagerBtn, page >= totalPages && styles.pagerDisabled]}
        onPress={() => page < totalPages && setPage((p) => p + 1)}
      >
        Next ›
      </Text>
    </View>
  );

  return (
    <>
      <ScreenFlatList
        style={styles.screen}
        contentContainerStyle={styles.content}
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        listHeader={listHeader}
        listFooter={listFooter}
        loading={loading}
        emptyMessage="No consent records found"
        refreshing={loading}
        onRefresh={() => void load()}
        extraData={hungUpTxnIds}
      />

      <RowDetailSheet
        visible={sheetRow !== null}
        title={sheetRow ? display(sheetRow.userName || pickConsentTxnId(sheetRow)) : ''}
        fields={sheetFields}
        onClose={() => setSheetRow(null)}
        actions={sheetActions}
      />

      <GtelClick2CallModal
        target={c2cTarget}
        onClose={() => setC2cTarget(null)}
        onEnded={() => {
          if (pendingTxnRef.current) markHungUp(pendingTxnRef.current);
        }}
        canShowMobile={canShowMobile}
      />

      <Modal visible={remarkOpen} transparent animationType="slide" onRequestClose={closeRemark}>
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <TouchableWithoutFeedback onPress={closeRemark}>
            <View style={styles.backdropTouch} />
          </TouchableWithoutFeedback>
          <View style={styles.formSheet}>
            <Text style={styles.formTitle}>Add Comment / Remark</Text>
            <Text style={styles.formHint}>
              Transaction ID: {pickConsentTxnId(activeItem || {}) || '—'}
            </Text>
            <TextInput
              style={[styles.filterInput, { minHeight: 90, textAlignVertical: 'top' }]}
              value={remarkText}
              onChangeText={setRemarkText}
              placeholder="e.g. user called back"
              placeholderTextColor={colors.muted}
              multiline
              editable={!saving}
            />
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>
                withdrawalGet: {updateWithdrawalGet ? 'true' : 'false'}
              </Text>
              <Switch
                value={updateWithdrawalGet}
                onValueChange={setUpdateWithdrawalGet}
                disabled={saving}
              />
            </View>
            {formMsg ? <Text style={styles.formMsg}>{formMsg}</Text> : null}
            <View style={styles.formActions}>
              <TouchableOpacity
                style={[styles.actionBtn, styles.formBtnGhost, { flex: 1 }]}
                onPress={closeRemark}
                disabled={saving}
              >
                <Text style={styles.actionBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, styles.actionBtnPrimary, { flex: 1 }]}
                onPress={() => void submitRemark()}
                disabled={saving || !remarkText.trim()}
              >
                <Text style={[styles.actionBtnText, styles.actionBtnTextPrimary]}>
                  {saving ? 'Saving…' : 'Save Comment'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

type ConsentCardProps = {
  item: WithdrawalConsentItem;
  index: number;
  page: number;
  pageSize: number;
  canShowMobile: boolean;
  hungUp: boolean;
  onPress: () => void;
  onC2c: () => void;
  onComment: () => void;
};

const ConsentCard = memo(function ConsentCard({
  item,
  index,
  page,
  pageSize,
  canShowMobile,
  hungUp,
  onPress,
  onC2c,
  onComment,
}: ConsentCardProps) {
  const txnId = pickConsentTxnId(item);
  const mobile = pickConsentMobile(item);
  const flag = isConsentWithdrawalGet(item);
  // Admin parity: show C2C for false rows; Comment after hangup.
  const showC2c = !flag && !hungUp;
  const showComment = !flag && hungUp;
  // Admin parity: disable only when phone missing (permission checked in openC2c).
  const c2cDisabled = !sanitizeGtelPhone(mobile);

  return (
    <TouchableOpacity
      style={[styles.card, index === 0 && styles.cardFirst]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.cardIndex}>#{(page - 1) * pageSize + index + 1}</Text>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {display(txnId)}
        </Text>
        <Text style={[styles.statusPill, flag ? styles.statusTrue : styles.statusFalse]}>
          {flag ? 'True' : 'False'}
        </Text>
      </View>
      <Text style={styles.cardMeta}>
        {display(item.userName)} · {display(item.userId)}
      </Text>
      <Text style={styles.cardMeta}>
        {maskMobile(mobile, canShowMobile)} · ₹{formatConsentAmount(item.amount)}
      </Text>
      <Text style={styles.cardMeta}>
        {display(item.gatewayName)} · MID {display(item.mid)}
      </Text>
      {pickConsentRemark(item) ? (
        <Text style={styles.cardMeta} numberOfLines={2}>
          {pickConsentRemark(item)}
        </Text>
      ) : null}
      {(showC2c || showComment) && (
        <View style={styles.cardActions}>
          {showC2c ? <GtelC2cCallButton disabled={c2cDisabled} onPress={onC2c} /> : null}
          {showComment ? (
            <TouchableOpacity style={styles.actionBtn} onPress={onComment}>
              <Text style={styles.actionBtnText}>Add Comment</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}
    </TouchableOpacity>
  );
});
