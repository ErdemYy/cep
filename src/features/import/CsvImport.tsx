import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { useBusy } from '../../app/pwa'
import { Banner, Button, ConfirmDialog, Money, useToast } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { AccountPicker, SelectField } from '../../components/ui/fields'
import { CSV_LIMITS, parseCSV, parseDateCell, stripFormulaGuard, toCSV } from '../../domain/csv'
import { parseAmountInput } from '../../domain/money'
import { importTransactions, undoImport } from '../../db/repo'
import { newId, nowStamp } from '../../lib/id'
import { saveFile } from '../../lib/download'
import type { Transaction } from '../../domain/types'

type Col = 'date' | 'title' | 'amount' | 'type' | 'category' | 'note'
const COL_LABELS: Record<Col, string> = { date: 'Tarih', title: 'Açıklama', amount: 'Tutar', type: 'Tür (gelir/gider)', category: 'Kategori', note: 'Not' }
const GUESS: Record<Col, RegExp> = { date: /tarih|date/i, title: /açıklama|aciklama|başlık|baslik|title|description|işlem|islem/i, amount: /tutar|amount|miktar/i, type: /tür|tur|type|yön|yon/i, category: /kategori|category/i, note: /not|note/i }

interface Row { line: number; tx?: Transaction; error?: string; duplicate?: boolean }

