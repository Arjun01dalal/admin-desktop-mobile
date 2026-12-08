/**
 * Single source of truth for mobile typography.
 * Inter is bundled via `@expo-google-fonts/inter` — no OS / system-ui face.
 *
 * Android ignores fontWeight on custom families, so we map weight → face name.
 * Mono stacks (Menlo / Courier / monospace) are left alone for codes/IDs.
 *
 * Font binary imports live in `fontAssets.ts` so unit tests stay RN-free.
 */

export const APP_FONT = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const;

const MONO_RE = /mono|Menlo|Courier|monospace/i;

function looksLikeTextStyle(style: Record<string, unknown>): boolean {
  return (
    style.fontFamily != null ||
    style.fontSize != null ||
    style.fontWeight != null ||
    style.fontStyle != null ||
    style.lineHeight != null ||
    style.letterSpacing != null ||
    style.textAlign != null ||
    style.textDecorationLine != null ||
    style.textTransform != null
  );
}

export function appFontForWeight(weight: unknown): string {
  const w = String(weight ?? '400').toLowerCase();
  if (w === '800' || w === '900' || w === 'ultrabold' || w === 'heavy') return APP_FONT.extrabold;
  if (w === '700' || w === 'bold') return APP_FONT.bold;
  if (w === '600' || w === 'semibold') return APP_FONT.semibold;
  if (w === '500' || w === 'medium') return APP_FONT.medium;
  return APP_FONT.regular;
}

/** Map one style object onto Inter (preserve intentional mono faces). */
export function withAppFont<T extends object>(style: T): T {
  if (!style || typeof style !== 'object') return style;
  const record = style as Record<string, unknown>;
  if (!looksLikeTextStyle(record)) return style;

  const existing = record.fontFamily != null ? String(record.fontFamily) : '';
  if (existing && MONO_RE.test(existing)) return style;

  const nextFamily =
    existing && existing.startsWith('Inter_') ? existing : appFontForWeight(record.fontWeight);

  // Weighted Inter files already encode weight — drop fontWeight to avoid double-bold.
  const { fontWeight: _ignoredWeight, ...rest } = record;
  return { ...rest, fontFamily: nextFamily } as T;
}

function mapStyleValue(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  return withAppFont(value);
}

/** Apply Inter mapping across a StyleSheet.create input map. */
export function mapStyleSheetFonts<T extends Record<string, object>>(styles: T): T {
  const next: Record<string, object> = {};
  for (const key of Object.keys(styles)) {
    next[key] = mapStyleValue(styles[key]) as object;
  }
  return next as T;
}

/** Drop-in StyleSheet.create that forces Inter on text styles. */
export function createAppStyleSheet<const T extends Record<string, object>>(styles: T): T {
  // Lazy require keeps vitest from loading react-native's Flow entry.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { StyleSheet } = require('react-native') as {
    StyleSheet: { create: (s: T) => T };
  };
  return StyleSheet.create(mapStyleSheetFonts(styles));
}
