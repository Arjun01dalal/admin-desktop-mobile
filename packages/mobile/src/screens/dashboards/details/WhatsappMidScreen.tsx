/**
 * Set Gateway Mid — mobile port of desktop WhatsappMidPage / admin-panel gateway-upi.
 */
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { ScreenFlatList } from '../../../dashboards/ui/ScreenFlatList';
import {
  EMPTY_GATEWAY_MID_FORM,
  WHATSAPP_UP_RAJ_NUMBER,
  availableGatewayMidPositions,
  buildGatewayMidSavePayload,
  buildGatewayMidSkipPayload,
  buildGatewayMidStatusPayload,
  dedupeStrings,
  formStateFromGatewayMidRow,
  formatGatewayTypeLabel,
  gatewayMidActivateBlockedMessage,
  gatewayMidGroupRunLabel,
  getGatewayMidRowId,
  groupGatewayMids,
  isWhatsappType,
  isWhatsappUpRajName,
  parseDistinctMidOptions,
  parseGatewayNameOptions,
  parseGatewayUpisResponse,
  parseTypeActionResponse,
  setTypeSettingStarted,
  supportsGatewayMidSkip,
  validateGatewayMidForm,
  type GatewayMidFormState,
  type GatewayMidRow,
  type GatewayMidTypeSetting,
} from '@astro/shared/gatewayMid';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '../../../theme';
import { secureApi } from '../../../api/client';
import { RowDetailSheet, type SheetAction, type SheetField } from './RowDetailSheet';
import { styles } from './WhatsappMidScreen.styles';
import { display } from '../../../utils/display';

