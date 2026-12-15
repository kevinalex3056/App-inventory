const CACHE_NAME = 'nexus-store-v1';
const ASSETS_TO_CACHE = [
  './index.html',
  './styles.css',
  './app.js'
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
