import type { Period, Recurrence } from './types'
import { addDays, addMonths, parts, type ISODate } from './dates'
import { divRound } from './money'

export const PERIOD_LABELS: Record<Period, string> = {
  weekly: 'Haftalık',
  monthly: 'Aylık',
  quarterly: '3 aylık',
  semiannual: '6 aylık',
  yearly: 'Yıllık',
  custom: 'Özel aralık',
}

const MONTH_STEPS: Partial<Record<Period, number>> = { monthly: 1, quarterly: 3, semiannual: 6, yearly: 12 }

export function validateRecurrence(r: Recurrence): string | null {
  if (!(r.period in PERIOD_LABELS)) return 'Periyot geçersiz.'
  if (r.period === 'custom' && (!Number.isInteger(r.intervalDays) || (r.intervalDays ?? 0) < 1 || (r.intervalDays ?? 0) > 366)) return 'Özel aralık 1–366 gün olmalı.'
  return null
}

/** Başlangıçtan itibaren i'nci tekrar tarihi; ay tabanlı periyotlarda başlangıç günü sabitlenir (31 → 28/29/30 → 31). */
export function occurrenceAt(start: ISODate, r: Recurrence, i: number, anchorDay = parts(start).d): ISODate {
  const months = MONTH_STEPS[r.period]
  if (months) return addMonths(start, i * months, anchorDay)
  const days = r.period === 'weekly' ? 7 : (r.intervalDays ?? 30)
  return addDays(start, i * days)
}

/** [from, to] aralığındaki tekrar tarihleri. */
export function occurrencesBetween(start: ISODate, r: Recurrence, from: ISODate, to: ISODate, end?: ISODate, anchorDay?: number): ISODate[] {
  const out: ISODate[] = []
  for (let i = 0; i < 5000; i++) {
    const d = occurrenceAt(start, r, i, anchorDay)
    if (d > to || (end && d > end)) break
    if (d >= from) out.push(d)
  }
  return out
}

/** Bir sonraki tarih: verilen tarihten sonraki ilk tekrar. */
export function nextAfter(date: ISODate, r: Recurrence, anchorDay: number): ISODate {
  const months = MONTH_STEPS[r.period]
  if (months) return addMonths(date, months, anchorDay)
  return addDays(date, r.period === 'weekly' ? 7 : (r.intervalDays ?? 30))
}

/** Aylık eşdeğer (tahmini) — yıllık abonelik aylık gider gibi gösterilmez, yalnızca karşılaştırma için kullanılır. */
export function monthlyEquivalent(amountMinor: number, r: Recurrence): number {
  const a = BigInt(amountMinor)
  switch (r.period) {
    case 'weekly': return Number(divRound(a * 52n, 12n))
    case 'monthly': return amountMinor
    case 'quarterly': return Number(divRound(a, 3n))
    case 'semiannual': return Number(divRound(a, 6n))
    case 'yearly': return Number(divRound(a, 12n))
    case 'custom': return Number(divRound(a * 365n, 12n * BigInt(r.intervalDays ?? 30)))
  }
}

export function yearlyEquivalent(amountMinor: number, r: Recurrence): number {
  const a = BigInt(amountMinor)
  switch (r.period) {
    case 'weekly': return Number(a * 52n)
    case 'monthly': return Number(a * 12n)
    case 'quarterly': return Number(a * 4n)
    case 'semiannual': return Number(a * 2n)
    case 'yearly': return amountMinor
    case 'custom': return Number(divRound(a * 365n, BigInt(r.intervalDays ?? 30)))
  }
}
