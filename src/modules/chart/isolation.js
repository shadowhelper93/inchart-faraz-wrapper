/**
 * isolation.js — CSS/DOM isolation for the Faraz chart iframe.
 *
 * Cross-origin iframes cannot have their DOM manipulated directly
 * (Same-Origin Policy). Two strategies are used:
 *
 *   1. `URL parameter hack` — some apps accept query params to hide chrome
 *      (e.g. `?fullscreen=1`). If Faraz supports one, add it in config.js.
 *
 *   2. `MutationObserver via srcdoc wrapper` — for same-origin or
 *      postMessage-cooperative modes only. Included for Stage 2.
 *
 *   3. `CSS clipping` — the wrapper clips the iframe with negative offsets
 *      so that Faraz chrome outside the chart canvas is visually hidden.
 *      This works without any cooperation from the remote side.
 */

import { FARAZ_CHROME_SELECTORS } from '../../config.js';

/**
 * Apply CSS clipping to visually hide Faraz chrome that sits at the
 * top/sides of the iframe. Uses measured offsets of the iframe wrapper.
 *
 * @param {HTMLIFrameElement} iframe
 * @param {{top?: number, right?: number, bottom?: number, left?: number}} clip
 * @returns {() => void} cleanup fn that restores original styles
 */
export function applyChromeClip(iframe, clip = {}) {
  const wrapper = iframe.parentElement;
  if (!wrapper) return () => {};

  const original = {
    top: iframe.style.top,
    right: iframe.style.right,
    bottom: iframe.style.bottom,
    left: iframe.style.left,
    width: iframe.style.width,
    height: iframe.style.height,
  };

  const { top = 0, right = 0, bottom = 0, left = 0 } = clip;
  iframe.style.position = 'absolute';
  iframe.style.top = `-${top}px`;
  iframe.style.left = `-${left}px`;
  iframe.style.width = `calc(100% + ${left + right}px)`;
  iframe.style.height = `calc(100% + ${top + bottom}px)`;
  wrapper.style.overflow = 'hidden';

  return () => {
    Object.assign(iframe.style, original);
    wrapper.style.overflow = '';
  };
}

/**
 * Build a snippet of CSS to inject into the iframe when it is
 * same-origin or when a cooperative postMessage channel exists.
 * Not applied cross-origin automatically — see Stage 2 bridge.
 *
 * @returns {string} CSS text
 */
export function buildIsolationCss() {
  const rules = FARAZ_CHROME_SELECTORS
    .map((sel) => `  ${sel} { display: none !important; visibility: hidden !important; }`)
    .join('\n');
  return `/* Faraz chrome isolation (auto-generated) */\n${rules}\n`;
}

/**
 * Try to inject the isolation CSS into the iframe document.
 * Only succeeds for same-origin iframes; returns false otherwise.
 *
 * @param {HTMLIFrameElement} iframe
 * @returns {boolean}
 */
export function tryInjectIsolationCss(iframe) {
  try {
    const doc = iframe.contentDocument;
    if (!doc) return false;
    const style = doc.createElement('style');
    style.id = 'inchart-isolation';
    style.textContent = buildIsolationCss();
    doc.head?.appendChild(style);
    return true;
  } catch {
    // Cross-origin: expected SecurityError. Use clip or bridge instead.
    return false;
  }
}

/**
 * Set up a MutationObserver inside the iframe (same-origin only) to
 * re-apply isolation when Faraz re-renders its chrome.
 *
 * @param {HTMLIFrameElement} iframe
 * @returns {() => void} disconnect fn
 */
export function observeIframeDom(iframe) {
  let observer = null;
  try {
    const doc = iframe.contentDocument;
    if (!doc) return () => {};
    observer = new MutationObserver(() => {
      if (!doc.getElementById('inchart-isolation')) {
        tryInjectIsolationCss(iframe);
      }
    });
    observer.observe(doc.documentElement, { childList: true, subtree: true });
  } catch {
    // Cross-origin — ignore.
  }
  return () => observer?.disconnect();
}
