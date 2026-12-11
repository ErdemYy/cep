import { useMemo, useState } from 'react'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { Banner, Button, EmptyState, IconButton, Money, Sheet, useToast, SegmentedControl } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { GoalCard } from '../../components/finance/Finance'
import { AccountPicker, AmountInput, CurrencyInput, DatePicker, IconPicker, TextField } from '../../components/ui/fields'
import { goalProgress, overAllocation } from '../../domain/goals'
import { formatPercent, minorToInput, parseAmountInput, percentOf, type CurrencyCode } from '../../domain/money'
import { saveGoal } from '../../db/repo'
import { newId } from '../../lib/id'
import type { Goal, VisualStyle } from '../../domain/types'
import { VISUAL_STYLE_LABELS } from '../../domain/catalog'

export default function Goals() {
  return (
    <div className="page">
      <PageHeader title="Hedefler" back="/butce" />
      <GoalsSection />
    </div>
  )
}

export function GoalsSection() {
  const f = useFinance()
  const [form, setForm] = useState(false)
  const [showDone, setShowDone] = useState(false)
  const progress = useMemo(() => f.goals.map(g => goalProgress(g, f.goalContributions)), [f.goals, f.goalContributions])
  const active = progress.filter(p => p.goal.status === 'active')
  const warnings = useMemo(() => overAllocation(progress, f.accounts, f.balances), [progress, f.accounts, f.balances])
  const byCurrency = new Map<CurrencyCode, { target: number; saved: number }>()
  for (const p of active) {
    const c = byCurrency.get(p.goal.currency) ?? { target: 0, saved: 0 }
    c.target += p.goal.targetMinor
    c.saved += Math.max(0, p.savedMinor)
    byCurrency.set(p.goal.currency, c)
  }
  const near = active.filter(p => p.percent >= 80 && p.percent < 100).sort((a, b) => b.percent - a.percent)[0]

  return (
    <>
      <div className="row between"><h2>Birikim hedeflerim</h2><Button size="sm" icon="plus" onClick={() => setForm(true)}>Yeni hedef</Button></div>
      {progress.length === 0 ? (
        <div className="card"><EmptyState icon="target" title="Henüz birikim hedefi yok" text="Tatil, bilgisayar veya acil durum fonu gibi hedefler oluştur. Hedefe ayırdığın para hesabında kalır; toplam varlığına ikinci kez eklenmez." action={<Button icon="plus" onClick={() => setForm(true)}>Hedef oluştur</Button>} /></div>
      ) : (
        <>
          {near && (
            <div className="card-soft row">
              <span className="ci"><Icon name="sprout" /></span>
              <div className="grow"><strong>Hedefine yaklaştın: {near.goal.name}</strong><div className="small muted">%{near.percent.toLocaleString('tr-TR')} tamamlandı. Kalan <Money minor={near.remainingMinor} currency={near.goal.currency} />. Tahminler garanti değildir.</div></div>
            </div>
          )}
          {warnings.map(w => (
            <Banner key={w.accountId} tone="warn" icon="alert">“{f.accountById.get(w.accountId)?.name}” hesabından hedeflere ayrılan tutar bakiyeyi <Money minor={w.overMinor} currency={f.accountById.get(w.accountId)?.currency} /> aşıyor.</Banner>
          ))}
          <div className="grid-2">
            {(showDone ? progress : active).map(p => <GoalCard key={p.goal.id} progress={p} to={`/hedefler/${p.goal.id}`} />)}
          </div>
          {progress.length !== active.length && <label className="check"><input type="checkbox" checked={showDone} onChange={e => setShowDone(e.target.checked)} />Tamamlanan ve arşivlenen hedefleri göster</label>}
          {[...byCurrency.entries()].map(([c, s]) => (
            <section key={c} className="hero" aria-label="Hedeflerim özeti" style={{ padding: 18 }}>
              <div className="hero-label"><Icon name="line-chart" size={18} />Hedeflerim Özeti {byCurrency.size > 1 ? `(${c})` : ''}</div>
              <div className="row between" style={{ marginTop: 12 }}>
                <div><div className="hero-change">Toplam hedef</div><div style={{ fontWeight: 700, fontSize: 18 }} className="num"><Money minor={s.target} currency={c} /></div></div>
                <div><div className="hero-change">Biriken</div><div style={{ fontWeight: 700, fontSize: 18 }} className="num"><Money minor={s.saved} currency={c} /></div></div>
                <div style={{ textAlign: 'right' }}><div className="hero-change">İlerleme</div><div style={{ fontWeight: 700, fontSize: 18, color: 'var(--hero-accent)' }} className="num">{formatPercent(percentOf(s.saved, s.target))}</div></div>
              </div>
            </section>
          ))}
        </>
      )}
      {form && <GoalForm onClose={() => setForm(false)} />}
    </>
  )
}

