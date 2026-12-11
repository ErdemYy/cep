import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { useBusy } from '../../app/pwa'
import { PageHeader } from '../../app/Layout'
import { Banner, Button, SegmentedControl, Switch, useToast } from '../../components/ui'
import { AccountPicker, AmountInput, CategoryPicker, DatePicker, SelectField, TextField, Field } from '../../components/ui/fields'
import { Icon } from '../../components/ui/Icon'
import { attachReceipt, confirmOccurrence, deleteMedia, saveMedia, saveRecurringRule, saveTransaction } from '../../db/repo'
import { processImage } from '../../lib/image'
import { newId, nowStamp } from '../../lib/id'
import { minorToInput, parseAmountInput, formatMoney } from '../../domain/money'
import type { MediaRecord, Period, Transaction, TransactionKind } from '../../domain/types'
import { PERIOD_LABELS } from '../../domain/recurrence'
import { cycleFor, shiftCycle, statementSummary } from '../../domain/cards'
import { formatDate } from '../../domain/dates'
import { useMediaUrl } from '../profile/Avatar'

type Mode = 'expense' | 'income' | 'transfer' | 'card_payment' | 'refund' | 'adjustment'
const PARAM_TO_MODE: Record<string, Mode> = { gider: 'expense', gelir: 'income', transfer: 'transfer', kart: 'card_payment', iade: 'refund', duzeltme: 'adjustment' }

