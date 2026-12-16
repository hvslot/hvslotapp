self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SHOW_NOTIFICATION" && data.payload) {
    const { title, body, url, tag } = data.payload;
    event.waitUntil(
      self.registration.showNotification(title || "HVSlot Alert", {
        body: body || "",
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag: tag || "hvslot-alert",
        renotify: true,
        data: { url: url || "/" }
      })
    );
  }
});

// Opens or focuses the exact booking, pre-order, or chat thread on alert tap
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          if ("navigate" in client) {
            client.navigate(targetUrl).catch(() => {});
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
