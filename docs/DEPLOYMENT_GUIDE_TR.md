# Yayınlama Rehberi (Cloudflare Workers Static Assets)

- **Canlı adres:** https://cep-app.iz-app.workers.dev
- **Worker adı:** `cep-app` · **Plan:** ücretsiz · **Kod:** yok (yalnızca statik varlık) · **D1/KV/R2:** yok
- **Yapılandırma:** `wrangler.jsonc` — `assets.directory: ./dist`, `not_found_handling: single-page-application`, `preview_urls: false`.
- **Başlıklar:** `public/_headers` → `dist/_headers` (CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP, önbellek kuralları).

## Adımlar
```powershell
npx wrangler whoami
npm run build
npx wrangler deploy
```
`wrangler whoami` mevcut oturumu gösterir; bu proje kapsamında parola veya API anahtarı istenmedi/saklanmadı.

## Yayın öncesi kontrol listesi
- [x] `npm audit`: 0 açık (2026-12-10)
- [x] `dist/` envanteri: 59 dosya, ~3,0 MB; kaynak haritası yok; `References`, `.env`, yedek, test parolası, yerel yol, tanıtım verisi yok
- [x] Tanıtım derlemesi (`.work/showcase-dist`) yayınlanmadı
- [x] Aynı adlı mevcut Worker yoktu (yayın öncesi kontrol edildi)

## Canlı doğrulama (2026-12-11)
- HTTPS 200; tüm güvenlik başlıkları mevcut; SPA rotaları 200; `sw.js` önbellek sürümü yerel derlemeyle aynı.
- Playwright (Chromium, Firefox, WebKit): boş kurulum, tanıtım verisi yok, dış istek yok, güvenli bağlam, çevrimdışı açılış — 3/3 geçti.
