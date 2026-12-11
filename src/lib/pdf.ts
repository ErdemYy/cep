/**
 * Yerel PDF rapor üretimi (pdf-lib + fontkit). Türkçe karakterler ve ₺ için Inter TTF gömülür.
 * Hiçbir veri ağ üzerinden gönderilmez; font dosyaları uygulamanın kendi statik varlıklarıdır.
 */
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import interRegularUrl from '../assets/fonts/Inter_400Regular.ttf?url'
import interSemiUrl from '../assets/fonts/Inter_600SemiBold.ttf?url'

export interface PdfTable { title: string; columns: string[]; widths: number[]; align?: ('l' | 'r')[]; rows: string[][] }
export interface PdfReport {
  title: string
  subtitle: string
  summary: [string, string][]
  tables: PdfTable[]
  footer: string
}

const A4: [number, number] = [595.28, 841.89]
const M = 44
const INK = rgb(0.09, 0.14, 0.11)
const MUTED = rgb(0.39, 0.44, 0.41)
const BRAND = rgb(0.08, 0.24, 0.16)
const LINE = rgb(0.88, 0.9, 0.88)

export async function buildPdf(report: PdfReport): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  const [regBytes, semiBytes] = await Promise.all([fetch(interRegularUrl).then(r => r.arrayBuffer()), fetch(interSemiUrl).then(r => r.arrayBuffer())])
  const reg = await doc.embedFont(regBytes, { subset: true })
  const semi = await doc.embedFont(semiBytes, { subset: true })
  doc.setTitle(report.title)
  doc.setCreator('Cep')
  doc.setProducer('Cep (yerel)')

  let page: PDFPage = doc.addPage(A4)
  let y = A4[1] - M
  const pages: PDFPage[] = [page]
  const newPage = () => { page = doc.addPage(A4); pages.push(page); y = A4[1] - M }
  const ensure = (h: number) => { if (y - h < M + 24) newPage() }
  const fit = (text: string, font: PDFFont, size: number, width: number) => {
    if (font.widthOfTextAtSize(text, size) <= width) return text
    let t = text
    while (t.length > 1 && font.widthOfTextAtSize(t + '…', size) > width) t = t.slice(0, -1)
    return t + '…'
  }

  page.drawRectangle({ x: M, y: y - 6, width: 22, height: 22, color: BRAND })
  page.drawText('Cep', { x: M + 30, y: y, size: 16, font: semi, color: BRAND })
  y -= 34
  page.drawText(report.title, { x: M, y, size: 20, font: semi, color: INK })
  y -= 18
  page.drawText(report.subtitle, { x: M, y, size: 10, font: reg, color: MUTED })
  y -= 26

  const colW = (A4[0] - 2 * M) / 2
  report.summary.forEach(([k, v], i) => {
    if (i % 2 === 0) ensure(36)
    const x = M + (i % 2) * colW
    page.drawText(k, { x, y, size: 9, font: reg, color: MUTED })
    page.drawText(fit(v, semi, 13, colW - 10), { x, y: y - 16, size: 13, font: semi, color: INK })
    if (i % 2 === 1 || i === report.summary.length - 1) y -= 40
  })

  for (const t of report.tables) {
    ensure(60)
    y -= 6
    page.drawText(t.title, { x: M, y, size: 12, font: semi, color: INK })
    y -= 18
    const header = () => {
      let x = M
      t.columns.forEach((c, i) => {
        const w = t.widths[i]!
        const right = t.align?.[i] === 'r'
        const text = fit(c, semi, 8.5, w - 6)
        page.drawText(text, { x: right ? x + w - 6 - semi.widthOfTextAtSize(text, 8.5) : x, y, size: 8.5, font: semi, color: MUTED })
        x += w
      })
      y -= 6
      page.drawLine({ start: { x: M, y }, end: { x: A4[0] - M, y }, thickness: 0.6, color: LINE })
      y -= 12
    }
    header()
    if (t.rows.length === 0) {
      page.drawText('Kayıt yok.', { x: M, y, size: 9, font: reg, color: MUTED })
      y -= 16
    }
    for (const row of t.rows) {
      if (y < M + 40) { newPage(); header() }
      let x = M
      row.forEach((cell, i) => {
        const w = t.widths[i]!
        const right = t.align?.[i] === 'r'
        const text = fit(cell, reg, 9, w - 6)
        page.drawText(text, { x: right ? x + w - 6 - reg.widthOfTextAtSize(text, 9) : x, y, size: 9, font: reg, color: INK })
        x += w
      })
      y -= 15
    }
    y -= 12
  }

  pages.forEach((p, i) => {
    p.drawText(report.footer, { x: M, y: 24, size: 7.5, font: reg, color: MUTED })
    const n = `${i + 1} / ${pages.length}`
    p.drawText(n, { x: A4[0] - M - reg.widthOfTextAtSize(n, 7.5), y: 24, size: 7.5, font: reg, color: MUTED })
  })
  return doc.save()
}
