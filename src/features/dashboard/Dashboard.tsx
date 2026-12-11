import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { usePrefs } from '../../app/prefs'
import { BrandLogo, Button, EmptyState, IconButton, Money, Sheet } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { StatTile, TransactionList } from '../../components/finance/Finance'
import { LineChart } from '../../components/charts/Charts'
import { categoryBreakdown, cumulative, dailySeries, flowSummary, netWorth } from '../../domain/statistics'
import { addDays, monthEnd, monthKey, monthStart, parts, relativeDayLabel, shiftMonth, formatDate } from '../../domain/dates'
import { formatPercent, percentOf } from '../../domain/money'
import { plannedEvents, EVENT_LABELS } from '../../domain/schedule'
import { AvatarImage } from '../profile/Avatar'

export function Dashboard() {
  const f = useFinance()
  const { hidden, setHidden } = usePrefs()
  const navigate = useNavigate()
  const [notifOpen, setNotifOpen] = useState(false)
  const { today, base, rates } = f
  const month = monthKey(today)
  const range = { from: monthStart(month), to: today }

  const nw = useMemo(() => netWorth({ accounts: f.accounts, transactions: f.transactions, assets: f.assets, debts: f.debts, asOf: today, currency: base, rates }), [f.accounts, f.transactions, f.assets, f.debts, today, base, rates])
  const prevNw = useMemo(() => {
    const prevEnd = monthEnd(shiftMonth(month, -1))
    const hasHistory = f.accounts.some(a => a.openingDate <= prevEnd)
    return hasHistory ? netWorth({ accounts: f.accounts, transactions: f.transactions, assets: f.assets, debts: f.debts, asOf: prevEnd, currency: base, rates }) : null
  }, [f.accounts, f.transactions, f.assets, f.debts, month, base, rates])
  const spark = useMemo(() => {
    const first = [...f.accounts.map(a => a.openingDate)].sort()[0]
    if (!first) return []
    const points = []
    for (let i = 29; i >= 0; i--) {
      const d = addDays(today, -i)
      if (d < first) continue
      points.push({ x: d, y: netWorth({ accounts: f.accounts, transactions: f.transactions, assets: f.assets, debts: f.debts, asOf: d, currency: base, rates }).net, label: formatDate(d, 'short') })
    }
    return points
  }, [f.accounts, f.transactions, f.assets, f.debts, today, base, rates])

  const flow = useMemo(() => flowSummary(f.transactions, range, base, rates), [f.transactions, range.from, range.to, base, rates]) // eslint-disable-line react-hooks/exhaustive-deps
  const day = parts(today).d
  const prevKey = shiftMonth(month, -1)
  const prevRange = { from: monthStart(prevKey), to: `${prevKey}-${String(Math.min(day, parts(monthEnd(prevKey)).d)).padStart(2, '0')}` }
  const prevFlow = useMemo(() => flowSummary(f.transactions, prevRange, base, rates), [f.transactions, prevRange.from, prevRange.to, base, rates]) // eslint-disable-line react-hooks/exhaustive-deps
  const spendSeries = useMemo(() => cumulative(dailySeries(f.transactions, { from: monthStart(month), to: today }, base, rates)).map(p => ({ x: p.date, y: p.value, label: formatDate(p.date, 'short') })), [f.transactions, month, today, base, rates])
  const cats = useMemo(() => categoryBreakdown(f.transactions, range, base, rates), [f.transactions, range.from, range.to, base, rates]) // eslint-disable-line react-hooks/exhaustive-deps
  const events = useMemo(() => plannedEvents(f, today, addDays(today, 14)), [f, today])
  const overdue = useMemo(() => plannedEvents(f, monthStart(shiftMonth(month, -2)), today).filter(e => e.overdue), [f, month, today])
  const recent = f.transactions.filter(t => t.date <= today).slice(0, 5)

  const name = f.profile?.name?.trim()
  const hasAccounts = f.accounts.some(a => !a.archived)
  const change = prevNw ? nw.net - prevNw.net : null
  const changePct = prevNw && change !== null ? percentOf(change, Math.abs(prevNw.net)) : null
  const spendChange = prevFlow.expense > 0 ? percentOf(flow.expense - prevFlow.expense, prevFlow.expense) : null
  const missing = Object.keys(nw.assets.missing).concat(Object.keys(nw.liabilities.missing))

  return (
    <div className="page">
      <div className="topbar">
        <Link to="/" className="brand-link" aria-label="Cep ana sayfa"><BrandLogo height={26} /></Link>
        <IconButton icon="bell" label={`Bildirimler${overdue.length + events.length ? ` (${overdue.length + events.length})` : ''}`} variant="plain" onClick={() => setNotifOpen(true)} className={overdue.length ? 'has-dot' : ''} />
        <Link to="/profil" aria-label="Profil" className="avatar"><AvatarImage /></Link>
      </div>

      <div>
        <h1 style={{ fontSize: 24 }}>{name ? `Merhaba ${name}` : 'Merhaba'}</h1>
        <p className="muted small" style={{ marginTop: 2 }}>{hasAccounts ? 'Finansal görünümün güncel kayıtlarına göre hazırlandı.' : 'Başlamak için ilk hesabını oluştur.'}</p>
      </div>

      <div className="dash-grid">
        <div className="stack-lg">
          <section className="hero" aria-label="Toplam net bakiye">
            <div className="hero-label">
              Toplam Net Varlık
              <button type="button" className="hero-eye" onClick={() => setHidden(!hidden)} aria-pressed={hidden} aria-label={hidden ? 'Tutarları göster' : 'Tutarları gizle'}>
                <Icon name={hidden ? 'eye-off' : 'eye'} size={18} />
              </button>
            </div>
            <div className="hero-amount num"><Money minor={nw.net} currency={base} /></div>
            {change !== null && hasAccounts ? (
              <div className="hero-change">
                <span className="hero-chip"><Icon name={change >= 0 ? 'arrow-up-right' : 'trending-down'} size={14} />{hidden ? '••' : formatPercent(changePct, { sign: true })}</span>
                Bu ay <Money minor={change} currency={base} sign="always" />
              </div>
            ) : (
              <div className="hero-change">{hasAccounts ? 'Karşılaştırma için önceki ay kaydı yok' : 'Henüz hesap yok'}</div>
            )}
            {!nw.complete && <div className="hero-note">Kur girilmemiş {missing.join(', ')} tutarları toplama dahil değil.</div>}
            {spark.length > 1 && !hidden && (
              <div className="hero-spark"><LineChart points={spark} currency={base} height={54} compact color="var(--hero-accent)" fill="rgba(160,233,178,0.28)" summary="Son 30 günün net varlık eğilimi" allowNegative /></div>
            )}
          </section>

          {!hasAccounts ? (
            <div className="card">
              <EmptyState icon="wallet" title="İlk hesabını oluştur" text="Nakit cüzdanın veya banka hesabın için bir kayıt hesabı ekle. Cep gerçek bankana bağlanmaz; tutarları sen girersin."
                action={<div className="row wrap" style={{ justifyContent: 'center' }}><Button icon="plus" onClick={() => navigate('/hesaplar?yeni=hesap')}>Hesap oluştur</Button><Button variant="secondary" onClick={() => navigate('/hesaplar?yeni=kart')}>Kredi kartı ekle</Button></div>} />
            </div>
          ) : (
            <>
              <div className="stat-grid">
                <StatTile icon="arrow-down-left" tone="in" label="Bu ayki gelir" to="/analiz?tur=gelir"><Money minor={flow.income} currency={base} /></StatTile>
                <StatTile icon="arrow-up-right" tone="out" label="Bu ayki gider" to="/analiz"><Money minor={flow.expense} currency={base} /></StatTile>
                <StatTile icon="scale" tone="neutral" label="Net nakit akışı" to="/analiz?tur=akis"><Money minor={flow.net} currency={base} sign="always" /></StatTile>
              </div>

              <section className="card" aria-labelledby="spend-h">
                <div className="row between">
                  <div>
                    <h2 id="spend-h" style={{ fontSize: 15, fontWeight: 650 }} className="muted">Bu ayki harcamalar</h2>
                    <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', marginTop: 4 }} className="num"><Money minor={flow.expense} currency={base} /></div>
                  </div>
                  {spendChange !== null && !hidden && (
                    <span className={`pill-change ${spendChange > 0 ? 'bad' : 'good'}`} title="Geçen ayın aynı gün aralığına göre">
                      {formatPercent(spendChange, { sign: true })}
                    </span>
                  )}
                </div>
                {flow.expense > 0 ? (
                  <div style={{ marginTop: 12 }}>
                    <LineChart points={spendSeries} currency={base} height={140} summary={`Bu ay günlük kümülatif harcama. Toplam ${hidden ? 'gizli' : ''}`} xLabels={[0, Math.floor((spendSeries.length - 1) / 2), spendSeries.length - 1]} />
                  </div>
                ) : <p className="small muted" style={{ marginTop: 10 }}>Bu ay henüz gider kaydı yok.</p>}
                {spendChange !== null && <p className="xsmall faint" style={{ marginTop: 8 }}>Değişim, geçen ayın ilk {day} günüyle karşılaştırılır.</p>}
              </section>

              {cats.slices.length > 0 && (
                <section aria-labelledby="cat-h">
                  <div className="section-title"><h2 id="cat-h">Kategoriler</h2><Link className="link-more" to="/analiz">Tümünü Gör <Icon name="chevron-right" size={16} /></Link></div>
                  <div className="quick-actions">
                    {cats.slices.slice(0, 4).map(s => {
                      const c = f.categoryById.get(s.categoryId)
                      return (
                        <Link key={s.categoryId} to={`/islemler?kategori=${s.categoryId}`} className="quick">
                          <span className="qi"><Icon name={c?.icon ?? 'circle-ellipsis'} /></span>
                          <span className="ellipsis" style={{ maxWidth: '100%' }}>{c?.name ?? 'Kategorisiz'}</span>
                          <span className="xsmall muted num"><Money minor={s.amount} currency={base} whole /></span>
                        </Link>
                      )
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        <div className="stack-lg">
          {hasAccounts && (
            <div className="quick-actions" aria-label="Hızlı kayıt">
              <Link to="/islem/yeni?tur=gider" className="quick"><span className="qi"><Icon name="arrow-up-right" /></span>Gider Ekle</Link>
              <Link to="/islem/yeni?tur=gelir" className="quick"><span className="qi"><Icon name="arrow-down-left" /></span>Gelir Ekle</Link>
              <Link to="/islem/yeni?tur=transfer" className="quick"><span className="qi"><Icon name="arrow-left-right" /></span>Transfer Kaydet</Link>
              <Link to="/islem/yeni?tur=kart" className="quick"><span className="qi"><Icon name="receipt" /></span>Ödeme Kaydet</Link>
            </div>
          )}

          <section className="card" aria-labelledby="recent-h">
            <div className="section-title" style={{ marginBottom: 4 }}><h2 id="recent-h">Son İşlemler</h2><Link className="link-more" to="/islemler">Tümünü Gör <Icon name="chevron-right" size={16} /></Link></div>
            <TransactionList items={recent} grouped={false} empty={<p className="small muted" style={{ padding: '12px 0' }}>Henüz işlem yok. İlk gelir veya giderini ekleyerek başla.</p>} />
          </section>

          <section className="card" aria-labelledby="up-h">
            <div className="section-title" style={{ marginBottom: 4 }}><h2 id="up-h">Yaklaşan Ödemeler</h2><Link className="link-more" to="/takvim">Takvim <Icon name="chevron-right" size={16} /></Link></div>
            {events.filter(e => e.direction !== 'in').length === 0 ? <p className="small muted" style={{ padding: '12px 0' }}>Önümüzdeki 14 günde planlanmış ödeme yok.</p> : (
              <ul className="list">
                {events.filter(e => e.direction !== 'in').slice(0, 4).map(e => (
                  <li key={e.id}>
                    <Link to={e.link} className="tx-row">
                      <span className={`ci ${e.overdue ? 'expense' : 'transfer'}`}><Icon name={e.overdue ? 'alert' : e.type === 'card_due' ? 'credit-card' : e.type === 'installment' ? 'layers' : e.type === 'debt' ? 'hand-coins' : 'repeat'} /></span>
                      <span className="tx-main"><span className="tx-title ellipsis">{e.title}</span><span className={`tx-sub ${e.overdue ? 'expense' : ''}`}>{EVENT_LABELS[e.type]} · {e.overdue ? 'gecikmiş' : 'planlı'}</span></span>
                      <span className="tx-amount">{e.amountMinor !== null ? <Money minor={e.amountMinor} currency={e.currency} /> : <span className="small muted">Ekstre bekleniyor</span>}<span className="tx-date">{relativeDayLabel(e.date, today)}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {hasAccounts && <Button size="lg" block icon="plus" onClick={() => navigate('/islem/yeni')}>İşlem Ekle</Button>}
        </div>
      </div>

      <Sheet open={notifOpen} onClose={() => setNotifOpen(false)} title="Hatırlatmalar">
        <div className="stack">
          {overdue.length === 0 && events.length === 0 && <p className="muted">Yaklaşan veya gecikmiş bir planlı işlem yok.</p>}
          {[...overdue, ...events.filter(e => !overdue.some(o => o.id === e.id))].slice(0, 20).map(e => (
            <Link key={e.id} to={e.link} className="tx-row" onClick={() => setNotifOpen(false)}>
              <span className={`ci ${e.overdue ? '' : 'transfer'}`}><Icon name={e.overdue ? 'alert' : 'clock'} /></span>
              <span className="tx-main"><span className="tx-title ellipsis">{e.title}</span><span className="tx-sub">{EVENT_LABELS[e.type]} · {e.overdue ? 'gecikmiş, doğrulanmadı' : 'planlı'}</span></span>
              <span className="tx-amount">{e.amountMinor !== null && <Money minor={e.amountMinor} currency={e.currency} />}<span className="tx-date">{relativeDayLabel(e.date, today)}</span></span>
            </Link>
          ))}
          <p className="xsmall faint">Planlı kayıtlar sen onaylamadıkça gerçekleşmiş sayılmaz. Bildirimler yalnızca Cep açıkken çalışır.</p>
        </div>
      </Sheet>
    </div>
  )
}
