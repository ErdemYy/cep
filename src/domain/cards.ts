/**
 * Kredi kartı motoru. Kart, bakiyesi negatif olduğunda borç taşıyan bir yükümlülük hesabıdır.
 * - Kart harcaması (expense, hesap = kart) gider olarak bir kez sayılır ve kart borcunu artırır.
 * - Kart ödemesi (card_payment) kaynak hesabı azaltır, kart borcunu azaltır; gider değildir.
 * - Açılış borcu kartın açılış bakiyesidir; hiçbir dönemin harcaması sayılmaz.
 * - Gelecek tarihli taksitler bugünkü borca dahil edilmez, "kalan taksit yükümlülüğü" olarak ayrı gösterilir.
 */
import type { Account, Transaction } from './types'
import { addDays, clampDay, parts, type ISODate } from './dates'
import { accountBalance, postings } from './ledger'

export type StatementStatus = 'open' | 'due' | 'partial' | 'paid' | 'overdue'
export const STATEMENT_STATUS_LABELS: Record<StatementStatus, string> = {
  open: 'Henüz kesilmedi',
  due: 'Ödeme bekliyor',
  partial: 'Kısmen ödendi',
  paid: 'Ödendi',
  overdue: 'Gecikmiş',
}

export interface StatementCycle {
  key: string
  start: ISODate
  closing: ISODate
  due: ISODate
}

export function closingOnOrAfter(date: ISODate, statementDay: number): ISODate {
  const { y, m } = parts(date)
  const thisMonth = clampDay(y, m, statementDay)
  if (date <= thisMonth) return thisMonth
  const ny = m === 12 ? y + 1 : y
  const nm = m === 12 ? 1 : m + 1
  return clampDay(ny, nm, statementDay)
}

function previousClosing(closing: ISODate, statementDay: number): ISODate {
  const { y, m } = parts(closing)
  const py = m === 1 ? y - 1 : y
  const pm = m === 1 ? 12 : m - 1
  return clampDay(py, pm, statementDay)
}

export function dueDateFor(closing: ISODate, dueDay: number): ISODate {
  const { y, m } = parts(closing)
  const same = clampDay(y, m, dueDay)
  if (same > closing) return same
  const ny = m === 12 ? y + 1 : y
  const nm = m === 12 ? 1 : m + 1
  return clampDay(ny, nm, dueDay)
}

export function cycleFor(card: Account, date: ISODate): StatementCycle {
  const info = card.card
  if (!info) throw new Error('Kart bilgisi yok.')
  const closing = closingOnOrAfter(date, info.statementDay)
  const start = addDays(previousClosing(closing, info.statementDay), 1)
  return { key: `${card.id}:${closing}`, start, closing, due: dueDateFor(closing, info.dueDay) }
}

export function shiftCycle(card: Account, cycle: StatementCycle, n: number): StatementCycle {
  let c = cycle
  for (let i = 0; i < Math.abs(n); i++) c = cycleFor(card, n > 0 ? addDays(c.closing, 1) : addDays(c.start, -1))
  return c
}

export interface StatementSummary extends StatementCycle {
  chargesMinor: number
  paidMinor: number
  remainingMinor: number
  status: StatementStatus
}

function isCardCharge(tx: Transaction, cardId: string): number {
  // Karta düşen ödeme dışı hareketlerin borç etkisi (pozitif = borç artışı)
  if (tx.kind === 'card_payment' && tx.toAccountId === cardId) return 0
  let debt = 0
  for (const p of postings(tx)) if (p.accountId === cardId) debt -= p.delta
  return debt
}

export function statementSummary(card: Account, cycle: StatementCycle, transactions: Transaction[], today: ISODate): StatementSummary {
  let charges = 0
  let paid = 0
  for (const tx of transactions) {
    if (tx.date >= cycle.start && tx.date <= cycle.closing) charges += isCardCharge(tx, card.id)
    if (tx.kind === 'card_payment' && tx.toAccountId === card.id) {
      const amount = tx.toAmountMinor ?? tx.amountMinor
      if (tx.statementKey === cycle.key) paid += amount
      else if (!tx.statementKey && tx.date > cycle.closing && tx.date <= cycle.due) paid += amount
    }
  }
  const remaining = Math.max(0, charges - paid)
  let status: StatementStatus
  if (today <= cycle.closing) status = 'open'
  else if (charges <= 0 || remaining === 0) status = 'paid'
  else if (today > cycle.due) status = 'overdue'
  else status = paid > 0 ? 'partial' : 'due'
  return { ...cycle, chargesMinor: charges, paidMinor: paid, remainingMinor: remaining, status }
}

export interface CardOverview {
  debtMinor: number
  creditMinor: number
  futureInstallmentsMinor: number
  limitMinor: number
  availableMinor: number
  utilization: number | null
}

export function cardOverview(card: Account, transactions: Transaction[], today: ISODate): CardOverview {
  const own = transactions.filter(t => t.accountId === card.id || t.toAccountId === card.id)
  const balance = accountBalance(card, own, today)
  let future = 0
  for (const tx of own) if (tx.date > today && tx.installmentPlanId && tx.accountId === card.id) future += tx.amountMinor
  const debt = Math.max(0, -balance)
  const limit = card.card?.limitMinor ?? 0
  const used = debt + future
  return {
    debtMinor: debt,
    creditMinor: Math.max(0, balance),
    futureInstallmentsMinor: future,
    limitMinor: limit,
    availableMinor: limit - used,
    utilization: limit > 0 ? Math.round((used / limit) * 1000) / 10 : null,
  }
}
