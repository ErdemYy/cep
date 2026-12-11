/**
 * Sentetik veriyle performans ölçümü (100 / 1.000 / 10.000 işlem). Değerler bu makinede Node üzerinde ölçülür;
 * telefon tarayıcısında süreler farklıdır. Sonuçlar docs/reports/evidence/final-release/performance.json dosyasına yazılır.
 */
import { describe, expect, it } from 'vitest'
import { mkdirSync, writeFileSync } from 'node:fs'
import { accountBalances } from '../../src/domain/ledger'
import { categoryBreakdown, flowSummary, netWorth, budgetStatus, insights, monthlyComparison } from '../../src/domain/statistics'
import { buildRateTable } from '../../src/domain/currency'
import { cardOverview } from '../../src/domain/cards'
import { account, card } from './fixtures'
import type { Transaction } from '../../src/domain/types'
import { addDays } from '../../src/domain/dates'
import { builtinCategories } from '../../src/domain/catalog'

function synth(n: number): Transaction[] {
  const out: Transaction[] = []
  let s = 42
  const r = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
  const cats = ['exp-groceries', 'exp-food', 'exp-transport', 'exp-bills', 'exp-shopping']
  for (let i = 0; i < n; i++) {
    const kind = i % 12 === 0 ? 'income' : 'expense'
    out.push({ id: `p${i}`, kind, date: addDays('2026-12-10', -Math.floor(r() * 365)), amountMinor: 100 + Math.floor(r() * 500_000), currency: 'TRY', accountId: i % 3 === 0 ? 'k' : 'a', categoryId: kind === 'income' ? 'inc-salary' : cats[i % cats.length], title: 'x', createdAt: '', updatedAt: '' } as Transaction)
  }
  return out
}

describe('performans', () => {
  it('100 / 1.000 / 10.000 işlem', () => {
    const results: Record<string, Record<string, number>> = {}
    const accounts = [account({ id: 'a', openingBalanceMinor: 1_000_000_00 }), card('k', 10_000_000, 10, 20)]
    const rates = buildRateTable([])
    for (const n of [100, 1_000, 10_000]) {
      const txs = synth(n)
      const t = (fn: () => unknown) => { const s = performance.now(); for (let i = 0; i < 5; i++) fn(); return +((performance.now() - s) / 5).toFixed(2) }
      results[n] = {
        balances: t(() => accountBalances(accounts, txs, '2026-12-10')),
        monthFlow: t(() => flowSummary(txs, { from: '2026-12-01', to: '2026-12-10' }, 'TRY', rates)),
        categoryBreakdownYear: t(() => categoryBreakdown(txs, { from: '2026-01-01', to: '2026-12-10' }, 'TRY', rates)),
        netWorth: t(() => netWorth({ accounts, transactions: txs, assets: [], debts: [], asOf: '2026-12-10', currency: 'TRY', rates })),
        cardOverview: t(() => cardOverview(accounts[1]!, txs, '2026-12-10')),
        monthlyComparison12: t(() => monthlyComparison(txs, '2026-12', 12, 'TRY', rates)),
        budgetAndInsights: t(() => insights({ transactions: txs, categories: builtinCategories(), today: '2026-12-10', currency: 'TRY', rates, budget: budgetStatus({ id: 'b', month: '2026-12', currency: 'TRY', totalLimitMinor: 1_000_000, plannedIncomeMinor: null, categoryLimits: [{ categoryId: 'exp-food', limitMinor: 10_000 }], createdAt: '', updatedAt: '' }, txs, rates) })),
      }
    }
    mkdirSync('docs/reports/evidence/final-release', { recursive: true })
    writeFileSync('docs/reports/evidence/final-release/performance.json', JSON.stringify({ measuredAt: new Date().toISOString(), environment: `Node ${process.version} (${process.platform})`, unit: 'ms (5 tekrar ortalaması)', results }, null, 2))
    // 10.000 işlemde temel hesaplamalar 250 ms'nin altında kalmalı
    expect(results[10000]!.balances).toBeLessThan(250)
    expect(results[10000]!.netWorth).toBeLessThan(250)
  })
})
