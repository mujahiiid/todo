const CACHE = "ritual-shell-v1";
self.addEventListener("install", (event) => event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(["/app", "/icons/icon.svg"]))));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || event.request.mode !== "navigate" || url.origin !== self.location.origin || url.pathname !== "/app" || url.search) return;
  event.respondWith(fetch(event.request).catch(async () => (await caches.match("/app")) ?? Response.error()));
});
self.addEventListener("push", (event) => { const data = event.data?.json() ?? { title: "Ritual", body: "A routine is due." }; event.waitUntil(self.registration.showNotification(data.title, { body: data.body, icon: "/icons/icon.svg", badge: "/icons/icon.svg", data: { url: data.url || "/app" } })); });
self.addEventListener("notificationclick", (event) => { event.notification.close(); event.waitUntil(clients.openWindow(event.notification.data?.url || "/app")); });
