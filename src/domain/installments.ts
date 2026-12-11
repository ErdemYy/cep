/**
 * Taksit motoru. Bir taksitli alışveriş (plan) kendisi işlem değildir; plan, kart üzerinde
 * her ay bir "expense" işlemi üretir. Gider yalnızca bu taksit işlemleri üzerinden sayılır,
 * böylece aynı alışveriş hem toplam hem taksit olarak iki kez gider yazılmaz.
 * Taksitlerin toplamı daima orijinal tutara eşittir (kalan kuruşlar ilk taksitlere dağıtılır).
 */
import type { InstallmentPlan, Transaction } from './types'
import { addMonths, parts, type ISODate } from './dates'
import { splitEvenly } from './money'

export interface InstallmentLine {
  index: number // 1..count
  date: ISODate
  amountMinor: number
}

export function installmentSchedule(plan: Pick<InstallmentPlan, 'totalMinor' | 'count' | 'firstDate'>): InstallmentLine[] {
  const amounts = splitEvenly(plan.totalMinor, plan.count)
  const anchor = parts(plan.firstDate).d
  return amounts.map((amountMinor, i) => ({ index: i + 1, date: addMonths(plan.firstDate, i, anchor), amountMinor }))
}

export function installmentTransactions(plan: InstallmentPlan, now: string, idFor: (index: number) => string): Transaction[] {
  return installmentSchedule(plan).map(line => ({
    id: idFor(line.index),
    kind: 'expense',
    date: line.date,
    amountMinor: line.amountMinor,
    currency: plan.currency,
    accountId: plan.cardId,
    categoryId: plan.categoryId,
    title: `${plan.name} (${line.index}/${plan.count})`,
    note: plan.note,
    installmentPlanId: plan.id,
    installmentIndex: line.index,
    createdAt: now,
    updatedAt: now,
  }))
}

export interface InstallmentProgress {
  paidCount: number
  paidMinor: number
  remainingMinor: number
  next?: InstallmentLine
}

/** "Ödenen" = tarihi gelmiş (karta yansımış) taksitler. Banka davranışı tahmin edilmez. */
export function installmentProgress(plan: InstallmentPlan, transactions: Transaction[], today: ISODate): InstallmentProgress {
  const lines = transactions.filter(t => t.installmentPlanId === plan.id).sort((a, b) => (a.installmentIndex ?? 0) - (b.installmentIndex ?? 0))
  let paidCount = 0
  let paidMinor = 0
  let remainingMinor = 0
  let next: InstallmentLine | undefined
  for (const t of lines) {
    if (t.date <= today) {
      paidCount++
      paidMinor += t.amountMinor
    } else {
      remainingMinor += t.amountMinor
      if (!next) next = { index: t.installmentIndex ?? 0, date: t.date, amountMinor: t.amountMinor }
    }
  }
  return { paidCount, paidMinor, remainingMinor, next }
}
