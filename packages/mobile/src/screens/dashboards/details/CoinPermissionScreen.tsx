/**
 * Coin Permission — mobile port of the web panel's Add_Roles_And_Responsibilities
 * page (opened from the Coin Permission button on Roles & Responsibilities).
 *
 * users.getSubAdmins { itemPerPage, pageNo, filter?{name,mobile} } lists sub-admins.
 * Row tap opens the detail sheet with the same actions as desktop:
 *  - Add/Remove coin role       → subadmin.updateCoinRoles { _id:[id], type }
 *  - Add/Remove Coin Permission → subadmin.removeCoinPermission { _id, status }
 *  - Edit Coin Limit            → reports.addCoin { _id, coin, coinUpdatedBy }
 *  - Block / Un Block (OTP + remark) → sendWalletOtp → verifyBlockOtp → ops.blockCaller
 *  - Add/Remove App (allowlisted Role_IDs only) → subadmin.updateAppHeads { userId, app, type }
 */
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { pickPageSizes, asPaged, CLIENT_NAMES } from '@astro/shared';
import { apiOtpFailed, resolveBlockOtpMobile } from '@astro/shared/walletOtp';
import { colors } from '../../../theme';
import type { DataTableColumn } from '../../../dashboards/ui/DataTable';
import { ScreenFlatList } from '../../../dashboards/ui/ScreenFlatList';
import { secureApi } from '../../../api/client';
import { getSessionUser, hasPermission } from '../../../auth/permissions';
import { useDeferredTimeout } from '../../../hooks/useDeferredTimeout';
import { formatDisplayDate } from '../../../utils/dates';
import { RowDetailSheet, type SheetAction, type SheetField } from './RowDetailSheet';
import { styles } from './CoinPermissionScreen.styles';
import { display, maskMobile } from '../../../utils/display';

type Row = {
  _id: string;
  name?: string;
  mobile?: string;
  email?: string;
  Role_ID?: string;
  coinLimit?: number | string;
  block?: boolean;
  showCoins?: boolean;
  showRemoveCoin?: boolean;
  allotedApps?: string[];
  createdOn?: string;
  updatedOn?: string;
  [key: string]: unknown;
};

const PAGE_SIZE_OPTIONS = pickPageSizes([20, 25, 50, 75, 100]);
// Same Role_ID allowlist the web panel uses for the Edit Apps "Add" button.
const EDIT_APPS_ADD_ROLE_IDS = new Set(['6a33c137a6558491e0d20464', '64f710d9a2ab78980020c5fb']);

