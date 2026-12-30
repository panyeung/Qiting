const cacheName = "qiting-v33-" + self.registration.scope;
const files = [
  "index.html",
  "manifest.webmanifest",
  "seal.svg",
  "audio/dusk.mp3",
  "audio/spring.mp3",
  ...[
    "wood_floor",
    "stone_wall_02",
    "plastered_wall_02",
    "rocky_terrain_02",
  ].flatMap((m) =>
    ["diff", "nor_gl", "rough"].map((s) => "maps/" + m + "_" + s + ".jpg"),
  ),
].map((f) => new URL(f, self.registration.scope).href);
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(cacheName).then((c) => c.addAll(files))),
);
self.addEventListener("fetch", (event) => {
  const url =
    event.request.url === self.registration.scope
      ? files[0]
      : event.request.url;
  if (!files.includes(url) || event.request.method !== "GET") return;
  event.respondWith(
    caches.open(cacheName).then(async (c) => {
      try {
        const res = await fetch(url);
        if (res.ok) await c.put(url, res.clone());
        return res;
      } catch {
        return c.match(url);
      }
    }),
  );
});
