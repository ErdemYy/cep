# Test Özeti

Oluşturma: 2026-12-11T00:32:22 · Ortam: Windows 11, Node v26.13.1, Playwright 1.65.2

## Statik kontroller
- TSC OK
- ESLINT OK

## Vitest
- Test Files  6 passed (6)
- Tests  75 passed (75)

## Playwright (yerel: tanıtım + üretim derlemesi)
- 6 skipped
- 30 passed (3.3m)

### Ayrıntı
```
ok  1 [chromium] › tests\e2e\core.spec.ts:11:3 › temel finans akışları › ilk kurulumda sahte veri yok; boş durum gösterilir (458ms)
ok  2 [chromium] › tests\e2e\core.spec.ts:16:3 › temel finans akışları › gider kaydı bakiyeyi düşürür; çift tıklama tek işlem üretir (3.5s)
ok  3 [chromium] › tests\e2e\core.spec.ts:31:3 › temel finans akışları › transfer net varlığı değiştirmez ve gelir/gider sayılmaz (4.5s)
ok  4 [chromium] › tests\e2e\core.spec.ts:48:3 › temel finans akışları › geçersiz tutar kaydı engellenir ve girdi korunur (1.8s)
ok  5 [chromium] › tests\e2e\core.spec.ts:59:3 › temel finans akışları › tutar gizleme ekrandaki tutarları maskeler (1.3s)
ok  6 [chromium] › tests\e2e\core.spec.ts:70:3 › yedekleme › şifreli yedek → silme → geri yükleme; yanlış parola veriyi değiştirmez (9.1s)
ok  7 [chromium] › tests\e2e\core.spec.ts:119:3 › tanıtım verisi ile › ana ekranlar hatasız açılır (8.4s)
ok  8 [chromium] › tests\e2e\core.spec.ts:131:3 › tanıtım verisi ile › kart ödemesi harcamayı ikinci kez gider saymaz (3.6s)
ok  9 [chromium] › tests\e2e\core.spec.ts:143:3 › tanıtım verisi ile › çevrimdışı açılış (Service Worker) (1.8s)
ok 10 [chromium] › tests\e2e\core.spec.ts:159:3 › üretim derlemesi › tanıtım rotası ve verisi yok; dış ağ isteği yapılmaz (375ms)
-  11 [chromium] › tests\e2e\live.spec.ts:7:1 › canlı: boş kurulum, tanıtım verisi yok, dış istek yok, çevrimdışı açılış
ok 12 [chromium] › tests\e2e\perf.spec.ts:5:1 › üretim derlemesi yükleme metrikleri (1.6s)
ok 13 [firefox] › tests\e2e\core.spec.ts:11:3 › temel finans akışları › ilk kurulumda sahte veri yok; boş durum gösterilir (2.0s)
ok 14 [firefox] › tests\e2e\core.spec.ts:16:3 › temel finans akışları › gider kaydı bakiyeyi düşürür; çift tıklama tek işlem üretir (4.2s)
ok 15 [firefox] › tests\e2e\core.spec.ts:31:3 › temel finans akışları › transfer net varlığı değiştirmez ve gelir/gider sayılmaz (4.1s)
ok 16 [firefox] › tests\e2e\core.spec.ts:48:3 › temel finans akışları › geçersiz tutar kaydı engellenir ve girdi korunur (2.4s)
ok 17 [firefox] › tests\e2e\core.spec.ts:59:3 › temel finans akışları › tutar gizleme ekrandaki tutarları maskeler (2.0s)
ok 18 [firefox] › tests\e2e\core.spec.ts:70:3 › yedekleme › şifreli yedek → silme → geri yükleme; yanlış parola veriyi değiştirmez (6.6s)
ok 19 [firefox] › tests\e2e\core.spec.ts:119:3 › tanıtım verisi ile › ana ekranlar hatasız açılır (10.5s)
ok 20 [firefox] › tests\e2e\core.spec.ts:131:3 › tanıtım verisi ile › kart ödemesi harcamayı ikinci kez gider saymaz (4.2s)
-  21 [firefox] › tests\e2e\core.spec.ts:143:3 › tanıtım verisi ile › çevrimdışı açılış (Service Worker)
ok 22 [firefox] › tests\e2e\core.spec.ts:159:3 › üretim derlemesi › tanıtım rotası ve verisi yok; dış ağ isteği yapılmaz (1.6s)
-  23 [firefox] › tests\e2e\live.spec.ts:7:1 › canlı: boş kurulum, tanıtım verisi yok, dış istek yok, çevrimdışı açılış
-  24 [firefox] › tests\e2e\perf.spec.ts:5:1 › üretim derlemesi yükleme metrikleri
ok 25 [webkit] › tests\e2e\core.spec.ts:11:3 › temel finans akışları › ilk kurulumda sahte veri yok; boş durum gösterilir (1.6s)
ok 26 [webkit] › tests\e2e\core.spec.ts:16:3 › temel finans akışları › gider kaydı bakiyeyi düşürür; çift tıklama tek işlem üretir (6.8s)
ok 27 [webkit] › tests\e2e\core.spec.ts:31:3 › temel finans akışları › transfer net varlığı değiştirmez ve gelir/gider sayılmaz (7.9s)
ok 28 [webkit] › tests\e2e\core.spec.ts:48:3 › temel finans akışları › geçersiz tutar kaydı engellenir ve girdi korunur (3.9s)
ok 29 [webkit] › tests\e2e\core.spec.ts:59:3 › temel finans akışları › tutar gizleme ekrandaki tutarları maskeler (3.5s)
ok 30 [webkit] › tests\e2e\core.spec.ts:70:3 › yedekleme › şifreli yedek → silme → geri yükleme; yanlış parola veriyi değiştirmez (16.8s)
ok 31 [webkit] › tests\e2e\core.spec.ts:119:3 › tanıtım verisi ile › ana ekranlar hatasız açılır (33.7s)
ok 32 [webkit] › tests\e2e\core.spec.ts:131:3 › tanıtım verisi ile › kart ödemesi harcamayı ikinci kez gider saymaz (22.5s)
ok 33 [webkit] › tests\e2e\core.spec.ts:143:3 › tanıtım verisi ile › çevrimdışı açılış (Service Worker) (20.4s)
ok 34 [webkit] › tests\e2e\core.spec.ts:159:3 › üretim derlemesi › tanıtım rotası ve verisi yok; dış ağ isteği yapılmaz (1.5s)
-  35 [webkit] › tests\e2e\live.spec.ts:7:1 › canlı: boş kurulum, tanıtım verisi yok, dış istek yok, çevrimdışı açılış
-  36 [webkit] › tests\e2e\perf.spec.ts:5:1 › üretim derlemesi yükleme metrikleri
```

## Playwright (canlı: https://cep-app.iz-app.workers.dev)
- 3 passed (1.0m)
```
ok 1 [chromium] › tests\e2e\live.spec.ts:7:1 › canlı: boş kurulum, tanıtım verisi yok, dış istek yok, çevrimdışı açılış (25.4s)
ok 2 [firefox] › tests\e2e\live.spec.ts:7:1 › canlı: boş kurulum, tanıtım verisi yok, dış istek yok, çevrimdışı açılış (4.8s)
ok 3 [webkit] › tests\e2e\live.spec.ts:7:1 › canlı: boş kurulum, tanıtım verisi yok, dış istek yok, çevrimdışı açılış (28.0s)
```

Not: Atlanan testler — canlı test yalnızca LIVE_URL ile çalışır; yerel çevrimdışı testi Playwright Firefox'ta atlanır; tarayıcı performans ölçümü yalnızca Chromium'da çalışır.
