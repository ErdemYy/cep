/**
 * Yazma servisleri. Her finansal yazma:
 *  1) motor kurallarıyla doğrulanır,
 *  2) sekmeler arası kilit altında,
 *  3) tek bir IndexedDB işlemi (atomik) içinde gerçekleşir.
 * Hata olursa işlem bütünüyle geri alınır; kullanıcı verisi kısmen yazılmaz.
 */
import { db } from './database'
import { withWriteLock } from './locks'
import { newId, nowStamp } from '../lib/id'
import { builtinCategories } from '../domain/catalog'
import { validateTransaction } from '../domain/ledger'
import { installmentTransactions } from '../domain/installments'
import { nextAfter, validateRecurrence } from '../domain/recurrence'
import { assertMinor, isCurrency } from '../domain/money'
import { isISODate, type ISODate, type MonthKey } from '../domain/dates'
import type {
  Account, Asset, Budget, Category, Debt, ExchangeRate, Goal, GoalContribution, InstallmentPlan, Preferences, Profile,
  RecurringRule, Subscription, Transaction,
} from '../domain/types'

export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

function fail(message: string): never {
  throw new ValidationError(message)
}

const write = <T>(tables: string[], fn: () => Promise<T>) => withWriteLock(() => db().transaction('rw', tables, fn))

const isConstraint = (e: unknown) => (e as Error)?.name === 'ConstraintError' || (e as { inner?: Error })?.inner?.name === 'ConstraintError'

// ---------------------------------------------------------------- profil & tercihler

export const DEFAULT_PREFERENCES: Preferences = {
  reminders: { subscription: true, card_due: true, installment: true, bill: true, debt: true, goal: false, backup: true },
  reminderLeadDays: 3,
  backupReminderDays: 30,
}

export async function getProfile(): Promise<Profile | undefined> {
  return (await db().meta.get('profile'))?.value as Profile | undefined
}

export async function saveProfile(profile: Profile) {
  if (profile.name.length > 60) fail('İsim en fazla 60 karakter olabilir.')
  if (!isCurrency(profile.baseCurrency)) fail('Para birimi geçersiz.')
  await write(['meta'], () => db().meta.put({ key: 'profile', value: profile }))
}

export async function getPreferences(): Promise<Preferences> {
  const v = (await db().meta.get('preferences'))?.value as Partial<Preferences> | undefined
  return { ...DEFAULT_PREFERENCES, ...v, reminders: { ...DEFAULT_PREFERENCES.reminders, ...(v?.reminders ?? {}) } }
}

export async function savePreferences(patch: Partial<Preferences>) {
  await write(['meta'], async () => {
    const current = await getPreferences()
    await db().meta.put({ key: 'preferences', value: { ...current, ...patch } })
  })
}

/** Hazır kategori kütüphanesini ekler (kullanıcı verisi değildir; eksik olanları tamamlar). */
export async function ensureLibrary() {
  await db().transaction('rw', ['categories'], async () => {
    const existing = new Set((await db().categories.toArray()).map(c => c.id))
    const missing = builtinCategories().filter(c => !existing.has(c.id))
    if (missing.length) await db().categories.bulkAdd(missing)
  })
}

// ---------------------------------------------------------------- hesaplar

function checkName(name: string, label = 'Ad') {
  const n = name.trim()
  if (!n) fail(`${label} boş olamaz.`)
  if (n.length > 60) fail(`${label} en fazla 60 karakter olabilir.`)
  return n
}

export type AccountInput = Omit<Account, 'createdAt' | 'updatedAt' | 'order'> & Partial<Pick<Account, 'order'>>

