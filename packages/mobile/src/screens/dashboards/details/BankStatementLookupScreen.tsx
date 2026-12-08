/**
 * Deposit → Bank Statement Lookup page (UTR / VPA).
 * admin-panel-domains BankStatementCustomerModal parity — mobile opens as a screen.
 */
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import {
  bankStatementMatchTone,
  buildBankStatementBody,
  formatBankStatementAmount,
  normalizeBankStatementPayload,
  type BankStatementMode,
  type BankStatementResult,
} from '@astro/shared';
import { secureApi } from '../../../api/client';
import { hasPermission } from '../../../auth/permissions';
import { colors, spacing } from '../../../theme';
import { formatDisplayDate, formatDisplayTime } from '../../../utils/dates';
import { maskMobile } from '../../../utils/display';
import { styles } from './BankStatementLookupScreen.styles';

type DetailField = {
  label: string;
  value: string;
  copyValue?: string;
  mono?: boolean;
};

function formatWhen(value: unknown): string {
  if (!value) return '—';
  const d = formatDisplayDate(value);
  const t = formatDisplayTime(value);
  return [d, t].filter(Boolean).join(' ') || String(value);
}

function toneStyle(tone: 'ok' | 'warn' | 'neutral') {
  if (tone === 'ok') return styles.pillOk;
  if (tone === 'warn') return styles.pillWarn;
  return styles.pillNeutral;
}

function isCopyable(value: string | undefined): boolean {
  const raw = String(value || '').trim();
  return Boolean(raw) && raw !== '—' && raw !== '**********';
}

function fieldsToLines(fields: DetailField[]): string[] {
  return fields
    .map((f) => {
      const raw = String(f.copyValue ?? f.value ?? '').trim();
      if (!isCopyable(raw)) return null;
      return `${f.label}: ${raw}`;
    })
    .filter((line): line is string => Boolean(line));
}

async function copyText(body: string, successMessage = 'Details copied'): Promise<void> {
  if (!body.trim()) {
    Alert.alert('Nothing to copy');
    return;
  }
  try {
    await Clipboard.setStringAsync(body);
    Alert.alert('Copied', successMessage);
  } catch {
    Alert.alert('Copy failed', 'Unable to copy to clipboard');
  }
}

function cardCopyText(title: string, fields: DetailField[]): string {
  const lines = fieldsToLines(fields);
  return [title, ...lines].filter(Boolean).join('\n');
}

function buildMatchFields(
  row: Record<string, unknown>,
  canShowMobile: boolean,
): { name: string; utr: string; amount: string; status: string; fields: DetailField[]; allFields: DetailField[] } {
  const txn = (row.transaction || {}) as Record<string, unknown>;
  const cust = (row.customer || {}) as Record<string, unknown>;
  const mobile = String(cust.mobile || txn.userMobile || '');
  const name = String(cust.userName || txn.userName || '—');
  const utr = String(row.utr || txn.utr || '—');
  const amount = formatBankStatementAmount(txn.amount ?? row.amount);
  const status = String(txn.status || '—');
  const fields: DetailField[] = [
    { label: 'UTR', value: utr, copyValue: utr, mono: true },
    {
      label: 'Mobile',
      value: maskMobile(mobile, canShowMobile),
      copyValue: canShowMobile ? mobile : undefined,
      mono: true,
    },
    { label: 'City', value: String(txn.userCity || cust.city || cust.userCity || '—') },
    { label: 'State', value: String(txn.userState || cust.state || cust.userState || '—') },
    {
      label: 'Gateway',
      value: String(txn.paymentGatewayName || row.paymentGatewayName || '—'),
    },
    { label: 'MID', value: String(txn.mid || '—'), copyValue: String(txn.mid || ''), mono: true },
    {
      label: 'Order Id',
      value: String(txn.orderId || '—'),
      copyValue: String(txn.orderId || ''),
      mono: true,
    },
    {
      label: 'User Id',
      value: String(cust.userId || txn.userId || '—'),
      copyValue: String(cust.userId || txn.userId || ''),
      mono: true,
    },
    {
      label: 'Created',
      value: formatWhen(txn.createAt || txn.createdAt || txn.createdOn),
    },
  ];
  const allFields: DetailField[] = [
    { label: 'Name', value: name, copyValue: name },
    { label: 'Amount', value: `₹${amount}`, copyValue: amount },
    { label: 'Status', value: status, copyValue: status },
    ...fields,
  ];
  return { name, utr, amount, status, fields, allFields };
}

