const CACHE = "wateera-shell-v2";
self.addEventListener("install", (event) => event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(["/app", "/icons/wateera-192.png"]))));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || event.request.mode !== "navigate" || url.origin !== self.location.origin || url.pathname !== "/app" || url.search) return;
  event.respondWith(fetch(event.request).catch(async () => (await caches.match("/app")) ?? Response.error()));
});
self.addEventListener("push", (event) => { const data = event.data?.json() ?? { title: "Wateera", body: "A routine is due." }; event.waitUntil(self.registration.showNotification(data.title, { body: data.body, icon: "/icons/wateera-192.png", badge: "/icons/wateera-192.png", data: { url: data.url || "/app" } })); });
self.addEventListener("notificationclick", (event) => { event.notification.close(); event.waitUntil(clients.openWindow(event.notification.data?.url || "/app")); });
