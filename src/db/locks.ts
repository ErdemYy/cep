/**
 * Sekmeler arası yazma güvenliği.
 * - Web Locks API varsa tüm finansal yazmalar "cep-write" kilidi altında sıralanır.
 * - Yoksa IndexedDB işlem atomikliği ve benzersiz indeksler (ör. occurrenceKey) tek güvencedir;
 *   localStorage tabanlı kilit kesin atomik güvence olarak kullanılmaz.
 * - Geri yükleme sırasında BroadcastChannel ile diğer sekmelere yazma engeli duyurulur.
 */
const CHANNEL = 'cep-sync'
let channel: BroadcastChannel | null = null
let restoreBlocked = false
const listeners = new Set<(msg: SyncMessage) => void>()

export type SyncMessage = { type: 'restore-start' } | { type: 'restore-end' } | { type: 'data-reset' }

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL)
    channel.onmessage = (e: MessageEvent<SyncMessage>) => {
      if (e.data?.type === 'restore-start') restoreBlocked = true
      if (e.data?.type === 'restore-end' || e.data?.type === 'data-reset') restoreBlocked = false
      listeners.forEach(l => l(e.data))
    }
  }
  return channel
}

export function onSync(listener: (msg: SyncMessage) => void): () => void {
  getChannel()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function broadcast(msg: SyncMessage) {
  getChannel()?.postMessage(msg)
}

export function isWriteBlocked() {
  return restoreBlocked
}

export class WriteBlockedError extends Error {
  constructor() {
    super('Başka bir sekmede geri yükleme sürüyor. Lütfen tamamlanmasını bekleyin.')
  }
}

export async function withWriteLock<T>(fn: () => Promise<T>, name = 'cep-write'): Promise<T> {
  if (restoreBlocked) throw new WriteBlockedError()
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined
  if (locks?.request) return locks.request(name, { mode: 'exclusive' }, () => fn()) as Promise<T>
  return fn()
}