function ChipRow({
  options,
  onPick,
  selected,
  formatLabel,
}: {
  options: string[];
  onPick: (value: string) => void;
  selected?: string;
  formatLabel?: (value: string) => string;
}) {
  if (options.length === 0) return null;
  return (
    <ScrollView horizontal style={styles.chipRow} showsHorizontalScrollIndicator={false}>
      {options.map((value) => {
        const active = selected === value;
        return (
          <TouchableOpacity
            key={value}
            style={[styles.chip, active ? styles.chipActive : null]}
            onPress={() => onPick(value)}
          >
            <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
              {formatLabel ? formatLabel(value) : value}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

type FormPickerField = 'type' | 'name' | 'mid';

function SelectField({
  value,
  placeholder,
  onPress,
  formatLabel,
}: {
  value: string;
  placeholder: string;
  onPress: () => void;
  formatLabel?: (value: string) => string;
}) {
  const shown = value ? (formatLabel ? formatLabel(value) : value) : '';
  return (
    <TouchableOpacity
      style={styles.selectBtn}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={placeholder}
    >
      <Text
        style={[styles.selectBtnText, !shown && styles.selectBtnPlaceholder]}
        numberOfLines={1}
      >
        {shown || placeholder}
      </Text>
      <Text style={styles.selectChevron}>▾</Text>
    </TouchableOpacity>
  );
}

export function WhatsappMidScreen() {
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<GatewayMidRow[]>([]);
  const [apiTypeOptions, setApiTypeOptions] = useState<string[]>([]);
  const [typeSettings, setTypeSettings] = useState<GatewayMidTypeSetting[]>([]);
  const [typeActionKey, setTypeActionKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheetRow, setSheetRow] = useState<GatewayMidRow | null>(null);
  const [gatewayNames, setGatewayNames] = useState<string[]>([]);
  const [gatewayMids, setGatewayMids] = useState<string[]>([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [form, setForm] = useState<GatewayMidFormState>(EMPTY_GATEWAY_MID_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [pickerField, setPickerField] = useState<FormPickerField | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const genRef = useRef(0);

  const load = useCallback(async () => {
    const gen = ++genRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await secureApi<unknown>('whatsappMid.list', {});
      if (gen !== genRef.current) return;
      if (!res.ok) {
        setError(res.message || 'Failed to load Gateway MIDs');
        setRows([]);
        setApiTypeOptions([]);
        setTypeSettings([]);
        return;
      }
      setSheetRow(null);
      const { rows: nextRows, types, typeSettings: nextTypeSettings } =
        parseGatewayUpisResponse(res.data);
      setRows(nextRows);
      setApiTypeOptions(types);
      setTypeSettings(nextTypeSettings);
    } finally {
      if (gen === genRef.current) setLoading(false);
    }
  }, []);

  const loadOptions = useCallback(async () => {
    const [namesRes, midsRes] = await Promise.all([
      secureApi<unknown>('depositProviders.list', {}),
      secureApi<unknown>('depositProviders.distinctMids', {}),
    ]);
    if (namesRes.ok) setGatewayNames(parseGatewayNameOptions(namesRes.data));
    if (midsRes.ok) setGatewayMids(parseDistinctMidOptions(midsRes.data));
  }, []);

  useEffect(() => {
    void load();
    void loadOptions();
  }, [load, loadOptions]);

  const nameOptions = useMemo(
    () => dedupeStrings([...gatewayNames, ...rows.map((item) => item.name)]),
    [gatewayNames, rows],
  );

  const midOptions = useMemo(
    () => dedupeStrings([...gatewayMids, ...rows.map((item) => item.mid)]),
    [gatewayMids, rows],
  );

  const typeOptions = useMemo(() => {
    if (apiTypeOptions.length) return apiTypeOptions;
    return dedupeStrings(rows.map((item) => item.type));
  }, [apiTypeOptions, rows]);

  const availablePositions = useMemo(
    () => availableGatewayMidPositions(rows, form.name, editingId),
    [rows, form.name, editingId],
  );

  const pickerOptions = useMemo(() => {
    if (pickerField === 'type') return typeOptions;
    if (pickerField === 'name') return nameOptions;
    if (pickerField === 'mid') return midOptions;
    return [];
  }, [pickerField, typeOptions, nameOptions, midOptions]);

  const filteredPickerOptions = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return pickerOptions;
    return pickerOptions.filter((item) => {
      const label =
        pickerField === 'type' ? formatGatewayTypeLabel(item) || item : item;
      return item.toLowerCase().includes(q) || label.toLowerCase().includes(q);
    });
  }, [pickerOptions, pickerQuery, pickerField]);

  const openPicker = (field: FormPickerField) => {
    setPickerField(field);
    setPickerQuery('');
  };

  const closePicker = () => {
    setPickerField(null);
    setPickerQuery('');
  };

  const applyPickerValue = (value: string) => {
    if (pickerField === 'type') {
      setForm((prev) => ({
        ...prev,
        type: value,
        whatsappNumber: isWhatsappType(value)
          ? isWhatsappUpRajName(prev.name)
            ? WHATSAPP_UP_RAJ_NUMBER
            : prev.whatsappNumber
          : '',
      }));
    } else if (pickerField === 'name') {
      setForm((prev) => ({
        ...prev,
        name: value,
        position: '',
        whatsappNumber: isWhatsappUpRajName(value)
          ? WHATSAPP_UP_RAJ_NUMBER
          : prev.whatsappNumber,
      }));
    } else if (pickerField === 'mid') {
      setForm((prev) => ({ ...prev, mid: value }));
    }
    closePicker();
  };

  const { groups: groupedByName, totalUpis, activeCount } = useMemo(
    () => groupGatewayMids(rows),
    [rows],
  );

  const resetForm = () => {
    setForm(EMPTY_GATEWAY_MID_FORM);
    setEditingId('');
  };

  const openAdd = () => {
    resetForm();
    setFormOpen(true);
    // Refresh types when opening add (admin openPopupAndRefreshTypes)
    void (async () => {
      const res = await secureApi<unknown>('whatsappMid.list', {});
      if (!res.ok) return;
      const { types, typeSettings: nextTypeSettings } = parseGatewayUpisResponse(res.data);
      if (types.length) setApiTypeOptions(types);
      setTypeSettings(nextTypeSettings);
    })();
  };

  const openEdit = (row: GatewayMidRow) => {
    const rowId = getGatewayMidRowId(row);
    if (!rowId) return;
    setEditingId(rowId);
    setForm(formStateFromGatewayMidRow(row));
    setSheetRow(null);
    setFormOpen(true);
  };

  const toggleStatus = async (row: GatewayMidRow, checked: boolean) => {
    const rowId = getGatewayMidRowId(row);
    if (!rowId) return;

    if (checked) {
      const blocked = gatewayMidActivateBlockedMessage(row, typeSettings);
      if (blocked) {
        Alert.alert('Cannot activate', blocked);
        return;
      }
    }

    let snapshot: GatewayMidRow[] = [];
    setRows((prev) => {
      snapshot = prev;
      return prev.map((item) =>
        getGatewayMidRowId(item) === rowId ? { ...item, isCurrentlyActive: checked } : item,
      );
    });
    setSheetRow((prev) =>
      prev && getGatewayMidRowId(prev) === rowId
        ? { ...prev, isCurrentlyActive: checked }
        : prev,
    );
    const res = await secureApi('whatsappMid.update', buildGatewayMidStatusPayload(row, checked));
    if (!res.ok) {
      setRows(snapshot);
      Alert.alert('Error', res.message || 'Failed to update status');
    }
  };

  const toggleSkip = async (row: GatewayMidRow, skip: boolean) => {
    const rowId = getGatewayMidRowId(row);
    if (!rowId || !supportsGatewayMidSkip(row.type)) return;

    let snapshot: GatewayMidRow[] = [];
    setRows((prev) => {
      snapshot = prev;
      return prev.map((item) =>
        getGatewayMidRowId(item) === rowId ? { ...item, skip } : item,
      );
    });
    setSheetRow((prev) =>
      prev && getGatewayMidRowId(prev) === rowId ? { ...prev, skip } : prev,
    );
    const res = await secureApi('whatsappMid.updateSkip', buildGatewayMidSkipPayload(row, skip));
    if (!res.ok) {
      setRows(snapshot);
      setSheetRow((prev) =>
        prev && getGatewayMidRowId(prev) === rowId
          ? { ...prev, skip: snapshot.find((item) => getGatewayMidRowId(item) === rowId)?.skip }
          : prev,
      );
      Alert.alert('Error', res.message || 'Failed to update skip');
    }
  };

  const handleTypeAction = useCallback(
    async (type: string, action: 'start' | 'stop') => {
      const typeKey = String(type || '').trim();
      if (!typeKey || submitting || typeActionKey) return;

      const actionKey = `${action}:${typeKey}`;
      const previousSettings = typeSettings;
      const optimisticStarted = action === 'start';
      const label = formatGatewayTypeLabel(typeKey) || typeKey;

      setTypeActionKey(actionKey);
      setSubmitting(true);
      setTypeSettings((list) => setTypeSettingStarted(list, typeKey, optimisticStarted));

      try {
        const res = await secureApi(
          action === 'start' ? 'whatsappMid.startType' : 'whatsappMid.stopType',
          { type: typeKey },
        );
        const result = parseTypeActionResponse(res.data ?? { success: res.ok, message: res.message });
        if (!res.ok || !result.ok) {
          setTypeSettings(previousSettings);
          Alert.alert(
            'Error',
            (!result.ok && result.message) || res.message || `Failed to ${action} ${label}`,
          );
          return;
        }
        await load();
        setTypeSettings((list) => setTypeSettingStarted(list, result.type, result.started));
      } finally {
        setTypeActionKey('');
        setSubmitting(false);
      }
    },
    [load, submitting, typeActionKey, typeSettings],
  );

  const submitSave = async () => {
    const nextErrors = validateGatewayMidForm(form);
    if (Object.keys(nextErrors).length) {
      Alert.alert('Validation', Object.values(nextErrors)[0] || 'Fill all required fields');
      return;
    }
    setSubmitting(true);
    try {
      const isUpdate = Boolean(editingId);
      const editingRow = isUpdate
        ? rows.find((item) => getGatewayMidRowId(item) === editingId)
        : undefined;
      const payload = buildGatewayMidSavePayload(form, { editingId, editingRow });
      const res = await secureApi(isUpdate ? 'whatsappMid.update' : 'whatsappMid.create', payload);
      if (!res.ok) {
        Alert.alert('Error', res.message || 'Failed to save');
        return;
      }
      setFormOpen(false);
      resetForm();
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const deleteRow = (row: GatewayMidRow) => {
    const rowId = getGatewayMidRowId(row);
    if (!rowId) return;
            Alert.alert('Delete Gateway MID?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            let snapshot: GatewayMidRow[] = [];
            setSheetRow(null);
            setRows((prev) => {
              snapshot = prev;
              return prev.filter((item) => getGatewayMidRowId(item) !== rowId);
            });
            const res = await secureApi('whatsappMid.delete', {
              name: row.name || '',
              id: rowId,
            });
            if (!res.ok) {
              setRows(snapshot);
              Alert.alert('Error', res.message || 'Failed to delete');
            }
          })();
        },
      },
    ]);
  };

  const showWhatsappNumber = isWhatsappType(form.type);

  const sheetFields: SheetField[] = sheetRow
    ? [
        { label: 'Name', value: display(sheetRow.name) },
        { label: 'MID', value: display(sheetRow.mid) },
        { label: 'Type', value: display(formatGatewayTypeLabel(sheetRow.type || '') || undefined) },
        { label: 'UPI Id', value: display(sheetRow.upiId) },
        { label: 'WhatsApp', value: display(sheetRow.whatsappNumber || undefined) },
        { label: 'Max Deposit', value: display(sheetRow.maxDepositAllowed) },
        { label: 'Position', value: display(sheetRow.position) },
        {
          label: 'Active',
          value: sheetRow.isCurrentlyActive ? 'Yes' : 'No',
        },
        ...(supportsGatewayMidSkip(sheetRow.type)
          ? [{ label: 'Skip', value: sheetRow.skip ? 'On' : 'Off' } satisfies SheetField]
          : []),
      ]
    : [];

  const sheetActions: SheetAction[] = sheetRow
    ? [
        {
          label: 'Edit',
          onPress: () => openEdit(sheetRow),
        },
        {
          label: sheetRow.isCurrentlyActive ? 'Deactivate' : 'Activate',
          onPress: () => void toggleStatus(sheetRow, !sheetRow.isCurrentlyActive),
        },
        ...(supportsGatewayMidSkip(sheetRow.type)
          ? [
              {
                label: sheetRow.skip ? 'Skip Off' : 'Skip On',
                onPress: () => void toggleSkip(sheetRow, !sheetRow.skip),
              } satisfies SheetAction,
            ]
          : []),
        {
          label: 'Delete',
          tone: 'danger',
          onPress: () => deleteRow(sheetRow),
        },
      ]
    : [];

  const keyExtractor = useCallback((group: { name: string }) => group.name, []);

  const renderItem = useCallback(
    ({ item: group }: ListRenderItemInfo<{ name: string; rows: GatewayMidRow[] }>) => (
      <WhatsappMidGroupCard
        group={group}
        onOpenRow={setSheetRow}
        onToggleStatus={(row, v) => void toggleStatus(row, v)}
        onToggleSkip={(row, v) => void toggleSkip(row, v)}
      />
    ),
    [toggleSkip, toggleStatus],
  );

  const listHeader = (
    <>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Set Gateway Mid</Text>
          <Text style={styles.subtitle}>
            {groupedByName.length} names · {totalUpis} UPIs · {activeCount} active
          </Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
          <Text style={styles.addBtnText}>＋ Add</Text>
        </TouchableOpacity>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {typeSettings.length > 0 ? (
        <View style={styles.typeControls}>
          <Text style={styles.typeControlsTitle}>Types</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.typeChipRow}
          >
            {typeSettings.map(({ type, started }) => {
              const starting = typeActionKey === `start:${type}`;
              const stopping = typeActionKey === `stop:${type}`;
              const busy = starting || stopping;
              return (
                <View
                  key={type}
                  style={[styles.typeChip, started ? styles.typeChipOn : null]}
                >
                  <View style={[styles.typeDot, started ? styles.typeDotOn : null]} />
                  <Text style={styles.typeName} numberOfLines={1}>
                    {formatGatewayTypeLabel(type) || type}
                  </Text>
                  <Text style={started ? styles.typeStateOn : styles.typeStateOff}>
                    {started ? 'Running' : 'Stopped'}
                  </Text>
                  <TouchableOpacity
                    style={[
                      styles.typeBtn,
                      started ? styles.typeBtnStop : styles.typeBtnStart,
                      submitting && styles.btnDisabled,
                    ]}
                    disabled={submitting}
                    onPress={() => void handleTypeAction(type, started ? 'stop' : 'start')}
                  >
                    <Text style={started ? styles.typeBtnStopText : styles.typeBtnStartText}>
                      {busy ? '…' : started ? 'Stop' : 'Start'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </>
  );

  return (
    <View style={styles.screen}>
      <ScreenFlatList
        style={styles.screen}
        contentContainerStyle={styles.content}
        data={groupedByName}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        listHeader={listHeader}
        ItemSeparatorComponent={GroupSeparator}
        loading={loading}
        emptyMessage="No Gateway MIDs found"
        refreshing={loading}
        onRefresh={() => void load()}
        refreshEnabled={!formOpen}
      />

      <RowDetailSheet
        visible={sheetRow !== null}
        title={sheetRow ? display(sheetRow.name) : ''}
        fields={sheetFields}
        actions={sheetActions}
        onClose={() => setSheetRow(null)}
      />

      <Modal
        visible={formOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setFormOpen(false);
          resetForm();
        }}
      >
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.formSheet}>
            <ScrollView
              contentContainerStyle={[
                styles.formContent,
                { paddingBottom: Math.max(insets.bottom, spacing(4)) + spacing(4) },
              ]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.formTitle}>
                {editingId ? 'Update Gateway Mid' : 'Add Gateway Mid'}
              </Text>

              <Text style={styles.fieldLabel}>Type</Text>
              <SelectField
                value={form.type}
                placeholder="Select Type"
                formatLabel={(value) => formatGatewayTypeLabel(value) || value}
                onPress={() => openPicker('type')}
              />

              <Text style={styles.fieldLabel}>Name</Text>
              <SelectField
                value={form.name}
                placeholder="Select Name"
                onPress={() => openPicker('name')}
              />

              <Text style={styles.fieldLabel}>MID</Text>
              <SelectField
                value={form.mid}
                placeholder="Select MID"
                onPress={() => openPicker('mid')}
              />

              <TextInput
                style={styles.input}
                placeholder="UPI Id"
                placeholderTextColor={colors.muted}
                value={form.upiId}
                onChangeText={(value) => setForm((prev) => ({ ...prev, upiId: value }))}
              />

              {showWhatsappNumber ? (
                <TextInput
                  style={styles.input}
                  placeholder={
                    isWhatsappUpRajName(form.name)
                      ? 'WhatsApp Number'
                      : 'WhatsApp Number (saved as 91…)'
                  }
                  placeholderTextColor={colors.muted}
                  keyboardType="phone-pad"
                  value={form.whatsappNumber}
                  onChangeText={(value) =>
                    setForm((prev) => ({ ...prev, whatsappNumber: value }))
                  }
                />
              ) : null}

              <TextInput
                style={styles.input}
                placeholder="Max Deposit Allowed"
                placeholderTextColor={colors.muted}
                keyboardType="numeric"
                value={form.maxDepositAllowed}
                onChangeText={(value) =>
                  setForm((prev) => ({ ...prev, maxDepositAllowed: value }))
                }
              />

              {form.name ? (
                <>
                  <Text style={styles.fieldLabel}>Position</Text>
                  <ChipRow
                    options={availablePositions.map(String)}
                    selected={form.position}
                    onPick={(value) => setForm((prev) => ({ ...prev, position: value }))}
                  />
                  {availablePositions.length === 0 ? (
                    <Text style={styles.hint}>All positions (1-15) used for this name</Text>
                  ) : null}
                </>
              ) : null}

              <View style={styles.formActions}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => {
                    setFormOpen(false);
                    resetForm();
                  }}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.addBtn}
                  disabled={submitting}
                  onPress={() => void submitSave()}
                >
                  <Text style={styles.addBtnText}>
                    {submitting ? 'Saving…' : editingId ? 'Update' : 'Submit'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={pickerField !== null}
        transparent
        animationType="fade"
        onRequestClose={closePicker}
      >
        <KeyboardAvoidingView
          style={styles.pickerBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.pickerCard}>
            <Text style={styles.pickerTitle}>
              {pickerField === 'type'
                ? 'Select Type'
                : pickerField === 'name'
                  ? 'Select Name'
                  : 'Select MID'}
            </Text>
            <Text style={styles.pickerSearchLabel}>Search</Text>
            <View style={styles.pickerSearchRow}>
              <TextInput
                style={styles.pickerSearch}
                value={pickerQuery}
                onChangeText={setPickerQuery}
                placeholder={
                  pickerField === 'type'
                    ? 'Type to search…'
                    : pickerField === 'name'
                      ? 'Search name…'
                      : 'Search MID…'
                }
                placeholderTextColor={colors.muted}
                autoFocus
                autoCapitalize="none"
                autoCorrect={false}
                blurOnSubmit={false}
                clearButtonMode="while-editing"
              />
              {pickerQuery ? (
                <TouchableOpacity
                  style={styles.pickerClearBtn}
                  onPress={() => setPickerQuery('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.pickerClearText}>Clear</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <Text style={styles.pickerCount}>
              {filteredPickerOptions.length} of {pickerOptions.length}
            </Text>
            <ScrollView
              style={styles.pickerList}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {filteredPickerOptions.map((item) => {
                const selected =
                  pickerField === 'type'
                    ? form.type === item
                    : pickerField === 'name'
                      ? form.name === item
                      : form.mid === item;
                const label =
                  pickerField === 'type' ? formatGatewayTypeLabel(item) || item : item;
                return (
                  <TouchableOpacity
                    key={item}
                    style={[styles.pickerRow, selected && styles.pickerRowActive]}
                    onPress={() => applyPickerValue(item)}
                  >
                    <Text
                      style={[styles.pickerRowText, selected && styles.pickerRowTextActive]}
                      numberOfLines={2}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              {pickerField !== 'type' &&
              pickerQuery.trim() &&
              !pickerOptions.some(
                (item) => item.toLowerCase() === pickerQuery.trim().toLowerCase(),
              ) ? (
                <TouchableOpacity
                  style={styles.pickerRow}
                  onPress={() => applyPickerValue(pickerQuery.trim())}
                >
                  <Text style={styles.pickerRowText}>Use “{pickerQuery.trim()}”</Text>
                </TouchableOpacity>
              ) : null}
              {filteredPickerOptions.length === 0 &&
              !(
                pickerField !== 'type' &&
                pickerQuery.trim() &&
                !pickerOptions.some(
                  (item) => item.toLowerCase() === pickerQuery.trim().toLowerCase(),
                )
              ) ? (
                <Text style={styles.pickerEmpty}>No matches</Text>
              ) : null}
            </ScrollView>
            <TouchableOpacity style={styles.pickerClose} onPress={closePicker}>
              <Text style={styles.pickerCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function GroupSeparator() {
  return <View style={styles.groupSeparator} />;
}

type WhatsappMidGroupCardProps = {
  group: { name: string; rows: GatewayMidRow[] };
  onOpenRow: (row: GatewayMidRow) => void;
  onToggleStatus: (row: GatewayMidRow, checked: boolean) => void;
  onToggleSkip: (row: GatewayMidRow, skip: boolean) => void;
};

const WhatsappMidGroupCard = memo(function WhatsappMidGroupCard({
  group,
  onOpenRow,
  onToggleStatus,
  onToggleSkip,
}: WhatsappMidGroupCardProps) {
  const runLabel = gatewayMidGroupRunLabel(group.rows);
  return (
    <View style={styles.group}>
      <View style={styles.groupHeader}>
        <View style={styles.groupAccent} />
        <View style={styles.groupHeaderText}>
          <Text style={styles.groupLabel}>NAME</Text>
          <Text style={styles.groupTitle} numberOfLines={1}>
            {group.name}
            {runLabel ? ` · ${runLabel}` : ''}
          </Text>
        </View>
        <View style={styles.groupBadge}>
          <Text style={styles.groupCount}>{group.rows.length}</Text>
        </View>
      </View>
      <View style={styles.cardStack}>
      {group.rows.map((row, i) => {
        const canSkip = supportsGatewayMidSkip(row.type);
        return (
        <TouchableOpacity
          key={getGatewayMidRowId(row) || `${group.name}-${i}`}
          style={styles.card}
          onPress={() => onOpenRow(row)}
          activeOpacity={0.7}
        >
          <View style={styles.cardTop}>
            <Text style={styles.cardName} numberOfLines={1}>
              MID: {display(row.mid)}
            </Text>
            <Switch
              value={Boolean(row.isCurrentlyActive)}
              onValueChange={(v) => onToggleStatus(row, v)}
              style={styles.cardSwitch}
            />
          </View>
          <Text style={styles.cardMeta} numberOfLines={1}>
            {formatGatewayTypeLabel(row.type || '') || '—'} · UPI: {display(row.upiId)}
          </Text>
          <Text style={styles.cardMeta} numberOfLines={1}>
            Max {display(row.maxDepositAllowed)} · Pos {display(row.position)}
            {row.whatsappNumber ? ` · ${row.whatsappNumber}` : ''}
          </Text>
          {canSkip ? (
            <View style={styles.skipRow}>
              <Text style={styles.skipLabel}>Skip</Text>
              <Switch
                value={Boolean(row.skip)}
                onValueChange={(v) => onToggleSkip(row, v)}
                style={styles.cardSwitch}
              />
            </View>
          ) : null}
        </TouchableOpacity>
        );
      })}
      </View>
    </View>
  );
});

