/**
 * Uygulama kilidi ekranı. Kilit yalnızca arayüzü örter; veriler cihazda şifrelenmez (bkz. Gizlilik sayfası).
 * Uygulama arka plana alınıp 60 saniyeden uzun kalınca yeniden kilitlenir.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { BrandSymbol } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { getLock, verifyPin } from '../../lib/lock'

const RELOCK_MS = 60_000

export function LockGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'checking' | 'locked' | 'open'>('checking')
  const hiddenAt = useRef<number | null>(null)

  useEffect(() => {
    getLock().then(l => setState(l ? 'locked' : 'open')).catch(() => setState('open'))
    const onVis = async () => {
      if (document.visibilityState === 'hidden') { hiddenAt.current = Date.now(); return }
      if (hiddenAt.current && Date.now() - hiddenAt.current > RELOCK_MS && (await getLock())) setState('locked')
      hiddenAt.current = null
    }
    const onLockNow = () => setState('locked')
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('cep:lock-now', onLockNow)
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('cep:lock-now', onLockNow) }
  }, [])

  if (state === 'checking') return null
  if (state === 'locked') return <LockScreen onUnlock={() => setState('open')} />
  return <>{children}</>
}

function LockScreen({ onUnlock }: { onUnlock(): void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [wait, setWait] = useState(0)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (wait <= 0) return
    const id = window.setInterval(() => setWait(w => Math.max(0, w - 1000)), 1000)
    return () => window.clearInterval(id)
  }, [wait > 0]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = useCallback(async (value: string) => {
    setBusy(true)
    const r = await verifyPin(value)
    setBusy(false)
    if (r.ok) { onUnlock(); return }
    setPin('')
    setWait(r.waitMs)
    setError(r.waitMs ? 'Çok fazla hatalı deneme.' : 'PIN hatalı.')
  }, [onUnlock])

  const press = (d: string) => {
    if (busy || wait > 0 || pin.length >= 6) return
    const next = pin + d
    setPin(next)
    setError('')
    if (next.length === 6) submit(next)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') setPin(p => p.slice(0, -1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <main className="lock-screen" aria-label="Uygulama kilidi">
      <BrandSymbol size={56} />
      <h1 style={{ fontSize: 22 }}>Cep kilitli</h1>
      <p className="small muted">Devam etmek için 6 haneli PIN’ini gir.</p>
      <div className="pin-dots" aria-label={`${pin.length} hane girildi`} role="status">
        {Array.from({ length: 6 }, (_, i) => <i key={i} data-on={i < pin.length} />)}
      </div>
      <p className="small expense" role="alert" style={{ minHeight: 20 }}>{wait > 0 ? `${error} ${Math.ceil(wait / 1000)} sn bekleyin.` : error}</p>
      <div className="keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => <button key={d} type="button" onClick={() => press(d)} disabled={wait > 0}>{d}</button>)}
        <span />
        <button type="button" onClick={() => press('0')} disabled={wait > 0}>0</button>
        <button type="button" aria-label="Sil" onClick={() => setPin(p => p.slice(0, -1))}><Icon name="arrow-left" /></button>
      </div>
      <p className="xsmall faint" style={{ maxWidth: 320, textAlign: 'center' }}>PIN’ini unutursan uygulama verisini tarayıcı ayarlarından silmen gerekir; bu nedenle düzenli yedek al.</p>
    </main>
  )
}