export async function saveAccount(input: AccountInput) {
  const name = checkName(input.name, 'Hesap adı')
  if (!isCurrency(input.currency)) fail('Para birimi geçersiz.')
  if (!isISODate(input.openingDate)) fail('Açılış tarihi geçersiz.')
  assertMinor(input.openingBalanceMinor, 'Açılış bakiyesi')
  if (input.kind === 'credit_card') {
    const c = input.card
    if (!c) fail('Kart bilgileri eksik.')
    assertMinor(c.limitMinor, 'Kart limiti')
    if (c.limitMinor < 0) fail('Limit negatif olamaz.')
    if (!Number.isInteger(c.statementDay) || c.statementDay < 1 || c.statementDay > 31) fail('Hesap kesim günü 1–31 olmalı.')
    if (!Number.isInteger(c.dueDay) || c.dueDay < 1 || c.dueDay > 31) fail('Son ödeme günü 1–31 olmalı.')
    if (c.last4 !== undefined && c.last4 !== '' && !/^\d{4}$/.test(c.last4)) fail('Yalnızca son 4 rakamı girin.')
    if (input.openingBalanceMinor > 0) fail('Kart açılış borcu negatif bakiye olarak tutulur.')
  } else if (input.card) {
    fail('Kart bilgisi yalnızca kredi kartı hesabında bulunur.')
  }
  const now = nowStamp()
  return write(['accounts'], async () => {
    const prev = await db().accounts.get(input.id)
    if (prev && prev.kind !== input.kind && (prev.kind === 'credit_card' || input.kind === 'credit_card')) fail('Hesap türü kredi kartına/karttan değiştirilemez.')
    const order = input.order ?? prev?.order ?? (await db().accounts.count())
    const record: Account = { ...input, name, order, createdAt: prev?.createdAt ?? now, updatedAt: now }
    if (record.card) {
      record.card = { ...record.card }
      if (!record.card.last4) delete record.card.last4
    } else delete record.card
    await db().accounts.put(record)
    return record
  })
}

export async function setAccountArchived(id: string, archived: boolean) {
  await write(['accounts'], () => db().accounts.update(id, { archived, updatedAt: nowStamp() }))
}

/** Hesap yalnızca hiç hareketi yoksa silinir; aksi hâlde arşivlenmesi önerilir (geçmiş korunur). */
export async function deleteAccount(id: string) {
  return write(['accounts', 'transactions', 'installmentPlans', 'subscriptions', 'recurringRules', 'goals', 'debts'], async () => {
    const used = (await db().transactions.where('accountId').equals(id).count()) + (await db().transactions.where('toAccountId').equals(id).count())
    if (used > 0) fail('Bu hesabın hareketleri var. Geçmişi korumak için hesabı arşivleyin.')
    if ((await db().installmentPlans.where('cardId').equals(id).count()) > 0) fail('Bu karta bağlı taksit planları var.')
    if ((await db().recurringRules.filter(r => r.accountId === id).count()) > 0) fail('Bu hesaba bağlı tekrarlayan işlemler var.')
    await db().subscriptions.filter(s => s.accountId === id).modify(s => { delete s.accountId })
    await db().goals.filter(g => g.linkedAccountId === id).modify(g => { delete g.linkedAccountId })
    await db().debts.filter(d => d.accountId === id).modify(d => { delete d.accountId })
    await db().accounts.delete(id)
  })
}

// ---------------------------------------------------------------- işlemler

async function checkTxRefs(tx: Transaction) {
  const err = validateTransaction(tx)
  if (err) fail(err)
  if (!isISODate(tx.date)) fail('Tarih geçersiz.')
  if (!isCurrency(tx.currency)) fail('Para birimi geçersiz.')
  if (!tx.title.trim()) fail('İşlem adı girin.')
  if (tx.title.length > 120) fail('İşlem adı çok uzun.')
  if ((tx.note?.length ?? 0) > 1000) fail('Not çok uzun.')
  const acc = await db().accounts.get(tx.accountId)
  if (!acc) fail('Hesap bulunamadı.')
  if (acc.currency !== tx.currency) fail('İşlem para birimi hesabın para birimiyle aynı olmalı.')
  if (tx.kind === 'income' && acc.kind === 'credit_card') fail('Kredi kartına gelir kaydedilemez; iade veya kart ödemesi kullanın.')
  if (tx.toAccountId) {
    const to = await db().accounts.get(tx.toAccountId)
    if (!to) fail('Hedef hesap bulunamadı.')
    if (tx.kind === 'card_payment' && to.kind !== 'credit_card') fail('Kart ödemesinin hedefi kredi kartı olmalı.')
    if (tx.kind === 'transfer' && to.kind === 'credit_card') fail('Karta yapılan ödemeyi "Kart ödemesi" olarak kaydedin.')
    if (to.currency !== tx.currency && !tx.toAmountMinor) fail('Farklı para birimleri arasında hedef tutarı girin.')
    if (to.currency === tx.currency && tx.toAmountMinor !== undefined && tx.toAmountMinor !== tx.amountMinor) fail('Aynı para biriminde hedef tutar farklı olamaz.')
  }
  if (tx.categoryId && !(await db().categories.get(tx.categoryId))) fail('Kategori bulunamadı.')
}

function clean<T extends object>(record: T): T {
  for (const key of Object.keys(record) as (keyof T)[]) if (record[key] === undefined || record[key] === '') delete record[key]
  return record
}

