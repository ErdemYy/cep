import { describe, expect, it } from 'vitest'
import { applyRatio, divRound, formatMoney, minorToInput, parseAmountInput, percentOf, splitEvenly, sumMinor, assertMinor, MAX_MINOR } from '../../src/domain/money'

describe('para çekirdeği', () => {
  it('0.1 + 0.2 sorununu küçük birimle önler', () => {
    const a = parseAmountInput('0,1'), b = parseAmountInput('0,2')
    expect(a.ok && b.ok && a.minor + b.minor).toBe(30)
    expect(formatMoney(30)).toBe('₺0,30')
  })
  it('Türkçe biçimleri ayrıştırır', () => {
    expect(parseAmountInput('1.250,50')).toEqual({ ok: true, minor: 125050 })
    expect(parseAmountInput('1250,5')).toEqual({ ok: true, minor: 125050 })
    expect(parseAmountInput('18.400')).toEqual({ ok: true, minor: 1840000 })
    expect(parseAmountInput('1.000.000')).toEqual({ ok: true, minor: 100000000 })
    expect(parseAmountInput('₺ 750')).toEqual({ ok: true, minor: 75000 })
    expect(parseAmountInput('12.5')).toEqual({ ok: true, minor: 1250 })
  })
  it('belirsiz ve geçersiz girdileri reddeder', () => {
    for (const bad of ['', '-5', '1,2,3', '1,250.50', '12.5000', '1,234', 'abc', '1e5', 'NaN', 'Infinity', '0', '0,00', '12.34.5', '1.25,5x']) {
      expect(parseAmountInput(bad).ok, bad).toBe(false)
    }
    expect(parseAmountInput('1000000000000').ok).toBe(false)
  })
  it('gösterim ve giriş metni ayrıdır', () => {
    expect(formatMoney(125050)).toBe('₺1.250,50')
    expect(formatMoney(1840000)).toBe('₺18.400,00')
    expect(formatMoney(-75000)).toBe('−₺750,00')
    expect(formatMoney(75000, 'TRY', { sign: 'always' })).toBe('+₺750,00')
    expect(formatMoney(99_999_999_999_999)).toBe('₺999.999.999.999,99')
    expect(minorToInput(125050)).toBe('1250,50')
    expect(minorToInput(125000)).toBe('1250')
  })
  it('büyük değerlerde ve taşmada güvenli', () => {
    expect(() => assertMinor(MAX_MINOR + 1)).toThrow()
    expect(() => assertMinor(Number.NaN)).toThrow()
    expect(() => assertMinor(Infinity)).toThrow()
    expect(() => assertMinor(1.5)).toThrow()
    expect(() => sumMinor([Number.MAX_SAFE_INTEGER, 1])).toThrow()
  })
  it('merkezi yuvarlama yarımları sıfırdan uzağa yuvarlar', () => {
    expect(divRound(5n, 2n)).toBe(3n)
    expect(divRound(-5n, 2n)).toBe(-3n)
    expect(divRound(4n, 3n)).toBe(1n)
    expect(applyRatio(1000, 1n, 3n)).toBe(333)
    expect(percentOf(1, 3)).toBe(33.3)
    expect(percentOf(5, 0)).toBeNull()
  })
  it('bölme toplamı korur', () => {
    const parts = splitEvenly(1_000_000, 3)
    expect(parts).toEqual([333334, 333333, 333333])
    expect(parts.reduce((a, b) => a + b, 0)).toBe(1_000_000)
    for (const n of [1, 2, 6, 7, 9, 12, 18, 24, 36]) for (const total of [1, 99, 100_01, 999_999_99, 12_345_67]) {
      expect(splitEvenly(total, n).reduce((a, b) => a + b, 0)).toBe(total)
    }
  })
})
