/**
 * Cep para çekirdeği.
 * Bütün tutarlar para biriminin küçük birimi (kuruş, cent) cinsinden güvenli tam sayı olarak tutulur.
 * Kayan noktalı sayılar hiçbir parasal toplama veya çarpmada kullanılmaz.
 */

export const CURRENCIES = {
  TRY: { code: 'TRY', symbol: '₺', name: 'Türk Lirası', digits: 2 },
  USD: { code: 'USD', symbol: '$', name: 'ABD Doları', digits: 2 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', digits: 2 },
  GBP: { code: 'GBP', symbol: '£', name: 'İngiliz Sterlini', digits: 2 },
} as const

export type CurrencyCode = keyof typeof CURRENCIES
export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[]

/** Bir tek kayıt için izin verilen en büyük mutlak tutar: 1 trilyon ana birim. */
export const MAX_MAJOR = 1_000_000_000_000n
export const MAX_MINOR = 100_000_000_000_000 // 1e14, Number.MAX_SAFE_INTEGER (≈9e15) sınırının çok altında

export function isCurrency(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(CURRENCIES, value)
}

export function digitsOf(currency: CurrencyCode): number {
  return CURRENCIES[currency].digits
}

export class MoneyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MoneyError'
  }
}

/** Değerin geçerli, sınırlar içinde bir küçük birim tam sayısı olduğunu doğrular. */
export function assertMinor(value: number, label = 'Tutar'): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isSafeInteger(value)) {
    throw new MoneyError(`${label} geçerli bir tam sayı değil.`)
  }
  if (Math.abs(value) > MAX_MINOR) throw new MoneyError(`${label} izin verilen sınırı aşıyor.`)
  return value
}

export function isValidMinor(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && Math.abs(value) <= MAX_MINOR
}

/** Güvenli toplama: her ara toplamda taşma denetlenir. */
export function sumMinor(values: Iterable<number>): number {
  let total = 0
  for (const v of values) {
    total += v
    if (!Number.isSafeInteger(total)) throw new MoneyError('Toplam güvenli sayı aralığını aştı.')
  }
  return total
}

export function addMinor(a: number, b: number): number {
  const r = a + b
  if (!Number.isSafeInteger(r)) throw new MoneyError('Toplam güvenli sayı aralığını aştı.')
  return r
}

/**
 * Kullanıcı girdisini küçük birime çevirir. Türkçe biçimi esas alır:
 * "1.250,50" → 125050, "1250,5" → 125050, "1250" → 125000.
 * Belirsiz biçimler (ör. "1,250.50" veya üç ondalık) reddedilir; tahmin yürütülmez.
 */
export function parseAmountInput(raw: string, currency: CurrencyCode = 'TRY', options: { allowZero?: boolean } = {}): { ok: true; minor: number } | { ok: false; error: string } {
  const digits = digitsOf(currency)
  const text = raw.replace(/[\s\u00A0₺$€£]/g, '').replace(/^\+/, '')
  if (text === '') return { ok: false, error: 'Tutar girin.' }
  if (text.startsWith('-') || text.startsWith('−')) return { ok: false, error: 'Tutar pozitif olmalı.' }
  if (!/^[0-9.,]+$/.test(text)) return { ok: false, error: 'Yalnızca rakam, nokta ve virgül kullanın.' }
  const commaCount = (text.match(/,/g) ?? []).length
  if (commaCount > 1) return { ok: false, error: 'Ondalık ayırıcı olarak tek virgül kullanın.' }
  let intPart: string
  let fracPart = ''
  if (commaCount === 1) {
    const [i, f] = text.split(',') as [string, string]
    intPart = i
    fracPart = f
    if (intPart.includes('.') && !/^\d{1,3}(\.\d{3})+$/.test(intPart)) return { ok: false, error: 'Binlik ayırıcı noktaları hatalı.' }
  } else if (text.includes('.')) {
    // Yalnızca nokta varsa: "1.250" veya "1.250.000" binlik ayırıcıdır.
    if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
      intPart = text
    } else if (digits > 0 && new RegExp(`^\\d+\\.\\d{1,${Math.min(digits, 2)}}$`).test(text)) {
      // Tek nokta ve 1-2 basamak: ondalık klavyesi nokta üreten cihazlar için kesin ondalık kabul edilir.
      ;[intPart, fracPart] = text.split('.') as [string, string]
    } else {
      return { ok: false, error: 'Ondalık için virgül kullanın (ör. 12,50).' }
    }
  } else {
    intPart = text
  }
  intPart = intPart.replace(/\./g, '')
  if (intPart === '') intPart = '0'
  if (!/^\d+$/.test(intPart) || (fracPart !== '' && !/^\d+$/.test(fracPart))) return { ok: false, error: 'Tutar biçimi geçersiz.' }
  if (fracPart.length > digits) return { ok: false, error: digits === 0 ? 'Bu para birimi küsurat kabul etmez.' : `En fazla ${digits} ondalık basamak girin.` }
  const major = BigInt(intPart)
  if (major >= MAX_MAJOR) return { ok: false, error: 'Tutar çok büyük.' }
  const minor = major * 10n ** BigInt(digits) + BigInt((fracPart + '0'.repeat(digits)).slice(0, digits) || '0')
  const n = Number(minor)
  if (n === 0 && !options.allowZero) return { ok: false, error: 'Tutar sıfırdan büyük olmalı.' }
  return { ok: true, minor: n }
}

