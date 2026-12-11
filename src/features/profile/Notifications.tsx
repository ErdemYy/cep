import { useState } from 'react'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { Banner, Button, Switch, useToast } from '../../components/ui'
import { SelectField } from '../../components/ui/fields'
import { savePreferences } from '../../db/repo'
import { plannedEvents, EVENT_LABELS } from '../../domain/schedule'
import { addDays } from '../../domain/dates'
import { buildICS } from '../../lib/ics'
import { fileStamp, saveFile } from '../../lib/download'
import type { ReminderType } from '../../domain/types'

const LABELS: Record<ReminderType, string> = {
  subscription: 'Abonelik ödemeleri', card_due: 'Kart son ödeme tarihleri', installment: 'Taksitler', bill: 'Planlı gelir ve giderler', debt: 'Borç / alacak vadeleri', goal: 'Hedef tarihleri', backup: 'Yedek hatırlatması',
}

export default function Notifications() {
  const f = useFinance()
  const toast = useToast()
  const p = f.preferences
  const supported = typeof Notification !== 'undefined'
  const [perm, setPerm] = useState(supported ? Notification.permission : 'denied')
  return (
    <div className="page page-narrow">
      <PageHeader title="Hatırlatıcılar" back="/profil" />
      <Banner icon="info">Cep sunucu kullanmadığı için uygulama kapalıyken bildirim gönderemez. Hatırlatmalar uygulama açıkken uygulama içinde (izin verirsen sistem bildirimi olarak) gösterilir. Kapalıyken de hatırlatılmak için ödemeleri takvim uygulamana aktarabilirsin.</Banner>
      <section className="card stack">
        <h2>Bildirim türleri</h2>
        {(Object.keys(LABELS) as ReminderType[]).map(k => (
          <Switch key={k} checked={p.reminders[k]} onChange={v => savePreferences({ reminders: { ...p.reminders, [k]: v } })} label={LABELS[k]} />
        ))}
        <SelectField label="Kaç gün önce" value={String(p.reminderLeadDays)} onChange={v => savePreferences({ reminderLeadDays: Number(v) })} options={[0, 1, 2, 3, 5, 7].map(n => ({ value: String(n), label: n === 0 ? 'Aynı gün' : `${n} gün önce` }))} />
        <SelectField label="Yedek hatırlatma sıklığı" value={String(p.backupReminderDays)} onChange={v => savePreferences({ backupReminderDays: Number(v) })} options={[7, 14, 30, 60].map(n => ({ value: String(n), label: `${n} günde bir` }))} />
      </section>
      <section className="card stack">
        <h2>Sistem bildirimleri</h2>
        {!supported ? <p className="small muted">Bu tarayıcı bildirimleri desteklemiyor. iPhone ve iPad’de bildirimler yalnızca ana ekrana eklenmiş uygulamada kullanılabilir.</p>
          : perm === 'granted' ? <p className="small">İzin verildi. Uygulama açıkken yaklaşan ödemeler sistem bildirimi olarak da gösterilir.</p>
            : perm === 'denied' ? <p className="small muted">Bildirim izni reddedilmiş. Tarayıcı veya cihaz ayarlarından değiştirebilirsin.</p>
              : <Button variant="secondary" icon="bell" onClick={async () => setPerm(await Notification.requestPermission())}>Bildirim izni ver</Button>}
      </section>
      <section className="card stack">
        <h2>Takvime aktar</h2>
        <p className="small muted">Önümüzdeki 120 günün planlı ödemelerini .ics dosyası olarak takvim uygulamana ekle. Dosyada tutar, hesap veya kart bilgisi bulunmaz.</p>
        <Button variant="secondary" icon="calendar" onClick={async () => {
          const ev = plannedEvents(f, f.today, addDays(f.today, 120)).filter(e => e.type !== 'goal')
          if (!ev.length) { toast('Planlı ödeme yok.'); return }
          await saveFile(buildICS(ev.map(e => ({ uid: e.id, date: e.date, title: `Cep: ${EVENT_LABELS[e.type]}` }))), `cep-hatirlatmalar-${fileStamp()}.ics`, 'text/calendar')
        }}>.ics dosyası oluştur</Button>
      </section>
    </div>
  )
}
