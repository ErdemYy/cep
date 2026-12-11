/**
 * İstatistik motoru. Bütün ekranlar gelir, gider ve net varlığı yalnızca bu modül üzerinden hesaplar.
 * Gelir/gider, ledger.flow kuralına bağlıdır: transfer, kart ödemesi, borç hareketleri ve düzeltmeler nötrdür.
 */
import type { Account, Asset, Budget, Category, Debt, ID, Transaction } from './types'
import { flow, accountBalances } from './ledger'
import { convertMinor, convertedTotal, type ConvertedTotal, type RateTable } from './currency'
import { addDays, diffDays, eachDay, monthEnd, monthKey, monthStart, parts, shiftMonth, type ISODate, type MonthKey } from './dates'
import { percentOf, type CurrencyCode } from './money'
import { debtSummary } from './debts'

export interface Range { from: ISODate; to: ISODate }

export interface FlowSummary {
  currency: CurrencyCode
  income: number
  expense: number
  net: number
  /** Kur eksikliği nedeniyle dışarıda kalan işlem sayısı */
  unconverted: number
}

function inRangeTx(tx: Transaction, r: Range) { return tx.date >= r.from && tx.date <= r.to }

export function flowSummary(transactions: Transaction[], range: Range, currency: CurrencyCode, rates: RateTable): FlowSummary {
  let income = 0
  let expense = 0
  let unconverted = 0
  for (const tx of transactions) {
    if (!inRangeTx(tx, range)) continue
    const f = flow(tx)
    if (f.income === 0 && f.expense === 0) continue
    const i = convertMinor(f.income, tx.currency, currency, rates)
    const e = convertMinor(f.expense, tx.currency, currency, rates)
    if (i === null || e === null) { unconverted++; continue }
    income += i
    expense += e
  }
  return { currency, income, expense, net: income - expense, unconverted }
}

export interface CategorySlice { categoryId: ID | 'uncategorized'; amount: number; percent: number }

export function categoryBreakdown(transactions: Transaction[], range: Range, currency: CurrencyCode, rates: RateTable, kind: 'expense' | 'income' = 'expense'): { total: number; slices: CategorySlice[]; unconverted: number } {
  const sums = new Map<string, number>()
  let unconverted = 0
  for (const tx of transactions) {
    if (!inRangeTx(tx, range)) continue
    const f = flow(tx)
    const v = kind === 'expense' ? f.expense : f.income
    if (v === 0) continue
    const c = convertMinor(v, tx.currency, currency, rates)
    if (c === null) { unconverted++; continue }
    const key = tx.categoryId ?? 'uncategorized'
    sums.set(key, (sums.get(key) ?? 0) + c)
  }
  const positive = [...sums.entries()].filter(([, v]) => v > 0)
  const total = positive.reduce((s, [, v]) => s + v, 0)
  const slices = positive
    .map(([categoryId, amount]) => ({ categoryId, amount, percent: percentOf(amount, total) ?? 0 }))
    .sort((a, b) => b.amount - a.amount)
  return { total, slices, unconverted }
}

export function dailySeries(transactions: Transaction[], range: Range, currency: CurrencyCode, rates: RateTable, kind: 'expense' | 'income' = 'expense'): { date: ISODate; value: number }[] {
  const days = eachDay(range.from, range.to)
  const map = new Map(days.map(d => [d, 0]))
  for (const tx of transactions) {
    if (!map.has(tx.date)) continue
    const f = flow(tx)
    const v = kind === 'expense' ? f.expense : f.income
    if (v === 0) continue
    const c = convertMinor(v, tx.currency, currency, rates)
    if (c !== null) map.set(tx.date, (map.get(tx.date) ?? 0) + c)
  }
  return days.map(date => ({ date, value: map.get(date) ?? 0 }))
}

export function cumulative(series: { date: ISODate; value: number }[]): { date: ISODate; value: number }[] {
  let acc = 0
  return series.map(p => ({ date: p.date, value: (acc += p.value) }))
}

export function monthlyComparison(transactions: Transaction[], endMonth: MonthKey, months: number, currency: CurrencyCode, rates: RateTable): { month: MonthKey; income: number; expense: number }[] {
  const out: { month: MonthKey; income: number; expense: number }[] = []
  for (let i = months - 1; i >= 0; i--) {
    const m = shiftMonth(endMonth, -i)
    const s = flowSummary(transactions, { from: monthStart(m), to: monthEnd(m) }, currency, rates)
    out.push({ month: m, income: s.income, expense: s.expense })
  }
  return out
}

export interface NetWorth {
  currency: CurrencyCode
  assets: ConvertedTotal
  liabilities: ConvertedTotal
  net: number
  complete: boolean
  cash: ConvertedTotal
  cardDebt: ConvertedTotal
  receivables: ConvertedTotal
  manualAssets: ConvertedTotal
  borrowed: ConvertedTotal
}

