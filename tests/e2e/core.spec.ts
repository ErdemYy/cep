import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { balanceOf, createAccount, fresh, onboard, pickAccount, PROD, seed } from './helpers'

test.describe('temel finans akışları', () => {
  test.beforeEach(async ({ page }) => {
    await fresh(page)
    await onboard(page)
  })

  test('ilk kurulumda sahte veri yok; boş durum gösterilir', async ({ page }) => {
    await expect(page.getByText('İlk hesabını oluştur')).toBeVisible()
    await expect(page.getByText('₺0,00').first()).toBeVisible()
  })

  test('gider kaydı bakiyeyi düşürür; çift tıklama tek işlem üretir', async ({ page }) => {
    await createAccount(page, 'Vadesiz', '1.000,00')
    await page.goto('/islem/yeni?tur=gider')
    await page.getByLabel('Tutar').fill('250,50')
    await pickAccount(page, 'Hesap veya kart', 'Vadesiz')
    await page.getByRole('button', { name: /^Kategori/ }).click()
    await page.getByRole('radio', { name: 'Market' }).click()
    await page.getByLabel('Açıklama').fill('Market')
    await page.getByRole('button', { name: 'İşlemi Kaydet' }).dblclick()
    await page.waitForURL(u => !u.pathname.startsWith('/islem/yeni'))
    expect(await balanceOf(page, 'Vadesiz')).toBe('₺749,50')
    await page.goto('/islemler')
    await expect(page.getByText('Market', { exact: true })).toHaveCount(1)
  })

  test('transfer net varlığı değiştirmez ve gelir/gider sayılmaz', async ({ page }) => {
    await createAccount(page, 'Banka', '5.000,00')
    await createAccount(page, 'Cüzdan', '0')
    await page.goto('/')
    const before = await page.locator('.hero-amount').innerText()
    await page.goto('/islem/yeni?tur=transfer')
    await page.getByLabel('Tutar').fill('1.200')
    await pickAccount(page, 'Kaynak hesap', 'Banka')
    await pickAccount(page, 'Hedef hesap', 'Cüzdan')
    await page.getByRole('button', { name: 'İşlemi Kaydet' }).click()
    await page.waitForURL(u => !u.pathname.startsWith('/islem/yeni'))
    await page.goto('/')
    await expect(page.locator('.hero-amount')).toHaveText(before)
    await expect(page.locator('.stat').filter({ hasText: 'Bu ayki gider' })).toContainText('₺0,00')
    expect(await balanceOf(page, 'Cüzdan')).toBe('₺1.200,00')
  })

  test('geçersiz tutar kaydı engellenir ve girdi korunur', async ({ page }) => {
    await createAccount(page, 'Vadesiz', '100')
    await page.goto('/islem/yeni?tur=gider')
    await page.getByLabel('Tutar').fill('1.25')
    await expect(page.getByText(/1,25/)).toBeVisible()
    await page.getByLabel('Tutar').fill('1,2,3')
    await page.getByRole('button', { name: 'İşlemi Kaydet' }).click()
    await expect(page).toHaveURL(/islem\/yeni/)
    await expect(page.getByLabel('Tutar')).toHaveValue('1,2,3')
  })

  test('tutar gizleme ekrandaki tutarları maskeler', async ({ page }) => {
    await createAccount(page, 'Vadesiz', '1.000')
    await page.goto('/')
    await page.getByRole('button', { name: 'Tutarları gizle' }).click()
    await expect(page.locator('.hero-amount')).not.toContainText('1.000')
    await page.reload()
    await expect(page.locator('.hero-amount')).not.toContainText('1.000')
  })
})

test.describe('yedekleme', () => {
  test('şifreli yedek → silme → geri yükleme; yanlış parola veriyi değiştirmez', async ({ page }, info) => {
    await fresh(page)
    await onboard(page)
    await createAccount(page, 'Yedek Testi', '4.321,00')
    await page.goto('/profil/verilerim')
    await page.getByRole('button', { name: 'Yedek al' }).click()
    await page.getByLabel('Yedek parolası (en az 10 karakter)').fill('cok-gizli-parola-1')
    await page.getByLabel('Parola (tekrar)').fill('cok-gizli-parola-1')
    const dl = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Yedek dosyasını oluştur' }).click()
    const file = info.outputPath('yedek.cepbackup')
    await (await dl).saveAs(file)
    const bytes = readFileSync(file)
    expect(bytes.subarray(0, 7).toString()).toBe('CEPENC1')
    expect(bytes.includes(Buffer.from('Yedek Testi'))).toBe(false)

    // Yanlış parola: veri değişmez
    await page.getByRole('button', { name: 'Yedekten geri yükle' }).click()
    await page.locator('input[type=file]').setInputFiles(file)
    await page.getByLabel('Yedek parolası').fill('yanlis-parola-123')
    await page.getByRole('button', { name: 'Yedeği aç ve doğrula' }).click()
    await expect(page.getByText(/Mevcut verilerin değiştirilmedi/)).toBeVisible()
    await page.keyboard.press('Escape')

    // Tüm verileri sil
    await page.getByRole('button', { name: 'Verileri sil…' }).click()
    await page.getByRole('button', { name: 'Yedeksiz devam et' }).click()
    await page.getByLabel('Onay metni').fill('SİL')
    await page.getByRole('button', { name: 'Kalıcı olarak sil' }).click()
    await page.waitForURL(u => u.pathname === '/')
    await page.waitForLoadState('load')
    await onboard(page)
    await expect(page.getByText('İlk hesabını oluştur')).toBeVisible()

    // Geri yükle
    await page.goto('/profil/verilerim')
    await page.getByRole('button', { name: 'Yedekten geri yükle' }).click()
    await page.locator('input[type=file]').setInputFiles(file)
    await page.getByLabel('Yedek parolası').fill('cok-gizli-parola-1')
    await page.getByRole('button', { name: 'Yedeği aç ve doğrula' }).click()
    await expect(page.getByText('Yedek doğrulandı')).toBeVisible()
    await page.getByRole('button', { name: 'Geri yükle', exact: true }).click()
    await page.getByRole('button', { name: 'Evet, geri yükle' }).click()
    await page.waitForURL(u => u.pathname === '/')
    expect(await balanceOf(page, 'Yedek Testi')).toBe('₺4.321,00')
  })
})