/**
 * İşlemi kaydeder. Kimlik form açılırken üretilir; aynı kimlikle ikinci "oluştur" çağrısı
 * yeni kayıt oluşturmaz (idempotent) — çift tıklama tek işlem üretir.
 */
export async function saveTransaction(tx: Transaction, mode: 'create' | 'update') {
  await checkTxRefs(tx)
  return write(['transactions', 'accounts', 'categories'], async () => {
    const prev = await db().transactions.get(tx.id)
    if (mode === 'create' && prev) return { duplicate: true as const, tx: prev }
    if (mode === 'update' && !prev) fail('Düzenlenen işlem bulunamadı.')
    if (prev?.installmentPlanId && (tx.amountMinor !== prev.amountMinor || tx.accountId !== prev.accountId || tx.date !== prev.date)) {
      fail('Taksit tutarı, tarihi ve kartı plan üzerinden düzenlenir.')
    }
    const now = nowStamp()
    const record: Transaction = clean({ ...tx, createdAt: prev?.createdAt ?? now, updatedAt: now })
    await db().transactions.put(record)
    return { duplicate: false as const, tx: record }
  })
}

export async function deleteTransaction(id: string) {
  return write(['transactions', 'media', 'recurringOccurrences', 'subscriptions'], async () => {
    const tx = await db().transactions.get(id)
    if (!tx) return
    if (tx.installmentPlanId) fail('Taksit işlemleri plan üzerinden silinir.')
    if (tx.debtId && (tx.kind === 'debt_borrow' || tx.kind === 'loan_give')) fail('Borç/alacak açılış kaydı, borç kaydı üzerinden silinir.')
    if (tx.receiptId) await db().media.delete(tx.receiptId)
    if (tx.occurrenceKey?.startsWith('rule:')) await db().recurringOccurrences.delete(tx.occurrenceKey)
    await db().transactions.delete(id)
  })
}

export async function attachReceipt(txId: string, mediaId: string | null) {
  return write(['transactions', 'media'], async () => {
    const tx = await db().transactions.get(txId)
    if (!tx) fail('İşlem bulunamadı.')
    if (tx.receiptId && tx.receiptId !== mediaId) await db().media.delete(tx.receiptId)
    await db().transactions.where('id').equals(txId).modify(t => {
      if (mediaId) t.receiptId = mediaId
      else delete t.receiptId
      t.updatedAt = nowStamp()
    })
  })
}

// ---------------------------------------------------------------- kategoriler

export async function saveCategory(cat: Category) {
  const name = checkName(cat.name, 'Kategori adı')
  await write(['categories'], async () => {
    const prev = await db().categories.get(cat.id)
    if (prev?.builtin) await db().categories.put({ ...prev, name, icon: cat.icon, archived: cat.archived })
    else await db().categories.put({ ...cat, name, builtin: false })
  })
}

/** Kategori silinmez, arşivlenir; isteğe bağlı olarak işlemleri başka kategoriye taşınır. İşlemler asla silinmez. */
export async function archiveCategory(id: string, moveTo?: string) {
  await write(['categories', 'transactions', 'budgets', 'subscriptions', 'recurringRules', 'installmentPlans'], async () => {
    if (moveTo) {
      const target = await db().categories.get(moveTo)
      const source = await db().categories.get(id)
      if (!target || target.archived) fail('Hedef kategori bulunamadı.')
      if (source && source.kind !== target.kind) fail('Kategori türleri aynı olmalı.')
      await db().transactions.where('categoryId').equals(id).modify({ categoryId: moveTo })
      await db().subscriptions.filter(s => s.categoryId === id).modify({ categoryId: moveTo })
      await db().recurringRules.filter(s => s.categoryId === id).modify({ categoryId: moveTo })
      await db().installmentPlans.filter(s => s.categoryId === id).modify({ categoryId: moveTo })
    }
    await db().categories.update(id, { archived: true })
  })
}

export async function restoreCategory(id: string) {
  await write(['categories'], () => db().categories.update(id, { archived: false }))
}

// ---------------------------------------------------------------- taksitler

