import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { Button, ConfirmDialog, EmptyState, Money, Progress, Sheet, SegmentedControl, useToast } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { AmountInput, DatePicker } from '../../components/ui/fields'
import { GoalForm } from './Goals'
import { goalProgress, monthsToGoal } from '../../domain/goals'
import { addGoalContribution, deleteGoal, setGoalStatus } from '../../db/repo'
import { formatDate, diffDays } from '../../domain/dates'
import { formatPercent, parseAmountInput } from '../../domain/money'
import { newId } from '../../lib/id'

export default function GoalDetail() {
  const { id } = useParams()
  const f = useFinance()
  const navigate = useNavigate()
  const toast = useToast()
  const [edit, setEdit] = useState(false)
  const [contrib, setContrib] = useState<'add' | 'remove' | null>(null)
  const [confirm, setConfirm] = useState(false)
  const goal = f.goals.find(g => g.id === id)
  const p = useMemo(() => (goal ? goalProgress(goal, f.goalContributions) : null), [goal, f.goalContributions])
  if (!goal || !p) return <div className="page page-narrow"><PageHeader title="Hedef" back="/butce?sekme=hedefler" /><EmptyState icon="target" title="Hedef bulunamadı" /></div>
  const contribs = f.goalContributions.filter(c => c.goalId === goal.id).sort((a, b) => (a.date < b.date ? 1 : -1))
  const linked = goal.linkedAccountId ? f.accountById.get(goal.linkedAccountId) : undefined
  const monthsLeft = goal.targetDate ? Math.max(1, Math.ceil(diffDays(goal.targetDate, f.today) / 30.44)) : null
  const neededMonthly = monthsLeft && p.remainingMinor > 0 ? Math.ceil(p.remainingMinor / monthsLeft) : null
  const last90 = contribs.filter(c => diffDays(f.today, c.date) <= 90).reduce((s, c) => s + c.amountMinor, 0)
  const pace = last90 > 0 ? Math.round(last90 / 3) : 0
  const eta = monthsToGoal(p.remainingMinor, pace)

  return (
    <div className="page page-narrow">
      <PageHeader title={goal.name} back="/butce?sekme=hedefler" actions={<Button size="sm" variant="secondary" icon="pencil" onClick={() => setEdit(true)}>Düzenle</Button>} />
      <section className="card stack">
        <div className="row"><span className="ci" style={{ width: 48, height: 48 }}><Icon name={goal.icon} /></span><div className="grow"><div className="small muted">Hedef</div><div style={{ fontSize: 22, fontWeight: 700 }}><Money minor={goal.targetMinor} currency={goal.currency} /></div></div><strong style={{ fontSize: 20 }}>{formatPercent(p.percent)}</strong></div>
        <Progress percent={p.percent} label="Hedef ilerlemesi" thick />
        <dl style={{ margin: 0 }}>
          <div className="kv"><dt>Biriken</dt><dd><Money minor={p.savedMinor} currency={goal.currency} /></dd></div>
          <div className="kv"><dt>Kalan</dt><dd><Money minor={p.remainingMinor} currency={goal.currency} /></dd></div>
          {goal.targetDate && <div className="kv"><dt>Hedef tarihi</dt><dd>{formatDate(goal.targetDate)}</dd></div>}
          {neededMonthly && <div className="kv"><dt>Tarihe yetişmek için aylık</dt><dd><Money minor={neededMonthly} currency={goal.currency} /></dd></div>}
          {eta !== null && p.remainingMinor > 0 && <div className="kv"><dt>Son 90 gün temposuyla</dt><dd>yaklaşık {eta} ay</dd></div>}
          <div className="kv"><dt>Bağlı hesap</dt><dd>{linked?.name ?? 'Yok'}</dd></div>
        </dl>
        <p className="xsmall faint">Tahminler yalnızca bilgilendirme amaçlıdır, garanti değildir. Hedefe ayırma hesap bakiyesini değiştirmez.</p>
      </section>
      <div className="row">
        <Button className="grow" icon="plus" onClick={() => setContrib('add')}>Katkı ekle</Button>
        <Button className="grow" variant="secondary" icon="undo" onClick={() => setContrib('remove')} disabled={p.savedMinor <= 0}>Katkı geri al</Button>
      </div>
      <section className="card">
        <h2 style={{ marginBottom: 6 }}>Katkı geçmişi</h2>
        {goal.initialContributionMinor > 0 && <div className="kv"><dt>Başlangıç ({formatDate(goal.createdAt.slice(0, 10))})</dt><dd><Money minor={goal.initialContributionMinor} currency={goal.currency} /></dd></div>}
        {contribs.length === 0 && goal.initialContributionMinor === 0 ? <p className="small muted">Henüz katkı yok.</p> : contribs.map(c => (
          <div key={c.id} className="kv"><dt>{formatDate(c.date)}{c.note ? ` · ${c.note}` : ''}</dt><dd className={c.amountMinor < 0 ? 'expense' : ''}><Money minor={c.amountMinor} currency={goal.currency} sign="always" /></dd></div>
        ))}
      </section>
      <div className="row wrap">
        {goal.status === 'active' && p.percent >= 100 && <Button variant="soft" icon="circle-check" onClick={() => setGoalStatus(goal.id, 'completed')}>Tamamlandı olarak işaretle</Button>}
        {goal.status !== 'active' && <Button variant="secondary" icon="rotate-ccw" onClick={() => setGoalStatus(goal.id, 'active')}>Yeniden etkinleştir</Button>}
        {goal.status === 'active' && <Button variant="secondary" icon="archive" onClick={() => setGoalStatus(goal.id, 'archived')}>Arşivle</Button>}
        <Button variant="danger" icon="trash" onClick={() => setConfirm(true)}>Sil</Button>
      </div>
      {edit && <GoalForm initial={goal} onClose={() => setEdit(false)} />}
      {contrib && <ContributionSheet mode={contrib} onClose={() => setContrib(null)} goalId={goal.id} currency={goal.currency} today={f.today} />}
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} danger title="Hedef silinsin mi?" confirmLabel="Sil" body="Hedef ve katkı geçmişi silinir. Hesap bakiyeleri değişmez çünkü katkılar yalnızca ayırmadır."
        onConfirm={async () => { await deleteGoal(goal.id); toast('Hedef silindi.'); navigate('/butce?sekme=hedefler', { replace: true }) }} />
    </div>
  )
}

