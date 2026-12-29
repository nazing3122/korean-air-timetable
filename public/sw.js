// 대한항공 노선별 타임테이블 PWA 오프라인 Service Worker
// - timetable.json: Network-First (온라인 시 최신 데이터 즉시 반영, 비행기 모드 시 캐시 자동 제공)
// - 앱 쉘/폰트/아이콘: Stale-While-Revalidate (오프라인에서도 앱 실행 및 벡터 PDF 생성 가능)

const CACHE_NAME = 'ke-timetable-v4';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest?v=2025',
  './favicon.svg?v=2025',
  './data/timetable.json',
  './fonts/NanumGothic-Regular.ttf',
  './fonts/NanumGothic-Bold.ttf',
  './icons/icon-192.png?v=2025',
  './icons/icon-512.png?v=2025',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 1) timetable.json: Network-First → 오프라인(비행기 모드) 시 마지막 캐시 제공
  if (url.pathname.endsWith('/data/timetable.json')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put('./data/timetable.json', copy));
          }
          return response;
        })
        .catch(() =>
          caches
            .match('./data/timetable.json')
            .then((res) => res || caches.match(request))
        )
    );
    return;
  }

  // 2) 페이지 네비게이션: Network-First → 오프라인 시 캐시된 index.html 제공
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then((res) => res || caches.match('./index.html'))
        )
    );
    return;
  }

  // 3) 정적 리소스(JS/CSS/TTF 폰트/아이콘): Cache-First + 백그라운드 갱신
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