export async function saveInstallmentPlan(plan: Omit<InstallmentPlan, 'createdAt' | 'updatedAt'>) {
  checkName(plan.name, 'Alışveriş adı')
  assertMinor(plan.totalMinor)
  if (plan.totalMinor <= 0) fail('Tutar sıfırdan büyük olmalı.')
  if (!Number.isInteger(plan.count) || plan.count < 2 || plan.count > 48) fail('Taksit sayısı 2–48 olmalı.')
  if (plan.totalMinor < plan.count) fail('Tutar taksit sayısına bölünemeyecek kadar küçük.')
  if (!isISODate(plan.firstDate)) fail('İlk taksit tarihi geçersiz.')
  return write(['installmentPlans', 'transactions', 'accounts', 'categories'], async () => {
    const cardAcc = await db().accounts.get(plan.cardId)
    if (!cardAcc || cardAcc.kind !== 'credit_card') fail('Kredi kartı seçin.')
    if (cardAcc.currency !== plan.currency) fail('Para birimi kartla aynı olmalı.')
    if (!(await db().categories.get(plan.categoryId))) fail('Kategori bulunamadı.')
    const prev = await db().installmentPlans.get(plan.id)
    const now = nowStamp()
    const record: InstallmentPlan = clean({ ...plan, name: plan.name.trim(), createdAt: prev?.createdAt ?? now, updatedAt: now })
    // Düzenlemede eski taksit işlemleri aynı atomik işlemde kaldırılıp yeniden üretilir.
    await db().transactions.where('installmentPlanId').equals(plan.id).delete()
    await db().installmentPlans.put(record)
    await db().transactions.bulkAdd(installmentTransactions(record, now, i => `${plan.id}-${i}`).map(clean))
    return record
  })
}

export async function deleteInstallmentPlan(id: string) {
  await write(['installmentPlans', 'transactions'], async () => {
    await db().transactions.where('installmentPlanId').equals(id).delete()
    await db().installmentPlans.delete(id)
  })
}

// ---------------------------------------------------------------- abonelikler

export async function saveSubscription(sub: Omit<Subscription, 'createdAt' | 'updatedAt'>) {
  checkName(sub.name, 'Abonelik adı')
  assertMinor(sub.amountMinor)
  if (sub.amountMinor <= 0) fail('Tutar girin.')
  const r = validateRecurrence(sub.recurrence)
  if (r) fail(r)
  if (!isISODate(sub.nextDate) || !isISODate(sub.startDate)) fail('Tarih geçersiz.')
  return write(['subscriptions', 'accounts'], async () => {
    if (sub.accountId) {
      const acc = await db().accounts.get(sub.accountId)
      if (!acc) fail('Hesap bulunamadı.')
      if (acc.currency !== sub.currency) fail('Abonelik para birimi seçilen hesapla aynı olmalı.')
    }
    const prev = await db().subscriptions.get(sub.id)
    const now = nowStamp()
    const record = clean({ ...sub, name: sub.name.trim(), createdAt: prev?.createdAt ?? now, updatedAt: now })
    await db().subscriptions.put(record)
    return record
  })
}

export async function setSubscriptionStatus(id: string, status: Subscription['status']) {
  await write(['subscriptions'], () => db().subscriptions.update(id, { status, updatedAt: nowStamp() }))
}

export async function deleteSubscription(id: string) {
  await write(['subscriptions', 'transactions'], async () => {
    await db().transactions.where('subscriptionId').equals(id).modify(t => { delete t.subscriptionId })
    await db().subscriptions.delete(id)
  })
}

/**
 * Abonelik ödemesini gerçekleşmiş olarak işaretler: gider işlemi oluşturur ve sonraki tarihi ilerletir.
 * occurrenceKey benzersiz indeksi, aynı dönemin iki sekmede iki kez kaydedilmesini engeller.
 */
export async function markSubscriptionPaid(id: string, accountId: string, date: ISODate, periodDate: ISODate) {
  try {
    return await write(['subscriptions', 'transactions', 'accounts', 'categories'], async () => {
      const sub = await db().subscriptions.get(id)
      if (!sub) fail('Abonelik bulunamadı.')
      if (sub.status !== 'active') fail('Yalnızca aktif abonelikler için ödeme kaydedilir.')
      const acc = await db().accounts.get(accountId)
      if (!acc) fail('Hesap bulunamadı.')
      if (acc.currency !== sub.currency) fail('Hesap para birimi abonelikle aynı olmalı.')
      if (!isISODate(date)) fail('Tarih geçersiz.')
      // Kullanıcının gördüğü dönem artık güncel değilse (başka sekme/ikinci dokunuş) yeni dönem ödenmez.
      if (sub.nextDate !== periodDate) return { duplicate: true as const }
      const key = `sub:${sub.id}:${periodDate}`
      if (await db().transactions.where('occurrenceKey').equals(key).count()) return { duplicate: true as const }
      const now = nowStamp()
      const tx: Transaction = {
        id: newId(), kind: 'expense', date, amountMinor: sub.amountMinor, currency: sub.currency, accountId, categoryId: sub.categoryId,
        title: sub.name, subscriptionId: sub.id, occurrenceKey: key, createdAt: now, updatedAt: now,
      }
      const err = validateTransaction(tx)
      if (err) fail(err)
      await db().transactions.add(tx)
      await db().subscriptions.update(sub.id, { nextDate: nextAfter(sub.nextDate, sub.recurrence, sub.anchorDay), updatedAt: now })
      return { duplicate: false as const, tx }
    })
  } catch (e) {
    if (isConstraint(e)) return { duplicate: true as const }
    throw e
  }
}

