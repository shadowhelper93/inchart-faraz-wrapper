/**
 * auth.js - Faraz chart authentication and session management.
 *
 * Strategy:
 *   - The iframe loads Faraz's environment. If the user is not logged in,
 *     Faraz will show its own login page inside the iframe.
 *   - Once the user logs in (inside the iframe), session cookies are stored
 *     for the Faraz origin and automatically sent on subsequent requests.
 *   - This module provides a UI to open the auth modal with instructions
 *     for the manual-login fallback, and a status indicator.
 *
 *   - Session injection (Stage 2): If Faraz provides an API to accept a
 *     session token (e.g. via URL param or postMessage), this module will
 *     handle that. Currently documented for future implementation.
 */

/** Auth state enum (for UI status). */
export const AuthState = {
  UNKNOWN: 'unknown',
  LOGGED_IN: 'logged_in',
  NOT_LOGGED_IN: 'not_logged_in',
};

/** @type {AuthState} */
let currentAuthState = AuthState.UNKNOWN;

/** Auth check interval ID. */
let checkIntervalId = null;

/** Registered state-change callback. */
let stateChangeCallback = null;

/**
 * Initialize the auth module.
 *
 * @param {HTMLIFrameElement} iframe
 * @param {(state: AuthState) => void} onStateChange
 * @returns {() => void} cleanup fn that stops polling
 */
export function initAuth(iframe, onStateChange) {
  currentAuthState = AuthState.UNKNOWN;
  stateChangeCallback = onStateChange;
  onStateChange(currentAuthState);

  // Periodic auth checks (Stage 2: smarter detection, e.g. postMessage heartbeat)
  checkIntervalId = setInterval(() => {
    checkAuthStatus(iframe).then((state) => {
      if (state !== currentAuthState) {
        currentAuthState = state;
        stateChangeCallback(state);
      }
    });
  }, 15000); // Poll every 15s (adjustable once Faraz API known).

  // Initial check after a short delay.
  setTimeout(() => {
    checkAuthStatus(iframe).then((state) => {
      currentAuthState = state;
      stateChangeCallback(state);
    });
  }, 5000);

  return () => clearInterval(checkIntervalId);
}

/**
 * Determine if the user is logged into Faraz.
 *
 *   - Cross-origin iframe prevents direct inspection of cookies/DOM.
 *   - Best-effort: if Faraz provides a postMessage heartbeat or a
 *     JSON endpoint that returns user info, we can use that.
 *   - For now, we assume UNKNOWN and rely on manual login.
 *
 * @param {HTMLIFrameElement} iframe
 * @returns {Promise<AuthState>}
 */
async function checkAuthStatus(iframe) {
  // Stage 2: Send a postMessage to the iframe asking for auth status.
  // If Faraz replies with user info, return LOGGED_IN.
  // If it replies with a login state, return NOT_LOGGED_IN.
  // If no reply or timeout, return UNKNOWN.
  return Promise.resolve(AuthState.UNKNOWN);
}

/** Update the auth status panel in the right sidebar. */
function renderAuthPanel() {
  const panel = document.getElementById('auth-status-panel');
  if (!panel) return;

  switch (currentAuthState) {
    case AuthState.LOGGED_IN:
      panel.innerHTML = '<p class="status-ok">Connected to Faraz</p>';
      break;
    case AuthState.NOT_LOGGED_IN:
      panel.innerHTML = '<p class="status-error">Not logged in</p>';
      break;
    default:
      panel.innerHTML = '<p class="muted">Auth status unknown</p>';
  }
}

/** Wire up renderAuthPanel to state changes (called on init). */
export function onAuthStateChange(cb) {
  stateChangeCallback = (state) => {
    renderAuthPanel();
    cb?.(state);
  };
}

/** Open the auth modal with manual-login instructions. */
export function openAuthModal() {
  const modal = document.getElementById('auth-modal');
  const instructions = document.getElementById('auth-instructions');
  if (!modal || !instructions) return;

  instructions.innerHTML = [
    '<ol>',
    '  <li>If the chart iframe shows a login page, enter your Faraz credentials directly inside it.</li>',
    '  <li>After logging in, the chart should load automatically.</li>',
    '  <li>Session cookies are shared for the Faraz origin; no further action is needed.</li>',
    '  <li>If the chart still shows a login page after signing in, click <em>Retry injection</em> below.</li>',
    '</ol>',
  ].join('\n');
  modal.classList.remove('hidden');
}

/** Close the auth modal. */
export function closeAuthModal() {
  document.getElementById('auth-modal')?.classList.add('hidden');
}

/**
 * Retry auth injection (Stage 2: postMessage handshake to re-send session).
 * For now, falls back to reloading the iframe.
 */
export function retryAuthInjection() {
  // TODO(Stage 2): postMessage handshake to Faraz to re-send session token.
  const iframe = document.querySelector('iframe[data-inchart="chart"]');
  if (iframe) {
    // eslint-disable-next-line no-self-assign
    iframe.src = iframe.src;
  }
}
