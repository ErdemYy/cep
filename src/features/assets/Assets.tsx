import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { usePrefs } from '../../app/prefs'
import { PageHeader } from '../../app/Layout'
import { Banner, Button, ConfirmDialog, EmptyState, Money, Sheet, useToast } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { CHART_COLORS, DonutChart, LineChart } from '../../components/charts/Charts'
import { AmountInput, CurrencyInput, DatePicker, SelectField, TextField } from '../../components/ui/fields'
import { netWorth, netWorthHistory } from '../../domain/statistics'
import { convertMinor } from '../../domain/currency'
import { ASSET_TYPE_LABELS } from '../../domain/catalog'
import { formatDate } from '../../domain/dates'
import { formatPercent, minorToInput, parseAmountInput, percentOf, type CurrencyCode } from '../../domain/money'
import { deleteAsset, saveAsset } from '../../db/repo'
import { newId } from '../../lib/id'
import type { Asset, AssetType } from '../../domain/types'

const TYPE_ICONS: Record<AssetType, string> = { cash: 'banknote', deposit: 'landmark', fx: 'coins', gold: 'gem', metal: 'gem', stock: 'trending-up', fund: 'pie-chart', crypto: 'bitcoin', other: 'circle-ellipsis' }

export default function Assets() {
  const f = useFinance()
  const { hidden } = usePrefs()
  const [form, setForm] = useState<Asset | 'new' | null>(null)
  const [active, setActive] = useState<string | null>(null)
  const nw = useMemo(() => netWorth({ accounts: f.accounts, transactions: f.transactions, assets: f.assets, debts: f.debts, asOf: f.today, currency: f.base, rates: f.rates }), [f.accounts, f.transactions, f.assets, f.debts, f.today, f.base, f.rates])
  const history = useMemo(() => netWorthHistory({ accounts: f.accounts, transactions: f.transactions, assets: f.assets, debts: f.debts, currency: f.base, rates: f.rates, months: 6, today: f.today }), [f.accounts, f.transactions, f.assets, f.debts, f.base, f.rates, f.today])
  const assets = f.assets.filter(a => !a.archived)
  // Dağılım: hesap türleri + manuel varlık türleri + alacaklar (temel para biriminde)
  const groups = useMemo(() => {
    const m = new Map<string, { label: string; icon: string; value: number }>()
    const add = (key: string, label: string, icon: string, v: number | null) => {
      if (v === null || v <= 0) return
      const g = m.get(key) ?? { label, icon, value: 0 }
      g.value += v
      m.set(key, g)
    }
    for (const a of f.accounts) {
      if (a.kind === 'credit_card' || a.archived) continue
      const b = f.balances.get(a.id) ?? 0
      const label = a.kind === 'cash' ? 'Nakit' : a.kind === 'fx' || a.currency !== f.base ? 'Döviz' : a.kind === 'savings' || a.kind === 'deposit' ? 'Birikim / vadeli' : 'Banka ve cüzdan'
      add(`acc-${label}`, label, a.kind === 'cash' ? 'banknote' : 'landmark', convertMinor(b, a.currency, f.base, f.rates))
    }
    for (const a of assets) add(`as-${a.type}`, ASSET_TYPE_LABELS[a.type], TYPE_ICONS[a.type], convertMinor(a.valueMinor, a.currency, f.base, f.rates))
    add('recv', 'Alacaklar', 'hand-coins', nw.receivables.total)
    return [...m.entries()].map(([key, g], i) => ({ key, ...g, color: CHART_COLORS[i % CHART_COLORS.length] })).sort((a, b) => b.value - a.value)
  }, [f.accounts, f.balances, assets, f.base, f.rates, nw.receivables.total])
  const totalPositive = groups.reduce((s, g) => s + g.value, 0)
  const sel = groups.find(g => g.key === active)
  const change = history.length > 1 ? history[history.length - 1]!.value - history[0]!.value : null

  return (
    <div className="page">
      <PageHeader title="Varlıklarım" back="/hesaplar" actions={<Button size="sm" icon="plus" onClick={() => setForm('new')}>Varlık ekle</Button>} />
      <div className="dash-grid">
        <div className="stack-lg">
          <section className="hero" aria-label="Net varlık">
            <div className="hero-label">Toplam Net Varlık</div>
            <div className="hero-amount num"><Money minor={nw.net} currency={f.base} /></div>
            {change !== null && <div className="hero-change"><span className="hero-chip"><Icon name={change >= 0 ? 'arrow-up-right' : 'trending-down'} size={14} />{hidden ? '••' : formatPercent(percentOf(change, Math.abs(history[0]!.value)), { sign: true })}</span>Son {history.length} ay</div>}
            {history.length > 1 && !hidden && <div className="hero-spark"><LineChart points={history.map(p => ({ x: p.date, y: p.value, label: formatDate(p.date, 'short') }))} currency={f.base} height={54} compact allowNegative color="var(--hero-accent)" fill="rgba(160,233,178,0.28)" summary="Son ayların ay sonu net varlık eğilimi" /></div>}
            {!nw.complete && <div className="hero-note">Kur girilmemiş tutarlar toplama dahil değil. <Link to="/kurlar" style={{ color: 'inherit', textDecoration: 'underline' }}>Kur ekle</Link></div>}
          </section>
          <section className="card">
            <dl style={{ margin: 0 }}>
              <div className="kv"><dt>Hesaplar</dt><dd><Money minor={nw.cash.total} currency={f.base} /></dd></div>
              <div className="kv"><dt>Manuel varlıklar</dt><dd><Money minor={nw.manualAssets.total} currency={f.base} /></dd></div>
              <div className="kv"><dt>Alacaklar</dt><dd><Money minor={nw.receivables.total} currency={f.base} /></dd></div>
              <div className="kv"><dt>Kart borçları</dt><dd className="expense"><Money minor={-nw.cardDebt.total} currency={f.base} /></dd></div>
              <div className="kv"><dt>Diğer borçlar</dt><dd className="expense"><Money minor={-nw.borrowed.total} currency={f.base} /></dd></div>
              <div className="kv" style={{ fontWeight: 700 }}><dt>Net varlık</dt><dd><Money minor={nw.net} currency={f.base} /></dd></div>
            </dl>
            <p className="xsmall faint" style={{ marginTop: 8 }}>Kart limiti ve hedeflere ayrılan tutarlar net varlığa eklenmez. Manuel varlık değerleri senin girdiğin son değerlerdir; canlı piyasa verisi kullanılmaz.</p>
          </section>
        </div>
        <section className="card stack">
          <h2>Varlık dağılımı</h2>
          {groups.length === 0 ? <EmptyState icon="pie-chart" title="Henüz varlık yok" text="Hesap bakiyeleri ve manuel varlıklar burada dağılım olarak görünür." /> : (
            <div className="donut-wrap">
              <DonutChart slices={groups.map(g => ({ key: g.key, label: g.label, value: g.value, color: g.color }))} active={active} onActive={setActive}
                summary={`Varlık dağılımı: ${groups.map(g => `${g.label} %${(percentOf(g.value, totalPositive) ?? 0).toLocaleString('tr-TR')}`).join(', ')}`}
                centerLabel={sel ? sel.label : 'Toplam varlık'} centerValue={<Money minor={sel ? sel.value : totalPositive} currency={f.base} whole />} />
              <ul className="legend">
                {groups.map(g => (
                  <li key={g.key} data-active={active === g.key}>
                    <i className="sw" style={{ background: g.color }} />
                    <span className="ellipsis">{g.label}</span>
                    <span className="num"><Money minor={g.value} currency={f.base} /></span>
                    <span className="pct num">{hidden ? '' : formatPercent(percentOf(g.value, totalPositive))}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
      <section className="card">
        <div className="section-title"><h2>Manuel varlıklar</h2></div>
        {assets.length === 0 ? <p className="small muted">Altın, döviz, fon veya diğer varlıklarını değerini kendin girerek ekleyebilirsin.</p> : (
          <ul className="list">
            {assets.map(a => {
              const gain = a.costMinor !== null ? a.valueMinor - a.costMinor : null
              return (
                <li key={a.id}>
                  <button type="button" className="tx-row" style={{ width: '100%', background: 'none', border: 0, color: 'inherit', textAlign: 'left', cursor: 'pointer' }} onClick={() => setForm(a)}>
                    <span className="ci"><Icon name={TYPE_ICONS[a.type]} /></span>
                    <span className="tx-main"><span className="tx-title">{a.name}</span><span className="tx-sub">{a.quantity.replace('.', ',')} {a.unit} · {formatDate(a.valuationDate, 'short')} değeri</span></span>
                    <span className="stack" style={{ gap: 2, alignItems: 'flex-end' }}>
                      <span className="tx-amount num"><Money minor={a.valueMinor} currency={a.currency} /></span>
                      {gain !== null && <span className={`xsmall num ${gain >= 0 ? 'income' : 'expense'}`}><Money minor={gain} currency={a.currency} sign="always" /></span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {f.assets.some(a => a.archived) && <p className="xsmall faint">{f.assets.filter(a => a.archived).length} arşivlenmiş varlık gizli.</p>}
      </section>
      {form && <AssetForm initial={form === 'new' ? undefined : form} onClose={() => setForm(null)} />}
    </div>
  )
}

function AssetForm({ initial, onClose }: { initial?: Asset; onClose(): void }) {
  const f = useFinance()
  const toast = useToast()
  const [id] = useState(() => initial?.id ?? newId())
  const [name, setName] = useState(initial?.name ?? '')
  const [type, setType] = useState<AssetType>(initial?.type ?? 'gold')
  const [quantity, setQuantity] = useState(initial?.quantity.replace('.', ',') ?? '1')
  const [unit, setUnit] = useState(initial?.unit ?? 'adet')
  const [currency, setCurrency] = useState<CurrencyCode>(initial?.currency ?? f.base)
  const [value, setValue] = useState(initial ? minorToInput(initial.valueMinor, initial.currency) : '')
  const [cost, setCost] = useState(initial?.costMinor != null ? minorToInput(initial.costMinor, initial.currency) : '')
  const [date, setDate] = useState(f.today)
  const [note, setNote] = useState(initial?.note ?? '')
  const [busy, setBusy] = useState(false)
  const [del, setDel] = useState(false)
  const [err, setErr] = useState<Record<string, string>>({})

  const submit = async (archived = initial?.archived ?? false) => {
    const e: Record<string, string> = {}
    const v = parseAmountInput(value, currency)
    const c = cost.trim() ? parseAmountInput(cost, currency) : null
    if (!name.trim()) e.name = 'Ad girin.'
    if (!v.ok) e.value = v.error
    if (c && !c.ok) e.cost = c.error
    setErr(e)
    if (Object.keys(e).length || !v.ok) return
    setBusy(true)
    try {
      await saveAsset({ id, name, type, quantity: quantity.trim().replace(',', '.'), unit: unit.trim(), currency, valueMinor: v.minor, costMinor: c?.ok ? c.minor : null, valuationDate: date, note: note.trim() || undefined, archived })
      toast('Varlık kaydedildi.')
      onClose()
    } catch (ex) { toast((ex as Error).message, 'error') } finally { setBusy(false) }
  }

  return (
    <Sheet open onClose={onClose} title={initial ? 'Varlığı güncelle' : 'Yeni manuel varlık'}>
      <form className="stack-lg" onSubmit={e => { e.preventDefault(); submit() }} noValidate>
        <TextField label="Varlık adı" value={name} maxLength={60} onChange={e => setName(e.target.value)} error={err.name} placeholder="Ör. Gram altın" />
        <SelectField<AssetType> label="Tür" value={type} onChange={setType} options={(Object.keys(ASSET_TYPE_LABELS) as AssetType[]).map(t => ({ value: t, label: ASSET_TYPE_LABELS[t] }))} />
        <div className="form-grid">
          <TextField label="Miktar" inputMode="decimal" value={quantity} onChange={e => setQuantity(e.target.value)} />
          <TextField label="Birim" value={unit} maxLength={20} onChange={e => setUnit(e.target.value)} />
        </div>
        <CurrencyInput value={currency} onChange={setCurrency} label="Değer para birimi" />
        <AmountInput label="Güncel toplam değer" value={value} onChange={setValue} currency={currency} error={err.value} />
        <DatePicker label="Değerleme tarihi" value={date} onChange={setDate} max={f.today} />
        <AmountInput label="Toplam alış maliyeti (isteğe bağlı)" value={cost} onChange={setCost} currency={currency} error={err.cost} />
        <TextField label="Not (isteğe bağlı)" value={note} maxLength={200} onChange={e => setNote(e.target.value)} />
        <Banner>Değeri sen girersin; Cep piyasa fiyatı çekmez ve yatırım tavsiyesi vermez.</Banner>
        <Button type="submit" size="lg" block loading={busy}>Kaydet</Button>
        {initial && (
          <div className="row wrap">
            <Button variant="secondary" icon="archive" onClick={() => submit(!initial.archived)}>{initial.archived ? 'Arşivden çıkar' : 'Arşivle'}</Button>
            <Button variant="danger" icon="trash" onClick={() => setDel(true)}>Sil</Button>
          </div>
        )}
      </form>
      <ConfirmDialog open={del} onClose={() => setDel(false)} danger title="Varlık silinsin mi?" confirmLabel="Sil" body="Varlık ve değerleme geçmişi silinir; net varlık geçmişi yeniden hesaplanır."
        onConfirm={async () => { await deleteAsset(id); toast('Varlık silindi.'); onClose() }} />
    </Sheet>
  )
}
