/**
 * Kanıt ekran görüntüleri — yalnızca tanıtım derlemesi ve sentetik veriyle (gerçek finansal veri yok).
 * Tümü Playwright tarayıcı emülasyonudur; fiziksel cihaz görüntüsü değildir.
 * Çalıştırma: npx playwright test --project=screenshots
 */
import { chromium, expect, test, type Browser, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { seed, fresh, onboard, PROD } from './helpers'

const OUT = 'docs/reports/evidence/final-release'
mkdirSync(OUT, { recursive: true })
const BASE = 'http://localhost:5192'
const HIDE = '.toast-region{display:none!important} *{caret-color:transparent!important}'

async function open(browser: Browser, w: number, h: number, scale = 2, mobile = true) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', baseURL: BASE, acceptDownloads: true })
  const page = await ctx.newPage()
  return { ctx, page }
}

async function shot(page: Page, name: string, opts: { full?: boolean } = {}) {
  await page.addStyleTag({ content: HIDE })
  await page.waitForTimeout(350)
  await page.screenshot({ path: join(OUT, name), fullPage: opts.full ?? false, animations: 'disabled' })
}

async function go(page: Page, path: string) {
  // Kapanan pencerenin ertelenmiş history.back() adımı bitmeden gezinilirse gezinme iptal olur.
  await page.waitForFunction(() => !document.querySelector('[role=dialog]') && !(history.state && 'cepSheet' in history.state)).catch(() => undefined)
  await page.waitForTimeout(50)
  await page.goto(path)
  await page.locator('h1').first().waitFor()
  await page.waitForTimeout(400)
}

async function setTheme(page: Page, theme: 'light' | 'dark') {
  await page.evaluate(t => localStorage.setItem('cep.theme', t), theme)
}

test.describe.configure({ mode: 'serial' })

test('telefon (390×844) açık ve koyu', async ({ browser }) => {
  test.setTimeout(900_000)
  const { ctx, page } = await open(browser, 390, 844)
  await fresh(page)
  await shot(page, 'onboarding.png')
  await page.getByRole('button', { name: 'Şimdilik Atla' }).click()
  await page.locator('h1').first().waitFor()
  await shot(page, 'empty-dashboard.png')

  await seed(page, 'light')
  await go(page, '/')
  await shot(page, 'dashboard-light.png')
  await go(page, '/hesaplar'); await shot(page, 'accounts-light.png')
  await go(page, '/hesaplar?sekme=kartlar'); await shot(page, 'credit-cards.png')
  await go(page, '/kartlar/sc-card'); await shot(page, 'credit-card-detail.png')
  await page.getByRole('heading', { name: 'Taksitli harcamalar' }).scrollIntoViewIfNeeded()
  await page.getByRole('heading', { name: 'Taksitli harcamalar' }).evaluate(el => el.closest('section')!.scrollIntoView({ block: 'start' }))
  await shot(page, 'installments.png')
  await go(page, '/butce'); await shot(page, 'budget-light.png')
  await go(page, '/butce?sekme=hedefler'); await shot(page, 'savings-goals.png')
  await go(page, '/analiz'); await shot(page, 'analytics-light.png')
  await go(page, '/abonelikler'); await shot(page, 'subscriptions.png')
  await go(page, '/takvim'); await shot(page, 'finance-calendar.png')
  await go(page, '/borclar'); await shot(page, 'debts.png')
  await go(page, '/varliklar'); await shot(page, 'assets.png')
  await go(page, '/islemler'); await shot(page, 'transaction-history.png')
  await go(page, '/islem/sc-tx-3'); await shot(page, 'transaction-detail.png')
  await go(page, '/islem/yeni?tur=gider')
  await page.getByLabel('Tutar').fill('1.250,50')
  await page.getByRole('button', { name: /^Hesap veya kart/ }).click()
  await page.getByRole('option', { name: /Günlük Kart/ }).click()
  await page.getByRole('button', { name: /^Kategori/ }).click()
  await page.getByRole('radio', { name: 'Market' }).click()
  await page.getByLabel('Açıklama').fill('Haftalık market')
  await shot(page, 'add-transaction.png')
  await go(page, '/araclar')
  await page.getByLabel('Hedef tutar').fill('60.000')
  await page.getByLabel('Mevcut birikim').fill('22.000')
  await page.getByLabel('Aylık ayırabileceğin tutar').fill('4.500')
  await shot(page, 'calculators.png')
  await go(page, '/ice-aktar')
  await page.locator('input[type=file]').setInputFiles({ name: 'ornek.csv', mimeType: 'text/csv', buffer: Buffer.from('﻿Tarih;Açıklama;Tutar;Tür;Kategori\r\n02.12.2026;Kırtasiye;145,90;gider;Eğitim\r\n03.12.2026;Kafe;-;gider;\r\n05.12.2026;Proje ödemesi;3.500,00;gelir;Freelance\r\n', 'utf8') })
  await page.getByRole('button', { name: /^Aktarılacak hesap/ }).click()
  await page.getByRole('option', { name: /Vadesiz Hesap/ }).click()
  await page.getByText('Önizleme ve doğrulama').scrollIntoViewIfNeeded()
  await shot(page, 'csv-import.png')
  await go(page, '/profil'); await shot(page, 'profile.png')
  await go(page, '/profil/gorunum'); await shot(page, 'theme-settings.png')
  await go(page, '/profil/verilerim'); await shot(page, 'data-management.png')
  await page.getByRole('button', { name: 'Yedek al' }).click()
  await page.getByLabel('Yedek parolası (en az 10 karakter)').fill('ornek-parola-123')
  await page.getByLabel('Parola (tekrar)').fill('ornek-parola-123')
  await shot(page, 'encrypted-backup.png')
  await page.keyboard.press('Escape')
  await go(page, '/')
  await page.getByRole('button', { name: 'Tutarları gizle' }).click()
  await shot(page, 'privacy-mode.png')
  await page.getByRole('button', { name: 'Tutarları göster' }).click()

  // Raporlar: PDF üret ve sakla
  await go(page, '/raporlar')
  const dl = page.waitForEvent('download')
  await page.getByRole('button', { name: 'PDF raporu' }).click()
  await (await dl).saveAs('.work/ornek-rapor.pdf')

  // Koyu tema
  await setTheme(page, 'dark')
  await go(page, '/'); await shot(page, 'dashboard-dark.png')
  await go(page, '/hesaplar'); await shot(page, 'accounts-dark.png')
  await go(page, '/butce'); await shot(page, 'budget-dark.png')
  await go(page, '/analiz'); await shot(page, 'analytics-dark.png')
  // Referans karşılaştırması için koyu ekranlar
  await go(page, '/varliklar'); await shot(page, '../../../../.work/ref-dark-assets.png')
  await go(page, '/analiz?tur=akis'); await shot(page, '../../../../.work/ref-dark-summary.png')
  await go(page, '/abonelikler'); await shot(page, '../../../../.work/ref-dark-subs.png')
  await go(page, '/butce?sekme=hedefler'); await shot(page, '../../../../.work/ref-dark-goals.png')
  await setTheme(page, 'light')
  await go(page, '/kartlar/sc-card'); await shot(page, '../../../../.work/ref-light-cards.png')

  // Çevrimdışı
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated', null, { timeout: 30_000 })
  await page.reload()
  await ctx.setOffline(true)
  await go(page, '/')
  await page.evaluate(() => {
    const b = document.createElement('div')
    b.className = 'banner'
    b.setAttribute('role', 'status')
    b.style.cssText = 'margin:12px 18px 0'
    b.textContent = 'Kanıt notu: Bu görüntü ağ bağlantısı kapalıyken (Playwright çevrimdışı modu) alındı.'
    document.querySelector('.page')?.prepend(b)
  })
  await shot(page, 'offline-dashboard.png')
  await ctx.setOffline(false)
  await ctx.close()
})

