/**
 * MID bank-statement upload + comparison (desktop SheetUploadDialog parity).
 * Crash-safe: does not statically import expo-document-picker.
 */
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { normalizeWithdrawalSheetRow, unpackPayload } from '@astro/shared';
import { secureApi } from '../../../api/client';
import { colors, radius, spacing } from '../../../theme';
import { pickSpreadsheetFile } from '../../../utils/pickSpreadsheet';
import { readSpreadsheetFromPick } from '../../../utils/readSpreadsheet';

type Props = {
  visible: boolean;
  gateway: string;
  mid: string;
  startDate: string;
  endDate: string;
  onClose: () => void;
  onDone?: () => void;
};

export function WithdrawalFundSheetUploadModal({
  visible,
  gateway,
  mid,
  startDate,
  endDate,
  onClose,
  onDone,
}: Props) {
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reset = useCallback(() => {
    setFileName('');
    setRows([]);
    setSummary(null);
    setError(null);
    setSaving(false);
    setPicking(false);
  }, []);

  const handleClose = () => {
    if (saving || picking) return;
    reset();
    onClose();
  };

  const pickFile = async () => {
    setPicking(true);
    setError(null);
    try {
      const picked = await pickSpreadsheetFile();
      if (!picked) return;
      const parsed = await readSpreadsheetFromPick(picked, { allSheets: true });
      const normalized = parsed.map((row) => normalizeWithdrawalSheetRow(row, gateway));
      setFileName(picked.name);
      setRows(normalized);
      setSummary(null);
    } catch (e) {
      setRows([]);
      setFileName('');
      const code = (e as { code?: string })?.code;
      const message =
        e instanceof Error ? e.message : 'Failed to read file';
      if (code === 'UPDATE_REQUIRED') {
        Alert.alert('Update required', message);
        setError('Native app update required for file upload on this device.');
      } else {
        setError(message);
      }
    } finally {
      setPicking(false);
    }
  };

  const submit = async () => {
    if (!gateway || !mid) {
      setError('Gateway / Mid missing');
      return;
    }
    if (!rows.length) {
      setError('Upload a sheet first');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await secureApi<unknown>('withdrawalFund.sheetComparison', {
        withdrawalSheet: rows,
        startDate,
        endDate,
        gatewayName: gateway,
        mid,
      });
      if (!res.ok) {
        setError(res.message || 'Comparison failed');
        return;
      }
      const body = unpackPayload(res.data) as Record<string, unknown>;
      const s = (body.summary || body) as Record<string, unknown>;
      setSummary(s);
      onDone?.();
    } catch {
      setError('Comparison failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <TouchableWithoutFeedback onPress={handleClose}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>
        <View style={styles.card}>
          <Text style={styles.title}>Upload Sheet</Text>
          <Text style={styles.meta}>
            Gateway: <Text style={styles.metaStrong}>{gateway || '—'}</Text>
            {'  ·  '}
            Mid: <Text style={styles.metaStrong}>{mid || '—'}</Text>
          </Text>
          <Text style={styles.hint}>Choose an .xlsx / .csv bank statement for this MID.</Text>

          <TouchableOpacity
            style={styles.pickBtn}
            onPress={() => void pickFile()}
            disabled={picking || saving}
            activeOpacity={0.85}
          >
            {picking ? (
              <ActivityIndicator color="#1a1200" />
            ) : (
              <Text style={styles.pickBtnText}>
                {fileName ? 'Change File' : 'Choose XLSX / CSV'}
              </Text>
            )}
          </TouchableOpacity>

          <Text style={styles.fileLine}>
            {fileName ? `${fileName} · ${rows.length} rows` : 'No file selected'}
          </Text>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {summary ? (
            <View style={styles.resultBox}>
              <Text style={styles.resultTitle}>Comparison result</Text>
              <Text style={styles.resultLine}>
                Matched: {String(summary.bothInSheetAndDbCount ?? '—')}
              </Text>
              <Text style={styles.resultLine}>
                In system not in sheet: {String(summary.dbButNotInSheetCount ?? '—')}
              </Text>
              <Text style={styles.resultLine}>
                In sheet not in system: {String(summary.sheetButNotInDbCount ?? '—')}
              </Text>
            </View>
          ) : null}

          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={handleClose} disabled={saving}>
              <Text style={styles.cancelText}>Close</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.validateBtn, (!rows.length || saving) && styles.validateDisabled]}
              onPress={() => void submit()}
              disabled={!rows.length || saving}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.validateText}>Validate</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    padding: spacing(5),
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing(4),
    gap: spacing(2),
  },
  title: { color: colors.foreground, fontSize: 17, fontWeight: '800' },
  meta: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  metaStrong: { color: colors.primary, fontWeight: '800' },
  hint: { color: colors.muted, fontSize: 12 },
  pickBtn: {
    marginTop: spacing(1),
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing(2.5),
    alignItems: 'center',
  },
  pickBtnText: { color: '#1a1200', fontSize: 14, fontWeight: '800' },
  fileLine: { color: colors.foreground, fontSize: 12, fontWeight: '600' },
  error: { color: colors.destructive, fontSize: 12, fontWeight: '600' },
  resultBox: {
    marginTop: spacing(1),
    padding: spacing(3),
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    gap: spacing(1),
  },
  resultTitle: { color: colors.foreground, fontSize: 13, fontWeight: '800' },
  resultLine: { color: colors.foreground, fontSize: 12 },
  btnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing(3),
    marginTop: spacing(2),
  },
  cancelBtn: { paddingVertical: spacing(2), paddingHorizontal: spacing(3) },
  cancelText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  validateBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing(2),
    paddingHorizontal: spacing(4),
    minWidth: 96,
    alignItems: 'center',
  },
  validateDisabled: { opacity: 0.45 },
  validateText: { color: '#fff', fontSize: 14, fontWeight: '800' },
});
