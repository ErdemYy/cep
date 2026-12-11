import { useState } from 'react'
import { BrandSymbol, Button, SegmentedControl, useToast } from '../../components/ui'
import { CurrencyInput, TextField } from '../../components/ui/fields'
import { usePrefs, type ThemePref } from '../../app/prefs'
import { saveProfile } from '../../db/repo'
import { nowStamp } from '../../lib/id'
import type { CurrencyCode } from '../../domain/money'

/** Tek ekranlı ilk kullanım. Üyelik yok; hesap, kullanıcının açık seçimi olmadan oluşturulmaz. */
export function Onboarding({ onSkip }: { onSkip(): void }) {
  const { theme, setTheme } = usePrefs()
  const toast = useToast()
  const [name, setName] = useState('')
  const [currency, setCurrency] = useState<CurrencyCode>('TRY')
  const [busy, setBusy] = useState(false)

  const start = async () => {
    setBusy(true)
    try {
      await saveProfile({ name: name.trim(), baseCurrency: currency, onboarded: true, createdAt: nowStamp() })
    } catch (e) {
      toast((e as Error).message, 'error')
      setBusy(false)
    }
  }

  return (
    <main className="onboard">
      <div className="onboard-card">
        <div className="onboard-mark"><BrandSymbol size={44} dark /></div>
        <div className="stack" style={{ gap: 10 }}>
          <h1 className="slogan">Paran senin kontrolünde.</h1>
          <p className="muted">Cep; gelirlerini, giderlerini, kartlarını, bütçeni ve birikim hedeflerini cihazında tutar. Üyelik yok, bulut yok, banka bağlantısı yok — kayıtlar sadece sende.</p>
        </div>
        <div className="card stack-lg">
          <TextField label="Adın (isteğe bağlı)" value={name} maxLength={60} onChange={e => setName(e.target.value)} autoComplete="given-name" placeholder="Örn. Deniz" />
          <CurrencyInput label="Ana para birimi" value={currency} onChange={setCurrency} />
          <div className="field">
            <span className="field-label">Tema</span>
            <SegmentedControl<ThemePref> label="Tema" variant="soft" value={theme} onChange={setTheme} options={[{ value: 'light', label: 'Açık' }, { value: 'dark', label: 'Koyu' }, { value: 'system', label: 'Sistem' }]} />
          </div>
        </div>
        <div className="stack">
          <Button size="lg" block loading={busy} onClick={start}>Başlayalım</Button>
          <Button variant="ghost" block onClick={onSkip}>Şimdilik Atla</Button>
          <p className="xsmall faint" style={{ textAlign: 'center' }}>Cep bir banka veya ödeme uygulaması değildir; para transferi yapmaz.</p>
        </div>
      </div>
    </main>
  )
}
