const CACHE_NAME = 'nexus-store-v7.5-fees';
const ASSETS_TO_CACHE = [
  './', './index.html', './styles.css', './app.js', './manifest.json',
  './js/state.js', './js/core-bridge.js', './js/utils.js',
  './js/firebase-store.js', './js/phones.js', './js/accessories.js',
  './js/wallet.js', './js/history.js', './js/modals.js',
  './js/features/exchange-gap.js', './js/features/pnl-report.js',
  './js/features/trade-in.js', './js/features/repair-flow.js',
  './js/features/warranty-radar.js', './js/features/auto-combos.js',
  './js/features/security.js',
  './js/features/mobile-gestures.js',
  './js/features/privacy-mode.js',
  './js/features/sheet-drag.js',
  './js/features/tools-drawer.js',
  './js/features/receivables.js',
  './js/features/rate-calculator.js',
  './js/features/import-batches.js',
  './js/features/ledger.js',
  './js/features/ledger-statement.js',
  './js/features/imei-passport.js',
  './js/features/crm.js',
  './js/features/receipt-generator.js',
  './js/features/receipt-config.js'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS_TO_CACHE)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.hostname.includes('googleapis.com') || url.hostname.includes('dolarapi.com') || url.hostname.includes('er-api.com') || url.hostname.includes('exchangerate-api.com')) return;

  if (url.hostname.includes('gstatic.com')) {
    e.respondWith(
      caches.match(e.request).then((cached) => cached || fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(e.request, copy));
        return res;
      }))
    );
    return;
  }

  e.respondWith(
    fetch(e.request).then((res) => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(e.request.mode === 'navigate' ? './index.html' : e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request.mode === 'navigate' ? './index.html' : e.request, { ignoreSearch: true }))
  );
});
