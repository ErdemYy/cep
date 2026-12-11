/**
 * Kayıt motoru. Her işlem türünün finansal etkisi burada tek bir yerde tanımlanır.
 * `journal` her işlem için dengeli yevmiye satırları üretir (aynı para biriminde toplamı sıfır).
 * `postings` yalnızca kullanıcının gerçek hesaplarına (varlık ve kredi kartı) düşen hareketlerdir.
 * `flow` işlemin gelir/gider istatistiklerine katkısıdır; transfer, kart ödemesi ve borç hareketleri nötrdür.
 */
import type { Account, ID, Transaction, TransactionKind } from './types'
import { addMinor, assertMinor, type CurrencyCode } from './money'
import type { ISODate } from './dates'

export interface Posting {
  accountId: ID
  delta: number
  currency: CurrencyCode
}

export type LedgerAccount =
  | { type: 'account'; id: ID }
  | { type: 'income'; categoryId?: ID }
  | { type: 'expense'; categoryId?: ID }
  | { type: 'liability'; debtId?: ID }
  | { type: 'receivable'; debtId?: ID }
  | { type: 'equity'; reason: 'adjustment' | 'fx' }

export interface JournalLine {
  ledger: LedgerAccount
  delta: number
  currency: CurrencyCode
}

export const KIND_LABELS: Record<TransactionKind, string> = {
  income: 'Gelir',
  expense: 'Gider',
  transfer: 'Transfer',
  adjustment: 'Bakiye düzeltmesi',
  card_payment: 'Kart ödemesi',
  refund: 'İade',
  debt_borrow: 'Borç alma',
  debt_repay: 'Borç ödeme',
  loan_give: 'Alacak verme',
  loan_collect: 'Alacak tahsilatı',
}

/** İşlemin tutarsal bütünlüğünü doğrular; hatalı kayıtlar motor tarafından reddedilir. */
export function validateTransaction(tx: Transaction): string | null {
  try {
    assertMinor(tx.amountMinor)
  } catch {
    return 'Tutar geçersiz.'
  }
  if (tx.amountMinor <= 0) return 'Tutar sıfırdan büyük olmalı.'
  if (tx.kind === 'transfer' || tx.kind === 'card_payment') {
    if (!tx.toAccountId) return 'Hedef hesap seçin.'
    if (tx.toAccountId === tx.accountId) return 'Kaynak ve hedef hesap aynı olamaz.'
    if (tx.toAmountMinor !== undefined && (!Number.isSafeInteger(tx.toAmountMinor) || tx.toAmountMinor <= 0)) return 'Hedef tutar geçersiz.'
  }
  if (tx.kind === 'adjustment' && tx.adjustSign !== 1 && tx.adjustSign !== -1) return 'Düzeltme yönü eksik.'
  if ((tx.kind === 'debt_borrow' || tx.kind === 'debt_repay' || tx.kind === 'loan_give' || tx.kind === 'loan_collect') && !tx.debtId) return 'Borç kaydı eksik.'
  return null
}

export function postings(tx: Transaction, toCurrency?: CurrencyCode): Posting[] {
  const a = tx.amountMinor
  const own = (delta: number): Posting => ({ accountId: tx.accountId, delta, currency: tx.currency })
  switch (tx.kind) {
    case 'income':
    case 'refund':
    case 'debt_borrow':
    case 'loan_collect':
      return [own(a)]
    case 'expense':
    case 'debt_repay':
    case 'loan_give':
      return [own(-a)]
    case 'adjustment':
      return [own((tx.adjustSign ?? 1) * a)]
    case 'transfer':
    case 'card_payment':
      return [own(-a), { accountId: tx.toAccountId as ID, delta: tx.toAmountMinor ?? a, currency: toCurrency ?? tx.currency }]
  }
}

export function journal(tx: Transaction, toCurrency?: CurrencyCode): JournalLine[] {
  const lines: JournalLine[] = postings(tx, toCurrency).map(p => ({ ledger: { type: 'account', id: p.accountId }, delta: p.delta, currency: p.currency }))
  const a = tx.amountMinor
  const c = tx.currency
  switch (tx.kind) {
    case 'income':
      lines.push({ ledger: { type: 'income', categoryId: tx.categoryId }, delta: -a, currency: c })
      break
    case 'expense':
      lines.push({ ledger: { type: 'expense', categoryId: tx.categoryId }, delta: a, currency: c })
      break
    case 'refund':
      lines.push({ ledger: { type: 'expense', categoryId: tx.categoryId }, delta: -a, currency: c })
      break
    case 'adjustment':
      lines.push({ ledger: { type: 'equity', reason: 'adjustment' }, delta: -(tx.adjustSign ?? 1) * a, currency: c })
      break
    case 'debt_borrow':
      lines.push({ ledger: { type: 'liability', debtId: tx.debtId }, delta: -a, currency: c })
      break
    case 'debt_repay':
      lines.push({ ledger: { type: 'liability', debtId: tx.debtId }, delta: a, currency: c })
      break
    case 'loan_give':
      lines.push({ ledger: { type: 'receivable', debtId: tx.debtId }, delta: a, currency: c })
      break
    case 'loan_collect':
      lines.push({ ledger: { type: 'receivable', debtId: tx.debtId }, delta: -a, currency: c })
      break
    case 'transfer':
    case 'card_payment': {
      const target = toCurrency ?? c
      if (target !== c || (tx.toAmountMinor !== undefined && tx.toAmountMinor !== a)) {
        // Kur farkı dengesi: her para biriminde ayrı denge satırı
        lines.push({ ledger: { type: 'equity', reason: 'fx' }, delta: a, currency: c })
        lines.push({ ledger: { type: 'equity', reason: 'fx' }, delta: -(tx.toAmountMinor ?? a), currency: target })
      }
      break
    }
  }
  return lines
}

/** Gelir/gider akışına katkı. Pozitif gelir, pozitif gider olarak ayrı döner. Nötr türler {0,0}. */
export function flow(tx: Transaction): { income: number; expense: number } {
  switch (tx.kind) {
    case 'income':
      return { income: tx.amountMinor, expense: 0 }
    case 'expense':
      return { income: 0, expense: tx.amountMinor }
    case 'refund':
      return { income: 0, expense: -tx.amountMinor }
    default:
      return { income: 0, expense: 0 }
  }
}

export function isRealized(tx: Pick<Transaction, 'date'>, asOf: ISODate): boolean {
  return tx.date <= asOf
}

/** Hesap bakiyesi = açılış bakiyesi + açılış tarihinden itibaren gerçekleşmiş hareketler. */
export function accountBalances(accounts: Account[], transactions: Transaction[], asOf: ISODate): Map<ID, number> {
  const byId = new Map(accounts.map(a => [a.id, a]))
  const balances = new Map<ID, number>(accounts.map(a => [a.id, a.openingBalanceMinor]))
  for (const tx of transactions) {
    if (tx.date > asOf) continue
    const toCurrency = tx.toAccountId ? byId.get(tx.toAccountId)?.currency : undefined
    for (const p of postings(tx, toCurrency)) {
      const current = balances.get(p.accountId)
      if (current === undefined) continue
      balances.set(p.accountId, addMinor(current, p.delta))
    }
  }
  return balances
}

export function accountBalance(account: Account, transactions: Transaction[], asOf: ISODate): number {
  return accountBalances([account], transactions, asOf).get(account.id) ?? account.openingBalanceMinor
}

export function isLiabilityAccount(account: Pick<Account, 'kind'>): boolean {
  return account.kind === 'credit_card'
}
