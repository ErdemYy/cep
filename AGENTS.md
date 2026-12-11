# AGENTS.md — Cep

Bu dosya Claude Code, Codex, Antigravity ve diğer kodlama ajanları için ortak devir belgesidir.

## Ürün
Cep v1.0.0 — "Paran senin kontrolünde." Yerel öncelikli, gizlilik öncelikli kişisel finans PWA'sı. Canlı: https://cep-app.iz-app.workers.dev (Cloudflare Workers Static Assets, Worker `cep-app`). Durum: [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md).

## Dizinler
| Yol | İçerik |
|---|---|
| `src/domain/` | Saf finans mantığı (para, tarih, kayıt, kart, taksit, tekrar, istatistik, kur, CSV, hesaplayıcılar) |
| `src/db/` | Dexie şeması, tek yazma kapısı `repo.ts`, yedek, sekmeler arası kilit |
| `src/features/` | Ekranlar (rota başına bir klasör) |
| `src/components/` | UI bileşenleri, grafikler, finans bileşenleri |
| `src/lib/` | PDF, ICS, indirme, görsel (EXIF temizleme), PIN kilidi |
| `src/showcase/` | Yalnızca tanıtım derlemesi: deterministik sentetik veri |
| `scripts/` | Varlık üretimi, SW önbellek listesi, kanıt/tanıtım görseli kompozisyonu |
| `tests/unit/` | Vitest (fake-indexeddb) |
| `tests/e2e/` | Playwright: `core.spec.ts` (riskli akışlar), `screenshots.spec.ts` (kanıt görüntüleri), `live.spec.ts` (`LIVE_URL` ile canlı doğrulama) |
| `docs/` | Mimari, motorlar, güvenlik, kurulum, yayın; `docs/reports/` final rapor ve kanıtlar |
| `References/` | Kullanıcının konsept görselleri — **salt okunur, değiştirme/silme** |

## Komutlar
```bash
npm ci
npm run dev                       # 5190
npm run typecheck; npm run lint; npm test
npm run build                     # dist/ + sw.js
npm run build:showcase            # .work/showcase-dist (asla yayınlama)
npx playwright test --project=chromium --project=firefox --project=webkit
npx playwright test --project=screenshots
python scripts/compose-evidence.py; python scripts/compose-showcase.py
LIVE_URL=https://cep-app.iz-app.workers.dev npx playwright test tests/e2e/live.spec.ts
npx wrangler deploy               # yalnızca kullanıcı isterse
```

## Kod grafiği (graphify, LLM'siz)
```bash
graphify extract . --code-only --no-cluster
graphify update . --no-cluster
graphify cluster-only . --no-label
```
`.graphifyignore` büyük/ilgisiz klasörleri hariç tutar. Ücretli API kullanılmaz. `graphify-out/cache/` depoya girmez.

## Finansal değişmezler (test edilen)
1. Para = tam sayı küçük birim; `divRound` sıfırdan uzağa yuvarlar.
2. Bakiye = açılış + `postings`; saklanmaz.
3. Transfer, kart ödemesi, borç/alacak hareketleri gelir/gider değildir.
4. Kart harcaması bir kez gider; kart ödemesi gider değil.
5. Taksit toplamı = alışveriş tutarı.
6. Hedef katkısı net varlığı değiştirmez.
7. Geri yükleme atomik; yanlış parola veri değiştirmez.
8. Üretim derlemesinde tanıtım verisi/rotası yok; dış ağ isteği yok.

## Yasaklar
GitHub deposu oluşturma, giriş, remote, commit, tag, push, PR, Release — kullanıcının ayrı ve açık izni olmadan yapılmaz. Gerçek finansal veri kullanılmaz. Kullanıcının diğer projelerine dokunulmaz. Ücretli servis veya API eklenmez.

## Bilinen açık konular
- Fiziksel cihaz kabulü: PENDING USER VALIDATION ([liste](docs/DEVICE_ACCEPTANCE_CHECKLIST_TR.md)).
- Lisans seçimi kullanıcı onayı bekliyor (öneri MIT).
- CI iş akışı (`.github/workflows/ci.yml`) taslaktır, hiç çalıştırılmadı.
