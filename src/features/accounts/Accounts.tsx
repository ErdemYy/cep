import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { Banner, Button, EmptyState, IconButton, Money, SegmentedControl } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { AccountCard, TransactionList } from '../../components/finance/Finance'
import { AccountForm } from './AccountForm'
import { netWorth } from '../../domain/statistics'
import { cardOverview } from '../../domain/cards'
import { ACCOUNT_KIND_LABELS } from '../../domain/catalog'
import { formatPercent } from '../../domain/money'

type Tab = 'accounts' | 'cards'

export default function Accounts() {
  const f = useFinance()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState<Tab>(params.get('sekme') === 'kartlar' || params.get('yeni') === 'kart' ? 'cards' : 'accounts')
  const [form, setForm] = useState<null | 'account' | 'card'>(params.get('yeni') === 'kart' ? 'card' : params.get('yeni') === 'hesap' ? 'account' : null)
  const [showArchived, setShowArchived] = useState(false)
  const [active, setActive] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (params.get('yeni')) { const p = new URLSearchParams(params); p.delete('yeni'); setParams(p, { replace: true }) }
  }, [params, setParams])

  const accounts = f.accounts.filter(a => a.kind !== 'credit_card' && (showArchived || !a.archived))
  const cards = f.accounts.filter(a => a.kind === 'credit_card' && (showArchived || !a.archived))
  const list = tab === 'accounts' ? accounts : cards
  const nw = useMemo(() => netWorth({ accounts: f.accounts, transactions: f.transactions, assets: f.assets, debts: f.debts, asOf: f.today, currency: f.base, rates: f.rates }), [f])
  const current = list[Math.min(active, list.length - 1)]
  const recent = current ? f.transactions.filter(t => (t.accountId === current.id || t.toAccountId === current.id) && t.date <= f.today).slice(0, 4) : []

  const onScroll = () => {
    const el = scroller.current
    if (!el) return
    const w = el.firstElementChild ? (el.firstElementChild as HTMLElement).offsetWidth + 14 : el.clientWidth
    setActive(Math.round(el.scrollLeft / w))
  }
  const goTo = (i: number) => {
    const el = scroller.current
    const child = el?.children[i] as HTMLElement | undefined
    if (el && child) el.scrollTo({ left: child.offsetLeft - el.offsetLeft - 18, behavior: 'smooth' })
    setActive(i)
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>Hesaplar</h1>
        <IconButton icon="plus" variant="brand" label={tab === 'cards' ? 'Kredi kartı ekle' : 'Hesap ekle'} onClick={() => setForm(tab === 'cards' ? 'card' : 'account')} />
      </header>
      <SegmentedControl<Tab> label="Hesap türü" value={tab} onChange={t => { setTab(t); setActive(0) }} options={[{ value: 'accounts', label: 'Hesaplarım' }, { value: 'cards', label: 'Kredi Kartlarım' }]} />

      {list.length === 0 ? (
        <div className="card">
          {tab === 'accounts'
            ? <EmptyState icon="wallet" title="Henüz hesap yok" text="Nakit, banka, birikim veya döviz hesaplarını manuel kayıt hesabı olarak ekle." action={<Button icon="plus" onClick={() => setForm('account')}>Hesap oluştur</Button>} />
            : <EmptyState icon="credit-card" title="Henüz kredi kartı yok" text="Kart limitini, kesim ve son ödeme gününü gir; harcamaları ve ödemeleri takip et. Kart numarası istenmez." action={<Button icon="plus" onClick={() => setForm('card')}>Kart ekle</Button>} />}
        </div>
      ) : (
        <div className="dash-grid">
          <div className="stack">
            <div className="carousel" ref={scroller} onScroll={onScroll} role="region" aria-roledescription="carousel" aria-label={tab === 'cards' ? 'Kredi kartları' : 'Hesaplar'}>
              {list.map((a, i) => (
                <div key={a.id} role="group" aria-roledescription="slide" aria-label={`${i + 1} / ${list.length}: ${a.name}`}>
                  <AccountCard account={a} balance={f.balances.get(a.id) ?? 0} onClick={() => navigate(a.kind === 'credit_card' ? `/kartlar/${a.id}` : `/hesaplar/${a.id}`)} />
                </div>
              ))}
            </div>
            {list.length > 1 && (
              <div className="carousel-dots" role="tablist" aria-label="Kart seç">
                {list.map((a, i) => <button key={a.id} type="button" role="tab" aria-current={i === active} aria-selected={i === active} aria-label={a.name} onClick={() => goTo(i)} />)}
              </div>
            )}
            {current && (
              <Link to={current.kind === 'credit_card' ? `/kartlar/${current.id}` : `/hesaplar/${current.id}`} className="card row" style={{ marginTop: 4 }}>
                <div className="grow">
                  <div className="small muted">{current.kind === 'credit_card' ? 'Kullanılabilir limit' : 'Bakiye'}</div>
                  <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' }} className="num">
                    {current.kind === 'credit_card' ? <Money minor={cardOverview(current, f.transactions, f.today).availableMinor} currency={current.currency} /> : <Money minor={f.balances.get(current.id) ?? 0} currency={current.currency} />}
                  </div>
                  <div className="small muted">{ACCOUNT_KIND_LABELS[current.kind]}{current.archived ? ' · arşivde' : ''}{current.kind === 'credit_card' && current.card ? ` · limit kullanımı ${formatPercent(cardOverview(current, f.transactions, f.today).utilization)}` : ''}</div>
                </div>
                <span className="icon-btn sm"><Icon name="chevron-right" /></span>
              </Link>
            )}
          </div>
          <div className="stack-lg">
            <div className="quick-actions">
              <Link to={`/islem/yeni?tur=transfer${current && current.kind !== 'credit_card' ? `&hesap=${current.id}` : ''}`} className="quick"><span className="qi"><Icon name="arrow-left-right" /></span>Transfer Kaydet</Link>
              <Link to={`/islem/yeni?tur=gelir${current && current.kind !== 'credit_card' ? `&hesap=${current.id}` : ''}`} className="quick"><span className="qi"><Icon name="arrow-down-left" /></span>Gelir Ekle</Link>
              <Link to={`/islem/yeni?tur=kart${current?.kind === 'credit_card' ? `&hedef=${current.id}` : ''}`} className="quick"><span className="qi"><Icon name="receipt" /></span>Ödeme Kaydet</Link>
              <Link to={current ? `/islemler?hesap=${current.id}` : '/islemler'} className="quick"><span className="qi"><Icon name="list-filter" /></span>Hesap Hareketleri</Link>
            </div>
            {current && (
              <section className="card">
                <div className="section-title" style={{ marginBottom: 4 }}><h2>Son Hareketler</h2><Link className="link-more" to={`/islemler?hesap=${current.id}`}>Tümünü Gör <Icon name="chevron-right" size={16} /></Link></div>
                <TransactionList items={recent} grouped={false} perspective={current.id} empty={<p className="small muted" style={{ padding: '10px 0' }}>Bu hesapta henüz hareket yok.</p>} />
              </section>
            )}
          </div>
        </div>
      )}

      <section className="card stack">
        <h2>Varlık ve borç özeti</h2>
        <dl style={{ margin: 0 }}>
          <div className="kv"><dt>Hesaplardaki para</dt><dd><Money minor={nw.cash.total} currency={f.base} /></dd></div>
          <div className="kv"><dt>Manuel varlıklar</dt><dd><Money minor={nw.manualAssets.total} currency={f.base} /></dd></div>
          <div className="kv"><dt>Alacaklar</dt><dd><Money minor={nw.receivables.total} currency={f.base} /></dd></div>
          <div className="kv"><dt>Kredi kartı borcu</dt><dd className="expense"><Money minor={-nw.cardDebt.total} currency={f.base} /></dd></div>
          <div className="kv"><dt>Borçlar</dt><dd className="expense"><Money minor={-nw.borrowed.total} currency={f.base} /></dd></div>
          <div className="kv" style={{ fontSize: 16 }}><dt style={{ color: 'var(--text)', fontWeight: 650 }}>Net varlık</dt><dd><Money minor={nw.net} currency={f.base} /></dd></div>
        </dl>
        {!nw.complete && <Banner tone="warn" icon="alert">Bazı tutarlar için kur girilmediğinden toplamlar eksik. <Link to="/kurlar" style={{ fontWeight: 650 }}>Kur ekle</Link></Banner>}
        <p className="xsmall faint">Kredi kartı limiti varlık sayılmaz. Birikim hedeflerine ayrılan para zaten hesaplarda olduğu için ayrıca eklenmez.</p>
      </section>

      <div className="grid-3">
        <Link to="/varliklar" className="card menu-item"><span className="mi"><Icon name="gem" /></span><span className="grow">Varlıklarım<span className="desc">Altın, döviz, fon — manuel değerleme</span></span><Icon name="chevron-right" /></Link>
        <Link to="/borclar" className="card menu-item"><span className="mi"><Icon name="hand-coins" /></span><span className="grow">Borç ve Alacaklar<span className="desc">Kişisel borç ve alacak takibi</span></span><Icon name="chevron-right" /></Link>
        <Link to="/kurlar" className="card menu-item"><span className="mi"><Icon name="banknote" /></span><span className="grow">Döviz kurları<span className="desc">Manuel kur kayıtları</span></span><Icon name="chevron-right" /></Link>
      </div>
      {f.accounts.some(a => a.archived) && <label className="check"><input type="checkbox" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} />Arşivlenmiş hesapları göster</label>}
      <p className="xsmall faint">Cep gerçek bir banka hesabına bağlanmaz ve para transferi yapmaz. Hesaplar senin oluşturduğun kişisel kayıtlardır.</p>

      {form && <AccountForm open onClose={() => setForm(null)} card={form === 'card'} />}
    </div>
  )
}
