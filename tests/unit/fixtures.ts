import type { Account, Transaction, TransactionKind } from '../../src/domain/types'
import type { CurrencyCode } from '../../src/domain/money'

let seq = 0
export const T = '2026-01-01T00:00:00.000Z'

export function account(partial: Partial<Account> & Pick<Account, 'id'>): Account {
  return {
    name: partial.id, kind: 'checking', currency: 'TRY', openingBalanceMinor: 0, openingDate: '2025-01-01', icon: 'wallet',
    visualStyle: 'forest', archived: false, order: 0, createdAt: T, updatedAt: T, ...partial,
  }
}

export function card(id: string, limitMinor = 5_000_000, statementDay = 15, dueDay = 25, opening = 0): Account {
  return account({ id, kind: 'credit_card', openingBalanceMinor: -opening, card: { limitMinor, statementDay, dueDay } })
}

export function tx(kind: TransactionKind, amountMinor: number, accountId: string, extra: Partial<Transaction> = {}): Transaction {
  seq++
  return {
    id: `t${seq}`, kind, date: '2026-01-10', amountMinor, currency: 'TRY' as CurrencyCode, accountId, title: kind,
    createdAt: T, updatedAt: T, ...extra,
  }
}
