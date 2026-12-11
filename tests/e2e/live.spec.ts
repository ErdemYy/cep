/** Canlı yayın doğrulaması — yalnızca LIVE_URL verildiğinde çalışır. Veri yazmaz; yalnızca okur ve ekran görüntüsü alır. */
import { expect, test } from '@playwright/test'
const LIVE = process.env.LIVE_URL
test.skip(!LIVE, 'LIVE_URL tanımlı değil')

test.setTimeout(120_000)
test('canlı: boş kurulum, tanıtım verisi yok, dış istek yok, çevrimdışı açılış', async ({ page, context }) => {
  const external: string[] = []
  page.on('request', r => { const u = r.url(); if (!u.startsWith(LIVE!) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u) })
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`${LIVE}/__showcase?tema=dark`)
  await expect(page.getByRole('button', { name: 'Başlayalım' })).toBeVisible()
  await page.screenshot({ path: 'docs/reports/evidence/final-release/live-production.png' })
  await page.getByRole('button', { name: 'Şimdilik Atla' }).click()
  await expect(page.getByText('İlk hesabını oluştur')).toBeVisible()
  await expect(page.getByText('Deniz')).toHaveCount(0)
  expect(await page.evaluate(() => window.isSecureContext)).toBe(true)
  // SW kurulumu tüm kabuğu ağdan indirir; etkinleşince controllerchange sayfayı bir kez yeniler.
  // Bu yüzden durum, gezinmelerden etkilenmeyen bir döngüyle yoklanır.
  let ready = false
  for (let i = 0; i < 90 && !ready; i++) {
    ready = await page.evaluate(() => navigator.serviceWorker.controller?.state === 'activated').catch(() => false)
    if (!ready) await page.waitForTimeout(700)
  }
  expect(ready).toBe(true)
  const online = await page.goto(`${LIVE}/hesaplar`)
  expect(online?.fromServiceWorker()).toBe(true)
  await context.setOffline(true)
  await page.goto(`${LIVE}/analiz`)
  await expect(page.getByRole('heading', { name: 'Analiz' })).toBeVisible()
  await context.setOffline(false)
  expect(external).toEqual([])
  expect(errors).toEqual([])
})
