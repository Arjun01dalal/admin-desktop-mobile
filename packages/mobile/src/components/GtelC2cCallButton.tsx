/**
 * Compact C2C call icon — same action as desktop PhoneInTalk C2C icon.
 */
import React from 'react';
import { TouchableOpacity, type StyleProp, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius } from '../theme';

type Props = {
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function GtelC2cCallButton({ onPress, disabled = false, style }: Props) {
  return (
    <TouchableOpacity
      style={[styles.btn, disabled ? styles.btnDisabled : null, style]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel="C2C Call"
      accessibilityState={{ disabled }}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
    >
      <MaterialCommunityIcons
        name="phone-in-talk"
        size={16}
        color={disabled ? colors.muted : '#ff9f0a'}
      />
    </TouchableOpacity>
  );
}

const styles = {
  btn: {
    width: 30,
    height: 30,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,159,10,0.35)',
    backgroundColor: 'rgba(255,159,10,0.08)',
  },
  btnDisabled: {
    opacity: 0.45,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
};
