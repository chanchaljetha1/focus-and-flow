// Bump this on every release: the activate handler deletes all other caches,
// so a new name forces every installed device to drop its stale shell cache.
const CACHE_NAME = "ff-v5";

const SHELL_URLS = [
  "/",
  "/welcome",
  "/today",
  "/break",
  "/close",
  "/close/done",
  "/garden",
  "/cafe",
  "/rhythm",
  "/onboarding",
];

const AUDIO_URLS = [
  "/audio/rain.ogg",
  "/audio/lofi.ogg",
  "/audio/still-jazz.ogg",
  "/audio/quiet-momentum.ogg",
  "/audio/forest.ogg",
];

// Install: pre-cache shell. Audio is cached lazily on first fetch.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS))
  );
  self.skipWaiting();
});

// Activate: remove old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch strategy:
// - Audio files: cache-first (large, never change)
// - JS/CSS/_next static: cache-first
// - Navigation (HTML): network-first with cache fallback
// - Everything else: network-first
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle same-origin requests
  if (url.origin !== self.location.origin) return;

  const isAudio = AUDIO_URLS.some((a) => url.pathname === a);
  const isStatic = url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");
  const isImage = url.pathname.startsWith("/images/");
  const isNavigation = request.mode === "navigate";

  if (isAudio || isStatic) {
    // Cache-first
    event.respondWith(
      caches.match(request).then(
        (cached) => cached ?? fetchAndCache(request)
      )
    );
    return;
  }

  if (isNavigation) {
    // Network-first with a short ceiling, so a weak phone connection does not
    // leave an installed app staring at a blank browser surface indefinitely.
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  if (isImage) {
    event.respondWith(
      fetchAndCache(request).catch(() => caches.match(request))
    );
    return;
  }

  // Default: network-first
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});

async function fetchAndCache(request) {
  const cache = await caches.open(CACHE_NAME);
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function networkFirstNavigation(request) {
  const network = fetch(request).then(async (res) => {
    if (res.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, res.clone());
    }
    return res;
  });

  const timeout = new Promise((_, reject) => {
    setTimeout(() => reject(new Error("navigation timeout")), 4000);
  });

  try {
    return await Promise.race([network, timeout]);
  } catch {
    return (await caches.match(request)) ?? (await caches.match("/"));
  }
}