export default function CsvImport() {
  const f = useFinance()
  const toast = useToast()
  const [fileName, setFileName] = useState('')
  const [rows, setRows] = useState<string[][]>([])
  const [hasHeader, setHasHeader] = useState(true)
  const [map, setMap] = useState<Record<Col, string>>({ date: '', title: '', amount: '', type: '', category: '', note: '' })
  const [accountId, setAccountId] = useState<string | undefined>()
  const [skipDup, setSkipDup] = useState(true)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [batch, setBatch] = useState(newId)
  const [done, setDone] = useState<{ batch: string; count: number } | null>(null)
  useBusy(busy)
  const account = accountId ? f.accountById.get(accountId) : undefined
  const header = hasHeader ? rows[0] ?? [] : (rows[0] ?? []).map((_, i) => `Sütun ${i + 1}`)
  const body = hasHeader ? rows.slice(1) : rows

  const onFile = async (file: File | undefined) => {
    if (!file) return
    if (file.size > CSV_LIMITS.maxBytes) { toast('Dosya çok büyük (en fazla 5 MB).', 'error'); return }
    const text = await file.text()
    const r = parseCSV(text)
    if (r.error) { toast(r.error, 'error'); return }
    if (r.rows.length === 0) { toast('Dosyada satır bulunamadı.', 'error'); return }
    setFileName(file.name)
    setRows(r.rows)
    setDone(null)
    setBatch(newId())
    const h = r.rows[0] ?? []
    const guess = { date: '', title: '', amount: '', type: '', category: '', note: '' } as Record<Col, string>
    ;(Object.keys(GUESS) as Col[]).forEach(c => { const i = h.findIndex(x => GUESS[c].test(x)); if (i >= 0) guess[c] = String(i) })
    setMap(guess)
  }

  const catByName = useMemo(() => new Map(f.categories.map(c => [`${c.kind}:${c.name.toLocaleLowerCase('tr-TR')}`, c.id])), [f.categories])
  const existing = useMemo(() => new Set(f.transactions.map(t => `${t.accountId}|${t.date}|${t.amountMinor}|${t.kind}|${t.title.trim().toLocaleLowerCase('tr-TR')}`)), [f.transactions])

  const parsed: Row[] = useMemo(() => {
    if (!account || map.date === '' || map.amount === '' || body.length === 0) return []
    const now = nowStamp()
    const seen = new Set<string>()
    return body.map((r, i) => {
      const line = i + (hasHeader ? 2 : 1)
      const cell = (c: Col) => (map[c] === '' ? '' : stripFormulaGuard((r[Number(map[c])] ?? '').trim()))
      const date = parseDateCell(cell('date'))
      if (!date) return { line, error: 'Tarih okunamadı (GG.AA.YYYY veya YYYY-AA-GG).' }
      if (date > f.today) return { line, error: 'Gelecek tarihli işlem aktarılmaz.' }
      let raw = cell('amount').replace(/\s|₺|TL|USD|EUR|GBP|\$|€|£/gi, '')
      const negative = /^[-−(]/.test(raw)
      raw = raw.replace(/^[-−+(]|\)$/g, '')
      const p = parseAmountInput(raw, account.currency)
      if (!p.ok) return { line, error: `Tutar: ${p.error}` }
      const typeCell = cell('type').toLocaleLowerCase('tr-TR')
      const kind: 'income' | 'expense' = typeCell ? (/gelir|income|alacak|giriş|giris/.test(typeCell) ? 'income' : 'expense') : negative ? 'expense' : 'income'
      if (kind === 'income' && account.kind === 'credit_card') return { line, error: 'Kredi kartına gelir aktarılamaz.' }
      const title = (cell('title') || (kind === 'income' ? 'Gelir' : 'Gider')).slice(0, 120)
      const catName = cell('category').toLocaleLowerCase('tr-TR')
      const categoryId = (catName && catByName.get(`${kind}:${catName}`)) || (kind === 'income' ? 'inc-other' : 'exp-other')
      const key = `${account.id}|${date}|${p.minor}|${kind}|${title.trim().toLocaleLowerCase('tr-TR')}`
      const duplicate = existing.has(key) || seen.has(key)
      seen.add(key)
      const tx: Transaction = { id: `${batch}-${i}`, kind, date, amountMinor: p.minor, currency: account.currency, accountId: account.id, categoryId, title, note: cell('note').slice(0, 1000) || undefined, importBatchId: batch, createdAt: now, updatedAt: now }
      return { line, tx, duplicate }
    })
  }, [account, map, body, hasHeader, f.today, catByName, existing, batch])

  const valid = parsed.filter(r => r.tx && !(skipDup && r.duplicate))
  const errors = parsed.filter(r => r.error)
  const dups = parsed.filter(r => r.duplicate)
  const incomeTotal = valid.reduce((s, r) => s + (r.tx!.kind === 'income' ? r.tx!.amountMinor : 0), 0)
  const expenseTotal = valid.reduce((s, r) => s + (r.tx!.kind === 'expense' ? r.tx!.amountMinor : 0), 0)

  const run = async () => {
    setConfirm(false)
    setBusy(true)
    try {
      const r = await importTransactions(valid.map(x => x.tx!), batch)
      if (r.duplicate) toast('Bu aktarım zaten yapılmış.')
      else { toast(`${r.count} işlem içe aktarıldı.`); setDone({ batch, count: r.count }); setRows([]); setFileName('') }
    } catch (e) { toast(`Hiçbir işlem eklenmedi: ${(e as Error).message}`, 'error') } finally { setBusy(false) }
  }

  const template = () => saveFile(toCSV([['Tarih', 'Açıklama', 'Tutar', 'Tür', 'Kategori', 'Not'], ['05.01.2026', 'Market alışverişi', '1.250,50', 'gider', 'Market', ''], ['15.01.2026', 'Maaş', '42.000,00', 'gelir', 'Maaş', '']]), 'cep-ice-aktarma-sablonu.csv', 'text/csv;charset=utf-8')

  return (
    <div className="page page-narrow">
      <PageHeader title="CSV içe aktar" back="/raporlar" />
      {done && (
        <Banner icon="circle-check">{done.count} işlem eklendi. <button className="link-more" onClick={async () => { const n = await undoImport(done.batch); toast(`${n} işlem geri alındı.`); setDone(null) }}>Aktarımı geri al</button></Banner>
      )}
      <section className="card stack-lg">
        <h2>1. Dosya seç</h2>
        <p className="small muted">Noktalı virgül veya virgül ile ayrılmış, UTF-8 kodlu CSV dosyası seç. Dosya yalnızca bu cihazda okunur. Yalnızca gelir ve gider satırları desteklenir.</p>
        <div className="row wrap">
          <label className="btn btn-primary"><Icon name="upload" size={18} />Dosya seç<input type="file" accept=".csv,text/csv" className="sr-only" onChange={e => { onFile(e.target.files?.[0]); e.target.value = '' }} /></label>
          <Button variant="secondary" icon="download" onClick={template}>Şablon indir</Button>
        </div>
        {fileName && <p className="small">{fileName} · {body.length} satır</p>}
      </section>
      {rows.length > 0 && (
        <section className="card stack-lg">
          <h2>2. Sütunları eşleştir</h2>
          <label className="check"><input type="checkbox" checked={hasHeader} onChange={e => setHasHeader(e.target.checked)} />İlk satır başlık</label>
          <AccountPicker label="Aktarılacak hesap" value={accountId} onChange={setAccountId} filter={a => !a.archived} />
          <div className="form-grid">
            {(Object.keys(COL_LABELS) as Col[]).map(c => (
              <SelectField key={c} label={COL_LABELS[c] + (c === 'date' || c === 'amount' ? ' *' : '')} value={map[c]} onChange={v => setMap(m => ({ ...m, [c]: v }))}
                options={[{ value: '', label: 'Kullanma' }, ...header.map((h, i) => ({ value: String(i), label: h || `Sütun ${i + 1}` }))]} />
            ))}
          </div>
          {map.type === '' && <p className="xsmall faint">Tür sütunu yoksa negatif tutarlar gider, pozitif tutarlar gelir kabul edilir.</p>}
        </section>
      )}
      {parsed.length > 0 && account && (
        <section className="card stack-lg">
          <h2>3. Önizleme ve doğrulama</h2>
          <div className="grid-3">
            <div className="card-soft"><div className="xsmall muted">Aktarılacak</div><strong>{valid.length}</strong></div>
            <div className="card-soft"><div className="xsmall muted">Hatalı</div><strong className={errors.length ? 'expense' : ''}>{errors.length}</strong></div>
            <div className="card-soft"><div className="xsmall muted">Olası tekrar</div><strong>{dups.length}</strong></div>
          </div>
          <div className="row between small"><span>Gelir <Money minor={incomeTotal} currency={account.currency} alwaysShow /></span><span>Gider <Money minor={expenseTotal} currency={account.currency} alwaysShow /></span></div>
          {dups.length > 0 && <label className="check"><input type="checkbox" checked={skipDup} onChange={e => setSkipDup(e.target.checked)} />Olası tekrar kayıtları atla (aynı hesap, tarih, tutar ve açıklama)</label>}
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Satır</th><th>Tarih</th><th>Açıklama</th><th>Tür</th><th style={{ textAlign: 'right' }}>Tutar</th><th>Durum</th></tr></thead>
              <tbody>
                {parsed.slice(0, 200).map(r => (
                  <tr key={r.line} className={r.error ? 'bad' : r.duplicate ? 'warn' : ''}>
                    <td>{r.line}</td>
                    <td>{r.tx?.date ?? ''}</td>
                    <td>{r.tx?.title ?? ''}</td>
                    <td>{r.tx ? (r.tx.kind === 'income' ? 'Gelir' : 'Gider') : ''}</td>
                    <td style={{ textAlign: 'right' }} className="num">{r.tx ? <Money minor={r.tx.amountMinor} currency={r.tx.currency} alwaysShow /> : ''}</td>
                    <td>{r.error ?? (r.duplicate ? (skipDup ? 'Atlanacak (tekrar)' : 'Olası tekrar') : 'Hazır')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {parsed.length > 200 && <p className="xsmall faint">İlk 200 satır gösteriliyor.</p>}
          {errors.length > 0 && <Banner tone="warn" icon="alert">Hatalı satırlar aktarılmaz. Düzeltmek için dosyayı düzenleyip yeniden seçebilirsin.</Banner>}
          <Button size="lg" block loading={busy} disabled={valid.length === 0} onClick={() => setConfirm(true)}>{valid.length} işlemi içe aktar</Button>
        </section>
      )}
      <p className="xsmall faint">Kapsamlı veri taşıma için <Link to="/profil/verilerim">yedekten geri yükleme</Link> kullanılır.</p>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title="İçe aktarma onayı" confirmLabel="İçe aktar"
        body={`${valid.length} işlem "${account?.name ?? ''}" hesabına eklenecek ve bakiyesi değişecek. Tüm satırlar tek seferde eklenir; hata olursa hiçbiri eklenmez. Daha sonra aktarımı geri alabilirsin.`} onConfirm={run} />
    </div>
  )
}