/**
 * Net varlık = toplam varlıklar − toplam yükümlülükler.
 * Varlıklar: varlık hesapları + manuel varlık değerleri + açık alacaklar (+ fazla ödenmiş kart bakiyesi).
 * Yükümlülükler: kart borçları + açık borçlar. Kart limiti ve hedef ayırmaları hiçbir tarafa eklenmez.
 */
export function netWorth(input: { accounts: Account[]; transactions: Transaction[]; assets: Asset[]; debts: Debt[]; asOf: ISODate; currency: CurrencyCode; rates: RateTable }): NetWorth {
  const { accounts, transactions, assets, debts, asOf, currency, rates } = input
  const balances = accountBalances(accounts, transactions, asOf)
  const cash: { minor: number; currency: CurrencyCode }[] = []
  const cardDebt: { minor: number; currency: CurrencyCode }[] = []
  const cardCredit: { minor: number; currency: CurrencyCode }[] = []
  for (const a of accounts) {
    if (a.openingDate > asOf) continue
    const b = balances.get(a.id) ?? 0
    if (a.kind === 'credit_card') {
      if (b < 0) cardDebt.push({ minor: -b, currency: a.currency })
      else cardCredit.push({ minor: b, currency: a.currency })
    } else cash.push({ minor: b, currency: a.currency })
  }
  const manual = assets.filter(a => !a.archived && a.valuationDate <= asOf).map(a => ({ minor: a.valueMinor, currency: a.currency }))
  const recv: { minor: number; currency: CurrencyCode }[] = []
  const borrowed: { minor: number; currency: CurrencyCode }[] = []
  for (const d of debts) {
    if (d.date > asOf) continue
    const s = debtSummary(d, transactions, asOf)
    if (s.outstandingMinor === 0) continue
    ;(d.direction === 'lent' ? recv : borrowed).push({ minor: s.outstandingMinor, currency: d.currency })
  }
  const cashT = convertedTotal([...cash, ...cardCredit], currency, rates)
  const manualT = convertedTotal(manual, currency, rates)
  const recvT = convertedTotal(recv, currency, rates)
  const cardT = convertedTotal(cardDebt, currency, rates)
  const borrowedT = convertedTotal(borrowed, currency, rates)
  const assetsT = convertedTotal([...cash, ...cardCredit, ...manual, ...recv], currency, rates)
  const liabT = convertedTotal([...cardDebt, ...borrowed], currency, rates)
  return {
    currency,
    assets: assetsT,
    liabilities: liabT,
    net: assetsT.total - liabT.total,
    complete: assetsT.complete && liabT.complete,
    cash: cashT,
    cardDebt: cardT,
    receivables: recvT,
    manualAssets: manualT,
    borrowed: borrowedT,
  }
}

/** Ay sonu net varlık serisi (manuel varlıklar değerleme tarihine göre dahil edilir). Kayıt olmayan aylar üretilmez. */
export function netWorthHistory(input: Omit<Parameters<typeof netWorth>[0], 'asOf'> & { months: number; today: ISODate }): { date: ISODate; value: number; complete: boolean }[] {
  const { months, today, ...rest } = input
  const firstDate = [
    ...rest.accounts.map(a => a.openingDate),
    ...rest.transactions.map(t => t.date),
  ].sort()[0]
  if (!firstDate) return []
  const out: { date: ISODate; value: number; complete: boolean }[] = []
  for (let i = months - 1; i >= 0; i--) {
    const m = shiftMonth(monthKey(today), -i)
    const end = i === 0 ? today : monthEnd(m)
    if (end < firstDate) continue
    const nw = netWorth({ ...rest, asOf: end })
    out.push({ date: end, value: nw.net, complete: nw.complete })
  }
  return out
}

export interface BudgetLine { categoryId: ID; limit: number; spent: number; remaining: number; percent: number | null }
export interface BudgetStatus {
  budget: Budget
  spentTotal: number
  totalLimit: number | null
  remainingTotal: number | null
  percentTotal: number | null
  lines: BudgetLine[]
  categoryLimitSum: number
  categoryLimitsExceedTotal: boolean
  unconverted: number
  income: number
}

export function budgetStatus(budget: Budget, transactions: Transaction[], rates: RateTable): BudgetStatus {
  const range = { from: monthStart(budget.month), to: monthEnd(budget.month) }
  const breakdown = categoryBreakdown(transactions, range, budget.currency, rates)
  const flowS = flowSummary(transactions, range, budget.currency, rates)
  const spentBy = new Map(breakdown.slices.map(s => [s.categoryId, s.amount]))
  // İade ağırlıklı kategoriler negatif olabilir; bütçe satırında sıfırın altına inmez.
  const lines = budget.categoryLimits.map(l => {
    const spent = spentBy.get(l.categoryId) ?? 0
    return { categoryId: l.categoryId, limit: l.limitMinor, spent, remaining: l.limitMinor - spent, percent: percentOf(spent, l.limitMinor) }
  })
  const sum = budget.categoryLimits.reduce((s, l) => s + l.limitMinor, 0)
  const spentTotal = flowS.expense
  return {
    budget,
    spentTotal,
    totalLimit: budget.totalLimitMinor,
    remainingTotal: budget.totalLimitMinor === null ? null : budget.totalLimitMinor - spentTotal,
    percentTotal: budget.totalLimitMinor === null ? null : percentOf(spentTotal, budget.totalLimitMinor),
    lines,
    categoryLimitSum: sum,
    categoryLimitsExceedTotal: budget.totalLimitMinor !== null && sum > budget.totalLimitMinor,
    unconverted: breakdown.unconverted + flowS.unconverted,
    income: flowS.income,
  }
}

