import { cloneElement, isValidElement, useId, useMemo, useState, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react'
import { Icon, PICKABLE_ICONS } from './Icon'
import { Sheet } from './index'
import { CURRENCIES, CURRENCY_CODES, formatMoney, parseAmountInput, type CurrencyCode } from '../../domain/money'
import { useFinance } from '../../app/store'
import type { Account, Category } from '../../domain/types'
import { ACCOUNT_KIND_LABELS } from '../../domain/catalog'

export function Field({ label, error, hint, children, id }: { label: string; error?: string | null; hint?: ReactNode; children: ReactNode; id?: string }) {
  const auto = useId()
  // Kimlik verilmemişse tek alt öğeye otomatik kimlik atanır; böylece etiket her zaman girdiyle ilişkilendirilir.
  const child = !id && isValidElement(children) && !(children.props as { id?: string }).id ? cloneElement(children as ReactElement<{ id?: string }>, { id: auto }) : children
  const fid = id ?? (child !== children ? auto : undefined)
  return (
    <div className="field">
      <label htmlFor={fid}>{label}</label>
      {child}
      {error ? <div className="field-error" id={fid ? `${fid}-err` : undefined}><Icon name="alert" size={15} />{error}</div> : hint ? <div className="field-hint">{hint}</div> : null}
    </div>
  )
}

export function TextField({ label, error, hint, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string | null; hint?: ReactNode }) {
  const id = useId()
  return (
    <Field label={label} error={error} hint={hint} id={id}>
      <input id={id} className="input" aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : undefined} {...rest} />
    </Field>
  )
}

/**
 * Tutar girişi metin olarak tutulur ve yalnızca kayıt anında merkezi ayrıştırıcıyla küçük birime çevrilir.
 * Gösterim ile giriş ayrıdır; mobilde ondalık klavye açılır.
 */
export function useAmount(initial = '', currency: CurrencyCode = 'TRY') {
  const [text, setText] = useState(initial)
  const parsed = useMemo(() => (text.trim() ? parseAmountInput(text, currency) : null), [text, currency])
  return { text, setText, parsed, minor: parsed?.ok ? parsed.minor : null, error: parsed && !parsed.ok ? parsed.error : null }
}

export function AmountInput({ label = 'Tutar', value, onChange, currency, error, big, autoFocus, name }: { label?: string; value: string; onChange(v: string): void; currency: CurrencyCode; error?: string | null; big?: boolean; autoFocus?: boolean; name?: string }) {
  const id = useId()
  const parsed = value.trim() ? parseAmountInput(value, currency) : null
  const clean = (v: string) => v.replace(/[^\d.,]/g, '').slice(0, 22)
  if (big) {
    return (
      <div className="amount-field">
        <label htmlFor={id}>{label}</label>
        <div className="amount-input-wrap">
          <span className="cur" aria-hidden>{CURRENCIES[currency].symbol}</span>
          <input
            id={id} name={name} className="amount-input" inputMode="decimal" autoComplete="off" placeholder="0,00" value={value} autoFocus={autoFocus}
            onChange={e => onChange(clean(e.target.value))} aria-invalid={error ? true : undefined} aria-describedby={`${id}-p`}
            style={{ width: `${Math.max(4, value.length + 1)}ch` }}
          />
        </div>
        <div className="amount-underline" aria-hidden />
        <div className="amount-preview" id={`${id}-p`} aria-live="polite">
          {error ? <span className="expense">{error}</span> : parsed?.ok ? formatMoney(parsed.minor, currency) : 'Ondalık için virgül kullanın'}
        </div>
      </div>
    )
  }
  return (
    <Field label={label} id={id} error={error} hint={parsed?.ok ? formatMoney(parsed.minor, currency) : undefined}>
      <input id={id} name={name} className="input num" inputMode="decimal" autoComplete="off" placeholder="0,00" value={value} onChange={e => onChange(clean(e.target.value))} aria-invalid={error ? true : undefined} />
    </Field>
  )
}

export function CurrencyInput({ value, onChange, label = 'Para birimi', disabled }: { value: CurrencyCode; onChange(v: CurrencyCode): void; label?: string; disabled?: boolean }) {
  const id = useId()
  return (
    <Field label={label} id={id}>
      <select id={id} className="select" value={value} disabled={disabled} onChange={e => onChange(e.target.value as CurrencyCode)}>
        {CURRENCY_CODES.map(c => <option key={c} value={c}>{CURRENCIES[c].symbol} {c} — {CURRENCIES[c].name}</option>)}
      </select>
    </Field>
  )
}

export function DatePicker({ label, value, onChange, max, min, error }: { label: string; value: string; onChange(v: string): void; max?: string; min?: string; error?: string | null }) {
  const id = useId()
  return (
    <Field label={label} id={id} error={error}>
      <input id={id} type="date" className="input" value={value} max={max} min={min} onChange={e => onChange(e.target.value)} required />
    </Field>
  )
}

