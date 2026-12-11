import { useMemo, useState } from 'react'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { Banner, Button, ConfirmDialog, EmptyState, Money, Progress, SegmentedControl, Sheet, useToast } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { AccountPicker, AmountInput, CurrencyInput, DatePicker, TextField } from '../../components/ui/fields'
import { debtSummary, DEBT_STATUS_LABELS, type DebtSummary } from '../../domain/debts'
import { convertedTotal } from '../../domain/currency'
import { formatDate } from '../../domain/dates'
import { parseAmountInput, percentOf, type CurrencyCode } from '../../domain/money'
import { deleteDebt, recordDebtPayment, saveDebt } from '../../db/repo'
import { newId } from '../../lib/id'
import type { Debt, DebtDirection } from '../../domain/types'

export default function Debts() {
  const f = useFinance()
  const [tab, setTab] = useState<DebtDirection>('borrowed')
  const [form, setForm] = useState<Debt | 'new' | null>(null)
  const [pay, setPay] = useState<DebtSummary | null>(null)
  const [showSettled, setShowSettled] = useState(false)
  const all = useMemo(() => f.debts.map(d => debtSummary(d, f.transactions, f.today)), [f.debts, f.transactions, f.today])
  const list = all.filter(s => s.debt.direction === tab && (showSettled || s.status !== 'settled')).sort((a, b) => (a.debt.dueDate ?? '9') < (b.debt.dueDate ?? '9') ? -1 : 1)
  const totalOf = (dir: DebtDirection) => convertedTotal(all.filter(s => s.debt.direction === dir).map(s => ({ minor: s.outstandingMinor, currency: s.debt.currency })), f.base, f.rates)
  const borrowed = totalOf('borrowed')
  const lent = totalOf('lent')

  return (
    <div className="page page-narrow">
      <PageHeader title="Borçlar ve alacaklar" back="/hesaplar" actions={<Button size="sm" icon="plus" onClick={() => setForm('new')}>Yeni kayıt</Button>} />
      <div className="grid-2">
        <div className="card tight"><div className="small muted">Toplam borcum</div><div className="stat-value num expense"><Money minor={borrowed.total} currency={f.base} /></div></div>
        <div className="card tight"><div className="small muted">Toplam alacağım</div><div className="stat-value num income"><Money minor={lent.total} currency={f.base} /></div></div>
      </div>
      {(!borrowed.complete || !lent.complete) && <Banner tone="warn" icon="alert">Bazı tutarlar kur girilmediği için toplama dahil değil.</Banner>}
      <SegmentedControl<DebtDirection> label="Kayıt türü" value={tab} onChange={setTab} options={[{ value: 'borrowed', label: 'Borçlarım' }, { value: 'lent', label: 'Alacaklarım' }]} />
      {list.length === 0 ? (
        <div className="card"><EmptyState icon="hand-coins" title={tab === 'borrowed' ? 'Açık borç kaydı yok' : 'Açık alacak kaydı yok'} text="Bir kişiden aldığın veya birine verdiğin borcu kaydet; ödemeleri ekledikçe kalan tutar güncellenir. Borç almak gelir, borç vermek gider sayılmaz." action={<Button icon="plus" onClick={() => setForm('new')}>Kayıt ekle</Button>} /></div>
      ) : (
        <div className="stack">
          {list.map(s => (
            <section key={s.debt.id} className="card stack">
              <div className="row between">
                <div className="row"><span className="ci"><Icon name={tab === 'borrowed' ? 'arrow-up-right' : 'arrow-down-left'} /></span><div><strong>{s.debt.counterparty}</strong><div className="xsmall muted">{formatDate(s.debt.date)}{s.debt.dueDate ? ` · Vade ${formatDate(s.debt.dueDate)}` : ''}</div></div></div>
                <span className={`badge ${s.status === 'overdue' ? 'bad' : s.status === 'settled' ? 'good' : ''}`}>{DEBT_STATUS_LABELS[s.status]}</span>
              </div>
              <Progress percent={percentOf(s.paidMinor, s.debt.principalMinor)} label={`${s.debt.counterparty} ödeme ilerlemesi`} />
              <div className="progress-meta"><span>{tab === 'borrowed' ? 'Ödenen' : 'Tahsil edilen'} <Money minor={s.paidMinor} currency={s.debt.currency} /></span><span>Kalan <strong><Money minor={s.outstandingMinor} currency={s.debt.currency} /></strong></span></div>
              {s.debt.note && <p className="small muted" style={{ margin: 0 }}>{s.debt.note}</p>}
              <div className="row">
                {s.status !== 'settled' && <Button size="sm" variant="soft" icon="plus" onClick={() => setPay(s)}>{tab === 'borrowed' ? 'Ödeme kaydet' : 'Tahsilat kaydet'}</Button>}
                <Button size="sm" variant="ghost" icon="pencil" onClick={() => setForm(s.debt)}>Düzenle</Button>
              </div>
            </section>
          ))}
        </div>
      )}
      {all.some(s => s.debt.direction === tab && s.status === 'settled') && <label className="check"><input type="checkbox" checked={showSettled} onChange={e => setShowSettled(e.target.checked)} />Tamamlananları göster</label>}
      {form && <DebtForm initial={form === 'new' ? undefined : form} direction={tab} onClose={() => setForm(null)} />}
      {pay && <PaymentSheet s={pay} onClose={() => setPay(null)} />}
    </div>
  )
}

