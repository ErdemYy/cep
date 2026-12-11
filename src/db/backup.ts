/**
 * .cepbackup biçimi
 *  Normal yedek: ZIP arşivi → manifest.json + data.json + media/<id>.<uzantı>
 *  Şifreli yedek: "CEPENC1\n" + 4 bayt başlık uzunluğu + başlık JSON (yalnızca kriptografik parametreler) + AES-GCM şifreli ZIP
 * Şifreli dış zarfta hiçbir kişisel finans bilgisi bulunmaz. Başlık, AES-GCM ek doğrulama verisi (AAD) olarak bağlanır.
 */
import { Unzip, UnzipInflate, strFromU8, strToU8, zipSync, type Zippable } from 'fflate'
import { db, DATA_TABLES, SCHEMA_VERSION } from './database'
import { broadcast, withWriteLock } from './locks'
import { backupDataSchema, manifestSchema, profileSchema, type BackupData, type BackupManifest } from './schemas'
import { validateTransaction } from '../domain/ledger'
import { installmentSchedule } from '../domain/installments'
import type { MediaRecord, MetaRecord, Transaction } from '../domain/types'
import { APP_VERSION } from '../lib/version'

export const LIMITS = {
  maxFileBytes: 300 * 1024 * 1024,
  maxEntries: 5002,
  maxTotalUncompressed: 600 * 1024 * 1024,
  maxDataJson: 150 * 1024 * 1024,
  maxMedia: 15 * 1024 * 1024,
  maxManifest: 2 * 1024 * 1024,
}

export const KDF = { name: 'PBKDF2', hash: 'SHA-256', iterations: 600_000, minIterations: 100_000, maxIterations: 5_000_000 } as const
const MAGIC = strToU8('CEPENC1\n')
const PATH_RE = /^(manifest\.json|data\.json|media\/[A-Za-z0-9_-]{1,100}\.(jpg|webp|png))$/

export class BackupError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackupError'
  }
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource)
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

const EXT: Record<MediaRecord['mime'], string> = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' }

// ---------------------------------------------------------------- oluşturma

export interface BackupSummary {
  accounts: number
  transactions: number
  cards: number
  subscriptions: number
  budgets: number
  goals: number
  debts: number
  assets: number
  media: number
  createdAt: string
  appVersion: string
  profileName?: string
}

export async function createBackupArchive(): Promise<{ bytes: Uint8Array; summary: BackupSummary }> {
  const d = db()
  const snapshot = await d.transaction('r', d.tables, async () => {
    const out: Record<string, unknown[]> = {}
    for (const name of DATA_TABLES) out[name] = await d.table(name).toArray()
    return out
  })
  const files: Zippable = {}
  const mediaMeta: unknown[] = []
  for (const m of snapshot.media as MediaRecord[]) {
    const file = `media/${m.id}.${EXT[m.mime]}`
    files[file] = [new Uint8Array(await m.blob.arrayBuffer()), { level: 0 }]
    mediaMeta.push({ id: m.id, kind: m.kind, mime: m.mime, width: m.width, height: m.height, size: m.size, createdAt: m.createdAt, file })
  }
  const data = { ...snapshot, meta: (snapshot.meta as MetaRecord[]).filter(m => m.key === 'profile' || m.key === 'preferences'), media: mediaMeta }
  const parsed = backupDataSchema.safeParse(data)
  if (!parsed.success) throw new BackupError('Mevcut veriler yedek şemasıyla uyuşmuyor: ' + parsed.error.issues[0]?.message)
  files['data.json'] = [strToU8(JSON.stringify(parsed.data)), { level: 6 }]
  const createdAt = new Date().toISOString()
  const entries: BackupManifest['files'] = []
  for (const [path, value] of Object.entries(files)) {
    const bytes = (value as [Uint8Array, unknown])[0]
    entries.push({ path, size: bytes.length, sha256: await sha256Hex(bytes) })
  }
  const manifest: BackupManifest = { format: 'cep-backup', formatVersion: 1, appVersion: APP_VERSION, schemaVersion: SCHEMA_VERSION, createdAt, files: entries }
  files['manifest.json'] = [strToU8(JSON.stringify(manifest, null, 2)), { level: 6 }]
  const bytes = zipSync(files, { mtime: new Date('2020-01-01T00:00:00Z') })
  return { bytes, summary: summarize(parsed.data, createdAt, APP_VERSION) }
}

