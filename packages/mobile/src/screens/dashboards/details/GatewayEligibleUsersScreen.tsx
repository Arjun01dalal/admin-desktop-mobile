/**
 * Gateway Eligible Users — mobile port of desktop GatewayEligibleUsersPage.
 * Opened from Users hub button; lists users who can see gateway payments.
 */
import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { INDIA_STATES, pickPageSizes } from '@astro/shared';
import { colors } from '../../../theme';
import { ScreenFlatList } from '../../../dashboards/ui/ScreenFlatList';
import { usePagedSecureQuery } from '../../../hooks/usePagedSecureQuery';
import { hasPermission } from '../../../auth/permissions';
import { formatDisplayDate } from '../../../utils/dates';
import { display, maskMobile } from '../../../utils/display';
import { RowDetailSheet, type SheetField } from './RowDetailSheet';
import {
  buildGatewayEligiblePayload,
  emptyGatewayEligibleFilters,
  formatEligibilityLabel,
  formatInrAmount,
  parseGatewayEligibleResponse,
  type GatewayEligibleFilters,
  type GatewayEligibleUser,
} from '../../../features/users/gatewayEligible';
import { styles } from './GatewayEligibleUsersScreen.styles';

const PAGE_SIZE_OPTIONS = pickPageSizes([10, 20, 50, 100]);
const PLAYED_OPTIONS = ['E', 'C', 'S'] as const;

type SearchField = 'name' | 'mobile' | 'empCode';

const SEARCH_FIELDS: { key: SearchField; label: string }[] = [
  { key: 'name', label: 'Name' },
  { key: 'mobile', label: 'Mobile' },
  { key: 'empCode', label: 'Emp' },
];

function AmountText({ value }: { value: number | null }) {
  const label = formatInrAmount(value);
  if (label === '—' || value == null) {
    return <Text style={styles.cardValue}>—</Text>;
  }
  const tone = value > 0 ? styles.amountPos : value < 0 ? styles.amountNeg : undefined;
  return <Text style={[styles.cardValue, tone]}>{label}</Text>;
}

