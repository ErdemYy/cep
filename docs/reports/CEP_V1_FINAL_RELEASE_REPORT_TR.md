# Cep v1.0.0 — Final Yayın Raporu

**Tarih:** 2026-12-11
**Canlı adres:** https://cep-app.iz-app.workers.dev
**Cloudflare sürüm kimliği:** `2fd3ac17-4973-456b-8a74-5820cc042ef0`

**Durum:**

> **READY FOR FINAL DEVICE ACCEPTANCE**
> Teknik geliştirme, finansal doğruluk testleri, güvenlik denetimi ve ücretsiz Cloudflare yayını tamamlandı ve doğrulandı. Fiziksel iPhone/iPad/Android kabulü **PENDING USER VALIDATION**. GitHub yayını **ertelendi** (hiçbir şey yüklenmedi).
> Kullanıcı cihaz kabulünü onayladığında hedef durum: *CEP v1.0.0 — PRODUCTION READY — DEPLOYED — GITHUB PUBLICATION DEFERRED*.

Kanıt klasörü: `docs/reports/evidence/final-release/` (40 ekran görüntüsü, `performance.json`, `browser-performance.json`, `test-summary.md`).

---

## 1. Tamamlanan iş paketleri
A–K paketlerinin tamamı tamamlandı; J paketinin fiziksel cihaz bölümü kullanıcı doğrulaması bekliyor. Tablo: [PROJECT_STATUS.md](../PROJECT_STATUS.md).

## 2. Teknik altyapı
React 19.2.0 ve TypeScript 5.9.3 (strict, `noUncheckedIndexedAccess`) üzerinde Vite 7.3.8 ile derleniyor. Diğer bileşenler:
- Rotalar: react-router-dom 7.18.7, ekran başına tembel yüklenen parçalar.
- Depolama: Dexie 4.4.7 (IndexedDB, canlı sorgu).
- Doğrulama: zod 4.6.7.
- Yedek: fflate 0.8.4 (ZIP) ve Web Crypto.
- PDF: pdf-lib 1.17.1 ve fontkit.
- Testler: Vitest 5.1.2 ve Playwright 1.65.2.
- Yayın: Wrangler 4.173.1.

Mimari: [ARCHITECTURE.md](../ARCHITECTURE.md).

## 3. Graphify durumu
Yalnızca LLM'siz yöntem kullanıldı: `graphify extract . --code-only --no-cluster`, ardından `graphify update . --no-cluster` ve `graphify cluster-only . --no-label`.
- Sonuç (son güncelleme): 877 düğüm, 3.988 kenar, 29 topluluk; çıkarımın %100'ü AST (EXTRACTED).
- Çıktı: `graphify-out/GRAPH_REPORT.md`, `graph.json`, `graph.html`.
- `.graphifyignore` node_modules, dist, görseller, yazı tipleri ve docs klasörlerini hariç tutuyor.
- Ücretli API kullanılmadı.
- Kullanım talimatı CLAUDE.md ve AGENTS.md dosyalarında.

## 4. Marka kimliği
- Ad "Cep", slogan "Paran senin kontrolünde." / "Your money, your control.".
- Özgün eğik iki katmanlı cep sembolü, ana renk koyu orman yeşili (`#143D2A` / koyu temada `#A0E9B2`).
- Üretilen varlıklar: SVG logo, sembol ve yazı; 192 ve 512 px PNG; maskeli Android simgesi; apple-touch-icon.
- Kart görselindeki ilk işaret bir kart ağı logosunu andırıyordu; Cep sembolüyle değiştirildi. Kanıt: `app-icon.png`.

## 5. Referans görsel sadakati
İki referans görsel (yapay zekâ üretimi konseptler) incelendi. Şunlar referansa yakın tutuldu: yerleşim, yeşil net varlık kartı, halka grafik, kart ayrıntısı, abonelik ve hedef ekranları.

Bilinçli farklar:
- Telefon çerçevesi ve sahte durum çubuğu yok.
- Marka logoları (Mastercard, Netflix vb.) yok.
- "Para Gönder / QR ile Öde" gibi sahte ödeme işlevleri yok.
- Abonelik şablonlarında fiyat yok.