/** Ödenmeden geçen dönemi atlar (işlem oluşturmaz). */
export async function skipSubscriptionPeriod(id: string) {
  await write(['subscriptions'], async () => {
    const sub = await db().subscriptions.get(id)
    if (!sub) return
    await db().subscriptions.update(id, { nextDate: nextAfter(sub.nextDate, sub.recurrence, sub.anchorDay), updatedAt: nowStamp() })
  })
}

// ---------------------------------------------------------------- tekrarlayan işlemler

export async function saveRecurringRule(rule: Omit<RecurringRule, 'createdAt' | 'updatedAt'>) {
  checkName(rule.name)
  assertMinor(rule.amountMinor)
  if (rule.amountMinor <= 0) fail('Tutar girin.')
  const r = validateRecurrence(rule.recurrence)
  if (r) fail(r)
  if (!isISODate(rule.startDate) || (rule.endDate && !isISODate(rule.endDate))) fail('Tarih geçersiz.')
  if (rule.endDate && rule.endDate < rule.startDate) fail('Bitiş tarihi başlangıçtan önce olamaz.')
  return write(['recurringRules', 'accounts', 'categories'], async () => {
    const acc = await db().accounts.get(rule.accountId)
    if (!acc || acc.currency !== rule.currency) fail('Hesap ve para birimi uyumlu olmalı.')
    if (rule.kind === 'income' && acc.kind === 'credit_card') fail('Gelir kredi kartına kaydedilemez.')
    const prev = await db().recurringRules.get(rule.id)
    const now = nowStamp()
    // Kural değişikliği yalnızca gelecekteki bekleyen tekrarları etkiler; gerçekleşmiş işlemler değişmez.
    await db().recurringRules.put(clean({ ...rule, name: rule.name.trim(), createdAt: prev?.createdAt ?? now, updatedAt: now }))
  })
}

export async function deleteRecurringRule(id: string) {
  // Gerçekleşmiş işlemler korunur; yalnızca kural ve atlama işaretleri kaldırılır.
  await write(['recurringRules', 'recurringOccurrences', 'transactions'], async () => {
    await db().transactions.where('recurringRuleId').equals(id).modify(t => { delete t.recurringRuleId })
    await db().recurringOccurrences.where('ruleId').equals(id).delete()
    await db().recurringRules.delete(id)
  })
}

export async function confirmOccurrence(ruleId: string, date: ISODate, overrides: { amountMinor?: number; actualDate?: ISODate } = {}) {
  try {
    return await write(['recurringRules', 'recurringOccurrences', 'transactions', 'accounts', 'categories'], async () => {
      const rule = await db().recurringRules.get(ruleId)
      if (!rule) fail('Kural bulunamadı.')
      const key = `rule:${ruleId}:${date}`
      if (await db().recurringOccurrences.get(key)) return { duplicate: true as const }
      const now = nowStamp()
      const tx: Transaction = {
        id: newId(), kind: rule.kind, date: overrides.actualDate ?? date, amountMinor: overrides.amountMinor ?? rule.amountMinor, currency: rule.currency,
        accountId: rule.accountId, categoryId: rule.categoryId, title: rule.name, recurringRuleId: rule.id, occurrenceKey: key, createdAt: now, updatedAt: now,
      }
      const err = validateTransaction(tx)
      if (err) fail(err)
      await db().recurringOccurrences.add({ key, ruleId, date, status: 'done', transactionId: tx.id, createdAt: now })
      await db().transactions.add(tx)
      return { duplicate: false as const, tx }
    })
  } catch (e) {
    if (isConstraint(e)) return { duplicate: true as const }
    throw e
  }
}

export async function skipOccurrence(ruleId: string, date: ISODate) {
  await write(['recurringOccurrences'], async () => {
    const key = `rule:${ruleId}:${date}`
    if (!(await db().recurringOccurrences.get(key))) await db().recurringOccurrences.add({ key, ruleId, date, status: 'skipped', createdAt: nowStamp() })
  })
}

