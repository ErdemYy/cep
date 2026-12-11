import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { usePrefs } from '../../app/prefs'
import { Banner, Button, ConfirmDialog, EmptyState, IconButton, Money, Progress, SegmentedControl, Sheet, useToast } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { BudgetProgress } from '../../components/finance/Finance'
import { AmountInput, SelectField } from '../../components/ui/fields'
import { GoalsSection } from '../goals/Goals'
import { budgetStatus, flowSummary } from '../../domain/statistics'
import { monthEnd, monthKey, monthLabel, monthStart, shiftMonth, type MonthKey } from '../../domain/dates'
import { formatPercent, minorToInput, parseAmountInput, percentOf } from '../../domain/money'
import { copyBudget, deleteBudget, saveBudget } from '../../db/repo'
import { newId } from '../../lib/id'
import type { Budget as BudgetT } from '../../domain/types'

type Tab = 'budget' | 'goals'

export default function Budget() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('sekme') === 'hedefler' ? 'goals' : 'budget'
  return (
    <div className="page">
      <header className="page-header"><h1>Bütçe ve Tasarruf</h1></header>
      <SegmentedControl<Tab> label="Bölüm" value={tab} onChange={t => setParams(t === 'goals' ? { sekme: 'hedefler' } : {}, { replace: true })} options={[{ value: 'budget', label: 'Bütçe' }, { value: 'goals', label: 'Hedefler' }]} />
      {tab === 'budget' ? <BudgetSection /> : <GoalsSection />}
      <div className="grid-3">
        <Link to="/abonelikler" className="card menu-item"><span className="mi"><Icon name="repeat" /></span><span className="grow">Abonelikler<span className="desc">Düzenli ödemeler ve yaklaşan tarihler</span></span><Icon name="chevron-right" /></Link>
        <Link to="/takvim" className="card menu-item"><span className="mi"><Icon name="calendar" /></span><span className="grow">Finans takvimi<span className="desc">Planlı ve gerçekleşmiş hareketler</span></span><Icon name="chevron-right" /></Link>
        <Link to="/tekrarlayan" className="card menu-item"><span className="mi"><Icon name="calendar-clock" /></span><span className="grow">Tekrarlayan işlemler<span className="desc">Maaş, kira, fatura planları</span></span><Icon name="chevron-right" /></Link>
      </div>
    </div>
  )
}

