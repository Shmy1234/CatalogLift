self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open("cataloglift-v1")
      .then((c) => c.addAll(["/offline.html", "/brand/mark.svg"])),
  ),
);
self.addEventListener("fetch", (event) => {
  if (event.request.mode === "navigate")
    event.respondWith(
      fetch(event.request).catch(() => caches.match("/offline.html")),
    );
  else if (new URL(event.request.url).pathname === "/brand/mark.svg")
    event.respondWith(caches.match("/brand/mark.svg"));
});
