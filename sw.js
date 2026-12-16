const CACHE_NAME = 'nexus-store-v3.2-modular-v1797355800005';
const ASSETS_TO_CACHE = [
  './index.html',
  './styles.css',
  './app.js',
  "./js/state.js", "./js/core-bridge.js", "./js/utils.js",
  "./js/firebase-store.js",
  "./js/phones.js",
  "./js/accessories.js",
  "./js/wallet.js",
  "./js/history.js",
  "./js/modals.js",
  "./js/features/exchange-gap.js",
  "./js/features/pnl-report.js",
  "./js/features/trade-in.js",
   "./js/features/repair-flow.js",
   "./js/features/warranty-radar.js",
   "./js/features/auto-combos.js"
 ];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS_TO_CACHE)));
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Excluir Firebase y APIs externas
  if (url.origin.includes('gstatic.com') || url.origin.includes('googleapis.com') || url.origin.includes('dolarapi.com') || url.origin.includes('er-api.com')) {
    return event.respondWith(fetch(event.request));
  }

  // Estrategia Network-First para assets
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clonedResponse = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, clonedResponse));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
