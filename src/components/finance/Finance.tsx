import { Link } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { Money, Progress } from '../ui'
import { CategoryIcon } from '../ui/fields'
import { useFinance } from '../../app/store'
import { usePrefs } from '../../app/prefs'
import type { Account, Transaction } from '../../domain/types'
import { KIND_LABELS } from '../../domain/ledger'
import { formatDate, relativeDayLabel } from '../../domain/dates'
import { ACCOUNT_KIND_LABELS } from '../../domain/catalog'
import { formatPercent, type CurrencyCode } from '../../domain/money'
import type { GoalProgress } from '../../domain/goals'
import type { ReactNode } from 'react'

/** İşlemin seçilen hesaba göre işaretli etkisi (liste görünümleri için). */
export function signedAmount(tx: Transaction, perspective?: string): number {
  switch (tx.kind) {
    case 'income': case 'refund': case 'debt_borrow': case 'loan_collect': return tx.amountMinor
    case 'expense': case 'debt_repay': case 'loan_give': return -tx.amountMinor
    case 'adjustment': return (tx.adjustSign ?? 1) * tx.amountMinor
    case 'transfer': case 'card_payment':
      if (perspective && tx.toAccountId === perspective) return tx.toAmountMinor ?? tx.amountMinor
      return -tx.amountMinor
  }
}

export function TransactionRow({ tx, perspective, showDate = true }: { tx: Transaction; perspective?: string; showDate?: boolean }) {
  const { categoryById, accountById, today } = useFinance()
  const cat = tx.categoryId ? categoryById.get(tx.categoryId) : undefined
  const acc = accountById.get(tx.accountId)
  const to = tx.toAccountId ? accountById.get(tx.toAccountId) : undefined
  const neutral = !['income', 'expense', 'refund'].includes(tx.kind)
  const kind = tx.kind === 'income' ? 'income' : neutral ? 'transfer' : 'expense'
  const amount = signedAmount(tx, perspective)
  const currency = perspective && tx.toAccountId === perspective && to ? to.currency : tx.currency
  const sub = neutral
    ? `${KIND_LABELS[tx.kind]}${to ? ` · ${acc?.name ?? ''} → ${to.name}` : acc ? ` · ${acc.name}` : ''}`
    : `${cat?.name ?? 'Kategorisiz'} · ${acc?.name ?? ''}`
  const planned = tx.date > today
  return (
    <Link to={`/islem/${tx.id}`} className="tx-row">
      <CategoryIcon category={neutral ? undefined : cat} kind={kind} />
      <span className="tx-main">
        <span className="tx-title ellipsis">{tx.title}</span>
        <span className="tx-sub ellipsis">{sub}</span>
      </span>
      <span className="tx-amount">
        <Money minor={amount} currency={currency} sign={neutral ? 'auto' : 'always'} className={amount > 0 && !neutral ? 'income' : ''} />
        {showDate && <span className="tx-date">{planned ? <span className="badge warn">Planlı · {formatDate(tx.date, 'short')}</span> : relativeDayLabel(tx.date, today)}</span>}
      </span>
    </Link>
  )
}

export function TransactionList({ items, perspective, grouped = true, empty }: { items: Transaction[]; perspective?: string; grouped?: boolean; empty?: ReactNode }) {
  const { today } = useFinance()
  if (!items.length) return <>{empty}</>
  if (!grouped) return <ul className="list">{items.map(t => <li key={t.id}><TransactionRow tx={t} perspective={perspective} /></li>)}</ul>
  const groups: [string, Transaction[]][] = []
  for (const t of items) {
    const last = groups[groups.length - 1]
    if (last && last[0] === t.date) last[1].push(t)
    else groups.push([t.date, [t]])
  }
  return (
    <div>
      {groups.map(([date, list]) => (
        <section key={date} aria-label={relativeDayLabel(date, today)}>
          <div className="group-date"><span>{relativeDayLabel(date, today)}</span></div>
          <ul className="list">{list.map(t => <li key={t.id}><TransactionRow tx={t} perspective={perspective} showDate={false} /></li>)}</ul>
        </section>
      ))}
    </div>
  )
}

