import type { ExchangeRate } from './types'
import { RATE_SCALE, divRound, digitsOf, parseDecimal, type CurrencyCode } from './money'
import type { ISODate } from './dates'

export interface RateTable {
  get(from: CurrencyCode, to: CurrencyCode): { scaled: bigint; date: ISODate } | null
}

/** Her parite için (tarihe göre) en güncel manuel kuru seçer. Ters kur ve tek ara birimli çapraz kur desteklenir. */
export function buildRateTable(rates: ExchangeRate[], asOf?: ISODate): RateTable {
  const latest = new Map<string, { scaled: bigint; date: ISODate }>()
  for (const r of rates) {
    if (asOf && r.date > asOf) continue
    const scaled = parseDecimal(r.rate)
    if (scaled === null || scaled <= 0n) continue
    const key = `${r.from}>${r.to}`
    const prev = latest.get(key)
    if (!prev || r.date > prev.date) latest.set(key, { scaled, date: r.date })
  }
  const direct = (from: CurrencyCode, to: CurrencyCode): { scaled: bigint; date: ISODate } | null => {
    if (from === to) return { scaled: RATE_SCALE, date: '1900-01-01' }
    const d = latest.get(`${from}>${to}`)
    const inv = latest.get(`${to}>${from}`)
    if (d && (!inv || d.date >= inv.date)) return d
    if (inv) return { scaled: divRound(RATE_SCALE * RATE_SCALE, inv.scaled), date: inv.date }
    return null
  }
  return {
    get(from, to) {
      const d = direct(from, to)
      if (d) return d
      const via = new Set<CurrencyCode>()
      for (const key of latest.keys()) {
        const [a, b] = key.split('>') as [CurrencyCode, CurrencyCode]
        via.add(a)
        via.add(b)
      }
      for (const mid of via) {
        if (mid === from || mid === to) continue
        const a = direct(from, mid)
        const b = direct(mid, to)
        if (a && b) return { scaled: divRound(a.scaled * b.scaled, RATE_SCALE), date: a.date < b.date ? a.date : b.date }
      }
      return null
    },
  }
}

/** Küçük birimli tutarı hedef para birimine çevirir; kur yoksa null döner (tahmin yapılmaz). */
export function convertMinor(minor: number, from: CurrencyCode, to: CurrencyCode, table: RateTable): number | null {
  if (from === to) return minor
  const rate = table.get(from, to)
  if (!rate) return null
  const digitDiff = digitsOf(to) - digitsOf(from)
  let numerator = BigInt(minor) * rate.scaled
  let denominator = RATE_SCALE
  if (digitDiff > 0) numerator *= 10n ** BigInt(digitDiff)
  if (digitDiff < 0) denominator *= 10n ** BigInt(-digitDiff)
  return Number(divRound(numerator, denominator))
}

export interface ConvertedTotal {
  total: number
  currency: CurrencyCode
  /** Kur bulunamadığı için toplama katılamayan tutarlar, para birimine göre */
  missing: Partial<Record<CurrencyCode, number>>
  complete: boolean
}

export function convertedTotal(items: Iterable<{ minor: number; currency: CurrencyCode }>, target: CurrencyCode, table: RateTable): ConvertedTotal {
  let total = 0
  const missing: Partial<Record<CurrencyCode, number>> = {}
  for (const item of items) {
    if (item.minor === 0) continue
    const c = convertMinor(item.minor, item.currency, target, table)
    if (c === null) missing[item.currency] = (missing[item.currency] ?? 0) + item.minor
    else total += c
  }
  return { total, currency: target, missing, complete: Object.keys(missing).length === 0 }
}
