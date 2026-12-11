import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { Banner, Button, ConfirmDialog, EmptyState, Money, Progress, Sheet, useToast } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { AccountCard, TransactionList } from '../../components/finance/Finance'
import { AmountInput, CategoryPicker, DatePicker, TextField, SelectField } from '../../components/ui/fields'
import { AccountForm } from '../accounts/AccountForm'
import { deleteAccount, deleteInstallmentPlan, saveInstallmentPlan, setAccountArchived, setStatementMinimum } from '../../db/repo'
import { STATEMENT_STATUS_LABELS, cardOverview, cycleFor, shiftCycle, statementSummary, type StatementSummary } from '../../domain/cards'
import { installmentProgress, installmentSchedule } from '../../domain/installments'
import { formatDate } from '../../domain/dates'
import { formatMoney, formatPercent, minorToInput, parseAmountInput } from '../../domain/money'
import { newId } from '../../lib/id'
import type { InstallmentPlan } from '../../domain/types'

export default function CardDetail() {
  const { id } = useParams()
  const f = useFinance()
  const navigate = useNavigate()
  const toast = useToast()
  const [edit, setEdit] = useState(false)
  const [planForm, setPlanForm] = useState<InstallmentPlan | 'new' | null>(null)
  const [minForm, setMinForm] = useState<StatementSummary | null>(null)
  const [confirmDel, setConfirmDel] = useState<InstallmentPlan | null>(null)
  const [confirmCard, setConfirmCard] = useState(false)
  const card = f.accounts.find(a => a.id === id)
  const txs = useMemo(() => f.transactions.filter(t => t.accountId === id || t.toAccountId === id), [f.transactions, id])

  const statements = useMemo(() => {
    if (!card?.card) return []
    let c = cycleFor(card, f.today)
    const out: StatementSummary[] = []
    for (let i = 0; i < 6; i++) {
      out.push(statementSummary(card, c, txs, f.today))
      c = shiftCycle(card, c, -1)
    }
    return out
  }, [card, txs, f.today])

  if (!card || !card.card) return <div className="page page-narrow"><PageHeader title="Kart" back="/hesaplar?sekme=kartlar" /><EmptyState icon="credit-card" title="Kart bulunamadı" /></div>
  const o = cardOverview(card, txs, f.today)
  const plans = f.installmentPlans.filter(p => p.cardId === card.id)
  const current = statements[0]!
  const lastClosed = statements.slice(1).find(s => s.chargesMinor > 0) ?? statements[1]
  const payments = txs.filter(t => t.kind === 'card_payment' && t.toAccountId === card.id)
  const spending = txs.filter(t => t.accountId === card.id && t.date <= f.today && t.kind !== 'card_payment').slice(0, 30)
  const minimumOf = (key: string) => f.statementMeta.find(m => m.key === key)?.minimumMinor ?? null

  const statusBadge = (s: StatementSummary) => <span className={`badge ${s.status === 'paid' ? 'good' : s.status === 'overdue' ? 'bad' : s.status === 'open' ? '' : 'warn'}`}>{STATEMENT_STATUS_LABELS[s.status]}</span>

  return (
    <div className="page">
      <PageHeader title={card.name} subtitle="Kredi kartı kaydı" back="/hesaplar?sekme=kartlar" actions={<Button size="sm" variant="secondary" icon="pencil" onClick={() => setEdit(true)}>Düzenle</Button>} />
      <div className="dash-grid">
        <div className="stack-lg">
          <AccountCard account={card} balance={f.balances.get(card.id) ?? 0} />
          <div className="card stack">
            <div className="row between">
              <div><div className="small muted">Toplam kart borcu</div><div style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em' }} className="num"><Money minor={o.debtMinor} currency={card.currency} /></div></div>
              <div style={{ textAlign: 'right' }}><div className="small muted">Kullanılabilir limit</div><div style={{ fontWeight: 700, fontSize: 18 }} className="num"><Money minor={o.availableMinor} currency={card.currency} /></div></div>
            </div>
            <Progress percent={o.utilization} label="Limit kullanımı" thick />
            <div className="progress-meta"><span>Limit kullanımı {formatPercent(o.utilization)}</span><span>Limit <Money minor={o.limitMinor} currency={card.currency} /></span></div>
            {o.futureInstallmentsMinor > 0 && <p className="small muted">Gelecek taksitler: <Money minor={o.futureInstallmentsMinor} currency={card.currency} /> (limitten düşülür, bugünkü borca dahil değildir)</p>}
            {o.creditMinor > 0 && <p className="small income">Kartta <Money minor={o.creditMinor} currency={card.currency} /> fazla ödeme var.</p>}
            {o.availableMinor < 0 && <Banner tone="warn" icon="alert">Kayıtlara göre limit aşılmış görünüyor.</Banner>}
          </div>
          <div className="grid-2">
            <Link to={`/islem/yeni?tur=gider&hesap=${card.id}`} className="btn btn-soft"><Icon name="shopping-bag" />Harcama ekle</Link>
            <Link to={`/islem/yeni?tur=kart&hedef=${card.id}`} className="btn btn-primary"><Icon name="receipt" />Ödeme kaydet</Link>
            <Button variant="soft" icon="layers" onClick={() => setPlanForm('new')}>Taksitli alışveriş</Button>
            <Link to={`/islem/yeni?tur=iade&hesap=${card.id}`} className="btn btn-secondary"><Icon name="undo" />İade</Link>
          </div>
        </div>

        <div className="stack-lg">
          <section className="card stack">
            <h2>Ekstreler</h2>
            <div className="card-soft">
              <div className="row between"><strong>Dönem içi (açık)</strong>{statusBadge(current)}</div>
              <div className="small muted">{formatDate(current.start, 'day')} – {formatDate(current.closing)} · kesim {formatDate(current.closing, 'day')}, son ödeme {formatDate(current.due, 'day')}</div>
              <div style={{ fontWeight: 700, fontSize: 20, marginTop: 6 }} className="num"><Money minor={current.chargesMinor} currency={card.currency} /></div>
              <div className="xsmall faint">Yaklaşan ekstreye yansıyacak dönem harcaması (gelecek taksitler kendi dönemlerinde)</div>
            </div>
            {lastClosed && (
              <div className="card-soft">
                <div className="row between"><strong>Son kesilen ekstre</strong>{statusBadge(lastClosed)}</div>
                <div className="small muted">Kesim {formatDate(lastClosed.closing)} · son ödeme {formatDate(lastClosed.due)}</div>
                <dl style={{ margin: '6px 0 0' }}>
                  <div className="kv"><dt>Dönem borcu</dt><dd><Money minor={lastClosed.chargesMinor} currency={card.currency} /></dd></div>
                  <div className="kv"><dt>Ödenen</dt><dd><Money minor={lastClosed.paidMinor} currency={card.currency} /></dd></div>
                  <div className="kv"><dt>Kalan</dt><dd><Money minor={lastClosed.remainingMinor} currency={card.currency} /></dd></div>
                  <div className="kv"><dt>Asgari ödeme (bankandan)</dt><dd>{minimumOf(lastClosed.key) !== null ? <Money minor={minimumOf(lastClosed.key)!} currency={card.currency} /> : <button type="button" className="link-more" onClick={() => setMinForm(lastClosed)}>Gir</button>}</dd></div>
                </dl>
                <p className="xsmall faint">Asgari tutar Cep tarafından hesaplanmaz; bankanın bildirdiği tutarı girebilirsin. Faiz ve gecikme ücretleri eklenmez.</p>
              </div>
            )}
            <details>
              <summary className="small" style={{ cursor: 'pointer', fontWeight: 600 }}>Önceki dönemler</summary>
              <ul className="list" style={{ marginTop: 8 }}>
                {statements.slice(2).map(s => (
                  <li key={s.key} className="row between" style={{ padding: '10px 0' }}>
                    <span className="small">{formatDate(s.closing)}<br /><span className="faint">Ödenen {formatMoney(s.paidMinor, card.currency)}</span></span>
                    <span style={{ textAlign: 'right' }}><Money minor={s.chargesMinor} currency={card.currency} /><br />{statusBadge(s)}</span>
                  </li>
                ))}
              </ul>
            </details>
          </section>

          <section className="card">
            <div className="section-title"><h2>Taksitli harcamalar</h2><Button size="sm" variant="soft" icon="plus" onClick={() => setPlanForm('new')}>Ekle</Button></div>
            {plans.length === 0 ? <p className="small muted">Taksitli alışveriş yok.</p> : (
              <ul className="list">
                {plans.map(p => {
                  const pr = installmentProgress(p, txs, f.today)
                  return (
                    <li key={p.id} style={{ padding: '12px 0' }}>
                      <div className="row between"><strong className="ellipsis">{p.name}</strong><Money minor={p.totalMinor} currency={p.currency} /></div>
                      <div className="small muted">{pr.paidCount}/{p.count} taksit yansıdı · kalan <Money minor={pr.remainingMinor} currency={p.currency} />{pr.next ? ` · sonraki ${formatDate(pr.next.date, 'day')}` : ''}</div>
                      <div style={{ margin: '8px 0' }}><Progress percent={(pr.paidCount / p.count) * 100} label={`${p.name} taksit ilerlemesi`} /></div>
                      <div className="row"><Button size="sm" variant="ghost" icon="pencil" onClick={() => setPlanForm(p)}>Düzenle</Button><Button size="sm" variant="ghost" icon="trash" onClick={() => setConfirmDel(p)}>Sil</Button></div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="card">
            <h2 style={{ marginBottom: 6 }}>Ödeme geçmişi</h2>
            <TransactionList items={payments.slice(0, 12)} grouped={false} perspective={card.id} empty={<p className="small muted">Henüz kart ödemesi kaydı yok.</p>} />
          </section>
          <section className="card">
            <h2 style={{ marginBottom: 6 }}>Kart hareketleri</h2>
            <TransactionList items={spending} perspective={card.id} empty={<p className="small muted">Henüz harcama yok.</p>} />
          </section>
        </div>
      </div>
      <div className="row wrap">
        <Button variant="secondary" icon={card.archived ? 'rotate-ccw' : 'archive'} onClick={async () => { await setAccountArchived(card.id, !card.archived); toast(card.archived ? 'Kart arşivden çıkarıldı.' : 'Kart arşivlendi.') }}>{card.archived ? 'Arşivden çıkar' : 'Arşivle'}</Button>
        <Button variant="danger" icon="trash" onClick={() => setConfirmCard(true)}>Kartı sil</Button>
      </div>
      <p className="xsmall faint">Cep bankanla senkronize olmaz; ekstre bilgileri senin girdiğin kayıtlardan hesaplanır.</p>

      {edit && <AccountForm open initial={card} onClose={() => setEdit(false)} />}
      {planForm && <InstallmentForm open onClose={() => setPlanForm(null)} cardId={card.id} initial={planForm === 'new' ? undefined : planForm} />}
      {minForm && <MinimumForm onClose={() => setMinForm(null)} statement={minForm} cardId={card.id} currency={card.currency} initial={minimumOf(minForm.key)} />}
      <ConfirmDialog open={Boolean(confirmDel)} onClose={() => setConfirmDel(null)} danger title="Taksit planı silinsin mi?" confirmLabel="Planı sil"
        body={`“${confirmDel?.name}” planına ait tüm taksit kayıtları (geçmiş dahil) silinir; kart borcu ve dönem giderleri buna göre azalır.`}
        onConfirm={async () => { if (confirmDel) { await deleteInstallmentPlan(confirmDel.id); toast('Plan silindi.') } setConfirmDel(null) }} />
      <ConfirmDialog open={confirmCard} onClose={() => setConfirmCard(false)} danger title="Kart silinsin mi?" confirmLabel="Sil"
        body={txs.length || plans.length ? 'Bu kartın hareketleri olduğu için silinemez; geçmişi korumak için arşivleyebilirsiniz.' : 'Kart kaydı kalıcı olarak silinir.'}
        onConfirm={async () => { try { await deleteAccount(card.id); navigate('/hesaplar?sekme=kartlar', { replace: true }) } catch (e) { toast((e as Error).message, 'error'); setConfirmCard(false) } }} />
    </div>
  )
}

function MinimumForm({ onClose, statement, cardId, currency, initial }: { onClose(): void; statement: StatementSummary; cardId: string; currency: 'TRY' | 'USD' | 'EUR' | 'GBP'; initial: number | null }) {
  const [v, setV] = useState(initial !== null ? minorToInput(initial, currency) : '')
  const toast = useToast()
  const p = v.trim() ? parseAmountInput(v, currency) : null
  return (
    <Sheet open onClose={onClose} title="Bankanın bildirdiği asgari ödeme">
      <div className="stack-lg">
        <p className="small muted">{formatDate(statement.closing)} kesimli ekstre için bankanın bildirdiği asgari ödeme tutarını gir. Cep bu tutarı hesaplamaz.</p>
        <AmountInput label="Asgari ödeme" value={v} onChange={setV} currency={currency} error={p && !p.ok ? p.error : null} />
        <Button block onClick={async () => { if (p && !p.ok) return; await setStatementMinimum(statement.key, cardId, p?.ok ? p.minor : null); toast('Kaydedildi.'); onClose() }}>Kaydet</Button>
      </div>
    </Sheet>
  )
}

export function InstallmentForm({ open, onClose, cardId, initial }: { open: boolean; onClose(): void; cardId: string; initial?: InstallmentPlan }) {
  const f = useFinance()
  const toast = useToast()
  const card = f.accountById.get(cardId)!
  const [id] = useState(() => initial?.id ?? newId())
  const [name, setName] = useState(initial?.name ?? '')
  const [total, setTotal] = useState(initial ? minorToInput(initial.totalMinor, initial.currency) : '')
  const [count, setCount] = useState(String(initial?.count ?? 3))
  const [firstDate, setFirstDate] = useState(initial?.firstDate ?? f.today)
  const [categoryId, setCategoryId] = useState<string | undefined>(initial?.categoryId)
  const [note, setNote] = useState(initial?.note ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<Record<string, string>>({})
  const parsed = total.trim() ? parseAmountInput(total, card.currency) : null
  const n = Number(count)
  const schedule = parsed?.ok && n >= 2 && n <= 48 && firstDate ? installmentSchedule({ totalMinor: parsed.minor, count: n, firstDate }) : []

  const submit = async () => {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = 'Alışveriş adı girin.'
    if (!parsed?.ok) e.total = parsed && !parsed.ok ? parsed.error : 'Tutar girin.'
    if (!categoryId) e.category = 'Kategori seçin.'
    setErr(e)
    if (Object.keys(e).length || !parsed?.ok || !categoryId) return
    setBusy(true)
    try {
      await saveInstallmentPlan({ id, cardId, name, totalMinor: parsed.minor, currency: card.currency, count: n, firstDate, categoryId, note: note.trim() || undefined })
      toast(initial ? 'Taksit planı güncellendi.' : 'Taksitli alışveriş eklendi.')
      onClose()
    } catch (ex) {
      toast((ex as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'Taksit planını düzenle' : 'Taksitli alışveriş'}>
      <form className="stack-lg" onSubmit={e => { e.preventDefault(); submit() }} noValidate>
        <TextField label="Alışveriş adı" value={name} maxLength={60} onChange={e => setName(e.target.value)} error={err.name} placeholder="Örn. Dizüstü bilgisayar" />
        <AmountInput label="Toplam tutar" value={total} onChange={setTotal} currency={card.currency} error={err.total} />
        <div className="form-grid two">
          <SelectField label="Taksit sayısı" value={count} onChange={setCount} options={[2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 18, 24, 36].map(x => ({ value: String(x), label: `${x} taksit` }))} />
          <DatePicker label="İlk taksit tarihi" value={firstDate} onChange={setFirstDate} />
        </div>
        <CategoryPicker kind="expense" value={categoryId} onChange={setCategoryId} />
        {err.category && <div className="field-error">{err.category}</div>}
        <TextField label="Açıklama (isteğe bağlı)" value={note} onChange={e => setNote(e.target.value)} />
        {schedule.length > 0 && (
          <div className="card-soft small">
            <strong>Taksit planı</strong>
            <ul className="list" style={{ marginTop: 6 }}>
              {schedule.slice(0, 6).map(l => <li key={l.index} className="row between" style={{ padding: '6px 0' }}><span>{l.index}. taksit · {formatDate(l.date)}</span><span className="num">{formatMoney(l.amountMinor, card.currency)}</span></li>)}
              {schedule.length > 6 && <li style={{ padding: '6px 0' }} className="faint">… {schedule.length - 6} taksit daha</li>}
            </ul>
            <p className="xsmall faint" style={{ marginTop: 6 }}>Taksitlerin toplamı alışveriş tutarına tam eşittir; kuruş farkı ilk taksitlere eklenir. Her taksit kendi ayında gider sayılır.</p>
          </div>
        )}
        <p className="xsmall faint">Erken kapama veya iptal gibi banka işlemleri otomatik uygulanmaz; gerekirse planı düzenleyin.</p>
        <Button type="submit" size="lg" block loading={busy}>{initial ? 'Planı güncelle' : 'Taksitleri oluştur'}</Button>
      </form>
    </Sheet>
  )
}
