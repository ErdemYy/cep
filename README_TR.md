<p align="center">
  <img src="docs/showcase/app-icon.png" width="104" height="104" alt="Cep uygulama simgesi">
</p>

<h1 align="center">Cep</h1>

<p align="center">
  <strong>Paran senin kontrolünde.</strong><br>
  Telefonda, tablette ve masaüstünde çalışan, gizlilik öncelikli kişisel finans uygulaması.
</p>

<p align="center">
  <a href="https://cep-app.iz-app.workers.dev"><strong>Uygulamayı aç →</strong></a>
  &nbsp;·&nbsp;
  <a href="README.md">English</a>
</p>

<p align="center">
  <a href="https://github.com/ErdemYy/cep/actions/workflows/ci.yml"><img src="https://github.com/ErdemYy/cep/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

<p align="center">
  <img src="docs/marketing/tr/hero.webp" alt="Cep: açık ve koyu temada gerçek uygulama ekranları">
</p>

---

## Neden Cep?

Çoğu finans uygulaması senden üyelik, banka şifresi ister ve verini kendi sunucusunda tutar. **Cep bunların hiçbirini istemez.**

Bütün kayıtların kendi tarayıcında durur. Üyelik, sunucu, analitik ve reklam yoktur. Hesaplarını, kartlarını, taksitlerini, aboneliklerini, bütçeni ve hedeflerini takip edebileceğin sakin ve şık bir alan sunar. Çevrimdışı çalışır ve ana ekrana gerçek bir uygulama gibi kurulur.

|  |  |
|---|---|
| 🔒 **Tasarımdan gizli** | Hesap, sunucu ve takip yok. Sen dışa aktarmadıkça veri cihazından çıkmaz. |
| 🧮 **Kuruşu kuruşuna** | Tam sayı para hesabı. Transfer ve kart ödemesi asla iki kez sayılmaz. |
| 📱 **Her yerde** | iPhone, iPad, Android ve masaüstüne kurulabilir. Tamamen çevrimdışı çalışır. |
| 🛡️ **Şifreli yedek** | AES-256-GCM ile şifreli `.cepbackup` dosyası: bütünlük denetimi yapılır, geri yükleme tek adımda tamamlanır. |

---

## Yakından bak

<p align="center"><img src="docs/marketing/tr/01-overview.webp" alt="Bütün finansın tek ekranda"></p>

**Tek bakışta her şey.** Tek ekranda şunları görürsün:
- Tüm hesaplarındaki net varlık
- Bu ayki gelir ve giderin, geçen ayla gün gün karşılaştırması
- Yaklaşan ödemeler ve son işlemler

Açık ya da koyu temada.

<p align="center"><img src="docs/marketing/tr/02-cards.webp" alt="Kartlar, ekstreler, taksitler"></p>

**Kredi kartları doğru hesapla.** Ekstre dönemini, son ödeme tarihini, limit kullanımını ve ekstre durumunu izlersin. Taksit planı kuruşu kuruşuna tutar. Kart harcaması bir kez gider sayılır; kart ödemesi ikinci kez sayılmaz. Kart numarası veya CVV asla istenmez.

<p align="center"><img src="docs/marketing/tr/03-budget.webp" alt="Bütçe, hedefler ve abonelikler"></p>

**Bütçende kal, hedefine ulaş.** Kategori limitleri canlı ilerler. Birikim hedefleri gerçekçi bir bitiş tarihi gösterir. 35 abonelik şablonu vardır; tutarları sen girersin.

<p align="center"><img src="docs/marketing/tr/04-analytics.webp" alt="Analiz"></p>

**Paranın nereye gittiğini gör.** Kategori dağılımını, birikimli harcamayı, altı aylık eğilimi ve net varlık geçmişini izlersin. Gözlemler yalnızca senin verinden çıkar; tavsiye vermez.

<p align="center"><img src="docs/marketing/tr/05-privacy.webp" alt="Önce gizlilik"></p>

