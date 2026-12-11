# Tasarım Sistemi

Kaynak: `src/styles/tokens.css` (belirteçler), `src/styles/app.css` (bileşen stilleri), `src/components/ui/*` (React bileşenleri).

## Kimlik
- **Ad:** Cep · **Slogan:** "Paran senin kontrolünde." / "Your money, your control."
- **Logo:** eğik iki katmanlı cep sembolü + "Cep" yazısı (`public/brand/*.svg`). Banka veya kart ağı logolarına benzemeyecek biçimde tasarlandı.
- **Ton:** sakin, güven veren koyu orman yeşili; reklam dili yok.

## Renk belirteçleri
| Belirteç | Açık | Koyu |
|---|---|---|
| `--bg` | `#F4F6F3` | `#101512` |
| `--surface` | `#FFFFFF` | `#1B211D` |
| `--brand` | `#143D2A` | `#A0E9B2` |
| `--brand-2` / `--accent` | `#347D4D` | `#6EAA80` / `#A0E9B2` |
| `--text` / `--text-2` / `--text-3` | `#17241C` / `#647168` / `#8A968D` | `#F3F6F4` / `#A4B3AA` / `#7D8B83` |
| `--income` | `#2E7A4A` | `#8FDCA3` |
| `--expense` | `#B9463A` | `#F2958A` |
| `--warning` | `#9A6A12` | `#E7C27A` |

Gelir/gider yalnızca renkle değil, işaret (`+`/`−`), ikon ve metinle de ayırt edilir (renk körlüğü).

## Tipografi
- Arayüz: **Inter Variable** · Başlıklar ve büyük tutarlar: **Plus Jakarta Sans Variable** (`--font-display`).
- Tutarlar `font-variant-numeric: tabular-nums` ile hizalanır.
- PDF raporu: Inter 400/600 TTF (Türkçe karakter desteği).

## Biçim
- Köşe yarıçapları: `--r-xs 8` · `--r-sm 10` · `--r-md 14` · `--r-lg 18` · `--r-xl 22` · `--r-pill`.
- Gölgeler: `--shadow-1` (kartlar), `--shadow-2` (açılır katmanlar).
- Dokunma hedefleri en az 44×44 px.

## Yerleşim
- Mobil öncelikli; alt gezinme çubuğu (Ana Sayfa, Analiz, Hesaplar, Bütçe) ve ortada "İşlem Ekle".
- ≥1024 px: sol kenar çubuğu, içerik en fazla `--content-max` genişlikte.
- Kırılımlar: 560, 600, 720, 1024 px.
- `prefers-reduced-motion` desteklenir; yazdırma stili vardır.

## Bileşenler
Button, IconButton, Sheet/Dialog (odak tuzağı, Escape, Android geri tuşu), ConfirmDialog, Toast, SegmentedControl, Banner, Progress, Switch, TextField, SelectField, AmountField, AccountPicker, CategoryPicker, Money (gizlilik moduna duyarlı), grafikler (halka, çizgi, çubuk — bağımlılıksız SVG).

## Erişilebilirlik
- Tüm alanların görünür etiketi vardır ve `label`–`input` ilişkisi otomatik kurulur.
- Modallar `role="dialog"`, `aria-modal`, başlıkla ilişkilendirilir; yalnızca en üstteki modal Escape/geri tuşuna yanıt verir.
- Grafiklerin metin alternatifi (lejant ve tablo) vardır.
- "İçeriğe atla" bağlantısı.
- Not: Ayrıntılı WCAG denetimi araçla yapılmadı; ekran okuyucu ile fiziksel cihaz testi **kullanıcı doğrulaması bekliyor**.