// ---------------------------------------------------------------- bütçeler

export async function saveBudget(b: Omit<Budget, 'createdAt' | 'updatedAt'>) {
  if (!/^\d{4}-\d{2}$/.test(b.month)) fail('Dönem geçersiz.')
  if (!isCurrency(b.currency)) fail('Para birimi geçersiz.')
  if (b.totalLimitMinor !== null) { assertMinor(b.totalLimitMinor); if (b.totalLimitMinor <= 0) fail('Genel bütçe sıfırdan büyük olmalı.') }
  if (b.plannedIncomeMinor !== null) { assertMinor(b.plannedIncomeMinor); if (b.plannedIncomeMinor < 0) fail('Planlanan gelir negatif olamaz.') }
  const seen = new Set<string>()
  for (const l of b.categoryLimits) {
    assertMinor(l.limitMinor)
    if (l.limitMinor <= 0) fail('Kategori limiti sıfırdan büyük olmalı.')
    if (seen.has(l.categoryId)) fail('Bir kategori iki kez eklenemez.')
    seen.add(l.categoryId)
  }
  return write(['budgets'], async () => {
    const existing = await db().budgets.where('month').equals(b.month).first()
    const now = nowStamp()
    const rec: Budget = { ...b, id: existing?.id ?? b.id, createdAt: existing?.createdAt ?? now, updatedAt: now }
    await db().budgets.put(rec)
    return rec
  })
}

/** Önceki ayın bütçesini yeni aya kopyalar; geçmiş ay kaydı değişmez. */
export async function copyBudget(fromMonth: MonthKey, toMonth: MonthKey) {
  return write(['budgets'], async () => {
    const src = await db().budgets.where('month').equals(fromMonth).first()
    if (!src) fail('Kopyalanacak bütçe bulunamadı.')
    if (await db().budgets.where('month').equals(toMonth).first()) fail('Bu ay için zaten bütçe var.')
    const now = nowStamp()
    const rec: Budget = { ...structuredClone(src), id: newId(), month: toMonth, createdAt: now, updatedAt: now }
    await db().budgets.add(rec)
    return rec
  })
}

export async function deleteBudget(id: string) {
  await write(['budgets'], () => db().budgets.delete(id))
}

// ---------------------------------------------------------------- hedefler

export async function saveGoal(g: Omit<Goal, 'createdAt' | 'updatedAt'>) {
  checkName(g.name, 'Hedef adı')
  assertMinor(g.targetMinor)
  assertMinor(g.initialContributionMinor)
  if (g.targetMinor <= 0) fail('Hedef tutarı sıfırdan büyük olmalı.')
  if (g.initialContributionMinor < 0) fail('Başlangıç katkısı negatif olamaz.')
  if (g.targetDate && !isISODate(g.targetDate)) fail('Hedef tarihi geçersiz.')
  return write(['goals', 'accounts'], async () => {
    if (g.linkedAccountId) {
      const acc = await db().accounts.get(g.linkedAccountId)
      if (!acc || acc.kind === 'credit_card') fail('Hedef yalnızca varlık hesabına bağlanabilir.')
      if (acc.currency !== g.currency) fail('Hedef para birimi bağlı hesapla aynı olmalı.')
    }
    const prev = await db().goals.get(g.id)
    const now = nowStamp()
    await db().goals.put(clean({ ...g, name: g.name.trim(), createdAt: prev?.createdAt ?? now, updatedAt: now }))
  })
}

export async function addGoalContribution(c: Omit<GoalContribution, 'createdAt'>) {
  assertMinor(c.amountMinor)
  if (c.amountMinor === 0) fail('Tutar girin.')
  if (!isISODate(c.date)) fail('Tarih geçersiz.')
  await write(['goals', 'goalContributions'], async () => {
    if (await db().goalContributions.get(c.id)) return
    const goal = await db().goals.get(c.goalId)
    if (!goal) fail('Hedef bulunamadı.')
    const all = await db().goalContributions.where('goalId').equals(c.goalId).toArray()
    const saved = goal.initialContributionMinor + all.reduce((s, x) => s + x.amountMinor, 0)
    if (saved + c.amountMinor < 0) fail('Geri alınan tutar biriken tutardan fazla olamaz.')
    await db().goalContributions.add(clean({ ...c, createdAt: nowStamp() }))
  })
}

export async function setGoalStatus(id: string, status: Goal['status']) {
  await write(['goals'], () => db().goals.update(id, { status, updatedAt: nowStamp() }))
}