function ContributionSheet({ mode: initialMode, onClose, goalId, currency, today }: { mode: 'add' | 'remove'; onClose(): void; goalId: string; currency: 'TRY' | 'USD' | 'EUR' | 'GBP'; today: string }) {
  const toast = useToast()
  const [mode, setMode] = useState(initialMode)
  const [v, setV] = useState('')
  const [date, setDate] = useState(today)
  const [id] = useState(newId)
  const [busy, setBusy] = useState(false)
  const p = v.trim() ? parseAmountInput(v, currency) : null
  return (
    <Sheet open onClose={onClose} title="Hedef katkısı">
      <div className="stack-lg">
        <SegmentedControl<'add' | 'remove'> label="Katkı yönü" variant="soft" value={mode} onChange={setMode} options={[{ value: 'add', label: 'Ayır' }, { value: 'remove', label: 'Geri al' }]} />
        <AmountInput big label="Tutar" value={v} onChange={setV} currency={currency} error={p && !p.ok ? p.error : null} autoFocus />
        <DatePicker label="Tarih" value={date} onChange={setDate} max={today} />
        <Button size="lg" block loading={busy} disabled={!p?.ok} onClick={async () => {
          if (!p?.ok) return
          setBusy(true)
          try {
            await addGoalContribution({ id, goalId, amountMinor: mode === 'add' ? p.minor : -p.minor, date })
            toast('Katkı kaydedildi.')
            onClose()
          } catch (e) { toast((e as Error).message, 'error'); setBusy(false) }
        }}>Kaydet</Button>
      </div>
    </Sheet>
  )
}