function BudgetSection() {
  const f = useFinance()
  const toast = useToast()
  const { hidden } = usePrefs()
  const [month, setMonth] = useState<MonthKey>(monthKey(f.today))
  const [editing, setEditing] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const budget = f.budgets.find(b => b.month === month)
  const prev = f.budgets.find(b => b.month === shiftMonth(month, -1))
  const status = useMemo(() => (budget ? budgetStatus(budget, f.transactions, f.rates) : null), [budget, f.transactions, f.rates])
  const flow = useMemo(() => flowSummary(f.transactions, { from: monthStart(month), to: month === monthKey(f.today) ? f.today : monthEnd(month) }, budget?.currency ?? f.base, f.rates), [f.transactions, month, f.today, budget, f.base, f.rates])
  const prevFlow = useMemo(() => flowSummary(f.transactions, { from: monthStart(shiftMonth(month, -1)), to: monthEnd(shiftMonth(month, -1)) }, budget?.currency ?? f.base, f.rates), [f.transactions, month, budget, f.base, f.rates])
  const cur = budget?.currency ?? f.base
  const saving = flow.income - flow.expense
  const prevSaving = prevFlow.income - prevFlow.expense
  const savingChange = prevFlow.income > 0 && prevSaving !== 0 ? percentOf(saving - prevSaving, Math.abs(prevSaving)) : null

  return (
    <>
      <div className="period-nav">
        <IconButton icon="chevron-left" label="Önceki ay" onClick={() => setMonth(shiftMonth(month, -1))} />
        <span className="label" aria-live="polite">{monthLabel(month)}</span>
        <IconButton icon="chevron-right" label="Sonraki ay" onClick={() => setMonth(shiftMonth(month, 1))} />
      </div>
      {!budget || !status ? (
        <div className="card">
          <EmptyState icon="pie-chart" title={`${monthLabel(month)} için bütçe yok`} text="Genel aylık limit ve kategori limitleri belirleyerek harcamalarını izleyebilirsin."
            action={<div className="row wrap" style={{ justifyContent: 'center' }}><Button icon="plus" onClick={() => setEditing(true)}>Bütçe oluştur</Button>{prev && <Button variant="secondary" icon="layers" onClick={async () => { try { await copyBudget(prev.month, month); toast('Önceki ayın bütçesi kopyalandı.') } catch (e) { toast((e as Error).message, 'error') } }}>Önceki ayı kopyala</Button>}</div>} />
        </div>
      ) : (
        <div className="dash-grid">
          <div className="stack-lg">
            <section className="card stack">
              <div className="row between"><h2>Genel bütçe</h2><Button size="sm" variant="ghost" icon="pencil" onClick={() => setEditing(true)}>Düzenle</Button></div>
              {status.totalLimit !== null ? (
                <>
                  <div className="row between">
                    <div><div className="small muted">Harcanan</div><div style={{ fontSize: 24, fontWeight: 700 }} className="num"><Money minor={status.spentTotal} currency={cur} /></div></div>
                    <div style={{ textAlign: 'right' }}><div className="small muted">Limit</div><div style={{ fontWeight: 650 }} className="num"><Money minor={status.totalLimit} currency={cur} /></div></div>
                  </div>
                  <Progress percent={status.percentTotal} label="Genel bütçe kullanımı" thick />
                  <div className="progress-meta">
                    <span>{hidden ? '' : `Kullanım ${formatPercent(status.percentTotal)}`}</span>
                    {status.remainingTotal! < 0 ? <span className="expense">Aşım <Money minor={-status.remainingTotal!} currency={cur} /></span> : <span>Kalan <Money minor={status.remainingTotal!} currency={cur} /></span>}
                  </div>
                </>
              ) : <p className="small muted">Genel limit belirlenmedi. Toplam gider: <Money minor={status.spentTotal} currency={cur} /></p>}
              {status.categoryLimitsExceedTotal && <Banner tone="warn" icon="alert">Kategori limitlerinin toplamı (<Money minor={status.categoryLimitSum} currency={cur} />) genel bütçeyi aşıyor.</Banner>}
              {status.unconverted > 0 && <Banner tone="warn" icon="alert">{status.unconverted} işlem farklı para biriminde ve kur girilmediği için bütçeye dahil edilmedi.</Banner>}
            </section>
            {(budget.plannedIncomeMinor !== null || flow.income > 0) && (
              <section className="card stack">
                <h2>Planlanan ve gerçekleşen</h2>
                <dl style={{ margin: 0 }}>
                  {budget.plannedIncomeMinor !== null && <div className="kv"><dt>Planlanan gelir (tahmin)</dt><dd><Money minor={budget.plannedIncomeMinor} currency={cur} /></dd></div>}
                  <div className="kv"><dt>Gerçekleşen gelir</dt><dd className="income"><Money minor={flow.income} currency={cur} /></dd></div>
                  {status.totalLimit !== null && <div className="kv"><dt>Planlanan harcama</dt><dd><Money minor={status.totalLimit} currency={cur} /></dd></div>}
                  <div className="kv"><dt>Gerçekleşen harcama</dt><dd><Money minor={flow.expense} currency={cur} /></dd></div>
                </dl>
                <p className="xsmall faint">Planlanan gelir yalnızca tahmindir; gerçekleşmiş gelir sayılmaz.</p>
              </section>
            )}
            <section className="card-soft row" aria-label="Bu ay tasarruf">
              <span className="ci" style={{ width: 44, height: 44 }}><Icon name="target" /></span>
              <div className="grow"><div className="small muted">{month === monthKey(f.today) ? 'Bu ay tasarrufun (şimdiye kadar)' : 'Ay sonu tasarruf'}</div><div style={{ fontSize: 22, fontWeight: 700 }} className="num"><Money minor={saving} currency={cur} sign="always" /></div></div>
              {savingChange !== null && !hidden && <span className={`pill-change ${savingChange >= 0 ? 'good' : 'bad'}`} title="Geçen aya göre">{formatPercent(savingChange, { sign: true })}<br /></span>}
            </section>
          </div>
          <section className="card">
            <div className="section-title"><h2>Aylık Bütçe Planı</h2><span className="small muted">{monthLabel(month)}</span></div>
            {status.lines.length === 0 ? <p className="small muted">Kategori limiti eklenmedi. <button className="link-more" onClick={() => setEditing(true)}>Ekle</button></p> : (
              <ul className="list">
                {status.lines.map(l => {
                  const c = f.categoryById.get(l.categoryId)
                  return <li key={l.categoryId}><BudgetProgress icon={c?.icon} name={c?.name ?? 'Silinmiş kategori'} spent={l.spent} limit={l.limit} currency={cur} percent={l.percent} /></li>
                })}
              </ul>
            )}
            <p className="xsmall faint" style={{ marginTop: 8 }}>Kredi kartı harcamaları harcama tarihinde, taksitler kendi aylarında sayılır. Kart ödemeleri ve transferler bütçeyi etkilemez.</p>
            <Button variant="danger" size="sm" icon="trash" onClick={() => setConfirm(true)} style={{ marginTop: 12 }}>Bu ayın bütçesini sil</Button>
          </section>
        </div>
      )}
      {editing && <BudgetEditor month={month} initial={budget} onClose={() => setEditing(false)} />}
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} danger title="Bütçe silinsin mi?" confirmLabel="Sil" body={`${monthLabel(month)} bütçe planı silinir. Harcama kayıtların etkilenmez.`}
        onConfirm={async () => { if (budget) await deleteBudget(budget.id); setConfirm(false) }} />
    </>
  )
}