export function CoinPermissionScreen({ onBack }: { onBack: () => void }) {
  const user = useMemo(() => getSessionUser(), []);
  // Same gate as the web panel's Coin Permission button (defensive re-check here).
  const canView = hasPermission('Add_Coin_Permission', user);
  const canShowMobile = hasPermission('show_mobile', user);
  const canAddApps = EDIT_APPS_ADD_ROLE_IDS.has(String(user?.Role_ID || ''));

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [searchName, setSearchName] = useState('');
  const [searchMob, setSearchMob] = useState('');
  const [applied, setApplied] = useState<{ name: string; mobile: string }>({
    name: '',
    mobile: '',
  });
  const [rows, setRows] = useState<Row[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheetRow, setSheetRow] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const genRef = useRef(0);

  // Edit Coin Limit modal
  const [coinOpen, setCoinOpen] = useState(false);
  const [coinValue, setCoinValue] = useState('');
  const [coinUserId, setCoinUserId] = useState('');

  // Block / Un Block OTP + remark modal
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockRemark, setBlockRemark] = useState('');
  const [blockOtp, setBlockOtp] = useState('');
  const [blockTarget, setBlockTarget] = useState<Row | null>(null);
  const otpMobile = useMemo(() => resolveBlockOtpMobile(user?.mobile), [user?.mobile]);

  // Add / Remove App modal
  const [appOpen, setAppOpen] = useState(false);
  const [appMode, setAppMode] = useState<'add' | 'remove'>('add');
  const [appTarget, setAppTarget] = useState<Row | null>(null);
  const [appSelected, setAppSelected] = useState('');
  const { defer } = useDeferredTimeout();

  const load = useCallback(async () => {
    const gen = ++genRef.current;
    setLoading(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = { itemPerPage: pageSize, pageNo: page };
      const filter: Record<string, string> = {};
      if (applied.name.trim()) filter.name = applied.name.trim();
      if (applied.mobile.trim()) filter.mobile = applied.mobile.trim();
      if (Object.keys(filter).length > 0) payload.filter = filter;
      const res = await secureApi<unknown>('users.getSubAdmins', payload);
      if (gen !== genRef.current) return;
      if (!res.ok) {
        setError(res.message || 'Failed to load sub-admins');
        setRows([]);
        setTotalPages(1);
        return;
      }
      const paged = asPaged<Row>(res.data);
      setSheetRow(null);
      setRows(paged.rows);
      setTotalPages(Math.max(1, paged.totalPages));
    } finally {
      if (gen === genRef.current) setLoading(false);
    }
  }, [page, pageSize, applied]);

  useEffect(() => {
    if (canView) void load();
  }, [canView, load]);

  const search = useCallback(() => {
    setApplied({ name: searchName, mobile: searchMob });
    setPage(1);
  }, [searchName, searchMob]);

  const runMutation = useCallback(
    async (
      fn: () => Promise<{ ok: boolean; success?: boolean; message?: string }>,
      successMsg?: string,
    ) => {
      setBusy(true);
      try {
        const res = await fn();
        if (!res.ok || res.success === false) {
          Alert.alert(res.message || 'Request failed');
          return false;
        }
        Alert.alert(successMsg || res.message || 'Updated successfully');
        setSheetRow(null);
        await load();
        return true;
      } catch (err) {
        Alert.alert(err instanceof Error ? err.message : 'Request failed');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [load],
  );

  /**
   * React Native (especially iOS) cannot reliably present a second native
   * Modal while RowDetailSheet is still visible. Dismiss the sheet first and
   * open the requested editor after its slide-out animation has completed.
   */
  const openAfterSheetClose = useCallback(
    (open: () => void) => {
      setSheetRow(null);
      defer(open);
    },
    [defer],
  );

  const closeCoinModal = useCallback(() => {
    if (busy) return;
    setCoinOpen(false);
    setCoinValue('');
    setCoinUserId('');
  }, [busy]);

  const closeBlockModal = useCallback(() => {
    if (busy) return;
    setBlockOpen(false);
    setBlockRemark('');
    setBlockOtp('');
    setBlockTarget(null);
  }, [busy]);

  const openBlockModal = useCallback(
    async (row: Row) => {
      setBlockTarget(row);
      setBlockRemark('');
      setBlockOtp('');
      setBlockOpen(true);
      setBusy(true);
      try {
        const res = await secureApi<unknown>('users.sendWalletOtp', { mobile: otpMobile });
        if (apiOtpFailed(res)) {
          Alert.alert(res.message || 'Failed to send OTP');
          setBlockOpen(false);
          setBlockTarget(null);
          return;
        }
        Alert.alert('OTP sent', res.message || 'Enter the OTP to continue.');
      } finally {
        setBusy(false);
      }
    },
    [otpMobile],
  );

  const closeAppModal = useCallback(() => {
    if (busy) return;
    setAppOpen(false);
    setAppSelected('');
    setAppTarget(null);
  }, [busy]);

  // Add / Remove coin role (single row — same endpoint desktop uses for bulk)
  const handleCoinRole = useCallback(
    (row: Row, type: 'add' | 'remove') => {
      void runMutation(() =>
        secureApi<unknown>('subadmin.updateCoinRoles', { _id: [row._id], type }),
      );
    },
    [runMutation],
  );

  const handleRemovePermission = useCallback(
    (row: Row) => {
      void runMutation(
        () =>
          secureApi<unknown>('subadmin.removeCoinPermission', {
            _id: row._id,
            status: !row.showRemoveCoin,
          }),
        row.showRemoveCoin ? 'Coin permission removed' : 'Coin permission added',
      );
    },
    [runMutation],
  );

  const submitCoin = useCallback(async () => {
    if (!coinValue.trim()) {
      Alert.alert('Please enter coin');
      return;
    }
    const updated = await runMutation(
      () =>
        secureApi<unknown>('reports.addCoin', {
          _id: coinUserId,
          coin: coinValue.trim(),
          coinUpdatedBy: { _id: user?._id, name: user?.name, coin: coinValue.trim() },
        }),
      'Coin limit is updated',
    );
    if (updated) {
      setCoinOpen(false);
      setCoinValue('');
      setCoinUserId('');
    }
  }, [coinUserId, coinValue, runMutation, user]);

  const submitBlock = useCallback(async () => {
    if (!/^\d{4,8}$/.test(blockOtp.trim())) {
      Alert.alert('Please enter a valid OTP');
      return;
    }
    if (!blockRemark.trim()) {
      Alert.alert('Please enter remark');
      return;
    }
    const row = blockTarget;
    if (!row) return;
    const nextBlocked = !row.block;
    setBusy(true);
    try {
      const verify = await secureApi<unknown>('users.verifyBlockOtp', {
        mobile: otpMobile,
        otp: Number(blockOtp.trim()),
      });
      if (apiOtpFailed(verify)) {
        Alert.alert(verify.message || 'Invalid OTP');
        return;
      }
      const res = await secureApi<unknown>('ops.blockCaller', {
        _id: row._id,
        Role_ID: row.Role_ID,
        status: nextBlocked,
        blockReason: blockRemark.trim(),
      });
      if (!res.ok || res.success === false) {
        Alert.alert(res.message || 'Request failed');
        return;
      }
      Alert.alert(
        res.message ||
          (nextBlocked ? 'User blocked successfully' : 'User unblocked successfully'),
      );
      setBlockOpen(false);
      setBlockRemark('');
      setBlockOtp('');
      setBlockTarget(null);
      setSheetRow(null);
      await load();
    } catch (err) {
      Alert.alert(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }, [blockTarget, blockOtp, blockRemark, otpMobile, load]);

  const submitApp = useCallback(async () => {
    const row = appTarget;
    if (!row || !appSelected) {
      Alert.alert(`Please select an app to ${appMode}`);
      return;
    }
    const updated = await runMutation(
      () =>
        secureApi<unknown>('subadmin.updateAppHeads', {
          userId: row._id,
          app: appSelected,
          type: appMode,
        }),
      appMode === 'add' ? 'App added successfully' : 'App removed successfully',
    );
    if (updated) {
      setAppOpen(false);
      setAppSelected('');
      setAppTarget(null);
    }
  }, [appTarget, appSelected, appMode, runMutation]);

  const columns = useMemo<DataTableColumn<Row>[]>(
    () => [
      {
        key: 'idx',
        label: '#',
        width: 44,
        render: (_r, i) => String((page - 1) * pageSize + i + 1),
      },
      { key: 'name', label: 'Name', width: 140, render: (r) => display(r.name) },
      {
        key: 'mobile',
        label: 'Mobile No',
        width: 120,
        render: (r) => maskMobile(r.mobile, canShowMobile),
      },
      {
        key: 'coinLimit',
        label: 'Coins Limit',
        width: 90,
        align: 'right',
        render: (r) => display(r.coinLimit),
      },
      { key: 'email', label: 'Email', width: 190, render: (r) => display(r.email) },
      { key: 'roleId', label: 'Role Id', width: 190, render: (r) => display(r.Role_ID) },
      {
        key: 'status',
        label: 'Status',
        width: 90,
        render: (r) => (r.block ? 'Blocked' : 'Active'),
      },
      {
        key: 'coinRole',
        label: 'Coin Role',
        width: 90,
        render: (r) => (r.showCoins === true ? 'Added' : '—'),
      },
      {
        key: 'removePerm',
        label: 'Remove Coin Permission',
        width: 160,
        render: (r) => (r.showRemoveCoin === true ? 'Yes' : 'No'),
      },
      {
        key: 'createdOn',
        label: 'Created On',
        width: 150,
        render: (r) => (r.createdOn ? formatDisplayDate(r.createdOn) : '—'),
      },
      {
        key: 'updatedOn',
        label: 'Last Activity',
        width: 150,
        render: (r) => (r.updatedOn ? formatDisplayDate(r.updatedOn) : '—'),
      },
      {
        key: 'apps',
        label: 'Current Apps',
        width: 220,
        render: (r) => (r.allotedApps && r.allotedApps.length > 0 ? r.allotedApps.join(', ') : '—'),
      },
    ],
    [page, pageSize, canShowMobile],
  );

  const sheetFields = useMemo<SheetField[]>(() => {
    if (!sheetRow) return [];
    return columns
      .filter((c) => c.key !== 'idx')
      .map<SheetField>((c) => ({
        label: c.label,
        value: c.render(sheetRow, 0),
        multiline: c.key === 'apps' || c.key === 'email' || c.key === 'roleId',
      }));
  }, [sheetRow, columns]);

  const sheetActions = useMemo<SheetAction[]>(() => {
    const row = sheetRow;
    if (!row) return [];
    const actions: SheetAction[] = [];
    actions.push(
      row.showCoins === true
        ? {
            label: 'Remove Coin Role',
            tone: 'warning',
            disabled: busy,
            onPress: () => handleCoinRole(row, 'remove'),
          }
        : {
            label: 'Add Coin Role',
            tone: 'primary',
            disabled: busy,
            onPress: () => handleCoinRole(row, 'add'),
          },
    );
    actions.push({
      label: row.showRemoveCoin === true ? 'Remove Permission' : 'Add Permission',
      tone: row.showRemoveCoin === true ? 'warning' : 'default',
      disabled: busy,
      onPress: () => handleRemovePermission(row),
    });
    actions.push({
      label: 'Edit Coin Limit',
      tone: 'default',
      disabled: busy,
      onPress: () => {
        setCoinUserId(row._id);
        setCoinValue('');
        openAfterSheetClose(() => setCoinOpen(true));
      },
    });
    actions.push({
      label: row.block === true ? 'Un Block' : 'Block',
      tone: 'warning',
      disabled: busy,
      onPress: () => openAfterSheetClose(() => void openBlockModal(row)),
    });
    if (canAddApps) {
      actions.push({
        label: 'Add App',
        tone: 'default',
        disabled: busy,
        onPress: () => {
          setAppTarget(row);
          setAppMode('add');
          setAppSelected('');
          openAfterSheetClose(() => setAppOpen(true));
        },
      });
    }
    actions.push({
      label: 'Remove App',
      tone: 'warning',
      disabled: busy || !row.allotedApps || row.allotedApps.length === 0,
      onPress: () => {
        setAppTarget(row);
        setAppMode('remove');
        setAppSelected('');
        openAfterSheetClose(() => setAppOpen(true));
      },
    });
    return actions;
  }, [
    sheetRow,
    busy,
    canAddApps,
    handleCoinRole,
    handleRemovePermission,
    openAfterSheetClose,
    openBlockModal,
  ]);

  const appOptions: readonly string[] =
    appMode === 'add' ? (CLIENT_NAMES as readonly string[]) : appTarget?.allotedApps || [];

  const keyExtractor = useCallback(
    (row: Row, index: number) => `row-${index}-${String(row._id || '')}`,
    [],
  );

  const renderItem = useCallback(
    ({ item: row, index }: ListRenderItemInfo<Row>) => (
      <CoinPermissionCard
        row={row}
        index={index}
        page={page}
        pageSize={pageSize}
        canShowMobile={canShowMobile}
        onPress={() => setSheetRow(row)}
      />
    ),
    [page, pageSize, canShowMobile],
  );

  if (!canView) {
    return (
      <View style={[styles.screen, styles.content]}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backLink}>‹ Back to Roles</Text>
        </TouchableOpacity>
        <Text style={styles.mutedText}>You do not have permission to view this page.</Text>
      </View>
    );
  }

  const listHeader = (
    <>
      <TouchableOpacity onPress={onBack}>
        <Text style={styles.backLink}>‹ Back to Roles</Text>
      </TouchableOpacity>
      <Text style={styles.title}>Coin Permission</Text>

      <View style={styles.searchRow}>
        <TextInput
          style={[styles.input, styles.searchInput]}
          value={searchName}
          onChangeText={setSearchName}
          placeholder="Search name"
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          onSubmitEditing={search}
        />
        <TextInput
          style={[styles.input, styles.searchInput]}
          value={searchMob}
          onChangeText={setSearchMob}
          placeholder="Search mob"
          placeholderTextColor={colors.muted}
          keyboardType="phone-pad"
          returnKeyType="search"
          onSubmitEditing={search}
        />
        <TouchableOpacity style={styles.searchBtn} onPress={search}>
          <Text style={styles.searchBtnText}>Search</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.chipsRowWrap}>
        <Text style={styles.chipsLabel}>Per page:</Text>
        {PAGE_SIZE_OPTIONS.map((n) => (
          <TouchableOpacity
            key={n}
            style={[styles.chip, pageSize === n && styles.chipActive]}
            onPress={() => {
              if (pageSize !== n) {
                setPageSize(n);
                setPage(1);
              }
            }}
          >
            <Text style={[styles.chipText, pageSize === n && styles.chipTextActive]}>{n}</Text>
          </TouchableOpacity>
        ))}
      </View>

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
        data={rows}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        listHeader={listHeader}
        listFooter={listFooter}
        loading={loading}
        emptyMessage="No sub-admins found"
        refreshing={loading}
        onRefresh={() => void load()}
      />

      <RowDetailSheet
        visible={!!sheetRow}
        title={display(sheetRow?.name)}
        fields={sheetFields}
        actions={sheetActions}
        onClose={() => setSheetRow(null)}
      />

      {/* Edit Coin Limit */}
      <Modal visible={coinOpen} transparent animationType="slide" onRequestClose={closeCoinModal}>
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <TouchableWithoutFeedback onPress={closeCoinModal}>
            <View style={styles.backdropTouch} />
          </TouchableWithoutFeedback>
          <View style={styles.formSheet}>
            <Text style={styles.formTitle}>Edit Coin Limit</Text>
            <TextInput
              style={styles.input}
              value={coinValue}
              onChangeText={setCoinValue}
              placeholder="Please enter coin"
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
            />
            <View style={styles.formActions}>
              <TouchableOpacity
                style={[styles.formBtn, styles.formBtnGhost]}
                onPress={closeCoinModal}
                disabled={busy}
              >
                <Text style={styles.formBtnGhostText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.formBtn, styles.formBtnPrimary, busy && styles.btnDisabled]}
                onPress={() => void submitCoin()}
                disabled={busy}
              >
                <Text style={styles.formBtnPrimaryText}>{busy ? 'Saving…' : 'Submit'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Block / Un Block remark */}
      <Modal visible={blockOpen} transparent animationType="slide" onRequestClose={closeBlockModal}>
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <TouchableWithoutFeedback onPress={closeBlockModal}>
            <View style={styles.backdropTouch} />
          </TouchableWithoutFeedback>
          <View style={styles.formSheet}>
            <Text style={styles.formTitle}>
              {blockTarget?.block === true ? 'Un Block' : 'Block'} {display(blockTarget?.name)}
            </Text>
            <Text style={styles.mutedText}>OTP sent — verify then enter remark.</Text>
            <TextInput
              style={styles.input}
              value={blockOtp}
              onChangeText={(t) => setBlockOtp(t.replace(/\D/g, '').slice(0, 8))}
              placeholder="OTP"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              maxLength={8}
            />
            <TextInput
              style={styles.input}
              value={blockRemark}
              onChangeText={setBlockRemark}
              placeholder="Please enter remark"
              placeholderTextColor={colors.muted}
            />
            <View style={styles.formActions}>
              <TouchableOpacity
                style={[styles.formBtn, styles.formBtnGhost]}
                onPress={closeBlockModal}
                disabled={busy}
              >
                <Text style={styles.formBtnGhostText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.formBtn, styles.formBtnPrimary, busy && styles.btnDisabled]}
                onPress={() => void submitBlock()}
                disabled={busy}
              >
                <Text style={styles.formBtnPrimaryText}>
                  {busy
                    ? 'Saving…'
                    : blockTarget?.block === true
                      ? 'Verify & Unblock'
                      : 'Verify & Block'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Add / Remove App */}
      <Modal visible={appOpen} transparent animationType="slide" onRequestClose={closeAppModal}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback onPress={closeAppModal}>
            <View style={styles.backdropTouch} />
          </TouchableWithoutFeedback>
          <View style={styles.formSheet}>
            <Text style={styles.formTitle}>
              {appMode === 'add' ? 'Select an App' : 'Remove an App'}
            </Text>
            {appOptions.length === 0 ? (
              <Text style={styles.mutedText}>No apps assigned to this user.</Text>
            ) : (
              <View style={styles.appGrid}>
                {appOptions.map((appName) => {
                  const assigned = (appTarget?.allotedApps || []).includes(appName);
                  const disabled = appMode === 'add' && assigned;
                  const selected = appSelected === appName;
                  return (
                    <TouchableOpacity
                      key={appName}
                      style={[
                        styles.chip,
                        selected && styles.chipActive,
                        disabled && styles.chipDisabled,
                      ]}
                      disabled={disabled}
                      onPress={() => setAppSelected(appName)}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                        {appName}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
            <View style={styles.formActions}>
              <TouchableOpacity
                style={[styles.formBtn, styles.formBtnGhost]}
                onPress={closeAppModal}
                disabled={busy}
              >
                <Text style={styles.formBtnGhostText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.formBtn,
                  appMode === 'add' ? styles.formBtnPrimary : styles.formBtnDanger,
                  (!appSelected || busy) && styles.btnDisabled,
                ]}
                disabled={!appSelected || busy}
                onPress={() => void submitApp()}
              >
                <Text style={styles.formBtnPrimaryText}>
                  {busy ? 'Saving…' : appMode === 'add' ? 'Submit' : 'Remove'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

type CoinPermissionCardProps = {
  row: Row;
  index: number;
  page: number;
  pageSize: number;
  canShowMobile: boolean;
  onPress: () => void;
};

const CoinPermissionCard = memo(function CoinPermissionCard({
  row,
  index,
  page,
  pageSize,
  canShowMobile,
  onPress,
}: CoinPermissionCardProps) {
  const blocked = Boolean(row.block);
  const statusColor = blocked ? '#dc2626' : '#16a34a';
  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.75} onPress={onPress}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardIndex}>#{(page - 1) * pageSize + index + 1}</Text>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {display(row.name)}
        </Text>
        <Text
          style={[styles.statusPill, { color: statusColor, backgroundColor: `${statusColor}22` }]}
          numberOfLines={1}
        >
          {blocked ? 'Blocked' : 'Active'}
        </Text>
      </View>
      <View style={styles.cardRow}>
        <Text style={styles.cardLabel}>Mobile</Text>
        <Text style={styles.cardValue} numberOfLines={1}>
          {maskMobile(row.mobile, canShowMobile)}
        </Text>
      </View>
      <View style={styles.cardSplitRow}>
        <Text style={styles.cardSplitLeft} numberOfLines={1}>
          Coins: {display(row.coinLimit)}
        </Text>
        <Text style={styles.cardSplitRight} numberOfLines={1}>
          Role: {row.showCoins === true ? 'Added' : '—'}
        </Text>
      </View>
      <View style={styles.cardRow}>
        <Text style={styles.cardLabel}>Permission</Text>
        <Text style={styles.cardValue} numberOfLines={1}>
          {row.showRemoveCoin === true ? 'Yes' : 'No'}
        </Text>
      </View>
      {row.allotedApps && row.allotedApps.length > 0 ? (
        <Text style={styles.cardApps} numberOfLines={2}>
          Apps: {row.allotedApps.join(', ')}
        </Text>
      ) : null}
      <Text style={styles.cardHint}>Tap card for details & actions</Text>
    </TouchableOpacity>
  );
});

