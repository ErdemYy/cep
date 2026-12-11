/**
 * Uygulama veri sağlayıcısı. IndexedDB tabloları Dexie liveQuery ile izlenir (diğer sekmelerdeki
 * değişiklikler de yansır). Türetilmiş finansal değerler yalnızca domain katmanı üzerinden hesaplanır.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { liveQuery } from 'dexie'
import { db } from '../db/database'
import { DEFAULT_PREFERENCES, ensureLibrary } from '../db/repo'
import type {
  Account, Asset, Budget, Category, Debt, ExchangeRate, Goal, GoalContribution, InstallmentPlan, Preferences, Profile,
  RecurringOccurrence, RecurringRule, StatementMeta, Subscription, Transaction,
} from '../domain/types'
import { buildRateTable, type RateTable } from '../domain/currency'
import { accountBalances } from '../domain/ledger'
import { todayISO, type ISODate } from '../domain/dates'
import type { CurrencyCode } from '../domain/money'

export interface FinanceData {
  profile: Profile | undefined
  preferences: Preferences
  accounts: Account[]
  transactions: Transaction[]
  categories: Category[]
  installmentPlans: InstallmentPlan[]
  subscriptions: Subscription[]
  recurringRules: RecurringRule[]
  recurringOccurrences: RecurringOccurrence[]
  budgets: Budget[]
  goals: Goal[]
  goalContributions: GoalContribution[]
  debts: Debt[]
  assets: Asset[]
  exchangeRates: ExchangeRate[]
  statementMeta: StatementMeta[]
}

export interface Finance extends FinanceData {
  ready: boolean
  today: ISODate
  base: CurrencyCode
  rates: RateTable
  balances: Map<string, number>
  categoryById: Map<string, Category>
  accountById: Map<string, Account>
}

const EMPTY: FinanceData = {
  profile: undefined, preferences: DEFAULT_PREFERENCES, accounts: [], transactions: [], categories: [], installmentPlans: [], subscriptions: [],
  recurringRules: [], recurringOccurrences: [], budgets: [], goals: [], goalContributions: [], debts: [], assets: [], exchangeRates: [], statementMeta: [],
}

const Ctx = createContext<Finance | null>(null)

function useToday(): ISODate {
  const [today, setToday] = useState(() => todayISO())
  useEffect(() => {
    const tick = () => setToday(prev => (prev === todayISO() ? prev : todayISO()))
    const id = window.setInterval(tick, 30_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return today
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<FinanceData>(EMPTY)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const today = useToday()

  useEffect(() => {
    let sub: { unsubscribe(): void } | undefined
    let cancelled = false
    ensureLibrary()
      .catch(() => undefined)
      .finally(() => {
        if (cancelled) return
        const d = db()
        sub = liveQuery(async () => {
          const [meta, accounts, transactions, categories, installmentPlans, subscriptions, recurringRules, recurringOccurrences, budgets, goals, goalContributions, debts, assets, exchangeRates, statementMeta] = await Promise.all([
            d.meta.toArray(), d.accounts.orderBy('order').toArray(), d.transactions.orderBy('date').reverse().toArray(), d.categories.toArray(),
            d.installmentPlans.toArray(), d.subscriptions.toArray(), d.recurringRules.toArray(), d.recurringOccurrences.toArray(), d.budgets.toArray(),
            d.goals.toArray(), d.goalContributions.toArray(), d.debts.toArray(), d.assets.toArray(), d.exchangeRates.toArray(), d.statementMeta.toArray(),
          ])
          const profile = meta.find(m => m.key === 'profile')?.value as Profile | undefined
          const prefsRaw = meta.find(m => m.key === 'preferences')?.value as Partial<Preferences> | undefined
          const preferences = { ...DEFAULT_PREFERENCES, ...prefsRaw, reminders: { ...DEFAULT_PREFERENCES.reminders, ...(prefsRaw?.reminders ?? {}) } }
          categories.sort((a, b) => a.order - b.order)
          return { profile, preferences, accounts, transactions, categories, installmentPlans, subscriptions, recurringRules, recurringOccurrences, budgets, goals, goalContributions, debts, assets, exchangeRates, statementMeta }
        }).subscribe({
          next: v => {
            setData(v)
            setReady(true)
          },
          error: e => {
            // Veritabanı hatasında kullanıcı verisi asla otomatik silinmez.
            setError(e instanceof Error ? e.message : String(e))
            setReady(true)
          },
        })
      })
    return () => {
      cancelled = true
      sub?.unsubscribe()
    }
  }, [])

  const value = useMemo<Finance>(() => {
    const base = data.profile?.baseCurrency ?? 'TRY'
    return {
      ...data,
      ready,
      today,
      base,
      rates: buildRateTable(data.exchangeRates, today),
      balances: accountBalances(data.accounts, data.transactions, today),
      categoryById: new Map(data.categories.map(c => [c.id, c])),
      accountById: new Map(data.accounts.map(a => [a.id, a])),
    }
  }, [data, ready, today])

  if (error) {
    return (
      <div className="onboard" role="alert">
        <div className="onboard-card card">
          <h1>Veriler açılamadı</h1>
          <p className="muted">Cep yerel veritabanına erişemedi. Verileriniz silinmedi. Tarayıcının gizli modda olmadığını ve depolama izninin açık olduğunu kontrol edip sayfayı yenileyin.</p>
          <p className="xsmall faint">Teknik ayrıntı: {error}</p>
          <button className="btn btn-primary" onClick={() => location.reload()}>Yeniden dene</button>
        </div>
      </div>
    )
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useFinance(): Finance {
  const v = useContext(Ctx)
  if (!v) throw new Error('FinanceProvider eksik')
  return v
}
