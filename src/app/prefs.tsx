/**
 * Cihaz tercihleri: tema ve bakiye gizleme. Finansal olmayan bu iki tercih, ilk boyamada tema
 * parlamasını önlemek için localStorage'da tutulur (public/theme-init.js okur).
 * Bakiye gizleme verileri şifrelemez; yalnızca ekrandaki tutarları maskeler.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type ThemePref = 'light' | 'dark' | 'system'
interface Prefs {
  theme: ThemePref
  resolved: 'light' | 'dark'
  setTheme(t: ThemePref): void
  hidden: boolean
  setHidden(v: boolean): void
}

const Ctx = createContext<Prefs | null>(null)
const media = () => window.matchMedia('(prefers-color-scheme: dark)')

function readTheme(): ThemePref {
  try {
    const v = localStorage.getItem('cep.theme')
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePref>(readTheme)
  const [systemDark, setSystemDark] = useState(() => media().matches)
  const [hidden, setHiddenState] = useState(() => {
    try { return localStorage.getItem('cep.hideAmounts') === '1' } catch { return false }
  })

  useEffect(() => {
    const m = media()
    const on = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])

  // Diğer sekmelerdeki tercih değişikliklerini izle
  useEffect(() => {
    const on = (e: StorageEvent) => {
      if (e.key === 'cep.theme') setThemeState(readTheme())
      if (e.key === 'cep.hideAmounts') setHiddenState(e.newValue === '1')
    }
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [])

  const resolved: 'light' | 'dark' = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolved
    root.style.colorScheme = resolved
    const meta = document.querySelector('meta[name="theme-color"]')
    meta?.setAttribute('content', resolved === 'dark' ? '#101512' : '#F4F6F3')
  }, [resolved])

  useEffect(() => {
    if (hidden) document.documentElement.dataset.private = '1'
    else delete document.documentElement.dataset.private
  }, [hidden])

  const setTheme = useCallback((t: ThemePref) => {
    setThemeState(t)
    try { localStorage.setItem('cep.theme', t) } catch { /* depolama kapalı */ }
  }, [])
  const setHidden = useCallback((v: boolean) => {
    setHiddenState(v)
    try { localStorage.setItem('cep.hideAmounts', v ? '1' : '0') } catch { /* depolama kapalı */ }
  }, [])

  const value = useMemo(() => ({ theme, resolved, setTheme, hidden, setHidden }), [theme, resolved, setTheme, hidden, setHidden])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function usePrefs() {
  const v = useContext(Ctx)
  if (!v) throw new Error('PrefsProvider eksik')
  return v
}