**Verin sende kalır.** Şifreli yedek alabilir, tutarları tek dokunuşla gizleyebilir, istersen PIN ekran kilidi kullanabilirsin. Katı içerik güvenlik politikası dış bağlantıları engeller. Otomatik testler, uygulamanın dışarıya istek göndermediğini doğrular.

<p align="center"><img src="docs/marketing/tr/06-devices.webp" alt="Telefon, tablet, masaüstü"></p>

**Tek uygulama, her ekran.** Telefonda alt menü, tablet ve masaüstünde kenar çubuğu kullanılır. Uygulama mağazası gerekmez.

---

## Özellikler

**Para girişi ve çıkışı**
- Gelir, gider, transfer, iade ve bakiye düzeltmesi
- Kategori, not ve isteğe bağlı fiş fotoğrafı (konum ve diğer meta veriler silinir)
- Tekrarlayan işlemler: sen onaylar ya da atlarsın, sessizce kayda geçmez

**Hesaplar ve kartlar**
- Vadesiz, nakit, birikim, yatırım ve döviz hesapları
- Kredi kartı: ekstre dönemi, son ödeme tarihi, limit kullanımı ve ekstre durumu
- Taksitler, borç ve alacaklar, elle değerlenen varlıklar

**Planlama**
- Aylık bütçe; kategori limitleri ve geçen aydan kopyalama
- Birikim hedefleri (net varlıkta iki kez sayılmaz)
- Abonelikler: duraklatma, iptal, dönem atlama
- Finans takvimi ve ICS dışa aktarma

**Analiz ve araçlar**
- Gider, gelir ve nakit akışı analizi; eşit gün sayısıyla karşılaştırma
- Hesaplayıcılar: birikim süresi, 50/30/20, basit ve bileşik faiz
- Çoklu para birimi (TRY varsayılan; USD, EUR, GBP), kurları sen girersin

**Veri**
- CSV içe aktarma: sütun eşleme, doğrulama önizlemesi, tekrar tespiti ve geri alma
- CSV dışa aktarma (formül enjeksiyonuna karşı korumalı)
- Cihazda üretilen, Türkçe karakter destekli PDF raporu
- Şifreli yedek ve tek adımda geri yükleme

**Deneyim**
- Açık, koyu ve sistem teması
- Çevrimdışı çalışan PWA ve güncelleme bildirimi
- Tutar gizleme ve isteğe bağlı 6 haneli PIN kilidi

## Diğer ekranlar

| Ana sayfa (açık) | Ana sayfa (koyu) | Analiz |
|---|---|---|
| ![Açık ana sayfa](docs/showcase/light-dashboard.webp) | ![Koyu ana sayfa](docs/showcase/dark-dashboard.webp) | ![Analiz](docs/showcase/analytics.webp) |
| **Hesaplar** | **Kredi kartı** | **İşlemler** |
| ![Hesaplar](docs/showcase/accounts.webp) | ![Kredi kartı](docs/showcase/credit-cards.webp) | ![İşlemler](docs/showcase/transactions.webp) |
| **Abonelikler** | **Bütçe** | **Birikim hedefleri** |
| ![Abonelikler](docs/showcase/subscriptions.webp) | ![Bütçe](docs/showcase/budgets.webp) | ![Hedefler](docs/showcase/savings-goals.webp) |

<sub>Görsellerin tamamı gerçek Cep ekranlarıdır; sentetik tanıtım verisiyle, tarayıcı emülasyonunda alınmıştır. Gerçek finansal veri içermez.</sub>

## Cep'i edin

**https://cep-app.iz-app.workers.dev** adresini aç. Cep ücretsizdir ve üyelik gerektirmez.

- **iPhone / iPad:** Safari'de Paylaş → *Ana Ekrana Ekle* ([rehber](docs/IPHONE_INSTALLATION_TR.md))
- **Android:** Chrome'da *Uygulamayı yükle* ([rehber](docs/ANDROID_INSTALLATION_TR.md))
- **Masaüstü:** Chrome veya Edge'de adres çubuğundaki yükle simgesi

