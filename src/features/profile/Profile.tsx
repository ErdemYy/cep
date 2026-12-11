import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { usePrefs } from '../../app/prefs'
import { Button, Sheet, Switch, useToast } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { CurrencyInput, TextField } from '../../components/ui/fields'
import { AvatarImage } from './Avatar'
import { saveProfile, saveMedia, deleteMedia } from '../../db/repo'
import { processImage } from '../../lib/image'
import { nowStamp } from '../../lib/id'
import { APP_VERSION } from '../../lib/version'
import type { CurrencyCode } from '../../domain/money'

const MENU: { to: string; icon: string; title: string; desc: string }[][] = [
  [
    { to: '/profil/gorunum', icon: 'sun-moon', title: 'Görünüm', desc: 'Açık, koyu veya sistem teması' },
    { to: '/profil/gizlilik', icon: 'lock', title: 'Gizlilik ve uygulama kilidi', desc: 'PIN kilidi, tutarları gizleme' },
    { to: '/profil/hatirlaticilar', icon: 'bell', title: 'Hatırlatıcılar', desc: 'Ödeme ve yedek hatırlatmaları' },
  ],
  [
    { to: '/profil/kategoriler', icon: 'tag', title: 'Kategoriler', desc: 'Gelir ve gider kategorileri' },
    { to: '/kurlar', icon: 'coins', title: 'Döviz kurları', desc: 'Manuel kur kayıtları' },
    { to: '/araclar', icon: 'calculator', title: 'Hesaplama araçları', desc: 'Birikim, bütçe, faiz' },
    { to: '/raporlar', icon: 'file-text', title: 'Raporlar', desc: 'PDF ve CSV dışa aktarma' },
  ],
  [
    { to: '/profil/verilerim', icon: 'database', title: 'Verilerim ve yedekleme', desc: 'Yedek al, geri yükle, sil' },
    { to: '/hakkinda', icon: 'info', title: 'Hakkında ve kurulum', desc: `Sürüm ${APP_VERSION}, ana ekrana ekleme` },
  ],
]

export default function Profile() {
  const f = useFinance()
  const { hidden, setHidden } = usePrefs()
  const [edit, setEdit] = useState(false)
  return (
    <div className="page page-narrow">
      <header className="page-header"><h1>Profil</h1></header>
      <section className="card row" style={{ gap: 16 }}>
        <span className="avatar" style={{ width: 64, height: 64, fontSize: 24 }}><AvatarImage /></span>
        <div className="grow">
          <strong style={{ fontSize: 18 }}>{f.profile?.name?.trim() || 'İsimsiz kullanıcı'}</strong>
          <div className="small muted">Ana para birimi: {f.base} · Veriler yalnızca bu cihazda</div>
        </div>
        <Button size="sm" variant="secondary" icon="pencil" onClick={() => setEdit(true)}>Düzenle</Button>
      </section>
      <section className="card"><Switch checked={hidden} onChange={setHidden} label="Tutarları gizle" /></section>
      {MENU.map((group, i) => (
        <section key={i} className="card" style={{ padding: 6 }}>
          <ul className="menu-list">
            {group.map(m => (
              <li key={m.to}><Link to={m.to} className="menu-item"><span className="mi"><Icon name={m.icon} /></span><span className="grow">{m.title}<span className="desc">{m.desc}</span></span><Icon name="chevron-right" /></Link></li>
            ))}
          </ul>
        </section>
      ))}
      <p className="xsmall faint" style={{ textAlign: 'center' }}>Cep hesap, üyelik veya bulut kullanmaz. Bankalara bağlanmaz; ödeme yapmaz.</p>
      {edit && <ProfileEditor onClose={() => setEdit(false)} />}
    </div>
  )
}

function ProfileEditor({ onClose }: { onClose(): void }) {
  const f = useFinance()
  const toast = useToast()
  const [name, setName] = useState(f.profile?.name ?? '')
  const [currency, setCurrency] = useState<CurrencyCode>(f.base)
  const [busy, setBusy] = useState(false)
  const base = f.profile ?? { name: '', baseCurrency: f.base, onboarded: true, createdAt: nowStamp() }

  const onAvatar = async (file?: File) => {
    if (!file) return
    setBusy(true)
    try {
      const media = await processImage(file, 'avatar')
      await saveMedia(media)
      if (base.avatarId) await deleteMedia(base.avatarId)
      await saveProfile({ ...base, avatarId: media.id })
      toast('Profil fotoğrafı güncellendi. Konum gibi meta veriler kaldırıldı.')
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusy(false) }
  }

  return (
    <Sheet open onClose={onClose} title="Profili düzenle">
      <div className="stack-lg">
        <div className="row">
          <span className="avatar" style={{ width: 64, height: 64 }}><AvatarImage /></span>
          <label className="btn btn-secondary btn-sm"><Icon name="camera" size={16} />Fotoğraf seç<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => { onAvatar(e.target.files?.[0]); e.target.value = '' }} /></label>
          {base.avatarId && <Button size="sm" variant="ghost" onClick={async () => { await deleteMedia(base.avatarId!); const { avatarId: _a, ...rest } = base; void _a; await saveProfile(rest); toast('Fotoğraf kaldırıldı.') }}>Kaldır</Button>}
        </div>
        <TextField label="Ad (isteğe bağlı)" value={name} maxLength={40} onChange={e => setName(e.target.value)} hint="Yalnızca karşılama metninde kullanılır." />
        <CurrencyInput label="Ana para birimi" value={currency} onChange={setCurrency} />
        {currency !== f.base && <p className="xsmall faint" style={{ marginTop: -10 }}>Ana para birimi değişince toplamlar yeni birime girdiğin kurlarla çevrilir. Kayıtlı tutarlar değişmez.</p>}
        <Button size="lg" block loading={busy} onClick={async () => {
          setBusy(true)
          try { await saveProfile({ ...base, name: name.trim(), baseCurrency: currency }); toast('Profil kaydedildi.'); onClose() } catch (e) { toast((e as Error).message, 'error') } finally { setBusy(false) }
        }}>Kaydet</Button>
      </div>
    </Sheet>
  )
}
