/* Service Worker
 * ・アプリ本体(HTML/アイコン等)をキャッシュして、ホーム画面から素早く起動できるようにする
 * ・GAS の API 通信 (script.google.com / googleusercontent.com) は一切キャッシュしない
 * ・画面を更新したときは CACHE_VERSION を上げる
 */
const CACHE_VERSION = "v1";
const CACHE_NAME = "device-loan-" + CACHE_VERSION;
const APP_SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png"
];
const LIB_URL_PART = "unpkg.com/html5-qrcode";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("device-loan-") && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;   // POST (API) は素通し

  const url = new URL(req.url);

  // スキャナーライブラリ: キャッシュ優先 (バージョン固定のURLなので更新不要)
  if (req.url.includes(LIB_URL_PART)) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      }))
    );
    return;
  }

  // 同一オリジン(自分のアプリ)のみ扱う。GAS等の外部通信には関与しない
  if (url.origin !== self.location.origin) return;

  // ネットワーク優先 → 失敗したらキャッシュ (更新がすぐ反映され、オフラインでも画面は開ける)
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match("index.html")))
  );
});
