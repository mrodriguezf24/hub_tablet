// Service worker mínimo. Solo guarda los sonidos (/sounds/) la primera vez que se piden, para que sigan sonando sin conexión.
const SONIDOS = 'hub-sonidos-v1'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith('/sounds/')) return
  // Primero lo guardado; si no está, la red y se guarda. El manifiesto lotes.json va primero a la red para ver cambios.
  const primeroRed = url.pathname.endsWith('/lotes.json')
  e.respondWith(
    caches.open(SONIDOS).then(async (cache) => {
      const guardado = await cache.match(e.request)
      if (guardado && !primeroRed) return guardado
      try {
        const r = await fetch(e.request)
        if (r.ok) cache.put(e.request, r.clone())
        return r
      } catch (err) {
        if (guardado) return guardado
        throw err
      }
    }),
  )
})
