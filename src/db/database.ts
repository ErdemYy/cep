import Dexie, { type EntityTable } from 'dexie'
import type {
  Account, Asset, Budget, Category, Debt, ExchangeRate, Goal, GoalContribution, InstallmentPlan, MediaRecord, MetaRecord,
  RecurringOccurrence, RecurringRule, StatementMeta, Subscription, Transaction, Valuation,
} from '../domain/types'

export const DB_NAME = 'cep'
export const SCHEMA_VERSION = 1

export class CepDB extends Dexie {
  meta!: EntityTable<MetaRecord, 'key'>
  accounts!: EntityTable<Account, 'id'>
  transactions!: EntityTable<Transaction, 'id'>
  categories!: EntityTable<Category, 'id'>
  installmentPlans!: EntityTable<InstallmentPlan, 'id'>
  subscriptions!: EntityTable<Subscription, 'id'>
  recurringRules!: EntityTable<RecurringRule, 'id'>
  recurringOccurrences!: EntityTable<RecurringOccurrence, 'key'>
  budgets!: EntityTable<Budget, 'id'>
  goals!: EntityTable<Goal, 'id'>
  goalContributions!: EntityTable<GoalContribution, 'id'>
  debts!: EntityTable<Debt, 'id'>
  assets!: EntityTable<Asset, 'id'>
  valuations!: EntityTable<Valuation, 'id'>
  exchangeRates!: EntityTable<ExchangeRate, 'id'>
  statementMeta!: EntityTable<StatementMeta, 'key'>
  media!: EntityTable<MediaRecord, 'id'>

  constructor(name = DB_NAME) {
    super(name)
    // Şema sürüm 1. Yeni sürümler .version(n).stores(...).upgrade(...) ile eklenir; eski sürümler silinmez.
    this.version(SCHEMA_VERSION).stores({
      meta: '&key',
      accounts: '&id, kind, archived, order',
      transactions: '&id, date, accountId, toAccountId, kind, categoryId, debtId, installmentPlanId, subscriptionId, recurringRuleId, &occurrenceKey, importBatchId, [accountId+date]',
      categories: '&id, kind, archived',
      installmentPlans: '&id, cardId',
      subscriptions: '&id, status, nextDate',
      recurringRules: '&id, active',
      recurringOccurrences: '&key, ruleId, date',
      budgets: '&id, &month',
      goals: '&id, status, linkedAccountId',
      goalContributions: '&id, goalId',
      debts: '&id, direction',
      assets: '&id, type',
      valuations: '&id, assetId, date',
      exchangeRates: '&id, [from+to], date',
      statementMeta: '&key, cardId',
      media: '&id, kind',
    })
  }
}

export const DATA_TABLES = [
  'meta', 'accounts', 'transactions', 'categories', 'installmentPlans', 'subscriptions', 'recurringRules', 'recurringOccurrences',
  'budgets', 'goals', 'goalContributions', 'debts', 'assets', 'valuations', 'exchangeRates', 'statementMeta', 'media',
] as const
export type TableName = (typeof DATA_TABLES)[number]

let instance: CepDB | null = null
export function db(): CepDB {
  if (!instance) {
    instance = new CepDB()
    instance.on('versionchange', () => {
      // Başka sekme şemayı yükseltiyor: veri kaybı olmaması için bağlantıyı kapat ve kullanıcıyı bilgilendir.
      instance?.close()
      window.dispatchEvent(new CustomEvent('cep:db-blocked'))
      return false
    })
  }
  return instance
}

/** Testler için izole veritabanı */
export function setDatabaseForTests(next: CepDB) {
  instance = next
}
