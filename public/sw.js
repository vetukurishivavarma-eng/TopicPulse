/* TopicPulse service worker: web push + notification clicks. */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "TopicPulse", body: event.data ? event.data.text() : "You have a new market alert." };
  }
  const title = data.title || "TopicPulse alert";
  const body = data.body || "A market-moving story broke. Open TopicPulse for the brief.";
  const url = data.url || "/dashboard";
  const options = {
    body,
    tag: data.tag || "topicpulse-alert",
    renotify: true,
    data: { url },
    badge: "/icon.svg",
    icon: "/icon.svg",
    vibrate: [120, 60, 120],
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/dashboard";
  const url = new URL(target, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          if ("navigate" in client) client.navigate(url).catch(() => {});
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
