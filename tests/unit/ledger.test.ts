import { describe, expect, it } from 'vitest'
import { account, card, tx } from './fixtures'
import { accountBalances, journal, flow, validateTransaction } from '../../src/domain/ledger'
import { flowSummary, netWorth, categoryBreakdown, budgetStatus, insights } from '../../src/domain/statistics'
import { buildRateTable, convertMinor } from '../../src/domain/currency'
import { cardOverview, cycleFor, statementSummary, dueDateFor, closingOnOrAfter } from '../../src/domain/cards'
import { installmentSchedule, installmentTransactions, installmentProgress } from '../../src/domain/installments'
import { debtSummary } from '../../src/domain/debts'
import { goalProgress, overAllocation } from '../../src/domain/goals'
import type { Debt, Goal, InstallmentPlan, Transaction } from '../../src/domain/types'
import type { CurrencyCode } from '../../src/domain/money'

const NO_RATES = buildRateTable([])
const asOf = '2026-01-31'
const range = { from: '2026-01-01', to: '2026-01-31' }
const nw = (accounts: ReturnType<typeof account>[], transactions: Transaction[], extra: { debts?: Debt[] } = {}) =>
  netWorth({ accounts, transactions, assets: [], debts: extra.debts ?? [], asOf, currency: 'TRY', rates: NO_RATES })

function balancedPerCurrency(t: Transaction, toCurrency?: CurrencyCode) {
  const sums = new Map<string, number>()
  for (const l of journal(t, toCurrency)) sums.set(l.currency, (sums.get(l.currency) ?? 0) + l.delta)
  return [...sums.values()].every(v => v === 0)
}

describe('kayıt motoru', () => {
  const bank = account({ id: 'bank', openingBalanceMinor: 1_000_000 })
  const cash = account({ id: 'cash', kind: 'cash' })

  it('açılış bakiyesi gelir sayılmaz', () => {
    const s = flowSummary([], range, 'TRY', NO_RATES)
    expect(s.income).toBe(0)
    expect(accountBalances([bank], [], asOf).get('bank')).toBe(1_000_000)
    expect(nw([bank], []).net).toBe(1_000_000)
  })

  it('gelir ve gider bakiyeyi ve akışı doğru etkiler', () => {
    const ts = [tx('income', 500_000, 'bank'), tx('expense', 120_050, 'bank', { categoryId: 'exp-food' })]
    expect(accountBalances([bank], ts, asOf).get('bank')).toBe(1_379_950)
    const s = flowSummary(ts, range, 'TRY', NO_RATES)
    expect([s.income, s.expense, s.net]).toEqual([500_000, 120_050, 379_950])
  })

  it('hesaplar arası transfer toplam varlığı değiştirmez ve gelir/gider değildir', () => {
    const before = nw([bank, cash], []).net
    const t = tx('transfer', 100_000, 'bank', { toAccountId: 'cash' })
    const after = nw([bank, cash], [t])
    expect(after.net).toBe(before)
    const b = accountBalances([bank, cash], [t], asOf)
    expect([b.get('bank'), b.get('cash')]).toEqual([900_000, 100_000])
    expect(flow(t)).toEqual({ income: 0, expense: 0 })
    expect(balancedPerCurrency(t)).toBe(true)
  })

  it('transfer düzenlenince/silinince iki hesap tutarlı kalır', () => {
    const t = tx('transfer', 100_000, 'bank', { toAccountId: 'cash' })
    const edited = { ...t, amountMinor: 250_000 }
    const b = accountBalances([bank, cash], [edited], asOf)
    expect([b.get('bank'), b.get('cash')]).toEqual([750_000, 250_000])
    const deleted = accountBalances([bank, cash], [], asOf)
    expect([deleted.get('bank'), deleted.get('cash')]).toEqual([1_000_000, 0])
  })

  it('transfer ücreti ayrı gider kaydıdır', () => {
    const ts = [tx('transfer', 100_000, 'bank', { toAccountId: 'cash' }), tx('expense', 500, 'bank', { categoryId: 'exp-fees' })]
    expect(flowSummary(ts, range, 'TRY', NO_RATES).expense).toBe(500)
    expect(nw([bank, cash], ts).net).toBe(1_000_000 - 500)
  })

  it('bakiye düzeltmesi ayrı türdür ve gelir/gider akışına girmez', () => {
    const ts = [tx('adjustment', 2_500, 'bank', { adjustSign: -1 })]
    expect(accountBalances([bank], ts, asOf).get('bank')).toBe(997_500)
    expect(flowSummary(ts, range, 'TRY', NO_RATES).expense).toBe(0)
    expect(balancedPerCurrency(ts[0]!)).toBe(true)
  })

  it('her işlem türü dengeli yevmiye üretir', () => {
    const kinds = [
      tx('income', 1, 'bank'), tx('expense', 1, 'bank'), tx('refund', 1, 'bank'), tx('adjustment', 1, 'bank', { adjustSign: 1 }),
      tx('transfer', 1, 'bank', { toAccountId: 'cash' }), tx('card_payment', 1, 'bank', { toAccountId: 'c' }),
      tx('debt_borrow', 1, 'bank', { debtId: 'd' }), tx('debt_repay', 1, 'bank', { debtId: 'd' }),
      tx('loan_give', 1, 'bank', { debtId: 'd' }), tx('loan_collect', 1, 'bank', { debtId: 'd' }),
    ]
    for (const t of kinds) expect(balancedPerCurrency(t), t.kind).toBe(true)
  })

  it('geçersiz işlemleri reddeder', () => {
    expect(validateTransaction(tx('expense', 0, 'bank'))).not.toBeNull()
    expect(validateTransaction(tx('expense', -5, 'bank'))).not.toBeNull()
    expect(validateTransaction(tx('expense', 1.5, 'bank'))).not.toBeNull()
    expect(validateTransaction(tx('expense', Number.NaN, 'bank'))).not.toBeNull()
    expect(validateTransaction(tx('transfer', 5, 'bank', { toAccountId: 'bank' }))).not.toBeNull()
    expect(validateTransaction(tx('debt_repay', 5, 'bank'))).not.toBeNull()
    expect(validateTransaction(tx('income', 5, 'bank'))).toBeNull()
  })

  it('gelecek tarihli kayıtlar bugünkü bakiyeye girmez', () => {
    const ts = [tx('expense', 100, 'bank', { date: '2026-03-01' })]
    expect(accountBalances([bank], ts, asOf).get('bank')).toBe(1_000_000)
  })
})

