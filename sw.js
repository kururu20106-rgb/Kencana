/* Service worker KCA 10,2: cache PWA + push pemberitahuan.
   Scope-nya folder GitHub Pages ini (./), jadi tetap benar di subpath
   https://kururu20106-rgb.github.io/Kencana/
   Permintaan ke Firebase/Google tidak disentuh cache. */
importScripts("push-config.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.5/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.5/firebase-messaging-compat.js");

const CACHE = "kca-10-2-v2";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match("./")))
  );
});

/* Push saat aplikasi tertutup/tab latar belakang.
   Server mengirim data-only message, jadi handler inilah yang
   menampilkan notifikasi (tidak dobel dengan notifikasi otomatis). */
try {
  const cfg = self.KCA_PUSH_CONFIG || {};
  if (cfg.firebase && cfg.firebase.messagingSenderId &&
      cfg.firebase.messagingSenderId.indexOf("ISI_") !== 0 &&
      cfg.firebase.appId && cfg.firebase.appId.indexOf("ISI_") !== 0) {
    firebase.initializeApp(cfg.firebase);
    const messaging = firebase.messaging();
    messaging.onBackgroundMessage((payload) => {
      const d = (payload && payload.data) || {};
      const title = d.title || "Pemberitahuan baru KCA 10,2";
      const body = d.body || "Ada pemberitahuan baru dari Admin kelas.";
      const url = d.url || "./?halaman=pemberitahuan";
      self.registration.showNotification(title, {
        body: body,
        icon: "icon-192.png",
        badge: "icon-192.png",
        tag: "kca-info-" + (d.announcementId || "baru"),
        renotify: true,
        data: { url: url, announcementId: d.announcementId || "" }
      });
    });
  }
} catch (e) { /* cache PWA tetap jalan walau push belum dipasang */ }

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || "./?halaman=pemberitahuan";
  const targetUrl = new URL(target, self.registration.scope).href;
  e.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.indexOf(self.registration.scope) === 0 && "focus" in client) {
          client.postMessage({ type: "kb-open-announcements" });
          return client.focus();
        }
      }
      return clients.openWindow(targetUrl);
    })
  );
});
