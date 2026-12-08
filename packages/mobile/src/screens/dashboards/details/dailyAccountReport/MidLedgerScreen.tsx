import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRoute } from '@react-navigation/native';

import {
  darLedgerStatusTone,
  darTodayIstDate,
  formatAllotmentTime,
  formatBalanceAmount,
  formatDarLedgerStatus,
  type MidLedgerLine,
} from '@astro/shared/dailyAccountReport';

import { DateField } from '../../../../components/DateField';
import { ScreenFlatList } from '../../../../dashboards/ui/ScreenFlatList';
import { colors } from '../../../../theme';
import { darApiErrorMessage, fetchMidLedger, type MidLedger } from './api';
import { DarSheet } from './DarModals';
import { styles } from './MidLedgerScreen.styles';
import { styles as darStyles } from './DailyAccountReportScreen.styles';

type Filter = 'all' | 'withdrawals' | 'entries';

function statusColors(status?: string) {
  const tone = darLedgerStatusTone(status);
  if (tone === 'on') return { bg: 'rgba(34,197,94,0.16)', color: colors.success };
  if (tone === 'off') return { bg: 'rgba(239,68,68,0.16)', color: colors.destructive };
  return { bg: colors.surfaceAlt, color: colors.muted };
}

function sumAmounts(lines: MidLedgerLine[]): number {
  return lines.reduce((total, line) => total + (Number(line.amount) || 0), 0);
}

