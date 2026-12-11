import { useState } from 'react'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { Banner, Button, EmptyState, IconButton, useToast } from '../../components/ui'
import { CurrencyInput, DatePicker, Field } from '../../components/ui/fields'
import { formatDate } from '../../domain/dates'
import { CURRENCY_CODES, type CurrencyCode } from '../../domain/money'
import { deleteRate, saveRate } from '../../db/repo'
import { newId } from '../../lib/id'

export default function Rates() {
  const f = useFinance()
  const toast = useToast()
  const [from, setFrom] = useState<CurrencyCode>(f.base === 'USD' ? 'EUR' : 'USD')
  const [to, setTo] = useState<CurrencyCode>(f.base)
  const [rate, setRate] = useState('')
  const [date, setDate] = useState(f.today)
  const [busy, setBusy] = useState(false)
  const used = new Set<CurrencyCode>([...f.accounts.map(a => a.currency), ...f.assets.map(a => a.currency), ...f.debts.map(d => d.currency), ...f.goals.map(g => g.currency)])
  const missing = [...used].filter(c => c !== f.base && !f.exchangeRates.some(r => (r.from === c && r.to === f.base) || (r.from === f.base && r.to === c)))
  const sorted = [...f.exchangeRates].sort((a, b) => (a.date === b.date ? a.from.localeCompare(b.from) : a.date < b.date ? 1 : -1))

  return (
    <div className="page page-narrow">
      <PageHeader title="Döviz kurları" back="/hesaplar" />
      <Banner>Kurları sen girersin. Cep internetten kur çekmez; çeviriler girdiğin son kur ile yapılır ve tahmini değerdir.</Banner>
      {missing.length > 0 && <Banner tone="warn" icon="alert">{missing.join(', ')} için {f.base} kuru girilmedi. Bu tutarlar toplamlara dahil edilmez.</Banner>}
      <section className="card stack-lg">
        <h2>Kur ekle</h2>
        <div className="form-grid">
          <CurrencyInput label="1 birim" value={from} onChange={setFrom} />
          <CurrencyInput label="Karşılığı" value={to} onChange={setTo} />
        </div>
        <Field label={`1 ${from} = ? ${to}`}>
          <input className="input num" inputMode="decimal" value={rate} onChange={e => setRate(e.target.value)} placeholder="Ör. 34,2150" />
        </Field>
        <DatePicker label="Kur tarihi" value={date} onChange={setDate} max={f.today} />
        <Button loading={busy} disabled={!rate.trim() || from === to} onClick={async () => {
          setBusy(true)
          try { await saveRate({ id: newId(), from, to, rate, date }); setRate(''); toast('Kur kaydedildi.') } catch (e) { toast((e as Error).message, 'error') } finally { setBusy(false) }
        }}>Kuru kaydet</Button>
        {from === to && <span className="field-error">Farklı iki para birimi seçin.</span>}
      </section>
      <section className="card">
        <h2 style={{ marginBottom: 6 }}>Kayıtlı kurlar</h2>
        {sorted.length === 0 ? <EmptyState icon="coins" title="Kur kaydı yok" text={`Yalnızca ${f.base} kullanıyorsan kura ihtiyacın yok.`} /> : (
          <ul className="list">
            {sorted.map(r => (
              <li key={r.id} className="tx-row">
                <span className="tx-main"><span className="tx-title num">1 {r.from} = {r.rate.replace('.', ',')} {r.to}</span><span className="tx-sub">{formatDate(r.date)} · manuel</span></span>
                <IconButton icon="trash" label={`${r.from}/${r.to} kurunu sil`} variant="plain" onClick={async () => { await deleteRate(r.id); toast('Kur silindi.') }} />
              </li>
            ))}
          </ul>
        )}
        <p className="xsmall faint" style={{ marginTop: 8 }}>Desteklenen para birimleri: {CURRENCY_CODES.join(', ')}. Ters yön (örn. {f.base}→USD) otomatik hesaplanır.</p>
      </section>
    </div>
  )
}
