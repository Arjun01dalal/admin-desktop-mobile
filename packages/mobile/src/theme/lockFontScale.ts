/**
 * Freeze UI text size against OS accessibility font scale.
 * Call once at the earliest entrypoint (index.ts), before App mounts.
 */
import { Animated, Text, TextInput } from 'react-native';

type WithDefaults = {
  defaultProps?: {
    allowFontScaling?: boolean;
    maxFontSizeMultiplier?: number;
    style?: unknown;
    [key: string]: unknown;
  };
};

function lockComponent(Component: WithDefaults | null | undefined) {
  if (!Component) return;
  Component.defaultProps = {
    ...Component.defaultProps,
    allowFontScaling: false,
    maxFontSizeMultiplier: 1,
  };
}

let locked = false;

export function lockFontScale(): void {
  if (locked) return;
  locked = true;
  lockComponent(Text as unknown as WithDefaults);
  lockComponent(TextInput as unknown as WithDefaults);
  lockComponent(Animated.Text as unknown as WithDefaults);
}