function buildCustomerFields(
  row: Record<string, unknown>,
  canShowMobile: boolean,
): { name: string; fields: DetailField[]; allFields: DetailField[] } {
  const name = String(row.userName || row.name || '—');
  const mobile = String(row.mobile || row.userMobile || '');
  const fields: DetailField[] = [
    {
      label: 'Mobile',
      value: maskMobile(mobile, canShowMobile),
      copyValue: canShowMobile ? mobile : undefined,
      mono: true,
    },
    {
      label: 'User Id',
      value: String(row.userId || '—'),
      copyValue: String(row.userId || ''),
      mono: true,
    },
    { label: 'City', value: String(row.city || row.userCity || '—') },
    { label: 'State', value: String(row.state || row.userState || '—') },
    {
      label: 'Account',
      value: String(row.accountNumber || row.accountNo || '—'),
      copyValue: String(row.accountNumber || row.accountNo || ''),
      mono: true,
    },
    {
      label: 'IFSC',
      value: String(row.ifsc || row.ifscCode || '—'),
      copyValue: String(row.ifsc || row.ifscCode || ''),
      mono: true,
    },
  ];
  const allFields: DetailField[] = [
    { label: 'Name', value: name, copyValue: name },
    ...fields,
  ];
  return { name, fields, allFields };
}

function DetailKv({ field }: { field: DetailField }) {
  return (
    <View style={styles.kvItem}>
      <Text style={styles.kvLabel}>{field.label}</Text>
      <Text style={field.mono ? styles.kvMono : styles.kvValue} numberOfLines={2}>
        {field.value}
      </Text>
    </View>
  );
}

