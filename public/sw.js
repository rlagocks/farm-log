// 농사일지 서비스 워커: 인터넷이 끊겼을 때 안내 화면만 보여줌.
// 일지 데이터(API)는 저장하지 않고 항상 서버에서 새로 받음.
const CACHE = "farmlog-v1";
const OFFLINE = "/offline.html";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, "/icons/icon-192.png"])));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // 화면 이동: 인터넷 먼저, 안 되면 안내 화면
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
    return;
  }
  // 빌드된 JS/CSS (파일 이름에 해시가 있어 안 바뀜): 저장해 두고 재사용
  if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })),
    );
  }
});

// 아이콘: 인터넷 먼저, 안 되면 저장해 둔 것
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === "GET" && url.origin === location.origin && url.pathname.startsWith("/icons/")) {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
  }
});
