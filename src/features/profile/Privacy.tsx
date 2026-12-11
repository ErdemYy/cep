import { useEffect, useState } from 'react'
import { PageHeader } from '../../app/Layout'
import { usePrefs } from '../../app/prefs'
import { Banner, Button, ConfirmDialog, Sheet, Switch, useToast } from '../../components/ui'
import { Field } from '../../components/ui/fields'
import { getLock, removePin, setPin, validPin, verifyPin } from '../../lib/lock'

export default function Privacy() {
  const { hidden, setHidden } = usePrefs()
  const toast = useToast()
  const [hasLock, setHasLock] = useState<boolean | null>(null)
  const [setup, setSetup] = useState(false)
  const [remove, setRemove] = useState(false)
  const refresh = () => getLock().then(l => setHasLock(!!l))
  useEffect(() => { refresh() }, [])

  return (
    <div className="page page-narrow">
      <PageHeader title="Gizlilik" back="/profil" />
      <section className="card stack">
        <h2>Uygulama kilidi</h2>
        <p className="small muted">Uygulama açılırken ve 1 dakikadan uzun arka planda kaldıktan sonra 6 haneli PIN sorulur.</p>
        <Banner tone="warn" icon="shield">Bu kilit yalnızca uygulama ekranını örter. Veriler cihazda şifrelenmez; cihazına ve tarayıcı araçlarına erişen biri verileri okuyabilir. PIN düz metin olarak saklanmaz.</Banner>
        {hasLock === null ? null : hasLock ? (
          <div className="row wrap">
            <Button variant="secondary" icon="key" onClick={() => setSetup(true)}>PIN’i değiştir</Button>
            <Button variant="secondary" icon="lock" onClick={() => window.dispatchEvent(new Event('cep:lock-now'))}>Şimdi kilitle</Button>
            <Button variant="danger" onClick={() => setRemove(true)}>Kilidi kapat</Button>
          </div>
        ) : <Button icon="lock" onClick={() => setSetup(true)}>PIN kilidi oluştur</Button>}
      </section>
      <section className="card stack">
        <Switch checked={hidden} onChange={setHidden} label="Tutarları gizle" />
        <p className="xsmall faint">Toplu taşıma gibi ortamlarda ekrandaki tutarları maskeler.</p>
      </section>
      <section className="card stack">
        <h2>Verilerin nerede?</h2>
        <ul className="small muted" style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
          <li>Tüm kayıtlar yalnızca bu tarayıcının yerel veritabanında (IndexedDB) tutulur.</li>
          <li>Cep sunucuya veri göndermez; analiz, reklam veya izleme aracı içermez.</li>
          <li>Banka şifresi, kart numarası, CVV veya SMS kodu istenmez ve saklanmaz.</li>
          <li>Fiş ve profil fotoğraflarındaki konum gibi meta veriler kaydedilmeden önce temizlenir.</li>
          <li>Tarayıcı verilerini silersen veya cihazı kaybedersen kayıtların da gider. Şifreli yedek al.</li>
        </ul>
      </section>
      {setup && <PinSetup change={!!hasLock} onClose={() => { setSetup(false); refresh() }} />}
      <ConfirmDialog open={remove} onClose={() => setRemove(false)} title="Uygulama kilidi kapatılsın mı?" confirmLabel="Kapat" danger body="Uygulama PIN sorulmadan açılır."
        onConfirm={async () => { await removePin(); setRemove(false); refresh(); toast('Uygulama kilidi kapatıldı.') }} />
    </div>
  )
}

function PinSetup({ change, onClose }: { change: boolean; onClose(): void }) {
  const toast = useToast()
  const [current, setCurrent] = useState('')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6)
  return (
    <Sheet open onClose={onClose} title={change ? 'PIN’i değiştir' : 'PIN kilidi oluştur'}>
      <form className="stack-lg" onSubmit={async e => {
        e.preventDefault()
        setErr('')
        if (!validPin(a)) { setErr('6 haneli, tekrar etmeyen ve sıralı olmayan bir PIN seçin.'); return }
        if (a !== b) { setErr('PIN’ler eşleşmiyor.'); return }
        setBusy(true)
        try {
          if (change) {
            const r = await verifyPin(current)
            if (!r.ok) { setErr(r.waitMs ? `Çok fazla hatalı deneme. ${Math.ceil(r.waitMs / 1000)} sn bekleyin.` : 'Mevcut PIN hatalı.'); return }
          }
          await setPin(a)
          toast('PIN kilidi ayarlandı.')
          onClose()
        } finally { setBusy(false) }
      }}>
        {change && <Field label="Mevcut PIN"><input className="input num" type="password" inputMode="numeric" autoComplete="off" value={current} onChange={e => setCurrent(digits(e.target.value))} /></Field>}
        <Field label="Yeni PIN (6 hane)"><input className="input num" type="password" inputMode="numeric" autoComplete="new-password" value={a} onChange={e => setA(digits(e.target.value))} /></Field>
        <Field label="Yeni PIN (tekrar)" error={err || null}><input className="input num" type="password" inputMode="numeric" autoComplete="new-password" value={b} onChange={e => setB(digits(e.target.value))} /></Field>
        <p className="xsmall faint">PIN’ini unutursan kurtarma yolu yoktur; uygulama verisini silmen gerekir. Öncesinde yedek al.</p>
        <Button type="submit" size="lg" block loading={busy}>Kaydet</Button>
      </form>
    </Sheet>
  )
}