export function GoalForm({ initial, onClose }: { initial?: Goal; onClose(): void }) {
  const f = useFinance()
  const toast = useToast()
  const [id] = useState(() => initial?.id ?? newId())
  const [name, setName] = useState(initial?.name ?? '')
  const [currency, setCurrency] = useState<CurrencyCode>(initial?.currency ?? f.base)
  const [target, setTarget] = useState(initial ? minorToInput(initial.targetMinor, initial.currency) : '')
  const [initialC, setInitialC] = useState(initial?.initialContributionMinor ? minorToInput(initial.initialContributionMinor, initial.currency) : '')
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? '')
  const [linked, setLinked] = useState<string | undefined>(initial?.linkedAccountId)
  const [icon, setIcon] = useState(initial?.icon ?? 'target')
  const [style, setStyle] = useState<VisualStyle>(initial?.visualStyle ?? 'forest')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<Record<string, string>>({})

  const submit = async () => {
    const e: Record<string, string> = {}
    const t = parseAmountInput(target, currency)
    const ic = initialC.trim() ? parseAmountInput(initialC, currency) : null
    if (!name.trim()) e.name = 'Hedef adı girin.'
    if (!t.ok) e.target = t.error
    if (ic && !ic.ok) e.initial = ic.error
    setErr(e)
    if (Object.keys(e).length || !t.ok) return
    setBusy(true)
    try {
      await saveGoal({ id, name, targetMinor: t.minor, currency, initialContributionMinor: ic?.ok ? ic.minor : 0, targetDate: targetDate || undefined, linkedAccountId: linked, icon, visualStyle: style, status: initial?.status ?? 'active' })
      toast(initial ? 'Hedef güncellendi.' : 'Hedef oluşturuldu.')
      onClose()
    } catch (ex) {
      toast((ex as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onClose={onClose} title={initial ? 'Hedefi düzenle' : 'Yeni birikim hedefi'}>
      <form className="stack-lg" onSubmit={e => { e.preventDefault(); submit() }} noValidate>
        <TextField label="Hedef adı" value={name} maxLength={60} onChange={e => setName(e.target.value)} error={err.name} placeholder="Örn. Yaz tatili" />
        <CurrencyInput value={currency} onChange={c => { setCurrency(c); setLinked(undefined) }} />
        <AmountInput label="Hedef tutarı" value={target} onChange={setTarget} currency={currency} error={err.target} />
        <AmountInput label="Şu ana kadar ayrılan (isteğe bağlı)" value={initialC} onChange={setInitialC} currency={currency} error={err.initial} />
        <DatePicker label="Hedef tarihi (isteğe bağlı)" value={targetDate} onChange={setTargetDate} min={f.today} />
        <AccountPicker label="Paranın durduğu hesap (isteğe bağlı)" value={linked} onChange={setLinked} filter={a => a.kind !== 'credit_card' && a.currency === currency} allowNone="Hesap bağlama" />
        <p className="xsmall faint" style={{ marginTop: -12 }}>Hedefe ayırma, hesaptaki paranın etiketlenmesidir; yeni gelir veya gider oluşturmaz.</p>
        <IconPicker value={icon} onChange={setIcon} />
        <div className="field"><span className="field-label">Görünüm</span><SegmentedControl<VisualStyle> label="Görünüm" variant="soft" value={style} onChange={setStyle} options={(Object.keys(VISUAL_STYLE_LABELS) as VisualStyle[]).map(s => ({ value: s, label: <span className="small">{VISUAL_STYLE_LABELS[s]}</span> }))} /></div>
        <Button type="submit" size="lg" block loading={busy}>{initial ? 'Kaydet' : 'Hedefi oluştur'}</Button>
      </form>
    </Sheet>
  )
}

export { IconButton }
