/**
 * Deposit ↔ Withdrawal linked records (mobile).
 * admin-panel-domains DepositWithdrawalLinks parity.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  DEPOSIT_LINK_STATUS_OPTIONS,
  DEPOSIT_WITHDRAWAL_LINK_PAGE_SIZES,
  EMPTY_DEPOSIT_WITHDRAWAL_LINK_FILTERS,
  WITHDRAWAL_LINK_STATUS_OPTIONS,
  buildDepositWithdrawalLinksBody,
  depositWithdrawalLinkStatusTone,
  formatDepositWithdrawalLinkAmount,
  normalizeDepositWithdrawalLinksPayload,
  type DepositWithdrawalLinkFilters,
  type DepositWithdrawalLinkRow,
} from '@astro/shared';
import { secureApi } from '../../../api/client';
import { hasPermission } from '../../../auth/permissions';
import { colors } from '../../../theme';
import { formatDisplayDate, formatDisplayTime } from '../../../utils/dates';
import { maskMobile } from '../../../utils/display';
import { styles } from './DepositWithdrawalLinksScreen.styles';

function formatCreated(value: unknown): string {
  if (!value) return '—';
  const d = formatDisplayDate(value);
  const t = formatDisplayTime(value);
  return [d, t].filter(Boolean).join(' ') || '—';
}

function statusToneStyle(status: unknown) {
  const tone = depositWithdrawalLinkStatusTone(status);
  if (tone === 'ok') return styles.pillOk;
  if (tone === 'bad') return styles.pillBad;
  if (tone === 'warn') return styles.pillWarn;
  return styles.pillNeutral;
}

export function DepositWithdrawalLinksScreen() {
  const canShowMobile = hasPermission('show_mobile');
  const [draft, setDraft] = useState<DepositWithdrawalLinkFilters>(
    EMPTY_DEPOSIT_WITHDRAWAL_LINK_FILTERS,
  );
  const [applied, setApplied] = useState<DepositWithdrawalLinkFilters>(
    EMPTY_DEPOSIT_WITHDRAWAL_LINK_FILTERS,
  );
  const [pageNo, setPageNo] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [rows, setRows] = useState<DepositWithdrawalLinkRow[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await secureApi(
        'deposits.depositWithdrawalLinks',
        buildDepositWithdrawalLinksBody({ pageNo, itemsPerPage, filters: applied }),
      );
      if (!res.ok) {
        setRows([]);
        setTotalPages(1);
        setTotalCount(0);
        setError(res.message || 'Failed to load deposit-withdrawal links');
        return;
      }
      const normalized = normalizeDepositWithdrawalLinksPayload(res.data);
      setRows(normalized.rows);
      setTotalPages(normalized.totalPages);
      setTotalCount(normalized.totalCount);
    } finally {
      setLoading(false);
    }
  }, [applied, pageNo, itemsPerPage]);

  useEffect(() => {
    void load();
  }, [load]);

  const applySearch = () => {
    setPageNo(1);
    setApplied({
      depositOrderId: draft.depositOrderId.trim(),
      withdrawalTransactionId: draft.withdrawalTransactionId.trim(),
      depositDpId: draft.depositDpId.trim(),
      withdrawalDpId: draft.withdrawalDpId.trim(),
      depositStatus: draft.depositStatus.trim(),
      withdrawalStatus: draft.withdrawalStatus.trim(),
    });
    setFiltersOpen(false);
  };

  const clearFilters = () => {
    setDraft(EMPTY_DEPOSIT_WITHDRAWAL_LINK_FILTERS);
    setApplied(EMPTY_DEPOSIT_WITHDRAWAL_LINK_FILTERS);
    setPageNo(1);
  };

  const cyclePageSize = () => {
    const idx = DEPOSIT_WITHDRAWAL_LINK_PAGE_SIZES.indexOf(itemsPerPage as 20 | 50 | 100);
    const next =
      DEPOSIT_WITHDRAWAL_LINK_PAGE_SIZES[
        (idx + 1) % DEPOSIT_WITHDRAWAL_LINK_PAGE_SIZES.length
      ] || 20;
    setItemsPerPage(next);
    setPageNo(1);
  };

  const cycleStatus = (
    key: 'depositStatus' | 'withdrawalStatus',
    options: readonly string[],
  ) => {
    setDraft((prev) => {
      const current = prev[key];
      const i = options.indexOf(current);
      const next = options[(i + 1) % options.length] || '';
      return { ...prev, [key]: next };
    });
  };

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<DepositWithdrawalLinkRow>) => (
      <View style={styles.card}>
        <Text style={styles.cardIndex}>#{(pageNo - 1) * itemsPerPage + index + 1}</Text>
        <View style={styles.block}>
          <Text style={styles.blockLabel}>Deposit</Text>
          <Text style={styles.line} numberOfLines={1}>
            Order · {item.depositOrderId || '—'}
          </Text>
          <Text style={styles.line} numberOfLines={1}>
            {item.depositName} · DP {item.depositDpId || '—'}
          </Text>
          <Text style={styles.line}>
            Mobile · {maskMobile(item.depositMobile, canShowMobile)}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.amount}>
              ₹{formatDepositWithdrawalLinkAmount(item.depositAmount)}
            </Text>
            <View style={[styles.pill, statusToneStyle(item.depositStatus)]}>
              <Text style={styles.pillText}>{item.depositStatus}</Text>
            </View>
          </View>
          <Text style={styles.muted}>{formatCreated(item.depositCreatedOn)}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.block}>
          <Text style={styles.blockLabel}>Withdrawal</Text>
          <Text style={styles.line} numberOfLines={1}>
            Txn · {item.withdrawalTxnId || '—'}
          </Text>
          <Text style={styles.line} numberOfLines={1}>
            {item.withdrawalName} · DP {item.withdrawalDpId || '—'}
          </Text>
          <Text style={styles.line}>
            Mobile · {maskMobile(item.withdrawalMobile, canShowMobile)}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.amount}>
              ₹{formatDepositWithdrawalLinkAmount(item.withdrawalAmount)}
            </Text>
            <Text style={styles.muted}>
              Comm ₹{formatDepositWithdrawalLinkAmount(item.commissionAmount)}
            </Text>
            <View style={[styles.pill, statusToneStyle(item.withdrawalStatus)]}>
              <Text style={styles.pillText}>{item.withdrawalStatus}</Text>
            </View>
          </View>
          <Text style={styles.muted}>{formatCreated(item.withdrawalCreatedOn)}</Text>
        </View>
      </View>
    ),
    [canShowMobile, itemsPerPage, pageNo],
  );

  const listHeader = useMemo(
    () => (
      <>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Linked Records</Text>
            <Text style={styles.sub}>
              Total {totalCount.toLocaleString('en-IN')} · Page {pageNo}/{totalPages}
            </Text>
          </View>
          <TouchableOpacity style={styles.filterBtn} onPress={() => setFiltersOpen((v) => !v)}>
            <MaterialIcons
              name={filtersOpen ? 'expand-less' : 'tune'}
              size={18}
              color={colors.foreground}
            />
          </TouchableOpacity>
        </View>

        {filtersOpen ? (
          <View style={styles.filters}>
            {(
              [
                ['depositOrderId', 'Deposit Order Id'],
                ['withdrawalTransactionId', 'Withdrawal Txn Id'],
                ['depositDpId', 'Deposit DP Id'],
                ['withdrawalDpId', 'Withdrawal DP Id'],
              ] as const
            ).map(([key, placeholder]) => (
              <TextInput
                key={key}
                style={styles.input}
                value={draft[key]}
                onChangeText={(v) => setDraft((p) => ({ ...p, [key]: v }))}
                placeholder={placeholder}
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
              />
            ))}
            <TouchableOpacity
              style={styles.chipBtn}
              onPress={() => cycleStatus('depositStatus', DEPOSIT_LINK_STATUS_OPTIONS)}
            >
              <Text style={styles.chipBtnText}>
                Deposit status: {draft.depositStatus || 'All'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.chipBtn}
              onPress={() => cycleStatus('withdrawalStatus', WITHDRAWAL_LINK_STATUS_OPTIONS)}
            >
              <Text style={styles.chipBtnText}>
                Withdrawal status: {draft.withdrawalStatus || 'All'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.chipBtn} onPress={cyclePageSize}>
              <Text style={styles.chipBtnText}>Items / page: {itemsPerPage}</Text>
            </TouchableOpacity>
            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.primaryBtn} onPress={applySearch} disabled={loading}>
                <Text style={styles.primaryText}>{loading ? 'Searching…' : 'Search'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.ghostBtn} onPress={clearFilters} disabled={loading}>
                <Text style={styles.ghostText}>Clear</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </>
    ),
    [draft, error, filtersOpen, itemsPerPage, loading, pageNo, totalCount, totalPages],
  );

  return (
    <View style={styles.screen}>
      <FlatList
        data={rows}
        keyExtractor={(item, index) =>
          `${item.depositOrderId}-${item.withdrawalTxnId}-${index}`
        }
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        contentContainerStyle={styles.content}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator style={{ marginTop: 24 }} color={colors.primary} />
          ) : (
            <Text style={styles.empty}>No linked records found</Text>
          )
        }
        ListFooterComponent={
          totalPages > 1 ? (
            <View style={styles.pager}>
              <TouchableOpacity
                style={[styles.pageBtn, pageNo <= 1 && styles.btnDisabled]}
                disabled={pageNo <= 1 || loading}
                onPress={() => setPageNo((p) => Math.max(1, p - 1))}
              >
                <Text style={styles.pageBtnText}>Prev</Text>
              </TouchableOpacity>
              <Text style={styles.pageLabel}>
                {pageNo} / {totalPages}
              </Text>
              <TouchableOpacity
                style={[styles.pageBtn, pageNo >= totalPages && styles.btnDisabled]}
                disabled={pageNo >= totalPages || loading}
                onPress={() => setPageNo((p) => Math.min(totalPages, p + 1))}
              >
                <Text style={styles.pageBtnText}>Next</Text>
              </TouchableOpacity>
            </View>
          ) : null
        }
      />
    </View>
  );
}