export async function deleteGoal(id: string) {
  await write(['goals', 'goalContributions'], async () => {
    await db().goalContributions.where('goalId').equals(id).delete()
    await db().goals.delete(id)
  })
}

// ---------------------------------------------------------------- borç & alacak

export async function saveDebt(d: Omit<Debt, 'createdAt' | 'updatedAt'>) {
  checkName(d.counterparty, 'Kişi veya kurum adı')
  assertMinor(d.principalMinor)
  if (d.principalMinor <= 0) fail('Tutar sıfırdan büyük olmalı.')
  if (!isISODate(d.date) || (d.dueDate && !isISODate(d.dueDate))) fail('Tarih geçersiz.')
  if (d.dueDate && d.dueDate < d.date) fail('Vade tarihi kayıt tarihinden önce olamaz.')
  return write(['debts', 'transactions', 'accounts'], async () => {
    const now = nowStamp()
    const prev = await db().debts.get(d.id)
    if (prev) {
      // Tutar ve hesap, finansal geçmişi bozmamak için sonradan değiştirilmez.
      const rec = clean({ ...prev, counterparty: d.counterparty.trim(), dueDate: d.dueDate, note: d.note, updatedAt: now })
      if (!d.dueDate) delete rec.dueDate
      await db().debts.put(rec)
      return rec
    }
    if (d.accountId) {
      const acc = await db().accounts.get(d.accountId)
      if (!acc || acc.currency !== d.currency) fail('Hesap ve para birimi uyumlu olmalı.')
      if (acc.kind === 'credit_card') fail('Borç/alacak için varlık hesabı seçin.')
    }
    const rec: Debt = clean({ ...d, counterparty: d.counterparty.trim(), createdAt: now, updatedAt: now })
    await db().debts.add(rec)
    if (d.accountId) {
      await db().transactions.add({
        id: newId(), kind: d.direction === 'borrowed' ? 'debt_borrow' : 'loan_give', date: d.date, amountMinor: d.principalMinor, currency: d.currency,
        accountId: d.accountId, debtId: d.id, title: d.direction === 'borrowed' ? `Borç alındı: ${rec.counterparty}` : `Borç verildi: ${rec.counterparty}`, createdAt: now, updatedAt: now,
      })
    }
    return rec
  })
}

export async function recordDebtPayment(debtId: string, accountId: string, amountMinor: number, date: ISODate, id = newId()) {
  assertMinor(amountMinor)
  if (amountMinor <= 0) fail('Tutar sıfırdan büyük olmalı.')
  if (!isISODate(date)) fail('Tarih geçersiz.')
  return write(['debts', 'transactions', 'accounts'], async () => {
    if (await db().transactions.get(id)) return
    const debt = await db().debts.get(debtId)
    if (!debt) fail('Kayıt bulunamadı.')
    const acc = await db().accounts.get(accountId)
    if (!acc || acc.currency !== debt.currency) fail('Hesap ve para birimi uyumlu olmalı.')
    if (acc.kind === 'credit_card') fail('Ödeme için varlık hesabı seçin.')
    const kind = debt.direction === 'borrowed' ? 'debt_repay' : 'loan_collect'
    const paid = (await db().transactions.where('debtId').equals(debtId).filter(t => t.kind === kind).toArray()).reduce((s, t) => s + t.amountMinor, 0)
    if (paid + amountMinor > debt.principalMinor) fail('Ödeme kalan tutardan fazla olamaz.')
    const now = nowStamp()
    await db().transactions.add({
      id, kind, date, amountMinor, currency: debt.currency, accountId, debtId,
      title: debt.direction === 'borrowed' ? `Borç ödemesi: ${debt.counterparty}` : `Tahsilat: ${debt.counterparty}`, createdAt: now, updatedAt: now,
    })
  })
}

export async function deleteDebt(id: string) {
  await write(['debts', 'transactions'], async () => {
    await db().transactions.where('debtId').equals(id).delete()
    await db().debts.delete(id)
  })
}

// ---------------------------------------------------------------- varlıklar & kurlar