export function SelectField<T extends string>({ label, value, onChange, options, hint }: { label: string; value: T; onChange(v: T): void; options: { value: T; label: string }[]; hint?: ReactNode }) {
  const id = useId()
  return (
    <Field label={label} id={id} hint={hint}>
      <select id={id} className="select" value={value} onChange={e => onChange(e.target.value as T)}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  )
}

export function AccountIcon({ account }: { account: Account }) {
  return <span className="ci"><Icon name={account.icon} /></span>
}

export function AccountPicker({ label, value, onChange, filter, placeholder = 'Hesap seçin', allowNone }: { label: string; value: string | undefined; onChange(id: string | undefined): void; filter?: (a: Account) => boolean; placeholder?: string; allowNone?: string }) {
  const { accounts, balances } = useFinance()
  const [open, setOpen] = useState(false)
  const list = accounts.filter(a => !a.archived && (filter ? filter(a) : true))
  const current = accounts.find(a => a.id === value)
  const lid = useId()
  return (
    <div className="field">
      <span className="field-label" id={lid}>{label}</span>
      <button type="button" className="select-row" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-labelledby={`${lid} ${lid}-v`}>
        {current ? <AccountIcon account={current} /> : <span className="ci transfer"><Icon name="wallet" /></span>}
        <span className="grow">
          <span className="val ellipsis" id={`${lid}-v`} style={{ display: 'block' }}>{current?.name ?? (value === undefined && allowNone ? allowNone : placeholder)}</span>
          {current && <span className="lbl">{ACCOUNT_KIND_LABELS[current.kind]} · {current.currency}</span>}
        </span>
        <Icon name="chevron-down" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        {list.length === 0 && <p className="muted">Uygun hesap yok. Önce Hesaplar bölümünden bir hesap oluşturun.</p>}
        <ul className="menu-list" role="listbox" aria-label={label}>
          {allowNone && (
            <li><button type="button" className="menu-item" role="option" aria-selected={value === undefined} onClick={() => { onChange(undefined); setOpen(false) }}><span className="mi"><Icon name="x" /></span><span className="grow">{allowNone}</span></button></li>
          )}
          {list.map(a => (
            <li key={a.id}>
              <button type="button" className="menu-item" role="option" aria-selected={a.id === value} onClick={() => { onChange(a.id); setOpen(false) }}>
                <AccountIcon account={a} />
                <span className="grow">
                  {a.name}
                  <span className="desc">{ACCOUNT_KIND_LABELS[a.kind]} · {formatMoney(balances.get(a.id) ?? 0, a.currency)}</span>
                </span>
                {a.id === value && <Icon name="check" />}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  )
}

export function CategoryIcon({ category, kind }: { category?: Category; kind?: 'income' | 'expense' | 'transfer' }) {
  return <span className={`ci ${kind === 'income' ? 'income' : kind === 'transfer' ? 'transfer' : ''}`}><Icon name={category?.icon ?? (kind === 'transfer' ? 'arrow-left-right' : 'circle-ellipsis')} /></span>
}

export function CategoryPicker({ label = 'Kategori', kind, value, onChange }: { label?: string; kind: 'income' | 'expense'; value: string | undefined; onChange(id: string): void }) {
  const { categories } = useFinance()
  const [open, setOpen] = useState(false)
  const list = categories.filter(c => c.kind === kind && (!c.archived || c.id === value))
  const current = categories.find(c => c.id === value)
  return (
    <div className="field">
      <span className="field-label" id={`cat-${kind}-l`}>{label}</span>
      <button type="button" className="select-row" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-labelledby={`cat-${kind}-l`}>
        <CategoryIcon category={current} kind={kind} />
        <span className="grow val">{current?.name ?? 'Kategori seçin'}</span>
        <Icon name="chevron-down" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <div className="picker-grid" role="radiogroup" aria-label={label}>
          {list.map(c => (
            <button key={c.id} type="button" role="radio" aria-checked={c.id === value} className="picker-tile" onClick={() => { onChange(c.id); setOpen(false) }}>
              <CategoryIcon category={c} kind={kind} />
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}

export function IconPicker({ value, onChange, label = 'İkon' }: { value: string; onChange(v: string): void; label?: string }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="picker-grid" role="radiogroup" aria-label={label} style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(48px, 1fr))' }}>
        {PICKABLE_ICONS.map(name => (
          <button key={name} type="button" role="radio" aria-checked={value === name} aria-label={name} className="picker-tile" style={{ minHeight: 48, padding: 6 }} onClick={() => onChange(name)}>
            <Icon name={name} size={20} />
          </button>
        ))}
      </div>
    </div>
  )
}
