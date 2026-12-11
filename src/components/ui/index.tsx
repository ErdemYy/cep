import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'
import { usePrefs } from '../../app/prefs'
import { formatMoney, type CurrencyCode } from '../../domain/money'
import { WORDMARK } from '../../assets/brand/wordmark'

// ---------------------------------------------------------------- Money

/** Tutar gösterimi. Bakiye gizleme açıkken değer DOM'a ve erişilebilirlik ağacına hiç yazılmaz. */
export function Money({ minor, currency = 'TRY', sign, tone, className = '', whole, alwaysShow }: {
  minor: number; currency?: CurrencyCode; sign?: 'auto' | 'always' | 'never'; tone?: 'auto' | 'none'; className?: string; whole?: boolean; alwaysShow?: boolean
}) {
  const { hidden } = usePrefs()
  if (hidden && !alwaysShow) {
    return <span className={`amount ${className}`} aria-label="Gizli tutar">••••••</span>
  }
  const toneClass = tone === 'auto' ? (minor < 0 ? 'expense' : minor > 0 ? 'income' : '') : ''
  return <span className={`amount ${toneClass} ${className}`}>{formatMoney(minor, currency, { sign, whole })}</span>
}

export function useMoneyText() {
  const { hidden } = usePrefs()
  return useCallback((minor: number, currency: CurrencyCode = 'TRY', opts: { sign?: 'auto' | 'always' | 'never'; whole?: boolean } = {}) => (hidden ? '••••••' : formatMoney(minor, currency, opts)), [hidden])
}

// ---------------------------------------------------------------- Buttons

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'danger-solid'; size?: 'sm' | 'md' | 'lg'; block?: boolean; loading?: boolean; icon?: string }

export function Button({ variant = 'primary', size = 'md', block, loading, icon, children, className = '', disabled, type = 'button', ...rest }: BtnProps) {
  return (
    <button type={type} className={`btn btn-${variant} ${size !== 'md' ? `btn-${size}` : ''} ${block ? 'btn-block' : ''} ${className}`} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <span className="spinner" aria-hidden /> : icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  )
}
export const PrimaryButton = (p: BtnProps) => <Button {...p} variant="primary" />
export const SecondaryButton = (p: BtnProps) => <Button {...p} variant="secondary" />

export function IconButton({ icon, label, variant, size, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: string; label: string; variant?: 'plain' | 'brand'; size?: 'sm' }) {
  return (
    <button type="button" className={`icon-btn ${variant ?? ''} ${size ?? ''} ${className}`} aria-label={label} title={label} {...rest}>
      <Icon name={icon} />
    </button>
  )
}

// ---------------------------------------------------------------- Brand

export function BrandSymbol({ size = 32, dark }: { size?: number; dark?: boolean }) {
  const blade = dark ? '#A0E9B2' : 'var(--brand-mark, #143D2A)'
  const pill = dark ? '#5F8F6C' : 'var(--brand-mark-2, #A9C4AE)'
  return (
    <svg viewBox="8 8 52 52" width={size} height={size} aria-hidden>
      <rect x="20" y="34" width="36" height="17" rx="8.5" fill={pill} />
      <path d="M15.2 46.6 L33.6 16.9 A6 6 0 0 1 38.7 14 L47.8 14 A3.4 3.4 0 0 1 50.7 19.2 L32.3 48.9 A6 6 0 0 1 27.2 51.8 L18.1 51.8 A3.4 3.4 0 0 1 15.2 46.6 Z" fill={blade} />
    </svg>
  )
}

export function BrandLogo({ height = 28 }: { height?: number }) {
  const { resolved } = usePrefs()
  const dark = resolved === 'dark'
  const wordH = height * 0.78
  const scale = wordH / WORDMARK.height
  return (
    <span className="row" style={{ gap: height * 0.22 }} role="img" aria-label="Cep">
      <BrandSymbol size={height * 1.05} dark={dark} />
      <svg viewBox={`0 ${-WORDMARK.ascent} ${WORDMARK.width} ${WORDMARK.height}`} width={WORDMARK.width * scale} height={wordH} aria-hidden fill={dark ? '#F3F6F4' : '#143D2A'}>
        <g transform={`scale(${WORDMARK.scale})`}>{WORDMARK.paths.map((d, i) => <path key={i} d={d} />)}</g>
      </svg>
    </span>
  )
}

// ---------------------------------------------------------------- Sheet / Dialog


