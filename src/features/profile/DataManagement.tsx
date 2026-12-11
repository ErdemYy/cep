import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { useBusy } from '../../app/pwa'
import { Banner, Button, ConfirmDialog, hardNavigate, SegmentedControl, Sheet, useToast } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { Field } from '../../components/ui/fields'
import { BackupError, checkPasswordStrength, createBackupArchive, encryptArchive, isEncrypted, openBackupFile, restoreBackup, type ParsedBackup, LIMITS } from '../../db/backup'
import { savePreferences, wipeAllData } from '../../db/repo'
import { fileStamp, saveFile } from '../../lib/download'
import { formatDate } from '../../domain/dates'

function bytesLabel(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} KB`
  return `${(n / 1024 / 1024).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} MB`
}

export default function DataManagement() {
  const f = useFinance()
  const toast = useToast()
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [backupOpen, setBackupOpen] = useState(false)
  const [restoreOpen, setRestoreOpen] = useState(false)
  const [wipeStep, setWipeStep] = useState<0 | 1 | 2>(0)
  const [wipeText, setWipeText] = useState('')
  useEffect(() => {
    navigator.storage?.estimate?.().then(e => setStorage({ usage: e.usage ?? 0, quota: e.quota ?? 0 })).catch(() => undefined)
    navigator.storage?.persisted?.().then(setPersisted).catch(() => undefined)
  }, [f.transactions.length])
  const last = f.preferences.lastBackupAt
  const days = last ? Math.floor((Date.now() - Date.parse(last)) / 86_400_000) : null

  return (
    <div className="page page-narrow">
      <PageHeader title="Verilerim ve yedekleme" back="/profil" />
      <section className="card stack">
        <h2>Durum</h2>
        <dl style={{ margin: 0 }}>
          <div className="kv"><dt>Hesap / kart</dt><dd>{f.accounts.length}</dd></div>
          <div className="kv"><dt>İşlem</dt><dd>{f.transactions.length.toLocaleString('tr-TR')}</dd></div>
          <div className="kv"><dt>Son yedek</dt><dd>{last ? `${formatDate(last.slice(0, 10))} (${days} gün önce)` : 'Hiç alınmadı'}</dd></div>
          {storage && <div className="kv"><dt>Kullanılan alan (tahmini)</dt><dd>{bytesLabel(storage.usage)}{storage.quota ? ` / ${bytesLabel(storage.quota)}` : ''}</dd></div>}
          <div className="kv"><dt>Kalıcı depolama</dt><dd>{persisted === null ? 'Bilinmiyor' : persisted ? 'Etkin' : 'Tarayıcı gerekirse silebilir'}</dd></div>
        </dl>
        {persisted === false && navigator.storage?.persist && (
          <Button size="sm" variant="secondary" onClick={async () => { const ok = await navigator.storage.persist(); setPersisted(ok); toast(ok ? 'Kalıcı depolama etkinleştirildi.' : 'Tarayıcı kalıcı depolamaya izin vermedi. Düzenli yedek al.') }}>Kalıcı depolama iste</Button>
        )}
        {(days === null || days > f.preferences.backupReminderDays) && f.transactions.length > 0 && <Banner tone="warn" icon="alert">Verilerin yalnızca bu cihazda. Cihaz kaybı veya tarayıcı verisinin silinmesine karşı yedek al.</Banner>}
      </section>
      <section className="card stack">
        <h2>Yedekleme</h2>
        <p className="small muted">Yedek; tüm hesaplar, işlemler, planlar ve fotoğrafları içeren tek bir <strong>.cepbackup</strong> dosyasıdır. Dosyayı güvenli bir yerde (ör. kendi bulut klasörün) saklayabilirsin.</p>
        <div className="grid-2">
          <Button icon="download" onClick={() => setBackupOpen(true)}>Yedek al</Button>
          <Button variant="secondary" icon="upload" onClick={() => setRestoreOpen(true)}>Yedekten geri yükle</Button>
        </div>
        <Link to="/hakkinda#geri-yukleme" className="small">Geri yükleme rehberi</Link>
      </section>
      <section className="card" style={{ padding: 6 }}>
        <ul className="menu-list">
          <li><Link to="/raporlar" className="menu-item"><span className="mi"><Icon name="file-text" /></span><span className="grow">PDF ve CSV dışa aktar<span className="desc">Şifresiz rapor dosyaları</span></span><Icon name="chevron-right" /></Link></li>
          <li><Link to="/ice-aktar" className="menu-item"><span className="mi"><Icon name="upload" /></span><span className="grow">CSV içe aktar<span className="desc">İşlemleri dosyadan ekle</span></span><Icon name="chevron-right" /></Link></li>
        </ul>
      </section>
      <section className="card stack">
        <h2 className="expense">Tüm verileri sil</h2>
        <p className="small muted">Bu cihazdaki bütün finansal kayıtlar, fotoğraflar ve profil kalıcı olarak silinir. Geri alınamaz.</p>
        <Button variant="danger" icon="trash" onClick={() => setWipeStep(1)}>Verileri sil…</Button>
      </section>
      {backupOpen && <BackupSheet onClose={() => setBackupOpen(false)} />}
      {restoreOpen && <RestoreSheet onClose={() => setRestoreOpen(false)} />}
      <ConfirmDialog open={wipeStep === 1} onClose={() => setWipeStep(0)} title="Önce yedek almak ister misin?" confirmLabel="Yedeksiz devam et" danger
        body={<>Silmeden önce yedek almanı öneririz. <button className="link-more" onClick={() => { setWipeStep(0); setBackupOpen(true) }}>Şimdi yedek al</button></>} onConfirm={() => { setWipeText(''); setWipeStep(2) }} />
      <Sheet open={wipeStep === 2} onClose={() => setWipeStep(0)} title="Silme onayı">
        <div className="stack-lg">
          <p className="small">Onaylamak için aşağıya <strong>SİL</strong> yaz. Bu işlem geri alınamaz.</p>
          <Field label="Onay metni"><input className="input" value={wipeText} onChange={e => setWipeText(e.target.value)} autoComplete="off" /></Field>
          <Button variant="danger-solid" size="lg" block disabled={wipeText.trim().toLocaleUpperCase('tr-TR') !== 'SİL'} onClick={async () => {
            try { await wipeAllData(); try { sessionStorage.removeItem('cep.onboardingSkipped') } catch { /* yok say */ } setWipeStep(0); toast('Tüm veriler silindi.'); hardNavigate('/') } catch (e) { toast((e as Error).message, 'error') }
          }}>Kalıcı olarak sil</Button>
        </div>
      </Sheet>
    </div>
  )
}

function BackupSheet({ onClose }: { onClose(): void }) {
  const toast = useToast()
  const [mode, setMode] = useState<'enc' | 'plain'>('enc')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  useBusy(busy)
  const run = async () => {
    setErr('')
    if (mode === 'enc') {
      const s = checkPasswordStrength(pw)
      if (s) { setErr(s); return }
      if (pw !== pw2) { setErr('Parolalar eşleşmiyor.'); return }
    }
    setBusy(true)
    try {
      const { bytes, summary } = await createBackupArchive()
      const out = mode === 'enc' ? await encryptArchive(bytes, pw) : bytes
      await saveFile(out, `cep-yedek-${fileStamp()}${mode === 'enc' ? '-sifreli' : ''}.cepbackup`, 'application/octet-stream')
      await savePreferences({ lastBackupAt: new Date().toISOString() })
      toast(`Yedek hazırlandı: ${summary.transactions} işlem, ${summary.accounts} hesap.`)
      onClose()
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false); setPw(''); setPw2('') }
  }
  return (
    <Sheet open onClose={onClose} title="Yedek al">
      <div className="stack-lg">
        <SegmentedControl<'enc' | 'plain'> label="Yedek türü" variant="soft" value={mode} onChange={setMode} options={[{ value: 'enc', label: 'Şifreli (önerilen)' }, { value: 'plain', label: 'Şifresiz' }]} />
        {mode === 'enc' ? (
          <>
            <p className="small muted">Yedek AES-256-GCM ile şifrelenir. Parola hiçbir yerde saklanmaz; <strong>unutursan yedek açılamaz.</strong></p>
            <Field label="Yedek parolası (en az 10 karakter)"><input className="input" type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></Field>
            <Field label="Parola (tekrar)"><input className="input" type="password" autoComplete="new-password" value={pw2} onChange={e => setPw2(e.target.value)} /></Field>
          </>
        ) : <Banner tone="warn" icon="alert">Şifresiz yedek, tüm finansal kayıtlarını açık metin içerir. Dosyayı ele geçiren herkes okuyabilir.</Banner>}
        {err && <p className="field-error" role="alert">{err}</p>}
        <Button size="lg" block loading={busy} onClick={run}>{busy ? 'Hazırlanıyor…' : 'Yedek dosyasını oluştur'}</Button>
      </div>
    </Sheet>
  )
}

function RestoreSheet({ onClose }: { onClose(): void }) {
  const toast = useToast()
  const [bytes, setBytes] = useState<Uint8Array | null>(null)
  const [name, setName] = useState('')
  const [pw, setPw] = useState('')
  const [parsed, setParsed] = useState<ParsedBackup | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  useBusy(busy)
  const encrypted = bytes ? isEncrypted(bytes) : false

  const onFile = async (file?: File) => {
    setErr(''); setParsed(null); setPw('')
    if (!file) return
    if (file.size > LIMITS.maxFileBytes) { setErr('Yedek dosyası çok büyük.'); return }
    const b = new Uint8Array(await file.arrayBuffer())
    setBytes(b); setName(file.name)
    if (!isEncrypted(b)) await verify(b)
  }
  const verify = async (b = bytes, password?: string) => {
    if (!b) return
    setBusy(true); setErr('')
    try { setParsed(await openBackupFile(b, password)) } catch (e) { setErr(e instanceof BackupError ? e.message : 'Yedek dosyası okunamadı veya bozuk.') } finally { setBusy(false) }
  }
  const s = parsed?.summary

  return (
    <Sheet open onClose={onClose} title="Yedekten geri yükle">
      <div className="stack-lg">
        <label className="btn btn-secondary"><Icon name="upload" size={18} />{name || '.cepbackup dosyası seç'}<input type="file" accept=".cepbackup,application/octet-stream,application/zip" className="sr-only" onChange={e => { onFile(e.target.files?.[0]); e.target.value = '' }} /></label>
        {bytes && encrypted && !parsed && (
          <form className="stack" onSubmit={e => { e.preventDefault(); verify(bytes, pw) }}>
            <Field label="Yedek parolası"><input className="input" type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} /></Field>
            <Button type="submit" loading={busy} disabled={!pw}>Yedeği aç ve doğrula</Button>
          </form>
        )}
        {err && <Banner tone="danger" icon="alert">{err} Mevcut verilerin değiştirilmedi.</Banner>}
        {s && (
          <section className="card-soft stack">
            <strong><Icon name="circle-check" size={16} /> Yedek doğrulandı</strong>
            <dl style={{ margin: 0 }}>
              <div className="kv"><dt>Oluşturulma</dt><dd>{formatDate(s.createdAt.slice(0, 10))}</dd></div>
              <div className="kv"><dt>Uygulama sürümü</dt><dd>{s.appVersion}</dd></div>
              <div className="kv"><dt>Hesap / kart</dt><dd>{s.accounts} / {s.cards}</dd></div>
              <div className="kv"><dt>İşlem</dt><dd>{s.transactions}</dd></div>
              <div className="kv"><dt>Abonelik / bütçe / hedef</dt><dd>{s.subscriptions} / {s.budgets} / {s.goals}</dd></div>
              <div className="kv"><dt>Borç-alacak / varlık / fotoğraf</dt><dd>{s.debts} / {s.assets} / {s.media}</dd></div>
            </dl>
            <Banner tone="warn" icon="alert">Geri yükleme bu cihazdaki <strong>tüm mevcut verilerin yerine</strong> yedekteki verileri koyar. Gerekirse önce mevcut verilerin yedeğini al.</Banner>
            <Button size="lg" block loading={busy} onClick={() => setConfirm(true)}>Geri yükle</Button>
          </section>
        )}
        <p className="xsmall faint">Dosya bütünlüğü (SHA-256), şema ve ilişkiler doğrulanmadan hiçbir veri değiştirilmez. Geri yükleme tek seferde yapılır; hata olursa eski verilerin korunur.</p>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} danger title="Mevcut veriler değiştirilsin mi?" confirmLabel="Evet, geri yükle"
        body={<>Bu cihazdaki kayıtlar silinip yedekteki {s?.transactions ?? 0} işlem ve {s?.accounts ?? 0} hesap yüklenecek. Bu işlem geri alınamaz.</>}
        onConfirm={async () => {
          if (!parsed) return
          setConfirm(false); setBusy(true)
          try { await restoreBackup(parsed); toast('Yedek geri yüklendi.'); hardNavigate('/'); onClose() } catch (e) { setErr(`Geri yükleme tamamlanamadı: ${(e as Error).message}`) } finally { setBusy(false) }
        }} />
    </Sheet>
  )
}
