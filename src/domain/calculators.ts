/**
 * Finansal hesaplayıcılar. Sonuçlar tahmindir: vergi, stopaj, komisyon ve enflasyon dahil değildir.
 * Oranlar kullanıcı tarafından girilir; hiçbir banka ürününün gerçek getirisi değildir.
 */
import { divRound } from './money'

export const LIMITS = { maxMinor: 100_000_000_000_00, maxRatePercent: 1000, maxMonths: 1200 }

export type CalcResult<T> = { ok: true; value: T } | { ok: false; error: string }

function checkMinor(v: number, label: string): string | null {
  if (!Number.isSafeInteger(v) || v < 0 || v > LIMITS.maxMinor) return `${label} geçersiz veya çok büyük.`
  return null
}

/** Oranı onbinde bir hassasiyetle tam sayıya çevirir (12,5% → 125000 / 1e6). */
export function rateToMicros(percent: number): number {
  return Math.round(percent * 10_000)
}

export function savingsTime(currentMinor: number, targetMinor: number, monthlyMinor: number): CalcResult<{ months: number | null; remainingMinor: number }> {
  const e = checkMinor(currentMinor, 'Mevcut birikim') ?? checkMinor(targetMinor, 'Hedef') ?? checkMinor(monthlyMinor, 'Aylık katkı')
  if (e) return { ok: false, error: e }
  if (targetMinor <= 0) return { ok: false, error: 'Hedef sıfırdan büyük olmalı.' }
  const remaining = Math.max(0, targetMinor - currentMinor)
  if (remaining === 0) return { ok: true, value: { months: 0, remainingMinor: 0 } }
  if (monthlyMinor === 0) return { ok: true, value: { months: null, remainingMinor: remaining } }
  return { ok: true, value: { months: Math.ceil(remaining / monthlyMinor), remainingMinor: remaining } }
}

export function budgetSplit(incomeMinor: number, percents: number[]): CalcResult<{ amounts: number[]; unallocatedMinor: number; totalPercent: number }> {
  const e = checkMinor(incomeMinor, 'Gelir')
  if (e) return { ok: false, error: e }
  if (percents.some(p => !Number.isFinite(p) || p < 0 || p > 100)) return { ok: false, error: 'Yüzdeler 0–100 arasında olmalı.' }
  const micros = percents.map(rateToMicros)
  const totalMicros = micros.reduce((a, b) => a + b, 0)
  if (totalMicros > 1_000_000) return { ok: false, error: 'Yüzdelerin toplamı %100’ü aşıyor.' }
  const amounts = micros.map(m => Number(divRound(BigInt(incomeMinor) * BigInt(m), 1_000_000n)))
  const used = amounts.reduce((a, b) => a + b, 0)
  return { ok: true, value: { amounts, unallocatedMinor: incomeMinor - used, totalPercent: totalMicros / 10_000 } }
}

export function simpleInterest(principalMinor: number, annualPercent: number, months: number): CalcResult<{ interestMinor: number; totalMinor: number }> {
  const e = checkMinor(principalMinor, 'Anapara')
  if (e) return { ok: false, error: e }
  if (!Number.isFinite(annualPercent) || annualPercent < 0 || annualPercent > LIMITS.maxRatePercent) return { ok: false, error: 'Faiz oranı 0–1000 arasında olmalı.' }
  if (!Number.isInteger(months) || months < 1 || months > LIMITS.maxMonths) return { ok: false, error: 'Süre 1–1200 ay olmalı.' }
  const interest = Number(divRound(BigInt(principalMinor) * BigInt(rateToMicros(annualPercent)) * BigInt(months), 1_000_000n * 12n))
  return { ok: true, value: { interestMinor: interest, totalMinor: principalMinor + interest } }
}

export type Compounding = 1 | 4 | 12 | 365
export function compoundInterest(principalMinor: number, annualPercent: number, years: number, perYear: Compounding, monthlyContributionMinor = 0): CalcResult<{ totalMinor: number; contributedMinor: number; interestMinor: number }> {
  const e = checkMinor(principalMinor, 'Anapara') ?? checkMinor(monthlyContributionMinor, 'Düzenli katkı')
  if (e) return { ok: false, error: e }
  if (!Number.isFinite(annualPercent) || annualPercent < 0 || annualPercent > 200) return { ok: false, error: 'Bileşik faizde oran 0–200 arasında olmalı.' }
  if (!Number.isFinite(years) || years <= 0 || years > 100 || !Number.isInteger(years * 12)) return { ok: false, error: 'Süre 1 ay ile 100 yıl arasında olmalı.' }
  // Aylık adımlarla simülasyon; her adımda kuruşa yuvarlanır (merkezi yuvarlama).
  const SCALE = 1_000_000_000_000n
  const periodRate = BigInt(Math.round((annualPercent / 100 / perYear) * 1e12))
  let balance = BigInt(principalMinor)
  let contributed = BigInt(principalMinor)
  const totalMonths = Math.round(years * 12)
  const days = 365
  for (let m = 1; m <= totalMonths; m++) {
    if (perYear === 12) balance = balance + divRound(balance * periodRate, SCALE)
    else if (perYear === 365) {
      const steps = Math.round((days * m) / 12) - Math.round((days * (m - 1)) / 12)
      for (let s = 0; s < steps; s++) balance = balance + divRound(balance * periodRate, SCALE)
    } else if (m % (12 / perYear) === 0) balance = balance + divRound(balance * periodRate, SCALE)
    if (monthlyContributionMinor > 0) {
      balance += BigInt(monthlyContributionMinor)
      contributed += BigInt(monthlyContributionMinor)
    }
    if (balance > BigInt(Number.MAX_SAFE_INTEGER)) return { ok: false, error: 'Sonuç güvenli hesaplama sınırını aşıyor.' }
  }
  return { ok: true, value: { totalMinor: Number(balance), contributedMinor: Number(contributed), interestMinor: Number(balance - contributed) } }
}