test('tablet, android ve masaüstü', async ({ browser }) => {
  test.setTimeout(900_000)
  const sizes: [string, number, number, number, boolean, 'light' | 'dark', string][] = [
    ['android-phone.png', 412, 915, 2, true, 'light', '/'],
    ['android-tablet.png', 800, 1280, 1.5, true, 'light', '/analiz'],
    ['ipad-portrait.png', 820, 1180, 2, true, 'light', '/'],
    ['ipad-landscape.png', 1180, 820, 2, true, 'dark', '/'],
    ['desktop-light.png', 1440, 900, 1, false, 'light', '/'],
    ['desktop-dark.png', 1440, 900, 1, false, 'dark', '/'],
  ]
  for (const [name, w, h, s, m, theme, path] of sizes) {
    const { ctx, page } = await open(browser, w, h, s, m)
    // Her tarayıcı bağlamının depolaması ayrıdır; her boyut için sentetik veri yeniden yüklenir.
    await seed(page, theme)
    await setTheme(page, theme)
    await go(page, path)
    await shot(page, name)
    await ctx.close()
  }
})

test('PDF raporu görüntüsü', async () => {
  // Tam Chrome (channel) PDF görüntüleyiciyle sayfayı işler; yalnızca kanıt görüntüsü içindir.
  let b: Browser | null = null
  try { b = await chromium.launch({ channel: 'chrome' }) } catch { test.skip(true, 'Chrome kanalı yok') }
  const page = await b!.newPage({ viewport: { width: 900, height: 1100 } })
  await page.goto('file:///' + join(process.cwd(), '.work/ornek-rapor.pdf').replace(/\\/g, '/'))
  await page.waitForTimeout(2500)
  await page.screenshot({ path: join(OUT, 'pdf-report.png') })
  await b!.close()
})

test('üretim: tanıtım verisi yüklenmez (kanıt)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  await fresh(page, PROD)
  await onboard(page)
  await expect(page.getByText('İlk hesabını oluştur')).toBeVisible()
  writeFileSync('.work/prod-empty-check.txt', 'ok')
  await ctx.close()
})
