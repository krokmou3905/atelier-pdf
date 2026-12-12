/* Service worker d'Atelier PDF : tout est mis en cache à la première visite,
   puis l'app démarre sans réseau. Change VERSION pour forcer une mise à jour des bibliothèques/polices. */
const VERSION = "atelier-pdf-v1";

// Indispensable : si l'un de ces fichiers manque, l'installation échoue (on ne veut pas d'app « à moitié hors-ligne »).
const CORE = [
  "./", "index.html", "manifest.webmanifest",
  "vendor/pdf-lib.min.js", "vendor/pdf.min.js", "vendor/pdf.worker.min.js",
  "fonts/fonts.css",
  "fonts/bricolage-grotesque-latin-700-normal.woff2", "fonts/bricolage-grotesque-latin-800-normal.woff2",
  "fonts/ibm-plex-sans-latin-400-normal.woff2", "fonts/ibm-plex-sans-latin-600-normal.woff2",
  "fonts/ibm-plex-sans-cyrillic-400-normal.woff2", "fonts/ibm-plex-sans-cyrillic-600-normal.woff2",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png"
];
// Facultatif : on les met en cache s'ils existent.
const OPTIONAL = ["favicon.svg", "favicon-32.png", "apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(CORE);
    await Promise.all(OPTIONAL.map(u => c.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Cache d'abord (démarrage instantané, même hors-ligne), puis mise à jour discrète en arrière-plan.
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === "navigate" ? await c.match("index.html") : undefined);
    const refresh = fetch(req, { cache: "no-cache" }).then(r => { if (r.ok) c.put(req, r.clone()); return r }).catch(() => null);
    if (hit) { e.waitUntil(refresh); return hit }
    const r = await refresh;
    return r || new Response("Hors-ligne", { status: 503, statusText: "Offline" });
  })());
});
