import { useMemo, useState } from 'react'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { Button, ConfirmDialog, EmptyState, Money, SegmentedControl, Sheet, Switch, useToast } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { RecurrenceField } from '../../components/finance/RecurrenceField'
import { AccountPicker, AmountInput, CategoryPicker, DatePicker, TextField } from '../../components/ui/fields'
import { PERIOD_LABELS, nextAfter, occurrencesBetween } from '../../domain/recurrence'
import { addDays, formatDate, parts } from '../../domain/dates'
import { minorToInput, parseAmountInput } from '../../domain/money'
import { confirmOccurrence, deleteRecurringRule, saveRecurringRule, skipOccurrence } from '../../db/repo'
import { newId } from '../../lib/id'
import type { Recurrence, RecurringRule } from '../../domain/types'

export default function Recurring() {
  const f = useFinance()
  const toast = useToast()
  const [form, setForm] = useState<RecurringRule | 'new' | null>(null)
  const [confirmFor, setConfirmFor] = useState<{ rule: RecurringRule; date: string } | null>(null)
  const handled = useMemo(() => new Set(f.recurringOccurrences.map(o => o.key)), [f.recurringOccurrences])
  const pending = useMemo(() => {
    const out: { rule: RecurringRule; date: string }[] = []
    for (const r of f.recurringRules) {
      if (!r.active) continue
      for (const d of occurrencesBetween(r.startDate, r.recurrence, addDays(f.today, -62), f.today, r.endDate, parts(r.startDate).d)) {
        if (!handled.has(`rule:${r.id}:${d}`)) out.push({ rule: r, date: d })
      }
    }
    return out.sort((a, b) => (a.date < b.date ? -1 : 1))
  }, [f.recurringRules, handled, f.today])

  const nextOf = (r: RecurringRule) => occurrencesBetween(r.startDate, r.recurrence, addDays(f.today, 1), addDays(f.today, 400), r.endDate, parts(r.startDate).d)[0]

  return (
    <div className="page page-narrow">
      <PageHeader title="Tekrarlayan işlemler" back="/butce" actions={<Button size="sm" icon="plus" onClick={() => setForm('new')}>Yeni kural</Button>} />
      <p className="small muted">Maaş, kira veya fatura gibi düzenli hareketleri planla. Planlanan tekrar, sen onaylayana kadar gerçekleşmiş işlem sayılmaz ve bakiyeyi değiştirmez.</p>
      {pending.length > 0 && (
        <section className="card stack" aria-label="Onay bekleyenler">
          <h2>Onay bekleyen ({pending.length})</h2>
          <ul className="list">
            {pending.map(({ rule, date }) => (
              <li key={`${rule.id}:${date}`} className="tx-row">
                <span className="ci"><Icon name={rule.kind === 'income' ? 'arrow-down-left' : 'arrow-up-right'} /></span>
                <span className="tx-main"><span className="tx-title">{rule.name}</span><span className="tx-sub expense">{formatDate(date)} · beklemede</span></span>
                <span className="stack" style={{ gap: 4, alignItems: 'flex-end' }}>
                  <span className={`tx-amount num ${rule.kind === 'income' ? 'income' : ''}`}><Money minor={rule.amountMinor} currency={rule.currency} /></span>
                  <span className="row" style={{ gap: 6 }}>
                    <Button size="sm" variant="ghost" onClick={async () => { await skipOccurrence(rule.id, date); toast('Tekrar atlandı.') }}>Atla</Button>
                    <Button size="sm" variant="soft" onClick={() => setConfirmFor({ rule, date })}>Onayla</Button>
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {f.recurringRules.length === 0 ? (
        <div className="card"><EmptyState icon="calendar-clock" title="Tekrarlayan kural yok" text="Düzenli gelir ve giderlerini bir kez tanımla, zamanı gelince tek dokunuşla onayla." action={<Button icon="plus" onClick={() => setForm('new')}>Kural oluştur</Button>} /></div>
      ) : (
        <section className="card">
          <h2 style={{ marginBottom: 6 }}>Kurallar</h2>
          <ul className="list">
            {f.recurringRules.map(r => {
              const next = nextOf(r)
              return (
                <li key={r.id}>
                  <button type="button" className="tx-row" style={{ width: '100%', background: 'none', border: 0, color: 'inherit', textAlign: 'left', cursor: 'pointer' }} onClick={() => setForm(r)}>
                    <span className="ci"><Icon name={f.categoryById.get(r.categoryId)?.icon ?? 'repeat'} /></span>
                    <span className="tx-main">
                      <span className="tx-title">{r.name}</span>
                      <span className="tx-sub">{PERIOD_LABELS[r.recurrence.period]} · {f.accountById.get(r.accountId)?.name ?? 'Hesap yok'} · {r.active ? (next ? `Sonraki ${formatDate(next, 'short')}` : 'Bitti') : 'Duraklatıldı'}</span>
                    </span>
                    <span className={`tx-amount num ${r.kind === 'income' ? 'income' : ''}`}><Money minor={r.amountMinor} currency={r.currency} sign={r.kind === 'income' ? 'always' : undefined} /></span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {form && <RuleForm initial={form === 'new' ? undefined : form} onClose={() => setForm(null)} />}
      {confirmFor && <ConfirmSheet {...confirmFor} onClose={() => setConfirmFor(null)} />}
    </div>
  )
}

function ConfirmSheet({ rule, date, onClose }: { rule: RecurringRule; date: string; onClose(): void }) {
  const f = useFinance()
  const toast = useToast()
  const [amount, setAmount] = useState(minorToInput(rule.amountMinor, rule.currency))
  const [actual, setActual] = useState(date)
  const [busy, setBusy] = useState(false)
  const p = parseAmountInput(amount, rule.currency)
  return (
    <Sheet open onClose={onClose} title={`${rule.name} · ${formatDate(date)}`}>
      <div className="stack-lg">
        <AmountInput big label="Gerçekleşen tutar" value={amount} onChange={setAmount} currency={rule.currency} error={!p.ok ? p.error : null} />
        <DatePicker label="Gerçekleşme tarihi" value={actual} onChange={setActual} max={f.today} />
        <p className="xsmall faint">Tutar bu tekrara özeldir; kuralın kendisi değişmez.</p>
        <Button size="lg" block loading={busy} disabled={!p.ok} onClick={async () => {
          if (!p.ok) return
          setBusy(true)
          try {
            const r = await confirmOccurrence(rule.id, date, { amountMinor: p.minor, actualDate: actual })
            toast(r.duplicate ? 'Bu tekrar zaten kaydedilmiş.' : 'İşlem kaydedildi.')
            onClose()
          } catch (e) { toast((e as Error).message, 'error'); setBusy(false) }
        }}>Onayla ve kaydet</Button>
      </div>
    </Sheet>
  )
}

function RuleForm({ initial, onClose }: { initial?: RecurringRule; onClose(): void }) {
  const f = useFinance()
  const toast = useToast()
  const [id] = useState(() => initial?.id ?? newId())
  const [kind, setKind] = useState<'income' | 'expense'>(initial?.kind ?? 'expense')
  const [name, setName] = useState(initial?.name ?? '')
  const [accountId, setAccountId] = useState<string | undefined>(initial?.accountId)
  const account = accountId ? f.accountById.get(accountId) : undefined
  const currency = account?.currency ?? initial?.currency ?? f.base
  const [amount, setAmount] = useState(initial ? minorToInput(initial.amountMinor, initial.currency) : '')
  const [categoryId, setCategoryId] = useState<string | undefined>(initial?.categoryId)
  const [recurrence, setRecurrence] = useState<Recurrence>(initial?.recurrence ?? { period: 'monthly' })
  const [startDate, setStartDate] = useState(initial?.startDate ?? f.today)
  const [endDate, setEndDate] = useState(initial?.endDate ?? '')
  const [active, setActive] = useState(initial?.active ?? true)
  const [busy, setBusy] = useState(false)
  const [del, setDel] = useState(false)
  const [err, setErr] = useState<Record<string, string>>({})

  const submit = async () => {
    const e: Record<string, string> = {}
    const a = parseAmountInput(amount, currency)
    if (!name.trim()) e.name = 'Ad girin.'
    if (!a.ok) e.amount = a.error
    if (!accountId) e.account = 'Hesap seçin.'
    if (!categoryId) e.category = 'Kategori seçin.'
    setErr(e)
    if (Object.keys(e).length || !a.ok || !accountId || !categoryId) return
    setBusy(true)
    try {
      await saveRecurringRule({ id, kind, name, amountMinor: a.minor, currency, accountId, categoryId, recurrence, startDate, endDate: endDate || undefined, active })
      toast('Kural kaydedildi. Değişiklik yalnızca gelecekteki bekleyen tekrarları etkiler.')
      onClose()
    } catch (ex) { toast((ex as Error).message, 'error') } finally { setBusy(false) }
  }

  return (
    <Sheet open onClose={onClose} title={initial ? 'Kuralı düzenle' : 'Yeni tekrarlayan işlem'}>
      <form className="stack-lg" onSubmit={e => { e.preventDefault(); submit() }} noValidate>
        <SegmentedControl label="Tür" className="kind" value={kind} onChange={k => { setKind(k); setCategoryId(undefined) }} options={[{ value: 'expense', label: 'Gider', kind: 'expense' }, { value: 'income', label: 'Gelir', kind: 'income' }]} />
        <TextField label="Ad" value={name} maxLength={60} onChange={e => setName(e.target.value)} error={err.name} placeholder={kind === 'income' ? 'Ör. Maaş' : 'Ör. Kira'} />
        <AccountPicker label="Hesap" value={accountId} onChange={setAccountId} filter={a => !a.archived && (kind === 'expense' || a.kind !== 'credit_card')} />
        {err.account && <span className="field-error">{err.account}</span>}
        <AmountInput label="Tutar" value={amount} onChange={setAmount} currency={currency} error={err.amount} />
        <CategoryPicker kind={kind} value={categoryId} onChange={setCategoryId} />
        {err.category && <span className="field-error">{err.category}</span>}
        <RecurrenceField value={recurrence} onChange={setRecurrence} />
        <div className="form-grid">
          <DatePicker label="İlk tarih" value={startDate} onChange={setStartDate} />
          <DatePicker label="Bitiş tarihi (isteğe bağlı)" value={endDate} onChange={setEndDate} min={startDate} />
        </div>
        {startDate && <p className="xsmall faint" style={{ marginTop: -10 }}>Örnek sonraki tarih: {formatDate(nextAfter(startDate, recurrence, parts(startDate).d))}</p>}
        <Switch checked={active} onChange={setActive} label="Kural etkin" />
        <Button type="submit" size="lg" block loading={busy}>Kaydet</Button>
        {initial && <Button variant="danger" icon="trash" onClick={() => setDel(true)}>Kuralı sil</Button>}
      </form>
      <ConfirmDialog open={del} onClose={() => setDel(false)} danger title="Kural silinsin mi?" confirmLabel="Sil" body="Kural ve bekleyen tekrarlar silinir. Daha önce onaylanmış işlemler korunur."
        onConfirm={async () => { await deleteRecurringRule(id); toast('Kural silindi.'); onClose() }} />
    </Sheet>
  )
}
