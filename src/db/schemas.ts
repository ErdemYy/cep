/**
 * Yedekten gelen verinin şema doğrulaması. Dış dosyalar güvenilmeyen girdi kabul edilir.
 */
import { z } from 'zod'
import { CURRENCY_CODES, MAX_MINOR } from '../domain/money'
import { isISODate } from '../domain/dates'

const id = z.string().min(1).max(100).regex(/^[A-Za-z0-9_:.-]+$/)
const text = (max: number) => z.string().max(max)
const minor = z.number().int().refine(v => Math.abs(v) <= MAX_MINOR, 'Tutar sınırı aşıldı')
const positiveMinor = minor.refine(v => v > 0, 'Tutar pozitif olmalı')
const currency = z.enum(CURRENCY_CODES as [string, ...string[]])
const date = z.string().refine(isISODate, 'Geçersiz tarih')
const stamp = z.string().max(40)
const style = z.enum(['forest', 'obsidian', 'silver', 'sage', 'midnight'])
const recurrence = z.object({ period: z.enum(['weekly', 'monthly', 'quarterly', 'semiannual', 'yearly', 'custom']), intervalDays: z.number().int().min(1).max(366).optional() })

export const accountSchema = z.object({
  id, name: text(60).min(1), kind: z.enum(['cash', 'checking', 'savings', 'deposit', 'wallet', 'fx', 'other', 'credit_card']), currency,
  openingBalanceMinor: minor, openingDate: date, icon: text(40), visualStyle: style, archived: z.boolean(), order: z.number().int().min(0).max(100000),
  card: z.object({ last4: z.string().regex(/^\d{4}$/).optional(), limitMinor: minor.refine(v => v >= 0), statementDay: z.number().int().min(1).max(31), dueDay: z.number().int().min(1).max(31) }).optional(),
  createdAt: stamp, updatedAt: stamp,
}).strict()

export const transactionSchema = z.object({
  id, kind: z.enum(['income', 'expense', 'transfer', 'adjustment', 'card_payment', 'refund', 'debt_borrow', 'debt_repay', 'loan_give', 'loan_collect']),
  date, amountMinor: positiveMinor, currency, accountId: id, toAccountId: id.optional(), toAmountMinor: positiveMinor.optional(), adjustSign: z.union([z.literal(1), z.literal(-1)]).optional(),
  categoryId: id.optional(), title: text(120), note: text(1000).optional(), debtId: id.optional(), installmentPlanId: id.optional(), installmentIndex: z.number().int().min(1).max(48).optional(),
  occurrenceKey: text(200).optional(), subscriptionId: id.optional(), recurringRuleId: id.optional(), statementKey: text(200).optional(), receiptId: id.optional(), importBatchId: id.optional(),
  createdAt: stamp, updatedAt: stamp,
}).strict()

export const categorySchema = z.object({ id, name: text(60).min(1), kind: z.enum(['expense', 'income']), icon: text(40), builtin: z.boolean(), archived: z.boolean(), order: z.number().int() }).strict()

export const installmentPlanSchema = z.object({
  id, cardId: id, name: text(60), totalMinor: positiveMinor, currency, count: z.number().int().min(2).max(48), firstDate: date, categoryId: id, note: text(1000).optional(), createdAt: stamp, updatedAt: stamp,
}).strict()

export const subscriptionSchema = z.object({
  id, name: text(60), templateId: text(60).optional(), group: text(30), amountMinor: positiveMinor, currency, recurrence, startDate: date, nextDate: date, anchorDay: z.number().int().min(1).max(31),
  accountId: id.optional(), categoryId: id, status: z.enum(['active', 'paused', 'cancelled']), note: text(1000).optional(), createdAt: stamp, updatedAt: stamp,
}).strict()

export const recurringRuleSchema = z.object({
  id, kind: z.enum(['income', 'expense']), name: text(60), amountMinor: positiveMinor, currency, accountId: id, categoryId: id, recurrence, startDate: date, endDate: date.optional(), active: z.boolean(), createdAt: stamp, updatedAt: stamp,
}).strict()

export const occurrenceSchema = z.object({ key: text(200), ruleId: id, date, status: z.enum(['done', 'skipped']), transactionId: id.optional(), createdAt: stamp }).strict()

