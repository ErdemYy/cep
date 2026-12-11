/**
 * Planlanmış finansal olaylar (takvim ve hatırlatıcılar için). Planlanmış olay, kullanıcı doğrulamadıkça
 * gerçekleşmiş sayılmaz; gerçekleşmiş işlemler ayrıca listelenir.
 */
import type { Account, Debt, Goal, InstallmentPlan, RecurringOccurrence, RecurringRule, Subscription, Transaction } from './types'
import { occurrencesBetween } from './recurrence'
import { cycleFor, shiftCycle, statementSummary } from './cards'
import { addDays, parts, type ISODate } from './dates'
import { debtSummary } from './debts'
import type { CurrencyCode } from './money'

export type EventType = 'subscription' | 'recurring_income' | 'recurring_expense' | 'card_due' | 'installment' | 'debt' | 'goal'
export interface PlannedEvent {
  id: string
  date: ISODate
  type: EventType
  title: string
  amountMinor: number | null
  currency: CurrencyCode
  direction: 'in' | 'out' | 'none'
  overdue: boolean
  link: string
  /** Tekrarlayan kural tekrarı için onay anahtarı */
  ruleId?: string
  subscriptionId?: string
}

export const EVENT_LABELS: Record<EventType, string> = {
  subscription: 'Abonelik', recurring_income: 'Planlı gelir', recurring_expense: 'Planlı gider', card_due: 'Kart son ödeme', installment: 'Taksit', debt: 'Borç / alacak vadesi', goal: 'Hedef tarihi',
}

export interface ScheduleInput {
  today: ISODate
  accounts: Account[]
  transactions: Transaction[]
  subscriptions: Subscription[]
  recurringRules: RecurringRule[]
  recurringOccurrences: RecurringOccurrence[]
  installmentPlans: InstallmentPlan[]
  debts: Debt[]
  goals: Goal[]
}

export function plannedEvents(input: ScheduleInput, from: ISODate, to: ISODate): PlannedEvent[] {
  const { today } = input
  const out: PlannedEvent[] = []
  const handled = new Set(input.recurringOccurrences.map(o => o.key))
  for (const s of input.subscriptions) {
    if (s.status !== 'active') continue
    // Bekleyen (ödenmemiş) dönem ve sonrası
    for (const d of occurrencesBetween(s.nextDate, s.recurrence, from < s.nextDate ? s.nextDate : from, to, undefined, s.anchorDay)) {
      out.push({ id: `sub:${s.id}:${d}`, date: d, type: 'subscription', title: s.name, amountMinor: s.amountMinor, currency: s.currency, direction: 'out', overdue: d < today, link: '/abonelikler', subscriptionId: s.id })
    }
    if (s.nextDate < from && s.nextDate < today) {
      out.push({ id: `sub:${s.id}:${s.nextDate}`, date: s.nextDate, type: 'subscription', title: s.name, amountMinor: s.amountMinor, currency: s.currency, direction: 'out', overdue: true, link: '/abonelikler', subscriptionId: s.id })
    }
  }
  for (const r of input.recurringRules) {
    if (!r.active) continue
    const start = r.startDate
    const lookBack = addDays(today, -62)
    for (const d of occurrencesBetween(start, r.recurrence, from < lookBack ? from : lookBack, to, r.endDate, parts(start).d)) {
      if (handled.has(`rule:${r.id}:${d}`)) continue
      // Aralık dışındaki geçmiş tarihli bekleyen tekrarlar yalnızca bugünü kapsayan görünümde "gecikmiş" olarak gösterilir.
      const inRange = d >= from && d <= to
      const pendingPast = d < from && d < today && from <= today && today <= to
      if (!inRange && !pendingPast) continue
      out.push({ id: `rule:${r.id}:${d}`, date: d, type: r.kind === 'income' ? 'recurring_income' : 'recurring_expense', title: r.name, amountMinor: r.amountMinor, currency: r.currency, direction: r.kind === 'income' ? 'in' : 'out', overdue: d < today, link: '/tekrarlayan', ruleId: r.id })
    }
  }
  for (const card of input.accounts) {
    if (card.kind !== 'credit_card' || !card.card || card.archived) continue
    let cyc = shiftCycle(card, cycleFor(card, from), -1)
    for (let i = 0; i < 26 && cyc.closing <= to; i++) {
      if (cyc.due >= from && cyc.due <= to) {
        const s = statementSummary(card, cyc, input.transactions, today)
        if (s.chargesMinor > 0 && s.status !== 'paid') {
          out.push({ id: `due:${cyc.key}`, date: cyc.due, type: 'card_due', title: `${card.name} son ödeme`, amountMinor: s.status === 'open' ? null : s.remainingMinor, currency: card.currency, direction: 'out', overdue: s.status === 'overdue', link: `/kartlar/${card.id}` })
        }
      }
      cyc = shiftCycle(card, cyc, 1)
    }
  }
  for (const t of input.transactions) {
    if (!t.installmentPlanId || t.date < from || t.date > to || t.date <= today) continue
    out.push({ id: `inst:${t.id}`, date: t.date, type: 'installment', title: t.title, amountMinor: t.amountMinor, currency: t.currency, direction: 'out', overdue: false, link: `/kartlar/${t.accountId}` })
  }
  for (const d of input.debts) {
    if (!d.dueDate || d.dueDate > to) continue
    const s = debtSummary(d, input.transactions, today)
    if (s.status === 'settled') continue
    if (d.dueDate < from && !(s.status === 'overdue' && from <= today && today <= to)) continue
    out.push({ id: `debt:${d.id}`, date: d.dueDate, type: 'debt', title: `${d.direction === 'borrowed' ? 'Borç' : 'Alacak'}: ${d.counterparty}`, amountMinor: s.outstandingMinor, currency: d.currency, direction: d.direction === 'borrowed' ? 'out' : 'in', overdue: s.status === 'overdue', link: '/borclar' })
  }
  for (const g of input.goals) {
    if (g.status !== 'active' || !g.targetDate || g.targetDate < from || g.targetDate > to) continue
    out.push({ id: `goal:${g.id}`, date: g.targetDate, type: 'goal', title: g.name, amountMinor: null, currency: g.currency, direction: 'none', overdue: false, link: `/hedefler/${g.id}` })
  }
  return out.sort((a, b) => (a.date === b.date ? a.title.localeCompare(b.title, 'tr') : a.date < b.date ? -1 : 1))
}