/**
 * Modal geçmiş yönetimi. Her açık modal için tek geçmiş kaydı tutulur; geri tuşu en üstteki modali kapatır.
 * Bir modal kapanırken hemen başka biri açılırsa (onay → ikinci adım) geçmiş kaydı yeniden kullanılır;
 * böylece eşzamansız history.back() yeni açılan modali yanlışlıkla kapatmaz.
 */
const sheetHistory = (() => {
  const stack: { id: string; close(): void }[] = []
  let pendingBack: number | null = null
  let ignorePops = 0
  if (typeof window !== 'undefined') {
    window.addEventListener('popstate', () => {
      if (ignorePops > 0) { ignorePops--; return }
      const top = stack.pop()
      top?.close()
    })
  }
  let leaving = false
  return {
    isTop(id: string) { return stack[stack.length - 1]?.id === id },
    /** Tam sayfa gezinmeden önce: bekleyen history.back() iptal edilir, yoksa gezinmeyi yarıda keser. */
    leave() {
      leaving = true
      if (pendingBack !== null) { window.clearTimeout(pendingBack); pendingBack = null }
    },
    open(id: string, close: () => void) {
      if (pendingBack !== null) {
        window.clearTimeout(pendingBack)
        pendingBack = null
        history.replaceState({ cepSheet: id }, '')
      } else history.pushState({ cepSheet: id }, '')
      stack.push({ id, close })
    },
    close(id: string) {
      const i = stack.findIndex(x => x.id === id)
      if (i === -1) return // geri tuşuyla zaten kapandı
      stack.splice(i, 1)
      if (leaving) return
      if (pendingBack !== null) window.clearTimeout(pendingBack)
      pendingBack = window.setTimeout(() => {
        pendingBack = null
        if ((history.state as { cepSheet?: string } | null)?.cepSheet) { ignorePops++; history.back() }
      }, 0)
    },
  }
})()

/**
 * Uygulamayı belirtilen adresle tamamen yeniden yükler (silme ve geri yükleme sonrası).
 * Açık modalların kapanırken ertelediği history.back() çağrıları bu gezinmeyi iptal edemez.
 */
export function hardNavigate(path: string) {
  sheetHistory.leave()
  window.location.replace(path)
}


/**
 * Modal açıkken sayfa kaydırmasını kilitler. iOS Safari `body { overflow: hidden }` kuralını dokunmatik
 * kaydırmada yok saydığı için gövde `position: fixed` ile sabitlenir ve kapanınca kaydırma konumu geri verilir.
 * İç içe modallarda yalnızca ilk açılış kilitler, son kapanış açar.
 */
let lockDepth = 0
let lockRestore: (() => void) | null = null
function lockBodyScroll(): () => void {
  if (lockDepth++ === 0) {
    const y = window.scrollY
    const b = document.body.style
    const prev = { position: b.position, top: b.top, left: b.left, right: b.right, width: b.width, overflow: b.overflow }
    Object.assign(b, { position: 'fixed', top: `-${y}px`, left: '0', right: '0', width: '100%', overflow: 'hidden' })
    lockRestore = () => { Object.assign(b, prev); window.scrollTo(0, y) }
  }
  let released = false
  return () => {
    if (released) return
    released = true
    if (--lockDepth === 0) { lockRestore?.(); lockRestore = null }
  }
}

