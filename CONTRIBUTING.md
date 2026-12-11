# Katkı Rehberi

1. `npm ci` ile kur; Node.js güncel LTS veya üstü.
2. Değişiklikten önce ilgili belgeyi oku: finans kuralları için `docs/LEDGER_RULES.md` ve motor belgeleri.
3. Para hesaplarında yalnızca `src/domain/money.ts` yardımcılarını kullan.
4. Yeni işlem türü veya kural: `src/domain/ledger.ts` + birim testi + gerekiyorsa e2e senaryosu.
5. Şema değişikliği: `src/db/database.ts` içinde yeni `version(n)` ve `upgrade()`; eski sürümü silme; yedek şemasını (`src/db/schemas.ts`) güncelle.
6. Arayüz metinleri Türkçe, sade ve dürüst olmalı; ödeme yapıyormuş izlenimi veren düğme ekleme.
7. Göndermeden önce:
   ```bash
   npm run typecheck && npm run lint && npm test
   npm run build && npm run build:showcase
   npx playwright test --project=chromium --project=firefox --project=webkit
   ```
8. Ekran görüntüleri yalnızca tanıtım derlemesi ve sentetik veriyle üretilir; gerçek finansal veri asla kullanılmaz.
9. Kod grafiğini güncelle: `graphify update . --no-cluster`.
