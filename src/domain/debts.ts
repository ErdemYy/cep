import type { Debt, Transaction } from './types'
import type { ISODate } from './dates'

export type DebtStatus = 'open' | 'partial' | 'settled' | 'overdue'
export const DEBT_STATUS_LABELS: Record<DebtStatus, string> = { open: 'Açık', partial: 'Kısmen ödendi', settled: 'Tamamlandı', overdue: 'Gecikmiş' }

export interface DebtSummary {
  debt: Debt
  paidMinor: number
  outstandingMinor: number
  status: DebtStatus
  payments: Transaction[]
}

/** Borç/alacak bakiyesi = anapara − ödeme (veya tahsilat) kayıtları. Borç alma gelir, borç verme gider değildir. */
export function debtSummary(debt: Debt, transactions: Transaction[], today: ISODate): DebtSummary {
  const repayKind = debt.direction === 'borrowed' ? 'debt_repay' : 'loan_collect'
  const payments = transactions.filter(t => t.debtId === debt.id && t.kind === repayKind && t.date <= today)
  const paid = payments.reduce((s, t) => s + t.amountMinor, 0)
  const outstanding = Math.max(0, debt.principalMinor - paid)
  let status: DebtStatus
  if (outstanding === 0) status = 'settled'
  else if (debt.dueDate && debt.dueDate < today) status = 'overdue'
  else status = paid > 0 ? 'partial' : 'open'
  return { debt, paidMinor: paid, outstandingMinor: outstanding, status, payments }
}