Yan yana karşılaştırmalar `reference-comparison-light.png` ve `reference-comparison-dark.png` dosyalarında; referans tarafı "ÜRÜN EKRANI DEĞİL" etiketli. References klasörü değiştirilmedi.

## 6. Açık ve koyu tema
- Tema seçenekleri: açık, koyu ve sistem. Seçim kalıcıdır ve ilk boyamadan önce uygulanır (`theme-init.js`), böylece beyaz yanıp sönme olmaz.
- Her iki tema da gerçek ekranlarla belgelendi.
- Kontrast denetimi gözle yapıldı; ölçümlü WCAG aracı çalıştırılmadı.

## 7. Finansal kayıt motoru
- Her işlem türünün etkisi `src/domain/ledger.ts` içinde tek yerde tanımlı: `journal` (dengeli), `postings` (bakiye) ve `flow` (istatistik).
- Bakiyeler saklanmaz, her seferinde hesaplanır.
- 30 kayıt motoru birim testi var. Ayrıntı: [LEDGER_RULES.md](../LEDGER_RULES.md).

## 8. Parasal hassasiyet ve yuvarlama
- Tutarlar tam sayı küçük birimdir; üst sınır 10^14.
- BigInt `divRound` sıfırdan uzağa yuvarlar. Eşit bölmede toplam korunur.
- Türkçe giriş ayrıştırma örnekleri: `1.250,50`, binlik ve ondalık ayrımı, hata mesajları. Biçim örneği: `₺1.250,50`.
- Ayrıntı: [MONEY_ENGINE.md](../MONEY_ENGINE.md).
- Testlerin bulduğu gerçek hata: basit faiz 100 kat küçük çıkıyordu; düzeltildi.

## 9. Gelir ve gider yönetimi
- Ekleme, düzenleme, silme, iade ve bakiye düzeltmesi var.
- Kategori, not ve fiş eklenebilir. Arama ve filtreleme yapılabilir.
- Çift tıklama tek kayıt üretir: kimlik önceden ayrılır. E2E ile doğrulandı.
- Geçersiz tutar kaydı engellenir ve kullanıcının yazdığı girdi korunur. E2E ile doğrulandı.

## 10. Hesaplar
- Hesap türleri: vadesiz, nakit, birikim, yatırım ve döviz. Açılış bakiyesi sıfır olabilir; bu hata testlerde bulunup düzeltildi.
- Hesaplar arşivlenebilir ve sıralanabilir. Her hesabın kendi hareket listesi var.

## 11. Transfer kayıtları
- Kaynak ve hedef hesap ayrı seçilir.
- Döviz transferinde iki tutar girilir; kur farkı dengelenir.
- Transfer net varlığı değiştirmez ve gelir ya da gider sayılmaz. Birim testi ve e2e ile doğrulandı.

## 12. Kredi kartları
- Kart için tutulanlar: limit, hesap kesim günü, son ödeme günü ve isteğe bağlı son 4 hane.
- CVV, tam numara ve PIN istenmez.
- Kartlar bir yükümlülük hesabıdır. Ayrıntı: [CREDIT_CARD_ENGINE.md](../CREDIT_CARD_ENGINE.md).

## 13. Ekstre ve kart ödemeleri
- Dönem hesabında ayın son günü kısıtlaması uygulanır.
- Ekstre durumları: Henüz kesilmedi, Ödeme bekliyor, Kısmen ödendi, Ödendi, Gecikmiş.
- Kart ödemesi gider sayılmaz. Çift sayım olmadığı e2e ile doğrulandı: ödeme sonrası analizdeki toplam harcama değişmiyor.

## 14. Taksit sistemi
- Plan her ay için bir gider işlemi üretir.
- Taksitlerin toplamı alışveriş tutarına eşittir; kalan kuruşlar ilk taksitlere dağıtılır.
- Gelecek taksitler bugünkü borca dahil edilmez. Birim testleriyle doğrulandı.
- Kanıt: `installments.png`.

