const CACHE_NAME = 'himart-content-studio-v15';
const ASSETS = [
  './',
  './index.html',
  './data.js?v=15',
  './ui-core.js?v=15',
  './ui-views.js?v=15',
  './ui.js?v=15',
  './manifest.webmanifest',
  './icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 구글 시트·Apps Script·드라이브 미디어는 항상 실시간 네트워크 우선
  if (
    url.hostname.includes('script.google.com') ||
    url.hostname.includes('googleusercontent.com') ||
    url.hostname.includes('docs.google.com') ||
    url.hostname.includes('drive.google.com')
  ) {
    event.respondWith(
      fetch(req).catch(() => caches.match(req))
    );
    return;
  }

  // 앱 자체 정적 파일(HTML/JS/아이콘)은 캐시 0.01초 즉시 반환 + 백그라운드 최신화(Stale-While-Revalidate)
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cachedRes) => {
          const networkFetch = fetch(req)
            .then((freshRes) => {
              if (freshRes && freshRes.ok) {
                cache.put(req, freshRes.clone());
              }
              return freshRes;
            })
            .catch(() => cachedRes);
          return cachedRes || networkFetch;
        })
      )
    );
    return;
  }

  event.respondWith(
    fetch(req).catch(() => caches.match(req))
  );
});