function summarize(data: BackupData, createdAt: string, appVersion: string): BackupSummary {
  const profile = data.meta.find(m => m.key === 'profile')?.value as { name?: string } | undefined
  return {
    accounts: data.accounts.filter(a => a.kind !== 'credit_card').length,
    cards: data.accounts.filter(a => a.kind === 'credit_card').length,
    transactions: data.transactions.length,
    subscriptions: data.subscriptions.length,
    budgets: data.budgets.length,
    goals: data.goals.length,
    debts: data.debts.length,
    assets: data.assets.length,
    media: data.media.length,
    createdAt,
    appVersion,
    profileName: profile?.name || undefined,
  }
}

// ---------------------------------------------------------------- şifreleme

function b64(bytes: Uint8Array) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}
function unb64(text: string): Uint8Array {
  const bin = atob(text)
  return Uint8Array.from(bin, c => c.charCodeAt(0))
}

async function deriveKey(password: string, salt: Uint8Array, iterations: number, usage: KeyUsage) {
  const base = await crypto.subtle.importKey('raw', strToU8(password.normalize('NFC')) as BufferSource, 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, base, { name: 'AES-GCM', length: 256 }, false, [usage])
}

export function checkPasswordStrength(password: string): string | null {
  if (password.length < 10) return 'Parola en az 10 karakter olmalı.'
  if (password.length > 256) return 'Parola çok uzun.'
  if (/^(.)\1+$/.test(password)) return 'Parola tek bir karakterin tekrarı olamaz.'
  return null
}

export async function encryptArchive(zip: Uint8Array, password: string, iterations: number = KDF.iterations): Promise<Uint8Array> {
  const err = checkPasswordStrength(password)
  if (err) throw new BackupError(err)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const header = strToU8(JSON.stringify({ v: 1, alg: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', iter: iterations, salt: b64(salt), iv: b64(iv) }))
  const key = await deriveKey(password, salt, iterations, 'encrypt')
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: header as BufferSource }, key, zip as BufferSource))
  const out = new Uint8Array(MAGIC.length + 4 + header.length + cipher.length)
  out.set(MAGIC, 0)
  new DataView(out.buffer).setUint32(MAGIC.length, header.length)
  out.set(header, MAGIC.length + 4)
  out.set(cipher, MAGIC.length + 4 + header.length)
  return out
}

export function isEncrypted(bytes: Uint8Array) {
  return bytes.length > MAGIC.length && MAGIC.every((b, i) => bytes[i] === b)
}

export async function decryptArchive(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  if (!isEncrypted(bytes)) throw new BackupError('Dosya şifreli bir Cep yedeği değil.')
  if (bytes.length < MAGIC.length + 4) throw new BackupError('Yedek dosyası bozuk.')
  const headerLen = new DataView(bytes.buffer, bytes.byteOffset).getUint32(MAGIC.length)
  if (headerLen < 10 || headerLen > 1024 || MAGIC.length + 4 + headerLen >= bytes.length) throw new BackupError('Şifreleme başlığı geçersiz.')
  const headerBytes = bytes.subarray(MAGIC.length + 4, MAGIC.length + 4 + headerLen)
  let header: { v?: unknown; alg?: unknown; kdf?: unknown; iter?: unknown; salt?: unknown; iv?: unknown }
  try {
    header = JSON.parse(strFromU8(headerBytes))
  } catch {
    throw new BackupError('Şifreleme başlığı okunamadı.')
  }
  const iter = header.iter
  if (header.v !== 1 || header.alg !== 'AES-256-GCM' || header.kdf !== 'PBKDF2-SHA256') throw new BackupError('Desteklenmeyen şifreleme biçimi.')
  if (typeof iter !== 'number' || !Number.isInteger(iter) || iter < KDF.minIterations || iter > KDF.maxIterations) throw new BackupError('Şifreleme parametreleri güvenli sınırların dışında.')
  if (typeof header.salt !== 'string' || typeof header.iv !== 'string') throw new BackupError('Şifreleme başlığı eksik.')
  let salt: Uint8Array, iv: Uint8Array
  try {
    salt = unb64(header.salt)
    iv = unb64(header.iv)
  } catch {
    throw new BackupError('Şifreleme başlığı bozuk.')
  }
  if (salt.length < 16 || salt.length > 64 || iv.length !== 12) throw new BackupError('Şifreleme parametreleri geçersiz.')
  const key = await deriveKey(password, salt, iter, 'decrypt')
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: headerBytes as BufferSource }, key, bytes.subarray(MAGIC.length + 4 + headerLen) as BufferSource)
    return new Uint8Array(plain)
  } catch {
    throw new BackupError('Parola yanlış veya yedek dosyası değiştirilmiş.')
  }
}

