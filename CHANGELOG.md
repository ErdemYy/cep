# Değişiklik Günlüğü

Biçim: [Keep a Changelog](https://keepachangelog.com/tr/1.1.0/) · Sürümleme: SemVer

## [1.0.1] — 2026-12-11

Cloudflare sürüm kimliği `2fd3ac17-4973-456b-8a74-5820cc042ef0`.

### Düzeltildi
- Telefonda açılır pencere (alt sayfa/diyalog) açıkken ekranı sürüklemek sayfayı sağa sola oynatıyordu. Artık pencere açıkken arkadaki sayfa iOS dahil kilitleniyor (`position: fixed`), pencere yalnızca dikey kaydırılıyor (`touch-action: pan-y`), sayfanın yatay esnemesi kapalı ve kapanınca kaydırma konumu geri geliyor. Üç tarayıcı motorunda e2e testiyle doğrulandı (Chromium'da gerçek dokunmatik sürükleme olaylarıyla).

- Silme veya geri yükleme sonrası ana sayfaya yönlendirme, kapanan pencerenin ertelenmiş `history.back()` çağrısıyla iptal olabiliyordu; kullanıcı veri sayfasında kalabiliyordu. Tam sayfa gezinme artık bekleyen geri adımını iptal ediyor (`hardNavigate`). İlk GitHub Actions çalıştırması bu yarışı yakaladı.

### Eklendi
- Pazarlama afişleri (`docs/marketing/en`, `docs/marketing/tr`) ve yenilenen README'ler.

## [1.0.0] — 2026-12-11

İlk kararlı sürüm. Canlı: https://cep-app.iz-app.workers.dev (Cloudflare sürüm kimliği `2fd9bf58-ece3-4c28-8d30-c063a416e71b`).

### Eklendi
- Karşılama, profil, ana para birimi, tema seçimi
- Hesaplar (vadesiz, nakit, birikim, yatırım, döviz) ve kredi kartları (ekstre dönemi, son ödeme, limit, durum)
- Gelir, gider, transfer, kart ödemesi, iade, bakiye düzeltmesi; fiş görseli (EXIF temizlenir)
- Taksitli alışverişler, abonelikler (35 ad şablonu), tekrarlayan işlemler (onayla/atla)
- Finans takvimi ve ICS dışa aktarma; yerel hatırlatmalar
- Aylık bütçe, birikim hedefleri, borç ve alacaklar, manuel varlıklar, manuel kurlar
- Analiz (gider/gelir/nakit akışı, eşit gün karşılaştırması, net varlık geçmişi, gözlemler)
- Hesaplayıcılar (birikim süresi, 50/30/20, basit ve bileşik faiz)
- CSV içe aktarma (eşleme, önizleme, tekrar tespiti, geri alma) ve dışa aktarma; PDF raporu
- Şifreli yedek (AES-256-GCM, PBKDF2 600k) ve atomik geri yükleme
- Tutar gizleme, isteğe bağlı PIN ekran kilidi
- PWA: çevrimdışı çalışma, kurulum, güncelleme bandı
- Açık ve koyu tema; mobil, tablet ve masaüstü düzenleri

### Yayın öncesi düzeltilenler (testlerle bulundu)
- Basit faiz hesabı 100 kat küçük çıkıyordu
- Bazı form alanlarında etiket–girdi ilişkisi eksikti (erişilebilirlik)
- Açılış bakiyesi "0" reddediliyordu
- Service Worker, `Vary` başlığı nedeniyle tembel yüklenen parçaları çevrimdışı bulamıyordu
- İç içe modallarda geri/Escape yanlış modali kapatabiliyordu
- İlk ziyarette SW etkinleşince sayfa yenileniyor, form girdisi kaybolabiliyordu
- "Şimdilik Atla" sayfa yenilenince unutuluyordu
- iPhone'da "Ana Ekrana Ekle" özel ikon yerine baş harf gösteriyordu: 180×180 opak RGB ikon derlemede `index.html` içine data URI olarak gömülüyor; manifest yalnızca PNG ikon içeriyor