export default function TransactionForm() {
  const { id: editId } = useParams()
  const [params] = useSearchParams()
  const f = useFinance()
  const navigate = useNavigate()
  const toast = useToast()
  const existing = editId ? f.transactions.find(t => t.id === editId) : undefined
  const loaded = useRef(false)

  const [txId] = useState(() => editId ?? newId())
  const [mode, setMode] = useState<Mode>(PARAM_TO_MODE[params.get('tur') ?? ''] ?? 'expense')
  const [amount, setAmount] = useState('')
  const [toAmount, setToAmount] = useState('')
  const [accountId, setAccountId] = useState<string | undefined>(params.get('hesap') ?? undefined)
  const [toAccountId, setToAccountId] = useState<string | undefined>(params.get('hedef') ?? undefined)
  const [categoryId, setCategoryId] = useState<string | undefined>()
  const [date, setDate] = useState(f.today)
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [adjustSign, setAdjustSign] = useState<'1' | '-1'>('-1')
  const [statementKey, setStatementKey] = useState('')
  const [repeat, setRepeat] = useState(false)
  const [period, setPeriod] = useState<Period>('monthly')
  const [receipt, setReceipt] = useState<MediaRecord | null>(null)
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null)
  const [removeReceipt, setRemoveReceipt] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const savingRef = useRef(false)
  useBusy(true)

  useEffect(() => {
    if (!existing || loaded.current) return
    loaded.current = true
    setMode(existing.kind as Mode)
    setAmount(minorToInput(existing.amountMinor, existing.currency))
    if (existing.toAmountMinor) {
      const to = f.accountById.get(existing.toAccountId ?? '')
      setToAmount(minorToInput(existing.toAmountMinor, to?.currency ?? existing.currency))
    }
    setAccountId(existing.accountId)
    setToAccountId(existing.toAccountId)
    setCategoryId(existing.categoryId)
    setDate(existing.date)
    setTitle(existing.title)
    setNote(existing.note ?? '')
    setStatementKey(existing.statementKey ?? '')
    if (existing.adjustSign) setAdjustSign(String(existing.adjustSign) as '1' | '-1')
  }, [existing, f.accountById])

  // Önizleme URL'si yalnızca seçili dosya için oluşturulur ve değişince serbest bırakılır
  useEffect(() => {
    if (!receipt) { setReceiptPreview(null); return }
    const url = URL.createObjectURL(receipt.blob)
    setReceiptPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [receipt])
  const existingReceiptUrl = useMediaUrl(!removeReceipt && !receipt ? existing?.receiptId : undefined)

  const account = accountId ? f.accountById.get(accountId) : undefined
  const toAccount = toAccountId ? f.accountById.get(toAccountId) : undefined
  const currency = account?.currency ?? f.base
  const crossCurrency = (mode === 'transfer' || mode === 'card_payment') && account && toAccount && account.currency !== toAccount.currency
  const isInstallment = Boolean(existing?.installmentPlanId)
  const locked = Boolean(existing && (existing.installmentPlanId || existing.debtId || existing.subscriptionId))

  const cycles = useMemo(() => {
    if (mode !== 'card_payment' || !toAccount?.card) return []
    let c = cycleFor(toAccount, f.today)
    const list = []
    for (let i = 0; i < 4; i++) {
      c = shiftCycle(toAccount, c, -1)
      const s = statementSummary(toAccount, c, f.transactions, f.today)
      if (s.chargesMinor > 0) list.push(s)
    }
    return list
  }, [mode, toAccount, f.today, f.transactions])

  const accountFilter = (a: { kind: string }) => {
    if (mode === 'income') return a.kind !== 'credit_card'
    if (mode === 'transfer' || mode === 'card_payment') return a.kind !== 'credit_card'
    return true
  }

  const pickFile = async (file: File | undefined) => {
    if (!file) return
    try {
      setReceipt(await processImage(file, 'receipt'))
      setRemoveReceipt(false)
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }

  const submit = async () => {
    if (savingRef.current) return
    const errs: Record<string, string> = {}
    const parsed = parseAmountInput(amount, currency)
    if (!parsed.ok) errs.amount = parsed.error
    if (!account) errs.account = 'Hesap seçin.'
    if ((mode === 'transfer' || mode === 'card_payment') && !toAccount) errs.to = 'Hedef hesap seçin.'
    if ((mode === 'expense' || mode === 'income' || mode === 'refund') && !categoryId) errs.category = 'Kategori seçin.'
    let toMinor: number | undefined
    if (crossCurrency) {
      const p = parseAmountInput(toAmount, toAccount!.currency)
      if (!p.ok) errs.toAmount = p.error
      else toMinor = p.minor
    }
    if (!date) errs.date = 'Tarih seçin.'
    setErrors(errs)
    if (Object.keys(errs).length || !parsed.ok || !account) return

    savingRef.current = true
    setSaving(true)
    const cat = categoryId ? f.categoryById.get(categoryId) : undefined
    const defaultTitle = mode === 'transfer' ? `${account.name} → ${toAccount?.name ?? ''}` : mode === 'card_payment' ? `${toAccount?.name ?? 'Kart'} ödemesi` : mode === 'adjustment' ? 'Bakiye düzeltmesi' : cat?.name ?? 'İşlem'
    const now = nowStamp()
    const tx: Transaction = {
      ...(existing ?? {}),
      id: txId,
      kind: mode as TransactionKind,
      date,
      amountMinor: parsed.minor,
      currency: account.currency,
      accountId: account.id,
      toAccountId: mode === 'transfer' || mode === 'card_payment' ? toAccount?.id : undefined,
      toAmountMinor: crossCurrency ? toMinor : undefined,
      adjustSign: mode === 'adjustment' ? (Number(adjustSign) as 1 | -1) : undefined,
      categoryId: mode === 'expense' || mode === 'income' || mode === 'refund' ? categoryId : undefined,
      statementKey: mode === 'card_payment' && statementKey ? statementKey : undefined,
      title: title.trim() || defaultTitle,
      note: note.trim() || undefined,
      receiptId: removeReceipt ? undefined : existing?.receiptId,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    let savedMediaId: string | null = null
    try {
      if (!existing && repeat && (mode === 'income' || mode === 'expense')) {
        const ruleId = newId()
        await saveRecurringRule({ id: ruleId, kind: mode, name: tx.title, amountMinor: tx.amountMinor, currency: tx.currency, accountId: tx.accountId, categoryId: tx.categoryId!, recurrence: { period }, startDate: date, active: true })
        const r = await confirmOccurrence(ruleId, date)
        if (!r.duplicate && receipt) {
          await saveMedia(receipt)
          savedMediaId = receipt.id
          await attachReceipt(r.tx.id, receipt.id)
        }
        toast('İşlem kaydedildi ve tekrar planı oluşturuldu.')
        navigate('/', { replace: true })
        return
      }
      if (receipt) {
        await saveMedia(receipt)
        savedMediaId = receipt.id
        if (existing?.receiptId) tx.receiptId = existing.receiptId
      }
      const result = await saveTransaction(tx, existing ? 'update' : 'create')
      if (receipt) await attachReceipt(tx.id, receipt.id)
      else if (removeReceipt && existing?.receiptId) await attachReceipt(tx.id, null)
      toast(result.duplicate ? 'Bu işlem zaten kaydedilmişti.' : existing ? 'İşlem güncellendi.' : 'İşlem kaydedildi.')
      navigate(existing ? `/islem/${tx.id}` : '/', { replace: true })
    } catch (e) {
      if (savedMediaId && !existing) await deleteMedia(savedMediaId).catch(() => undefined)
      toast((e as Error).message || 'Kayıt başarısız oldu. Bilgileriniz korunuyor.', 'error')
      savingRef.current = false
      setSaving(false)
    }
  }

  const noAccounts = f.accounts.filter(a => !a.archived).length === 0

  return (
    <div className="page page-narrow">
      <PageHeader title={existing ? 'İşlemi Düzenle' : 'İşlem Ekle'} back />
      {noAccounts && <Banner tone="warn" icon="wallet">Önce bir hesap oluşturun. <a className="income" href="/hesaplar?yeni=hesap" style={{ fontWeight: 650 }}>Hesap oluştur</a></Banner>}
      <form className="stack-lg" onSubmit={e => { e.preventDefault(); submit() }} noValidate>
        {!locked && (
          <SegmentedControl<Mode> label="İşlem türü" variant="kind" value={mode === 'card_payment' || mode === 'refund' || mode === 'adjustment' ? mode : mode} onChange={m => { setMode(m); setErrors({}) }}
            options={[{ value: 'expense', label: 'Gider', kind: 'expense' }, { value: 'income', label: 'Gelir' }, { value: 'transfer', label: 'Transfer' }]} />
        )}
        {!locked && (
          <div className="chips" role="radiogroup" aria-label="Diğer işlem türleri">
            {([['card_payment', 'Kart ödemesi'], ['refund', 'İade'], ['adjustment', 'Bakiye düzeltmesi']] as [Mode, string][]).map(([m, l]) => (
              <button key={m} type="button" className="chip" role="radio" aria-checked={mode === m} onClick={() => { setMode(m); setErrors({}) }}>{l}</button>
            ))}
          </div>
        )}
        {isInstallment && <Banner icon="layers">Bu kayıt bir taksit planına aittir. Tutar, tarih ve kart plan üzerinden düzenlenir.</Banner>}

        <div className="card" style={{ paddingTop: 8 }}>
          <AmountInput big label={mode === 'card_payment' ? 'Ödeme tutarı' : 'Tutar'} value={amount} onChange={setAmount} currency={currency} error={errors.amount} autoFocus={!existing} name="amount" />
        </div>

        <div className="card stack-lg">
          {!isInstallment && (
            <AccountPicker label={mode === 'transfer' || mode === 'card_payment' ? 'Kaynak hesap' : mode === 'expense' ? 'Hesap veya kart' : 'Hesap'} value={accountId} onChange={setAccountId} filter={accountFilter} />
          )}
          {errors.account && <div className="field-error">{errors.account}</div>}
          {(mode === 'transfer' || mode === 'card_payment') && (
            <>
              <AccountPicker label={mode === 'card_payment' ? 'Kredi kartı' : 'Hedef hesap'} value={toAccountId} onChange={setToAccountId}
                filter={a => a.id !== accountId && (mode === 'card_payment' ? a.kind === 'credit_card' : a.kind !== 'credit_card')} />
              {errors.to && <div className="field-error">{errors.to}</div>}
              {crossCurrency && (
                <AmountInput label={`Hedef hesaba geçen tutar (${toAccount!.currency})`} value={toAmount} onChange={setToAmount} currency={toAccount!.currency} error={errors.toAmount} />
              )}
              {crossCurrency && <p className="xsmall faint">Farklı para birimleri arasında iki tutarı da girin. Bu işlemin kuru yalnızca bu kayıt için geçerlidir.</p>}
            </>
          )}
          {mode === 'card_payment' && cycles.length > 0 && (
            <SelectField label="İlgili ekstre (isteğe bağlı)" value={statementKey} onChange={setStatementKey}
              options={[{ value: '', label: 'Otomatik (ödeme tarihine göre)' }, ...cycles.map(c => ({ value: c.key, label: `${formatDate(c.closing)} kesim · kalan ${formatMoney(c.remainingMinor, toAccount!.currency)}` }))]} />
          )}
          {(mode === 'expense' || mode === 'income' || mode === 'refund') && (
            <>
              <CategoryPicker kind={mode === 'income' ? 'income' : 'expense'} value={categoryId} onChange={setCategoryId} />
              {errors.category && <div className="field-error">{errors.category}</div>}
            </>
          )}
          {mode === 'adjustment' && (
            <SelectField<'1' | '-1'> label="Düzeltme yönü" value={adjustSign} onChange={setAdjustSign} options={[{ value: '-1', label: 'Bakiyeyi azalt' }, { value: '1', label: 'Bakiyeyi artır' }]}
              hint="Bakiye düzeltmesi gelir veya gider sayılmaz; yalnızca hesap bakiyesini gerçek duruma eşitler." />
          )}
          {!isInstallment && <DatePicker label="Tarih" value={date} onChange={setDate} error={errors.date} />}
          {date > f.today && <p className="xsmall faint">İleri tarihli kayıt, tarihi gelene kadar bakiyeye ve analizlere yansımaz.</p>}
          <TextField label="Açıklama" value={title} maxLength={120} onChange={e => setTitle(e.target.value)} placeholder={mode === 'transfer' ? 'Örn. Nakit çekim' : 'Örn. Haftalık market'} />
          <Field label="Not (isteğe bağlı)" id="tx-note">
            <textarea id="tx-note" className="textarea" maxLength={1000} value={note} onChange={e => setNote(e.target.value)} />
          </Field>
        </div>

        {!existing && (mode === 'income' || mode === 'expense') && (
          <div className="card stack">
            <div className="row between">
              <div><div style={{ fontWeight: 600 }}>Tekrarla</div><div className="small muted">Maaş, kira, fatura gibi düzenli kayıtlar için</div></div>
              <Switch checked={repeat} onChange={setRepeat} label="Bu işlemi tekrarla" />
            </div>
            {repeat && (
              <>
                <SelectField<Period> label="Periyot" value={period} onChange={setPeriod} options={(['weekly', 'monthly', 'quarterly', 'semiannual', 'yearly'] as Period[]).map(p => ({ value: p, label: PERIOD_LABELS[p] }))} />
                <p className="xsmall faint">Sonraki dönemler planlı olarak görünür; sen “gerçekleşti” demeden kayıt oluşturulmaz.</p>
              </>
            )}
          </div>
        )}

        {(mode === 'expense' || mode === 'refund') && (
          <div className="card stack">
            <div style={{ fontWeight: 600 }}>Fiş veya makbuz (isteğe bağlı)</div>
            {(receiptPreview || existingReceiptUrl) && <img src={receiptPreview ?? existingReceiptUrl ?? ''} alt="Seçilen makbuz önizlemesi" className="receipt-preview" />}
            <div className="row wrap">
              <label className="btn btn-secondary btn-sm"><Icon name="image" />Fotoğraf seç<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => { pickFile(e.target.files?.[0]); e.target.value = '' }} /></label>
              <label className="btn btn-secondary btn-sm"><Icon name="camera" />Kamera<input type="file" accept="image/*" capture="environment" className="sr-only" onChange={e => { pickFile(e.target.files?.[0]); e.target.value = '' }} /></label>
              {(receipt || (existing?.receiptId && !removeReceipt)) && <Button size="sm" variant="ghost" icon="trash" onClick={() => { setReceipt(null); setRemoveReceipt(true) }}>Kaldır</Button>}
            </div>
            <p className="xsmall faint">Fotoğraf yalnızca bu cihazda saklanır; konum ve EXIF bilgileri temizlenir.</p>
          </div>
        )}

        <Button type="submit" size="lg" block loading={saving} disabled={noAccounts}>İşlemi Kaydet</Button>
      </form>
    </div>
  )
}