describe('kredi kartı', () => {
  const bank = account({ id: 'bank', openingBalanceMinor: 2_000_000 })
  const cc = card('cc', 5_000_000, 15, 25)

  it('kart ödemesi harcamayı ikinci kez gider saymaz', () => {
    const spend = tx('expense', 300_000, 'cc', { date: '2026-01-05', categoryId: 'exp-shopping' })
    const pay = tx('card_payment', 300_000, 'bank', { date: '2026-01-20', toAccountId: 'cc' })
    const s = flowSummary([spend, pay], range, 'TRY', NO_RATES)
    expect(s.expense).toBe(300_000)
    const b = accountBalances([bank, cc], [spend, pay], asOf)
    expect(b.get('cc')).toBe(0)
    expect(b.get('bank')).toBe(1_700_000)
    expect(nw([bank, cc], [spend, pay]).net).toBe(1_700_000)
  })

  it('kısmi ödeme borcu azaltır', () => {
    const ts = [tx('expense', 300_000, 'cc', { date: '2026-01-05' }), tx('card_payment', 100_000, 'bank', { date: '2026-01-20', toAccountId: 'cc' })]
    expect(cardOverview(cc, ts, asOf).debtMinor).toBe(200_000)
    expect(nw([bank, cc], ts).liabilities.total).toBe(200_000)
  })

  it('kart limiti varlık değildir; açılış borcu dönem harcaması değildir', () => {
    const withDebt = card('cc2', 5_000_000, 15, 25, 150_000)
    const r = nw([withDebt], [])
    expect(r.assets.total).toBe(0)
    expect(r.net).toBe(-150_000)
    expect(flowSummary([], range, 'TRY', NO_RATES).expense).toBe(0)
    expect(cardOverview(withDebt, [], asOf).availableMinor).toBe(4_850_000)
  })

  it('iade kart borcunu ve kategori giderini azaltır', () => {
    const ts = [tx('expense', 100_000, 'cc', { categoryId: 'exp-shopping' }), tx('refund', 40_000, 'cc', { categoryId: 'exp-shopping' })]
    expect(cardOverview(cc, ts, asOf).debtMinor).toBe(60_000)
    expect(categoryBreakdown(ts, range, 'TRY', NO_RATES).total).toBe(60_000)
  })

  it('ekstre dönemleri kısa ayları doğru ele alır', () => {
    const c31 = card('c31', 1, 31, 10)
    expect(cycleFor(c31, '2026-02-10')).toMatchObject({ start: '2026-02-01', closing: '2026-02-28', due: '2026-03-10' })
    expect(cycleFor(c31, '2026-03-01')).toMatchObject({ start: '2026-03-01', closing: '2026-03-31', due: '2026-04-10' })
    expect(closingOnOrAfter('2024-02-29', 30)).toBe('2024-02-29')
    expect(dueDateFor('2026-12-15', 5)).toBe('2027-01-05')
    expect(dueDateFor('2026-01-05', 25)).toBe('2026-01-25')
  })

  it('ekstre durumları', () => {
    const spend = tx('expense', 100_000, 'cc', { date: '2026-01-10' })
    const cyc = cycleFor(cc, '2026-01-10') // 16 Ara – 15 Oca, son ödeme 25 Oca
    expect(statementSummary(cc, cyc, [spend], '2026-01-12').status).toBe('open')
    expect(statementSummary(cc, cyc, [spend], '2026-01-20').status).toBe('due')
    const part = tx('card_payment', 40_000, 'bank', { date: '2026-01-20', toAccountId: 'cc' })
    expect(statementSummary(cc, cyc, [spend, part], '2026-01-21').status).toBe('partial')
    expect(statementSummary(cc, cyc, [spend, part], '2026-01-26').status).toBe('overdue')
    const rest = tx('card_payment', 60_000, 'bank', { date: '2026-01-24', toAccountId: 'cc' })
    expect(statementSummary(cc, cyc, [spend, part, rest], '2026-01-26')).toMatchObject({ status: 'paid', remainingMinor: 0 })
  })
})

