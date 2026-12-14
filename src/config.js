/**
 * config.js — central runtime configuration.
 *
 * Faraz Chart iframe URL. Swap this single constant once the real
 * chart endpoint is known (dev/staging/prod).
 */
export const FARAZ_CHART_URL = 'https://chart.faraz.ir/?placeholder=1';

/** Where the postMessage bridge listens/sends. '*' until origins are finalized. */
export const FARAZ_ORIGIN = '*';

/**
 * URL params appended to FARAZ_CHART_URL to hide Faraz chrome.
 * Stage 1 isolation strategy #1 — no cooperation from Faraz needed.
 * Adjust once the real Faraz param names are confirmed.
 */
export const FARAZ_CHROME_PARAMS = {
  fullscreen: '1',
  chrome: 'hide',
  embed: 'true',
};

/** Selector list of Faraz chrome elements to hide (Stage 1 isolation). */
export const FARAZ_CHROME_SELECTORS = [
  // Adjust once real DOM of Faraz chart is inspected.
  '.navbar',
  '.header',
  '.sidebar',
  '.footer',
  '#toolbar',
  '[data-chrome="true"]',
];

/**
 * Symbol sync bridge gate. Keep disabled until Stage 2 verifies the
 * Faraz postMessage protocol (event names, payload shape, acks).
 */
export const SYMBOL_SYNC_ENABLED = false;

/**
 * Local symbols shown in the left panel before/without bridge sync.
 * Replace with a real feed or keep as static scaffold data.
 */
export const LOCAL_SYMBOLS = [
  { id: 'IRO1MSMI0001', name: 'فولاد', shortName: 'FOLAD', exchange: 'TSE' },
  { id: 'IRO1FOLD0001', name: 'فملی', shortName: 'FAMILY', exchange: 'TSE' },
  { id: 'IRO1SHZ9001', name: 'شپنا', shortName: 'SHPNA', exchange: 'TSE' },
  { id: 'IRO1BANK0001', name: 'وبملت', shortName: 'BMELT', exchange: 'TSE' },
  { id: 'IRO1KHOC0001', name: 'خودرو', shortName: 'KHODR', exchange: 'TSE' },
];