## 15. Abonelikler
- 35 şablon var; yalnızca ad ve kategori içerirler, fiyat ve logo yoktur.
- Desteklenen işlemler: ödendi işaretleme (gider kaydı oluşturur), duraklatma, iptal ve dönem atlama.
- İptal işaretinin yalnızca bir kayıt olduğu, sağlayıcıdaki aboneliği iptal etmediği uygulamada açıkça yazılıdır.
- Aylık ve yıllık tahminler gösterilir.

## 16. Tekrarlayan işlemler
- Desteklenen dönemler: haftalık, aylık, 3 aylık, 6 aylık, yıllık ve özel.
- Tekrarlar kendiliğinden kaydedilmez; kullanıcı Onayla ya da Atla seçer.
- `&occurrenceKey` benzersiz indeksi çift onayı engeller.

## 17. Finans takvimi
- Takvim haftası pazartesi başlar. Gelir, gider ve planlı olaylar noktalarla gösterilir; güne dokununca ayrıntı açılır.
- ICS dışa aktarmada genel başlıklar kullanılır, tutar yer almaz. ICS kaçış kuralları test edildi.

## 18. Bütçeler
- Her ay için bir bütçe tutulur; genel limit ve kategori limitleri tanımlanabilir. Geçen ayın bütçesi kopyalanabilir.
- Kategori limitlerinin toplamı genel limiti aşarsa uyarı gösterilir.
- Kuru eksik döviz tutarları hesaba katılmaz ve uyarı verilir. Ayrıntı: [BUDGET_ENGINE.md](../BUDGET_ENGINE.md).

## 19. Birikim hedefleri
- Hedefe ayrılan katkılar net varlığı değiştirmez.
- Gösterilenler: ilerleme, gereken aylık tutar ve son 90 günlük hıza göre tahmini bitiş.
- Ayrılan toplam hesap bakiyesini aşarsa uyarı verilir.

## 20. Borç ve alacaklar
- Alınan borçlar ve verilen alacaklar ayrı izlenir. Ödeme tutarı kalan borçla sınırlanır.
- Ana para ve hesap oluşturulduktan sonra kilitlenir.

## 21. Varlık takibi
- Varlıklar elle değerlenir; değerleme tarihinden önce net varlığa girmez.
- Dağılım halka grafikte gösterilir; kazanç ya da kayıp hesaplanır.

## 22. Çoklu para birimi
- Desteklenen para birimleri: TRY (varsayılan), USD, EUR ve GBP. Kurlar yalnızca elle girilir.
- Kur eksikse tutar 1:1 sayılmaz; açık bir uyarı gösterilir. Ayrıntı: [CURRENCY_HANDLING.md](../CURRENCY_HANDLING.md).

## 23. Gerçek finansal analizler
- Görünümler: gider, gelir ve nakit akışı; dönemler: hafta, ay ve yıl.
- Önceki dönemle eşit gün sayısı üzerinden karşılaştırılır.
- Grafikler: kategori halkası ("Diğer" gruplaması ile), birikimli çizgi, 6 aylık çubuklar ve net varlık geçmişi.
- Gözlemler yalnızca ölçülen veriden türetilir; tavsiye içermez.

## 24. Finansal hesaplayıcılar
- Hesaplayıcılar: hedefe ulaşma süresi, 50/30/20, basit faiz ve bileşik faiz. Birim testleri var.
- Sonuçların tahmini olduğu ve yatırım tavsiyesi olmadığı uyarısı gösterilir.

## 25. CSV içe ve dışa aktarma
- Ayırıcı ve tarih biçimi otomatik algılanır; UTF-8 BOM desteklenir.
- Akış: sütun eşleme, doğrulama önizlemesi, tekrar tespiti ve atomik içe aktarma. Son içe aktarma geri alınabilir.
- Dışa aktarmada formül enjeksiyonu koruması var.
- Kanıt: `csv-import.png`. Örnek dosyadaki hatalı satır doğru işaretlendi.

## 26. PDF raporları
- Rapor cihazda pdf-lib ile üretilir. Inter TTF yazı tipi Türkçe karakterleri destekler.
- İçerik: tablolar ve sayfa altlıkları. Kapsam ay ya da tarih aralığı seçilebilir.
- Kanıt: `pdf-report.png`. Chrome PDF görüntüleyicisinde açılmış örnek rapordur.
- PDF motoru tembel yüklenir (1,15 MB, gzip 509 KB).