// ---------------------------------------------------------------- okuma & doğrulama

/** ZIP'i akış hâlinde açar; gerçek açılan bayt sayısı sınırlandırılır (başlıktaki boyuta güvenilmez). */
export function readArchive(zip: Uint8Array): Map<string, Uint8Array> {
  if (zip.length > LIMITS.maxFileBytes) throw new BackupError('Yedek dosyası çok büyük.')
  if (zip[0] !== 0x50 || zip[1] !== 0x4b || zip[2] !== 0x03 || zip[3] !== 0x04) throw new BackupError('Dosya geçerli bir Cep yedek arşivi değil.')
  const out = new Map<string, Uint8Array>()
  let total = 0
  let count = 0
  let failure: string | null = null
  const unzip = new Unzip(file => {
    if (failure) return
    count++
    if (count > LIMITS.maxEntries) { failure = 'Arşivde çok fazla dosya var.'; return }
    const name = file.name
    if (!PATH_RE.test(name)) { failure = `Arşivde izin verilmeyen dosya yolu: ${name.slice(0, 60)}`; return }
    if (out.has(name)) { failure = 'Arşivde tekrar eden dosya var.'; return }
    const limit = name === 'data.json' ? LIMITS.maxDataJson : name === 'manifest.json' ? LIMITS.maxManifest : LIMITS.maxMedia
    const chunks: Uint8Array[] = []
    let size = 0
    out.set(name, new Uint8Array())
    file.ondata = (err, data, final) => {
      if (failure) return
      if (err) { failure = 'Arşiv açılamadı (bozuk veri).'; return }
      size += data.length
      total += data.length
      if (size > limit || total > LIMITS.maxTotalUncompressed) {
        failure = 'Arşivin açılmış boyutu güvenli sınırı aşıyor.'
        file.terminate()
        return
      }
      chunks.push(data)
      if (final) {
        const buf = new Uint8Array(size)
        let o = 0
        for (const c of chunks) { buf.set(c, o); o += c.length }
        out.set(name, buf)
      }
    }
    file.start()
  })
  unzip.register(UnzipInflate)
  try {
    const step = 16 * 1024
    for (let i = 0; i < zip.length && !failure; i += step) unzip.push(zip.subarray(i, Math.min(zip.length, i + step)), i + step >= zip.length)
  } catch {
    if (!failure) failure = 'Arşiv açılamadı (bozuk veri).'
  }
  if (failure) throw new BackupError(failure)
  return out
}

export interface ParsedBackup {
  manifest: BackupManifest
  data: BackupData
  media: Map<string, Uint8Array>
  summary: BackupSummary
}

const MAGIC_BYTES: Record<string, number[]> = { jpg: [0xff, 0xd8, 0xff], png: [0x89, 0x50, 0x4e, 0x47], webp: [0x52, 0x49, 0x46, 0x46] }

