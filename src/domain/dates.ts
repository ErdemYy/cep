/**
 * Takvim tarihleri "YYYY-MM-DD" biçiminde, saat dilimi taşımayan yerel tarih olarak saklanır.
 * UTC dönüşümü yapılmaz; böylece gece yarısı veya yaz saati değişikliğinde işlem günü kaymaz.
 * Tarih aritmetiği Date.UTC üzerinden yapılır (UTC'de yaz saati yoktur), sonuç yine yerel takvim günüdür.
 */

export type ISODate = string // YYYY-MM-DD
export type MonthKey = string // YYYY-MM

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/

export function isISODate(value: unknown): value is ISODate {
  if (typeof value !== 'string') return false
  const m = ISO_RE.exec(value)
  if (!m) return false
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3])
  return y >= 1900 && y <= 2200 && mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(y, mo)
}

export function parts(date: ISODate): { y: number; m: number; d: number } {
  const match = ISO_RE.exec(date)
  if (!match) throw new Error(`Geçersiz tarih: ${date}`)
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) }
}

export function make(y: number, m: number, d: number): ISODate {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}

export function daysInMonth(y: number, m: number): number {
  return [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] ?? 30
}

/** Cihazın yerel takvimine göre bugünün tarihi (UTC değil). */
export function todayISO(now: Date = new Date()): ISODate {
  return make(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

function toUTCDays(date: ISODate): number {
  const { y, m, d } = parts(date)
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}

function fromUTCDays(days: number): ISODate {
  const dt = new Date(days * 86_400_000)
  return make(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}

export function addDays(date: ISODate, n: number): ISODate {
  return fromUTCDays(toUTCDays(date) + n)
}

export function diffDays(a: ISODate, b: ISODate): number {
  return toUTCDays(a) - toUTCDays(b)
}

/** Ay ekler; gün, hedef ayın uzunluğuna kırpılır. anchorDay verilirse 31 → 28/29/30 → 31 kayması olmaz. */
export function addMonths(date: ISODate, n: number, anchorDay?: number): ISODate {
  const { y, m, d } = parts(date)
  const total = y * 12 + (m - 1) + n
  const ny = Math.floor(total / 12)
  const nm = (total % 12) + 1
  const day = Math.min(anchorDay ?? d, daysInMonth(ny, nm))
  return make(ny, nm, day)
}

export function clampDay(y: number, m: number, day: number): ISODate {
  return make(y, m, Math.min(Math.max(1, day), daysInMonth(y, m)))
}

export function monthKey(date: ISODate): MonthKey {
  return date.slice(0, 7)
}

export function monthStart(key: MonthKey): ISODate {
  return `${key}-01`
}

export function monthEnd(key: MonthKey): ISODate {
  const [y, m] = key.split('-').map(Number) as [number, number]
  return make(y, m, daysInMonth(y, m))
}

export function shiftMonth(key: MonthKey, n: number): MonthKey {
  return monthKey(addMonths(monthStart(key), n))
}

/** Pazartesi ile başlayan hafta. */
export function weekStart(date: ISODate): ISODate {
  const days = toUTCDays(date)
  const dow = (new Date(days * 86_400_000).getUTCDay() + 6) % 7
  return fromUTCDays(days - dow)
}

export function dayOfWeek(date: ISODate): number {
  return (new Date(toUTCDays(date) * 86_400_000).getUTCDay() + 6) % 7
}

export function inRange(date: ISODate, from: ISODate, to: ISODate): boolean {
  return date >= from && date <= to
}

export function eachDay(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = []
  const end = toUTCDays(to)
  for (let d = toUTCDays(from); d <= end && out.length < 4000; d++) out.push(fromUTCDays(d))
  return out
}

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const MONTHS_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
export const WEEKDAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']

export function monthLabel(key: MonthKey): string {
  const [y, m] = key.split('-').map(Number) as [number, number]
  return `${MONTHS[m - 1]} ${y}`
}

export function formatDate(date: ISODate, style: 'long' | 'short' | 'day' = 'long'): string {
  const { y, m, d } = parts(date)
  if (style === 'short') return `${d} ${MONTHS_SHORT[m - 1]}`
  if (style === 'day') return `${d} ${MONTHS[m - 1]}`
  return `${d} ${MONTHS[m - 1]} ${y}`
}

export function relativeDayLabel(date: ISODate, today: ISODate): string {
  const diff = diffDays(date, today)
  if (diff === 0) return 'Bugün'
  if (diff === -1) return 'Dün'
  if (diff === 1) return 'Yarın'
  return formatDate(date, parts(date).y === parts(today).y ? 'day' : 'long')
}
