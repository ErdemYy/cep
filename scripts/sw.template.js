/* Cep Service Worker — yalnızca uygulamanın kendi statik dosyalarını önbelleğe alır.
 * Finansal veri önbelleğe alınmaz ve ağa gönderilmez (uygulama verisi IndexedDB'de yereldir).
 * Yeni sürüm "waiting" durumunda bekler; kullanıcı "Güncelle" deyince etkinleşir. */
const CACHE = '__CACHE_VERSION__'
const PRECACHE = __PRECACHE__

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    // Tek dosya hatası tüm kurulumu bozmasın diye tek tek eklenir; kabuk zorunludur.
    await cache.add(new Request('/', { cache: 'reload' }))
    await Promise.all(PRECACHE.filter(u => u !== '/').map(u => cache.add(new Request(u, { cache: 'reload' })).catch(() => undefined)))
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(k => k.startsWith('cep-static-') && k !== CACHE).map(k => caches.delete(k)))
    await self.clients.claim()
  })())
})

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname === '/sw.js') return
  // Sayfa gezintileri: önce ağ (güncel kabuk), çevrimdışıysa önbellekteki kabuk.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const res = await fetch(req)
        if (res.ok) return res
        throw new Error('bad status')
      } catch {
        const cache = await caches.open(CACHE)
        return (await cache.match('/')) || Response.error()
      }
    })())
    return
  }
  // Statik varlıklar: önce önbellek (dosya adları içerik özetlidir).
  event.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const hit = await cache.match(req, { ignoreSearch: true, ignoreVary: true })
    if (hit) return hit
    const res = await fetch(req)
    if (res.ok && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/brand/'))) cache.put(req, res.clone()).catch(() => undefined)
    return res
  })())
})
