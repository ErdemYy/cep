import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { useBusy } from '../../app/pwa'
import { Banner, Button, SegmentedControl, useToast } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { DatePicker, SelectField } from '../../components/ui/fields'
import { categoryBreakdown, flowSummary, netWorth } from '../../domain/statistics'
import { KIND_LABELS } from '../../domain/ledger'
import { formatDate, monthEnd, monthKey, monthLabel, monthStart, shiftMonth } from '../../domain/dates'
import { formatMoney, formatPercent, minorToInput } from '../../domain/money'
import { toCSV } from '../../domain/csv'
import { fileStamp, saveFile } from '../../lib/download'
import { APP_VERSION } from '../../lib/version'

type Mode = 'month' | 'custom'

export default function Reports() {
  const f = useFinance()
  const toast = useToast()
  const [mode, setMode] = useState<Mode>('month')
  const months = Array.from({ length: 24 }, (_, i) => shiftMonth(monthKey(f.today), -i))
  const [month, setMonth] = useState(monthKey(f.today))
  const [from, setFrom] = useState(monthStart(monthKey(f.today)))
  const [to, setTo] = useState(f.today)
  const [busy, setBusy] = useState<'csv' | 'pdf' | null>(null)
  useBusy(busy !== null)
  const range = mode === 'month' ? { from: monthStart(month), to: monthEnd(month) < f.today ? monthEnd(month) : f.today } : { from, to }
  const valid = range.from <= range.to
  const txs = f.transactions.filter(t => t.date >= range.from && t.date <= range.to).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  const title = mode === 'month' ? monthLabel(month) : `${formatDate(range.from)} – ${formatDate(range.to)}`

  const exportCsv = async () => {
    setBusy('csv')
    try {
      const rows: (string | number)[][] = [['Tarih', 'Tür', 'Başlık', 'Tutar', 'Para birimi', 'Hesap', 'Hedef hesap', 'Kategori', 'Not']]
      for (const t of txs) {
        rows.push([t.date, KIND_LABELS[t.kind], t.title, (t.kind === 'adjustment' && t.adjustSign === -1 ? '-' : '') + minorToInput(t.amountMinor, t.currency), t.currency,
          f.accountById.get(t.accountId)?.name ?? '', t.toAccountId ? f.accountById.get(t.toAccountId)?.name ?? '' : '', t.categoryId ? f.categoryById.get(t.categoryId)?.name ?? '' : '', t.note ?? ''])
      }
      await saveFile(toCSV(rows), `cep-islemler-${range.from}_${range.to}.csv`, 'text/csv;charset=utf-8')
      toast(`${txs.length} işlem CSV olarak hazırlandı.`)
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusy(null) }
  }

  const exportPdf = async () => {
    setBusy('pdf')
    try {
      const { buildPdf } = await import('../../lib/pdf')
      const fl = flowSummary(f.transactions, range, f.base, f.rates)
      const nw = netWorth({ accounts: f.accounts, transactions: f.transactions, assets: f.assets, debts: f.debts, asOf: range.to, currency: f.base, rates: f.rates })
      const cats = categoryBreakdown(f.transactions, range, f.base, f.rates)
      const m = (v: number, c = f.base) => formatMoney(v, c)
      const bytes = await buildPdf({
        title: mode === 'month' ? 'Aylık Finans Raporu' : 'Dönem Finans Raporu',
        subtitle: `${title}${f.profile?.name ? ` · ${f.profile.name}` : ''} · Oluşturma: ${formatDate(f.today)}`,
        summary: [['Toplam gelir', m(fl.income)], ['Toplam gider', m(fl.expense)], ['Net nakit akışı', m(fl.net)], [`Net varlık (${formatDate(range.to, 'short')})`, m(nw.net) + (nw.complete ? '' : ' *')]],
        tables: [
          { title: 'Kategori dağılımı (gider)', columns: ['Kategori', 'Tutar', 'Pay'], widths: [300, 140, 67], align: ['l', 'r', 'r'], rows: cats.slices.map(s => [f.categoryById.get(s.categoryId)?.name ?? 'Kategorisiz', m(s.amount), formatPercent(s.percent)]) },
          { title: 'Hesaplar', columns: ['Hesap', 'Tür', 'Bakiye'], widths: [250, 120, 137], align: ['l', 'l', 'r'], rows: f.accounts.filter(a => !a.archived).map(a => [a.name, a.kind === 'credit_card' ? 'Kredi kartı' : 'Hesap', m(f.balances.get(a.id) ?? 0, a.currency)]) },
          { title: `İşlemler (${txs.length})`, columns: ['Tarih', 'Başlık', 'Tür', 'Kategori', 'Tutar'], widths: [62, 170, 85, 95, 95], align: ['l', 'l', 'l', 'l', 'r'],
            rows: txs.map(t => [formatDate(t.date, 'short'), t.title, KIND_LABELS[t.kind], t.categoryId ? f.categoryById.get(t.categoryId)?.name ?? '' : '', m(t.amountMinor, t.currency)]) },
        ],
        footer: `Cep ${APP_VERSION} · Bu rapor cihazında yerel olarak oluşturuldu; şifreli yedek değildir.${nw.complete ? '' : ' * Kur girilmemiş tutarlar dahil değil.'}`,
      })
      await saveFile(bytes, `cep-rapor-${mode === 'month' ? month : `${range.from}_${range.to}`}-${fileStamp()}.pdf`, 'application/pdf')
      toast('PDF raporu hazırlandı.')
    } catch (e) { toast(`PDF oluşturulamadı: ${(e as Error).message}`, 'error') } finally { setBusy(null) }
  }

  return (
    <div className="page page-narrow">
      <PageHeader title="Raporlar ve dışa aktarma" back="/analiz" />
      <section className="card stack-lg">
        <SegmentedControl<Mode> label="Dönem türü" variant="soft" value={mode} onChange={setMode} options={[{ value: 'month', label: 'Aylık' }, { value: 'custom', label: 'Tarih aralığı' }]} />
        {mode === 'month' ? <SelectField label="Ay" value={month} onChange={setMonth} options={months.map(m => ({ value: m, label: monthLabel(m) }))} /> : (
          <div className="form-grid">
            <DatePicker label="Başlangıç" value={from} onChange={setFrom} max={f.today} />
            <DatePicker label="Bitiş" value={to} onChange={setTo} max={f.today} min={from} error={!valid ? 'Bitiş başlangıçtan önce olamaz.' : null} />
          </div>
        )}
        <p className="small muted">{title}: {txs.length} işlem</p>
        <div className="grid-2">
          <Button icon="file-text" loading={busy === 'pdf'} disabled={!valid || busy !== null} onClick={exportPdf}>PDF raporu</Button>
          <Button variant="secondary" icon="download" loading={busy === 'csv'} disabled={!valid || busy !== null} onClick={exportCsv}>CSV dışa aktar</Button>
        </div>
      </section>
      <Banner icon="shield">PDF ve CSV dosyaları şifrelenmez ve finansal bilgilerini açık metin olarak içerir. Paylaşmadan önce dikkat et. Tam ve güvenli kopya için <Link to="/profil/verilerim">şifreli yedek</Link> kullan.</Banner>
      <Link to="/ice-aktar" className="card menu-item"><span className="mi"><Icon name="upload" /></span><span className="grow">CSV içe aktar<span className="desc">Başka bir uygulamadan işlemleri aktar</span></span><Icon name="chevron-right" /></Link>
    </div>
  )
}
