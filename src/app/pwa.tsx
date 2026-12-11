/**
 * Service Worker kaydı ve güvenli güncelleme. Yeni sürüm bulunduğunda zorla yenileme yapılmaz;
 * kullanıcı uygun anda "Güncelle"ye basar. Açık bir finansal işlem formu varken (busy) uyarı gösterilmez.
 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Icon } from '../components/ui/Icon'
import { Button } from '../components/ui'

let waiting: ServiceWorker | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())
let busyCount = 0

/** Kritik akışlar (işlem kaydı, yedekleme, içe aktarma) sırasında güncellemeyi ertelemek için */
export function useBusy(active: boolean) {
  useEffect(() => {
    if (!active) return
    busyCount++
    emit()
    return () => {
      busyCount--
      emit()
    }
  }, [active])
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return
  // İlk kurulumda (henüz denetleyici yokken) clients.claim() controllerchange tetikler; bu bir güncelleme değildir,
  // sayfa yenilenmemelidir (kullanıcının yazdığı form girdisi kaybolur). Yalnızca mevcut bir sürüm değiştiğinde yenilenir.
  const hadController = Boolean(navigator.serviceWorker.controller)
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
      const track = (w: ServiceWorker | null) => {
        if (!w) return
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) {
            waiting = w
            emit()
          }
        })
      }
      if (reg.waiting && navigator.serviceWorker.controller) {
        waiting = reg.waiting
        emit()
      }
      reg.addEventListener('updatefound', () => track(reg.installing))
      setInterval(() => reg.update().catch(() => undefined), 60 * 60 * 1000)
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => undefined) })
      let reloaded = false
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloaded || !hadController) return
        reloaded = true
        location.reload()
      })
    } catch {
      /* SW desteklenmiyor veya kayıt başarısız: uygulama çevrimiçi çalışmaya devam eder */
    }
  })
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function useOfflineReady() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let cancelled = false
    const check = async () => {
      if (!('serviceWorker' in navigator) || !('caches' in window)) return
      const keys = await caches.keys()
      const cep = keys.find(k => k.startsWith('cep-static-'))
      if (!cep || !navigator.serviceWorker.controller) return
      const cache = await caches.open(cep)
      const hasShell = Boolean(await cache.match('/'))
      if (!cancelled) setReady(hasShell)
    }
    check().catch(() => undefined)
    return () => { cancelled = true }
  }, [])
  return ready
}

export function UpdateBanner() {
  const state = useSyncExternalStore(subscribe, () => `${Boolean(waiting)}:${busyCount}`)
  const [hasWaiting, busy] = [state.startsWith('true'), Number(state.split(':')[1]) > 0]
  if (!hasWaiting || busy) return null
  return (
    <div className="banner" role="status" style={{ maxWidth: 'var(--content-max)', margin: '0 auto 16px' }}>
      <Icon name="download" />
      <div className="grow">Cep’in yeni bir sürümü hazır. Verileriniz korunur.</div>
      <Button size="sm" onClick={() => waiting?.postMessage({ type: 'SKIP_WAITING' })}>Güncelle</Button>
    </div>
  )
}

interface BeforeInstallPromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferredPrompt: BeforeInstallPromptEvent | null = null
const installListeners = new Set<() => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault()
    deferredPrompt = e as BeforeInstallPromptEvent
    installListeners.forEach(l => l())
  })
}
export function useInstallPrompt() {
  const has = useSyncExternalStore(cb => { installListeners.add(cb); return () => installListeners.delete(cb) }, () => Boolean(deferredPrompt))
  return has ? async () => {
    const p = deferredPrompt
    deferredPrompt = null
    installListeners.forEach(l => l())
    await p?.prompt()
  } : null
}

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}
