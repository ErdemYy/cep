import { describe, expect, it } from 'vitest'
import { parseCSV, safeCell, toCSV, parseDateCell, detectDelimiter, stripFormulaGuard } from '../../src/domain/csv'
import { budgetSplit, compoundInterest, savingsTime, simpleInterest } from '../../src/domain/calculators'
import { plannedEvents } from '../../src/domain/schedule'
import { buildICS } from '../../src/lib/ics'
import { account, card, tx } from './fixtures'
import type { ScheduleInput } from '../../src/domain/schedule'

describe('CSV güvenliği', () => {
  it('formül enjeksiyonunu etkisizleştirir', () => {
    expect(safeCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(safeCell('+90')).toBe("'+90")
    expect(safeCell('-5')).toBe("'-5")
    expect(safeCell('@SUM')).toBe("'@SUM")
    expect(safeCell('Market')).toBe('Market')
    expect(stripFormulaGuard("'=1+1")).toBe('=1+1')
  })
  it('Türkçe karakterler, BOM ve noktalı virgül', () => {
    const csv = toCSV([['Açıklama', 'Tutar'], ['Çiğköfte; şişe', '1.250,50']])
    expect(csv.startsWith('﻿')).toBe(true)
    const parsed = parseCSV(csv)
    expect(parsed.rows[1]).toEqual(['Çiğköfte; şişe', '1.250,50'])
  })
  it('tırnaklı alan, satır sonu ve ayırıcı algılama', () => {
    expect(detectDelimiter('a,b,c\n1,2,3')).toBe(',')
    expect(detectDelimiter('a;b;c')).toBe(';')
    expect(parseCSV('"a ""b""\nc",d\r\n1,2').rows).toEqual([['a "b"\nc', 'd'], ['1', '2']])
  })
  it('sınırları uygular', () => {
    expect(parseCSV('x'.repeat(5 * 1024 * 1024 + 1)).error).toBeTruthy()
  })
  it('tarih hücreleri', () => {
    expect(parseDateCell('05.01.2026')).toBe('2026-01-05')
    expect(parseDateCell('2026-02-29')).toBeNull()
    expect(parseDateCell('31/04/2026')).toBeNull()
    expect(parseDateCell('2024-02-29')).toBe('2024-02-29')
  })
})

describe('hesaplayıcılar', () => {
  it('birikim süresi', () => {
    const r = savingsTime(100_000, 1_000_000, 100_000)
    expect(r.ok && r.value.months).toBe(9)
    const z = savingsTime(0, 1000, 0)
    expect(z.ok && z.value.months).toBeNull()
  })
  it('bütçe bölüştürme toplamı korur ve %100 aşımını reddeder', () => {
    const r = budgetSplit(1_000_001, [50, 30, 20])
    expect(r.ok && r.value.amounts.reduce((a, b) => a + b, 0) + r.value.unallocatedMinor).toBe(1_000_001)
    expect(budgetSplit(100, [60, 50]).ok).toBe(false)
  })
  it('basit faiz', () => {
    const r = simpleInterest(10_000_000, 12, 12)
    expect(r.ok && r.value.interestMinor).toBe(1_200_000)
  })
  it('bileşik faiz yıllık bileşikte formülle uyumlu', () => {
    const r = compoundInterest(10_000_000, 10, 2, 1)
    expect(r.ok && r.value.totalMinor).toBe(12_100_000)
    expect(compoundInterest(100, -1, 1, 12).ok).toBe(false)
  })
})

describe('planlı olaylar ve ICS', () => {
  const base: ScheduleInput = { today: '2026-03-10', accounts: [], transactions: [], subscriptions: [], recurringRules: [], recurringOccurrences: [], installmentPlans: [], debts: [], goals: [] }
  it('bekleyen tekrar gecikmiş görünür; onaylanınca kaybolur', () => {
    const rule = { id: 'r1', kind: 'expense' as const, name: 'Kira', amountMinor: 100, currency: 'TRY' as const, accountId: 'a', categoryId: 'c', recurrence: { period: 'monthly' as const }, startDate: '2026-03-03', active: true, createdAt: '', updatedAt: '' }
    const ev = plannedEvents({ ...base, recurringRules: [rule] }, '2026-03-10', '2026-04-10')
    expect(ev.map(e => [e.date, e.overdue])).toEqual([['2026-03-03', true], ['2026-04-03', false]])
    const done = plannedEvents({ ...base, recurringRules: [rule], recurringOccurrences: [{ key: 'r1:x', ruleId: 'r1', date: '2026-03-03', status: 'done' as const, createdAt: '' }].map(o => ({ ...o, key: 'rule:r1:2026-03-03' })) }, '2026-03-10', '2026-04-10')
    expect(done.map(e => e.date)).toEqual(['2026-04-03'])
  })
  it('kart son ödeme tarihi yalnızca borç varsa listelenir', () => {
    const c = card('k', 1_000_000, 5, 15)
    const none = plannedEvents({ ...base, accounts: [c] }, '2026-03-01', '2026-04-30')
    expect(none.filter(e => e.type === 'card_due')).toHaveLength(0)
    const withDebt = plannedEvents({ ...base, accounts: [c, account({ id: 'a' })], transactions: [tx('expense', 5000, 'k', { date: '2026-03-02' })] }, '2026-03-01', '2026-04-30')
    expect(withDebt.filter(e => e.type === 'card_due').map(e => e.date)).toEqual(['2026-03-15'])
  })
  it('ICS tutar içermez ve kaçış karakterlerini uygular', () => {
    const ics = buildICS([{ uid: 'a;b', date: '2026-03-15', title: 'Cep: Kart, son ödeme' }], new Date('2026-03-01T00:00:00Z'))
    expect(ics).toContain('DTSTART;VALUE=DATE:20260315')
    expect(ics).toContain('SUMMARY:Cep: Kart\\, son ödeme')
    expect(ics).toContain('UID:a\\;b@cep.local')
    expect(ics.split('\r\n').length).toBeGreaterThan(10)
  })
})
