import type { CurrencyCode } from './money'
import type { ISODate, MonthKey } from './dates'

export type ID = string
export type Timestamp = string // ISO datetime, yalnızca kayıt meta verisi

export type AccountKind = 'cash' | 'checking' | 'savings' | 'deposit' | 'wallet' | 'fx' | 'other' | 'credit_card'
export type VisualStyle = 'forest' | 'obsidian' | 'silver' | 'sage' | 'midnight'

export interface CreditCardInfo {
  last4?: string
  limitMinor: number
  statementDay: number // hesap kesim günü 1..31
  dueDay: number // son ödeme günü 1..31 (kesimden sonraki ilk bu gün)
}

export interface Account {
  id: ID
  name: string
  kind: AccountKind
  currency: CurrencyCode
  /** Varlık hesaplarında açılış bakiyesi; kredi kartında açılış borcu negatif olarak tutulur. */
  openingBalanceMinor: number
  openingDate: ISODate
  icon: string
  visualStyle: VisualStyle
  archived: boolean
  card?: CreditCardInfo
  order: number
  createdAt: Timestamp
  updatedAt: Timestamp
}

export type TransactionKind =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'adjustment'
  | 'card_payment'
  | 'refund'
  | 'debt_borrow'
  | 'debt_repay'
  | 'loan_give'
  | 'loan_collect'

export interface Transaction {
  id: ID
  kind: TransactionKind
  date: ISODate
  /** Daima pozitif; düzeltmelerde yön `adjustSign` ile belirtilir. */
  amountMinor: number
  currency: CurrencyCode
  accountId: ID
  /** transfer ve card_payment için hedef hesap */
  toAccountId?: ID
  /** Farklı para birimli transferde hedef hesaba geçen tutar */
  toAmountMinor?: number
  adjustSign?: 1 | -1
  categoryId?: ID
  title: string
  note?: string
  debtId?: ID
  installmentPlanId?: ID
  installmentIndex?: number
  /** Tekrarlayan / abonelik dönem anahtarı; benzersiz indeks ile çift kayıt engellenir. */
  occurrenceKey?: string
  subscriptionId?: ID
  recurringRuleId?: ID
  statementKey?: string
  receiptId?: ID
  importBatchId?: ID
  createdAt: Timestamp
  updatedAt: Timestamp
}

export type CategoryKind = 'expense' | 'income'
export interface Category {
  id: ID
  name: string
  kind: CategoryKind
  icon: string
  builtin: boolean
  archived: boolean
  order: number
}

export interface InstallmentPlan {
  id: ID
  cardId: ID
  name: string
  totalMinor: number
  currency: CurrencyCode
  count: number
  firstDate: ISODate
  categoryId: ID
  note?: string
  createdAt: Timestamp
  updatedAt: Timestamp
}

export type Period = 'weekly' | 'monthly' | 'quarterly' | 'semiannual' | 'yearly' | 'custom'

export interface Recurrence {
  period: Period
  /** custom için gün sayısı (1..366) */
  intervalDays?: number
}

export type SubscriptionStatus = 'active' | 'paused' | 'cancelled'
export interface Subscription {
  id: ID
  name: string
  templateId?: string
  group: string
  amountMinor: number
  currency: CurrencyCode
  recurrence: Recurrence
  startDate: ISODate
  nextDate: ISODate
  anchorDay: number
  accountId?: ID
  categoryId: ID
  status: SubscriptionStatus
  note?: string
  createdAt: Timestamp
  updatedAt: Timestamp
}

export interface RecurringRule {
  id: ID
  kind: 'income' | 'expense'
  name: string
  amountMinor: number
  currency: CurrencyCode
  accountId: ID
  categoryId: ID
  recurrence: Recurrence
  startDate: ISODate
  endDate?: ISODate
  active: boolean
  createdAt: Timestamp
  updatedAt: Timestamp
}

export interface RecurringOccurrence {
  key: string // rule:<id>:<date>
  ruleId: ID
  date: ISODate
  status: 'done' | 'skipped'
  transactionId?: ID
  createdAt: Timestamp
}

export interface Budget {
  id: ID
  month: MonthKey
  currency: CurrencyCode
  totalLimitMinor: number | null
  categoryLimits: { categoryId: ID; limitMinor: number }[]
  plannedIncomeMinor: number | null
  createdAt: Timestamp
  updatedAt: Timestamp
}

export type GoalStatus = 'active' | 'completed' | 'archived'
export interface Goal {
  id: ID
  name: string
  targetMinor: number
  currency: CurrencyCode
  initialContributionMinor: number
  targetDate?: ISODate
  linkedAccountId?: ID
  icon: string
  visualStyle: VisualStyle
  status: GoalStatus
  createdAt: Timestamp
  updatedAt: Timestamp
}

/** Hedef katkısı bir ayırmadır (earmark): hesap bakiyesini veya net varlığı değiştirmez. */
export interface GoalContribution {
  id: ID
  goalId: ID
  amountMinor: number // + ayırma, − geri alma
  date: ISODate
  note?: string
  createdAt: Timestamp
}

export type DebtDirection = 'borrowed' | 'lent'
export interface Debt {
  id: ID
  direction: DebtDirection
  counterparty: string
  principalMinor: number
  currency: CurrencyCode
  date: ISODate
  dueDate?: ISODate
  note?: string
  /** Borç alınırken paranın girdiği / borç verilirken çıktığı hesap; yoksa yalnızca kayıt */
  accountId?: ID
  createdAt: Timestamp
  updatedAt: Timestamp
}

export type AssetType = 'cash' | 'deposit' | 'fx' | 'gold' | 'metal' | 'stock' | 'fund' | 'crypto' | 'other'
export interface Asset {
  id: ID
  name: string
  type: AssetType
  quantity: string
  unit: string
  costMinor: number | null
  valueMinor: number
  currency: CurrencyCode
  valuationDate: ISODate
  note?: string
  archived: boolean
  createdAt: Timestamp
  updatedAt: Timestamp
}

export interface Valuation {
  id: ID
  assetId: ID
  valueMinor: number
  date: ISODate
  createdAt: Timestamp
}

export interface ExchangeRate {
  id: ID
  from: CurrencyCode
  to: CurrencyCode
  /** Ondalık metin, ör. "34.2150" — 1 from = rate to */
  rate: string
  date: ISODate
  source: 'manual'
  createdAt: Timestamp
}

export interface StatementMeta {
  key: string // cardId:closingDate
  cardId: ID
  minimumMinor: number | null
  note?: string
}

export interface MediaRecord {
  id: ID
  kind: 'receipt' | 'avatar'
  mime: 'image/jpeg' | 'image/webp' | 'image/png'
  blob: Blob
  width: number
  height: number
  size: number
  createdAt: Timestamp
}

export interface Profile {
  name: string
  avatarId?: ID
  baseCurrency: CurrencyCode
  onboarded: boolean
  createdAt: Timestamp
}

export interface Preferences {
  reminders: Record<ReminderType, boolean>
  reminderLeadDays: number
  backupReminderDays: number
  lastBackupAt?: Timestamp
}

export type ReminderType = 'subscription' | 'card_due' | 'installment' | 'bill' | 'debt' | 'goal' | 'backup'

export interface MetaRecord {
  key: string
  value: unknown
}
