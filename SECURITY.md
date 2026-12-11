# Güvenlik Politikası

## Kapsam
Cep istemci tarafında çalışan bir PWA'dır; sunucu tarafı kodu, hesabı veya veritabanı yoktur. Kullanıcı verisi yalnızca tarayıcının IndexedDB'sinde tutulur.

## Güvenlik önlemleri
- İçerik Güvenliği Politikası: `default-src 'self'`, `script-src 'self'`, `connect-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `frame-ancestors 'none'`
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, kısıtlayıcı `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`
- Kaynak haritası yayınlanmaz; üretim derlemesinde tanıtım verisi ve rota yoktur
- Şifreli yedek: AES-256-GCM, PBKDF2-SHA256 600.000 yineleme, rastgele tuz ve IV; başlık doğrulanmış ek veri olarak bağlı
- Yedek okuma: boyut/sayı sınırları (ZIP bombası), yol beyaz listesi, SHA-256 bütünlük, şema doğrulaması, atomik yazma
- CSV formül enjeksiyonu koruması
- Fiş görsellerinden EXIF/GPS silinir
- PIN: PBKDF2 310.000 yineleme özeti, deneme sınırı ve artan bekleme — **yalnızca arayüz kilidi**, veri şifrelemesi değildir

## Denetim sonuçları (2026-12-10/11)
- `npm audit` (tüm bağımlılıklar): 0 açık
- `dist/` taraması: yerel yol, e-posta, API anahtarı, oturum bilgisi, `.env`, yedek, tanıtım verisi yok
- Canlı başlıklar `curl` ile doğrulandı; e2e testleri dış ağ isteği olmadığını doğruladı

## Bilinen sınırlar
- Cihaza ve tarayıcı profiline erişimi olan biri IndexedDB'yi okuyabilir (PIN bunu engellemez).
- `workers.dev` yanıtlarına Cloudflare'in eklediği NEL/Report-To başlıkları, yalnızca ağ hatalarında Cloudflare'e teknik rapor gönderilmesine izin verir.
- `http://` istekleri otomatik HTTPS'ye yönlendirilmez; uygulamayı `https://` ile aç.
- Bağımsız sızma testi yapılmadı.

## Açık bildirme
Proje henüz herkese açık bir depoda değil. Bir güvenlik sorunu bulursan proje sahibine doğrudan bildir; ayrıntıları herkese açık yerlerde paylaşma.
