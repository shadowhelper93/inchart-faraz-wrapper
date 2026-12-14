# Inchart — Faraz Chart Frontend (Option 1: Iframe Wrapper)

Full-page iframe wrapper around the Faraz trading chart. All surrounding
chrome (topbar, symbols list, details panel, auth UI) belongs to Inchart;
only the chart window itself is the Faraz iframe.

> NOTE: This tree is a standalone scaffold. The real `inchart-frontend`
> git repo can be dropped in later — no history was touched.

## Layout

```
index.html                    shell markup: topbar, panels, iframe container, auth modal
styles/main.css               dark trading-terminal theme (older reference style)
src/main.js                   bootstrap — wires everything together
src/config.js                 FARAZ_CHART_URL + isolation params + feature gates
src/data/                     (static data lives in config.js LOCAL_SYMBOLS for now)
src/modules/ui/symbols.js     left-panel list: render, filter, symbol-change event
src/modules/chart/iframe-manager.js   <iframe> lifecycle, overlay, status hook
src/modules/chart/isolation.js        chrome-hiding strategies (see below)
src/modules/chart/symbol-bridge.js    postMessage bridge (Stage 2, gated OFF)
src/modules/auth/auth.js      auth state, manual-login modal, retry
```

## Running

Static ES modules — serve over HTTP (not `file://`):

```bash
cd inchart-frontend
python3 -m http.server 8080
# open http://localhost:8080
```

## Configuration (src/config.js)

| Constant | Purpose |
|---|---|
| `FARAZ_CHART_URL` | The Faraz chart page embedded in the iframe. Swap once the real endpoint (dev/staging/prod) is confirmed. |
| `FARAZ_ORIGIN` | postMessage target origin. `'*'` until origins are finalized. |
| `FARAZ_CHROME_PARAMS` | Query params appended to the URL to hide Faraz chrome (e.g. `?fullscreen=1`). Adjust when real param names are confirmed. |
| `FARAZ_CHROME_SELECTORS` | Selector list of Faraz chrome elements hidden by injected CSS (same-origin only). |
| `SYMBOL_SYNC_ENABLED` | Gate for the symbol postMessage bridge. Keep `false` until Stage 2 end-to-end passes. |

## How isolation works (hiding Faraz chrome)

Three strategies, in order of preference:

1. **URL params** — `FARAZ_CHROME_PARAMS` are appended on every iframe load.
   Zero cooperation needed from the remote side, but param names must be
   confirmed against the real Faraz app.
2. **CSS injection (same-origin only)** — if the iframe document is
   reachable, a `<style id="inchart-isolation">` is injected that
   `display:none`s every selector in `FARAZ_CHROME_SELECTORS`. A
   MutationObserver re-applies it if Faraz re-renders.
3. **CSS clip (cross-origin fallback)** — the container clips the iframe so
   chrome outside the chart canvas is visually hidden.

Cross-origin iframes can NOT have their DOM manipulated directly (Same-Origin
Policy) — strategy 2 only works if Faraz is served same-origin or a
cooperative postMessage mode exists (Stage 2).

## Auth & session setup

**Automated pre-load injection:** `src/modules/auth/auth.js` initializes
against the iframe and polls for auth state. Token injection into the
iframe's `localStorage`/cookies is only possible same-origin; the module
documents the hooks for it (see `retryAuthInjection`).

**Manual login fallback (documented path):**
1. Open the app; if the iframe shows the Faraz login page, click the
   **Auth** button in the topbar for instructions.
2. Enter credentials **directly inside the iframe** — this is the same
   browser session, so session cookies for the Faraz origin are shared.
3. The chart reloads automatically once authenticated. If not, click
   **Retry injection** in the modal (reloads the iframe with fresh session).

Cross-origin note: if automated injection is blocked, manual login inside
the iframe is the supported path — cookies set by the Faraz origin inside
the iframe are automatically sent on all subsequent Faraz requests.

## Stage 2 — symbol sync bridge (deferred until Stage 1 passes)

`src/modules/chart/symbol-bridge.js` is implemented but gated
(`SYMBOL_SYNC_ENABLED = false`). Flow:

```
Parent UI (symbols.js)  --window 'symbol-change' CustomEvent-->  symbol-bridge
symbol-bridge           --iframe.postMessage({type:'symbol',…})-->  Faraz iframe
Faraz iframe            --postMessage({type:'symbol-ack'|'symbol-err'})-->  parent
```

To enable: verify the Faraz postMessage protocol (event names, payload
shape, acks), then flip `SYMBOL_SYNC_ENABLED = true` in `src/config.js`
and set `FARAZ_ORIGIN` to the real origin.

## Guardrails honored

- Modular deliverables; no git history, system clock, or file metadata touched.
- Option 2 (JS bundle extraction + API mocking) NOT implemented.
