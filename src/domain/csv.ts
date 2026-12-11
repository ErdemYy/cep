/**
 * CSV yardımcıları. Dışa aktarmada formül enjeksiyonu engellenir; içe aktarmada
 * Türkçe (noktalı virgül + virgüllü ondalık) ve standart (virgül) ayırıcılar algılanır.
 */
import { isISODate, make, type ISODate } from './dates'

const DANGEROUS = /^[=+\-@\t\r]/

/** Hücre değerini güvenli hâle getirir: formül başlangıçları tek tırnakla etkisizleştirilir. */
export function safeCell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? '' : String(value)
  if (DANGEROUS.test(text)) text = "'" + text
  if (/[";\n\r,]/.test(text)) text = '"' + text.replace(/"/g, '""') + '"'
  return text
}

export function toCSV(rows: (string | number | null | undefined)[][], delimiter = ';'): string {
  // Excel'in UTF-8 algılaması için BOM eklenir.
  return '\uFEFF' + rows.map(r => r.map(safeCell).join(delimiter)).join('\r\n') + '\r\n'
}

export function detectDelimiter(text: string): ';' | ',' | '\t' {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ''
  const counts = { ';': 0, ',': 0, '\t': 0 }
  let inQuotes = false
  for (const ch of firstLine) {
    if (ch === '"') inQuotes = !inQuotes
    else if (!inQuotes && ch in counts) counts[ch as ';' | ',' | '\t']++
  }
  if (counts[';'] >= counts[','] && counts[';'] >= counts['\t'] && counts[';'] > 0) return ';'
  if (counts['\t'] > counts[',']) return '\t'
  return ','
}

export const CSV_LIMITS = { maxBytes: 5 * 1024 * 1024, maxRows: 20_000, maxCols: 40, maxCell: 2000 }

/** RFC 4180 uyumlu ayrıştırıcı (tırnaklı alanlar, kaçışlı tırnak, CRLF). */
export function parseCSV(text: string, delimiter?: string): { rows: string[][]; error?: string } {
  if (text.length > CSV_LIMITS.maxBytes) return { rows: [], error: 'Dosya çok büyük (en fazla 5 MB).' }
  const src = text.replace(/^\uFEFF/, '')
  const d = delimiter ?? detectDelimiter(src)
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let q = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (q) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++ } else q = false
      } else cell += ch
      continue
    }
    if (ch === '"' && cell === '') q = true
    else if (ch === d) { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(cell); cell = ''
      if (row.some(c => c.trim() !== '')) rows.push(row)
      row = []
      if (rows.length > CSV_LIMITS.maxRows + 1) return { rows: [], error: `En fazla ${CSV_LIMITS.maxRows} satır içe aktarılabilir.` }
    } else cell += ch
    if (cell.length > CSV_LIMITS.maxCell) return { rows: [], error: 'Bir hücre çok uzun.' }
  }
  row.push(cell)
  if (row.some(c => c.trim() !== '')) rows.push(row)
  if (rows.some(r => r.length > CSV_LIMITS.maxCols)) return { rows: [], error: 'Çok fazla sütun var.' }
  return { rows }
}

/** Tarih: YYYY-MM-DD, GG.AA.YYYY veya GG/AA/YYYY. Ay/gün sırası tahmin edilmez (Türkçe sıra esas). */
export function parseDateCell(raw: string): ISODate | null {
  const t = raw.trim()
  if (isISODate(t)) return t
  const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(t)
  if (!m) return null
  const iso = make(Number(m[3]), Number(m[2]), Number(m[1]))
  return isISODate(iso) ? iso : null
}

export function stripFormulaGuard(value: string): string {
  return value.startsWith("'") && DANGEROUS.test(value.slice(1)) ? value.slice(1) : value
}
