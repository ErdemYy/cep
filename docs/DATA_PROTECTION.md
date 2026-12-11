# Veri Koruma

## Nerede durur?
- Tüm finansal veriler yalnızca kullanıcının tarayıcısındaki **IndexedDB** (`cep`) içindedir. Sunucu, hesap, bulut eşitleme, analitik, reklam, telemetri yoktur.
- Cloudflare yalnızca statik dosyaları sunar. Uygulama, sunucuya veri gönderen hiçbir istek yapmaz; İçerik Güvenliği Politikası `connect-src 'self'` ile dış bağlantıları engeller ve aynı köke de veri yazan bir uç nokta yoktur.
- Playwright testleri (yerel üretim derlemesi ve canlı sürüm) uygulamanın dış ağ isteği yapmadığını doğrular.

## Cloudflare tarafında bilinmesi gerekenler
- Her HTTP isteğinde olduğu gibi Cloudflare, sunucu günlüklerinde IP adresi ve istenen dosya yolu gibi teknik bilgileri görebilir. Bu, finansal veri içermez.
- `workers.dev` yanıtlarına Cloudflare otomatik olarak `Report-To`/`NEL` (Network Error Logging) başlıkları ekler; tarayıcı yalnızca **ağ hatalarında** Cloudflare'e teknik hata raporu gönderebilir (`success_fraction: 0`). Bu raporlar uygulama verisi içermez. Özel alan adı ile bu ayar Cloudflare panelinden kapatılabilir; `workers.dev` alt alanında uygulama kodundan kapatılamaz.
- HTTP (şifresiz) istek `workers.dev` üzerinde otomatik HTTPS'ye yönlendirilmiyor; Service Worker ve Web Crypto yalnızca HTTPS'de çalıştığından uygulama her zaman `https://` adresiyle açılmalıdır.

## Hassas veri politikası
Asla istenmez ve saklanmaz: banka şifresi, SMS kodu, CVV, kart PIN'i, tam kart numarası, manyetik şerit, ödeme belirteci. Kart için yalnızca isteğe bağlı son 4 hane.

## Fişler
Fiş görselleri tuvale çizilip yeniden kodlanır; EXIF/GPS dahil tüm meta veriler atılır (`src/lib/image.ts`). Görseller yalnızca yerel IndexedDB'de durur.

## Gizlilik modu
"Tutarları gizle" tüm tutarları `••••` ile maskeler ve tercih kalıcıdır. Ekran paylaşımı ve omuz üstü bakışa karşı yardımcıdır; şifreleme değildir.

## PIN kilidi — sınırları dürüstçe
- 6 haneli PIN düz metin saklanmaz: PBKDF2-SHA256 (rastgele tuz, 310.000 yineleme) özeti tutulur.
- 5 yanlış denemeden sonra artan bekleme (30 sn'den başlayıp en fazla 15 dk). Arka planda 60 sn kalınca yeniden kilitlenir.
- **PIN yalnızca arayüz kilididir; IndexedDB'deki veriyi şifrelemez.** Cihaza ve tarayıcı profiline erişimi olan teknik bir kişi verileri okuyabilir. Asıl koruma cihazın kendi kilidi ve şifreli yedektir.
- Face ID / Touch ID / parmak izi taklidi yoktur.

## Yedekler
Varsayılan ve önerilen yedek **şifrelidir** (AES-256-GCM). Ayrıntı: [BACKUP_FORMAT.md](BACKUP_FORMAT.md). CSV ve PDF dışa aktarımları **şifresizdir**; uygulama bunu dışa aktarmadan önce uyarır.

## CSV güvenliği
Dışa aktarımda `=`, `+`, `-`, `@`, sekme ve satır başı ile başlayan hücrelerin başına `'` eklenir (formül enjeksiyonuna karşı). İçe aktarımda bu koruma geri alınır.

## Veri silme
"Verileri sil" iki adımlıdır (onay + "SİL" yazma) ve öncesinde yedek alma önerilir. Silme geri alınamaz.
