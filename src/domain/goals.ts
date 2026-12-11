import type { Account, Goal, GoalContribution, ID } from './types'
import { percentOf } from './money'

export interface GoalProgress {
  goal: Goal
  savedMinor: number
  remainingMinor: number
  percent: number
}

/** Hedefe ayrılan tutar, mevcut hesaptaki paranın etiketlenmesidir; varlıklara tekrar eklenmez. */
export function goalProgress(goal: Goal, contributions: GoalContribution[]): GoalProgress {
  const saved = goal.initialContributionMinor + contributions.filter(c => c.goalId === goal.id).reduce((s, c) => s + c.amountMinor, 0)
  const pct = percentOf(Math.max(0, saved), goal.targetMinor) ?? 0
  return { goal, savedMinor: saved, remainingMinor: Math.max(0, goal.targetMinor - saved), percent: pct }
}

export interface AllocationWarning {
  accountId: ID
  allocatedMinor: number
  balanceMinor: number
  overMinor: number
}

/** Aynı hesaptan birden fazla hedefe ayrılan toplam, hesap bakiyesini aşıyorsa uyarı üretir. */
export function overAllocation(goals: GoalProgress[], accounts: Account[], balances: Map<ID, number>): AllocationWarning[] {
  const sums = new Map<ID, number>()
  for (const g of goals) {
    if (!g.goal.linkedAccountId || g.goal.status !== 'active') continue
    sums.set(g.goal.linkedAccountId, (sums.get(g.goal.linkedAccountId) ?? 0) + Math.max(0, g.savedMinor))
  }
  const out: AllocationWarning[] = []
  for (const [accountId, allocated] of sums) {
    const acc = accounts.find(a => a.id === accountId)
    if (!acc) continue
    const bal = balances.get(accountId) ?? 0
    if (allocated > bal) out.push({ accountId, allocatedMinor: allocated, balanceMinor: bal, overMinor: allocated - bal })
  }
  return out
}

/** Aylık katkıyla tahmini kalan ay (garanti değildir). */
export function monthsToGoal(remainingMinor: number, monthlyMinor: number): number | null {
  if (remainingMinor <= 0) return 0
  if (monthlyMinor <= 0) return null
  return Math.ceil(remainingMinor / monthlyMinor)
}