export const budgetSchema = z.object({
  id, month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), currency, totalLimitMinor: positiveMinor.nullable(), plannedIncomeMinor: minor.nullable(),
  categoryLimits: z.array(z.object({ categoryId: id, limitMinor: positiveMinor }).strict()).max(200), createdAt: stamp, updatedAt: stamp,
}).strict()

export const goalSchema = z.object({
  id, name: text(60), targetMinor: positiveMinor, currency, initialContributionMinor: minor.refine(v => v >= 0), targetDate: date.optional(), linkedAccountId: id.optional(), icon: text(40), visualStyle: style,
  status: z.enum(['active', 'completed', 'archived']), createdAt: stamp, updatedAt: stamp,
}).strict()

export const contributionSchema = z.object({ id, goalId: id, amountMinor: minor, date, note: text(500).optional(), createdAt: stamp }).strict()

export const debtSchema = z.object({
  id, direction: z.enum(['borrowed', 'lent']), counterparty: text(60), principalMinor: positiveMinor, currency, date, dueDate: date.optional(), note: text(1000).optional(), accountId: id.optional(), createdAt: stamp, updatedAt: stamp,
}).strict()

export const assetSchema = z.object({
  id, name: text(60), type: z.enum(['cash', 'deposit', 'fx', 'gold', 'metal', 'stock', 'fund', 'crypto', 'other']), quantity: z.string().regex(/^\d{1,12}([.,]\d{1,8})?$/), unit: text(20),
  costMinor: minor.nullable(), valueMinor: minor.refine(v => v >= 0), currency, valuationDate: date, note: text(1000).optional(), archived: z.boolean(), createdAt: stamp, updatedAt: stamp,
}).strict()

export const valuationSchema = z.object({ id, assetId: id, valueMinor: minor, date, createdAt: stamp }).strict()
export const rateSchema = z.object({ id, from: currency, to: currency, rate: z.string().regex(/^\d{1,9}(\.\d{1,8})?$/), date, source: z.literal('manual'), createdAt: stamp }).strict()
export const statementMetaSchema = z.object({ key: text(200), cardId: id, minimumMinor: minor.nullable(), note: text(500).optional() }).strict()
export const mediaMetaSchema = z.object({
  id, kind: z.enum(['receipt', 'avatar']), mime: z.enum(['image/jpeg', 'image/webp', 'image/png']), width: z.number().int().min(1).max(8000), height: z.number().int().min(1).max(8000),
  size: z.number().int().min(1).max(15 * 1024 * 1024), createdAt: stamp, file: z.string().regex(/^media\/[A-Za-z0-9_-]{1,100}\.(jpg|webp|png)$/),
}).strict()

export const metaSchema = z.object({ key: z.enum(['profile', 'preferences']), value: z.unknown() }).strict()

export const profileSchema = z.object({
  name: text(60), avatarId: id.optional(), baseCurrency: currency, onboarded: z.boolean(), createdAt: stamp,
}).strict()

export const backupDataSchema = z.object({
  meta: z.array(metaSchema).max(10),
  accounts: z.array(accountSchema).max(1000),
  transactions: z.array(transactionSchema).max(500_000),
  categories: z.array(categorySchema).max(1000),
  installmentPlans: z.array(installmentPlanSchema).max(10_000),
  subscriptions: z.array(subscriptionSchema).max(2000),
  recurringRules: z.array(recurringRuleSchema).max(2000),
  recurringOccurrences: z.array(occurrenceSchema).max(200_000),
  budgets: z.array(budgetSchema).max(2000),
  goals: z.array(goalSchema).max(1000),
  goalContributions: z.array(contributionSchema).max(100_000),
  debts: z.array(debtSchema).max(5000),
  assets: z.array(assetSchema).max(5000),
  valuations: z.array(valuationSchema).max(100_000),
  exchangeRates: z.array(rateSchema).max(10_000),
  statementMeta: z.array(statementMetaSchema).max(10_000),
  media: z.array(mediaMetaSchema).max(5000),
}).strict()

export type BackupData = z.infer<typeof backupDataSchema>

export const manifestSchema = z.object({
  format: z.literal('cep-backup'),
  formatVersion: z.literal(1),
  appVersion: z.string().max(20),
  schemaVersion: z.number().int().min(1).max(1),
  createdAt: stamp,
  files: z.array(z.object({ path: z.string().max(120), size: z.number().int().min(0), sha256: z.string().regex(/^[a-f0-9]{64}$/) }).strict()).min(1).max(5002),
}).strict()
export type BackupManifest = z.infer<typeof manifestSchema>
