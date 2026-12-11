import { useMemo, useState } from 'react'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { Banner, Button, ConfirmDialog, EmptyState, Money, SegmentedControl, Sheet, useToast } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { SubscriptionAvatar } from '../../components/finance/Finance'
import { RecurrenceField } from '../../components/finance/RecurrenceField'
import { AccountPicker, AmountInput, CategoryPicker, CurrencyInput, DatePicker, SelectField, TextField } from '../../components/ui/fields'
import { SUBSCRIPTION_GROUPS, SUBSCRIPTION_TEMPLATES, type SubscriptionTemplate } from '../../domain/catalog'
import { PERIOD_LABELS, monthlyEquivalent, yearlyEquivalent } from '../../domain/recurrence'
import { diffDays, formatDate, parts, relativeDayLabel } from '../../domain/dates'
import { minorToInput, parseAmountInput, type CurrencyCode } from '../../domain/money'
import { deleteSubscription, markSubscriptionPaid, saveSubscription, setSubscriptionStatus, skipSubscriptionPeriod } from '../../db/repo'
import { newId } from '../../lib/id'
import type { Recurrence, Subscription, SubscriptionStatus } from '../../domain/types'

type Tab = 'active' | 'history'

export default function Subscriptions() {
  const f = useFinance()
  const [tab, setTab] = useState<Tab>('active')
  const [picker, setPicker] = useState(false)
  const [form, setForm] = useState<{ template?: SubscriptionTemplate; initial?: Subscription } | null>(null)
  const [pay, setPay] = useState<Subscription | null>(null)
  const active = f.subscriptions.filter(s => s.status === 'active').sort((a, b) => (a.nextDate < b.nextDate ? -1 : 1))
  const inactive = f.subscriptions.filter(s => s.status !== 'active')
  const totals = useMemo(() => {
    const m = new Map<CurrencyCode, { monthly: number; yearly: number; count: number }>()
    for (const s of active) {
      const t = m.get(s.currency) ?? { monthly: 0, yearly: 0, count: 0 }
      t.monthly += monthlyEquivalent(s.amountMinor, s.recurrence)
      t.yearly += yearlyEquivalent(s.amountMinor, s.recurrence)
      t.count++
      m.set(s.currency, t)
    }
    return [...m.entries()]
  }, [active])
  const history = f.transactions.filter(t => t.subscriptionId).slice(0, 30)

  return (
    <div className="page">
      <PageHeader title="Abonelikler" back="/butce" actions={<Button size="sm" icon="plus" onClick={() => setPicker(true)}>Abonelik ekle</Button>} />
      {totals.length > 0 && (
        <div className="grid-2">
          {totals.map(([c, t]) => (
            <section key={c} className="hero" style={{ padding: 18 }} aria-label={`Abonelik özeti ${c}`}>
              <div className="hero-label"><Icon name="repeat" size={18} />Aktif abonelikler {totals.length > 1 ? `(${c})` : ''}</div>
              <div className="row between" style={{ marginTop: 10, alignItems: 'flex-end' }}>
                <div><div className="hero-change">Aylık tahmini</div><div style={{ fontSize: 24, fontWeight: 700 }} className="num"><Money minor={t.monthly} currency={c} /></div></div>
                <div style={{ textAlign: 'right' }}><div className="hero-change">Yıllık tahmini</div><div style={{ fontWeight: 650 }} className="num"><Money minor={t.yearly} currency={c} /></div></div>
              </div>
              <div className="hero-note">{t.count} aktif abonelik · Farklı periyotlar aylık eşdeğere çevrilerek tahmin edilir.</div>
            </section>
          ))}
        </div>
      )}
      <SegmentedControl<Tab> label="Abonelik listesi" variant="soft" value={tab} onChange={setTab} options={[{ value: 'active', label: `Aktif (${active.length})` }, { value: 'history', label: 'Geçmiş ve pasif' }]} />
      {tab === 'active' ? (
        active.length === 0 ? (
          <div className="card"><EmptyState icon="repeat" title="Aktif abonelik yok" text="Video, müzik, bulut veya yazılım aboneliklerini ekleyerek yaklaşan ödemeleri takip et. Tutarı sen girersin; Cep fiyat bilgisi sunmaz." action={<Button icon="plus" onClick={() => setPicker(true)}>Abonelik ekle</Button>} /></div>
        ) : (
          <section className="card">
            <ul className="list">
              {active.map(s => {
                const overdue = s.nextDate < f.today
                const days = diffDays(s.nextDate, f.today)
                return (
                  <li key={s.id} className="tx-row" style={{ alignItems: 'center' }}>
                    <SubscriptionAvatar name={s.name} icon={SUBSCRIPTION_GROUPS[s.group]?.icon ?? 'repeat'} />
                    <button type="button" className="tx-main" style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', color: 'inherit', cursor: 'pointer' }} onClick={() => setForm({ initial: s })}>
                      <span className="tx-title">{s.name}</span>
                      <span className="tx-sub">{PERIOD_LABELS[s.recurrence.period]} · <span className={overdue ? 'expense' : ''}>{overdue ? `Gecikmiş (${formatDate(s.nextDate, 'short')})` : days <= 7 ? relativeDayLabel(s.nextDate, f.today) : formatDate(s.nextDate, 'short')}</span></span>
                    </button>
                    <span className="stack" style={{ gap: 4, alignItems: 'flex-end' }}>
                      <span className="tx-amount num"><Money minor={s.amountMinor} currency={s.currency} /></span>
                      {s.nextDate <= f.today && <Button size="sm" variant="soft" onClick={() => setPay(s)}>Ödendi</Button>}
                    </span>
                  </li>
                )
              })}
            </ul>
            <p className="xsmall faint" style={{ marginTop: 8 }}>Ödeme günü gelen abonelikler otomatik gider sayılmaz; “Ödendi” ile onayladığında işlem oluşur.</p>
          </section>
        )
      ) : (
        <>
          {inactive.length > 0 && (
            <section className="card">
              <h2 style={{ marginBottom: 6 }}>Pasif abonelikler</h2>
              <ul className="list">
                {inactive.map(s => (
                  <li key={s.id}><button type="button" className="tx-row" style={{ width: '100%', background: 'none', border: 0, color: 'inherit', textAlign: 'left', cursor: 'pointer' }} onClick={() => setForm({ initial: s })}>
                    <SubscriptionAvatar name={s.name} icon="repeat" />
                    <span className="tx-main"><span className="tx-title">{s.name}</span><span className="tx-sub">{s.status === 'paused' ? 'Duraklatıldı' : 'Cep içinde iptal edildi'}</span></span>
                    <span className="tx-amount num muted"><Money minor={s.amountMinor} currency={s.currency} /></span>
                  </button></li>
                ))}
              </ul>
            </section>
          )}
          <section className="card">
            <h2 style={{ marginBottom: 6 }}>Ödeme geçmişi</h2>
            {history.length === 0 ? <p className="small muted">Henüz kaydedilmiş abonelik ödemesi yok.</p> : history.map(t => (
              <div key={t.id} className="kv"><dt>{formatDate(t.date)} · {t.title}</dt><dd><Money minor={t.amountMinor} currency={t.currency} /></dd></div>
            ))}
          </section>
        </>
      )}
      {picker && <TemplatePicker onClose={() => setPicker(false)} onPick={t => { setPicker(false); setForm({ template: t }) }} />}
      {form && <SubscriptionForm template={form.template} initial={form.initial} onClose={() => setForm(null)} />}
      {pay && <PaySheet sub={pay} onClose={() => setPay(null)} />}
    </div>
  )
}

