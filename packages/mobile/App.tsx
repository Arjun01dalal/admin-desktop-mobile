import 'react-native-gesture-handler';
import './src/lib/webShim';
import React, { useEffect, useState } from 'react';
import {
  FlatList,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFonts } from 'expo-font';
import * as ScreenOrientation from 'expo-screen-orientation';
import { hydrateStorage } from './src/lib/webShim';
import { initSentry } from './src/observability/sentry';
import { setupSslPinning } from './src/security/sslPins';
import { applyStoredTheme, colors, watchSystemThemeChanges } from './src/theme';
import { APP_FONT_ASSETS } from './src/theme/fontAssets';
import { lockFontScale } from './src/theme/lockFontScale';
import { APP_FONT, mapStyleSheetFonts } from './src/theme/typography';

// Before AppRoot loads: every StyleSheet.create text style maps onto Inter.
const originalStyleSheetCreate = StyleSheet.create.bind(StyleSheet);
StyleSheet.create = ((styles: Parameters<typeof StyleSheet.create>[0]) =>
  originalStyleSheetCreate(
    mapStyleSheetFonts(styles as Record<string, object>),
  )) as typeof StyleSheet.create;

type ComponentWithDefaults = {
  defaultProps?: Record<string, unknown> & { style?: unknown };
};

/**
 * Force bundled Inter on Text/TextInput. Font *scale* is locked in
 * `lockFontScale` (index.ts + here) via allowFontScaling / maxFontSizeMultiplier.
 */
function lockNativeTypography() {
  lockFontScale();
  const components = [Text, TextInput] as unknown as ComponentWithDefaults[];
  components.forEach((component) => {
    const prevStyle = component.defaultProps?.style;
    component.defaultProps = {
      ...component.defaultProps,
      allowFontScaling: false,
      maxFontSizeMultiplier: 1,
      style: prevStyle
        ? [{ fontFamily: APP_FONT.regular }, prevStyle]
        : { fontFamily: APP_FONT.regular },
    };
  });
}

function hideVerticalScrollbars() {
  const components = [ScrollView, FlatList, SectionList] as unknown as ComponentWithDefaults[];
  components.forEach((component) => {
    component.defaultProps = {
      ...component.defaultProps,
      showsVerticalScrollIndicator: false,
    };
  });
}

lockNativeTypography();
hideVerticalScrollbars();

/**
 * Boot loader: hydrate persisted storage and apply the stored theme BEFORE
 * requiring the app tree — screens capture theme colors in module-scope
 * StyleSheet.create, so the palette must be final before those imports run.
 */
export default function App() {
  const [fontsLoaded] = useFonts(APP_FONT_ASSETS);
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    let alive = true;
    let stopWatch: (() => void) | undefined;
    (async () => {
      try {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
      } catch {
        /* orientation lock best-effort on web / unsupported hosts */
      }
      // SSL pinning before any panel API traffic (bootstrap + /api/generate).
      await setupSslPinning();
      try {
        await hydrateStorage();
      } catch {
        /* storage best-effort — fall back to defaults */
      }
      applyStoredTheme();
      initSentry();
      if (alive) {
        setBooted(true);
        // System mode: follow OS light/dark changes (requires JS reload).
        stopWatch = watchSystemThemeChanges();
      }
    })().catch((err) => {
      console.warn('[boot] startup failed:', err instanceof Error ? err.message : err);
      if (alive) setBooted(true);
    });
    return () => {
      alive = false;
      stopWatch?.();
    };
  }, []);

  if (!fontsLoaded || !booted) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  // Require AFTER theme apply, and on every render so Fast Refresh is not stuck
  // on a cached AppRoot instance (that used to keep the website WebView alive).

  const AppRoot = require('./src/AppRoot').default as React.ComponentType;
  return <AppRoot />;
}
