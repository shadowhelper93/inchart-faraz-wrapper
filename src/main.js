/**
 * main.js — application bootstrap.
 *
 * Wires together:
 *   - UI shell (symbols list, details panel, auth modal)
 *   - Chart iframe lifecycle + isolation
 *   - Auth/session module
 *   - Symbol sync bridge (gated by SYMBOL_SYNC_ENABLED)
 */

import { createIframe } from './modules/chart/iframe-manager.js';
import { initSymbolBridge } from './modules/chart/symbol-bridge.js';
import {
  initAuth,
  onAuthStateChange,
  openAuthModal,
  closeAuthModal,
  retryAuthInjection,
} from './modules/auth/auth.js';
import { initSymbolsUI } from './modules/ui/symbols.js';

function setStatus(text, state = 'idle') {
  const dot = document.getElementById('status-dot');
  const txt = document.getElementById('status-text');
  if (dot) dot.className = `status-dot status-dot--${state}`;
  if (txt) txt.textContent = text;
}

function boot() {
  // 1. Symbols UI (renders list, dispatches 'symbol-change' events).
  initSymbolsUI();

  // 2. Chart iframe.
  const chart = createIframe({
    onStatus: (status, detail) => {
      if (status === 'loading') setStatus('Loading chart…', 'idle');
      if (status === 'loaded') setStatus('Chart loaded', 'ok');
      if (status === 'error') setStatus(detail || 'Chart error', 'err');
    },
  });

  // 3. Symbol sync bridge (inert until SYMBOL_SYNC_ENABLED=true).
  initSymbolBridge(chart.iframe);

  // 4. Auth/session module.
  initAuth(chart.iframe, (state) => {
    // state changes also flow through onAuthStateChange below
  });
  onAuthStateChange(() => {});

  // 5. Topbar buttons.
  document.getElementById('btn-reload')?.addEventListener('click', () => {
    chart.reload();
    setStatus('Reloading…', 'idle');
  });
  document.getElementById('btn-auth')?.addEventListener('click', openAuthModal);
  document.getElementById('btn-auth-close')?.addEventListener('click', closeAuthModal);
  document.getElementById('btn-auth-retry')?.addEventListener('click', () => {
    retryAuthInjection();
    closeAuthModal();
  });
}

document.addEventListener('DOMContentLoaded', boot);