## 27. Makbuz yönetimi
- İşleme isteğe bağlı fiş görseli eklenebilir. Görsel tuvale çizilip yeniden kodlanır; böylece EXIF/GPS bilgisi silinir. Görsel yalnızca IndexedDB'de tutulur ve yedeğe dahil edilir.
- **Sınır:** Fiş ekleme akışı için otomatik e2e testi yok; fiziksel cihazdaki kamera ve galeri akışı kabul listesinde kullanıcı doğrulaması bekliyor.

## 28. Gizlilik özellikleri
- Tutar gizleme kalıcıdır; yeniden yüklemeden sonra da maskeli kaldığı e2e ile doğrulandı.
- İsteğe bağlı PIN kilidi: PBKDF2 310.000 yineleme, 5 yanlış denemeden sonra artan bekleme, arka planda 60 saniye kalınca yeniden kilit.
- PIN yalnızca arayüzü kilitler; veritabanını şifrelemediği uygulamada açıkça yazılıdır.
- Face ID veya Touch ID taklidi yoktur.

## 29. Yerel veri mimarisi
- Veriler IndexedDB'de tutulur (`cep`, şema sürümü 1). Yazma işlemleri tek kapıdan geçer ve doğrulanır.
- Sekmeler arası tutarlılık: Web Locks yazmaları sıralar, BroadcastChannel değişiklikleri duyurur.
- Kalıcı depolama isteği ve depolama tahmini gösterilir. Ayrıntı: [FINANCIAL_DATA_MODEL.md](../FINANCIAL_DATA_MODEL.md).

## 30. Yedekleme ve şifreleme
- Yedek varsayılan olarak şifrelidir.
- Şifreleme: AES-256-GCM, PBKDF2-SHA256 600.000 yineleme, rastgele tuz ve IV, başlık doğrulanmış ek veri olarak bağlı.
- Dış zarfta kişisel veri bulunmaz; e2e testi hesap adının dosyada geçmediğini doğrular.
- Her dosya SHA-256 ile doğrulanır. ZIP bombasına karşı sınırlar vardır.
- Geri yükleme tek Dexie işleminde, atomik olarak yapılır.
- E2E ile doğrulandı:
  - Şifreli yedek alındı.
  - Yanlış parola veriyi değiştirmedi.
  - Tüm veriler silinip yedek geri yüklendi ve bakiye birebir geri geldi.
- Ayrıntı: [BACKUP_FORMAT.md](../BACKUP_FORMAT.md).

## 31. Finansal motor testleri
Vitest: 6 dosyada 75 test geçti. Dağılım:
- Para: 7
- Tarih: 10
- Kayıt, kart ve taksit: 30
- Veri katmanı (yedek ve geri yükleme dahil): 15
- Araçlar (CSV, hesaplayıcılar, takvim, ICS): 12
- Performans: 1

## 32. Güvenlik denetimi
- `npm audit`: 0 açık.
- `dist/` taraması:
  - Yerel yol, e-posta, anahtar, oturum bilgisi, `.env`, yedek veya kaynak haritası bulunmadı.
  - Tanıtım verisi yok; tek eşleşmeler form ipuçları ("Örn. Deniz").
- Canlı güvenlik başlıkları `curl` ile doğrulandı: CSP, XFO, nosniff, Referrer-Policy, Permissions-Policy, COOP.
- E2E testleri yerel üretim derlemesinde ve canlı sitede dış ağ isteği olmadığını doğruladı.
- Sınırlar SECURITY.md dosyasında: NEL başlığı, http→https yönlendirmesi yok, bağımsız sızma testi yapılmadı.

## 33. Performans ölçümleri
- Node, 5 tekrar ortalaması (`performance.json`), 10.000 işlem için:
  - Bakiyeler: 1,46 ms
  - Net varlık: 0,66 ms
  - 12 aylık karşılaştırma: 3,23 ms
  - Yıllık kategori dağılımı: 1,04 ms
