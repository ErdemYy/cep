/**
 * Derleme sonrası Service Worker üretimi.
 * - dist içindeki statik dosyaları listeler (kaynak haritası, _headers ve gizli dosyalar hariç)
 * - içerik özetinden sürüm anahtarı üretir (cep-static-<hash>)
 * - public/sw.template.js içine manifesti yerleştirip dist/sw.js yazar
 * Kullanım: node scripts/precache.mjs [çıktı-klasörü]
 */
import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile, stat } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const outDir = join(root, process.argv[2] ?? 'dist')
const EXCLUDE = [/^_headers$/, /^_redirects$/, /\.map$/, /^sw\.js$/, /^sw\.template\.js$/, /(^|\/)\./]

async function walk(dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...(await walk(p)))
    else out.push(p)
  }
  return out
}

const files = (await walk(outDir)).map(p => relative(outDir, p).split(sep).join('/')).filter(f => !EXCLUDE.some(r => r.test(f))).sort()
const hash = createHash('sha256')
let total = 0
for (const f of files) {
  const buf = await readFile(join(outDir, f))
  total += (await stat(join(outDir, f))).size
  hash.update(f).update(buf)
}
const version = hash.digest('hex').slice(0, 12)
// index.html "/" olarak önbelleğe alınır (SPA kabuğu); fontlar ve PDF fontları dahil tüm statik varlıklar çevrimdışı kullanılabilir.
const urls = ['/', ...files.filter(f => f !== 'index.html').map(f => '/' + f)]
const template = await readFile(join(root, 'scripts', 'sw.template.js'), 'utf8')
const sw = template.replace('__CACHE_VERSION__', `cep-static-${version}`).replace('__PRECACHE__', JSON.stringify(urls, null, 0))
await writeFile(join(outDir, 'sw.js'), sw)
console.log(`sw.js yazıldı: ${urls.length} dosya, ${(total / 1024).toFixed(0)} KB, sürüm cep-static-${version}`)
