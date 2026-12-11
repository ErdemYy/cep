/**
 * Makbuz ve profil fotoğrafı işleme. Dosya:
 *  - boyut (≤ 15 MB) ve gerçek imza baytlarıyla (JPEG/PNG/WebP/HEIC değil) doğrulanır,
 *  - tarayıcıda decode edilir (bozuk dosya reddedilir), çözünürlük sınırlanır,
 *  - tuvale çizilip yeniden kodlanır: EXIF/GPS dahil tüm meta veriler atılır.
 * Hiçbir dosya sunucuya gönderilmez.
 */
import { newId, nowStamp } from './id'
import type { MediaRecord } from '../domain/types'

export const IMAGE_LIMITS = { maxInputBytes: 15 * 1024 * 1024, maxPixels: 40_000_000, receiptMaxSide: 2000, avatarSide: 320 }

export function sniffImage(bytes: Uint8Array): 'jpeg' | 'png' | 'webp' | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg'
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png'
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'webp'
  return null
}

export async function processImage(file: File, kind: MediaRecord['kind']): Promise<MediaRecord> {
  if (file.size === 0) throw new Error('Dosya boş.')
  if (file.size > IMAGE_LIMITS.maxInputBytes) throw new Error('Fotoğraf 15 MB sınırını aşıyor.')
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  const type = sniffImage(head)
  if (!type) throw new Error('Yalnızca JPEG, PNG veya WebP fotoğraf yüklenebilir.')
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('Fotoğraf açılamadı (dosya bozuk olabilir).')
  }
  try {
    if (bitmap.width * bitmap.height > IMAGE_LIMITS.maxPixels) throw new Error('Fotoğraf çözünürlüğü çok yüksek.')
    let w = bitmap.width
    let h = bitmap.height
    let sx = 0, sy = 0, sw = w, sh = h
    if (kind === 'avatar') {
      const side = Math.min(w, h)
      sx = (w - side) / 2
      sy = (h - side) / 2
      sw = sh = side
      w = h = Math.min(IMAGE_LIMITS.avatarSide, side)
    } else {
      const scale = Math.min(1, IMAGE_LIMITS.receiptMaxSide / Math.max(w, h))
      w = Math.round(w * scale)
      h = Math.round(h * scale)
    }
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Fotoğraf işlenemedi.')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, w, h)
    const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/jpeg', kind === 'avatar' ? 0.86 : 0.82))
    if (!blob) throw new Error('Fotoğraf kodlanamadı.')
    return { id: newId(), kind, mime: 'image/jpeg', blob, width: w, height: h, size: blob.size, createdAt: nowStamp() }
  } finally {
    bitmap.close()
  }
}