function BudgetEditor({ month, initial, onClose }: { month: MonthKey; initial?: BudgetT; onClose(): void }) {
  const f = useFinance()
  const toast = useToast()
  const cur = initial?.currency ?? f.base
  const [total, setTotal] = useState(initial?.totalLimitMinor ? minorToInput(initial.totalLimitMinor, cur) : '')
  const [income, setIncome] = useState(initial?.plannedIncomeMinor ? minorToInput(initial.plannedIncomeMinor, cur) : '')
  const [lines, setLines] = useState<{ categoryId: string; value: string }[]>(initial?.categoryLimits.map(l => ({ categoryId: l.categoryId, value: minorToInput(l.limitMinor, cur) })) ?? [])
  const [addCat, setAddCat] = useState('')
  const [busy, setBusy] = useState(false)
  const available = f.categories.filter(c => c.kind === 'expense' && !c.archived && !lines.some(l => l.categoryId === c.id))

  const submit = async () => {
    const t = total.trim() ? parseAmountInput(total, cur) : null
    const inc = income.trim() ? parseAmountInput(income, cur) : null
    if ((t && !t.ok) || (inc && !inc.ok)) { toast('Tutarları kontrol edin.', 'error'); return }
    const parsed = lines.map(l => ({ categoryId: l.categoryId, p: parseAmountInput(l.value, cur) }))
    if (parsed.some(x => !x.p.ok)) { toast('Kategori limitlerini kontrol edin.', 'error'); return }
    setBusy(true)
    try {
      await saveBudget({ id: initial?.id ?? newId(), month, currency: cur, totalLimitMinor: t?.ok ? t.minor : null, plannedIncomeMinor: inc?.ok ? inc.minor : null, categoryLimits: parsed.map(x => ({ categoryId: x.categoryId, limitMinor: (x.p as { minor: number }).minor })) })
      toast('Bütçe kaydedildi.')
      onClose()
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onClose={onClose} title={`${monthLabel(month)} bütçesi`}>
      <div className="stack-lg">
        <AmountInput label="Genel aylık harcama limiti (isteğe bağlı)" value={total} onChange={setTotal} currency={cur} />
        <AmountInput label="Planlanan gelir (isteğe bağlı, tahmin)" value={income} onChange={setIncome} currency={cur} />
        <div className="stack">
          <span className="field-label">Kategori limitleri</span>
          {lines.map((l, i) => {
            const c = f.categoryById.get(l.categoryId)
            return (
              <div key={l.categoryId} className="row" style={{ alignItems: 'flex-end' }}>
                <div className="grow"><AmountInput label={c?.name ?? 'Kategori'} value={l.value} onChange={v => setLines(ls => ls.map((x, j) => (j === i ? { ...x, value: v } : x)))} currency={cur} /></div>
                <IconButton icon="trash" label={`${c?.name} limitini kaldır`} variant="plain" onClick={() => setLines(ls => ls.filter((_, j) => j !== i))} />
              </div>
            )
          })}
          {available.length > 0 && (
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <div className="grow"><SelectField label="Kategori ekle" value={addCat} onChange={setAddCat} options={[{ value: '', label: 'Kategori seçin' }, ...available.map(c => ({ value: c.id, label: c.name }))]} /></div>
              <Button variant="soft" icon="plus" disabled={!addCat} onClick={() => { setLines(ls => [...ls, { categoryId: addCat, value: '' }]); setAddCat('') }}>Ekle</Button>
            </div>
          )}
        </div>
        <p className="xsmall faint">Geçmiş ayların bütçeleri yeni ay ayarlarıyla otomatik değişmez.</p>
        <Button size="lg" block loading={busy} onClick={submit}>Bütçeyi kaydet</Button>
      </div>
    </Sheet>
  )
}
