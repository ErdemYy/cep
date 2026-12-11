import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { Banner, Button, ConfirmDialog, EmptyState, Money, useToast } from '../../components/ui'
import { CategoryIcon } from '../../components/ui/fields'
import { signedAmount } from '../../components/finance/Finance'
import { deleteTransaction } from '../../db/repo'
import { KIND_LABELS, flow } from '../../domain/ledger'
import { formatDate } from '../../domain/dates'
import { formatMoney } from '../../domain/money'
import { useMediaUrl } from '../profile/Avatar'

export default function TransactionDetail() {
  const { id } = useParams()
  const f = useFinance()
  const navigate = useNavigate()
  const toast = useToast()
  const [confirm, setConfirm] = useState(false)
  const tx = f.transactions.find(t => t.id === id)
  const receiptUrl = useMediaUrl(tx?.receiptId)
  if (!tx) return <div className="page page-narrow"><PageHeader title="İşlem" back="/islemler" /><EmptyState icon="search" title="İşlem bulunamadı" text="Silinmiş veya başka bir sekmede değiştirilmiş olabilir." /></div>

  const acc = f.accountById.get(tx.accountId)
  const to = tx.toAccountId ? f.accountById.get(tx.toAccountId) : undefined
  const cat = tx.categoryId ? f.categoryById.get(tx.categoryId) : undefined
  const fl = flow(tx)
  const neutral = fl.income === 0 && fl.expense === 0
  const amount = signedAmount(tx)
  const fmt = (m: number, c = tx.currency) => formatMoney(m, c)
  const effects: string[] = []
  if (tx.kind === 'transfer' || tx.kind === 'card_payment') {
    effects.push(`${acc?.name ?? 'Kaynak'} bakiyesi ${fmt(tx.amountMinor)} artar (işlem geri alınır).`)
    effects.push(`${to?.name ?? 'Hedef'} ${tx.kind === 'card_payment' ? 'borcu' : 'bakiyesi'} ${fmt(tx.toAmountMinor ?? tx.amountMinor, to?.currency)} ${tx.kind === 'card_payment' ? 'artar' : 'azalır'}.`)
    effects.push('Gelir/gider toplamları değişmez.')
  } else {
    const d = -amount
    effects.push(`${acc?.name ?? 'Hesap'} ${acc?.kind === 'credit_card' ? 'bakiyesi' : 'bakiyesi'} ${formatMoney(d, tx.currency, { sign: 'always' })} değişir.`)
    if (fl.expense) effects.push(`Dönem giderleri ${fmt(Math.abs(fl.expense))} ${fl.expense > 0 ? 'azalır' : 'artar'}.`)
    if (fl.income) effects.push(`Dönem gelirleri ${fmt(fl.income)} azalır.`)
    if (tx.debtId) effects.push('İlgili borç/alacak kaydının kalan tutarı yeniden hesaplanır.')
  }
  if (tx.receiptId) effects.push('Ekli makbuz fotoğrafı da silinir.')
  if (tx.subscriptionId) effects.push('Abonelik dönemi otomatik geri alınmaz; gerekirse aboneliğin sonraki tarihini düzenleyin.')

  return (
    <div className="page page-narrow">
      <PageHeader title="İşlem Ayrıntısı" back />
      <div className="card" style={{ textAlign: 'center' }}>
        <div style={{ display: 'grid', placeItems: 'center', marginBottom: 10 }}><CategoryIcon category={neutral ? undefined : cat} kind={tx.kind === 'income' ? 'income' : neutral ? 'transfer' : 'expense'} /></div>
        <h2>{tx.title}</h2>
        <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: '-0.03em', margin: '8px 0' }} className="num"><Money minor={amount} currency={tx.currency} sign={neutral ? 'auto' : 'always'} className={amount > 0 && !neutral ? 'income' : ''} /></div>
        <span className="badge">{KIND_LABELS[tx.kind]}{tx.date > f.today ? ' · planlı' : ''}</span>
      </div>
      <div className="card">
        <dl style={{ margin: 0 }}>
          <div className="kv"><dt>Tarih</dt><dd>{formatDate(tx.date)}</dd></div>
          <div className="kv"><dt>{to ? 'Kaynak hesap' : 'Hesap'}</dt><dd>{acc ? <Link to={acc.kind === 'credit_card' ? `/kartlar/${acc.id}` : `/hesaplar/${acc.id}`}>{acc.name}</Link> : '—'}</dd></div>
          {to && <div className="kv"><dt>Hedef</dt><dd><Link to={to.kind === 'credit_card' ? `/kartlar/${to.id}` : `/hesaplar/${to.id}`}>{to.name}</Link></dd></div>}
          {tx.toAmountMinor && to && <div className="kv"><dt>Hedefe geçen</dt><dd><Money minor={tx.toAmountMinor} currency={to.currency} /></dd></div>}
          {cat && <div className="kv"><dt>Kategori</dt><dd>{cat.name}</dd></div>}
          <div className="kv"><dt>Gelir/gider etkisi</dt><dd>{neutral ? 'Yok (nötr hareket)' : fl.income ? 'Gelir' : fl.expense > 0 ? 'Gider' : 'Gideri azaltır'}</dd></div>
          {tx.installmentIndex && <div className="kv"><dt>Taksit</dt><dd>{tx.installmentIndex}. taksit</dd></div>}
          {tx.note && <div className="kv"><dt>Not</dt><dd style={{ whiteSpace: 'pre-wrap', fontWeight: 500 }}>{tx.note}</dd></div>}
        </dl>
      </div>
      {receiptUrl && (
        <div className="card stack">
          <h3>Makbuz</h3>
          <img src={receiptUrl} alt={`${tx.title} makbuzu`} className="receipt-preview" />
        </div>
      )}
      {tx.installmentPlanId ? (
        <Banner icon="layers">Taksit işlemleri kart sayfasındaki taksit planından yönetilir. <Link to={`/kartlar/${tx.accountId}`} style={{ fontWeight: 650 }}>Karta git</Link></Banner>
      ) : null}
      <div className="row wrap">
        <Button icon="pencil" variant="secondary" onClick={() => navigate(`/islem/${tx.id}/duzenle`)}>Düzenle</Button>
        {!tx.installmentPlanId && !(tx.debtId && (tx.kind === 'debt_borrow' || tx.kind === 'loan_give')) && <Button icon="trash" variant="danger" onClick={() => setConfirm(true)}>Sil</Button>}
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} danger title="İşlem silinsin mi?" confirmLabel="Kalıcı olarak sil"
        body={<div className="stack"><p>Bu işlem geri alınamaz. Finansal etkisi:</p><ul style={{ margin: 0, paddingLeft: 18 }}>{effects.map(e => <li key={e}>{e}</li>)}</ul></div>}
        onConfirm={async () => {
          try {
            await deleteTransaction(tx.id)
            toast('İşlem silindi.')
            navigate('/islemler', { replace: true })
          } catch (e) {
            toast((e as Error).message, 'error')
            setConfirm(false)
          }
        }} />
    </div>
  )
}
