/**
 * Deposit → Read Notifications — mobile port of admin AppNotifications.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import {
  APP_NOTIF_ITEMS_PER_PAGE,
  APP_NOTIF_PAGE_SIZES,
  APP_NOTIF_SOURCE_FILTER_OPTIONS,
  buildGatewayBreakdownRows,
  parseAppNotificationsResponse,
  parseDistinctMidOptions,
  uniqSorted,
  withSelectedOption,
  type AppNotificationItem,
  type GatewayWiseRow,
} from '@astro/shared';
import { secureApi } from '../../../api/client';
import { Permissions, hasPermission } from '../../../auth/permissions';
import { PlaceholderScreen } from '../../PlaceholderScreen';
import { colors, spacing } from '../../../theme';
import { todayIST } from '../../../utils/dates';
import { DetailFilterBar } from './DetailFilterBar';
import { DropdownField } from './appNotifications/DropdownField';
import {
  FilterPickerModal,
  type FilterPickerKind,
} from './appNotifications/FilterPickerModal';
import { GatewayBreakdown } from './appNotifications/GatewayBreakdown';
import { NotificationCard } from './appNotifications/NotificationCard';
import { styles } from './appNotifications/styles';

export function AppNotificationsScreen() {
  const navigation = useNavigation<{ goBack: () => void }>();
  const routeParams = (useRoute().params ?? {}) as Record<string, unknown>;
  const insets = useSafeAreaInsets();
  const canAccess = hasPermission(Permissions.show_payment_notification_list);
  const fetchGenRef = useRef(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<AppNotificationItem[]>([]);
  const [pageNo, setPageNo] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(APP_NOTIF_ITEMS_PER_PAGE);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [gatewayWise, setGatewayWise] = useState<GatewayWiseRow[]>([]);
  const [fromDate, setFromDate] = useState(
    typeof routeParams.startDate === 'string' && routeParams.startDate
      ? routeParams.startDate
      : todayIST(),
  );
  const [toDate, setToDate] = useState(
    typeof routeParams.endDate === 'string' && routeParams.endDate
      ? routeParams.endDate
      : todayIST(),
  );
  const [source, setSource] = useState('');
  const [gatewayName, setGatewayName] = useState('');
  const [mid, setMid] = useState('');
  const [midOptions, setMidOptions] = useState<string[]>([]);
  const [gatewayOptions, setGatewayOptions] = useState<string[]>([]);
  const [filtersExpanded, setFiltersExpanded] = useState(true);
  const [picker, setPicker] = useState<FilterPickerKind | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');

  const fetchDistinctMids = useCallback(async () => {
    const res = await secureApi('depositProviders.distinctMids', {});
    if (!res.ok) {
      setMidOptions([]);
      return;
    }
    setMidOptions(parseDistinctMidOptions(res.data));
  }, []);

  const fetchNotifications = useCallback(
    async (
      page: number,
      overrides?: Partial<{ source: string; gatewayName: string; mid: string }>,
    ) => {
      const nextSource = overrides?.source ?? source;
      const nextGateway = overrides?.gatewayName ?? gatewayName;
      const nextMid = overrides?.mid ?? mid;
      const gen = ++fetchGenRef.current;
      setLoading(true);
      setError(null);
      try {
        const filter: Record<string, string> = {};
        if (nextSource.trim()) filter.source = nextSource.trim();
        if (nextGateway.trim()) filter.gatewayName = nextGateway.trim();
        if (nextMid.trim()) filter.mid = nextMid.trim();

        const res = await secureApi('deposits.appNotifications', {
          pageNo: page,
          itemsPerPage,
          startDate: fromDate,
          endDate: toDate,
          filter,
        });
        if (gen !== fetchGenRef.current) return;
        if (!res.ok) {
          setItems([]);
          setGatewayWise([]);
          setTotal(0);
          setTotalPages(1);
          setError(res.message || 'Failed to load notifications');
          return;
        }
        const parsed = parseAppNotificationsResponse(res.data);
        setItems(parsed.items);
        setGatewayWise(parsed.gatewayWise);
        setGatewayOptions((prev) =>
          uniqSorted([
            ...prev,
            ...parsed.gatewayWise.map((row) => String(row?.gatewayName ?? '').trim()),
          ]),
        );
        setTotal(parsed.total);
        setTotalPages(parsed.totalPages);
        setPageNo(page);
      } finally {
        if (gen === fetchGenRef.current) setLoading(false);
      }
    },
    [fromDate, toDate, source, gatewayName, mid, itemsPerPage],
  );

  useEffect(() => {
    void fetchDistinctMids();
    void fetchNotifications(1);
    return () => {
      fetchGenRef.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const gatewayBreakdownRows = useMemo(
    () => buildGatewayBreakdownRows(gatewayWise),
    [gatewayWise],
  );
  const sourceOptions = useMemo(
    () => withSelectedOption([...APP_NOTIF_SOURCE_FILTER_OPTIONS], source),
    [source],
  );
  const gatewaySelectOptions = useMemo(
    () => withSelectedOption(gatewayOptions, gatewayName),
    [gatewayOptions, gatewayName],
  );
  const midSelectOptions = useMemo(
    () => withSelectedOption(midOptions, mid),
    [midOptions, mid],
  );

  const pickerOptions = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    const raw =
      picker === 'source'
        ? sourceOptions
        : picker === 'gateway'
          ? gatewaySelectOptions
          : picker === 'mid'
            ? midSelectOptions
            : [];
    if (!q) return raw;
    return raw.filter((opt) => opt.toLowerCase().includes(q));
  }, [picker, pickerQuery, sourceOptions, gatewaySelectOptions, midSelectOptions]);

  const pickerTitle =
    picker === 'source' ? 'Source' : picker === 'gateway' ? 'Gateway' : picker === 'mid' ? 'MID' : '';
  const pickerValue =
    picker === 'source' ? source : picker === 'gateway' ? gatewayName : picker === 'mid' ? mid : '';

  const closePicker = useCallback(() => {
    setPicker(null);
    setPickerQuery('');
  }, []);

  const selectPickerValue = useCallback(
    (value: string) => {
      if (picker === 'source') setSource(value);
      if (picker === 'gateway') setGatewayName(value);
      if (picker === 'mid') setMid(value);
      closePicker();
    },
    [picker, closePicker],
  );

  const openPicker = useCallback((kind: FilterPickerKind) => {
    setPickerQuery('');
    setPicker(kind);
  }, []);

  const renderItem = useCallback(
    ({ item, index }: { item: AppNotificationItem; index: number }) => (
      <NotificationCard
        item={item}
        index={index}
        pageNo={pageNo}
        itemsPerPage={itemsPerPage}
      />
    ),
    [pageNo, itemsPerPage],
  );

  if (!canAccess) {
    return <PlaceholderScreen title="You do not have permission to view this page." />;
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={items}
        keyExtractor={(item, i) => String(item._id || `${item.date}-${item.time}-${i}`)}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom, spacing(3)) + spacing(8) },
        ]}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <View style={styles.titleBlock}>
                <Text style={styles.title}>Read Notifications</Text>
                <Text style={styles.subtitle}>
                  Total: {total} · Page {pageNo}/{totalPages}
                </Text>
              </View>
              <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                <Text style={styles.backBtnText}>Deposit</Text>
              </TouchableOpacity>
            </View>

            <DetailFilterBar
              collapsible
              filtersExpanded={filtersExpanded}
              onToggleFilters={() => setFiltersExpanded((o) => !o)}
              startDate={fromDate}
              endDate={toDate}
              loading={loading}
              onStartDateChange={setFromDate}
              onEndDateChange={setToDate}
              onApply={() => void fetchNotifications(1)}
              pageSize={itemsPerPage}
              onPageSizeChange={(n) => {
                setItemsPerPage(n);
                setPageNo(1);
              }}
              pageSizeOptions={[...APP_NOTIF_PAGE_SIZES]}
            >
              <DropdownField
                label="Source"
                value={source}
                placeholder="All Sources"
                onPress={() => openPicker('source')}
              />
              <DropdownField
                label="Gateway"
                value={gatewayName}
                placeholder="All Gateways"
                onPress={() => openPicker('gateway')}
              />
              <DropdownField
                label="MID"
                value={mid}
                placeholder="All MIDs"
                onPress={() => openPicker('mid')}
              />
            </DetailFilterBar>

            <GatewayBreakdown
              rows={gatewayBreakdownRows}
              gatewayName={gatewayName}
              mid={mid}
              onSelectGateway={(next) => {
                setGatewayName(next);
                setMid('');
                void fetchNotifications(1, { gatewayName: next, mid: '' });
              }}
              onSelectMid={(nextGateway, nextMid) => {
                setGatewayName(nextGateway);
                setMid(nextMid);
                void fetchNotifications(1, { gatewayName: nextGateway, mid: nextMid });
              }}
              onClearFilters={() => {
                setGatewayName('');
                setMid('');
                void fetchNotifications(1, { gatewayName: '', mid: '' });
              }}
            />

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            {loading ? <ActivityIndicator color={colors.primary} /> : null}
          </View>
        }
        renderItem={renderItem}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <MaterialIcons name="notifications-none" size={36} color={colors.muted} />
              <Text style={styles.emptyText}>No notifications found</Text>
            </View>
          ) : null
        }
        ListFooterComponent={
          totalPages > 1 ? (
            <View style={styles.pager}>
              <TouchableOpacity
                disabled={pageNo <= 1 || loading}
                onPress={() => void fetchNotifications(pageNo - 1)}
              >
                <Text style={styles.pagerLink}>Prev</Text>
              </TouchableOpacity>
              <Text style={styles.pagerText}>
                {pageNo} / {totalPages}
              </Text>
              <TouchableOpacity
                disabled={pageNo >= totalPages || loading}
                onPress={() => void fetchNotifications(pageNo + 1)}
              >
                <Text style={styles.pagerLink}>Next</Text>
              </TouchableOpacity>
            </View>
          ) : null
        }
      />

      <FilterPickerModal
        kind={picker}
        title={pickerTitle}
        value={pickerValue}
        options={pickerOptions}
        query={pickerQuery}
        bottomInset={insets.bottom}
        onQueryChange={setPickerQuery}
        onSelect={selectPickerValue}
        onClose={closePicker}
      />
    </View>
  );
}
