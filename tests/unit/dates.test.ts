import { describe, expect, it } from 'vitest'
import { addDays, addMonths, daysInMonth, isISODate, todayISO, weekStart, eachDay } from '../../src/domain/dates'
import { occurrencesBetween, nextAfter, monthlyEquivalent, yearlyEquivalent } from '../../src/domain/recurrence'

describe('tarih güvenliği', () => {
  it('artık yıl ve ay uzunlukları', () => {
    expect(daysInMonth(2024, 2)).toBe(29)
    expect(daysInMonth(2025, 2)).toBe(28)
    expect(daysInMonth(2000, 2)).toBe(29)
    expect(daysInMonth(1900, 2)).toBe(28)
    expect(isISODate('2025-02-29')).toBe(false)
    expect(isISODate('2024-02-29')).toBe(true)
  })
  it('ay sonu ve yıl sonu geçişleri', () => {
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01')
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addMonths('2025-01-31', 1)).toBe('2025-02-28')
    expect(addMonths('2025-01-31', 1, 31)).toBe('2025-02-28')
    expect(addMonths('2025-02-28', 1, 31)).toBe('2025-03-31')
    expect(addMonths('2025-11-30', 3, 30)).toBe('2026-02-28')
  })
  it('yaz saati geçişinde gün kaymaz', () => {
    // Avrupa yaz saati 2026-03-29, kış saati 2026-10-25
    expect(eachDay('2026-03-28', '2026-03-31')).toEqual(['2026-03-28', '2026-03-29', '2026-03-30', '2026-03-31'])
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26')
  })
  it('gece yarısı yerel takvim günü kullanır', () => {
    expect(todayISO(new Date(2026, 0, 1, 0, 0, 1))).toBe('2026-01-01')
    expect(todayISO(new Date(2025, 11, 31, 23, 59, 59))).toBe('2025-12-31')
  })
  it('pazartesi hafta başlangıcı', () => {
    expect(weekStart('2026-12-10')).toBe('2026-12-07')
    expect(weekStart('2026-12-07')).toBe('2026-12-07')
  })
})

describe('tekrar motoru', () => {
  it('ayın 31i kısa aylarda kırpılır ve geri döner', () => {
    expect(occurrencesBetween('2025-01-31', { period: 'monthly' }, '2025-01-01', '2025-05-31')).toEqual(['2025-01-31', '2025-02-28', '2025-03-31', '2025-04-30', '2025-05-31'])
  })
  it('29 Şubat yıllık tekrar', () => {
    expect(occurrencesBetween('2024-02-29', { period: 'yearly' }, '2024-01-01', '2028-12-31')).toEqual(['2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29'])
  })
  it('haftalık, üç aylık ve özel aralık', () => {
    expect(occurrencesBetween('2026-01-05', { period: 'weekly' }, '2026-01-01', '2026-01-31')).toHaveLength(4)
    expect(occurrencesBetween('2026-01-15', { period: 'quarterly' }, '2026-01-01', '2026-12-31')).toEqual(['2026-01-15', '2026-04-15', '2026-07-15', '2026-10-15'])
    expect(occurrencesBetween('2026-01-01', { period: 'custom', intervalDays: 10 }, '2026-01-01', '2026-01-31')).toEqual(['2026-01-01', '2026-01-11', '2026-01-21', '2026-01-31'])
    expect(occurrencesBetween('2026-01-01', { period: 'monthly' }, '2026-01-01', '2026-12-31', '2026-03-15')).toHaveLength(3)
  })
  it('sonraki tarih çapaya göre ilerler', () => {
    expect(nextAfter('2026-02-28', { period: 'monthly' }, 30)).toBe('2026-03-30')
  })
  it('yıllık tutar aylık gider gibi sayılmaz, eşdeğer açıkça hesaplanır', () => {
    expect(monthlyEquivalent(120000, { period: 'yearly' })).toBe(10000)
    expect(yearlyEquivalent(10000, { period: 'monthly' })).toBe(120000)
    expect(yearlyEquivalent(1000, { period: 'weekly' })).toBe(52000)
    expect(monthlyEquivalent(1000, { period: 'weekly' })).toBe(4333)
  })
})
