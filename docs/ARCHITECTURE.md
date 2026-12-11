# Mimari

Cep, sunucusuz ve hesapsız çalışan, **yerel öncelikli** bir React PWA'dır. Bütün finansal veri kullanıcının tarayıcısındaki IndexedDB'de durur; Cloudflare yalnızca statik dosyaları sunar.

```
Tarayıcı
 ├─ React 19 arayüzü (src/features/*, src/components/*)
 │    └─ useFinance() — Dexie liveQuery ile canlı anlık görüntü (src/app/store.tsx)
 ├─ Alan katmanı (src/domain/*) — saf TypeScript, IndexedDB'ye ve DOM'a bağımlı değil
 │    money · dates · ledger · cards · installments · recurrence · schedule
 │    statistics · currency · goals · debts · csv · calculators
 ├─ Veri katmanı (src/db/*)
 │    database.ts (Dexie şeması) · repo.ts (tek yazma kapısı, doğrulama + atomik işlemler)
 │    backup.ts (ZIP + SHA-256 + AES-GCM) · locks.ts (Web Locks + BroadcastChannel)
 ├─ Yardımcılar (src/lib/*) — pdf, ics, indirme, görsel (EXIF temizleme), PIN kilidi
 └─ Service Worker (scripts/sw.template.js → dist/sw.js)
Cloudflare Workers Static Assets — yalnızca dist/ (HTML, JS, CSS, yazı tipi, simge)
```

## İlkeler
1. **Tek doğruluk kaynağı:** Bakiyeler saklanmaz; her zaman işlemlerden türetilir (`accountBalances`). Böylece bakiye ile hareketler ayrışamaz.
2. **Tek yazma kapısı:** Arayüz tabloya doğrudan yazmaz; tüm yazmalar `src/db/repo.ts` üzerinden doğrulanır ve Dexie işlemi (transaction) içinde atomik yapılır.
3. **Saf alan mantığı:** Finans kuralları `src/domain` altında saf fonksiyonlardır; Vitest ile doğrudan test edilir.
4. **Tam sayı para:** Tüm tutarlar küçük birim (kuruş/sent) tam sayılarıdır. Ayrıntı: [MONEY_ENGINE.md](MONEY_ENGINE.md).
5. **Sekmeler arası güvenlik:** Aynı anda açık sekmeler `navigator.locks` ile yazmaları sıralar; değişiklikler `BroadcastChannel` ile duyurulur. Tekrarlayan işlem onayları `&occurrenceKey` benzersiz indeksiyle çift kayda karşı korunur.
6. **Tembel yükleme:** Rotalar `React.lazy` ile ayrı parçalara bölünür; PDF motoru (pdf-lib, ~1,1 MB) yalnızca rapor üretilirken indirilir.

## Rotalar
| Yol | Ekran |
|---|---|
| `/` | Ana sayfa |
| `/analiz` | Analiz (gider/gelir/nakit akışı) |
| `/hesaplar`, `/hesaplar/:id`, `/kartlar/:id` | Hesaplar, hesap ve kart ayrıntısı |
| `/islemler`, `/islem/yeni`, `/islem/:id` | İşlem geçmişi, ekleme, ayrıntı |
| `/butce` (`?sekme=hedefler`) | Bütçe ve birikim hedefleri |
| `/abonelikler`, `/tekrarlayan`, `/takvim` | Abonelikler, tekrarlayan işlemler, finans takvimi |
| `/borclar`, `/varliklar`, `/kurlar` | Borç/alacak, varlıklar, manuel kurlar |
| `/araclar`, `/raporlar`, `/ice-aktar` | Hesaplayıcılar, CSV/PDF rapor, CSV içe aktarma |
| `/profil/*`, `/hakkinda` | Profil, görünüm, gizlilik, veriler, bildirimler, kategoriler, hakkında |
| `/__showcase` | **Yalnızca** `VITE_SHOWCASE=1` derlemesinde; üretim derlemesinde rota ve tohum kodu yoktur |

## Derleme
- `npm run build` → `tsc --noEmit` + `vite build` + `scripts/precache.mjs` (önbellek listesi ve sürüm özetiyle `dist/sw.js` üretir).
- `npm run build:showcase` → `.work/showcase-dist` (tanıtım verisi içerir, **asla yayınlanmaz**).

## Güvenlik sınırları
İçerik Güvenliği Politikası (`public/_headers`) dış kaynakları yasaklar: `connect-src 'self'`, `script-src 'self'`, `frame-ancestors 'none'`. Uygulama hiçbir dış uç noktaya istek atmaz; bu Playwright testiyle doğrulanır.
