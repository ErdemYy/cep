import { useState } from 'react'
import { Button, SegmentedControl, Sheet, useToast } from '../../components/ui'
import { AmountInput, CurrencyInput, DatePicker, IconPicker, SelectField, TextField } from '../../components/ui/fields'
import { saveAccount } from '../../db/repo'
import { useFinance } from '../../app/store'
import { newId } from '../../lib/id'
import { minorToInput, parseAmountInput, type CurrencyCode } from '../../domain/money'
import type { Account, AccountKind, VisualStyle } from '../../domain/types'
import { ACCOUNT_KIND_LABELS, VISUAL_STYLE_LABELS } from '../../domain/catalog'
import { AccountCard } from '../../components/finance/Finance'

const DEFAULT_ICON: Record<AccountKind, string> = { cash: 'wallet', checking: 'landmark', savings: 'piggy-bank', deposit: 'coins', wallet: 'smartphone', fx: 'banknote', other: 'gem', credit_card: 'credit-card' }

export function AccountForm({ open, onClose, initial, card }: { open: boolean; onClose(): void; initial?: Account; card?: boolean }) {
  const f = useFinance()
  const toast = useToast()
  const isCard = initial ? initial.kind === 'credit_card' : Boolean(card)
  const [id] = useState(() => initial?.id ?? newId())
  const [name, setName] = useState(initial?.name ?? '')
  const [kind, setKind] = useState<AccountKind>(initial?.kind ?? (isCard ? 'credit_card' : 'checking'))
  const [currency, setCurrency] = useState<CurrencyCode>(initial?.currency ?? f.base)
  const [opening, setOpening] = useState(initial ? minorToInput(Math.abs(initial.openingBalanceMinor), initial.currency) : '')
  const [openingNegative, setOpeningNegative] = useState(initial ? initial.openingBalanceMinor < 0 && !isCard : false)
  const [openingDate, setOpeningDate] = useState(initial?.openingDate ?? f.today)
  const [icon, setIcon] = useState(initial?.icon ?? DEFAULT_ICON[initial?.kind ?? (isCard ? 'credit_card' : 'checking')])
  const [style, setStyle] = useState<VisualStyle>(initial?.visualStyle ?? (isCard ? 'obsidian' : 'forest'))
  const [limit, setLimit] = useState(initial?.card ? minorToInput(initial.card.limitMinor, initial.currency) : '')
  const [statementDay, setStatementDay] = useState(String(initial?.card?.statementDay ?? 15))
  const [dueDay, setDueDay] = useState(String(initial?.card?.dueDay ?? 25))
  const [last4, setLast4] = useState(initial?.card?.last4 ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const hasTx = initial ? f.transactions.some(t => t.accountId === initial.id || t.toAccountId === initial.id) : false

  const submit = async () => {
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Ad girin.'
    let openingMinor = 0
    if (opening.trim()) {
      const p = parseAmountInput(opening, currency, { allowZero: true })
      if (!p.ok) errs.opening = p.error
      else openingMinor = p.minor
    }
    let limitMinor = 0
    if (isCard) {
      const p = parseAmountInput(limit, currency)
      if (!p.ok) errs.limit = p.error
      else limitMinor = p.minor
      if (!/^\d{1,2}$/.test(statementDay) || +statementDay < 1 || +statementDay > 31) errs.statementDay = '1–31 arası gün.'
      if (!/^\d{1,2}$/.test(dueDay) || +dueDay < 1 || +dueDay > 31) errs.dueDay = '1–31 arası gün.'
      if (last4 && !/^\d{4}$/.test(last4)) errs.last4 = 'Yalnızca 4 rakam.'
    }
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      await saveAccount({
        id, name, kind: isCard ? 'credit_card' : kind, currency,
        openingBalanceMinor: isCard ? -openingMinor : openingNegative ? -openingMinor : openingMinor,
        openingDate, icon, visualStyle: style, archived: initial?.archived ?? false,
        card: isCard ? { limitMinor, statementDay: +statementDay, dueDay: +dueDay, last4: last4 || undefined } : undefined,
      })
      toast(initial ? 'Kaydedildi.' : isCard ? 'Kart eklendi.' : 'Hesap oluşturuldu.')
      onClose()
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const preview: Account = {
    id, name: name || (isCard ? 'Kart adı' : 'Hesap adı'), kind: isCard ? 'credit_card' : kind, currency, openingBalanceMinor: 0, openingDate, icon, visualStyle: style, archived: false, order: 0, createdAt: '', updatedAt: '',
    card: isCard ? { limitMinor: 0, statementDay: 1, dueDay: 1, last4: /^\d{4}$/.test(last4) ? last4 : undefined } : undefined,
  }

  return (
    <Sheet open={open} onClose={onClose} title={initial ? (isCard ? 'Kartı düzenle' : 'Hesabı düzenle') : isCard ? 'Kredi kartı ekle' : 'Yeni hesap'}>
      <form className="stack-lg" onSubmit={e => { e.preventDefault(); submit() }} noValidate>
        <div style={{ display: 'grid', placeItems: 'center' }}><div style={{ width: '100%', maxWidth: 300 }}><AccountCard account={preview} balance={0} /></div></div>
        <TextField label={isCard ? 'Kart takma adı' : 'Hesap adı'} value={name} maxLength={60} onChange={e => setName(e.target.value)} error={errors.name} placeholder={isCard ? 'Örn. Günlük kartım' : 'Örn. Maaş hesabı'} />
        {!isCard && (
          <SelectField<AccountKind> label="Hesap türü" value={kind} onChange={k => { setKind(k); if (!initial) setIcon(DEFAULT_ICON[k]) }}
            options={(Object.keys(ACCOUNT_KIND_LABELS) as AccountKind[]).filter(k => k !== 'credit_card').map(k => ({ value: k, label: ACCOUNT_KIND_LABELS[k] }))} />
        )}
        <CurrencyInput value={currency} onChange={setCurrency} disabled={hasTx} />
        {hasTx && <p className="xsmall faint" style={{ marginTop: -12 }}>Hareketi olan hesabın para birimi değiştirilemez.</p>}
        {isCard ? (
          <>
            <AmountInput label="Kart limiti" value={limit} onChange={setLimit} currency={currency} error={errors.limit} />
            <div className="form-grid two">
              <TextField label="Hesap kesim günü" inputMode="numeric" value={statementDay} onChange={e => setStatementDay(e.target.value.replace(/\D/g, '').slice(0, 2))} error={errors.statementDay} hint="Ay kısa ise son güne kayar." />
              <TextField label="Son ödeme günü" inputMode="numeric" value={dueDay} onChange={e => setDueDay(e.target.value.replace(/\D/g, '').slice(0, 2))} error={errors.dueDay} hint="Kesimden sonraki ilk bu gün." />
            </div>
            <TextField label="Son 4 rakam (isteğe bağlı)" inputMode="numeric" autoComplete="off" value={last4} onChange={e => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))} error={errors.last4} hint="Tam kart numarası, CVV veya PIN asla istenmez ve saklanmaz." />
            <AmountInput label="Açılış borcu (isteğe bağlı)" value={opening} onChange={setOpening} currency={currency} error={errors.opening} />
            <p className="xsmall faint" style={{ marginTop: -12 }}>Açılış borcu kartın mevcut borcudur; hiçbir dönemin harcaması sayılmaz.</p>
          </>
        ) : (
          <>
            <AmountInput label="Açılış bakiyesi" value={opening} onChange={setOpening} currency={currency} error={errors.opening} />
            <label className="check"><input type="checkbox" checked={openingNegative} onChange={e => setOpeningNegative(e.target.checked)} />Açılış bakiyesi eksi (ör. ek hesap kullanımı)</label>
            <p className="xsmall faint" style={{ marginTop: -12 }}>Açılış bakiyesi gelir olarak sayılmaz.</p>
          </>
        )}
        <DatePicker label="Açılış tarihi" value={openingDate} onChange={setOpeningDate} />
        <div className="field">
          <span className="field-label">Görünüm</span>
          <SegmentedControl<VisualStyle> label="Kart görünümü" variant="soft" value={style} onChange={setStyle} options={(Object.keys(VISUAL_STYLE_LABELS) as VisualStyle[]).map(s => ({ value: s, label: <span className="small">{VISUAL_STYLE_LABELS[s]}</span> }))} />
        </div>
        <IconPicker value={icon} onChange={setIcon} />
        <Button type="submit" size="lg" block loading={busy}>{initial ? 'Kaydet' : isCard ? 'Kartı ekle' : 'Hesabı oluştur'}</Button>
      </form>
    </Sheet>
  )
}