test.describe('tanıtım verisi ile', () => {
  test('ana ekranlar hatasız açılır', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await seed(page)
    for (const path of ['/', '/analiz', '/hesaplar', '/kartlar/sc-card', '/islemler', '/butce', '/butce?sekme=hedefler', '/abonelikler', '/takvim', '/borclar', '/varliklar', '/kurlar', '/araclar', '/raporlar', '/ice-aktar', '/profil', '/profil/verilerim', '/hakkinda', '/tekrarlayan']) {
      await page.goto(path)
      await expect(page.locator('main, .page').first()).toBeVisible()
      await expect(page.locator('h1').first()).toBeVisible()
    }
    expect(errors).toEqual([])
  })

  test('kart ödemesi harcamayı ikinci kez gider saymaz', async ({ page }) => {
    await seed(page, 'light', '/analiz')
    const before = await page.locator('.card').filter({ hasText: 'Toplam harcama' }).locator('.num').first().innerText()
    await page.goto('/islem/yeni?tur=kart&hedef=sc-card')
    await page.getByLabel('Ödeme tutarı').fill('1.000')
    await pickAccount(page, 'Kaynak hesap', 'Vadesiz Hesap')
    await page.getByRole('button', { name: 'İşlemi Kaydet' }).click()
    await page.waitForURL(u => !u.pathname.startsWith('/islem/yeni'))
    await page.goto('/analiz')
    await expect(page.locator('.card').filter({ hasText: 'Toplam harcama' }).locator('.num').first()).toHaveText(before)
  })

  test('çevrimdışı açılış (Service Worker)', async ({ page, context, browserName }) => {
    test.skip(browserName === 'firefox', 'Playwright Firefox ile yerel sunucuda SW önbelleği güvenilir değil; canlı testte Firefox çevrimdışı doğrulanır')
    await seed(page)
    await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated', null, { timeout: 30_000 })
    await page.waitForFunction(async () => (await caches.keys()).some(k => k.startsWith('cep-static-')))
    await page.reload()
    await context.setOffline(true)
    await page.goto('/analiz')
    await expect(page.getByRole('heading', { name: 'Analiz' })).toBeVisible()
    await page.goto('/')
    await expect(page.locator('.hero-amount')).toBeVisible()
    await context.setOffline(false)
  })
})

test.describe('üretim derlemesi', () => {
  test('tanıtım rotası ve verisi yok; dış ağ isteği yapılmaz', async ({ page }) => {
    const external: string[] = []
    page.on('request', r => { if (!r.url().startsWith(PROD) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()) })
    await fresh(page, PROD)
    await page.goto(`${PROD}/__showcase?tema=dark`)
    await expect(page.getByRole('button', { name: 'Başlayalım' })).toBeVisible()
    await expect(page.getByTestId('showcase-status')).toHaveCount(0)
    await page.getByRole('button', { name: 'Şimdilik Atla' }).click()
    await expect(page.getByText('İlk hesabını oluştur')).toBeVisible()
    await expect(page.getByText('Deniz')).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('cep.theme'))).toBeNull()
    expect(external).toEqual([])
  })
})

test.describe('mobil pencere davranışı', () => {
  test('pencere açıkken sayfa kilitli; yana sürükleme sayfayı oynatmaz; kapanınca konum korunur', async ({ page, browserName }) => {
    await seed(page, 'light', '/islemler')
    await page.evaluate(() => window.scrollTo(0, 400))
    await page.waitForTimeout(200)
    const y0 = await page.evaluate(() => window.scrollY)
    await page.goto('/islem/yeni?tur=gider')
    await page.evaluate(() => window.scrollTo(0, 120))
    const yForm = await page.evaluate(() => window.scrollY)
    await page.getByRole('button', { name: /^Kategori/ }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeVisible()
    expect(await page.evaluate(() => getComputedStyle(document.body).position)).toBe('fixed')
    expect(await sheet.evaluate(el => getComputedStyle(el).touchAction)).toBe('pan-y')
    if (browserName === 'chromium') {
      // Gerçek dokunmatik yana sürükleme (CDP): ne sayfa ne pencere yatayda kaymalı
      const box = (await sheet.boundingBox())!
      const cdp = await page.context().newCDPSession(page)
      const y = box.y + 120
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + 40, y }] })
      for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + 40 + i * 25, y: y + i * 2 }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.waitForTimeout(300)
    }
    const st = await page.evaluate(() => ({ sx: window.scrollX, docOver: document.documentElement.scrollWidth - innerWidth, sheetX: document.querySelector('.sheet')!.scrollLeft, vvx: window.visualViewport?.offsetLeft ?? 0 }))
    expect(st).toEqual({ sx: 0, docOver: 0, sheetX: 0, vvx: 0 })
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    expect(await page.evaluate(() => getComputedStyle(document.body).position)).not.toBe('fixed')
    expect(await page.evaluate(() => window.scrollY)).toBe(yForm)
    expect(y0).toBeGreaterThanOrEqual(0)
  })
})