function TemplatePicker({ onClose, onPick }: { onClose(): void; onPick(t?: SubscriptionTemplate): void }) {
  const [q, setQ] = useState('')
  const list = SUBSCRIPTION_TEMPLATES.filter(t => t.name.toLocaleLowerCase('tr-TR').includes(q.toLocaleLowerCase('tr-TR')))
  const groups = Object.entries(SUBSCRIPTION_GROUPS).map(([g, meta]) => ({ g, meta, items: list.filter(t => t.group === g) })).filter(x => x.items.length)
  return (
    <Sheet open onClose={onClose} title="Abonelik ekle">
      <div className="stack-lg">
        <TextField label="Ara" value={q} onChange={e => setQ(e.target.value)} placeholder="Ör. müzik, bulut" />
        <Button variant="secondary" icon="plus" onClick={() => onPick(undefined)}>Özel abonelik oluştur</Button>
        {groups.map(({ g, meta, items }) => (
          <div key={g} className="stack">
            <span className="field-label"><Icon name={meta.icon} size={15} /> {meta.label}</span>
            <div className="chips">
              {items.map(t => <button key={t.id} type="button" className="chip" onClick={() => onPick(t)}>{t.name}</button>)}
            </div>
          </div>
        ))}
        <p className="xsmall faint">Şablonlar yalnızca ad önerisidir. Marka logosu veya fiyat içermez; tutarı kendin girersin.</p>
      </div>
    </Sheet>
  )
}

