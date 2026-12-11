/**
 * Yerel uygulama kilidi (PIN). Yalnızca arayüz erişimini sınırlayan bir gizlilik özelliğidir:
 * veriler şifrelenmez; cihaza veya tarayıcı geliştirici araçlarına erişen biri verileri okuyabilir.
 * PIN düz metin saklanmaz: PBKDF2-SHA256 (rastgele tuz, 310.000 yineleme) ile türetilen özet tutulur.
 * Hatalı denemelerde artan bekleme süresi uygulanır.
 */
import { db } from '../db/database'

interface LockRecord { salt: string; hash: string; iterations: number; failed: number; lockedUntil: number }
const ITER = 310_000

function b64(bytes: Uint8Array) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s) }
function unb64(t: string) { return Uint8Array.from(atob(t), c => c.charCodeAt(0)) }

async function derive(pin: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256))
}

export function validPin(pin: string) {
  return /^\d{6}$/.test(pin) && !/^(\d)\1{5}$/.test(pin) && !['123456', '654321', '012345'].includes(pin)
}

export async function getLock(): Promise<LockRecord | null> {
  return ((await db().meta.get('lock'))?.value as LockRecord | undefined) ?? null
}

export async function setPin(pin: string) {
  if (!validPin(pin)) throw new Error('6 haneli, tahmini zor bir PIN seçin.')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const hash = await derive(pin, salt, ITER)
  await db().meta.put({ key: 'lock', value: { salt: b64(salt), hash: b64(hash), iterations: ITER, failed: 0, lockedUntil: 0 } satisfies LockRecord })
}

export async function removePin() {
  await db().meta.delete('lock')
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a[i]! ^ b[i]!
  return r === 0
}

export function backoffMs(failed: number) {
  if (failed < 5) return 0
  return Math.min(15 * 60_000, 30_000 * 2 ** (failed - 5))
}

export async function verifyPin(pin: string): Promise<{ ok: boolean; waitMs: number }> {
  const lock = await getLock()
  if (!lock) return { ok: true, waitMs: 0 }
  const now = Date.now()
  if (lock.lockedUntil > now) return { ok: false, waitMs: lock.lockedUntil - now }
  const hash = await derive(pin, unb64(lock.salt), lock.iterations)
  if (timingSafeEqual(hash, unb64(lock.hash))) {
    await db().meta.put({ key: 'lock', value: { ...lock, failed: 0, lockedUntil: 0 } })
    return { ok: true, waitMs: 0 }
  }
  const failed = lock.failed + 1
  const wait = backoffMs(failed)
  await db().meta.put({ key: 'lock', value: { ...lock, failed, lockedUntil: wait ? now + wait : 0 } })
  return { ok: false, waitMs: wait }
}
