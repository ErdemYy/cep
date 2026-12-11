import { useDeferredValue, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { Button, EmptyState, IconButton, Sheet } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { TransactionList } from '../../components/finance/Finance'
import { AmountInput, DatePicker, SelectField } from '../../components/ui/fields'
import { parseAmountInput } from '../../domain/money'
import { flow } from '../../domain/ledger'

type Kind = 'all' | 'income' | 'expense' | 'neutral'
type Sort = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'
const PAGE = 60

export default function Transactions() {
  const f = useFinance()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const query = useDeferredValue(q)
  const [kind, setKind] = useState<Kind>('all')
  const [open, setOpen] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [min, setMin] = useState('')
  const [max, setMax] = useState('')
  const [sort, setSort] = useState<Sort>('date-desc')
  const [limit, setLimit] = useState(PAGE)
  const accountId = params.get('hesap') ?? ''
  const categoryId = params.get('kategori') ?? ''
  const setParam = (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }) }

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('tr-TR')
    const minP = min ? parseAmountInput(min) : null
    const maxP = max ? parseAmountInput(max) : null
    const list = f.transactions.filter(t => {
      if (accountId && t.accountId !== accountId && t.toAccountId !== accountId) return false
      if (categoryId && t.categoryId !== categoryId) return false
      const fl = flow(t)
      if (kind === 'income' && fl.income === 0) return false
      if (kind === 'expense' && fl.expense === 0) return false
      if (kind === 'neutral' && (fl.income !== 0 || fl.expense !== 0)) return false
      if (from && t.date < from) return false
      if (to && t.date > to) return false
      if (minP?.ok && t.amountMinor < minP.minor) return false
      if (maxP?.ok && t.amountMinor > maxP.minor) return false
      if (needle) {
        const cat = t.categoryId ? f.categoryById.get(t.categoryId)?.name ?? '' : ''
        const acc = f.accountById.get(t.accountId)?.name ?? ''
        if (!`${t.title} ${t.note ?? ''} ${cat} ${acc}`.toLocaleLowerCase('tr-TR').includes(needle)) return false
      }
      return true
    })
    const s = [...list]
    if (sort === 'date-asc') s.reverse()
    if (sort === 'amount-desc') s.sort((a, b) => b.amountMinor - a.amountMinor)
    if (sort === 'amount-asc') s.sort((a, b) => a.amountMinor - b.amountMinor)
    return s
  }, [f.transactions, f.categoryById, f.accountById, query, kind, accountId, categoryId, from, to, min, max, sort])

  const activeFilters = [accountId, categoryId, from, to, min, max].filter(Boolean).length + (sort !== 'date-desc' ? 1 : 0)
  const grouped = sort.startsWith('date')

  return (
    <div className="page">
      <PageHeader title="İşlemler" back="/" actions={<><Link to="/ice-aktar" className="icon-btn" aria-label="CSV içe aktar"><Icon name="upload" /></Link><Link to="/islem/yeni" className="icon-btn brand" aria-label="İşlem ekle"><Icon name="plus" /></Link></>} />
      <div className="row">
        <label className="grow search-wrap">
          <span className="sr-only">İşlemlerde ara</span>
          <Icon name="search" size={18} className="faint" />
          <input className="input" type="search" placeholder="Ara: açıklama, kategori, hesap" value={q} onChange={e => { setQ(e.target.value); setLimit(PAGE) }} style={{ paddingLeft: 40 }} />
        </label>
        <IconButton icon="list-filter" label={`Filtreler${activeFilters ? ` (${activeFilters} etkin)` : ''}`} onClick={() => setOpen(true)} variant={activeFilters ? 'brand' : undefined} />
      </div>
      <div className="chips" role="radiogroup" aria-label="İşlem türü filtresi">
        {([['all', 'Tümü'], ['expense', 'Giderler'], ['income', 'Gelirler'], ['neutral', 'Transfer ve diğer']] as [Kind, string][]).map(([k, l]) => (
          <button key={k} type="button" className="chip" role="radio" aria-checked={kind === k} onClick={() => { setKind(k); setLimit(PAGE) }}>{l}</button>
        ))}
      </div>
      <p className="small muted" aria-live="polite">{filtered.length.toLocaleString('tr-TR')} işlem</p>
      <div className="card" style={{ paddingTop: 4 }}>
        <TransactionList items={filtered.slice(0, limit)} grouped={grouped} perspective={accountId || undefined}
          empty={<EmptyState icon="arrow-left-right" title={f.transactions.length ? 'Eşleşen işlem yok' : 'Henüz işlem yok'} text={f.transactions.length ? 'Filtreleri değiştirerek tekrar deneyin.' : 'İlk gelir veya giderini ekleyerek başla.'} action={!f.transactions.length ? <Link className="btn btn-primary" to="/islem/yeni"><Icon name="plus" />İşlem Ekle</Link> : undefined} />} />
        {filtered.length > limit && <Button variant="secondary" block onClick={() => setLimit(l => l + PAGE * 2)} style={{ marginTop: 12 }}>Daha fazla göster ({(filtered.length - limit).toLocaleString('tr-TR')})</Button>}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Filtreler">
        <div className="stack-lg">
          <SelectField label="Hesap" value={accountId} onChange={v => setParam('hesap', v)} options={[{ value: '', label: 'Tüm hesaplar' }, ...f.accounts.map(a => ({ value: a.id, label: a.name + (a.archived ? ' (arşiv)' : '') }))]} />
          <SelectField label="Kategori" value={categoryId} onChange={v => setParam('kategori', v)} options={[{ value: '', label: 'Tüm kategoriler' }, ...f.categories.map(c => ({ value: c.id, label: `${c.name} (${c.kind === 'income' ? 'gelir' : 'gider'})` }))]} />
          <div className="form-grid two">
            <DatePicker label="Başlangıç" value={from} onChange={setFrom} />
            <DatePicker label="Bitiş" value={to} onChange={setTo} />
          </div>
          <div className="form-grid two">
            <AmountInput label="En az tutar" value={min} onChange={setMin} currency={f.base} />
            <AmountInput label="En çok tutar" value={max} onChange={setMax} currency={f.base} />
          </div>
          <SelectField<Sort> label="Sıralama" value={sort} onChange={setSort} options={[{ value: 'date-desc', label: 'Tarih (yeni → eski)' }, { value: 'date-asc', label: 'Tarih (eski → yeni)' }, { value: 'amount-desc', label: 'Tutar (büyük → küçük)' }, { value: 'amount-asc', label: 'Tutar (küçük → büyük)' }]} />
          <div className="row">
            <Button variant="secondary" onClick={() => { setFrom(''); setTo(''); setMin(''); setMax(''); setSort('date-desc'); setParams(new URLSearchParams(), { replace: true }) }}>Temizle</Button>
            <Button className="grow" onClick={() => setOpen(false)}>Uygula</Button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}
