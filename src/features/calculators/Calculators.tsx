import { useState } from 'react'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { Banner, Money, SegmentedControl } from '../../components/ui'
import { AmountInput, SelectField, TextField } from '../../components/ui/fields'
import { budgetSplit, compoundInterest, savingsTime, simpleInterest, type Compounding } from '../../domain/calculators'
import { parseAmountInput, type CurrencyCode } from '../../domain/money'

type Calc = 'savings' | 'split' | 'simple' | 'compound'

function num(v: string): number | null {
  const t = v.trim().replace(/\./g, '').replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : NaN
}

function amt(v: string, c: CurrencyCode): number | null | string {
  if (!v.trim()) return null
  const p = parseAmountInput(v, c)
  return p.ok ? p.minor : p.error
}

export default function Calculators() {
  const f = useFinance()
  const [calc, setCalc] = useState<Calc>('savings')
  return (
    <div className="page page-narrow">
      <PageHeader title="Hesaplama araçları" back="/profil" />
      <SegmentedControl<Calc> label="Araç" variant="soft" value={calc} onChange={setCalc}
        options={[{ value: 'savings', label: 'Birikim' }, { value: 'split', label: 'Bütçe' }, { value: 'simple', label: 'Basit faiz' }, { value: 'compound', label: 'Bileşik' }]} />
      {calc === 'savings' && <SavingsCalc c={f.base} />}
      {calc === 'split' && <SplitCalc c={f.base} />}
      {calc === 'simple' && <SimpleCalc c={f.base} />}
      {calc === 'compound' && <CompoundCalc c={f.base} />}
      <Banner>Sonuçlar tahminidir. Vergi, stopaj, komisyon ve enflasyon dahil değildir; yatırım tavsiyesi değildir.</Banner>
    </div>
  )
}

function Result({ children }: { children: React.ReactNode }) {
  return <section className="card-soft stack" aria-live="polite">{children}</section>
}

function SavingsCalc({ c }: { c: CurrencyCode }) {
  const [cur, setCur] = useState('')
  const [target, setTarget] = useState('')
  const [monthly, setMonthly] = useState('')
  const a = amt(cur, c) ?? 0, t = amt(target, c), m = amt(monthly, c) ?? 0
  const err = [a, t, m].find(x => typeof x === 'string') as string | undefined
  const r = !err && typeof t === 'number' ? savingsTime(a as number, t, m as number) : null
  return (
    <section className="card stack-lg">
      <h2>Hedefe ne zaman ulaşırım?</h2>
      <AmountInput label="Hedef tutar" value={target} onChange={setTarget} currency={c} />
      <AmountInput label="Mevcut birikim" value={cur} onChange={setCur} currency={c} />
      <AmountInput label="Aylık ayırabileceğin tutar" value={monthly} onChange={setMonthly} currency={c} />
      {err && <span className="field-error">{err}</span>}
      {r && (r.ok ? (
        <Result>
          {r.value.months === 0 ? <strong>Hedefe zaten ulaşmışsın.</strong> : r.value.months === null ? <strong>Aylık katkı olmadan hedefe ulaşılamaz.</strong> : (
            <><strong style={{ fontSize: 22 }}>Yaklaşık {r.value.months} ay</strong><span className="small muted">({Math.floor(r.value.months / 12)} yıl {r.value.months % 12} ay) · Kalan <Money minor={r.value.remainingMinor} currency={c} alwaysShow /></span></>
          )}
        </Result>
      ) : <span className="field-error">{r.error}</span>)}
    </section>
  )
}

function SplitCalc({ c }: { c: CurrencyCode }) {
  const [income, setIncome] = useState('')
  const [p, setP] = useState(['50', '30', '20'])
  const names = ['İhtiyaçlar', 'İstekler', 'Birikim']
  const i = amt(income, c)
  const percents = p.map(x => num(x) ?? 0)
  const r = typeof i === 'number' ? budgetSplit(i, percents) : null
  return (
    <section className="card stack-lg">
      <h2>Bütçe dağılımı</h2>
      <AmountInput label="Aylık net gelir" value={income} onChange={setIncome} currency={c} />
      <div className="grid-3">
        {names.map((n, k) => <TextField key={n} label={`${n} (%)`} inputMode="decimal" value={p[k]} onChange={e => setP(ps => ps.map((x, j) => (j === k ? e.target.value : x)))} />)}
      </div>
      {typeof i === 'string' && <span className="field-error">{i}</span>}
      {r && (r.ok ? (
        <Result>
          {r.value.amounts.map((a, k) => <div key={k} className="kv"><dt>{names[k]}</dt><dd><Money minor={a} currency={c} alwaysShow /></dd></div>)}
          {r.value.unallocatedMinor > 0 && <div className="kv"><dt>Dağıtılmayan</dt><dd><Money minor={r.value.unallocatedMinor} currency={c} alwaysShow /></dd></div>}
          <p className="xsmall faint">50/30/20 yalnızca örnek bir başlangıç noktasıdır.</p>
        </Result>
      ) : <span className="field-error">{r.error}</span>)}
    </section>
  )
}