export async function parseBackup(files: Map<string, Uint8Array>): Promise<ParsedBackup> {
  const manifestBytes = files.get('manifest.json')
  const dataBytes = files.get('data.json')
  if (!manifestBytes || !dataBytes) throw new BackupError('Yedekte manifest veya veri dosyası eksik.')
  let manifestJson: unknown, dataJson: unknown
  try {
    manifestJson = JSON.parse(strFromU8(manifestBytes))
  } catch {
    throw new BackupError('Manifest okunamadı.')
  }
  const manifest = manifestSchema.safeParse(manifestJson)
  if (!manifest.success) throw new BackupError('Manifest geçersiz veya desteklenmeyen sürüm.')
  const listed = new Set(manifest.data.files.map(f => f.path))
  if (listed.size !== manifest.data.files.length) throw new BackupError('Manifestte tekrar eden dosya var.')
  for (const name of files.keys()) if (name !== 'manifest.json' && !listed.has(name)) throw new BackupError('Arşivde manifestte olmayan dosya var.')
  for (const f of manifest.data.files) {
    const bytes = files.get(f.path)
    if (!bytes) throw new BackupError(`Eksik dosya: ${f.path}`)
    if (bytes.length !== f.size || (await sha256Hex(bytes)) !== f.sha256) throw new BackupError(`Bütünlük doğrulaması başarısız: ${f.path}`)
  }
  try {
    dataJson = JSON.parse(strFromU8(dataBytes))
  } catch {
    throw new BackupError('Veri dosyası okunamadı.')
  }
  const parsed = backupDataSchema.safeParse(dataJson)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw new BackupError(`Yedek verisi şemaya uymuyor (${issue?.path.join('.') ?? ''}: ${issue?.message ?? ''}).`)
  }
  const data = parsed.data
  checkIntegrity(data)
  const media = new Map<string, Uint8Array>()
  for (const m of data.media) {
    const bytes = files.get(m.file)
    if (!bytes || bytes.length !== m.size) throw new BackupError('Medya dosyası eksik veya boyutu uyuşmuyor.')
    const ext = m.file.split('.').pop() as string
    if (!MAGIC_BYTES[ext]!.every((b, i) => bytes[i] === b)) throw new BackupError('Medya dosyası biçimi uyuşmuyor.')
    if (EXT[m.mime] !== ext) throw new BackupError('Medya türü uyuşmuyor.')
    media.set(m.id, bytes)
  }
  return { manifest: manifest.data, data, media, summary: summarize(data, manifest.data.createdAt, manifest.data.appVersion) }
}

/** İlişkisel ve finansal tutarlılık denetimi. */
export function checkIntegrity(data: BackupData) {
  const unique = (arr: { id?: string; key?: string }[], label: string) => {
    const s = new Set<string>()
    for (const x of arr) {
      const k = (x.id ?? x.key) as string
      if (s.has(k)) throw new BackupError(`${label} içinde tekrar eden kimlik var.`)
      s.add(k)
    }
    return s
  }
  const accounts = new Map(data.accounts.map(a => [a.id, a]))
  unique(data.accounts, 'Hesaplar')
  const cats = unique(data.categories, 'Kategoriler')
  const debts = new Map(data.debts.map(d => [d.id, d]))
  unique(data.debts, 'Borçlar')
  const plans = new Map(data.installmentPlans.map(p => [p.id, p]))
  unique(data.installmentPlans, 'Taksit planları')
  const mediaIds = unique(data.media, 'Medya')
  unique(data.transactions, 'İşlemler')
  unique(data.subscriptions, 'Abonelikler')
  unique(data.recurringRules, 'Tekrarlayan işlemler')
  unique(data.recurringOccurrences, 'Tekrar kayıtları')
  unique(data.goals, 'Hedefler')
  unique(data.goalContributions, 'Hedef katkıları')
  unique(data.assets, 'Varlıklar')
  unique(data.valuations, 'Değerlemeler')
  unique(data.exchangeRates, 'Kurlar')
  unique(data.budgets, 'Bütçeler')
  if (new Set(data.budgets.map(b => b.month)).size !== data.budgets.length) throw new BackupError('Aynı ay için birden fazla bütçe var.')
  const occKeys = new Set<string>()
  for (const a of data.accounts) {
    if ((a.kind === 'credit_card') !== Boolean(a.card)) throw new BackupError('Kredi kartı bilgisi tutarsız.')
  }
  const installmentsByPlan = new Map<string, number>()
  for (const t of data.transactions) {
    const err = validateTransaction(t as Transaction)
    if (err) throw new BackupError(`Geçersiz işlem: ${err}`)
    const acc = accounts.get(t.accountId)
    if (!acc) throw new BackupError('Bir işlem var olmayan hesaba bağlı.')
    if (acc.currency !== t.currency) throw new BackupError('Bir işlemin para birimi hesabıyla uyuşmuyor.')
    if (t.toAccountId) {
      const to = accounts.get(t.toAccountId)
      if (!to) throw new BackupError('Bir transfer var olmayan hesaba bağlı.')
      if (to.currency !== t.currency && !t.toAmountMinor) throw new BackupError('Döviz transferinde hedef tutar eksik.')
    }
    if (t.categoryId && !cats.has(t.categoryId)) throw new BackupError('Bir işlem var olmayan kategoriye bağlı.')
    if (t.debtId && !debts.has(t.debtId)) throw new BackupError('Bir işlem var olmayan borç kaydına bağlı.')
    if (t.receiptId && !mediaIds.has(t.receiptId)) throw new BackupError('Bir makbuz dosyası eksik.')
    if (t.occurrenceKey) {
      if (occKeys.has(t.occurrenceKey)) throw new BackupError('Aynı tekrar dönemi iki kez kaydedilmiş.')
      occKeys.add(t.occurrenceKey)
    }
    if (t.installmentPlanId) {
      const p = plans.get(t.installmentPlanId)
      if (!p || p.cardId !== t.accountId) throw new BackupError('Taksit işlemi planıyla uyuşmuyor.')
      installmentsByPlan.set(p.id, (installmentsByPlan.get(p.id) ?? 0) + t.amountMinor)
    }
  }
  for (const p of data.installmentPlans) {
    const card = accounts.get(p.cardId)
    if (!card || card.kind !== 'credit_card') throw new BackupError('Taksit planı geçerli bir karta bağlı değil.')
    const expected = installmentSchedule(p).reduce((s, l) => s + l.amountMinor, 0)
    if (installmentsByPlan.get(p.id) !== expected || expected !== p.totalMinor) throw new BackupError('Taksit toplamı alışveriş tutarına eşit değil.')
  }
  for (const s of data.subscriptions) if (s.accountId && !accounts.has(s.accountId)) throw new BackupError('Abonelik var olmayan hesaba bağlı.')
  for (const r of data.recurringRules) if (!accounts.has(r.accountId) || !cats.has(r.categoryId)) throw new BackupError('Tekrarlayan işlem kuralı geçersiz ilişki içeriyor.')
  for (const g of data.goals) if (g.linkedAccountId && !accounts.has(g.linkedAccountId)) throw new BackupError('Hedef var olmayan hesaba bağlı.')
  const goalIds = new Set(data.goals.map(g => g.id))
  for (const c of data.goalContributions) if (!goalIds.has(c.goalId)) throw new BackupError('Hedef katkısı geçersiz.')
  const assetIds = new Set(data.assets.map(a => a.id))
  for (const v of data.valuations) if (!assetIds.has(v.assetId)) throw new BackupError('Değerleme kaydı geçersiz.')
  for (const d of data.debts) if (d.accountId && !accounts.has(d.accountId)) throw new BackupError('Borç kaydı var olmayan hesaba bağlı.')
  const profile = data.meta.find(m => m.key === 'profile')
  if (profile && !profileSchema.safeParse(profile.value).success) throw new BackupError('Profil kaydı geçersiz.')
  if (profile) {
    const avatar = (profile.value as { avatarId?: string }).avatarId
    if (avatar && !mediaIds.has(avatar)) throw new BackupError('Profil fotoğrafı eksik.')
  }
}