function SubscriptionForm({ template, initial, onClose }: { template?: SubscriptionTemplate; initial?: Subscription; onClose(): void }) {
  const f = useFinance()
  const toast = useToast()
  const [id] = useState(() => initial?.id ?? newId())
  const [name, setName] = useState(initial?.name ?? template?.name ?? '')
  const [group, setGroup] = useState(initial?.group ?? template?.group ?? 'other')
  const [currency, setCurrency] = useState<CurrencyCode>(initial?.currency ?? f.base)
  const [amount, setAmount] = useState(initial ? minorToInput(initial.amountMinor, initial.currency) : '')
  const [recurrence, setRecurrence] = useState<Recurrence>(initial?.recurrence ?? { period: 'monthly' })
  const [nextDate, setNextDate] = useState(initial?.nextDate ?? f.today)
  const [accountId, setAccountId] = useState<string | undefined>(initial?.accountId)
  const [categoryId, setCategoryId] = useState<string | undefined>(initial?.categoryId ?? 'exp-subscriptions')
  const [note, setNote] = useState(initial?.note ?? '')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<'cancel' | 'delete' | null>(null)
  const [err, setErr] = useState<Record<string, string>>({})

  const submit = async () => {
    const e: Record<string, string> = {}
    const a = parseAmountInput(amount, currency)
    if (!name.trim()) e.name = 'Ad girin.'
    if (!a.ok) e.amount = a.error
    if (!categoryId) e.category = 'Kategori seçin.'
    setErr(e)
    if (Object.keys(e).length || !a.ok || !categoryId) return
    setBusy(true)
    try {
      const sameDate = initial && initial.nextDate === nextDate
      await saveSubscription({
        id, name, templateId: initial?.templateId ?? template?.id, group, amountMinor: a.minor, currency, recurrence,
        startDate: initial?.startDate ?? nextDate, nextDate, anchorDay: sameDate ? initial.anchorDay : parts(nextDate).d,
        accountId, categoryId, status: initial?.status ?? 'active', note: note.trim() || undefined,
      })
      toast(initial ? 'Abonelik güncellendi.' : 'Abonelik eklendi.')
      onClose()
    } catch (ex) {
      toast((ex as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const setStatus = async (s: SubscriptionStatus) => { await setSubscriptionStatus(id, s); toast(s === 'active' ? 'Abonelik yeniden etkinleştirildi.' : s === 'paused' ? 'Abonelik duraklatıldı.' : 'Abonelik Cep içinde iptal edildi.'); onClose() }

  return (
    <Sheet open onClose={onClose} title={initial ? 'Aboneliği düzenle' : 'Yeni abonelik'}>
      <form className="stack-lg" onSubmit={e => { e.preventDefault(); submit() }} noValidate>
        <TextField label="Abonelik adı" value={name} maxLength={60} onChange={e => setName(e.target.value)} error={err.name} />
        <SelectField label="Grup" value={group} onChange={setGroup} options={Object.entries(SUBSCRIPTION_GROUPS).map(([value, m]) => ({ value, label: m.label }))} />
        <CurrencyInput value={currency} onChange={c => { setCurrency(c); setAccountId(undefined) }} />
        <AmountInput label="Dönem tutarı" value={amount} onChange={setAmount} currency={currency} error={err.amount} />
        <RecurrenceField value={recurrence} onChange={setRecurrence} />
        <DatePicker label="Sonraki ödeme tarihi" value={nextDate} onChange={setNextDate} />
        <AccountPicker label="Ödeme hesabı veya kartı (isteğe bağlı)" value={accountId} onChange={setAccountId} filter={a => a.currency === currency && !a.archived} allowNone="Ödemede seçeceğim" />
        <CategoryPicker kind="expense" value={categoryId} onChange={setCategoryId} />
        {err.category && <span className="field-error">{err.category}</span>}
        <TextField label="Not (isteğe bağlı)" value={note} maxLength={200} onChange={e => setNote(e.target.value)} />
        <Button type="submit" size="lg" block loading={busy}>{initial ? 'Kaydet' : 'Aboneliği ekle'}</Button>
        {initial && (
          <div className="stack">
            {initial.status === 'active' && initial.nextDate < f.today && <Button variant="secondary" icon="chevron-right" onClick={async () => { await skipSubscriptionPeriod(id); toast('Dönem atlandı.'); onClose() }}>Bu dönemi atla (ödeme kaydetme)</Button>}
            {initial.status === 'active' && <Button variant="secondary" icon="clock" onClick={() => setStatus('paused')}>Duraklat</Button>}
            {initial.status === 'active' && <Button variant="secondary" icon="x" onClick={() => setConfirm('cancel')}>İptal edildi olarak işaretle</Button>}
            {initial.status !== 'active' && <Button variant="secondary" icon="rotate-ccw" onClick={() => setStatus('active')}>Yeniden etkinleştir</Button>}
            <Button variant="danger" icon="trash" onClick={() => setConfirm('delete')}>Sil</Button>
          </div>
        )}
      </form>
      <ConfirmDialog open={confirm === 'cancel'} onClose={() => setConfirm(null)} title="İptal edildi olarak işaretlensin mi?" confirmLabel="İşaretle"
        body="Bu işlem yalnızca Cep içindeki kaydı günceller. Gerçek aboneliğini hizmet sağlayıcının kendi uygulaması veya sitesi üzerinden iptal etmelisin." onConfirm={() => setStatus('cancelled')} />
      <ConfirmDialog open={confirm === 'delete'} onClose={() => setConfirm(null)} danger title="Abonelik silinsin mi?" confirmLabel="Sil"
        body="Abonelik kaydı silinir. Daha önce kaydedilen ödeme işlemleri korunur." onConfirm={async () => { await deleteSubscription(id); toast('Abonelik silindi.'); onClose() }} />
    </Sheet>
  )
}

function PaySheet({ sub, onClose }: { sub: Subscription; onClose(): void }) {
  const f = useFinance()
  const toast = useToast()
  const [accountId, setAccountId] = useState<string | undefined>(sub.accountId)
  const [date, setDate] = useState(sub.nextDate <= f.today ? sub.nextDate : f.today)
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open onClose={onClose} title={`${sub.name} ödemesi`}>
      <div className="stack-lg">
        <div className="card-soft row between"><span>Dönem: {formatDate(sub.nextDate)}</span><strong className="num"><Money minor={sub.amountMinor} currency={sub.currency} /></strong></div>
        <AccountPicker label="Ödenen hesap veya kart" value={accountId} onChange={setAccountId} filter={a => a.currency === sub.currency && !a.archived} />
        <DatePicker label="Ödeme tarihi" value={date} onChange={setDate} max={f.today} />
        {!f.accounts.some(a => a.currency === sub.currency && !a.archived) && <Banner tone="warn">Bu para biriminde ({sub.currency}) hesap yok. Önce hesap oluştur.</Banner>}
        <Button size="lg" block loading={busy} disabled={!accountId} onClick={async () => {
          if (!accountId) return
          setBusy(true)
          try {
            const r = await markSubscriptionPaid(sub.id, accountId, date, sub.nextDate)
            toast(r.duplicate ? 'Bu dönem zaten kaydedilmiş.' : 'Ödeme gider olarak kaydedildi.')
            onClose()
          } catch (e) { toast((e as Error).message, 'error'); setBusy(false) }
        }}>Ödendi olarak kaydet</Button>
      </div>
    </Sheet>
  )
}
