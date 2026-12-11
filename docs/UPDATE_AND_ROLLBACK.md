# Güncelleme ve Geri Alma

## Yeni sürüm yayınlama
```powershell
npm ci
npm run lint
npm test
npm run build
npm run build:showcase
npx playwright test --project=chromium --project=firefox --project=webkit
npx wrangler deploy
```
Ardından canlı doğrulama:
```powershell
$env:LIVE_URL = "https://cep-app.iz-app.workers.dev"; npx playwright test tests/e2e/live.spec.ts
```

## Kullanıcı tarafında güncelleme
Açık uygulama yeni SW'yi indirir ve "yeni sürüm hazır" bandını gösterir. Veriler IndexedDB'de kaldığı için güncelleme verileri etkilemez. Şema değişikliği gerekirse Dexie `version(n).upgrade()` ile **ileri yönlü** geçiş yapılır; eski sürüm tanımları silinmez.

## Geri alma (Cloudflare)
```powershell
npx wrangler deployments list
npx wrangler rollback <önceki-sürüm-kimliği>
```
Kayıtlı sürümler:
| Sürüm kimliği | Not |
|---|---|
| `34b9ca00-7913-4329-8e6d-ae2e482a5a61` | İlk yayın (2026-12-10) |
| `7ffef8bb-1183-4663-83fc-b4ca60b66550` | v1.0.0 — ilk kurulumda yenileme ve "Şimdilik Atla" düzeltmeleri |
| `2fd9bf58-ece3-4c28-8d30-c063a416e71b` | v1.0.0 — iOS ana ekran ikonu index.html'e gömüldü, manifest'ten SVG ikon çıkarıldı |
| `7a8e34a7-335b-4ab3-bb19-e3f424b09409` | v1.0.1 — açılır pencerede yana kayma düzeltmesi |
| `2fd3ac17-4973-456b-8a74-5820cc042ef0` | v1.0.1 — geri yükleme sonrası yönlendirme yarışı düzeltmesi (güncel) |

**Uyarı:** Şema sürümü yükseltilmiş bir sürümden daha eski şemaya geri dönülürse tarayıcı eski kodu yeni veritabanıyla açamaz. Bu durumda önce yedek alınmalı; v1.0.0'da tek şema sürümü (1) vardır.
