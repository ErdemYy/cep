/**
 * Uygulama açıkken çalışan hatırlatıcı. Sunucu veya push servisi kullanılmaz.
 * Her olay için günde en fazla bir kez gösterim yapılır (sessionStorage değil, localStorage ile — yalnızca olay kimliği ve tarih).
 * Bildirim metinleri tutar içermez; kilit ekranında finansal bilgi görünmez.
 */
import { useEffect } from 'react'
import { useFinance } from '../../app/store'
import { useToast } from '../../components/ui'
import { plannedEvents, EVENT_LABELS, type EventType } from '../../domain/schedule'
import { addDays } from '../../domain/dates'
import type { ReminderType } from '../../domain/types'

const TYPE_MAP: Record<EventType, ReminderType> = {
  subscription: 'subscription', card_due: 'card_due', installment: 'installment', recurring_income: 'bill', recurring_expense: 'bill', debt: 'debt', goal: 'goal',
}
const KEY = 'cep.reminded'

function shownToday(today: string): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { d?: string; ids?: string[] }
    return new Set(raw.d === today ? raw.ids ?? [] : [])
  } catch { return new Set() }
}

export function ReminderRunner() {
  const f = useFinance()
  const toast = useToast()
  useEffect(() => {
    if (!f.ready || !f.profile?.onboarded) return
    const timer = window.setTimeout(() => {
      const p = f.preferences
      const seen = shownToday(f.today)
      const due = plannedEvents(f, f.today, addDays(f.today, p.reminderLeadDays)).filter(e => p.reminders[TYPE_MAP[e.type]] && !seen.has(e.id) && e.type !== 'installment')
      const overdue = plannedEvents(f, addDays(f.today, -31), f.today).filter(e => e.overdue && p.reminders[TYPE_MAP[e.type]] && !seen.has(e.id))
      const all = [...overdue, ...due.filter(d => !overdue.some(o => o.id === d.id))]
      const lastBackup = p.lastBackupAt ? Date.parse(p.lastBackupAt) : null
      const backupDue = p.reminders.backup && f.transactions.length >= 10 && !seen.has('backup') && (lastBackup === null || Date.now() - lastBackup > p.backupReminderDays * 86_400_000)
      if (!all.length && !backupDue) return
      if (all.length) {
        const text = all.length === 1 ? `${EVENT_LABELS[all[0]!.type]}: ${all[0]!.title}${all[0]!.overdue ? ' (gecikmiş)' : ''}` : `${all.length} yaklaşan veya geciken ödeme var.`
        toast(text)
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.visibilityState === 'visible') {
          try { new Notification('Cep', { body: all.length === 1 ? `${EVENT_LABELS[all[0]!.type]} hatırlatması` : `${all.length} ödeme hatırlatması`, tag: 'cep-reminder', icon: '/brand/icon-192.png' }) } catch { /* bazı tarayıcılar yalnızca SW bildirimine izin verir */ }
        }
      }
      if (backupDue) window.setTimeout(() => toast('Son yedeğinin üzerinden zaman geçti. Profil → Verilerim’den yedek alabilirsin.'), all.length ? 4500 : 0)
      try { localStorage.setItem(KEY, JSON.stringify({ d: f.today, ids: [...seen, ...all.map(e => e.id), ...(backupDue ? ['backup'] : [])] })) } catch { /* depolama dolu */ }
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [f.ready, f.today, f.profile?.onboarded]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
