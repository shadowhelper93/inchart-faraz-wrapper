/**
 * symbol-bridge.js — postMessage channel between the parent UI and the
 * Faraz chart iframe.
 *
 * Directions:
 *   INBOUND  Parent UI → iframe : `{ type: 'symbol', symbol }` when the user
 *             picks a symbol in the left panel.
 *   OUTBOUND iframe → parent  : `{ type: 'symbol-ack' | 'symbol-err', ... }`
 *             confirms/denies the switch; updates #connection-status.
 *
 * Parent UI signals symbol picks by dispatching a `symbol-change` CustomEvent
 * on `window` with `detail.symbol`. This keeps this module decoupled from
 * whatever panel code renders the list.
 *
 * Gated by `SYMBOL_SYNC_ENABLED` in config.js — when disabled the bridge is
 * inert (no message listeners) so a not-yet-verified Faraz protocol can't
 * cause cross-origin noise. Flip the flag only after Stage 2 is verified.
 */

import {
  FARAZ_ORIGIN,
  SYMBOL_SYNC_ENABLED,
} from '../../config.js';

const STATUS_EL_SELECTOR = '#connection-status';
const DOT_EL_SELECTOR = '#status-dot';
const TEXT_EL_SELECTOR = '#status-text';

const STATUS_CLASSES = {
  idle: 'status-dot--idle',
  ok: 'status-dot--ok',
  warn: 'status-dot--warn',
  err: 'status-dot--error',
};

function resolveStatusEls() {
  return {
    status: document.querySelector(STATUS_EL_SELECTOR),
    dot: document.querySelector(DOT_EL_SELECTOR),
    text: document.querySelector(TEXT_EL_SELECTOR),
  };
}

/**
 * Update #connection-status (dot class + text).
 * @param {'idle'|'ok'|'warn'|'err'} state
 * @param {string} text
 */
function setStatus(state, text) {
  const { status, dot, text: textEl } = resolveStatusEls();
  if (status) {
    status.dataset.status = state;
  }
  if (dot) {
    dot.className = `status-dot ${STATUS_CLASSES[state] || STATUS_CLASSES.idle}`;
  }
  if (textEl) {
    textEl.textContent = text;
  }
}

/**
 * Serialize a symbol change payload. The parent posts a raw symbol value
 * (name/shortName/id); we wrap it in the documented protocol envelope.
 * @param {string} symbol
 * @returns {{type: 'symbol', symbol: string, ts: number}}
 */
export function encodeSymbolMessage(symbol) {
  return { type: 'symbol', symbol, ts: Date.now() };
}

/**
 * Initialize the symbol postMessage bridge.
 *
 * @param {HTMLIFrameElement} iframe
 * @param {object} [options]
 * @param {boolean} [options.enabled] override the config gate
 * @returns {{
 *   enabled: boolean,
 *   send: (symbol: string) => void,
 *   destroy: () => void,
 * }}
 */
export function initSymbolBridge(iframe, options = {}) {
  const enabled = options.enabled ?? SYMBOL_SYNC_ENABLED;
  if (!enabled) {
    setStatus('idle', 'Symbol sync disabled');
    return {
      enabled: false,
      send: () => {},
      destroy: () => {},
    };
  }

  let destroyed = false;

  /** Post a symbol to the iframe. Returns false if no target to send to. */
  const send = (symbol) => {
    if (destroyed || !iframe || !iframe.contentWindow) {
      setStatus('warn', 'Bridge not ready');
      return false;
    }
    const message = encodeSymbolMessage(symbol);
    iframe.contentWindow.postMessage(message, FARAZ_ORIGIN);
    setStatus('ok', `Sent: ${symbol}`);
    return true;
  };

  /** Parent UI → iframe: forward the picked symbol. */
  const onParentSymbolChange = (event) => {
    const symbol = event.detail?.symbol;
    if (symbol != null) send(String(symbol));
  };

  /** iframe → parent: ack / error responses. */
  const onIframeMessage = (event) => {
    // Only trust messages claiming to come from our iframe's window.
    if (event.source !== iframe.contentWindow) return;
    const data = event.data;
    if (!data || typeof data.type !== 'string') return;

    if (data.type === 'symbol-ack') {
      setStatus('ok', data.symbol ? `Loaded: ${data.symbol}` : 'Symbol ready');
    } else if (data.type === 'symbol-err' || data.type === 'error') {
      setStatus('err', data.message || data.symbol || 'Symbol change failed');
    }
  };

  window.addEventListener('symbol-change', onParentSymbolChange);
  window.addEventListener('message', onIframeMessage);

  setStatus('idle', 'Symbol sync ready');

  return {
    enabled,
    send,
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      window.removeEventListener('symbol-change', onParentSymbolChange);
      window.removeEventListener('message', onIframeMessage);
      setStatus('idle', 'Idle');
    },
  };
}
