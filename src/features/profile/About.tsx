import { useState } from 'react'
import { PageHeader } from '../../app/Layout'
import { isStandalone, useInstallPrompt, useOfflineReady } from '../../app/pwa'
import { BrandLogo, Button, SegmentedControl } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'
import { APP_VERSION } from '../../lib/version'

type Platform = 'iphone' | 'ipad' | 'android'

const STEPS: Record<Platform, string[]> = {
  iphone: [
    'Cep’i Safari ile aç.',
    'Alttaki Paylaş düğmesine dokun.',
    '“Ana Ekrana Ekle” seçeneğini bul (gerekirse listeyi aşağı kaydır).',
    'Adın “Cep” olduğunu kontrol et ve “Ekle”ye dokun.',
    'Ana ekrandaki Cep simgesinden aç; uygulama tam ekran çalışır.',
  ],
  ipad: [
    'Cep’i Safari ile aç.',
    'Adres çubuğunun yanındaki Paylaş düğmesine dokun.',
    '“Ana Ekrana Ekle”yi seç ve “Ekle”ye dokun.',
    'Cep’i ana ekrandan aç. Yatay ve dikey kullanım desteklenir.',
  ],
  android: [
    'Cep’i Chrome ile aç.',
    'Sağ üstteki menüye (⋮) dokun.',
    '“Uygulamayı yükle” veya “Ana ekrana ekle”yi seç.',
    'Onayladıktan sonra Cep uygulama çekmecende görünür.',
  ],
}

export default function About() {
  const install = useInstallPrompt()
  const offline = useOfflineReady()
  const ua = navigator.userAgent
  const [platform, setPlatform] = useState<Platform>(/iPad|Macintosh/.test(ua) && 'ontouchend' in document ? 'ipad' : /iPhone|iPod/.test(ua) ? 'iphone' : 'android')
  return (
    <div className="page page-narrow">
      <PageHeader title="Hakkında" back="/profil" />
      <section className="card stack" style={{ alignItems: 'flex-start' }}>
        <BrandLogo height={30} />
        <p className="slogan" style={{ margin: 0 }}>Paran senin kontrolünde.</p>
        <dl style={{ margin: 0, width: '100%' }}>
          <div className="kv"><dt>Sürüm</dt><dd>{APP_VERSION}</dd></div>
          <div className="kv"><dt>Kurulum</dt><dd>{isStandalone() ? 'Ana ekran uygulaması' : 'Tarayıcıda'}</dd></div>
          <div className="kv"><dt>Çevrimdışı kullanım</dt><dd>{offline ? 'Hazır' : 'Hazırlanıyor veya geliştirme modu'}</dd></div>
        </dl>
        <p className="small muted" style={{ margin: 0 }}>Cep, kişisel gelir-gider takibi için yerel çalışan bir uygulamadır. Banka değildir, bankalara bağlanmaz, ödeme veya para transferi yapmaz ve finansal tavsiye vermez.</p>
      </section>
      <section className="card stack-lg">
        <h2>Ana ekrana ekle</h2>
        {install && <Button icon="download" onClick={install}>Uygulamayı yükle</Button>}
        <SegmentedControl<Platform> label="Cihaz" variant="soft" value={platform} onChange={setPlatform} options={[{ value: 'iphone', label: 'iPhone' }, { value: 'ipad', label: 'iPad' }, { value: 'android', label: 'Android' }]} />
        <ol className="small" style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8 }}>{STEPS[platform].map(s => <li key={s}>{s}</li>)}</ol>
        <p className="xsmall faint">Ana ekrandaki Cep ile tarayıcıdaki Cep, bazı cihazlarda (özellikle iOS) ayrı veri alanları kullanabilir. Verilerini taşımak için yedek alıp diğerinde geri yükle.</p>
      </section>
      <section className="card stack" id="geri-yukleme">
        <h2>Yeni cihaza taşıma</h2>
        <ol className="small" style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8 }}>
          <li>Eski cihazda Profil → Verilerim → Yedek al (şifreli önerilir).</li>
          <li>Dosyayı yeni cihaza aktar (ör. kendi bulut klasörün, AirDrop veya kablo).</li>
          <li>Yeni cihazda Cep’i aç, Profil → Verilerim → Yedekten geri yükle.</li>
          <li>Özet ekranını kontrol edip onayla.</li>
        </ol>
      </section>
      <section className="card stack">
        <h2>Güncellemeler</h2>
        <p className="small muted" style={{ margin: 0 }}>Yeni sürüm hazır olduğunda üstte bir bildirim görünür. Güncelleme verilerini değiştirmez; açık bir form varken uygulama yeniden yüklenmez.</p>
      </section>
      <section className="card stack">
        <h2>Açık kaynak lisansları</h2>
        <p className="small muted" style={{ margin: 0 }}>Inter ve Plus Jakarta Sans yazı tipleri SIL Open Font License 1.1; Lucide ikonları ISC; React, Dexie, pdf-lib, fflate ve zod MIT/Apache-2.0 lisanslıdır.</p>
      </section>
      <p className="xsmall faint row" style={{ justifyContent: 'center', gap: 6 }}><Icon name="shield" size={14} />Verilerin yalnızca bu cihazda.</p>
    </div>
  )
}