## Para hesabı nasıl çalışır?

- Tutarlar **küçük birim (kuruş) tam sayılarıdır**; hiçbir yerde kayan noktalı sayıyla para hesabı yapılmaz.
- Her işlem türünün bakiyeye ve istatistiğe etkisi **tek yerde** tanımlıdır: [`src/domain/ledger.ts`](src/domain/ledger.ts).
- Bakiyeler saklanmaz, her seferinde işlemlerden hesaplanır; bu yüzden işlemlerle uyuşmazlık oluşamaz.
- Transfer gelir veya gider sayılmaz. Kart harcaması bir kez gider sayılır; kart ödemesi gider değildir. **Çift sayım yoktur.**
- Taksitlerin toplamı her zaman alışveriş tutarına eşittir. Birikim hedefi paranın bir kısmını ayırır; net varlığa ikinci kez eklenmez.

Ayrıntılar: [Kayıt kuralları](docs/LEDGER_RULES.md) · [Para motoru](docs/MONEY_ENGINE.md) · [Kredi kartı](docs/CREDIT_CARD_ENGINE.md) · [Taksit](docs/INSTALLMENT_ENGINE.md) · [Mimari](docs/ARCHITECTURE.md)

## Gizlilik ve güvenlik

- Veriler yalnızca tarayıcının IndexedDB'sinde tutulur. Cloudflare yalnızca statik dosyaları sunar; verini görmez.
- Banka şifresi, SMS kodu, CVV, kart PIN'i ya da tam kart numarası asla istenmez.
- Yedekleme: AES-256-GCM ve PBKDF2-SHA256 (600.000 yineleme) kullanılır; her yedekte rastgele tuz ve IV üretilir, her dosya SHA-256 ile denetlenir. Yanlış parola hiçbir şeyi değiştirmez.
- CSV ve PDF dışa aktarımları şifresizdir; uygulama bunu dışa aktarmadan önce söyler.

Ayrıntılar: [DATA_PROTECTION](docs/DATA_PROTECTION.md) · [BACKUP_FORMAT](docs/BACKUP_FORMAT.md) · [SECURITY.md](SECURITY.md)

## Dürüst sınırlamalar

- Cep bir **kayıt** uygulamasıdır: bankaya bağlanmaz ve para göndermez.
- Bulut eşitleme yoktur. Yedek almadan cihazını kaybedersen veriler kaybolur; düzenli yedek al.
- Kurları elle girersin. Yatırım tavsiyesi verilmez; hesaplayıcıların sonuçları tahminidir.
- PIN yalnızca ekranı kilitler; cihazdaki veritabanını şifrelemez.
- iOS'ta ana ekrandaki uygulama ile Safari'deki sürüm ayrı depolama kullanır.

## Teknolojiler

React 19 · TypeScript 5.9 · Vite 7 · Dexie 4 (IndexedDB) · zod 4 · fflate · pdf-lib · lucide ikonları · Vitest · Playwright · Cloudflare Workers Static Assets

## Geliştirme

```bash
npm ci
npm run dev              # http://localhost:5190 (/__showcase tanıtım verisi rotası dahil)
npm run typecheck && npm run lint && npm test
npm run build            # üretim derlemesi → dist/ (tanıtım verisi yok)
npm run build:showcase   # ekran görüntüleri için tanıtım derlemesi (yayınlanmaz)
npx playwright install chromium firefox webkit
npx playwright test --project=chromium --project=firefox --project=webkit
```

Görselleri yeniden üretmek için:
1. `npx playwright test --project=screenshots`
2. `python scripts/compose-showcase.py`
3. `python scripts/compose-marketing.py`

[CONTRIBUTING.md](CONTRIBUTING.md) · [AGENTS.md](AGENTS.md) · [CHANGELOG.md](CHANGELOG.md)

## Lisans

Proje sahibi henüz bir lisans seçmedi; seçene kadar tüm hakları saklıdır. Üçüncü taraf lisansları: [docs/ASSET_LICENSES.md](docs/ASSET_LICENSES.md).
