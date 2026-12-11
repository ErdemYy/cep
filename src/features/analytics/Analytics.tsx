import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { usePrefs } from '../../app/prefs'
import { Banner, EmptyState, IconButton, Money, SegmentedControl } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { BarChart, CHART_COLORS, DonutChart, LineChart } from '../../components/charts/Charts'
import { StatTile } from '../../components/finance/Finance'
import {
  budgetStatus, categoryBreakdown, cumulative, dailySeries, flowSummary, insights, monthlyComparison, netWorthHistory, presetRange, rangeDays,
  type PeriodPreset, type Range,
} from '../../domain/statistics'
import { addDays, addMonths, formatDate, monthKey, monthLabel, parts } from '../../domain/dates'
import { formatPercent, percentOf } from '../../domain/money'

type View = 'expense' | 'income' | 'flow'

function shiftRange(preset: PeriodPreset, anchor: string, n: number) {
  if (preset === 'week') return addDays(anchor, 7 * n)
  if (preset === 'month') return addMonths(anchor, n)
  return addMonths(anchor, 12 * n)
}

function rangeTitle(preset: PeriodPreset, r: Range) {
  if (preset === 'month') return monthLabel(monthKey(r.from))
  if (preset === 'year') return String(parts(r.from).y)
  return `${formatDate(r.from, 'short')} – ${formatDate(r.to, 'short')}`
}

