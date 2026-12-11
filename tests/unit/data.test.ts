import { beforeEach, describe, expect, it } from 'vitest'
import { zipSync, strToU8 } from 'fflate'
import { CepDB, setDatabaseForTests, db } from '../../src/db/database'
import * as repo from '../../src/db/repo'
import { createBackupArchive, decryptArchive, encryptArchive, openBackupFile, parseBackup, readArchive, restoreBackup, BackupError, KDF } from '../../src/db/backup'
import type { Transaction } from '../../src/domain/types'

let n = 0
beforeEach(async () => {
  const d = new CepDB(`test-${++n}`)
  setDatabaseForTests(d)
  await d.open()
  await repo.ensureLibrary()
})

const now = '2026-01-01T00:00:00.000Z'
async function seed() {
  await repo.saveProfile({ name: 'Test', baseCurrency: 'TRY', onboarded: true, createdAt: now })
  await repo.saveAccount({ id: 'bank', name: 'Banka', kind: 'checking', currency: 'TRY', openingBalanceMinor: 100_000, openingDate: '2026-01-01', icon: 'landmark', visualStyle: 'forest', archived: false })
  await repo.saveAccount({ id: 'cash', name: 'Nakit', kind: 'cash', currency: 'TRY', openingBalanceMinor: 0, openingDate: '2026-01-01', icon: 'wallet', visualStyle: 'sage', archived: false })
  await repo.saveAccount({ id: 'cc', name: 'Kart', kind: 'credit_card', currency: 'TRY', openingBalanceMinor: 0, openingDate: '2026-01-01', icon: 'credit-card', visualStyle: 'obsidian', archived: false, card: { limitMinor: 1_000_000, statementDay: 15, dueDay: 25, last4: '4827' } })
  const tx: Transaction = { id: 'tx1', kind: 'expense', date: '2026-01-05', amountMinor: 12_345, currency: 'TRY', accountId: 'bank', categoryId: 'exp-food', title: 'Öğle yemeği', createdAt: now, updatedAt: now }
  await repo.saveTransaction(tx, 'create')
  await repo.saveInstallmentPlan({ id: 'plan1', cardId: 'cc', name: 'Telefon', totalMinor: 1_000_000, currency: 'TRY', count: 3, firstDate: '2026-01-10', categoryId: 'exp-tech' })
  await repo.saveSubscription({ id: 'sub1', name: 'Müzik', group: 'music', amountMinor: 9_999, currency: 'TRY', recurrence: { period: 'monthly' }, startDate: '2026-01-18', nextDate: '2026-01-18', anchorDay: 18, categoryId: 'exp-subscriptions', status: 'active' })
}

describe('depo (repository)', () => {
  it('aynı kimlikle çift kayıt yeni işlem oluşturmaz', async () => {
    await seed()
    const tx = (await db().transactions.get('tx1'))!
    const r = await repo.saveTransaction({ ...tx }, 'create')
    expect(r.duplicate).toBe(true)
    expect(await db().transactions.where('accountId').equals('bank').count()).toBe(1)
  })

  it('para birimi uyumsuz işlemi reddeder ve hiçbir şey yazmaz', async () => {
    await seed()
    await expect(repo.saveTransaction({ id: 'x', kind: 'expense', date: '2026-01-05', amountMinor: 1, currency: 'USD', accountId: 'bank', title: 'x', createdAt: now, updatedAt: now }, 'create')).rejects.toThrow()
    expect(await db().transactions.get('x')).toBeUndefined()
  })

  it('abonelik ödemesi paralel iki çağrıda bir kez kaydedilir', async () => {
    await seed()
    const [a, b] = await Promise.all([repo.markSubscriptionPaid('sub1', 'bank', '2026-01-18', '2026-01-18'), repo.markSubscriptionPaid('sub1', 'bank', '2026-01-18', '2026-01-18')])
    expect([a.duplicate, b.duplicate].filter(x => !x)).toHaveLength(1)
    expect(await db().transactions.where('subscriptionId').equals('sub1').count()).toBe(1)
    expect((await db().subscriptions.get('sub1'))!.nextDate).toBe('2026-02-18')
  })

  it('tekrarlayan işlem aynı dönem için iki kez oluşturulmaz', async () => {
    await seed()
    await repo.saveRecurringRule({ id: 'r1', kind: 'income', name: 'Maaş', amountMinor: 5_000_000, currency: 'TRY', accountId: 'bank', categoryId: 'inc-salary', recurrence: { period: 'monthly' }, startDate: '2026-01-31', active: true })
    await repo.confirmOccurrence('r1', '2026-01-31')
    const again = await repo.confirmOccurrence('r1', '2026-01-31')
    expect(again.duplicate).toBe(true)
    expect(await db().transactions.where('recurringRuleId').equals('r1').count()).toBe(1)
  })

  it('taksit planı toplamı korur ve düzenleme atomiktir', async () => {
    await seed()
    const lines = await db().transactions.where('installmentPlanId').equals('plan1').toArray()
    expect(lines.reduce((s, l) => s + l.amountMinor, 0)).toBe(1_000_000)
    await repo.saveInstallmentPlan({ id: 'plan1', cardId: 'cc', name: 'Telefon', totalMinor: 1_200_000, currency: 'TRY', count: 6, firstDate: '2026-01-10', categoryId: 'exp-tech' })
    const after = await db().transactions.where('installmentPlanId').equals('plan1').toArray()
    expect(after).toHaveLength(6)
    expect(after.reduce((s, l) => s + l.amountMinor, 0)).toBe(1_200_000)
    await expect(repo.deleteTransaction(after[0]!.id)).rejects.toThrow()
  })

  it('kategori arşivlemek işlemleri silmez, isteğe bağlı taşır', async () => {
    await seed()
    await repo.archiveCategory('exp-food', 'exp-other')
    expect((await db().transactions.get('tx1'))!.categoryId).toBe('exp-other')
    expect((await db().categories.get('exp-food'))!.archived).toBe(true)
  })

  it('hareketi olan hesap silinemez', async () => {
    await seed()
    await expect(repo.deleteAccount('bank')).rejects.toThrow(/arşivleyin/)
  })

  it('borç ödemesi kalan tutarı aşamaz', async () => {
    await seed()
    await repo.saveDebt({ id: 'd1', direction: 'borrowed', counterparty: 'Ali', principalMinor: 10_000, currency: 'TRY', date: '2026-01-02', accountId: 'bank' })
    await repo.recordDebtPayment('d1', 'bank', 6_000, '2026-01-03')
    await expect(repo.recordDebtPayment('d1', 'bank', 5_000, '2026-01-04')).rejects.toThrow()
  })
})