export function BankStatementLookupScreen() {
  const canShowMobile = hasPermission('show_mobile');
  const [mode, setMode] = useState<BankStatementMode>('utrs');
  const [utrsText, setUtrsText] = useState('');
  const [vpa, setVpa] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [result, setResult] = useState<BankStatementResult | null>(null);

  const submit = async () => {
    Keyboard.dismiss();
    const built = buildBankStatementBody(mode, { utrsText, vpa, amount, date });
    if (!built.ok) {
      setError(built.message);
      return;
    }
    setSubmitting(true);
    setError('');
    setInfo('');
    setResult(null);
    try {
      const res = await secureApi('deposits.bankStatementCustomer', built.body);
      if (!res.ok) {
        setError(res.message || 'Bank statement lookup failed');
        return;
      }
      const payload = normalizeBankStatementPayload(res.data);
      setResult(payload);
      const hasHits =
        (payload.matches?.length || 0) > 0 || (payload.customers?.length || 0) > 0;
      setInfo(res.message || (hasHits ? 'Lookup successful' : 'Lookup completed'));
    } finally {
      setSubmitting(false);
    }
  };

  const summary = result?.summary || {};
  const matches = result?.matches || [];
  const customers = result?.customers || [];
  const unmatchedUtrs = result?.unmatchedUtrs || [];

  const stats = useMemo(
    () => [
      { label: 'Matches', value: summary.matchCount ?? matches.length },
      { label: 'Customers', value: summary.uniqueCustomerCount ?? customers.length },
      { label: 'UTR matches', value: summary.utrMatchCount ?? 0 },
      { label: 'Unmatched', value: summary.unmatchedUtrCount ?? unmatchedUtrs.length },
    ],
    [summary, matches.length, customers.length, unmatchedUtrs.length],
  );

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Bank Statement Lookup</Text>
        <Text style={styles.subtitle}>Search by UTR list, or by VPA + amount + date</Text>

        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, mode === 'utrs' && styles.tabActive]}
            onPress={() => setMode('utrs')}
          >
            <Text style={[styles.tabText, mode === 'utrs' && styles.tabTextActive]}>By UTRs</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, mode === 'vpa' && styles.tabActive]}
            onPress={() => setMode('vpa')}
          >
            <Text style={[styles.tabText, mode === 'vpa' && styles.tabTextActive]}>
              By VPA + Amount + Date
            </Text>
          </TouchableOpacity>
        </View>

        {mode === 'utrs' ? (
          <TextInput
            style={[styles.input, styles.textarea]}
            multiline
            value={utrsText}
            onChangeText={setUtrsText}
            placeholder="Paste UTRs — one per line or comma-separated"
            placeholderTextColor={colors.muted}
          />
        ) : (
          <View style={{ gap: spacing(2) }}>
            <TextInput
              style={styles.input}
              value={vpa}
              onChangeText={setVpa}
              placeholder="VPA (9876543210@ybl)"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
            />
            <TextInput
              style={styles.input}
              value={amount}
              onChangeText={setAmount}
              placeholder="Amount"
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
            />
            <TextInput
              style={styles.input}
              value={date}
              onChangeText={setDate}
              placeholder="Date (YYYY-MM-DD)"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
            />
          </View>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {info ? <Text style={styles.info}>{info}</Text> : null}

        <TouchableOpacity
          style={[styles.submitBtn, submitting && styles.btnDisabled]}
          disabled={submitting}
          onPress={() => void submit()}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitText}>Search</Text>
          )}
        </TouchableOpacity>

        {result ? (
          <View style={styles.results}>
            <View style={styles.statsRow}>
              {stats.map((s) => (
                <View key={s.label} style={styles.statChip}>
                  <Text style={styles.statLabel}>{s.label}</Text>
                  <Text style={styles.statValue}>{String(s.value)}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.sectionTitle}>Matches ({matches.length})</Text>
            {matches.length ? (
              matches.map((row, index) => {
                const built = buildMatchFields(row as Record<string, unknown>, canShowMobile);
                return (
                  <View key={`m-${index}`} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <View style={styles.cardHeaderLeft}>
                        <View style={styles.cardBadgeRow}>
                          <View
                            style={[styles.pill, toneStyle(bankStatementMatchTone(row.matchType))]}
                          >
                            <Text style={styles.pillText}>
                              {String(row.matchType || 'match')}
                            </Text>
                          </View>
                          <View style={styles.statusPill}>
                            <Text style={styles.statusText}>{built.status}</Text>
                          </View>
                        </View>
                        <Text style={styles.cardTitle} numberOfLines={1}>
                          {built.name}
                        </Text>
                        <Text style={styles.cardSub} numberOfLines={1}>
                          UTR {built.utr}
                        </Text>
                      </View>
                      <View style={styles.cardHeaderRight}>
                        <Text style={styles.amount}>₹{built.amount}</Text>
                        <TouchableOpacity
                          style={styles.cardCopyBtn}
                          onPress={() =>
                            void copyText(
                              cardCopyText(built.name, built.allFields),
                              'Match details copied',
                            )
                          }
                          accessibilityLabel="Copy match details"
                        >
                          <MaterialCommunityIcons
                            name="content-copy"
                            size={14}
                            color={colors.muted}
                          />
                          <Text style={styles.cardCopyText}>Copy</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                    <View style={styles.cardBody}>
                      <View style={styles.kvGrid}>
                        {built.fields.map((field) => (
                          <DetailKv key={field.label} field={field} />
                        ))}
                      </View>
                    </View>
                  </View>
                );
              })
            ) : (
              <Text style={styles.empty}>No matches found</Text>
            )}

            {customers.length ? (
              <>
                <Text style={styles.sectionTitle}>Customers ({customers.length})</Text>
                {customers.map((row, index) => {
                  const built = buildCustomerFields(row, canShowMobile);
                  return (
                    <View key={`c-${index}`} style={styles.card}>
                      <View style={styles.cardHeader}>
                        <View style={styles.cardHeaderLeft}>
                          <Text style={styles.cardTitle} numberOfLines={1}>
                            {built.name}
                          </Text>
                          {row.clientName || row.bankName ? (
                            <Text style={styles.cardSub} numberOfLines={1}>
                              {String(row.clientName || row.bankName || '')}
                            </Text>
                          ) : null}
                        </View>
                        <View style={styles.cardHeaderRight}>
                          {row.transactionCount != null ? (
                            <View style={styles.statusPill}>
                              <Text style={styles.statusText}>
                                {String(row.transactionCount)} txn
                              </Text>
                            </View>
                          ) : null}
                          <TouchableOpacity
                            style={styles.cardCopyBtn}
                            onPress={() =>
                              void copyText(
                                cardCopyText(built.name, built.allFields),
                                'Customer details copied',
                              )
                            }
                            accessibilityLabel="Copy customer details"
                          >
                            <MaterialCommunityIcons
                              name="content-copy"
                              size={14}
                              color={colors.muted}
                            />
                            <Text style={styles.cardCopyText}>Copy</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                      <View style={styles.cardBody}>
                        <View style={styles.kvGrid}>
                          {built.fields.map((field) => (
                            <DetailKv key={field.label} field={field} />
                          ))}
                        </View>
                      </View>
                    </View>
                  );
                })}
              </>
            ) : null}

            {unmatchedUtrs.length ? (
              <>
                <Text style={styles.sectionTitle}>
                  Unmatched UTRs ({unmatchedUtrs.length})
                </Text>
                <View style={styles.unmatchedWrap}>
                  {unmatchedUtrs.map((utr, index) => (
                    <View key={`u-${index}`} style={styles.unmatchedChip}>
                      <Text style={styles.unmatchedChipText}>{String(utr)}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