export async function openBackupFile(bytes: Uint8Array, password?: string): Promise<ParsedBackup> {
  if (bytes.length > LIMITS.maxFileBytes) throw new BackupError('Yedek dosyası çok büyük.')
  let zip = bytes
  if (isEncrypted(bytes)) {
    if (!password) throw new BackupError('Bu yedek parola korumalı.')
    zip = await decryptArchive(bytes, password)
  }
  return parseBackup(readArchive(zip))
}

/**
 * Doğrulanmış yedekle mevcut verileri tek bir atomik işlemde değiştirir.
 * İşlem başarısız olursa IndexedDB işlemi geri alınır ve eski kayıtlar korunur. Cihaz kilidi ayarları korunur.
 */
export async function restoreBackup(parsed: ParsedBackup) {
  const d = db()
  broadcast({ type: 'restore-start' })
  try {
    await withWriteLock(() => d.transaction('rw', d.tables, async () => {
      const keepLock = await d.meta.get('lock')
      for (const t of d.tables) await t.clear()
      const { media, meta, ...rest } = parsed.data
      await d.meta.bulkAdd(meta as MetaRecord[])
      if (keepLock) await d.meta.put(keepLock)
      for (const [name, rows] of Object.entries(rest)) if ((rows as unknown[]).length) await d.table(name).bulkAdd(rows as unknown[])
      await d.media.bulkAdd(media.map(m => ({
        id: m.id, kind: m.kind, mime: m.mime, width: m.width, height: m.height, size: m.size, createdAt: m.createdAt,
        blob: new Blob([parsed.media.get(m.id) as BlobPart], { type: m.mime }),
      })))
    }))
  } finally {
    broadcast({ type: 'restore-end' })
  }
}