/** Erişilebilir alt sayfa ve diyalog: odak tuzağı, Escape ile kapanma, odağın geri verilmesi, Android geri tuşu desteği. */
export function Sheet({ open, onClose, title, children, dialog, labelledBy }: { open: boolean; onClose(): void; title: string; children: ReactNode; dialog?: boolean; labelledBy?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose })
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const el = ref.current
    const first = el?.querySelector<HTMLElement>('[autofocus], input, select, textarea, button:not(.sheet-close)')
    ;(first ?? el)?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (!sheetHistory.isTop(id)) return
      if (e.key === 'Escape') { e.stopPropagation(); closeRef.current() }
      if (e.key === 'Tab' && el) {
        const items = [...el.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])')]
        if (!items.length) return
        const f = items[0]!, l = items[items.length - 1]!
        if (e.shiftKey && document.activeElement === f) { e.preventDefault(); l.focus() }
        else if (!e.shiftKey && document.activeElement === l) { e.preventDefault(); f.focus() }
      }
    }
    // Android geri hareketi/tuşu yalnızca en üstteki modali kapatsın
    sheetHistory.open(id, () => closeRef.current())
    document.addEventListener('keydown', onKey, true)
    const unlock = lockBodyScroll()
    // Arka plana (karartılmış alana) yapılan sürükleme sayfayı oynatmasın.
    const overlay = el?.parentElement
    const onTouchMove = (e: TouchEvent) => { if (e.target === overlay) e.preventDefault() }
    overlay?.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      document.removeEventListener('keydown', onKey, true)
      overlay?.removeEventListener('touchmove', onTouchMove)
      unlock()
      sheetHistory.close(id)
      prev?.focus?.()
    }
  }, [open, id])
  if (!open) return null
  return createPortal(
    <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} className={`sheet ${dialog ? 'dialog' : ''}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy ?? `${id}-t`} tabIndex={-1}>
        <div className="sheet-handle" aria-hidden />
        <div className="sheet-head">
          <h2 id={`${id}-t`}>{title}</h2>
          <IconButton icon="x" label="Kapat" variant="plain" size="sm" className="sheet-close" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
export const BottomSheet = Sheet
export function Dialog(props: Parameters<typeof Sheet>[0]) {
  return <Sheet {...props} dialog />
}

export function ConfirmDialog({ open, title, body, confirmLabel, danger, onConfirm, onClose }: { open: boolean; title: string; body: ReactNode; confirmLabel: string; danger?: boolean; onConfirm(): void | Promise<void>; onClose(): void }) {
  const [busy, setBusy] = useState(false)
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="stack">
        <div className="muted">{body}</div>
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
          <Button variant="secondary" onClick={onClose}>Vazgeç</Button>
          <Button variant={danger ? 'danger-solid' : 'primary'} loading={busy} onClick={async () => { setBusy(true); try { await onConfirm() } finally { setBusy(false) } }}>{confirmLabel}</Button>
        </div>
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Toast

interface ToastItem { id: number; text: string; tone: 'ok' | 'error' }
const ToastCtx = createContext<(text: string, tone?: 'ok' | 'error') => void>(() => undefined)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const push = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random()
    setItems(list => [...list.slice(-2), { id, text, tone }])
    setTimeout(() => setItems(list => list.filter(t => t.id !== id)), tone === 'error' ? 6000 : 3200)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {items.map(t => (
          <div key={t.id} className={`toast ${t.tone === 'error' ? 'error' : ''}`}>
            <Icon name={t.tone === 'error' ? 'alert' : 'circle-check'} />
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
export const useToast = () => useContext(ToastCtx)

// ---------------------------------------------------------------- Segmented

export function SegmentedControl<T extends string>({ value, onChange, options, label, variant, className = '' }: { value: T; onChange(v: T): void; options: { value: T; label: ReactNode; kind?: string }[]; label: string; variant?: 'soft' | 'kind'; className?: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  return (
    <div className={`segmented ${variant ?? ''} ${className}`} role="radiogroup" aria-label={label}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={el => { refs.current[i] = el }}
          type="button"
          role="radio"
          data-kind={o.kind}
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          onClick={() => onChange(o.value)}
          onKeyDown={e => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
            e.preventDefault()
            const next = (i + (e.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length
            onChange(options[next]!.value)
            refs.current[next]?.focus()
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- Empty / Section

export function EmptyState({ icon, title, text, action }: { icon: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon name={icon} /></div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}

export function Banner({ icon = 'info', tone, children }: { icon?: string; tone?: 'warn' | 'danger'; children: ReactNode }) {
  return (
    <div className={`banner ${tone ?? ''}`} role={tone === 'danger' ? 'alert' : undefined}>
      <Icon name={icon} />
      <div className="grow">{children}</div>
    </div>
  )
}

export function Progress({ percent, label, thick }: { percent: number | null; label: string; thick?: boolean }) {
  const p = percent ?? 0
  const { hidden } = usePrefs()
  return (
    <div className={`progress ${p > 100 ? 'over' : ''} ${thick ? 'thick' : ''}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={hidden ? undefined : Math.min(100, Math.round(p))} aria-valuetext={hidden ? 'Gizli' : `%${p.toLocaleString('tr-TR')}`}>
      <span style={{ width: `${Math.min(100, Math.max(0, p))}%` }} />
    </div>
  )
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange(v: boolean): void; label: string }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} aria-checked={checked} aria-label={label} onChange={e => onChange(e.target.checked)} />
      <span />
    </label>
  )
}
