/**
 * iframe-manager.js — owns the Faraz chart <iframe> lifecycle.
 *
 * Responsibilities:
 *   - Create the <iframe> pointing at FARAZ_CHART_URL (plus chrome-hiding
 *     URL params from FARAZ_CHROME_PARAMS).
 *   - Handle iframe `load` / `error` events and drive the overlay.
 *   - Apply isolation: URL params (via config), post-load DOM probes when
 *     same-origin, and CSS containment on the wrapper container.
 *
 * Depends on `isolation.js` for the DOM-probe / clip strategies.
 */

import {
  FARAZ_CHART_URL,
  FARAZ_CHROME_PARAMS,
} from '../../config.js';
import {
  applyChromeClip,
  tryInjectIsolationCss,
  observeIframeDom,
} from './isolation.js';

const DEFAULT_OVERLAY = {
  containerSelector: '#iframe-container',
  overlaySelector: '#chart-overlay',
  overlayTextSelector: '#chart-overlay-text',
};

/**
 * Append FARAZ_CHROME_PARAMS to a URL, preserving existing query params.
 * @param {string} url
 * @param {Record<string,string>} params
 * @returns {string}
 */
export function buildChartUrl(url = FARAZ_CHART_URL, params = FARAZ_CHROME_PARAMS) {
  const base = new URL(url, window.location.href);
  for (const [k, v] of Object.entries(params || {})) {
    base.searchParams.set(k, v);
  }
  return base.toString();
}

/**
 * Set overlay state (visible/hidden) and optional message text.
 * @param {object} els resolved DOM nodes
 * @param {{visible?: boolean, text?: string, error?: boolean}} opts
 */
function setOverlay(els, { visible, text, error } = {}) {
  if (els.overlay) {
    els.overlay.classList.toggle('hidden', !visible);
    if (error !== undefined) {
      els.overlay.classList.toggle('overlay-error', !!error);
      els.overlay.classList.toggle('overlay-loading', !error);
    }
  }
  if (text !== undefined && els.overlayText) {
    els.overlayText.textContent = text;
  }
}

/**
 * Create and inject the chart iframe into #iframe-container.
 *
 * @param {object} [options]
 * @param {string} [options.url] override the chart URL (tests / stage swaps)
 * @param {HTMLElement} [options.container] default queried from DOM
 * @param {(status: string, detail?: string) => void} [options.onStatus]
 *        hook to surface lifecycle status (wired to the connection UI).
 * @returns {{
 *   iframe: HTMLIFrameElement,
 *   reload: () => void,
 *   getIframe: () => HTMLIFrameElement | null,
 * }}
 */
export function createIframe(options = {}) {
  const {
    url = buildChartUrl(),
    container = document.querySelector(DEFAULT_OVERLAY.containerSelector),
    onStatus = () => {},
  } = options;

  const els = {
    container,
    overlay: document.querySelector(DEFAULT_OVERLAY.overlaySelector),
    overlayText: document.querySelector(DEFAULT_OVERLAY.overlayTextSelector),
    iframe: null,
    cleanupDomProbes: null,
  };

  if (!els.container) {
    throw new Error('iframe-container not found in DOM');
  }

  // Remove any previously injected iframe (idempotent init on reload swaps).
  const previous = els.container.querySelector('iframe[data-inchart]');
  if (previous) {
    previous.remove();
  }

  const iframe = document.createElement('iframe');
  els.iframe = iframe;
  iframe.setAttribute('data-inchart', 'chart');
  iframe.setAttribute('title', 'Faraz Chart');
  iframe.setAttribute('allow', 'clipboard-read; clipboard-write');
  iframe.src = url;
  iframe.classList.add('chart-iframe');

  const cleanupDomProbes = () => {
    if (els.cleanupDomProbes) {
      els.cleanupDomProbes();
      els.cleanupDomProbes = null;
    }
  };

  iframe.addEventListener('load', () => {
    onStatus('loaded');
    setOverlay(els, { visible: false });

    // CSS containment helps cap the iframe's paint/layout cost and keeps the
    // chart element from leaking effects outside its box.
    if (els.container) {
      els.container.style.contain = 'strict';
    }

    // Post-load DOM isolation probes (same-origin only).
    if (tryInjectIsolationCss(iframe)) {
      els.cleanupDomProbes = observeIframeDom(iframe);
    } else {
      // Cross-origin fallback: no DOM access, rely on params + clip.
      applyChromeClip(iframe, { top: 0, bottom: 0, left: 0, right: 0 });
    }
  });

  iframe.addEventListener('error', () => {
    onStatus('error', 'Chart failed to load');
    setOverlay(els, {
      visible: true,
      text: 'Chart failed to load. Check the network / URL.',
      error: true,
    });
  });

  els.container.appendChild(iframe);
  setOverlay(els, {
    visible: true,
    text: 'Loading chart…',
    error: false,
  });
  onStatus('loading');

  return {
    iframe,
    reload: () => {
      cleanupDomProbes();
      iframe.src = url; // reassigning triggers a fresh load
    },
    getIframe: () => els.iframe,
  };
}