describe('taksit', () => {
  const cc = card('cc', 5_000_000, 15, 25)
  const plan: InstallmentPlan = { id: 'p', cardId: 'cc', name: 'Laptop', totalMinor: 1_000_000, currency: 'TRY', count: 3, firstDate: '2026-01-31', categoryId: 'exp-tech', createdAt: '', updatedAt: '' }

  it('₺10.000 / 3 taksit toplamı değişmez', () => {
    const s = installmentSchedule(plan)
    expect(s.map(l => l.amountMinor)).toEqual([333_334, 333_333, 333_333])
    expect(s.reduce((a, l) => a + l.amountMinor, 0)).toBe(1_000_000)
    expect(s.map(l => l.date)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31'])
  })

  it('alışveriş yalnızca taksitler üzerinden, dönemlere dağıtılarak gider yazılır', () => {
    const ts = installmentTransactions(plan, '', i => `i${i}`)
    expect(flowSummary(ts, range, 'TRY', NO_RATES).expense).toBe(333_334)
    expect(flowSummary(ts, { from: '2026-01-01', to: '2026-12-31' }, 'TRY', NO_RATES).expense).toBe(1_000_000)
    const o = cardOverview(cc, ts, asOf)
    expect(o.debtMinor).toBe(333_334)
    expect(o.futureInstallmentsMinor).toBe(666_666)
    expect(o.availableMinor).toBe(5_000_000 - 1_000_000)
    expect(installmentProgress(plan, ts, asOf)).toMatchObject({ paidCount: 1, remainingMinor: 666_666 })
  })
})

describe('borç ve alacak', () => {
  const bank = account({ id: 'bank', openingBalanceMinor: 100_000 })
  const borrowed: Debt = { id: 'd1', direction: 'borrowed', counterparty: 'A', principalMinor: 50_000, currency: 'TRY', date: '2026-01-02', accountId: 'bank', createdAt: '', updatedAt: '' }
  const lent: Debt = { id: 'd2', direction: 'lent', counterparty: 'B', principalMinor: 30_000, currency: 'TRY', date: '2026-01-02', accountId: 'bank', createdAt: '', updatedAt: '' }

  it('borç almak net varlığı yapay biçimde artırmaz ve gelir değildir', () => {
    const t = tx('debt_borrow', 50_000, 'bank', { debtId: 'd1', date: '2026-01-02' })
    expect(nw([bank], [t], { debts: [borrowed] }).net).toBe(100_000)
    expect(flowSummary([t], range, 'TRY', NO_RATES).income).toBe(0)
  })

  it('borç ödemesi gider değildir; kısmi ödeme ve kapanış', () => {
    const ts = [tx('debt_borrow', 50_000, 'bank', { debtId: 'd1', date: '2026-01-02' }), tx('debt_repay', 20_000, 'bank', { debtId: 'd1', date: '2026-01-10' })]
    expect(debtSummary(borrowed, ts, asOf)).toMatchObject({ outstandingMinor: 30_000, status: 'partial' })
    expect(flowSummary(ts, range, 'TRY', NO_RATES).expense).toBe(0)
    expect(nw([bank], ts, { debts: [borrowed] }).net).toBe(100_000)
    const done = [...ts, tx('debt_repay', 30_000, 'bank', { debtId: 'd1', date: '2026-01-15' })]
    expect(debtSummary(borrowed, done, asOf).status).toBe('settled')
  })

  it('alacak vermek gider değildir; tahsilat gelir değildir', () => {
    const ts = [tx('loan_give', 30_000, 'bank', { debtId: 'd2', date: '2026-01-02' }), tx('loan_collect', 10_000, 'bank', { debtId: 'd2', date: '2026-01-12' })]
    const s = flowSummary(ts, range, 'TRY', NO_RATES)
    expect([s.income, s.expense]).toEqual([0, 0])
    const r = nw([bank], ts, { debts: [lent] })
    expect(r.net).toBe(100_000)
    expect(r.receivables.total).toBe(20_000)
  })

  it('vadesi geçen borç gecikmiş görünür', () => {
    expect(debtSummary({ ...borrowed, dueDate: '2026-01-20' }, [], '2026-01-25').status).toBe('overdue')
  })
})

describe('birikim hedefleri', () => {
  const bank = account({ id: 'bank', openingBalanceMinor: 100_000 })
  const goal = (id: string, initial: number): Goal => ({ id, name: id, targetMinor: 200_000, currency: 'TRY', initialContributionMinor: initial, linkedAccountId: 'bank', icon: 'target', visualStyle: 'forest', status: 'active', createdAt: '', updatedAt: '' })

  it('hedefe ayrılan para toplam varlığı artırmaz', () => {
    const before = nw([bank], []).net
    const g = goalProgress(goal('g1', 60_000), [{ id: 'c', goalId: 'g1', amountMinor: 10_000, date: '2026-01-05', createdAt: '' }])
    expect(g.savedMinor).toBe(70_000)
    expect(g.percent).toBe(35)
    expect(nw([bank], []).net).toBe(before)
  })

  it('katkı geri alınabilir', () => {
    const g = goalProgress(goal('g1', 0), [{ id: 'a', goalId: 'g1', amountMinor: 10_000, date: '', createdAt: '' }, { id: 'b', goalId: 'g1', amountMinor: -4_000, date: '', createdAt: '' }])
    expect(g.savedMinor).toBe(6_000)
  })

  it('aşırı tahsis uyarısı', () => {
    const gs = [goalProgress(goal('g1', 70_000), []), goalProgress(goal('g2', 50_000), [])]
    const w = overAllocation(gs, [bank], new Map([['bank', 100_000]]))
    expect(w).toEqual([{ accountId: 'bank', allocatedMinor: 120_000, balanceMinor: 100_000, overMinor: 20_000 }])
  })
})

describe('çoklu para birimi', () => {
  const tryAcc = account({ id: 'try', openingBalanceMinor: 100_000 })
  const usd = account({ id: 'usd', currency: 'USD', kind: 'fx', openingBalanceMinor: 10_000 })

  it('kur yoksa doğrudan toplamaz ve eksik olarak işaretler', () => {
    const r = nw([tryAcc, usd], [])
    expect(r.complete).toBe(false)
    expect(r.assets.total).toBe(100_000)
    expect(r.assets.missing).toEqual({ USD: 10_000 })
  })

  it('manuel kur ile dönüştürür; ters kur ve çapraz kur', () => {
    const rates = buildRateTable([{ id: 'r', from: 'USD', to: 'TRY', rate: '34,5', date: '2026-01-01', source: 'manual', createdAt: '' }, { id: 'r2', from: 'EUR', to: 'USD', rate: '1.1', date: '2026-01-01', source: 'manual', createdAt: '' }])
    expect(convertMinor(10_000, 'USD', 'TRY', rates)).toBe(345_000)
    expect(convertMinor(345_000, 'TRY', 'USD', rates)).toBe(10_000)
    expect(convertMinor(10_000, 'EUR', 'TRY', rates)).toBe(379_500)
    const r = netWorth({ accounts: [tryAcc, usd], transactions: [], assets: [], debts: [], asOf, currency: 'TRY', rates })
    expect(r.complete).toBe(true)
    expect(r.net).toBe(445_000)
  })

  it('farklı para birimli transfer kaynak ve hedef tutarı korur', () => {
    const t = tx('transfer', 345_000, 'try', { toAccountId: 'usd', toAmountMinor: 10_000 })
    const b = accountBalances([account({ id: 'try', openingBalanceMinor: 345_000 }), usd], [t], asOf)
    expect([b.get('try'), b.get('usd')]).toEqual([0, 20_000])
    expect(balancedPerCurrency(t, 'USD')).toBe(true)
  })

  it('kuru olmayan döviz işlemleri akışa yanlış toplanmaz', () => {
    const s = flowSummary([tx('expense', 1000, 'usd', { currency: 'USD' })], range, 'TRY', NO_RATES)
    expect(s.expense).toBe(0)
    expect(s.unconverted).toBe(1)
  })
})

describe('bütçe ve içgörüler', () => {
  it('bütçe aşımı gizlenmez; kategori limitleri genel bütçeyi aşabilir', () => {
    const ts = [tx('expense', 120_000, 'bank', { categoryId: 'exp-food' })]
    const s = budgetStatus({ id: 'b', month: '2026-01', currency: 'TRY', totalLimitMinor: 100_000, plannedIncomeMinor: null, categoryLimits: [{ categoryId: 'exp-food', limitMinor: 80_000 }, { categoryId: 'exp-transport', limitMinor: 40_000 }], createdAt: '', updatedAt: '' }, ts, NO_RATES)
    expect(s.lines[0]).toMatchObject({ spent: 120_000, remaining: -40_000, percent: 150 })
    expect(s.remainingTotal).toBe(-20_000)
    expect(s.categoryLimitsExceedTotal).toBe(true)
  })

  it('önceki dönem sıfırsa yüzde değişim üretmez; eşit gün aralığı kullanır', () => {
    const cats = [{ id: 'exp-food', name: 'Yemek', kind: 'expense' as const, icon: '', builtin: true, archived: false, order: 0 }]
    const only = insights({ transactions: [tx('expense', 1000, 'b', { date: '2026-02-05', categoryId: 'exp-food' })], categories: cats, today: '2026-02-10', currency: 'TRY', rates: NO_RATES })
    expect(only.some(i => i.id === 'total-change')).toBe(false)
    const withPrev = insights({ transactions: [
      tx('expense', 1000, 'b', { date: '2026-02-05', categoryId: 'exp-food' }),
      tx('expense', 500, 'b', { date: '2026-01-05', categoryId: 'exp-food' }),
      tx('expense', 99_999, 'b', { date: '2026-01-25', categoryId: 'exp-food' }),
    ], categories: cats, today: '2026-02-10', currency: 'TRY', rates: NO_RATES })
    expect(withPrev.find(i => i.id === 'total-change')?.text).toContain('%100 arttı')
  })
})
