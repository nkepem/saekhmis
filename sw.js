/* Service worker — Saekhmis : cache l'app pour un usage hors-ligne. */
// Le nom du cache est dérivé du contenu de ASSETS : `node engine/build-web.mjs` réécrit la ligne CACHE.
// Ne pas l'éditer à la main (un test d'engine/ échoue si elle est périmée).
const CACHE_PREFIX = "saekhmis-";
const CACHE = CACHE_PREFIX + "f35c1cc0";
const ASSETS = ["./", "index.html", "app.html", "merci.html", "exercises.js", "app.js", "manifest.json", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  // Ne supprime que NOS anciens caches : d'autres apps peuvent partager la même origine.
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return; // le formulaire e-mail (POST) passe directement au réseau
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
