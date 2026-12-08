/**
 * Shatabhisha / Satta Matka platform detail — Laxmi `/nandi-platform`.
 * Opened from ops dashboard Satta Matka card.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  NANDI_MARKET_TABS,
  buildNandiDetailCards,
  buildNandiSessionMetrics,
  extractNandiPlayersList,
  formatNandiDetailValue,
  isRealNandiBazarId,
  mapNandiPlayerRow,
  nandiMetricTone,
  normalizeNandiBazarCards,
  normalizeNandiSessionLabel,
  unwrapNandiPayload,
  type NandiBazarCard,
  type NandiMarketKey,
  type NandiSessionRow,
} from '@astro/shared';
import { secureApi } from '../../../api/client';
import { hasPermission } from '../../../auth/permissions';
import { toDisplayText } from '../../../dashboards/jyotish/jyotishMapping';
import { colors, spacing } from '../../../theme';
import { todayIST } from '../../../utils/dates';
import { maskMobile } from '../../../utils/display';
import { DetailFilterBar, PAGE_SIZE_OPTIONS } from './DetailFilterBar';
import { RowDetailSheet, type SheetField } from './RowDetailSheet';
import { styles } from './NandiPlatformScreen.styles';

function toneColor(tone?: string): string {
  if (tone === 'neg') return colors.destructive;
  if (tone === 'pos') return colors.success;
  return colors.foreground;
}

export function NandiPlatformScreen() {
  const navigation = useNavigation<any>();
  const params = (useRoute().params ?? {}) as Record<string, unknown>;
  const initialStart = typeof params.startDate === 'string' ? params.startDate : todayIST();
  const initialEnd = typeof params.endDate === 'string' ? params.endDate : todayIST();
  const canShowMobile = hasPermission('show_mobile');

  const [draftStart, setDraftStart] = useState(initialStart);
  const [draftEnd, setDraftEnd] = useState(initialEnd);
  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [market, setMarket] = useState<NandiMarketKey>('regular');

  const [detailsLoading, setDetailsLoading] = useState(false);
  const [marketLoading, setMarketLoading] = useState(false);
  const [playersLoading, setPlayersLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [detailCards, setDetailCards] = useState(() => buildNandiDetailCards(null));
  const [bazars, setBazars] = useState<NandiBazarCard[]>([]);

  const [playersOpen, setPlayersOpen] = useState(false);
  const [players, setPlayers] = useState<Record<string, unknown>[]>([]);
  const [playersTotal, setPlayersTotal] = useState(0);
  const [pageNo, setPageNo] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedBazarId, setSelectedBazarId] = useState('');
  const [selectedBazarName, setSelectedBazarName] = useState('');
  const [selectedSession, setSelectedSession] = useState('Open');
  const [selectedPlayer, setSelectedPlayer] = useState<Record<string, unknown> | null>(null);

  const playersReqId = useRef(0);

  const loadDetails = useCallback(async (from: string, to: string) => {
    setDetailsLoading(true);
    try {
      const res = await secureApi<unknown>('dashboard.nandiPlatformDetails', {
        startDate: from,
        endDate: to,
      });
      if (!res.ok) {
        setError(res.message || 'Failed to load platform details');
        setDetailCards([]);
        return;
      }
      setDetailCards(buildNandiDetailCards(unwrapNandiPayload(res.data)));
    } finally {
      setDetailsLoading(false);
    }
  }, []);

  const loadByMarket = useCallback(async (from: string, to: string, nextMarket: NandiMarketKey) => {
    setMarketLoading(true);
    try {
      const res = await secureApi<unknown>('dashboard.nandiPlatformByMarket', {
        startDate: from,
        endDate: to,
        market: nextMarket,
      });
      if (!res.ok) {
        setError(res.message || 'Failed to load market data');
        setBazars([]);
        return;
      }
      setBazars(normalizeNandiBazarCards(res.data));
      setPlayersOpen(false);
      setPlayers([]);
      setSelectedPlayer(null);
      setSelectedBazarId('');
      setSelectedBazarName('');
      setSelectedSession('Open');
      setPageNo(1);
    } finally {
      setMarketLoading(false);
    }
  }, []);

  const loadPlayers = useCallback(
    async (opts?: {
      from?: string;
      to?: string;
      selectedMarket?: NandiMarketKey;
      bazarId?: string;
      session?: string;
      page?: number;
      perPage?: number;
    }) => {
      const from = opts?.from ?? startDate;
      const to = opts?.to ?? endDate;
      const selectedMarket = opts?.selectedMarket ?? market;
      const bazarId = opts?.bazarId ?? selectedBazarId;
      const session = normalizeNandiSessionLabel(opts?.session ?? selectedSession);
      const page = opts?.page ?? pageNo;
      const perPage = opts?.perPage ?? pageSize;
      const reqId = ++playersReqId.current;

      setPlayersLoading(true);
      try {
        const body: Record<string, unknown> = {
          startDate: from,
          endDate: to,
          market: selectedMarket,
          session,
          pageNo: page,
          itemsPerPage: perPage,
        };
        if (isRealNandiBazarId(bazarId)) body.bazarId = bazarId;

        const res = await secureApi<unknown>('dashboard.nandiPlatformPlayers', body);
        if (reqId !== playersReqId.current) return;
        if (!res.ok) {
          setError(res.message || 'Failed to load players');
          setPlayers([]);
          setPlayersTotal(0);
          setTotalPages(1);
          return;
        }
        const parsed = extractNandiPlayersList(res.data);
        setPlayers(parsed.list);
        setPlayersTotal(parsed.totalCount);
        setTotalPages(parsed.totalPages);
        setPageNo(page);
      } finally {
        if (reqId === playersReqId.current) setPlayersLoading(false);
      }
    },
    [endDate, market, pageNo, pageSize, selectedBazarId, selectedSession, startDate],
  );

  const refreshAll = useCallback(async () => {
    setError(null);
    await Promise.all([loadDetails(startDate, endDate), loadByMarket(startDate, endDate, market)]);
  }, [endDate, loadByMarket, loadDetails, market, startDate]);

  useEffect(() => {
    void refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openSessionPlayers = (sessionRow: NandiSessionRow, bazar: NandiBazarCard) => {
    const session = normalizeNandiSessionLabel(sessionRow.session, 'Open');
    setError(null);
    setSelectedBazarId(bazar.bazarId);
    setSelectedBazarName(bazar.bazarName);
    setSelectedSession(session);
    setPageNo(1);
    setPlayers([]);
    setPlayersOpen(true);
    void loadPlayers({
      bazarId: bazar.bazarId,
      session,
      page: 1,
      selectedMarket: market,
    });
  };

  const closePlayers = () => {
    playersReqId.current += 1;
    setPlayersOpen(false);
    setPlayersLoading(false);
    setSelectedPlayer(null);
  };

  const marketLabel = NANDI_MARKET_TABS.find((t) => t.key === market)?.label ?? market;
  const loading = detailsLoading || marketLoading;

  const playerSheetFields = useMemo<SheetField[]>(() => {
    if (!selectedPlayer) return [];
    const view = mapNandiPlayerRow(selectedPlayer, selectedSession);
    return [
      { label: 'User', value: view.userName },
      { label: 'Mobile', value: maskMobile(view.mobile, canShowMobile) },
      { label: 'Customer ID', value: view.customerId },
      { label: 'Partner Customer ID', value: view.partnerCustomerId },
      { label: 'Count', value: view.count },
      { label: 'Bet Count', value: view.betCount },
      { label: 'Bet', value: view.bet },
      { label: 'Win', value: view.win },
      { label: 'GGR', value: view.ggr, color: toneColor(view.ggrTone) },
      { label: 'Session', value: view.session },
    ];
  }, [selectedPlayer, selectedSession, canShowMobile]);

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={() => void refreshAll()} tintColor={colors.primary} />
      }
    >
      <Text style={styles.title}>{toDisplayText('Satta Matka Platform')}</Text>
      <Text style={styles.sub}>
        {startDate} → {endDate}
      </Text>

      <DetailFilterBar
        startDate={draftStart}
        endDate={draftEnd}
        loading={loading}
        onStartDateChange={setDraftStart}
        onEndDateChange={setDraftEnd}
        onApply={() => {
          setStartDate(draftStart);
          setEndDate(draftEnd);
          setError(null);
          void loadDetails(draftStart, draftEnd);
          void loadByMarket(draftStart, draftEnd, market);
        }}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Platform Details</Text>
        {detailsLoading ? <ActivityIndicator size="small" color={colors.primary} /> : null}
      </View>
      <View style={styles.summaryGrid}>
        {detailCards.length === 0 && !detailsLoading ? (
          <Text style={styles.empty}>No summary data</Text>
        ) : (
          detailCards.map((card) => {
            const n = Number(card.value);
            const tone =
              /ggr|profit/i.test(card.label) && Number.isFinite(n) ? nandiMetricTone(n) : '';
            return (
              <View key={card.key} style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>{toDisplayText(card.label)}</Text>
                <Text style={[styles.summaryValue, { color: toneColor(tone) }]}>
                  {formatNandiDetailValue(card.value, card.format)}
                </Text>
              </View>
            );
          })
        )}
      </View>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Markets</Text>
        {marketLoading ? <ActivityIndicator size="small" color={colors.primary} /> : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll}>
        <View style={styles.tabs}>
          {NANDI_MARKET_TABS.map((tab) => {
            const active = market === tab.key;
            return (
              <Pressable
                key={tab.key}
                disabled={marketLoading}
                onPress={() => {
                  setMarket(tab.key);
                  setError(null);
                  void loadByMarket(startDate, endDate, tab.key);
                }}
                style={[styles.tab, active && styles.tabActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {marketLoading && bazars.length === 0 ? (
        <Text style={styles.empty}>Loading markets…</Text>
      ) : bazars.length === 0 ? (
        <Text style={styles.empty}>No market data for selected filters</Text>
      ) : (
        <View style={[styles.bazarList, marketLoading && styles.dimmed]}>
          {bazars.map((bazar) => {
            const selected = playersOpen && selectedBazarId === bazar.bazarId;
            return (
              <View key={bazar.bazarId} style={[styles.bazarCard, selected && styles.bazarCardSelected]}>
                <View style={styles.bazarHead}>
                  <View style={styles.bazarHeadMain}>
                    <Text style={styles.bazarName} numberOfLines={1}>
                      {bazar.bazarName}
                    </Text>
                    {(bazar.openTime || bazar.closeTime) && (
                      <Text style={styles.bazarTimes}>
                        {bazar.openTime ? `O ${bazar.openTime}` : ''}
                        {bazar.openTime && bazar.closeTime ? ' · ' : ''}
                        {bazar.closeTime ? `C ${bazar.closeTime}` : ''}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.result, !bazar.result && styles.resultEmpty]} numberOfLines={2}>
                    {bazar.result || 'Not declared'}
                  </Text>
                </View>

                <View style={styles.metricGrid}>
                  {bazar.summary.map((m) => (
                    <View key={m.label} style={styles.metricCell}>
                      <Text style={styles.metricK}>{m.label}</Text>
                      <Text style={[styles.metricV, { color: toneColor(m.tone) }]}>{m.value}</Text>
                    </View>
                  ))}
                </View>

                {bazar.sessions.map((sessionRow, sIdx) => {
                  const sessionName = normalizeNandiSessionLabel(
                    sessionRow.session,
                    sIdx === 0 ? 'Open' : 'Close',
                  );
                  const active =
                    selected && selectedSession.toLowerCase() === sessionName.toLowerCase();
                  const metrics = buildNandiSessionMetrics(sessionRow);
                  return (
                    <Pressable
                      key={`${bazar.bazarId}-${sessionName}-${sIdx}`}
                      onPress={() =>
                        openSessionPlayers({ ...sessionRow, session: sessionName }, bazar)
                      }
                      style={[styles.session, active && styles.sessionActive]}
                    >
                      <Text style={styles.sessionLabel}>{sessionName}</Text>
                      <View style={styles.sessionGrid}>
                        {metrics.map((m) => (
                          <View key={m.label} style={styles.sessionCell}>
                            <Text style={styles.metricK}>{m.label}</Text>
                            <Text style={[styles.sessionV, { color: toneColor(m.tone) }]}>
                              {m.value}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            );
          })}
        </View>
      )}

      <Modal visible={playersOpen} transparent animationType="slide" onRequestClose={closePlayers}>
        <View style={styles.modalBackdrop}>
          <TouchableWithoutFeedback onPress={closePlayers}>
            <View style={styles.modalTouch} />
          </TouchableWithoutFeedback>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.modalTitle} numberOfLines={1}>
                  Players · {selectedBazarName || selectedBazarId}
                </Text>
                <Text style={styles.modalMeta}>
                  {selectedSession} · {marketLabel} · Total {playersTotal.toLocaleString('en-IN')}
                </Text>
              </View>
              <TouchableOpacity onPress={closePlayers} hitSlop={10}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.playersBody}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.pageSizeRow}>
                  {PAGE_SIZE_OPTIONS.map((n) => {
                    const active = pageSize === n;
                    return (
                      <Pressable
                        key={n}
                        onPress={() => {
                          setPageSize(n);
                          void loadPlayers({ page: 1, perPage: n });
                        }}
                        style={[styles.pageChip, active && styles.pageChipActive]}
                      >
                        <Text style={[styles.pageChipText, active && styles.pageChipTextActive]}>{n}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>

              {playersLoading && players.length === 0 ? (
                <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing(4) }} />
              ) : players.length === 0 ? (
                <Text style={styles.empty}>No players found</Text>
              ) : (
                players.map((player, index) => {
                  const view = mapNandiPlayerRow(player, selectedSession);
                  return (
                    <Pressable
                      key={`${view.userId || view.customerId}-${index}`}
                      style={styles.playerCard}
                      onPress={() => setSelectedPlayer(player)}
                    >
                      <View style={styles.playerTop}>
                        <Text style={styles.playerName} numberOfLines={1}>
                          {view.userName}
                        </Text>
                        <Text style={[styles.playerGgr, { color: toneColor(view.ggrTone) }]}>
                          {view.ggr}
                        </Text>
                      </View>
                      <Text style={styles.playerMeta}>
                        Bet {view.bet} · Win {view.win} · {view.session}
                      </Text>
                      <Pressable
                        onPress={() => {
                          if (!view.customerId || view.customerId === '-') return;
                          setSelectedPlayer(null);
                          closePlayers();
                          navigation.navigate('/user-report', {
                            userId: view.customerId,
                            userName: view.userName,
                          });
                        }}
                      >
                        <Text style={styles.playerLink}>{view.customerId}</Text>
                      </Pressable>
                    </Pressable>
                  );
                })
              )}

              {totalPages > 1 ? (
                <View style={styles.pager}>
                  <Pressable
                    disabled={pageNo <= 1 || playersLoading}
                    onPress={() => void loadPlayers({ page: pageNo - 1 })}
                    style={[styles.pagerBtn, pageNo <= 1 && styles.pagerDisabled]}
                  >
                    <Text style={styles.pagerText}>Prev</Text>
                  </Pressable>
                  <Text style={styles.pagerMeta}>
                    {pageNo} / {totalPages}
                  </Text>
                  <Pressable
                    disabled={pageNo >= totalPages || playersLoading}
                    onPress={() => void loadPlayers({ page: pageNo + 1 })}
                    style={[styles.pagerBtn, pageNo >= totalPages && styles.pagerDisabled]}
                  >
                    <Text style={styles.pagerText}>Next</Text>
                  </Pressable>
                </View>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <RowDetailSheet
        visible={selectedPlayer !== null}
        title={mapNandiPlayerRow(selectedPlayer || {}, selectedSession).userName}
        fields={playerSheetFields}
        onClose={() => setSelectedPlayer(null)}
      />
    </ScrollView>
  );
}