export async function saveAsset(a: Omit<Asset, 'createdAt' | 'updatedAt'>) {
  checkName(a.name, 'Varlık adı')
  assertMinor(a.valueMinor, 'Güncel değer')
  if (a.valueMinor < 0) fail('Değer negatif olamaz.')
  if (a.costMinor !== null) { assertMinor(a.costMinor, 'Alış maliyeti'); if (a.costMinor < 0) fail('Maliyet negatif olamaz.') }
  if (!/^\d{1,12}([.,]\d{1,8})?$/.test(a.quantity)) fail('Miktar geçersiz (ör. 12,5).')
  if (a.unit.length > 20) fail('Birim çok uzun.')
  if (!isISODate(a.valuationDate)) fail('Değerleme tarihi geçersiz.')
  await write(['assets', 'valuations'], async () => {
    const prev = await db().assets.get(a.id)
    const now = nowStamp()
    await db().assets.put(clean({ ...a, name: a.name.trim(), createdAt: prev?.createdAt ?? now, updatedAt: now }))
    if (!prev || prev.valueMinor !== a.valueMinor || prev.valuationDate !== a.valuationDate) {
      await db().valuations.add({ id: newId(), assetId: a.id, valueMinor: a.valueMinor, date: a.valuationDate, createdAt: now })
    }
  })
}

export async function deleteAsset(id: string) {
  await write(['assets', 'valuations'], async () => {
    await db().valuations.where('assetId').equals(id).delete()
    await db().assets.delete(id)
  })
}

export async function saveRate(r: Omit<ExchangeRate, 'createdAt' | 'source'>) {
  if (!isCurrency(r.from) || !isCurrency(r.to) || r.from === r.to) fail('Para birimleri geçersiz.')
  const t = r.rate.trim().replace(',', '.')
  if (!/^\d{1,9}(\.\d{1,8})?$/.test(t) || !/[1-9]/.test(t)) fail('Kur pozitif bir sayı olmalı (en fazla 8 ondalık).')
  if (!isISODate(r.date)) fail('Tarih geçersiz.')
  await write(['exchangeRates'], () => db().exchangeRates.put({ ...r, rate: t, source: 'manual', createdAt: nowStamp() }))
}

export async function deleteRate(id: string) {
  await write(['exchangeRates'], () => db().exchangeRates.delete(id))
}

export async function setStatementMinimum(key: string, cardId: string, minimumMinor: number | null) {
  if (minimumMinor !== null) { assertMinor(minimumMinor); if (minimumMinor < 0) fail('Tutar negatif olamaz.') }
  await write(['statementMeta'], () => db().statementMeta.put({ key, cardId, minimumMinor }))
}

// ---------------------------------------------------------------- medya

export async function saveMedia(record: import('../domain/types').MediaRecord) {
  await write(['media'], () => db().media.put(record))
}

export async function deleteMedia(id: string) {
  await write(['media'], () => db().media.delete(id))
}

/** Bütün kişisel finans verilerini siler (iki aşamalı onaydan sonra çağrılır). Kategori kütüphanesi yeniden eklenir. */
export async function wipeAllData() {
  const d = db()
  await withWriteLock(() => d.transaction('rw', d.tables, async () => {
    for (const t of d.tables) await t.clear()
  }))
  await ensureLibrary()
}

// ---------------------------------------------------------------- CSV içe aktarma

/**
 * Doğrulanmış işlemleri tek veritabanı işleminde ekler: biri başarısız olursa hiçbiri yazılmaz.
 * Her işlem aynı importBatchId ile işaretlenir; böylece aktarım toplu olarak geri alınabilir.
 */
export async function importTransactions(txs: Transaction[], batchId: string) {
  if (txs.length === 0) fail('Aktarılacak işlem yok.')
  if (txs.length > 20_000) fail('Tek seferde en fazla 20.000 işlem aktarılabilir.')
  for (const tx of txs) {
    if (tx.importBatchId !== batchId) fail('Aktarım kimliği tutarsız.')
    if (tx.kind !== 'income' && tx.kind !== 'expense') fail('İçe aktarmada yalnızca gelir ve gider desteklenir.')
  }
  return write(['transactions', 'accounts', 'categories'], async () => {
    if (await db().transactions.where('importBatchId').equals(batchId).count()) return { duplicate: true as const, count: 0 }
    for (const tx of txs) await checkTxRefs(tx)
    await db().transactions.bulkAdd(txs.map(t => clean({ ...t })))
    return { duplicate: false as const, count: txs.length }
  })
}

/** Bir içe aktarma grubunu geri alır (yalnızca o gruba ait işlemler silinir). */
export async function undoImport(batchId: string) {
  return write(['transactions', 'media'], async () => {
    const list = await db().transactions.where('importBatchId').equals(batchId).toArray()
    for (const t of list) if (t.receiptId) await db().media.delete(t.receiptId)
    await db().transactions.where('importBatchId').equals(batchId).delete()
    return list.length
  })
}
