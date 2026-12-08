/**
 * Security policy helpers shared by the Electron main process and tests.
 *
 * The panel renderer is the only renderer allowed to use the privileged
 * preload bridge. Keep this policy exact: no ports, credentials, or alternate
 * hosts are accepted for the packaged app origin.
 */

/**
 * CSP for packaged `app://` panel HTML.
 * APIs go through IPC (not fetch), so connect-src stays tight.
 * `astro-recording:` is the authenticated audio proxy used by RecordingPlayer.
 */
const PANEL_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' blob: data: astro-recording:",
  "connect-src 'self' astro-recording:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

function isTrustedPanelOrigin(rawUrl, { allowDevServer = false } = {}) {
  try {
    const url = new URL(String(rawUrl || ''));
    const hasNoCredentials = !url.username && !url.password;

    if (url.protocol === 'app:' && url.hostname === 'localhost' && !url.port && hasNoCredentials) {
      return true;
    }

    return (
      allowDevServer &&
      url.protocol === 'http:' &&
      url.hostname === '127.0.0.1' &&
      url.port === '5173' &&
      hasNoCredentials
    );
  } catch {
    return false;
  }
}

function getPanelNavigationAction(rawUrl, { allowDevServer = false, isDeepLink } = {}) {
  if (typeof isDeepLink === 'function' && isDeepLink(rawUrl)) {
    return 'deep-link';
  }
  return isTrustedPanelOrigin(rawUrl, { allowDevServer }) ? 'allow' : 'block';
}

module.exports = { PANEL_CSP, getPanelNavigationAction, isTrustedPanelOrigin };