/** Küçük birimi düzenlenebilir giriş metnine çevirir: 125050 → "1250,50". */
export function minorToInput(minor: number, currency: CurrencyCode = 'TRY'): string {
  const digits = digitsOf(currency)
  const neg = minor < 0
  const abs = BigInt(Math.abs(minor))
  const base = 10n ** BigInt(digits)
  const major = abs / base
  const frac = abs % base
  const fracText = digits > 0 && frac > 0n ? ',' + frac.toString().padStart(digits, '0') : ''
  return (neg ? '-' : '') + major.toString() + fracText
}

const formatters = new Map<string, Intl.NumberFormat>()
function formatter(currency: CurrencyCode, compact: boolean): Intl.NumberFormat {
  const key = currency + (compact ? ':c' : '')
  let f = formatters.get(key)
  if (!f) {
    const digits = digitsOf(currency)
    f = new Intl.NumberFormat('tr-TR', compact
      ? { style: 'decimal', maximumFractionDigits: 0 }
      : { style: 'decimal', minimumFractionDigits: digits, maximumFractionDigits: digits })
    formatters.set(key, f)
  }
  return f
}

/** Ekranda gösterim: 125050 → "₺1.250,50", -75000 → "−₺750,00". Gösterim tek doğruluk kaynağı değildir. */
export function formatMoney(minor: number, currency: CurrencyCode = 'TRY', options: { sign?: 'auto' | 'always' | 'never'; whole?: boolean } = {}): string {
  const digits = digitsOf(currency)
  const abs = Math.abs(minor)
  const base = 10 ** digits
  // BigInt ile ayrıştırarak kayan nokta bölme hatası olmadan biçimlendir.
  const big = BigInt(abs)
  const majorBig = big / BigInt(base)
  const frac = Number(big % BigInt(base))
  const whole = options.whole ?? false
  const majorText = formatter(currency, true).format(majorBig)
  const text = whole || digits === 0 ? majorText : `${majorText},${String(frac).padStart(digits, '0')}`
  const symbol = CURRENCIES[currency].symbol
  const signMode = options.sign ?? 'auto'
  const prefix = minor < 0 && signMode !== 'never' ? '−' : minor > 0 && signMode === 'always' ? '+' : ''
  return `${prefix}${symbol}${text}`
}

/** Yuvarlama stratejisi: yarım değerler sıfırdan uzağa (ticari yuvarlama). Tek merkezden uygulanır. */
export function divRound(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) throw new MoneyError('Sıfıra bölme.')
  const neg = (numerator < 0n) !== (denominator < 0n)
  const n = numerator < 0n ? -numerator : numerator
  const d = denominator < 0n ? -denominator : denominator
  const q = n / d
  const r = n % d
  const rounded = r * 2n >= d ? q + 1n : q
  return neg ? -rounded : rounded
}

/** Ondalık oran metnini ölçekli tam sayıya çevirir. "34,1234" veya "34.1234" → 341234000000n (ölçek 1e10). */
export const RATE_SCALE = 10_000_000_000n
export function parseDecimal(raw: string, maxFraction = 10): bigint | null {
  const text = raw.trim().replace(',', '.')
  if (!/^\d{1,12}(\.\d{1,20})?$/.test(text)) return null
  const [i, f = ''] = text.split('.') as [string, string?]
  if ((f ?? '').length > maxFraction) return null
  const scaled = BigInt(i) * RATE_SCALE + BigInt(((f ?? '') + '0'.repeat(10)).slice(0, 10))
  return scaled
}

/** Yüzde (oran) uygular: tutar × (pay/payda), merkezi yuvarlama ile. */
export function applyRatio(minor: number, numerator: bigint, denominator: bigint): number {
  const r = divRound(BigInt(minor) * numerator, denominator)
  const n = Number(r)
  return assertMinor(n)
}

/** Yüzdeyi (0..∞) tek ondalık basamakla döndürür; payda sıfırsa null. Gösterim amaçlıdır. */
export function percentOf(part: number, whole: number): number | null {
  if (whole === 0) return null
  return Number(divRound(BigInt(part) * 1000n, BigInt(whole))) / 10
}

export function formatPercent(value: number | null, options: { sign?: boolean } = {}): string {
  if (value === null || !Number.isFinite(value)) return '—'
  const f = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1, minimumFractionDigits: 0 })
  const sign = options.sign && value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}%${f.format(Math.abs(value))}`
}

/** Bir toplamı n parçaya böler; parçaların toplamı tam olarak toplamı verir. Kalan kuruşlar ilk taksitlere eklenir. */
export function splitEvenly(totalMinor: number, parts: number): number[] {
  assertMinor(totalMinor)
  if (!Number.isInteger(parts) || parts < 1 || parts > 360) throw new MoneyError('Parça sayısı 1 ile 360 arasında olmalı.')
  const sign = totalMinor < 0 ? -1 : 1
  const abs = Math.abs(totalMinor)
  const base = Math.floor(abs / parts)
  const remainder = abs - base * parts
  return Array.from({ length: parts }, (_, i) => sign * (base + (i < remainder ? 1 : 0)))
}