- Tarayıcı (`browser-performance.json`): Playwright Chromium, yerel üretim sunucusu, ağ kısıtlaması yok, soğuk önbellek. Ortalama sonuçlar:
  - FCP: 92 ms
  - DOMContentLoaded: 50 ms
  - Karşılama ekranı: 165 ms
  - Aktarım: ~167 KB
- Gerçek mobil ağda ve cihazda ölçüm yapılmadı.
- Paket boyutları:
  - Ana JS: 472,7 KB (gzip 154,8 KB)
  - CSS: 35,0 KB
  - Önbelleğe alınan toplam: 2,87 MB

## 34. TypeScript sonucu
`tsc --noEmit` (strict): 0 hata. Ayrıntı: `test-summary.md`.

## 35. Lint sonucu
`eslint .`: 0 hata, 0 uyarı.

## 36. Production build sonucu
`npm run build` başarılı: dist 59 dosya, ~3,0 MB; `sw.js` 58 dosyayı önbelleğe alıyor.

## 37. Otomatik test sonuçları
Playwright, Chromium (Pixel 7), Firefox (masaüstü) ve WebKit (iPhone 14 profili) motorlarında çalıştı. Kesin sayılar `test-summary.md` dosyasında; son tam turda başarısız test yok.

Senaryolar:
- Boş kurulum
- Gider kaydı ve çift tıklama
- Transfer
- Geçersiz tutar
- Gizlilik modu
- Şifreli yedek, silme ve geri yükleme
- Tanıtım verisiyle 19 ekranın hatasız açılması
- Kart ödemesinin çift sayılmaması
- Çevrimdışı açılış (Firefox'ta atlandı)
- Üretim derlemesinde tanıtım rotası ve dış istek olmaması

Canlı test (`live.spec.ts`) üç motorda da geçti.

Testlerin ortaya çıkarıp düzeltilen ürün hataları (CHANGELOG): etiket–girdi bağlantısı, açılış bakiyesinin sıfır olamaması, SW `Vary` sorunu, iç içe modalda geri tuşu, ilk kurulumda sayfanın yenilenmesi, "Şimdilik Atla" seçiminin kalıcı olmaması.

## 38. Görsel regresyon
Otomatik piksel karşılaştırmalı görsel regresyon testi **yok**. Görsel kalite şöyle sağlandı:
- 40 kanıt görüntüsü üretildi ve elle incelendi.
- En az iki iyileştirme turu yapıldı. Düzeltilenler: büyük harf tutarsızlığı, kart işareti, gecikmiş ödeme etiketi, tek kalan istatistik kutusu, hero yerleşimi.
- `screenshots.spec.ts` ile görüntüler yeniden üretilebilir.

## 39. Çevrimdışı çalışma
- Service Worker 58 dosyayı önbelleğe alır. Gezinmede önce ağ, ağ yoksa önbellekteki kabuk kullanılır.
- Ağ kapalıyken açılış e2e ile doğrulandı: yerelde Chromium ve WebKit, canlıda Chromium, Firefox ve WebKit.
- Kanıt: `offline-dashboard.png`. Üzerindeki not kanıt amaçlı eklenmiştir; uygulamanın parçası değildir.

## 40. iPhone ve iPad uyumluluğu
- WebKit motoru ve iPhone 14 profiliyle tüm e2e testleri geçti.
- iPad dikey ve yatay ekran görüntüleri Chromium emülasyonuyla alındı.
- **Fiziksel iPhone ve iPad testi yapılmadı; PENDING USER VALIDATION.** WebKit emülasyonu gerçek bir iPhone testi değildir.

## 41. Android uyumluluğu
- Chromium ve Pixel 7 profiliyle tüm e2e testleri geçti. Android telefon ve tablet ekran görüntüleri emülasyonla alındı.
- **Fiziksel Android testi yapılmadı; PENDING USER VALIDATION.**

## 42. Canlı Cloudflare URL'si
**https://cep-app.iz-app.workers.dev**
- Worker: `cep-app`, ücretsiz plan, yalnızca statik varlıklar.
- D1, KV ve R2 kullanılmadı; alan adı satın alınmadı.
- Yayından önce aynı adlı bir Worker olmadığı doğrulandı.
- Mevcut Wrangler oturumu kullanıldı; parola veya API anahtarı istenmedi.
- Kanıt: `live-production.png`.

## 43. Cloudflare version ID
- Güncel: `2fd3ac17-4973-456b-8a74-5820cc042ef0`
- Önceki: `7ffef8bb-1183-4663-83fc-b4ca60b66550` ve ilk yayın `34b9ca00-7913-4329-8e6d-ae2e482a5a61`. Geri alma talimatı: [UPDATE_AND_ROLLBACK.md](../UPDATE_AND_ROLLBACK.md).

## 44. Profesyonel README
[README.md](../../README.md) İngilizce, [README_TR.md](../../README_TR.md) Türkçe; iki belge birbirine bağlantılı.
- İçerik: hero görseli, gerçek canlı bağlantı, özellikler, ekran görüntüleri, kurulum, teknoloji sürümleri, finans motoru, gizlilik, sınırlamalar ve lisans durumu.
- Sahte CI rozeti, yıldız sayısı veya depo bağlantısı yok.

## 45. Ürün görselleri
- `docs/showcase/`: 14 WebP ve `app-icon.png`.
- Görsellerin hepsi gerçek arayüzden, sentetik veriyle alındı. Emülasyon görüntüleri etiketlidir. Hero görseli iki turda düzeltildi.
- `docs/reports/evidence/final-release/`: istenen 40 PNG dosyasının tamamı.

## 46. Lisans denetimi
- Yazı tipleri OFL-1.1, ikonlar ISC (lucide). Bağımlılıklar MIT veya Apache-2.0. Marka varlıkları projeye özgü.
- Proje lisansı seçilmedi; öneri MIT. **Kullanıcı onayı bekliyor.**
- References görsellerinde üçüncü taraf logolar var; uygulamada kullanılmıyor.
- Ayrıntı: [ASSET_LICENSES.md](../ASSET_LICENSES.md).

## 47. GitHub yayınına hazırlık
- Yerel git deposu `main` dalıyla hazır. `.gitignore` gizli ve yerel dosyaları dışarıda bırakıyor.
- `.github/workflows/ci.yml` bir taslaktır; **hiç çalıştırılmadı**.
- Adımlar: [GITHUB_RELEASE_PREPARATION_TR.md](../GITHUB_RELEASE_PREPARATION_TR.md).

## 48. GitHub'a hiçbir dosya gönderilmediğinin teyidi
Yapılmayanlar:
- GitHub deposu oluşturulmadı.
- Giriş yapılmadı; GitHub CLI yetkilendirmesi başlatılmadı.
- Uzak depo eklenmedi (`git remote` boş).
- Commit ve tag oluşturulmadı.
- Push, PR veya Release yapılmadı.

## 49. Bilinen sınırlamalar
- Fiziksel cihaz testleri yapılmadı.
- Otomatik görsel regresyon ve ölçümlü WCAG denetimi yok.
- Fiş akışı için e2e testi yok.
- PIN yalnızca arayüz kilidi; IndexedDB şifreli değil.
- iOS'ta ana ekran uygulaması ile Safari'nin depolaması ayrı; tarayıcı veri silebilir.
- Kurlar elle girilir.
- Yerel e2e çevrimdışı testi Playwright Firefox'ta atlandı; Firefox çevrimdışı açılışı yalnızca canlı testte doğrulandı.
- PDF motoru 1,15 MB (tembel yüklenir).
- `workers.dev` üzerinde NEL başlığı kapatılamıyor; http→https yönlendirmesi yok.
- Bildirimler yalnızca uygulama açıkken ya da izin verilmiş tarayıcı bildirimiyle çalışır; push sunucusu yoktur.
- CI hiç çalıştırılmadı.
- Lisans seçilmedi.

## 50. Fiziksel cihaz kabul listesi
30 adımlık liste: [DEVICE_ACCEPTANCE_CHECKLIST_TR.md](../DEVICE_ACCEPTANCE_CHECKLIST_TR.md). **Durum: PENDING USER VALIDATION.**
