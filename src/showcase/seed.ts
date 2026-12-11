/**
 * TANITIM VERİSİ — yalnızca geliştirme ve `build:showcase` derlemesinde yüklenir (VITE_SHOWCASE=1).
 * Üretim derlemesinde bu modül paket grafiğine hiç girmez. Tüm isimler ve tutarlar uydurmadır;
 * gerçek kişi, banka veya kart bilgisi içermez. Belirlenimci (deterministic) üretilir.
 */
import {
  addGoalContribution, saveAccount, saveBudget, saveDebt, saveGoal, saveInstallmentPlan, saveProfile, saveRate, saveRecurringRule,
  saveSubscription, saveTransaction, saveAsset, recordDebtPayment, confirmOccurrence, wipeAllData, setStatementMinimum,
} from '../db/repo'
import { addDays, addMonths, make, monthKey, parts, shiftMonth, monthStart, type ISODate } from '../domain/dates'
import { cycleFor, shiftCycle } from '../domain/cards'
import type { Account, Transaction } from '../domain/types'
import { nowStamp } from '../lib/id'

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TL = (v: number) => Math.round(v * 100)

export async function seedShowcase(today: ISODate, options: { transactionsPerMonth?: number; months?: number } = {}) {
  const rand = rng(20261210)
  const months = options.months ?? 5
  const start = monthStart(shiftMonth(monthKey(today), -(months - 1)))
  const before = addDays(start, -1)
  await wipeAllData()
  await saveProfile({ name: 'Deniz', baseCurrency: 'TRY', onboarded: true, createdAt: nowStamp() })

  const acc = async (a: Omit<Account, 'createdAt' | 'updatedAt' | 'order'>) => { await saveAccount(a); return a }
  const main = await acc({ id: 'sc-main', name: 'Vadesiz Hesap', kind: 'checking', currency: 'TRY', openingBalanceMinor: TL(38_400), openingDate: before, icon: 'landmark', visualStyle: 'forest', archived: false })
  const cash = await acc({ id: 'sc-cash', name: 'Cüzdan', kind: 'cash', currency: 'TRY', openingBalanceMinor: TL(2_150), openingDate: before, icon: 'wallet', visualStyle: 'sage', archived: false })
  const save = await acc({ id: 'sc-save', name: 'Birikim Hesabı', kind: 'savings', currency: 'TRY', openingBalanceMinor: TL(96_000), openingDate: before, icon: 'piggy-bank', visualStyle: 'midnight', archived: false })
  const usd = await acc({ id: 'sc-usd', name: 'Dolar Hesabı', kind: 'fx', currency: 'USD', openingBalanceMinor: TL(1_850), openingDate: before, icon: 'coins', visualStyle: 'silver', archived: false })
  const card = await acc({ id: 'sc-card', name: 'Günlük Kart', kind: 'credit_card', currency: 'TRY', openingBalanceMinor: -TL(6_420), openingDate: before, icon: 'credit-card', visualStyle: 'obsidian', archived: false, card: { limitMinor: TL(85_000), statementDay: 8, dueDay: 18, last4: '4821' } })
  const card2 = await acc({ id: 'sc-card2', name: 'Alışveriş Kartı', kind: 'credit_card', currency: 'TRY', openingBalanceMinor: 0, openingDate: before, icon: 'credit-card', visualStyle: 'forest', archived: false, card: { limitMinor: TL(40_000), statementDay: 22, dueDay: 2 } })

  await saveRate({ id: 'sc-rate-usd', from: 'USD', to: 'TRY', rate: '34.85', date: addDays(today, -2) })
  await saveRate({ id: 'sc-rate-eur', from: 'EUR', to: 'TRY', rate: '36.70', date: addDays(today, -2) })

  let n = 0
  const tx = async (t: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (t.date > today) return
    const now = nowStamp()
    await saveTransaction({ ...t, id: `sc-tx-${++n}`, createdAt: now, updatedAt: now } as Transaction, 'create')
  }
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)]!

  const expenses: [string, string, number, number][] = [
    ['exp-groceries', 'Market alışverişi', 350, 1900], ['exp-food', 'Kafe', 90, 320], ['exp-food', 'Akşam yemeği', 420, 1600], ['exp-transport', 'Toplu taşıma', 40, 180],
    ['exp-transport', 'Yakıt', 900, 2400], ['exp-shopping', 'Giyim', 600, 3200], ['exp-health', 'Eczane', 120, 650], ['exp-entertainment', 'Sinema', 180, 520],
    ['exp-care', 'Kuaför', 300, 900], ['exp-house', 'Ev ihtiyaçları', 200, 1400], ['exp-tech', 'Aksesuar', 400, 1800], ['exp-gifts', 'Hediye', 350, 1500],
  ]
  const perMonth = options.transactionsPerMonth ?? 22
  for (let m = 0; m < months; m++) {
    const key = shiftMonth(monthKey(start), m)
    const day = (d: number) => make(Number(key.slice(0, 4)), Number(key.slice(5, 7)), d)
    await tx({ kind: 'income', date: day(1), amountMinor: TL(54_000), currency: 'TRY', accountId: main.id, categoryId: 'inc-salary', title: 'Maaş' })
    if (m % 2 === 1) await tx({ kind: 'income', date: day(14), amountMinor: TL(7_500 + Math.round(rand() * 4000)), currency: 'TRY', accountId: main.id, categoryId: 'inc-freelance', title: 'Freelance proje' })
    if (key !== monthKey(today)) await tx({ kind: 'expense', date: day(3), amountMinor: TL(17_500), currency: 'TRY', accountId: main.id, categoryId: 'exp-rent', title: 'Kira' })
    await tx({ kind: 'expense', date: day(10), amountMinor: TL(620 + Math.round(rand() * 380)), currency: 'TRY', accountId: main.id, categoryId: 'exp-bills', title: 'Elektrik faturası' })
    await tx({ kind: 'expense', date: day(12), amountMinor: TL(410 + Math.round(rand() * 120)), currency: 'TRY', accountId: main.id, categoryId: 'exp-bills', title: 'Doğalgaz faturası' })
    await tx({ kind: 'transfer', date: day(2), amountMinor: TL(8_000), currency: 'TRY', accountId: main.id, toAccountId: save.id, title: 'Birikime aktarım' })
    await tx({ kind: 'transfer', date: day(6), amountMinor: TL(2_500), currency: 'TRY', accountId: main.id, toAccountId: cash.id, title: 'Nakit çekim' })
    for (let i = 0; i < perMonth; i++) {
      const [cat, title, lo, hi] = pick(expenses)
      const d = day(1 + Math.floor(rand() * 28))
      const src = rand() < 0.55 ? card : rand() < 0.5 ? main : rand() < 0.7 ? cash : card2
      await tx({ kind: 'expense', date: d, amountMinor: TL(lo + Math.round(rand() * (hi - lo))), currency: 'TRY', accountId: src.id, categoryId: cat, title })
    }
    // Kart ödemesi: önceki ekstre için
    const cyc = shiftCycle(card as Account, cycleFor(card as Account, day(1)), -1)
    if (cyc.due <= today && m > 0) await tx({ kind: 'card_payment', date: addDays(cyc.due, -1), amountMinor: TL(9_000 + Math.round(rand() * 5000)), currency: 'TRY', accountId: main.id, toAccountId: card.id, title: 'Kart ödemesi', statementKey: cyc.key })
  }
  await tx({ kind: 'expense', date: addDays(today, -9), amountMinor: TL(240), currency: 'USD', accountId: usd.id, categoryId: 'exp-travel', title: 'Otel ön ödemesi' })
  await tx({ kind: 'refund', date: addDays(today, -4), amountMinor: TL(450), currency: 'TRY', accountId: card.id, categoryId: 'exp-shopping', title: 'İade: Giyim' })
  const minKey = shiftCycle(card as Account, cycleFor(card as Account, today), -1).key
  await setStatementMinimum(minKey, card.id, TL(4_200))

  await saveInstallmentPlan({ id: 'sc-inst-1', cardId: card.id, name: 'Dizüstü bilgisayar', totalMinor: TL(42_000), currency: 'TRY', count: 9, firstDate: addMonths(today, -3), categoryId: 'exp-tech' })
  await saveInstallmentPlan({ id: 'sc-inst-2', cardId: card2.id, name: 'Çamaşır makinesi', totalMinor: TL(18_600), currency: 'TRY', count: 6, firstDate: addMonths(today, -1), categoryId: 'exp-house' })

  const subs: [string, string, number, 'monthly' | 'yearly', number][] = [
    ['Spotify', 'music', 99, 'monthly', 4], ['Netflix', 'video', 229.99, 'monthly', 11], ['iCloud+', 'cloud', 39.99, 'monthly', 17], ['ChatGPT', 'ai', 680, 'monthly', 21],
    ['YouTube Premium', 'video', 79.99, 'monthly', 25], ['Spor salonu üyeliği', 'sport', 1450, 'monthly', 6], ['Ev interneti', 'internet', 549, 'monthly', 9], ['Adobe Creative Cloud', 'software', 4200, 'yearly', 15],
  ]
  for (const [i, [name, group, amount, period, d]] of subs.entries()) {
    const t = parts(today)
    let next = make(t.y, t.m, Math.min(d, 28))
    if (next <= today && i % 3 !== 0) next = addMonths(next, period === 'yearly' ? 12 : 1)
    await saveSubscription({ id: `sc-sub-${i}`, name, group, amountMinor: TL(amount), currency: 'TRY', recurrence: { period }, startDate: addMonths(next, -6), nextDate: next, anchorDay: parts(next).d, accountId: card.id, categoryId: 'exp-subscriptions', status: 'active' })
    if (period === 'monthly') for (let k = 1; k <= 3; k++) await tx({ kind: 'expense', date: addMonths(next, -k), amountMinor: TL(amount), currency: 'TRY', accountId: card.id, categoryId: 'exp-subscriptions', title: name, subscriptionId: `sc-sub-${i}` })
  }

  await saveRecurringRule({ id: 'sc-rule-salary', kind: 'income', name: 'Maaş', amountMinor: TL(54_000), currency: 'TRY', accountId: main.id, categoryId: 'inc-salary', recurrence: { period: 'monthly' }, startDate: addMonths(monthStart(monthKey(today)), 1), active: true })
  // Kira: bu ayki tekrar onaylanır (ayrıca elle kira işlemi üretilmez), sonraki aylar planlı kalır.
  await saveRecurringRule({ id: 'sc-rule-rent', kind: 'expense', name: 'Kira', amountMinor: TL(17_500), currency: 'TRY', accountId: main.id, categoryId: 'exp-rent', recurrence: { period: 'monthly' }, startDate: addDays(monthStart(monthKey(today)), 2), active: true })
  if (addDays(monthStart(monthKey(today)), 2) <= today) await confirmOccurrence('sc-rule-rent', addDays(monthStart(monthKey(today)), 2))

  await saveBudget({ id: 'sc-budget', month: monthKey(today), currency: 'TRY', totalLimitMinor: TL(42_000), plannedIncomeMinor: TL(58_000), categoryLimits: [
    { categoryId: 'exp-groceries', limitMinor: TL(9_000) }, { categoryId: 'exp-food', limitMinor: TL(5_000) }, { categoryId: 'exp-transport', limitMinor: TL(4_000) },
    { categoryId: 'exp-shopping', limitMinor: TL(5_500) }, { categoryId: 'exp-entertainment', limitMinor: TL(2_000) }, { categoryId: 'exp-bills', limitMinor: TL(2_500) },
  ] })

  await saveGoal({ id: 'sc-goal-1', name: 'Yaz tatili', targetMinor: TL(60_000), currency: 'TRY', initialContributionMinor: TL(22_000), targetDate: addMonths(today, 6), linkedAccountId: save.id, icon: 'plane', visualStyle: 'forest', status: 'active' })
  await saveGoal({ id: 'sc-goal-2', name: 'Acil durum fonu', targetMinor: TL(120_000), currency: 'TRY', initialContributionMinor: TL(48_000), linkedAccountId: save.id, icon: 'shield', visualStyle: 'midnight', status: 'active' })
  await saveGoal({ id: 'sc-goal-3', name: 'Yeni telefon', targetMinor: TL(45_000), currency: 'TRY', initialContributionMinor: TL(30_000), targetDate: addMonths(today, 3), icon: 'smartphone', visualStyle: 'sage', status: 'active' })
  for (let k = 3; k >= 1; k--) {
    await addGoalContribution({ id: `sc-gc-1-${k}`, goalId: 'sc-goal-1', amountMinor: TL(4_000), date: addMonths(today, -k) })
    await addGoalContribution({ id: `sc-gc-2-${k}`, goalId: 'sc-goal-2', amountMinor: TL(3_000), date: addMonths(today, -k) })
    await addGoalContribution({ id: `sc-gc-3-${k}`, goalId: 'sc-goal-3', amountMinor: TL(3_500), date: addMonths(today, -k) })
  }

  await saveDebt({ id: 'sc-debt-1', direction: 'lent', counterparty: 'Ayşe', principalMinor: TL(5_000), currency: 'TRY', date: addMonths(today, -2), dueDate: addDays(today, 20), accountId: main.id })
  await recordDebtPayment('sc-debt-1', main.id, TL(2_000), addDays(today, -15), 'sc-debt-pay-1')
  await saveDebt({ id: 'sc-debt-2', direction: 'borrowed', counterparty: 'Mert', principalMinor: TL(3_000), currency: 'TRY', date: addDays(today, -40), dueDate: addDays(today, 10) })

  await saveAsset({ id: 'sc-asset-gold', name: 'Gram altın', type: 'gold', quantity: '25', unit: 'gram', costMinor: TL(62_500), valueMinor: TL(74_750), currency: 'TRY', valuationDate: before, archived: false })
  await saveAsset({ id: 'sc-asset-fund', name: 'Para piyasası fonu', type: 'fund', quantity: '1200', unit: 'pay', costMinor: TL(30_000), valueMinor: TL(33_480), currency: 'TRY', valuationDate: before, archived: false })
  await saveAsset({ id: 'sc-asset-eur', name: 'Euro nakit', type: 'fx', quantity: '400', unit: 'EUR', costMinor: null, valueMinor: TL(400), currency: 'EUR', valuationDate: before, archived: false })
  return { transactions: n }
}