export function AccountCard({ account, balance, onClick, sub }: { account: Account; balance: number; onClick?(): void; sub?: ReactNode }) {
  const isCard = account.kind === 'credit_card'
  const content = (
    <>
      <div className="vcard-top">
        <span className="row" style={{ gap: 8 }}>
          <Icon name={account.icon} size={18} />
          <span className="vcard-name ellipsis">{account.name}</span>
        </span>
        <span className="vcard-kind">{ACCOUNT_KIND_LABELS[account.kind]}</span>
      </div>
      <div>
        <div className="vcard-kind">{isCard ? 'Güncel borç' : 'Bakiye'}</div>
        <div className="vcard-amount"><Money minor={isCard ? Math.max(0, -balance) : balance} currency={account.currency} /></div>
      </div>
      <div className="vcard-bottom">
        <span>{isCard && account.card?.last4 ? <span className="vcard-digits">•••• {account.card.last4}</span> : <span>{account.currency}</span>}</span>
        {sub ?? <span className="vcard-mark" aria-hidden><svg viewBox="8 8 52 52" width="26" height="26"><rect x="20" y="34" width="36" height="17" rx="8.5" fill="currentColor" opacity=".45" /><path d="M15.2 46.6 L33.6 16.9 A6 6 0 0 1 38.7 14 L47.8 14 A3.4 3.4 0 0 1 50.7 19.2 L32.3 48.9 A6 6 0 0 1 27.2 51.8 L18.1 51.8 A3.4 3.4 0 0 1 15.2 46.6 Z" fill="currentColor" opacity=".8" /></svg></span>}
      </div>
    </>
  )
  return onClick ? (
    <button type="button" className={`vcard ${account.visualStyle}`} onClick={onClick} aria-label={`${account.name} ayrıntıları`} style={{ textAlign: 'left', border: 0, font: 'inherit' }}>{content}</button>
  ) : <div className={`vcard ${account.visualStyle}`}>{content}</div>
}

export function BudgetProgress({ icon, name, spent, limit, currency, percent, period }: { icon?: string; name: string; spent: number; limit: number; currency: CurrencyCode; percent: number | null; period?: string }) {
  const over = spent > limit
  const { hidden } = usePrefs()
  return (
    <div className="row" style={{ alignItems: 'flex-start', padding: '10px 0' }}>
      {icon && <span className="ci"><Icon name={icon} /></span>}
      <div className="grow">
        <div className="row between">
          <span style={{ fontWeight: 600 }} className="ellipsis">{name}</span>
          <span className={`small num ${over ? 'expense' : 'muted'}`} style={{ fontWeight: 650 }}>{hidden ? '' : formatPercent(percent)}{over ? ' · aşıldı' : ''}</span>
        </div>
        <div className="small muted num" style={{ margin: '2px 0 8px' }}>
          <Money minor={spent} currency={currency} /> / <Money minor={limit} currency={currency} />{period ? ` · ${period}` : ''}
        </div>
        <Progress percent={percent} label={`${name} bütçe kullanımı`} />
        <div className="progress-meta">
          {over ? <span className="expense">Aşım: <Money minor={spent - limit} currency={currency} /></span> : <span>Kalan: <Money minor={limit - spent} currency={currency} /></span>}
        </div>
      </div>
    </div>
  )
}

export function GoalCard({ progress, to }: { progress: GoalProgress; to: string }) {
  const g = progress.goal
  return (
    <Link to={to} className="card" style={{ display: 'block' }}>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <span className="ci" style={{ width: 44, height: 44 }}><Icon name={g.icon} /></span>
        <div className="grow">
          <div className="row between">
            <h3 className="ellipsis" style={{ fontSize: 16 }}>{g.name}</h3>
            <span className="num" style={{ fontWeight: 700 }}>{formatPercent(progress.percent)}</span>
          </div>
          <div className="small muted">Hedef: <Money minor={g.targetMinor} currency={g.currency} />{g.targetDate ? ` · ${formatDate(g.targetDate)}` : ''}</div>
        </div>
      </div>
      <div style={{ margin: '14px 0 10px' }}><Progress percent={progress.percent} label={`${g.name} ilerlemesi`} thick /></div>
      <div className="row between small">
        <span><span className="muted">Biriken</span><br /><Money minor={progress.savedMinor} currency={g.currency} className="num" /></span>
        <span style={{ textAlign: 'right' }}><span className="muted">Kalan</span><br /><Money minor={progress.remainingMinor} currency={g.currency} /></span>
      </div>
      {g.status === 'completed' && <span className="badge good" style={{ marginTop: 10 }}>Tamamlandı</span>}
    </Link>
  )
}

export function StatTile({ icon, tone, label, children, to }: { icon: string; tone: 'in' | 'out' | 'neutral'; label: string; children: ReactNode; to?: string }) {
  const body = (
    <div className="stat">
      <div className="stat-head"><span className={`stat-icon ${tone}`}><Icon name={icon} /></span>{label}</div>
      <div className="stat-value num">{children}</div>
    </div>
  )
  return to ? <Link to={to} className="card tight" style={{ display: 'block' }}>{body}</Link> : <div className="card tight">{body}</div>
}

export function SubscriptionAvatar({ name, icon }: { name: string; icon: string }) {
  return (
    <span className="ci mono" aria-hidden title={name}>
      {name.trim() ? name.trim().charAt(0).toLocaleUpperCase('tr-TR') : <Icon name={icon} />}
    </span>
  )
}
