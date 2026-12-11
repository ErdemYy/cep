# Fiziksel Cihaz Kabul Listesi (30 adım)

**Durum: PENDING USER VALIDATION — kullanıcı doğrulaması bekliyor.** Bu adımlar fiziksel iPhone, iPad ve Android cihazlarda henüz yapılmadı. Playwright'ın WebKit/Chromium emülasyonu fiziksel cihaz testi yerine geçmez.

**Gerçek finansal veri kullanma**; deneme amaçlı uydurma tutarlar gir. Bitince verileri Profil → Verilerim → Verileri sil ile temizleyebilirsin.

| # | Adım | Beklenen | iPhone | iPad | Android |
|---|---|---|---|---|---|
| 1 | Canlı HTTPS adresini aç (https://cep-app.iz-app.workers.dev) | Kilit simgesi, karşılama ekranı, Türkçe metin | ☐ | ☐ | ☐ |
| 2 | Uygulamayı ana ekrana kur | iOS: Paylaş → Ana Ekrana Ekle; Android: Uygulamayı yükle | ☐ | ☐ | ☐ |
| 3 | Cep marka ikonunu doğrula | Yeşil zemin üzerinde Cep sembolü, ad "Cep" | ☐ | ☐ | ☐ |
| 4 | Standalone açılışı kontrol et | Adres çubuğu yok; çentik ve alt çubuk güvenli alanda | ☐ | ☐ | ☐ |
| 5 | Açık ve koyu temaları incele | Profil → Görünüm; metin ve tutarlar okunaklı | ☐ | ☐ | ☐ |
| 6 | Kendi profilini oluştur | Ad (isteğe bağlı) → Başlayalım; "Merhaba …" | ☐ | ☐ | ☐ |
| 7 | Nakit hesabı oluştur | Hesaplar → yeni hesap, tür Nakit | ☐ | ☐ | ☐ |
| 8 | Banka hesabı oluştur | Tür Vadesiz; açılış bakiyesi uydurma bir tutar | ☐ | ☐ | ☐ |
| 9 | Gelir ekle | Bakiye artıyor, "Bu ayki gelir" güncelleniyor | ☐ | ☐ | ☐ |
| 10 | Gider ekle | Ondalık klavye ile ör. 1.250,50; bakiye azalıyor | ☐ | ☐ | ☐ |
| 11 | Hesaplar arası transfer kaydet | Gelir/gider değişmiyor | ☐ | ☐ | ☐ |
| 12 | Toplam bakiyenin doğru olduğunu kontrol et | Elle hesapladığın toplamla net varlık aynı | ☐ | ☐ | ☐ |
| 13 | Kredi kartı oluştur | Limit, kesim ve son ödeme günü; CVV veya tam numara sorulmuyor | ☐ | ☐ | ☐ |
| 14 | Kart harcaması ekle | Kart borcu ve bu ayki gider artıyor | ☐ | ☐ | ☐ |
| 15 | Taksitli alışveriş oluştur | Kart ayrıntısında taksit planı; toplam = alışveriş tutarı | ☐ | ☐ | ☐ |
| 16 | Kart ödemesi kaydet | Banka hesabı azalıyor, kart borcu azalıyor | ☐ | ☐ | ☐ |
| 17 | Harcamanın iki kez gider yazılmadığını doğrula | Kart ödemesinden sonra "Bu ayki gider" değişmiyor | ☐ | ☐ | ☐ |
| 18 | Abonelik oluştur | Şablon seçilebiliyor; tutarı sen giriyorsun | ☐ | ☐ | ☐ |
| 19 | Aylık bütçe belirle | Bütçe ekranında ilerleme çubukları | ☐ | ☐ | ☐ |
| 20 | Birikim hedefi oluştur | Hedefe katkı net varlığı değiştirmiyor | ☐ | ☐ | ☐ |
| 21 | Finans takvimini kontrol et | Kart son ödeme, abonelik ve taksit günleri işaretli | ☐ | ☐ | ☐ |
| 22 | Analiz grafiklerini incele | Hafta/ay/yıl; taşma veya kesik etiket yok | ☐ | ☐ | ☐ |
| 23 | Bakiye gizlemeyi kullan | Tüm tutarlar maskeli; uygulamayı yeniden açınca da | ☐ | ☐ | ☐ |
| 24 | CSV raporu oluştur | Raporlar → CSV; Numbers/Sheets'te Türkçe karakterler doğru | ☐ | ☐ | ☐ |
| 25 | PDF raporu oluştur | Türkçe karakterler ve tablolar doğru | ☐ | ☐ | ☐ |
| 26 | Şifreli yedek al | Profil → Verilerim → Yedek al (Şifreli, parola ≥10 karakter) | ☐ | ☐ | ☐ |
| 27 | Dosyalar uygulamasına kaydet | `.cepbackup` dosyası Dosyalar/İndirilenler'de | ☐ | ☐ | ☐ |
| 28 | Uçak modunda uygulamayı kapatıp yeniden aç | Uygulama açılıyor, veriler görünüyor | ☐ | ☐ | ☐ |
| 29 | İnternetsiz finansal işlem oluştur | Kayıt ekleniyor; internet gelince de duruyor | ☐ | ☐ | ☐ |
| 30 | Tablet yatay ve dikey görünümünü kontrol et | Yatayda kenar çubuğu; dikeyde taşma yok | ☐ | ☐ | ☐ |

Adım 30 yalnızca tablet içindir; telefonlarda "—" yaz.

Sonuçları `docs/reports/DEVICE_ACCEPTANCE_RESULTS_TR.md` dosyasına tarih, cihaz modeli, işletim sistemi ve tarayıcı sürümüyle yaz. Bir adım başarısızsa ekran görüntüsü ekle (gerçek tutar görünmesin; "Tutarları gizle"yi aç).
