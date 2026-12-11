# Varlık ve Bağımlılık Lisansları

## Marka
Cep adı, logo, sembol ve uygulama simgeleri bu proje için `scripts/generate-assets.mjs` ile üretildi. Banka, kart ağı veya üçüncü taraf marka öğesi içermez.

## Yazı tipleri
| Yazı tipi | Kaynak | Lisans |
|---|---|---|
| Inter Variable (woff2) | @fontsource-variable/inter 5.3.1 | SIL OFL 1.1 |
| Plus Jakarta Sans Variable (woff2) | @fontsource-variable/plus-jakarta-sans 5.3.1 | SIL OFL 1.1 |
| Inter 400/600 (TTF, PDF için) | @expo-google-fonts/inter | SIL OFL 1.1 |

Lisans metinleri: `src/assets/fonts/LICENSE-Inter.txt`, `src/assets/fonts/LICENSE-PlusJakartaSans.txt`. Uygulama içindeki "Hakkında" ekranında da listelenir.

## Çalışma zamanı bağımlılıkları
| Paket | Sürüm | Lisans |
|---|---|---|
| react, react-dom | 19.2.0 | MIT |
| react-router-dom | 7.18.7 | MIT |
| dexie | 4.4.7 | Apache-2.0 |
| zod | 4.6.7 | MIT |
| fflate | 0.8.4 | MIT |
| pdf-lib | 1.17.1 | MIT |
| @pdf-lib/fontkit | 1.1.1 | MIT |
| lucide-react (ikonlar) | 0.577.0 | ISC |

## Görseller
- `docs/reports/evidence/` ve `docs/showcase/` görüntüleri gerçek Cep arayüzünden, sentetik tanıtım verisiyle, Playwright tarayıcı emülasyonuyla alındı.
- `docs/marketing/` afişleri `scripts/compose-marketing.py` ile aynı gerçek ekran görüntülerinden üretildi; cihaz çerçeveleri markasız ve sadedir (belirli bir telefon modeli veya durum çubuğu taklidi yok). Yazı tipleri: Plus Jakarta Sans ve Inter (OFL-1.1).
- `References/` klasöründeki iki görsel kullanıcının sağladığı yapay zekâ üretimi konsept görselleridir; **uygulamada kullanılmaz**, dağıtıma girmez. Yalnızca `reference-comparison-*.png` karşılaştırmalarında "ürün değil" etiketiyle gösterilir. Bu görsellerde üçüncü taraf marka logoları bulunduğundan `References/` ve `reference-comparison-*.png` herkese açık GitHub deposuna konmadı (`.gitignore`), yalnızca yerelde tutulur.

## Proje lisansı
MIT. Kullanıcı onayıyla seçildi; metin kök dizindeki [`LICENSE`](../LICENSE) dosyasındadır.
