/** Dosyayı kullanıcının seçtiği hedefe aktarır: destekleniyorsa sistem paylaşım menüsü, yoksa indirme. */
export async function saveFile(data: BlobPart | Uint8Array, filename: string, mime: string, options: { preferShare?: boolean } = {}) {
  const blob = new Blob([data instanceof Uint8Array ? new Uint8Array(data) : data], { type: mime })
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (options.preferShare && nav.canShare) {
    const file = new File([blob], filename, { type: mime })
    if (nav.canShare({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: filename })
        return 'shared' as const
      } catch (e) {
        if ((e as Error).name === 'AbortError') return 'cancelled' as const
      }
    }
  }
  const url = URL.createObjectURL(blob)
  try {
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }
  return 'downloaded' as const
}

export function canShareFiles(): boolean {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  try {
    return Boolean(nav.canShare?.({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] }))
  } catch {
    return false
  }
}

export function fileStamp(date = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}`
}
