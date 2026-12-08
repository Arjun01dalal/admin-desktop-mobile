import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { colors } from '../../../../theme';
import { styles } from './styles';

export function DropdownField({
  label,
  value,
  placeholder,
  onPress,
}: {
  label: string;
  value: string;
  placeholder: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.dropdownWrap}>
      <Text style={styles.dropdownLabel}>{label}</Text>
      <TouchableOpacity onPress={onPress} style={styles.dropdownBtn}>
        <Text
          style={[
            styles.dropdownValue,
            { color: value ? colors.foreground : colors.muted, fontWeight: value ? '700' : '500' },
          ]}
          numberOfLines={1}
        >
          {value || placeholder}
        </Text>
        <MaterialIcons name="arrow-drop-down" size={22} color={colors.muted} />
      </TouchableOpacity>
    </View>
  );
}