export default function Analytics() {
  const f = useFinance()
  const { hidden } = usePrefs()
  const [params, setParams] = useSearchParams()
  const view: View = params.get('tur') === 'gelir' ? 'income' : params.get('tur') === 'akis' ? 'flow' : 'expense'
  const [preset, setPreset] = useState<PeriodPreset>('month')
  const [anchor, setAnchor] = useState(f.today)
  const [active, setActive] = useState<string | null>(null)
  const range = presetRange(preset, anchor)
  const effective: Range = { from: range.from, to: range.to > f.today ? f.today : range.to }
  const isCurrent = range.from <= f.today && range.to >= f.today
  const future = range.from > f.today
  // Devam eden dönem, önceki dönemin aynı gün sayısıyla karşılaştırılır.
  const prevRange = presetRange(preset, shiftRange(preset, anchor, -1))
  const days = future ? 0 : rangeDays(effective)
  const prevEffective: Range = { from: prevRange.from, to: isCurrent ? addDays(prevRange.from, days - 1) > prevRange.to ? prevRange.to : addDays(prevRange.from, days - 1) : prevRange.to }

  const flow = useMemo(() => (future ? null : flowSummary(f.transactions, effective, f.base, f.rates)), [f.transactions, effective.from, effective.to, f.base, f.rates, future]) // eslint-disable-line react-hooks/exhaustive-deps
  const prevFlow = useMemo(() => flowSummary(f.transactions, prevEffective, f.base, f.rates), [f.transactions, prevEffective.from, prevEffective.to, f.base, f.rates]) // eslint-disable-line react-hooks/exhaustive-deps
  const kind = view === 'income' ? 'income' : 'expense'
  const breakdown = useMemo(() => (future ? null : categoryBreakdown(f.transactions, effective, f.base, f.rates, kind)), [f.transactions, effective.from, effective.to, f.base, f.rates, kind, future]) // eslint-disable-line react-hooks/exhaustive-deps
  const series = useMemo(() => {
    if (future) return []
    if (preset === 'year') {
      const end = monthKey(effective.to)
      const months = parts(effective.to).m
      return monthlyComparison(f.transactions, end, months, f.base, f.rates).map(m => ({ x: m.month, y: kind === 'income' ? m.income : m.expense, label: monthLabel(m.month) }))
    }
    return cumulative(dailySeries(f.transactions, effective, f.base, f.rates, kind)).map(p => ({ x: p.date, y: p.value, label: formatDate(p.date, 'short') }))
  }, [f.transactions, effective.from, effective.to, f.base, f.rates, kind, preset, future]) // eslint-disable-line react-hooks/exhaustive-deps
  const comparison = useMemo(() => monthlyComparison(f.transactions, monthKey(f.today), 6, f.base, f.rates), [f.transactions, f.today, f.base, f.rates])
  const budget = f.budgets.find(b => b.month === monthKey(f.today))
  const tips = useMemo(() => insights({ transactions: f.transactions, categories: f.categories, today: f.today, currency: f.base, rates: f.rates, budget: budget ? budgetStatus(budget, f.transactions, f.rates) : null }), [f.transactions, f.categories, f.today, f.base, f.rates, budget])
  const nwHistory = useMemo(() => netWorthHistory({ accounts: f.accounts, transactions: f.transactions, assets: f.assets, debts: f.debts, currency: f.base, rates: f.rates, months: 12, today: f.today }), [f.accounts, f.transactions, f.assets, f.debts, f.base, f.rates, f.today])

  const total = flow ? (kind === 'income' ? flow.income : flow.expense) : 0
  const prevTotal = kind === 'income' ? prevFlow.income : prevFlow.expense
  const change = prevTotal > 0 && flow ? percentOf(total - prevTotal, prevTotal) : null
  const slices = (breakdown?.slices ?? []).map((s, i) => {
    const c = f.categoryById.get(s.categoryId)
    return { key: s.categoryId, label: c?.name ?? 'Kategorisiz', value: s.amount, percent: s.percent, icon: c?.icon ?? 'circle-ellipsis', color: CHART_COLORS[i % CHART_COLORS.length] }
  })
  const donutSlices = slices.length > 6 ? [...slices.slice(0, 5), { key: 'other', label: 'Diğer', value: slices.slice(5).reduce((s, x) => s + x.value, 0), percent: 0, icon: 'circle-ellipsis', color: 'var(--chart-6)' }] : slices
  const activeSlice = donutSlices.find(s => s.key === active)

  return (
    <div className="page">
      <header className="page-header"><h1>Analiz</h1><Link to="/raporlar" className="btn btn-secondary btn-sm"><Icon name="file-text" size={16} />Raporlar</Link></header>
      <SegmentedControl<View> label="Analiz türü" value={view} onChange={v => setParams(v === 'expense' ? {} : { tur: v === 'income' ? 'gelir' : 'akis' }, { replace: true })}
        options={[{ value: 'expense', label: 'Harcamalar' }, { value: 'income', label: 'Gelirler' }, { value: 'flow', label: 'Nakit akışı' }]} />
      <div className="row between wrap">
        <SegmentedControl<PeriodPreset> label="Dönem" variant="soft" value={preset} onChange={p => { setPreset(p); setAnchor(f.today); setActive(null) }} options={[{ value: 'week', label: 'Hafta' }, { value: 'month', label: 'Ay' }, { value: 'year', label: 'Yıl' }]} />
        <div className="period-nav" style={{ flex: '1 1 220px' }}>
          <IconButton icon="chevron-left" label="Önceki dönem" onClick={() => { setAnchor(a => shiftRange(preset, a, -1)); setActive(null) }} />
          <span className="label" aria-live="polite">{rangeTitle(preset, range)}</span>
          <IconButton icon="chevron-right" label="Sonraki dönem" disabled={range.to >= f.today} onClick={() => { setAnchor(a => shiftRange(preset, a, 1)); setActive(null) }} />
        </div>
      </div>

      {flow && flow.unconverted > 0 && <Banner tone="warn" icon="alert">{flow.unconverted} işlem farklı para biriminde ve kur girilmediği için hesaplamaya dahil edilmedi. <Link to="/kurlar">Kur ekle</Link></Banner>}

      {view === 'flow' ? (
        <>
          <div className="stat-grid">
            <StatTile icon="arrow-down-left" tone="in" label="Gelir"><Money minor={flow?.income ?? 0} currency={f.base} /></StatTile>
            <StatTile icon="arrow-up-right" tone="out" label="Gider"><Money minor={flow?.expense ?? 0} currency={f.base} /></StatTile>
            <StatTile icon="scale" tone="neutral" label="Net akış"><Money minor={flow?.net ?? 0} currency={f.base} sign="always" /></StatTile>
          </div>
          <section className="card">
            <div className="section-title"><h2>Son 6 ay gelir ve gider</h2></div>
            {comparison.some(m => m.income || m.expense) ? (
              <>
                <BarChart currency={f.base} summary="Son altı ayın aylık gelir ve gider karşılaştırması"
                  groups={comparison.map(m => ({ key: m.month, label: monthLabel(m.month).split(' ')[0]!.slice(0, 3), values: [{ value: m.income, color: 'var(--chart-2)', name: 'Gelir' }, { value: m.expense, color: 'var(--chart-4)', name: 'Gider' }] }))} />
                <div className="row" style={{ gap: 16, marginTop: 8 }}><span className="small row" style={{ gap: 6 }}><i className="sw" style={{ width: 10, height: 10, borderRadius: 5, background: 'var(--chart-2)', display: 'inline-block' }} />Gelir</span><span className="small row" style={{ gap: 6 }}><i style={{ width: 10, height: 10, borderRadius: 5, background: 'var(--chart-4)', display: 'inline-block' }} />Gider</span></div>
              </>
            ) : <p className="small muted">Henüz yeterli kayıt yok.</p>}
          </section>
          <section className="card">
            <div className="section-title"><h2>Net varlık eğilimi</h2><span className="xsmall muted">Ay sonu değerleri</span></div>
            {nwHistory.length > 1 ? <LineChart points={nwHistory.map(p => ({ x: p.date, y: p.value, label: formatDate(p.date, 'short') }))} currency={f.base} allowNegative summary="Son aylarda ay sonu net varlık" xLabels={[0, nwHistory.length - 1]} />
              : <p className="small muted">Eğilim için en az iki aylık kayıt gerekir.</p>}
            {nwHistory.some(p => !p.complete) && <p className="xsmall faint">Bazı tutarlar kur eksikliği nedeniyle dahil edilmedi.</p>}
          </section>
        </>
      ) : (
        <div className="dash-grid">
          <div className="stack-lg">
            <section className="card stack" aria-label={kind === 'income' ? 'Gelir dağılımı' : 'Harcama dağılımı'}>
              <div className="row between">
                <div>
                  <div className="small muted">{kind === 'income' ? 'Toplam gelir' : 'Toplam harcama'}{isCurrent ? ' (bugüne kadar)' : ''}</div>
                  <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em' }} className="num"><Money minor={total} currency={f.base} /></div>
                </div>
                {change !== null && !hidden && <span className={`pill-change ${(kind === 'expense' ? change > 0 : change < 0) ? 'bad' : 'good'}`} title="Önceki dönemin aynı gün aralığına göre">{formatPercent(change, { sign: true })}</span>}
              </div>
              {future ? <p className="small muted">Bu dönem henüz başlamadı.</p> : slices.length === 0 ? (
                <EmptyState icon="pie-chart" title={kind === 'income' ? 'Bu dönemde gelir yok' : 'Bu dönemde harcama yok'} text="Kayıt ekledikçe dağılım burada görünür." />
              ) : (
                <div className="donut-wrap">
                  <DonutChart slices={donutSlices} active={active} onActive={setActive}
                    summary={`Kategori dağılımı: ${donutSlices.map(s => `${s.label} %${(percentOf(s.value, breakdown?.total ?? total) ?? 0).toLocaleString('tr-TR')}`).join(', ')}`}
                    centerLabel={activeSlice ? activeSlice.label : 'Toplam'} centerValue={<Money minor={activeSlice ? activeSlice.value : total} currency={f.base} whole />} />
                  <ul className="legend">
                    {donutSlices.map(s => (
                      <li key={s.key} data-active={active === s.key}>
                        <i className="sw" style={{ background: s.color }} />
                        <button type="button" className="ellipsis" style={{ textAlign: 'left', background: 'none', border: 0, padding: 0, color: 'inherit', font: 'inherit', cursor: 'pointer' }} onClick={() => setActive(active === s.key ? null : s.key)} aria-pressed={active === s.key}>{s.label}</button>
                        <span className="num"><Money minor={s.value} currency={f.base} /></span>
                        <span className="pct num">{hidden ? '' : formatPercent(percentOf(s.value, breakdown?.total ?? total))}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {change !== null && isCurrent && <p className="xsmall faint">Değişim, önceki dönemin ilk {days} günüyle karşılaştırılır.</p>}
            </section>
            {series.length > 1 && total > 0 && (
              <section className="card">
                <div className="section-title"><h2>{preset === 'year' ? 'Aylık dağılım' : 'Kümülatif eğilim'}</h2></div>
                {preset === 'year'
                  ? <BarChart currency={f.base} summary="Aylık toplamlar" groups={series.map(p => ({ key: p.x, label: p.label.slice(0, 3), values: [{ value: p.y, color: kind === 'income' ? 'var(--chart-2)' : 'var(--chart-1)', name: kind === 'income' ? 'Gelir' : 'Gider' }] }))} />
                  : <LineChart points={series} currency={f.base} summary="Dönem içindeki kümülatif toplam" xLabels={[0, Math.floor((series.length - 1) / 2), series.length - 1]} />}
              </section>
            )}
          </div>
          <div className="stack-lg">
            {slices.length > 0 && (
              <section className="card">
                <div className="section-title"><h2>Kategoriler</h2></div>
                <ul className="list">
                  {slices.map(s => (
                    <li key={s.key}>
                      <Link to={`/islemler?kategori=${s.key}&baslangic=${effective.from}&bitis=${effective.to}`} className="tx-row">
                        <span className="ci"><Icon name={s.icon} /></span>
                        <span className="tx-main"><span className="tx-title">{s.label}</span><span className="tx-sub">{hidden ? '' : formatPercent(s.percent)}</span></span>
                        <span className="tx-amount num"><Money minor={s.value} currency={f.base} /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {tips.length > 0 && (
              <section className="card stack">
                <h2>İçgörüler</h2>
                {tips.map(t => (
                  <div key={t.id} className="row" style={{ alignItems: 'flex-start' }}>
                    <span className="ci" style={{ width: 34, height: 34 }}><Icon name={t.tone === 'attention' ? 'alert' : t.tone === 'positive' ? 'sprout' : 'sparkles'} size={17} /></span>
                    <p className="small" style={{ margin: 0 }}>{hidden ? 'Tutarlar gizliyken içgörü ayrıntıları gizlenir.' : t.text}</p>
                  </div>
                ))}
                <p className="xsmall faint">İçgörüler yalnızca bu cihazdaki kayıtlarından hesaplanır; finansal tavsiye değildir.</p>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