function SimpleCalc({ c }: { c: CurrencyCode }) {
  const [principal, setPrincipal] = useState('')
  const [rate, setRate] = useState('')
  const [months, setMonths] = useState('12')
  const pr = amt(principal, c), rt = num(rate), mo = num(months)
  const r = typeof pr === 'number' && rt !== null && mo !== null ? simpleInterest(pr, rt, mo) : null
  return (
    <section className="card stack-lg">
      <h2>Basit faiz</h2>
      <AmountInput label="Anapara" value={principal} onChange={setPrincipal} currency={c} />
      <div className="form-grid">
        <TextField label="Yıllık oran (%)" inputMode="decimal" value={rate} onChange={e => setRate(e.target.value)} />
        <TextField label="Süre (ay)" inputMode="numeric" value={months} onChange={e => setMonths(e.target.value)} />
      </div>
      {typeof pr === 'string' && <span className="field-error">{pr}</span>}
      {r && (r.ok ? (
        <Result>
          <div className="kv"><dt>Faiz tutarı (brüt)</dt><dd><Money minor={r.value.interestMinor} currency={c} alwaysShow /></dd></div>
          <div className="kv" style={{ fontWeight: 700 }}><dt>Toplam</dt><dd><Money minor={r.value.totalMinor} currency={c} alwaysShow /></dd></div>
        </Result>
      ) : <span className="field-error">{r.error}</span>)}
    </section>
  )
}

function CompoundCalc({ c }: { c: CurrencyCode }) {
  const [principal, setPrincipal] = useState('')
  const [monthly, setMonthly] = useState('')
  const [rate, setRate] = useState('')
  const [years, setYears] = useState('5')
  const [per, setPer] = useState<string>('12')
  const pr = amt(principal, c), mo = amt(monthly, c) ?? 0, rt = num(rate), y = num(years)
  const r = typeof pr === 'number' && typeof mo === 'number' && rt !== null && y !== null ? compoundInterest(pr, rt, y, Number(per) as Compounding, mo) : null
  return (
    <section className="card stack-lg">
      <h2>Bileşik getiri</h2>
      <AmountInput label="Başlangıç tutarı" value={principal} onChange={setPrincipal} currency={c} />
      <AmountInput label="Aylık ek katkı (isteğe bağlı)" value={monthly} onChange={setMonthly} currency={c} />
      <div className="form-grid">
        <TextField label="Yıllık oran (%)" inputMode="decimal" value={rate} onChange={e => setRate(e.target.value)} />
        <TextField label="Süre (yıl)" inputMode="decimal" value={years} onChange={e => setYears(e.target.value)} />
      </div>
      <SelectField label="Bileşik dönemi" value={per} onChange={setPer} options={[{ value: '1', label: 'Yıllık' }, { value: '4', label: 'Üç aylık' }, { value: '12', label: 'Aylık' }, { value: '365', label: 'Günlük' }]} />
      {[pr, mo].find(x => typeof x === 'string') && <span className="field-error">{[pr, mo].find(x => typeof x === 'string')}</span>}
      {r && (r.ok ? (
        <Result>
          <div className="kv"><dt>Toplam katkı</dt><dd><Money minor={r.value.contributedMinor} currency={c} alwaysShow /></dd></div>
          <div className="kv"><dt>Tahmini getiri (brüt)</dt><dd className="income"><Money minor={r.value.interestMinor} currency={c} alwaysShow /></dd></div>
          <div className="kv" style={{ fontWeight: 700 }}><dt>Dönem sonu tahmini</dt><dd><Money minor={r.value.totalMinor} currency={c} alwaysShow /></dd></div>
        </Result>
      ) : <span className="field-error">{r.error}</span>)}
    </section>
  )
}
