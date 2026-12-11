# Cep — Yapay zekâ asistanları için proje bağlamı

Cep, yerel öncelikli kişisel finans PWA'sıdır (React 19 + TypeScript + Dexie). Sunucu, hesap, analitik yoktur. Ayrıntılı bağlam: [AGENTS.md](AGENTS.md) (Claude, Codex, Antigravity için ortak). Bu dosya onu tamamlar.

## Hızlı komutlar
```bash
npm run typecheck && npm run lint && npm test
npm run build && npm run build:showcase
npx playwright test --project=chromium --project=firefox --project=webkit
```

## Kod grafiği (graphify, LLM'siz)
Yalnızca yerel AST çıkarımı kullanılır; ücretli API veya anahtar yoktur.
```bash
graphify extract . --code-only --no-cluster
graphify update . --no-cluster
graphify cluster-only . --no-label
```
Hariç tutulanlar `.graphifyignore` içindedir (node_modules, dist, .work, docs, public, References, görseller, yazı tipleri). Çıktı `graphify-out/` (`graph.json`, `GRAPH_REPORT.md`, `graph.html`). Kod değişince `graphify update . --no-cluster` çalıştır. Soru sormak için: `graphify query "<soru>"`, `graphify explain "<sembol>"`.

## Kesin kurallar
- Para daima küçük birim tam sayısıdır; `src/domain/money.ts` dışına kayan nokta para hesabı yazma.
- İşlem etkileri yalnızca `src/domain/ledger.ts` içinde tanımlanır. Yeni işlem türü → `postings`, `flow`, `journal`, `validateTransaction` ve testleri birlikte güncelle.
- Tüm yazmalar `src/db/repo.ts` üzerinden; şema değişikliği yeni `version(n)` ile, eskiler silinmeden.
- `/__showcase` ve `src/showcase/*` yalnızca `VITE_SHOWCASE=1` derlemesindedir; üretim `dist/` içine girmemeli (e2e testi doğrular).
- Dış ağ isteği ekleme; CSP `connect-src 'self'`.
- Gerçek finansal veri, banka şifresi, CVV, tam kart numarası asla.
- GitHub'a yükleme, commit, tag, push: yalnızca kullanıcının açık izniyle.
