const CACHE_NAME = 'vibe-order-v1';
const urlsToCache = [
  '/',
  '/manifest.json',
  // 필요한 정적 파일들 추가
];

// 설치 이벤트
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(urlsToCache);
      })
  );
  self.skipWaiting();
});

// 활성화 이벤트
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// 페치 이벤트 - 캐시 우선 전략
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // 캐시에 있으면 캐시에서 반환
        if (response) {
          return response;
        }
        // 없으면 네트워크에서 가져옴
        return fetch(event.request)
          .then((response) => {
            // 유효한 응답이고 GET 요청인 경우에만 캐시
            if (!response || response.status !== 200 || response.type !== 'basic' || event.request.method !== 'GET') {
              return response;
            }

            const responseToCache = response.clone();
            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(event.request, responseToCache);
              });

            return response;
          })
          .catch(() => {
            // 오프라인일 때 기본 오프라인 페이지 반환 (필요시 구현)
            return new Response('오프라인 모드입니다. 인터넷 연결을 확인해주세요.', {
              status: 503,
              statusText: 'Service Unavailable'
            });
          });
      })
  );
});