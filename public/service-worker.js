// Cambia el número de versión cada vez que publiques cambios.
const CACHE = "tienda-abarrotes-v2";

// Archivos base que se guardan al instalar (la "cáscara" de la app).
// Los .js y .css de Vite tienen nombres con hash, por eso NO se listan aquí:
// se guardan solos la primera vez que se cargan (ver evento fetch).
const PRECACHE = [
  "/",
  "/index.html",
  "/offline.html",
  "/manifest.json",
  "/favicon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png"
];

// 1) INSTALL: guarda los archivos base en caché
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

// 2) ACTIVATE: borra cachés de versiones anteriores
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// 3) FETCH: decide si responde desde la red o desde el caché
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  // Solo GET del mismo origen. La API (localhost:3000 / Render) pasa directo a la red.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Páginas (navegación): primero red, si falla usa el caché
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        const cache = await caches.open(CACHE);
        cache.put("/index.html", response.clone());
        return response;
      } catch {
        return (await caches.match("/index.html")) ||
               (await caches.match("/offline.html")) ||
               new Response("Sin conexión", { status: 503 });
      }
    })());
    return;
  }

  // Archivos estáticos (js, css, imágenes): primero caché, si no está va a la red y lo guarda
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE);
        cache.put(request, response.clone());
      }
      return response;
    } catch {
      return new Response("Sin conexión", { status: 503 });
    }
  })());
});