function DebtForm({ initial, direction: dir0, onClose }: { initial?: Debt; direction: DebtDirection; onClose(): void }) {
  const f = useFinance()
  const toast = useToast()
  const [id] = useState(() => initial?.id ?? newId())
  const [direction, setDirection] = useState<DebtDirection>(initial?.direction ?? dir0)
  const [counterparty, setCounterparty] = useState(initial?.counterparty ?? '')
  const [currency, setCurrency] = useState<CurrencyCode>(initial?.currency ?? f.base)
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(initial?.date ?? f.today)
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? '')
  const [accountId, setAccountId] = useState<string | undefined>(initial?.accountId)
  const [note, setNote] = useState(initial?.note ?? '')
  const [busy, setBusy] = useState(false)
  const [del, setDel] = useState(false)
  const [err, setErr] = useState<Record<string, string>>({})

  const submit = async () => {
    const e: Record<string, string> = {}
    if (!counterparty.trim()) e.name = 'Kişi veya kurum adı girin.'
    const a = initial ? { ok: true as const, minor: initial.principalMinor } : parseAmountInput(amount, currency)
    if (!a.ok) e.amount = a.error
    setErr(e)
    if (Object.keys(e).length || !a.ok) return
    setBusy(true)
    try {
      await saveDebt({ id, direction, counterparty, principalMinor: a.minor, currency, date, dueDate: dueDate || undefined, accountId, note: note.trim() || undefined })
      toast('Kayıt kaydedildi.')
      onClose()
    } catch (ex) { toast((ex as Error).message, 'error') } finally { setBusy(false) }
  }

  return (
    <Sheet open onClose={onClose} title={initial ? 'Kaydı düzenle' : 'Yeni borç / alacak'}>
      <form className="stack-lg" onSubmit={e => { e.preventDefault(); submit() }} noValidate>
        {!initial && <SegmentedControl<DebtDirection> label="Yön" value={direction} onChange={setDirection} options={[{ value: 'borrowed', label: 'Borç aldım' }, { value: 'lent', label: 'Borç verdim' }]} />}
        <TextField label="Kişi veya kurum" value={counterparty} maxLength={60} onChange={e => setCounterparty(e.target.value)} error={err.name} />
        {!initial ? (
          <>
            <CurrencyInput value={currency} onChange={c => { setCurrency(c); setAccountId(undefined) }} />
            <AmountInput label="Tutar" value={amount} onChange={setAmount} currency={currency} error={err.amount} />
            <DatePicker label="Tarih" value={date} onChange={setDate} max={f.today} />
            <AccountPicker label={direction === 'borrowed' ? 'Paranın girdiği hesap (isteğe bağlı)' : 'Paranın çıktığı hesap (isteğe bağlı)'} value={accountId} onChange={setAccountId} filter={a => a.kind !== 'credit_card' && a.currency === currency && !a.archived} allowNone="Hesaba yansıtma, yalnızca kayıt" />
          </>
        ) : <div className="card-soft small">Tutar ve hesap, finansal geçmişi korumak için sonradan değiştirilemez. Tutar: <strong><Money minor={initial.principalMinor} currency={initial.currency} /></strong></div>}
        <DatePicker label="Vade tarihi (isteğe bağlı)" value={dueDate} onChange={setDueDate} min={date} />
        <TextField label="Not (isteğe bağlı)" value={note} maxLength={200} onChange={e => setNote(e.target.value)} />
        <Button type="submit" size="lg" block loading={busy}>Kaydet</Button>
        {initial && <Button variant="danger" icon="trash" onClick={() => setDel(true)}>Kaydı sil</Button>}
      </form>
      <ConfirmDialog open={del} onClose={() => setDel(false)} danger title="Kayıt silinsin mi?" confirmLabel="Sil"
        body="Kayıt ve buna bağlı ödeme/tahsilat işlemleri silinir; ilgili hesap bakiyeleri buna göre değişir." onConfirm={async () => { await deleteDebt(id); toast('Kayıt silindi.'); onClose() }} />
    </Sheet>
  )
}

function PaymentSheet({ s, onClose }: { s: DebtSummary; onClose(): void }) {
  const f = useFinance()
  const toast = useToast()
  const [id] = useState(newId)
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(f.today)
  const [accountId, setAccountId] = useState<string | undefined>(s.debt.accountId)
  const [busy, setBusy] = useState(false)
  const p = amount.trim() ? parseAmountInput(amount, s.debt.currency) : null
  const over = p?.ok && p.minor > s.outstandingMinor
  return (
    <Sheet open onClose={onClose} title={s.debt.direction === 'borrowed' ? 'Borç ödemesi' : 'Tahsilat'}>
      <div className="stack-lg">
        <div className="card-soft row between"><span>{s.debt.counterparty} · kalan</span><strong className="num"><Money minor={s.outstandingMinor} currency={s.debt.currency} /></strong></div>
        <AmountInput big label="Tutar" value={amount} onChange={setAmount} currency={s.debt.currency} error={p && !p.ok ? p.error : over ? 'Kalan tutardan fazla olamaz.' : null} autoFocus />
        <AccountPicker label="Hesap" value={accountId} onChange={setAccountId} filter={a => a.kind !== 'credit_card' && a.currency === s.debt.currency && !a.archived} />
        <DatePicker label="Tarih" value={date} onChange={setDate} max={f.today} />
        <Button size="lg" block loading={busy} disabled={!p?.ok || over || !accountId} onClick={async () => {
          if (!p?.ok || !accountId) return
          setBusy(true)
          try { await recordDebtPayment(s.debt.id, accountId, p.minor, date, id); toast('Kaydedildi.'); onClose() } catch (e) { toast((e as Error).message, 'error'); setBusy(false) }
        }}>Kaydet</Button>
      </div>
    </Sheet>
  )
}
