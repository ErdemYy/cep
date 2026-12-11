import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { Button, IconButton, Money, useToast } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { TransactionRow } from '../../components/finance/Finance'
import { plannedEvents, EVENT_LABELS, type PlannedEvent } from '../../domain/schedule'
import { WEEKDAYS_SHORT, addDays, dayOfWeek, eachDay, formatDate, monthEnd, monthKey, monthLabel, monthStart, parts, shiftMonth } from '../../domain/dates'
import { buildICS } from '../../lib/ics'
import { fileStamp, saveFile } from '../../lib/download'
import { flow } from '../../domain/ledger'

export default function FinanceCalendar() {
  const f = useFinance()
  const toast = useToast()
  const [month, setMonth] = useState(monthKey(f.today))
  const [selected, setSelected] = useState(f.today)
  const start = monthStart(month)
  const end = monthEnd(month)
  const gridStart = addDays(start, -dayOfWeek(start))
  const gridEnd = addDays(end, 6 - dayOfWeek(end))
  const days = eachDay(gridStart, gridEnd)
  const events = useMemo(() => plannedEvents(f, gridStart, gridEnd), [f, gridStart, gridEnd])
  const byDay = useMemo(() => {
    const m = new Map<string, { planned: PlannedEvent[]; txIn: number; txOut: number }>()
    for (const d of days) m.set(d, { planned: [], txIn: 0, txOut: 0 })
    for (const e of events) m.get(e.date)?.planned.push(e)
    for (const t of f.transactions) {
      const e = m.get(t.date)
      if (!e || t.date > f.today) continue
      const fl = flow(t)
      if (fl.income) e.txIn++
      if (fl.expense) e.txOut++
    }
    return m
  }, [days, events, f.transactions, f.today])
  const dayTx = f.transactions.filter(t => t.date === selected && t.date <= f.today)
  const dayEvents = byDay.get(selected)?.planned ?? plannedEvents(f, selected, selected)

  const exportIcs = async () => {
    const upcoming = plannedEvents(f, f.today, addDays(f.today, 120)).filter(e => e.type !== 'goal')
    if (!upcoming.length) { toast('Önümüzdeki 120 günde planlı ödeme yok.'); return }
    // Gizlilik: başlıklar genel tutulur; tutar, hesap veya kart bilgisi eklenmez.
    const ics = buildICS(upcoming.map(e => ({ uid: e.id, date: e.date, title: `Cep: ${EVENT_LABELS[e.type]}` })))
    await saveFile(ics, `cep-hatirlatmalar-${fileStamp()}.ics`, 'text/calendar')
  }

  return (
    <div className="page">
      <PageHeader title="Finans takvimi" back="/butce" actions={<Button size="sm" variant="secondary" icon="calendar" onClick={exportIcs}>Takvime aktar</Button>} />
      <div className="dash-grid">
        <section className="card stack">
          <div className="period-nav">
            <IconButton icon="chevron-left" label="Önceki ay" onClick={() => setMonth(shiftMonth(month, -1))} />
            <span className="label" aria-live="polite">{monthLabel(month)}</span>
            <IconButton icon="chevron-right" label="Sonraki ay" onClick={() => setMonth(shiftMonth(month, 1))} />
          </div>
          <div className="cal" role="grid" aria-label={`${monthLabel(month)} takvimi`}>
            {WEEKDAYS_SHORT.map(w => <div key={w} className="cal-head" role="columnheader">{w}</div>)}
            {days.map(d => {
              const info = byDay.get(d)!
              const out = d < start || d > end
              return (
                <button key={d} type="button" role="gridcell" className={`cal-day${out ? ' out' : ''}${d === f.today ? ' today' : ''}`} aria-selected={d === selected}
                  aria-label={`${formatDate(d)}${info.planned.length ? `, ${info.planned.length} planlı` : ''}${info.txIn + info.txOut ? `, ${info.txIn + info.txOut} işlem` : ''}`}
                  onClick={() => { setSelected(d); if (out) setMonth(monthKey(d)) }}>
                  <span>{parts(d).d}</span>
                  <span className="cal-dots" aria-hidden>
                    {info.txIn > 0 && <i />}
                    {info.txOut > 0 && <i className="out" />}
                    {info.planned.length > 0 && <i className="plan" />}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="row wrap xsmall muted" style={{ gap: 14 }}>
            <span className="row" style={{ gap: 5 }}><span className="cal-dots"><i /></span>Gelir</span>
            <span className="row" style={{ gap: 5 }}><span className="cal-dots"><i className="out" /></span>Gider</span>
            <span className="row" style={{ gap: 5 }}><span className="cal-dots"><i className="plan" /></span>Planlı (gerçekleşmedi)</span>
          </div>
        </section>
        <section className="card stack" aria-live="polite">
          <h2>{formatDate(selected)}</h2>
          {dayEvents.length === 0 && dayTx.length === 0 && <p className="small muted">Bu gün için kayıt veya planlı ödeme yok.</p>}
          {dayEvents.length > 0 && (
            <div className="stack">
              <span className="field-label">Planlı</span>
              {dayEvents.map(e => (
                <Link key={e.id} to={e.link} className="tx-row">
                  <span className="ci"><Icon name={e.type === 'card_due' ? 'credit-card' : e.type === 'goal' ? 'target' : e.type === 'debt' ? 'hand-coins' : 'repeat'} /></span>
                  <span className="tx-main"><span className="tx-title">{e.title}</span><span className={`tx-sub ${e.overdue ? 'expense' : ''}`}>{EVENT_LABELS[e.type]}{e.overdue ? ' · gecikmiş' : ' · planlı'}</span></span>
                  {e.amountMinor !== null && <span className={`tx-amount num ${e.direction === 'in' ? 'income' : ''}`}><Money minor={e.amountMinor} currency={e.currency} /></span>}
                </Link>
              ))}
            </div>
          )}
          {dayTx.length > 0 && (
            <div className="stack">
              <span className="field-label">Gerçekleşen</span>
              <ul className="list">{dayTx.map(t => <li key={t.id}><TransactionRow tx={t} showDate={false} /></li>)}</ul>
            </div>
          )}
          <p className="xsmall faint">Takvime aktarılan dosyada tutar ve hesap bilgisi yer almaz. Hatırlatmalar yalnızca uygulama açıkken veya takvim uygulamanın kendi bildirimleriyle çalışır.</p>
        </section>
      </div>
    </div>
  )
}
