/**
 * symbols.js — left-panel symbol list UI.
 *
 * Renders LOCAL_SYMBOLS (from config.js), filters via the search box,
 * highlights the active symbol, and dispatches a `symbol-change`
 * CustomEvent on window so the symbol-bridge can forward it to the iframe.
 */

import { LOCAL_SYMBOLS } from '../../config.js';

let activeSymbol = null;
let filtered = [...LOCAL_SYMBOLS];

function renderList() {
  const ul = document.getElementById('symbol-list');
  if (!ul) return;
  ul.innerHTML = '';
  for (const s of filtered) {
    const li = document.createElement('li');
    li.className = 'symbol-item' + (s === activeSymbol ? ' symbol-item--active' : '');
    li.dataset.symbol = s.shortName || s.id;
    li.innerHTML = `
      <span class="symbol-item__name">${escapeHtml(s.name)}</span>
      <span class="symbol-item__short">${escapeHtml(s.shortName)}</span>
      <span class="symbol-item__ex">${escapeHtml(s.exchange)}</span>
    `;
    li.addEventListener('click', () => selectSymbol(s));
    ul.appendChild(li);
  }
}

function renderDetails() {
  const el = document.getElementById('symbol-details');
  if (!el) return;
  if (!activeSymbol) {
    el.innerHTML = '<p class="muted">Select a symbol to view details.</p>';
    return;
  }
  el.innerHTML = `
    <dl class="details">
      <dt>Name</dt><dd>${escapeHtml(activeSymbol.name)}</dd>
      <dt>Code</dt><dd>${escapeHtml(activeSymbol.shortName)}</dd>
      <dt>ISIN</dt><dd>${escapeHtml(activeSymbol.id)}</dd>
      <dt>Exchange</dt><dd>${escapeHtml(activeSymbol.exchange)}</dd>
    </dl>
  `;
}

function selectSymbol(s) {
  activeSymbol = s;
  renderList();
  renderDetails();
  // Notify the symbol bridge (and any other listener).
  window.dispatchEvent(
    new CustomEvent('symbol-change', {
      detail: { symbol: s.shortName || s.id, raw: s },
    })
  );
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

export function initSymbolsUI() {
  const search = document.getElementById('symbol-search');
  search?.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    filtered = q
      ? LOCAL_SYMBOLS.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.shortName.toLowerCase().includes(q) ||
            s.id.toLowerCase().includes(q)
        )
      : [...LOCAL_SYMBOLS];
    renderList();
  });

  renderList();
  // Auto-select first symbol so the bridge has something to send.
  if (LOCAL_SYMBOLS.length) selectSymbol(LOCAL_SYMBOLS[0]);
}
