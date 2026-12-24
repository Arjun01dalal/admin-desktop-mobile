/**
 * Web Registered Users — mobile port of desktop WebRegisteredUsersPage.
 * Opened from Dashboard KPI "Total Registered Users Web Today".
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
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  CLIENT_NAMES,
  INDIA_STATES,
  PLAY_IN_CODES,
  WEB_REGISTERED_USERS_DEFAULT_PAGE_SIZE,
  buildWebRegisteredUsersPayload,
  emptyWebRegisteredUsersFilters,
  formatWebRegisteredAmount,
  parseWebRegisteredUsersResponse,
  pickPageSizes,
  type WebRegisteredUser,
  type WebRegisteredUsersFilters,
} from '@astro/shared';
import { colors } from '../../../theme';
import { ScreenFlatList } from '../../../dashboards/ui/ScreenFlatList';
import { usePagedSecureQuery } from '../../../hooks/usePagedSecureQuery';
import { hasPermission } from '../../../auth/permissions';
import { formatDisplayDate, todayIST } from '../../../utils/dates';
import { display, maskMobile } from '../../../utils/display';
import { RowDetailSheet, type SheetField } from './RowDetailSheet';
import { styles } from './WebRegisteredUsersScreen.styles';

const PAGE_SIZE_OPTIONS = pickPageSizes([10, 20, 50, 100]);

type SearchField = 'name' | 'mobile' | 'city';

const SEARCH_FIELDS: { key: SearchField; label: string }[] = [
  { key: 'name', label: 'Name' },
  { key: 'mobile', label: 'Mobile' },
  { key: 'city', label: 'City' },
];

function readRouteDates(params: Record<string, unknown>) {
  return {
    startDate: typeof params.startDate === 'string' && params.startDate ? params.startDate : todayIST(),
    endDate: typeof params.endDate === 'string' && params.endDate ? params.endDate : todayIST(),
  };
}

const WebRegisteredCard = memo(function WebRegisteredCard({
  row,
  index,
  page,
  pageSize,
  canShowMobile,
  canOpenReport,
  onOpenSheet,
  onOpenReport,
}: {
  row: WebRegisteredUser;
  index: number;
  page: number;
  pageSize: number;
  canShowMobile: boolean;
  canOpenReport: boolean;
  onOpenSheet: () => void;
  onOpenReport: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.card, index === 0 && styles.cardFirst]}
      onPress={onOpenSheet}
      activeOpacity={0.85}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.cardIndex}>{(page - 1) * pageSize + index + 1}</Text>
        <Text
          style={[styles.cardTitle, canOpenReport && row._id && row.name && styles.cardTitleLink]}
          numberOfLines={1}
          onPress={canOpenReport ? onOpenReport : undefined}
        >
          {display(row.name)}
        </Text>
        <Text style={styles.cardValue}>{formatWebRegisteredAmount(row.balance)}</Text>
      </View>
      <View style={styles.cardSplitRow}>
        <Text style={styles.cardSplitLeft} numberOfLines={1}>
            {maskMobile(row.mobile, canShowMobile)} · {display(row.clientName)}
        </Text>
      </View>
      <View style={styles.cardSplitRow}>
        <Text style={styles.cardSplitLeft} numberOfLines={1}>
          {display(row.city)} · {display(row.state)}
        </Text>
        <Text style={styles.cardSplitRight}>{formatDisplayDate(row.createdOn) || '—'}</Text>
      </View>
      {row.played ? (
        <View style={styles.playedPill}>
          <Text style={styles.playedPillText}>{row.played}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
});

export function WebRegisteredUsersScreen() {
  const navigation = useNavigation<{ navigate: (name: string, params?: object) => void }>();
  const params = (useRoute().params ?? {}) as Record<string, unknown>;
  const initialDates = useMemo(() => readRouteDates(params), [params]);
  const canShowMobile = hasPermission('show_mobile');
  const canOpenReport = hasPermission('wallet_history');

  const [startDate, setStartDate] = useState(initialDates.startDate);
  const [endDate, setEndDate] = useState(initialDates.endDate);
  const [appliedStart, setAppliedStart] = useState(initialDates.startDate);
  const [appliedEnd, setAppliedEnd] = useState(initialDates.endDate);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(WEB_REGISTERED_USERS_DEFAULT_PAGE_SIZE);
  const [searchField, setSearchField] = useState<SearchField>('name');
  const [searchText, setSearchText] = useState('');
  const [draft, setDraft] = useState<WebRegisteredUsersFilters>(emptyWebRegisteredUsersFilters);
  const [applied, setApplied] = useState<WebRegisteredUsersFilters>(emptyWebRegisteredUsersFilters);
  const [sheetRow, setSheetRow] = useState<WebRegisteredUser | null>(null);

  const buildPayload = useCallback(
    () =>
      buildWebRegisteredUsersPayload({
        startDate: appliedStart,
        endDate: appliedEnd,
        pageNo: page,
        itemsPerPage: pageSize,
        filter: applied,
      }),
    [applied, appliedEnd, appliedStart, page, pageSize],
  );

  const unpack = useCallback(
    (data: unknown) => {
      const parsed = parseWebRegisteredUsersResponse(data, {
        pageNo: page,
        itemsPerPage: pageSize,
      });
      return {
        rows: parsed.items,
        total: parsed.total,
        totalPages: parsed.totalPages,
      };
    },
    [page, pageSize],
  );

  const { rows, total, totalPages, loading, error, load } = usePagedSecureQuery<WebRegisteredUser>({
    action: 'users.webRegisteredUsers',
    buildPayload,
    unpack,
    autoDeps: [page, pageSize, applied, appliedStart, appliedEnd],
    errorMessage: 'Failed to load web registered users',
  });

  useEffect(() => {
    setSheetRow(null);
  }, [rows]);

  const applyDatesAndFilters = useCallback(
    (nextFilter: WebRegisteredUsersFilters) => {
      setDraft(nextFilter);
      setApplied(nextFilter);
      setAppliedStart(startDate || todayIST());
      setAppliedEnd(endDate || todayIST());
      setPage(1);
    },
    [endDate, startDate],
  );

  const search = useCallback(() => {
    applyDatesAndFilters({
      ...draft,
      name: '',
      mobile: '',
      city: '',
      [searchField]: searchText.trim(),
    });
  }, [applyDatesAndFilters, draft, searchField, searchText]);

  const clearFilters = useCallback(() => {
    const next = emptyWebRegisteredUsersFilters();
    setDraft(next);
    setApplied(next);
    setSearchText('');
    setSearchField('name');
    setStartDate(initialDates.startDate);
    setEndDate(initialDates.endDate);
    setAppliedStart(initialDates.startDate);
    setAppliedEnd(initialDates.endDate);
    setPage(1);
  }, [initialDates.endDate, initialDates.startDate]);

  const applySelect = useCallback(
    <K extends keyof WebRegisteredUsersFilters>(key: K, value: WebRegisteredUsersFilters[K]) => {
      const next = { ...draft, [key]: value };
      setDraft(next);
      setApplied(next);
      setPage(1);
    },
    [draft],
  );

  const openReport = useCallback(
    (row: WebRegisteredUser) => {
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
      { label: 'App', value: display(sheetRow.clientName) },
      { label: 'City', value: display(sheetRow.city) },
      { label: 'State', value: display(sheetRow.state) },
      { label: 'Played', value: sheetRow.played || '—' },
      { label: 'Balance', value: formatWebRegisteredAmount(sheetRow.balance) },
      { label: 'Created', value: formatDisplayDate(sheetRow.createdOn) || '—' },
      { label: 'Last Activity', value: formatDisplayDate(sheetRow.activeUser) || '—' },
      { label: 'Blocked', value: sheetRow.blockUser ? 'Yes' : 'No' },
    ];
  }, [sheetRow, canShowMobile]);

  const keyExtractor = useCallback(
    (row: WebRegisteredUser, index: number) => row._id || `${row.mobile}-${index}`,
    [],
  );

  const renderItem = useCallback(
    ({ item: row, index }: ListRenderItemInfo<WebRegisteredUser>) => (
      <WebRegisteredCard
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
          <Text style={styles.title}>Registered Users Web Today</Text>
          <Text style={styles.sub}>Total: {total.toLocaleString('en-IN')}</Text>
        </View>
      </View>

      <View style={styles.filterWrap}>
        <View style={styles.dateRow}>
          <View style={styles.dateField}>
            <Text style={styles.dateLabel}>From</Text>
            <TextInput
              style={styles.dateInput}
              value={startDate}
              onChangeText={setStartDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
            />
          </View>
          <View style={styles.dateField}>
            <Text style={styles.dateLabel}>To</Text>
            <TextInput
              style={styles.dateInput}
              value={endDate}
              onChangeText={setEndDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
            />
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          <Text style={styles.chipsLabel}>Search by</Text>
          {SEARCH_FIELDS.map((field) => (
            <TouchableOpacity
              key={field.key}
              style={[styles.chip, searchField === field.key && styles.chipActive]}
              onPress={() => setSearchField(field.key)}
            >
              <Text style={[styles.chipText, searchField === field.key && styles.chipTextActive]}>
                {field.label}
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
            placeholder={`Search ${SEARCH_FIELDS.find((f) => f.key === searchField)?.label ?? 'name'}…`}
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
            onPress={() => applySelect('state', '')}
          >
            <Text style={[styles.chipText, !draft.state && styles.chipTextActive]}>All</Text>
          </TouchableOpacity>
          {INDIA_STATES.map((state) => (
            <TouchableOpacity
              key={state}
              style={[styles.chip, draft.state === state && styles.chipActive]}
              onPress={() => applySelect('state', state)}
            >
              <Text style={[styles.chipText, draft.state === state && styles.chipTextActive]}>
                {state}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={styles.chipsLabel}>App</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          <TouchableOpacity
            style={[styles.chip, !draft.clientName && styles.chipActive]}
            onPress={() => applySelect('clientName', '')}
          >
            <Text style={[styles.chipText, !draft.clientName && styles.chipTextActive]}>All</Text>
          </TouchableOpacity>
          {CLIENT_NAMES.map((name) => (
            <TouchableOpacity
              key={name}
              style={[styles.chip, draft.clientName === name && styles.chipActive]}
              onPress={() => applySelect('clientName', name)}
            >
              <Text style={[styles.chipText, draft.clientName === name && styles.chipTextActive]}>
                {name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={styles.chipsLabel}>Played</Text>
        <View style={styles.chipsRow}>
          <TouchableOpacity
            style={[styles.chip, !draft.played && styles.chipActive]}
            onPress={() => applySelect('played', '')}
          >
            <Text style={[styles.chipText, !draft.played && styles.chipTextActive]}>All</Text>
          </TouchableOpacity>
          {PLAY_IN_CODES.map((code) => (
            <TouchableOpacity
              key={code}
              style={[styles.chip, draft.played === code && styles.chipActive]}
              onPress={() => applySelect('played', code)}
            >
              <Text style={[styles.chipText, draft.played === code && styles.chipTextActive]}>
                {code}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.chipsLabel}>Blocked</Text>
        <View style={styles.chipsRow}>
          <TouchableOpacity
            style={[styles.chip, !draft.blockUser && styles.chipActive]}
            onPress={() => applySelect('blockUser', false)}
          >
            <Text style={[styles.chipText, !draft.blockUser && styles.chipTextActive]}>No</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chip, draft.blockUser && styles.chipActive]}
            onPress={() => applySelect('blockUser', true)}
          >
            <Text style={[styles.chipText, draft.blockUser && styles.chipTextActive]}>Yes</Text>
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
        emptyMessage="No web registered users found"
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