export type PeriodPreset = 'week' | 'month' | 'year'
export function presetRange(preset: PeriodPreset, anchor: ISODate): Range {
  const { y } = parts(anchor)
  if (preset === 'week') {
    const dow = (new Date(Date.UTC(y, parts(anchor).m - 1, parts(anchor).d)).getUTCDay() + 6) % 7
    const from = addDays(anchor, -dow)
    return { from, to: addDays(from, 6) }
  }
  if (preset === 'month') return { from: monthStart(monthKey(anchor)), to: monthEnd(monthKey(anchor)) }
  return { from: `${y}-01-01`, to: `${y}-12-31` }
}

export function rangeDays(r: Range): number {
  return diffDays(r.to, r.from) + 1
}

export interface Insight { id: string; text: string; tone: 'neutral' | 'positive' | 'attention' }

/**
 * Deterministik içgörüler. Devam eden ay, önceki ayın aynı gün aralığıyla karşılaştırılır.
 * Önceki dönem sıfırsa yüzde değişim üretilmez.
 */
export function insights(input: { transactions: Transaction[]; categories: Category[]; today: ISODate; currency: CurrencyCode; rates: RateTable; budget?: BudgetStatus | null }): Insight[] {
  const { transactions, categories, today, currency, rates } = input
  const out: Insight[] = []
  const name = (id: string) => categories.find(c => c.id === id)?.name ?? 'Kategorisiz'
  const cur = { from: monthStart(monthKey(today)), to: today }
  const day = parts(today).d
  const prevKey = shiftMonth(monthKey(today), -1)
  const prevEndDay = Math.min(day, parts(monthEnd(prevKey)).d)
  const prev = { from: monthStart(prevKey), to: `${prevKey}-${String(prevEndDay).padStart(2, '0')}` }
  const curB = categoryBreakdown(transactions, cur, currency, rates)
  const prevB = categoryBreakdown(transactions, prev, currency, rates)
  if (curB.total > 0) {
    const top = curB.slices[0]
    if (top) out.push({ id: 'top', text: `Bu ay en yüksek harcama kategorin ${name(top.categoryId)} oldu (%${top.percent.toLocaleString('tr-TR')}).`, tone: 'neutral' })
    if (prevB.total > 0) {
      const change = percentOf(curB.total - prevB.total, prevB.total)
      if (change !== null && Math.abs(change) >= 1) {
        out.push({ id: 'total-change', text: `Ayın ilk ${day} gününde harcamaların, geçen ayın aynı dönemine göre %${Math.abs(change).toLocaleString('tr-TR')} ${change > 0 ? 'arttı' : 'azaldı'}.`, tone: change > 0 ? 'attention' : 'positive' })
      }
      for (const slice of curB.slices.slice(0, 3)) {
        const p = prevB.slices.find(s => s.categoryId === slice.categoryId)
        if (!p || p.amount <= 0) continue
        const ch = percentOf(slice.amount - p.amount, p.amount)
        if (ch !== null && Math.abs(ch) >= 10) out.push({ id: `cat-${slice.categoryId}`, text: `${name(slice.categoryId)} harcaman geçen ayın aynı dönemine göre %${Math.abs(ch).toLocaleString('tr-TR')} ${ch > 0 ? 'arttı' : 'azaldı'}.`, tone: ch > 0 ? 'attention' : 'positive' })
      }
    }
    const subCat = categories.find(c => c.id === 'exp-subscriptions')
    const subs = subCat ? curB.slices.find(s => s.categoryId === subCat.id) : undefined
    if (subs && subs.percent > 0) out.push({ id: 'subs', text: `Abonelikler bu ayki gerçekleşmiş giderlerinin %${subs.percent.toLocaleString('tr-TR')}'ini oluşturuyor.`, tone: 'neutral' })
  }
  if (input.budget) {
    for (const line of input.budget.lines) {
      if (line.percent !== null && line.percent >= 75) out.push({ id: `budget-${line.categoryId}`, text: `${name(line.categoryId)} bütçenin %${line.percent.toLocaleString('tr-TR')}'ini kullandın.`, tone: line.percent > 100 ? 'attention' : 'neutral' })
    }
  }
  return out.slice(0, 5)
}