function kindLabel(line: MidLedgerLine): 'Withdrawal' | 'Entry' | string {
  if (line.kind === 'withdrawal') return 'Withdrawal';
  if (line.kind === 'entry') return 'Entry';
  const raw = String(line.type || line.kind || '').trim();
  if (!raw) return 'Other';
  return raw.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function dash(value?: string | null) {
  const text = String(value || '').trim();
  return text || '—';
}

function DetailCell({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <View style={styles.detailCell}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={[styles.detailValue, mono ? styles.detailMono : undefined]} selectable>
        {dash(value)}
      </Text>
    </View>
  );
}

function LineCard({ line, onPress }: { line: MidLedgerLine; onPress: (line: MidLedgerLine) => void }) {
  const kind = kindLabel(line);
  const isWd = line.kind === 'withdrawal';
  const isEn = line.kind === 'entry';
  const who = line.payeeName || line.accountHolderName || line.label || '';
  const account = line.accountNo || line.accountNumber;
  const bits = [
    line.bankName,
    account,
    line.upiId,
    line.utr || line.transactionId,
    formatAllotmentTime(line.time),
  ].filter((part) => part && part !== '—');

  return (
    <TouchableOpacity style={styles.txn} onPress={() => onPress(line)} activeOpacity={0.85}>
      <View style={styles.txnTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.txnAmount}>{formatBalanceAmount(line.amount)}</Text>
          {who ? <Text style={styles.txnWho}>{who}</Text> : null}
        </View>
        <View
          style={[
            styles.kind,
            isWd ? styles.kindWd : isEn ? styles.kindEn : styles.kindOther,
          ]}
        >
          <Text
            style={[
              styles.kindText,
              isWd ? styles.kindTextWd : isEn ? styles.kindTextEn : styles.kindTextOther,
            ]}
          >
            {kind}
          </Text>
        </View>
      </View>
      {bits.length ? <Text style={styles.txnMeta}>{bits.join(' · ')}</Text> : null}
      {line.remark ? <Text style={styles.txnMeta}>Remark · {line.remark}</Text> : null}
    </TouchableOpacity>
  );
}

export function MidLedgerScreen() {
  const params = (useRoute().params ?? {}) as {
    midId?: string;
    midLabel?: string;
    date?: string;
  };
  const midId = String(params.midId || '').trim();
  const [date, setDate] = useState(params.date || darTodayIstDate());
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [ledger, setLedger] = useState<MidLedger | null>(null);
  const [selected, setSelected] = useState<MidLedgerLine | null>(null);
  const loadGen = useRef(0);

  const title = ledger?.displayName || ledger?.mid || params.midLabel || 'MID ledger';

  const load = useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
    if (!midId) {
      setError('MID missing');
      setLedger(null);
      return;
    }
    const gen = ++loadGen.current;
    if (mode === 'refresh') setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const result = await fetchMidLedger(midId, date || darTodayIstDate());
      if (gen !== loadGen.current) return;
      setLedger(result);
    } catch (err) {
      if (gen !== loadGen.current) return;
      setLedger(null);
      setError(darApiErrorMessage(err, 'Failed to load ledger'));
    } finally {
      if (gen === loadGen.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [midId, date]);

  useEffect(() => {
    void load('initial');
  }, [load]);

  const rows = useMemo(() => {
    if (!ledger) return [];
    if (filter === 'withdrawals') return ledger.withdrawals;
    if (filter === 'entries') return ledger.entries;
    return [...ledger.withdrawals, ...ledger.entries, ...ledger.otherLines];
  }, [filter, ledger]);

  const status = statusColors(ledger?.status);

  const listHeader = (
    <View>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sub}>
          {midId}
          {ledger?.date || date ? ` · ${ledger?.date || date}` : ''}
        </Text>
      </View>

      <View style={styles.toolbar}>
        <DateField
          style={styles.dateInput}
          value={date}
          onChange={setDate}
          placeholder="Date (IST)"
        />
        <TouchableOpacity style={styles.refreshBtn} onPress={() => void load('refresh')}>
          <Text style={styles.refreshBtnText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {loading && !ledger ? (
        <ActivityIndicator color={colors.primary} style={{ marginVertical: 16 }} />
      ) : null}

      {ledger ? (
        <>
          <View style={styles.statusRow}>
            <View style={[styles.statusPill, { backgroundColor: status.bg }]}>
              <Text style={[styles.statusText, { color: status.color }]}>
                {formatDarLedgerStatus(ledger.status)}
              </Text>
            </View>
          </View>

          <View style={styles.kpiGrid}>
            <View style={styles.kpi}>
              <Text style={styles.kpiLabel}>Opening</Text>
              <Text style={styles.kpiValue}>{formatBalanceAmount(ledger.opening.amount)}</Text>
              <Text style={styles.kpiHint}>{formatAllotmentTime(ledger.opening.time)}</Text>
            </View>
            <View style={[styles.kpi, styles.kpiAccent]}>
              <Text style={styles.kpiLabel}>Expected close</Text>
              <Text style={styles.kpiValue}>{formatBalanceAmount(ledger.expectedClosing)}</Text>
              <Text style={styles.kpiHint}>Debits {formatBalanceAmount(ledger.totals.debits)}</Text>
            </View>
            <View style={styles.kpi}>
              <Text style={styles.kpiLabel}>Entered close</Text>
              <Text style={styles.kpiValue}>
                {formatBalanceAmount(ledger.enteredClosing ?? ledger.closing)}
              </Text>
              <Text style={styles.kpiHint}>Diff {formatBalanceAmount(ledger.difference)}</Text>
            </View>
            <View style={styles.kpi}>
              <Text style={styles.kpiLabel}>Outflow</Text>
              <Text style={styles.kpiValue}>{formatBalanceAmount(ledger.totals.debits)}</Text>
              <Text style={styles.kpiHint}>Total debits</Text>
            </View>
          </View>

          <View style={styles.typeRow}>
            <TouchableOpacity
              style={[
                styles.typeCard,
                styles.typeWd,
                filter === 'withdrawals' && styles.typeCardOn,
              ]}
              onPress={() => setFilter((cur) => (cur === 'withdrawals' ? 'all' : 'withdrawals'))}
            >
              <Text style={styles.typeEyebrow}>Withdrawal</Text>
              <Text style={styles.typeMoney}>
                {formatBalanceAmount(
                  ledger.totals.withdrawals.amount ?? sumAmounts(ledger.withdrawals),
                )}
              </Text>
              <Text style={styles.typeCount}>
                {ledger.totals.withdrawals.count ?? ledger.withdrawals.length} txn
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.typeCard, styles.typeEn, filter === 'entries' && styles.typeCardOn]}
              onPress={() => setFilter((cur) => (cur === 'entries' ? 'all' : 'entries'))}
            >
              <Text style={styles.typeEyebrow}>Entry</Text>
              <Text style={styles.typeMoney}>
                {formatBalanceAmount(ledger.totals.entries.amount ?? sumAmounts(ledger.entries))}
              </Text>
              <Text style={styles.typeCount}>
                {ledger.totals.entries.count ?? ledger.entries.length} txn
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.chips}>
            <TouchableOpacity
              style={[styles.chip, filter === 'all' && styles.chipOn]}
              onPress={() => setFilter('all')}
            >
              <Text style={[styles.chipText, filter === 'all' && styles.chipTextOn]}>
                All · {ledger.lines.length}
              </Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.section}>
            {filter === 'withdrawals'
              ? 'Withdrawals'
              : filter === 'entries'
                ? 'Entries'
                : 'Transactions'}
          </Text>
        </>
      ) : null}
    </View>
  );

  return (
    <>
    <ScreenFlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={rows}
      extraData={filter}
      keyExtractor={(item, index) => `${item.id}-${index}`}
      listHeader={listHeader}
      listFooter={
        ledger ? (
          <Text style={styles.foot}>
            Window{' '}
            {ledger.window.from || ledger.window.to
              ? `${formatAllotmentTime(ledger.window.from)} → ${formatAllotmentTime(ledger.window.to)}`
              : '—'}
            {' · '}Generated {formatAllotmentTime(ledger.generatedAt)}
          </Text>
        ) : null
      }
      ListEmptyComponent={
        !loading ? (
          <Text style={styles.empty}>
            {error ? error : midId ? 'No ledger lines for this date' : 'MID missing'}
          </Text>
        ) : null
      }
      renderItem={({ item }) => <LineCard line={item} onPress={setSelected} />}
      onRefresh={() => void load('refresh')}
      refreshing={refreshing}
    />
      <DarSheet
        visible={Boolean(selected)}
        onClose={() => setSelected(null)}
        footer={
          <TouchableOpacity style={darStyles.primaryBtn} onPress={() => setSelected(null)}>
            <Text style={darStyles.primaryBtnText}>Close</Text>
          </TouchableOpacity>
        }
      >
        {selected ? (
          <>
            <Text style={darStyles.modalTitle}>Transaction history</Text>
            <Text style={darStyles.modalSub}>{kindLabel(selected)}</Text>
            <View style={styles.detailHero}>
              <Text style={styles.detailAmount}>{formatBalanceAmount(selected.amount)}</Text>
            </View>
            <View style={styles.detailGrid}>
              <DetailCell label="Type" value={kindLabel(selected)} />
              <DetailCell label="Direction" value={selected.direction} />
              <DetailCell label="Time" value={formatAllotmentTime(selected.time)} />
              {selected.kind === 'withdrawal' ? (
                <>
                  <DetailCell
                    label="Account holder"
                    value={selected.accountHolderName || selected.payeeName}
                  />
                  <DetailCell label="Account no" value={selected.accountNo} mono />
                  <DetailCell label="Bank" value={selected.bankName} />
                  <DetailCell label="Transaction ID" value={selected.transactionId} mono />
                  <DetailCell label="Withdrawal ID" value={selected.withdrawalId} mono />
                </>
              ) : (
                <>
                  <DetailCell label="Payee" value={selected.payeeName || selected.label} />
                  <DetailCell label="Account no" value={selected.accountNumber} mono />
                  <DetailCell label="IFSC" value={selected.ifscCode} mono />
                  <DetailCell label="UPI" value={selected.upiId} />
                  <DetailCell label="Entry ID" value={selected.entryId} mono />
                  <DetailCell label="UTR" value={selected.utr} mono />
                </>
              )}
              <DetailCell label="Remark" value={selected.remark} />
              {selected.midAllotmentId ? (
                <DetailCell label="Allotment ID" value={selected.midAllotmentId} mono />
              ) : null}
            </View>
            {selected.imageUrl ? (
              <TouchableOpacity onPress={() => void Linking.openURL(selected.imageUrl)}>
                <Text style={styles.imgLink}>Open proof image</Text>
              </TouchableOpacity>
            ) : null}
          </>
        ) : null}
      </DarSheet>
  </>
  );
}

export default MidLedgerScreen;
