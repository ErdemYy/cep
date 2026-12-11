// Cep marka varlıklarını üretir: sembol, wordmark (Plus Jakarta Sans ExtraBold glif yolları), favicon, PWA ikonları.
import fontkit from '@pdf-lib/fontkit'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const out = 'public/brand'
mkdirSync(out, { recursive: true })
mkdirSync('src/assets/brand', { recursive: true })

const PALETTE = {
  light: { blade: '#143D2A', pill: '#A9C4AE', text: '#143D2A' },
  dark: { blade: '#A0E9B2', pill: '#4E7A5C', text: '#F3F6F4' },
}

// Sembol: cebe yerleşen bir kart. Koyu eğik bıçak + açık kapsül; yalnızca "C" harfi değildir.
const symbolShapes = (p) => `
  <rect x="20" y="34" width="36" height="17" rx="8.5" fill="${p.pill}"/>
  <path d="M15.2 46.6 L33.6 16.9 A6 6 0 0 1 38.7 14 L47.8 14 A3.4 3.4 0 0 1 50.7 19.2 L32.3 48.9 A6 6 0 0 1 27.2 51.8 L18.1 51.8 A3.4 3.4 0 0 1 15.2 46.6 Z" fill="${p.blade}"/>`

const symbol = (p) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 8 52 52" width="64" height="64" role="img" aria-label="Cep">${symbolShapes(p)}</svg>`

writeFileSync(`${out}/cep-symbol.svg`, symbol(PALETTE.light))
writeFileSync(`${out}/cep-symbol-dark.svg`, symbol(PALETTE.dark))

// Wordmark glif yolları
const font = fontkit.create(readFileSync('node_modules/@expo-google-fonts/plus-jakarta-sans/800ExtraBold/PlusJakartaSans_800ExtraBold.ttf'))
const run = font.layout('Cep')
let x = 0
const paths = []
const upm = font.unitsPerEm
for (let i = 0; i < run.glyphs.length; i++) {
  const g = run.glyphs[i]
  const pos = run.positions[i]
  const d = g.path.translate(x + pos.xOffset, 0).scale(1, -1).toSVG()
  paths.push(d)
  x += pos.xAdvance - (i < run.glyphs.length - 1 ? upm * 0.02 : 0)
}
const asc = font.ascent, desc = font.descent
const textHeight = asc - desc
const textW = x
// Birleşik logo: sembol (yükseklik ~ cap height oranı) + boşluk + wordmark
const capH = font.capHeight
const scale = 40 / capH // wordmark cap yüksekliği 40 birim
const wordW = textW * scale
const lockup = (p) => {
  const symSize = 58
  const gap = 12
  const W = Math.ceil(symSize + gap + wordW + 2)
  const H = 64
  const baseline = 51
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Cep">
  <g transform="translate(0 3) scale(${symSize / 52}) translate(-8 -8)">${symbolShapes(p)}</g>
  <g transform="translate(${symSize + gap} ${baseline}) scale(${scale})" fill="${p.text}">${paths.map(d => `<path d="${d}"/>`).join('')}</g>
</svg>`
}
writeFileSync(`${out}/cep-logo.svg`, lockup(PALETTE.light))
writeFileSync(`${out}/cep-logo-dark.svg`, lockup(PALETTE.dark))
const wordOnly = (fill) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-asc * scale} ${Math.ceil(wordW)} ${Math.ceil(textHeight * scale)}" fill="${fill}" role="img" aria-label="Cep"><g transform="scale(${scale})">${paths.map(d => `<path d="${d}"/>`).join('')}</g></svg>`
writeFileSync(`${out}/cep-wordmark.svg`, wordOnly(PALETTE.light.text))
writeFileSync(`${out}/cep-wordmark-dark.svg`, wordOnly(PALETTE.dark.text))
// Uygulama içi bileşen için yol verisi
writeFileSync('src/assets/brand/wordmark.ts', `// Üretildi: scripts/generate-assets.mjs — Plus Jakarta Sans ExtraBold (OFL) glifleri\nexport const WORDMARK = ${JSON.stringify({ paths, width: Math.ceil(wordW), scale, ascent: asc * scale, height: textHeight * scale })}\n`)

// Favicon (koyu tema tarayıcı sekmesi için media query)
writeFileSync(`${out}/favicon.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 8 52 52"><style>.b{fill:#143D2A}.p{fill:#A9C4AE}@media (prefers-color-scheme: dark){.b{fill:#A0E9B2}.p{fill:#4E7A5C}}</style>
  <rect class="p" x="20" y="34" width="36" height="17" rx="8.5"/>
  <path class="b" d="M15.2 46.6 L33.6 16.9 A6 6 0 0 1 38.7 14 L47.8 14 A3.4 3.4 0 0 1 50.7 19.2 L32.3 48.9 A6 6 0 0 1 27.2 51.8 L18.1 51.8 A3.4 3.4 0 0 1 15.2 46.6 Z"/></svg>`)

// Uygulama ikonu: opak orman yeşili zemin + mint/adaçayı sembol. Maskable: sembol %60 güvenli alan içinde.
const iconSvg = (size, safe) => {
  const inner = size * safe
  const off = (size - inner) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1B4A33"/><stop offset="1" stop-color="#0F2E20"/></linearGradient></defs>
  <rect width="${size}" height="${size}" fill="url(#g)"/>
  <g transform="translate(${off} ${off}) scale(${inner / 52}) translate(-8 -8)">${symbolShapes({ blade: '#A0E9B2', pill: '#5F8F6C' })}</g></svg>`
}
const targets = [
  ['apple-touch-icon.png', 180, 0.62],
  ['icon-192.png', 192, 0.66],
  ['icon-512.png', 512, 0.66],
  ['maskable-192.png', 192, 0.5],
  ['maskable-512.png', 512, 0.5],
]
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ deviceScaleFactor: 1 })
for (const [name, size, safe] of targets) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<html><body style="margin:0">${iconSvg(size, safe)}</body></html>`)
  await page.locator('svg').screenshot({ path: `${out}/${name}`, omitBackground: false })
}
// Okunabilirlik kontrolü için 16/32/48 px önizleme
await page.setViewportSize({ width: 400, height: 120 })
await page.setContent(`<html><body style="margin:0;padding:16px;display:flex;gap:24px;align-items:center;background:#fff">
  ${[16, 32, 48, 64].map(s => `<img src="data:image/svg+xml;base64,${Buffer.from(iconSvg(s, 0.62)).toString('base64')}" width="${s}" height="${s}">`).join('')}
  ${[16, 32].map(s => `<img src="data:image/svg+xml;base64,${Buffer.from(symbol(PALETTE.light)).toString('base64')}" width="${s}" height="${s}">`).join('')}
</body></html>`)
mkdirSync('.work', { recursive: true })
await page.screenshot({ path: '.work/icon-small-sizes.png' })
await browser.close()
console.log('Marka varlıkları üretildi.')
