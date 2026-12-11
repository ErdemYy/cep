# Para Motoru (`src/domain/money.ts`)

- **Gösterim:** Tutarlar küçük birim tam sayılarıdır (TRY/USD/EUR/GBP için 2 basamak). Kayan nokta aritmetiği kullanılmaz.
- **Sınır:** `MAX_MINOR = 10^14` küçük birim; aşan tutarlar reddedilir. Tüm toplamalar `assertMinor` ile güvenli tam sayı aralığında tutulur.
- **Bölme/oran:** `divRound` BigInt ile çalışır ve **sıfırdan uzağa yuvarlar** (half away from zero). Yüzdeler `rateToMicros` ile milyonda bir hassasiyetinde tutulur (`%12,5` → 125.000).
- **Eşit bölme:** `splitEvenly` toplamı korur; kalan kuruşlar ilk paylara dağıtılır.
- **Giriş ayrıştırma (`parseAmountInput`):** Türkçe biçim esas alınır.
  - `1.250,50` → 125050 · `1250,5` → 125050 · `1.250` → 125000 (binlik)
  - Tek nokta ve 1–2 ondalık (`12.50`) ondalık klavyeli cihazlar için ondalık kabul edilir.
  - Hatalı binlik grupları, birden çok virgül, harf, eksi işareti ve fazla ondalık açık bir Türkçe hata mesajıyla reddedilir; kullanıcının yazdığı metin korunur.
  - Sıfır yalnızca açılış bakiyesinde kabul edilir (`allowZero`).
- **Biçimlendirme:** `formatMoney(125050, 'TRY')` → `₺1.250,50`; işaret seçeneği (`+₺…`, `−₺…`), gizli modda `••••`.

Testler: `tests/unit/money.test.ts`.
