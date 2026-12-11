/**
 * Yalnızca geliştirme / tanıtım derlemesi (VITE_SHOWCASE=1). Üretim derlemesinde App.tsx bu modülü içe aktarmaz.
 * /__showcase?tema=dark → örnek veriyi yükler ve ana sayfaya yönlendirir.
 */
import { useEffect, useState } from 'react'
import { seedShowcase } from './seed'
import { todayISO } from '../domain/dates'

export default function ShowcaseLoader() {
  const [state, setState] = useState('Tanıtım verisi hazırlanıyor…')
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const theme = params.get('tema')
    const to = params.get('git') ?? '/'
    if (theme === 'dark' || theme === 'light') localStorage.setItem('cep.theme', theme)
    seedShowcase(params.get('bugun') ?? todayISO(), { transactionsPerMonth: Number(params.get('aylik') ?? 22), months: Number(params.get('ay') ?? 5) })
      .then(r => { setState(`Hazır: ${r.transactions} işlem`); location.replace(to.startsWith('/') ? to : '/') })
      .catch(e => setState(`Hata: ${(e as Error).message}`))
  }, [])
  return <main style={{ padding: 24, fontFamily: 'system-ui' }} data-testid="showcase-status">{state}</main>
}