describe('yedekleme ve geri yükleme', () => {
  it('normal yedek gidiş-dönüş', async () => {
    await seed()
    const { bytes, summary } = await createBackupArchive()
    expect(summary.transactions).toBe(4)
    const parsed = await openBackupFile(bytes)
    expect(parsed.summary.cards).toBe(1)
    await repo.wipeAllData()
    expect(await db().transactions.count()).toBe(0)
    await restoreBackup(parsed)
    expect(await db().transactions.count()).toBe(4)
    expect((await db().accounts.get('cc'))!.card!.last4).toBe('4827')
  })

  it('şifreli yedek: doğru parola açar, yanlış parola mevcut veriyi değiştirmez', async () => {
    await seed()
    const { bytes } = await createBackupArchive()
    const enc = await encryptArchive(bytes, 'çok-gizli-parola-42', KDF.minIterations)
    const outer = new TextDecoder().decode(enc.subarray(0, 300))
    expect(outer).not.toContain('Banka')
    expect(outer).not.toContain('Öğle')
    expect(outer).toContain('PBKDF2-SHA256')
    await expect(decryptArchive(enc, 'yanlis-parola-0000')).rejects.toThrow(/Parola yanlış/)
    expect(await db().transactions.count()).toBe(4)
    const parsed = await openBackupFile(enc, 'çok-gizli-parola-42')
    expect(parsed.summary.transactions).toBe(4)
  })

  it('şifreli başlıktaki aşırı parametreler reddedilir', async () => {
    await seed()
    const { bytes } = await createBackupArchive()
    const enc = await encryptArchive(bytes, 'çok-gizli-parola-42', KDF.minIterations)
    const tampered = new Uint8Array(enc)
    const text = new TextDecoder().decode(tampered)
    const idx = text.indexOf('"iter":100000')
    tampered.set(new TextEncoder().encode('"iter":999999'), idx)
    await expect(decryptArchive(tampered, 'çok-gizli-parola-42')).rejects.toThrow()
  })

  it('bozuk arşiv, path traversal ve tekrar eden girişler reddedilir', async () => {
    expect(() => readArchive(new Uint8Array([1, 2, 3, 4, 5]))).toThrow(BackupError)
    const traversal = zipSync({ '../evil.json': strToU8('{}'), 'data.json': strToU8('{}') })
    expect(() => readArchive(traversal)).toThrow(/izin verilmeyen/)
    const odd = zipSync({ 'manifest.json': strToU8('{}'), 'scripts/x.js': strToU8('alert(1)') })
    expect(() => readArchive(odd)).toThrow(/izin verilmeyen/)
  })

  it('zip bombası gerçek açılan boyutla durdurulur', () => {
    const big = new Uint8Array(160 * 1024 * 1024) // sıfırlarla dolu, çok iyi sıkışır
    const bomb = zipSync({ 'data.json': [big, { level: 9 }] })
    expect(bomb.length).toBeLessThan(1_000_000)
    expect(() => readArchive(bomb)).toThrow(/boyutu güvenli sınırı/)
  })

  it('bütünlük (SHA-256) ve şema hataları reddedilir', async () => {
    await seed()
    const { bytes } = await createBackupArchive()
    const files = readArchive(bytes)
    const data = JSON.parse(new TextDecoder().decode(files.get('data.json')))
    data.transactions[0].amountMinor = 999
    files.set('data.json', strToU8(JSON.stringify(data)))
    await expect(parseBackup(files)).rejects.toThrow(/Bütünlük/)
    const badSchema = readArchive(bytes)
    const manifest = JSON.parse(new TextDecoder().decode(badSchema.get('manifest.json')))
    manifest.schemaVersion = 99
    badSchema.set('manifest.json', strToU8(JSON.stringify(manifest)))
    await expect(parseBackup(badSchema)).rejects.toThrow(/Manifest/)
  })

  it('geri yükleme hatasında eski veriler korunur (atomik geri alma)', async () => {
    await seed()
    const { bytes } = await createBackupArchive()
    const parsed = await openBackupFile(bytes)
    // Benzersiz occurrenceKey ihlali: veritabanı yazma sırasında hata verir.
    const t = parsed.data.transactions[0]!
    parsed.data.transactions.push({ ...t, id: 'dup-a', occurrenceKey: 'k' }, { ...t, id: 'dup-b', occurrenceKey: 'k' })
    await expect(restoreBackup(parsed)).rejects.toThrow()
    expect(await db().transactions.count()).toBe(4)
    expect(await db().accounts.count()).toBe(3)
  })
})
