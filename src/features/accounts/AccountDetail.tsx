import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { Banner, Button, ConfirmDialog, EmptyState, Money, useToast } from '../../components/ui'
import { AccountCard, TransactionList } from '../../components/finance/Finance'
import { AccountForm } from './AccountForm'
import { deleteAccount, setAccountArchived } from '../../db/repo'
import { flowSummary } from '../../domain/statistics'
import { monthKey, monthStart, formatDate } from '../../domain/dates'
import { goalProgress } from '../../domain/goals'
import { ACCOUNT_KIND_LABELS } from '../../domain/catalog'

export default function AccountDetail() {
  const { id } = useParams()
  const f = useFinance()
  const navigate = useNavigate()
  const toast = useToast()
  const [edit, setEdit] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const account = f.accounts.find(a => a.id === id)
  const txs = useMemo(() => f.transactions.filter(t => t.accountId === id || t.toAccountId === id), [f.transactions, id])
  if (!account) return <div className="page page-narrow"><PageHeader title="Hesap" back="/hesaplar" /><EmptyState icon="search" title="Hesap bulunamadı" /></div>
  if (account.kind === 'credit_card') return <Navigate to={`/kartlar/${account.id}`} replace />
  const balance = f.balances.get(account.id) ?? 0
  const month = flowSummary(txs.filter(t => t.accountId === account.id), { from: monthStart(monthKey(f.today)), to: f.today }, account.currency, f.rates)
  const allocated = f.goals.filter(g => g.linkedAccountId === account.id && g.status === 'active').reduce((s, g) => s + Math.max(0, goalProgress(g, f.goalContributions).savedMinor), 0)

  return (
    <div className="page">
      <PageHeader title={account.name} subtitle={`${ACCOUNT_KIND_LABELS[account.kind]} · ${account.currency}`} back="/hesaplar" actions={<Button size="sm" variant="secondary" icon="pencil" onClick={() => setEdit(true)}>Düzenle</Button>} />
      <div className="dash-grid">
        <div className="stack-lg">
          <AccountCard account={account} balance={balance} />
          <div className="card">
            <dl style={{ margin: 0 }}>
              <div className="kv"><dt>Güncel bakiye</dt><dd><Money minor={balance} currency={account.currency} /></dd></div>
              <div className="kv"><dt>Açılış bakiyesi ({formatDate(account.openingDate)})</dt><dd><Money minor={account.openingBalanceMinor} currency={account.currency} /></dd></div>
              <div className="kv"><dt>Bu ay gelir</dt><dd className="income"><Money minor={month.income} currency={account.currency} /></dd></div>
              <div className="kv"><dt>Bu ay gider</dt><dd><Money minor={month.expense} currency={account.currency} /></dd></div>
              {allocated > 0 && <div className="kv"><dt>Hedeflere ayrılan</dt><dd><Money minor={allocated} currency={account.currency} /></dd></div>}
              {allocated > 0 && <div className="kv"><dt>Serbest kullanılabilir</dt><dd><Money minor={balance - allocated} currency={account.currency} /></dd></div>}
            </dl>
            {allocated > balance && <Banner tone="warn" icon="alert">Hedeflere ayrılan tutar hesap bakiyesini aşıyor.</Banner>}
          </div>
          <div className="row wrap">
            <Link className="btn btn-soft btn-sm" to={`/islem/yeni?tur=gider&hesap=${account.id}`}>Gider ekle</Link>
            <Link className="btn btn-soft btn-sm" to={`/islem/yeni?tur=gelir&hesap=${account.id}`}>Gelir ekle</Link>
            <Link className="btn btn-soft btn-sm" to={`/islem/yeni?tur=transfer&hesap=${account.id}`}>Transfer</Link>
            <Link className="btn btn-soft btn-sm" to={`/islem/yeni?tur=duzeltme&hesap=${account.id}`}>Bakiye düzelt</Link>
          </div>
        </div>
        <section className="card">
          <div className="section-title" style={{ marginBottom: 0 }}><h2>Hareketler</h2><Link to={`/islemler?hesap=${account.id}`} className="link-more">Filtrele</Link></div>
          <TransactionList items={txs.slice(0, 40)} perspective={account.id} empty={<p className="small muted" style={{ padding: '12px 0' }}>Henüz hareket yok.</p>} />
        </section>
      </div>
      <div className="row wrap">
        <Button variant="secondary" icon={account.archived ? 'rotate-ccw' : 'archive'} onClick={async () => { await setAccountArchived(account.id, !account.archived); toast(account.archived ? 'Hesap arşivden çıkarıldı.' : 'Hesap arşivlendi. Geçmiş kayıtlar korunur.') }}>{account.archived ? 'Arşivden çıkar' : 'Arşivle'}</Button>
        <Button variant="danger" icon="trash" onClick={() => setConfirmDelete(true)}>Hesabı sil</Button>
      </div>
      {edit && <AccountForm open initial={account} onClose={() => setEdit(false)} />}
      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} danger title="Hesap silinsin mi?" confirmLabel="Sil"
        body={txs.length ? 'Bu hesabın hareketleri olduğu için silinemez; geçmişi korumak için arşivleyebilirsiniz.' : 'Hesap kalıcı olarak silinir. Bağlı hedef ve aboneliklerdeki hesap bağlantısı kaldırılır.'}
        onConfirm={async () => {
          try { await deleteAccount(account.id); toast('Hesap silindi.'); navigate('/hesaplar', { replace: true }) } catch (e) { toast((e as Error).message, 'error'); setConfirmDelete(false) }
        }} />
    </div>
  )
}
