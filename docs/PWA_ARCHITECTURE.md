# PWA Mimarisi

- **Manifest:** `public/manifest.webmanifest` — ad "Cep — Kişisel Finans" (kısa ad "Cep"), `display: standalone`, tema rengi, 192/512 ve maskeli simgeler, `lang: tr`.
- **iOS ana ekran ikonu:** `public/apple-touch-icon-180.png` (180×180, opak RGB, köşesiz) derlemede `vite.config.ts` içindeki `cep-touch-icon-data-uri` eklentisiyle `index.html`'deki `<link rel="apple-touch-icon">` etiketine `data:image/png;base64,…` olarak gömülür. Manifestte SVG ikon yoktur.
- **Service Worker:** `scripts/sw.template.js` derlemede `scripts/precache.mjs` ile `dist/sw.js`'e dönüşür. Önbellek adı `cep-static-<içerik-özeti>`; dosyalardan biri değişirse ad değişir.
  - **Kurulum:** kabuk (`/`) zorunlu; diğer tüm derleme dosyaları (JS parçaları, CSS, yazı tipleri, simgeler; ~2,9 MB) önbelleğe alınır.
  - **Gezinme istekleri:** önce ağ; çevrimdışıysa önbellekteki kabuk.
  - **Statik dosyalar:** önce önbellek (dosya adları içerik özetlidir).
  - Finansal veri asla önbelleğe alınmaz veya ağa gönderilmez.
- **Güncelleme:** yeni SW "waiting" durumunda bekler; uygulama "Cep'in yeni bir sürümü hazır" bandını gösterir. Kullanıcı "Güncelle"ye basınca `SKIP_WAITING` gönderilir, ardından sayfa bir kez yenilenir. Kayıt veya içe aktarma sürerken bant gizlenir. İlk kurulumda sayfa yenilenmez (form girdisi kaybolmasın diye).
- **Güncelleme kontrolü:** açılışta, saatte bir ve sekme görünür olduğunda.
- **Çevrimdışı hazır göstergesi:** kabuk önbellekte ve SW denetleyici ise "Çevrimdışı kullanıma hazır".
- **Kalıcı depolama:** "Verilerim" ekranından `navigator.storage.persist()` istenebilir; durum gösterilir.
- **Doğrulama:** e2e "çevrimdışı açılış" testi (Chromium, WebKit) ve canlı sürüm testi (Chromium, Firefox, WebKit) ağ kapalıyken uygulamanın açıldığını doğrular.
- **Sınırlar:** iOS/iPadOS Safari'de ana ekrana eklenen uygulamanın depolaması Safari'den ayrıdır; uzun süre kullanılmayan sitelerin verisi tarayıcı tarafından silinebilir. Bu nedenle düzenli şifreli yedek önerilir.
