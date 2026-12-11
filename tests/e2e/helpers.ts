import { expect, type Page } from '@playwright/test'

export const PROD = 'http://localhost:5191'

/** Temiz başlangıç: bu origin'in IndexedDB, localStorage ve SW önbelleklerini temizler. */
export async function fresh(page: Page, base = '') {
  await page.goto(`${base}/hakkinda`)
  await page.evaluate(async () => {
    localStorage.clear()
    const dbs = await indexedDB.databases?.() ?? [{ name: 'cep' }]
    await Promise.all(dbs.map(d => new Promise(r => { const q = indexedDB.deleteDatabase(d.name!); q.onsuccess = q.onerror = q.onblocked = () => r(null) })))
  })
  await page.goto(`${base}/`)
}

export async function onboard(page: Page) {
  await expect(page.getByRole('button', { name: 'Başlayalım' })).toBeVisible()
  await page.getByLabel('Adın (isteğe bağlı)').fill('Test')
  await page.getByRole('button', { name: 'Başlayalım' }).click()
  await expect(page.getByRole('heading', { name: /Merhaba/ })).toBeVisible()
}

export async function seed(page: Page, theme: 'light' | 'dark' = 'light', to = '/') {
  await page.goto(`/__showcase?tema=${theme}&bugun=2026-12-10&git=${encodeURIComponent(to)}`)
  await page.waitForURL(u => !u.pathname.startsWith('/__showcase'), { timeout: 30_000 })
}

export async function createAccount(page: Page, name: string, opening: string) {
  await page.goto('/hesaplar?yeni=hesap')
  await page.getByLabel('Hesap adı', { exact: true }).fill(name)
  await page.getByLabel('Açılış bakiyesi', { exact: true }).fill(opening)
  await page.getByRole('button', { name: 'Hesabı oluştur' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
}

export async function pickAccount(page: Page, label: string, name: string) {
  await page.getByRole('button', { name: new RegExp(`^${label}`) }).click()
  await page.getByRole('option', { name: new RegExp(name) }).click()
}

export async function balanceOf(page: Page, name: string): Promise<string> {
  await page.goto('/islem/yeni?tur=gider')
  await page.getByRole('button', { name: /^Hesap veya kart/ }).click()
  const text = await page.getByRole('option', { name: new RegExp(name) }).innerText()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Modal kapanınca geçmiş kaydı ertelenmiş history.back() ile geri alınır; sonraki gezinmeyle çakışmasın.
  await page.waitForFunction(() => !(history.state && 'cepSheet' in history.state))
  return text.split('·').pop()!.trim()
}
