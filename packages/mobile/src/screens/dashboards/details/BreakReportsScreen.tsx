/**
 * Break History / Summary — mobile port of admin BreakReportsPage.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  OFFICE_LOCATIONS,
  buildBreakDashboardScope,
  displayBreak,
  formatBreakDuration,
  formatBreakWhen,
  isBreakRowInDashboardScope,
} from '@astro/shared';
import { secureApi } from '../../../api/client';
import {
  getSessionUser,
  hasPermission,
  isCallerRole,
  isFullAccessNavRole,
} from '../../../auth/permissions';
import { PlaceholderScreen } from '../../PlaceholderScreen';
import { colors, radius, spacing } from '../../../theme';
import { todayIST } from '../../../utils/dates';
import { DetailFilterBar } from './DetailFilterBar';
import { fetchBreakHistory, fetchBreakSummary } from './callerDashboard/breakApi';
import { CALLER_ROLE_IDS } from '@astro/shared';

type Tab = 'history' | 'summary';

export function BreakReportsScreen() {
  const navigation = useNavigation<{
    navigate: (name: string, params?: object) => void;
    goBack?: () => void;
  }>();
  const routeParams = (useRoute().params ?? {}) as Record<string, unknown>;
  const insets = useSafeAreaInsets();

  const admin = useMemo(() => getSessionUser(), []);
  const roleId = String(admin?.Role_ID || '');
  const isCaller = CALLER_ROLE_IDS.has(roleId) || isCallerRole(admin);
  const canAccess =
    !isCaller &&
    (hasPermission('show_gtel_dashboard', admin) || isFullAccessNavRole(admin));

  const initialTab: Tab = routeParams.tab === 'summary' ? 'summary' : 'history';
  const [tab, setTab] = useState<Tab>(initialTab);
  const [startDate, setStartDate] = useState(
    typeof routeParams.from === 'string' && routeParams.from ? routeParams.from : todayIST(),
  );
  const [endDate, setEndDate] = useState(
    typeof routeParams.to === 'string' && routeParams.to ? routeParams.to : todayIST(),
  );
  const [empCode, setEmpCode] = useState(
    typeof routeParams.empCode === 'string' ? routeParams.empCode : '',
  );
  const [location, setLocation] = useState('');
  const [pageNo, setPageNo] = useState(1);
  const itemPerPage = 20;
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [filtersExpanded, setFiltersExpanded] = useState(true);

  const loginEmpCode = String(admin?.empCode || '').trim();
  const loginUserId = String(admin?._id || '').trim();
  const loginNames = useMemo(
    () =>
      [admin?.name, admin?.realName, admin?.chatName]
        .map((n) => String(n || '').trim())
        .filter(Boolean),
    [admin],
  );

  useEffect(() => {
    if (isCaller) navigation.navigate('/gtel-calls');
  }, [isCaller, navigation]);

  const loadList = useCallback(async () => {
    if (!canAccess) return;
    setLoading(true);
    try {
      const API_PAGE_SIZE = 500;
      const baseQuery = {
        empCode: empCode.trim(),
        officeLocation: location.trim(),
        startDate,
        endDate,
        pageNo: 1,
        itemPerPage: API_PAGE_SIZE,
      };
      const fetchPage = (page: number) =>
        tab === 'history'
          ? fetchBreakHistory({ ...baseQuery, pageNo: page })
          : fetchBreakSummary({ ...baseQuery, pageNo: page });

      const [byRoleRes, first] = await Promise.all([
        secureApi<{ byRole?: unknown }>('caller.subadminsByRole', { filter: {} }),
        fetchPage(1),
      ]);

      const scope = buildBreakDashboardScope({
        byRole: byRoleRes.ok ? (byRoleRes.data as { byRole?: unknown })?.byRole : [],
        empCodeFilter: empCode.trim(),
        roleId,
        userId: loginUserId,
        loginEmpCode,
        loginNames,
        userRoles: admin?.roles,
      });

      let fullList = [...first.items];
      const apiTotal = Number(first.total) || fullList.length;
      const apiPages = Math.max(
        1,
        Number(first.totalPages) || Math.ceil(apiTotal / API_PAGE_SIZE) || 1,
      );
      if (apiPages > 1 && fullList.length < apiTotal) {
        const rest = await Promise.all(
          Array.from({ length: apiPages - 1 }, (_, i) => fetchPage(i + 2)),
        );
        rest.forEach((pageResult) => {
          fullList = fullList.concat(pageResult.items);
        });
      }

      const scoped = fullList.filter((row) => isBreakRowInDashboardScope(row, scope));
      const totalCount = scoped.length;
      const pages = Math.max(1, Math.ceil(totalCount / itemPerPage) || 1);
      const safePage = Math.min(Math.max(1, pageNo), pages);
      const start = (safePage - 1) * itemPerPage;
      setRows(scoped.slice(start, start + itemPerPage));
      setTotal(totalCount);
      setTotalPages(pages);
      if (safePage !== pageNo) setPageNo(safePage);
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message || '')
          : '';
      Alert.alert(message || 'Break report load fail');
      setRows([]);
      setTotal(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [
    canAccess,
    tab,
    empCode,
    location,
    startDate,
    endDate,
    pageNo,
    roleId,
    loginUserId,
    loginEmpCode,
    loginNames,
    admin,
  ]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  if (!canAccess) {
    return <PlaceholderScreen title="You do not have permission to view this page." />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <FlatList
        data={rows}
        keyExtractor={(row, i) => String(row._id || row.breakId || row.empCode || i)}
        contentContainerStyle={{
          padding: spacing(4),
          paddingBottom: Math.max(insets.bottom, spacing(3)) + spacing(8),
        }}
        ListHeaderComponent={
          <View style={{ gap: spacing(2), marginBottom: spacing(2) }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.foreground, fontSize: 20, fontWeight: '800' }}>
                  {tab === 'history' ? 'Break History' : 'Break Summary'}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>
                  Caller break sessions and totals (IST).
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => navigation.navigate('/gtel-caller-dashboard')}
                style={{
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                }}
              >
                <Text style={{ color: colors.foreground, fontWeight: '700', fontSize: 12 }}>
                  Dashboard
                </Text>
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['history', 'summary'] as const).map((key) => (
                <TouchableOpacity
                  key={key}
                  style={{
                    flex: 1,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: tab === key ? colors.primary : colors.border,
                    backgroundColor: tab === key ? colors.primary : colors.surfaceAlt,
                    paddingVertical: 10,
                    alignItems: 'center',
                  }}
                  onPress={() => {
                    setTab(key);
                    setPageNo(1);
                  }}
                >
                  <Text
                    style={{
                      color: tab === key ? colors.primaryForeground : colors.foreground,
                      fontWeight: '800',
                      fontSize: 13,
                    }}
                  >
                    {key === 'history' ? 'History' : 'Summary'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <DetailFilterBar
              collapsible
              filtersExpanded={filtersExpanded}
              onToggleFilters={() => setFiltersExpanded((o) => !o)}
              startDate={startDate}
              endDate={endDate}
              loading={loading}
              onStartDateChange={setStartDate}
              onEndDateChange={setEndDate}
              onApply={() => {
                if (pageNo !== 1) setPageNo(1);
                else void loadList();
              }}
            >
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', marginTop: 8 }}>
                Emp Code
              </Text>
              <TextInput
                value={empCode}
                onChangeText={setEmpCode}
                placeholder="Emp code"
                placeholderTextColor={colors.muted}
                style={{
                  marginTop: 6,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  color: colors.foreground,
                  backgroundColor: colors.surfaceAlt,
                }}
              />
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600', marginTop: 8 }}>
                Office Location
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                <TouchableOpacity
                  onPress={() => setLocation('')}
                  style={{
                    borderWidth: 1,
                    borderColor: !location ? colors.primary : colors.border,
                    backgroundColor: !location ? colors.primary : colors.surfaceAlt,
                    borderRadius: radius.sm,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                  }}
                >
                  <Text
                    style={{
                      color: !location ? colors.primaryForeground : colors.foreground,
                      fontSize: 11,
                      fontWeight: '700',
                    }}
                  >
                    All
                  </Text>
                </TouchableOpacity>
                {OFFICE_LOCATIONS.map((loc) => (
                  <TouchableOpacity
                    key={loc}
                    onPress={() => setLocation(loc)}
                    style={{
                      borderWidth: 1,
                      borderColor: location === loc ? colors.primary : colors.border,
                      backgroundColor: location === loc ? colors.primary : colors.surfaceAlt,
                      borderRadius: radius.sm,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                    }}
                  >
                    <Text
                      style={{
                        color: location === loc ? colors.primaryForeground : colors.foreground,
                        fontSize: 11,
                        fontWeight: '700',
                      }}
                    >
                      {loc}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </DetailFilterBar>

            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {tab === 'history' ? 'Sessions' : 'Callers'}: {total}
              {totalPages > 1 ? ` · Page ${pageNo}/${totalPages}` : ''}
            </Text>
            {loading ? <ActivityIndicator color={colors.primary} /> : null}
          </View>
        }
        renderItem={({ item, index }) => {
          const onBreakNow = Boolean(item.onBreak ?? item.isOnBreak ?? item.inBreak);
          return (
            <View
              style={{
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
                borderRadius: radius.md,
                padding: spacing(3),
                marginBottom: spacing(2),
                gap: 4,
              }}
            >
              <Text style={{ color: colors.foreground, fontWeight: '800' }}>
                #{(pageNo - 1) * itemPerPage + index + 1}{' '}
                {displayBreak(item.name, item.subAdminName, item.realName)}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                Emp {displayBreak(item.empCode, item.emp_code)} ·{' '}
                {displayBreak(item.officeLocation, item.location, item.office)}
              </Text>
              {tab === 'history' ? (
                <>
                  <Text style={{ color: colors.foreground, fontSize: 12 }}>
                    Start{' '}
                    {formatBreakWhen(
                      item.startTime || item.startedAt || item.breakStart || item.startDate,
                    )}
                  </Text>
                  <Text style={{ color: colors.foreground, fontSize: 12 }}>
                    End{' '}
                    {formatBreakWhen(
                      item.endTime || item.endedAt || item.breakEnd || item.endDate,
                    )}
                  </Text>
                  <Text style={{ color: colors.foreground, fontSize: 12 }}>
                    Duration{' '}
                    {formatBreakDuration(
                      item.duration ??
                        item.durationSeconds ??
                        item.totalSeconds ??
                        item.breakDuration,
                    )}
                  </Text>
                </>
              ) : (
                <>
                  <Text style={{ color: colors.foreground, fontSize: 12 }}>
                    Total{' '}
                    {formatBreakDuration(
                      item.totalDurationSeconds ??
                        item.totalBreakTime ??
                        item.totalDuration ??
                        item.totalSeconds ??
                        item.duration,
                    )}
                  </Text>
                  <Text style={{ color: colors.foreground, fontSize: 12 }}>
                    Sessions{' '}
                    {displayBreak(
                      item.breakCount,
                      item.sessionCount,
                      item.count,
                      item.totalBreaks,
                    )}
                  </Text>
                </>
              )}
              <Text
                style={{
                  color: onBreakNow ? '#e65100' : colors.muted,
                  fontWeight: '700',
                  fontSize: 12,
                  marginTop: 2,
                }}
              >
                On Break: {onBreakNow ? 'Yes' : 'No'}
              </Text>
            </View>
          );
        }}
        ListEmptyComponent={
          !loading ? (
            <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 24 }}>
              No break records found.
            </Text>
          ) : null
        }
        ListFooterComponent={
          totalPages > 1 ? (
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'center',
                gap: 12,
                marginTop: 8,
              }}
            >
              <TouchableOpacity
                disabled={pageNo <= 1 || loading}
                onPress={() => setPageNo((p) => Math.max(1, p - 1))}
              >
                <Text style={{ color: colors.primary, fontWeight: '700' }}>Prev</Text>
              </TouchableOpacity>
              <Text style={{ color: colors.foreground }}>
                {pageNo} / {totalPages}
              </Text>
              <TouchableOpacity
                disabled={pageNo >= totalPages || loading}
                onPress={() => setPageNo((p) => Math.min(totalPages, p + 1))}
              >
                <Text style={{ color: colors.primary, fontWeight: '700' }}>Next</Text>
              </TouchableOpacity>
            </View>
          ) : null
        }
      />
    </View>
  );
}
