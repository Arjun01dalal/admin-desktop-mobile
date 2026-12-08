import React from 'react';
import {
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { colors, spacing } from '../../../../theme';
import { styles } from './styles';

export type FilterPickerKind = 'source' | 'gateway' | 'mid';

export function FilterPickerModal({
  kind,
  title,
  value,
  options,
  query,
  bottomInset,
  onQueryChange,
  onSelect,
  onClose,
}: {
  kind: FilterPickerKind | null;
  title: string;
  value: string;
  options: string[];
  query: string;
  bottomInset: number;
  onQueryChange: (v: string) => void;
  onSelect: (v: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={kind != null} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalScrim}>
        <View style={[styles.modalSheet, { paddingBottom: Math.max(bottomInset, spacing(3)) }]}>
          <View style={styles.modalHead}>
            <Text style={styles.modalTitle}>Select {title}</Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialIcons name="close" size={22} color={colors.muted} />
            </TouchableOpacity>
          </View>

          {kind === 'mid' || kind === 'gateway' ? (
            <TextInput
              value={query}
              onChangeText={onQueryChange}
              placeholder={`Search ${title}`}
              placeholderTextColor={colors.muted}
              style={styles.modalSearch}
            />
          ) : null}

          <ScrollView keyboardShouldPersistTaps="handled">
            <TouchableOpacity
              onPress={() => onSelect('')}
              style={[styles.modalOption, !value ? styles.modalOptionActive : null]}
            >
              <Text
                style={[styles.modalOptionText, { fontWeight: !value ? '800' : '600' }]}
              >
                All {title}s
              </Text>
            </TouchableOpacity>
            {options.map((opt) => {
              const active = value === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  onPress={() => onSelect(opt)}
                  style={[styles.modalOption, active ? styles.modalOptionActive : null]}
                >
                  <Text
                    style={[styles.modalOptionText, { fontWeight: active ? '800' : '600' }]}
                  >
                    {opt}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