export function GatewayEligibleUsersScreen() {
  const navigation = useNavigation<{ navigate: (name: string, params?: object) => void }>();
  const canShowMobile = hasPermission('show_mobile');
  const canOpenReport = hasPermission('wallet_history');

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [searchField, setSearchField] = useState<SearchField>('name');
  const [searchText, setSearchText] = useState('');
  const [draft, setDraft] = useState<GatewayEligibleFilters>(emptyGatewayEligibleFilters);
  const [applied, setApplied] = useState<GatewayEligibleFilters>(emptyGatewayEligibleFilters);
  const [sheetRow, setSheetRow] = useState<GatewayEligibleUser | null>(null);

  const buildPayload = useCallback(
    () => buildGatewayEligiblePayload(page, pageSize, applied),
    [page, pageSize, applied],
  );

  const unpack = useCallback(
    (data: unknown) => {
      const parsed = parseGatewayEligibleResponse(data, {
        pageNo: page,
        itemPerPage: pageSize,
      });
      return {
        rows: parsed.items,
        total: parsed.total,
        totalPages: Math.max(1, Math.ceil(parsed.total / pageSize) || 1),
      };
    },
    [page, pageSize],
  );

  const { rows, total, totalPages, loading, error, load } = usePagedSecureQuery<GatewayEligibleUser>({
    action: 'users.gatewayEligible',
    buildPayload,
    unpack,
    autoDeps: [page, pageSize, applied],
    errorMessage: 'Failed to load gateway eligible users',
  });

  useEffect(() => {
    setSheetRow(null);
  }, [rows]);

  const search = useCallback(() => {
    const next: GatewayEligibleFilters = {
      ...draft,
      name: '',
      mobile: '',
      empCode: '',
      [searchField]: searchText.trim(),
    };
    setDraft(next);
    setApplied(next);
    setPage(1);
  }, [draft, searchField, searchText]);

  const clearFilters = useCallback(() => {
    const next = emptyGatewayEligibleFilters();
    setDraft(next);
    setApplied(next);
    setSearchText('');
    setSearchField('name');
    setPage(1);
  }, []);

  const togglePlayed = useCallback((code: string) => {
    const update = (prev: GatewayEligibleFilters) => {
      const current = prev.played || [];
      const played = current.includes(code)
        ? current.filter((item) => item !== code)
        : [...current, code];
      return { ...prev, played };
    };
    setDraft(update);
    setApplied(update);
    setPage(1);
  }, []);

  const setState = useCallback((state: string) => {
    setDraft((prev) => ({ ...prev, state }));
    setApplied((prev) => ({ ...prev, state }));
    setPage(1);
  }, []);

  const setPnlSort = useCallback((order: 'asc' | 'desc') => {
    const next: GatewayEligibleFilters = {
      ...draft,
      sortBy: 'pnl',
      sortOrder: order,
    };
    setDraft(next);
    setApplied(next);
    setPage(1);
  }, [draft]);

  const openReport = useCallback(
    (row: GatewayEligibleUser) => {
      if (!canOpenReport || !row._id || !row.name) return;
      navigation.navigate('/user-report', {
        userId: row._id,
        userName: row.name,
      });
    },
    [canOpenReport, navigation],
  );

  const sheetFields = useMemo<SheetField[]>(() => {
    if (!sheetRow) return [];
    return [
      { label: 'Name', value: display(sheetRow.name) },
      { label: 'Mobile', value: maskMobile(sheetRow.mobile, canShowMobile) },
      { label: 'Emp Code', value: display(sheetRow.empCode) },
      { label: 'State', value: display(sheetRow.state) },
      { label: 'Client', value: display(sheetRow.clientName) },
      { label: 'Created On', value: formatDisplayDate(sheetRow.createdOn) || '—' },
      { label: 'Last Active', value: formatDisplayDate(sheetRow.activeUser) || '—' },
      { label: 'Played', value: sheetRow.played.length ? sheetRow.played.join(', ') : '—' },
      { label: 'Total Deposit', value: formatInrAmount(sheetRow.totalDeposit) },
      { label: 'Total Withdrawal', value: formatInrAmount(sheetRow.totalWithdrawal) },
      { label: 'PnL', value: formatInrAmount(sheetRow.pnl) },
      {
        label: 'Eligibility',
        value: formatEligibilityLabel(sheetRow.eligibilityReason) || '—',
      },
    ];
  }, [sheetRow, canShowMobile]);

  const keyExtractor = useCallback(
    (row: GatewayEligibleUser, index: number) => row._id || `${row.mobile}-${index}`,
    [],
  );

  const renderItem = useCallback(
    ({ item: row, index }: ListRenderItemInfo<GatewayEligibleUser>) => (
      <GatewayEligibleCard
        row={row}
        index={index}
        page={page}
        pageSize={pageSize}
        canShowMobile={canShowMobile}
        canOpenReport={canOpenReport}
        onOpenSheet={() => setSheetRow(row)}
        onOpenReport={() => openReport(row)}
      />
    ),
    [page, pageSize, canShowMobile, canOpenReport, openReport],
  );

  const listHeader = (
    <>
      <View style={styles.headerRow}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title}>Gateway Eligible Users</Text>
          <Text style={styles.sub}>Total: {total.toLocaleString('en-IN')}</Text>
        </View>
      </View>

      <View style={styles.filterWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          <Text style={styles.chipsLabel}>Search by</Text>
          {SEARCH_FIELDS.map((f) => (
            <TouchableOpacity
              key={f.key}
              style={[styles.chip, searchField === f.key && styles.chipActive]}
              onPress={() => setSearchField(f.key)}
            >
              <Text style={[styles.chipText, searchField === f.key && styles.chipTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            value={searchText}
            onChangeText={setSearchText}
            onSubmitEditing={search}
            returnKeyType="search"
            placeholder={`Search ${
              SEARCH_FIELDS.find((f) => f.key === searchField)?.label ?? 'name'
            }…`}
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType={searchField === 'mobile' ? 'phone-pad' : 'default'}
          />
          <TouchableOpacity
            style={[styles.searchBtn, loading && styles.btnDisabled]}
            disabled={loading}
            onPress={search}
          >
            <Text style={styles.searchBtnText}>Search</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.clearBtn} onPress={clearFilters}>
            <Text style={styles.clearBtnText}>Clear</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.chipsLabel}>State</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          <TouchableOpacity
            style={[styles.chip, !draft.state && styles.chipActive]}
            onPress={() => setState('')}
          >
            <Text style={[styles.chipText, !draft.state && styles.chipTextActive]}>All</Text>
          </TouchableOpacity>
          {INDIA_STATES.map((state) => (
            <TouchableOpacity
              key={state}
              style={[styles.chip, draft.state === state && styles.chipActive]}
              onPress={() => setState(state)}
            >
              <Text style={[styles.chipText, draft.state === state && styles.chipTextActive]}>
                {state}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={styles.chipsLabel}>Played</Text>
        <View style={styles.chipsRow}>
          <TouchableOpacity
            style={[styles.chip, !(draft.played || []).length && styles.chipActive]}
            onPress={() => {
              setDraft((prev) => ({ ...prev, played: [] }));
              setApplied((prev) => ({ ...prev, played: [] }));
              setPage(1);
            }}
          >
            <Text
              style={[
                styles.chipText,
                !(draft.played || []).length && styles.chipTextActive,
              ]}
            >
              All
            </Text>
          </TouchableOpacity>
          {PLAYED_OPTIONS.map((opt) => {
            const active = (draft.played || []).includes(opt);
            return (
              <TouchableOpacity
                key={opt}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => togglePlayed(opt)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.sortRow}>
          <Text style={styles.chipsLabel}>PnL sort</Text>
          <TouchableOpacity
            style={[styles.sortBtn, applied.sortBy === 'pnl' && applied.sortOrder === 'asc' && styles.sortBtnActive]}
            onPress={() => setPnlSort('asc')}
          >
            <Text
              style={[
                styles.sortBtnText,
                applied.sortBy === 'pnl' && applied.sortOrder === 'asc' && styles.sortBtnTextActive,
              ]}
            >
              Asc
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.sortBtn,
              applied.sortBy === 'pnl' && applied.sortOrder === 'desc' && styles.sortBtnActive,
            ]}
            onPress={() => setPnlSort('desc')}
          >
            <Text
              style={[
                styles.sortBtnText,
                applied.sortBy === 'pnl' && applied.sortOrder === 'desc' && styles.sortBtnTextActive,
              ]}
            >
              Desc
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.perPageRow}>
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
        emptyMessage="No gateway eligible users found"
        refreshing={loading}
        onRefresh={() => void load()}
      />

      <RowDetailSheet
        visible={sheetRow !== null}
        title={sheetRow ? display(sheetRow.name) : ''}
        fields={sheetFields}
        actions={
          sheetRow && canOpenReport && sheetRow._id && sheetRow.name
            ? [
                {
                  label: 'Open User Report',
                  tone: 'primary' as const,
                  onPress: () => {
                    const row = sheetRow;
                    setSheetRow(null);
                    openReport(row);
                  },
                },
              ]
            : []
        }
        onClose={() => setSheetRow(null)}
      />
    </>
  );
}

type CardProps = {
  row: GatewayEligibleUser;
  index: number;
  page: number;
  pageSize: number;
  canShowMobile: boolean;
  canOpenReport: boolean;
  onOpenSheet: () => void;
  onOpenReport: () => void;
};

const GatewayEligibleCard = memo(function GatewayEligibleCard({
  row,
  index,
  page,
  pageSize,
  canShowMobile,
  canOpenReport,
  onOpenSheet,
  onOpenReport,
}: CardProps) {
  const eligibility = formatEligibilityLabel(row.eligibilityReason);
  return (
    <TouchableOpacity
      style={[styles.card, index === 0 && styles.cardFirst]}
      activeOpacity={0.75}
      onPress={onOpenSheet}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.cardIndex}>#{(page - 1) * pageSize + index + 1}</Text>
        {canOpenReport && row._id && row.name ? (
          <Text
            style={[styles.cardTitle, styles.cardTitleLink]}
            numberOfLines={1}
            onPress={onOpenReport}
          >
            {display(row.name)}
          </Text>
        ) : (
          <Text style={styles.cardTitle} numberOfLines={1}>
            {display(row.name)}
          </Text>
        )}
        {eligibility ? (
          <View style={styles.eligibilityPill}>
            <Text style={styles.eligibilityPillText}>{eligibility}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.cardSplitRow}>
        <Text style={styles.cardSplitLeft} numberOfLines={1}>
          {maskMobile(row.mobile, canShowMobile)}
        </Text>
        <AmountText value={row.pnl} />
      </View>

      <View style={styles.cardRow}>
        <Text style={styles.cardLabel}>State</Text>
        <Text style={styles.cardValue}>{display(row.state)}</Text>
      </View>
      <View style={styles.cardRow}>
        <Text style={styles.cardLabel}>Deposit</Text>
        <AmountText value={row.totalDeposit} />
      </View>
      <View style={styles.cardRow}>
        <Text style={styles.cardLabel}>Withdrawal</Text>
        <AmountText value={row.totalWithdrawal} />
      </View>
      <View style={styles.cardRow}>
        <Text style={styles.cardLabel}>Played</Text>
        <View style={styles.playedRow}>
          {row.played.length ? (
            row.played.map((item) => (
              <View key={item} style={styles.playedPill}>
                <Text style={styles.playedPillText}>{item}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.cardValue}>—</Text>
          )}
        </View>
      </View>
      <Text style={styles.cardHint}>Tap card for full details</Text>
    </TouchableOpacity>
  );
});
