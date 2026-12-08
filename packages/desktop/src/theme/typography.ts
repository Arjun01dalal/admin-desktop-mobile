/**
 * Single source of truth for desktop typography.
 * CSS vars are applied once at boot (`applyAppTypographyVars`); MUI theme reads the same constants.
 * Inter is self-hosted via `@fontsource/inter` — no OS / system-ui dependency.
 */

import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-800.css';

/** Primary UI face (loaded from @fontsource/inter). */
export const APP_FONT_FAMILY = '"Inter", "Helvetica Neue", Helvetica, Arial, sans-serif';

/** Monospace for IDs / codes only. */
export const APP_MONO_FAMILY =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';

/** Default root rem base (MUI `htmlFontSize`). Browser zoom still works. */
export const APP_FONT_SIZE_PX = 16;

/** MUI `typography.fontSize` (px at root 16 → body ~0.875rem). */
export const APP_BODY_FONT_SIZE_PX = 14;

/** Write CSS custom properties once so global.css / feature CSS never hardcode the stack. */
export function applyAppTypographyVars(target: HTMLElement = document.documentElement): void {
  target.style.setProperty('--app-font-family', APP_FONT_FAMILY);
  target.style.setProperty('--app-mono-family', APP_MONO_FAMILY);
  target.style.setProperty('--app-font-size', `${APP_FONT_SIZE_PX}px`);
  target.style.setProperty('--app-body-font-size', `${APP_BODY_FONT_SIZE_PX}px`);
}
