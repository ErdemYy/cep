# GitHub Yayın Hazırlığı

**Bu görev kapsamında GitHub'a hiçbir şey yüklenmedi.** Depo oluşturma, giriş, uzak depo ekleme, commit, tag, push, PR ve Release **yapılmadı**. Yerel klasörde yalnızca `git init` yapıldı; commit yok.

## Kullanıcının yapacağı adımlar (onay verdiğinde)
1. Lisansı seç (öneri: MIT) ve `LICENSE` dosyasını ekle.
2. `References/` klasörünü ve karşılaştırma görsellerini herkese açık depoya koyup koymayacağına karar ver (üçüncü taraf marka logoları içeren yapay zekâ görselleri). Koymayacaksan `.gitignore`'a ekle.
3. Git kimliğini kendin ayarla:
   ```powershell
   git config user.name "Adın"
   ```
   ```powershell
   git config user.email "e-posta@ornek.com"
   ```
4. Dosyaları gözden geçir:
   ```powershell
   git status
   ```
5. İlk commit ve etiket:
   ```powershell
   git add .
   ```
   ```powershell
   git commit -m "Cep v1.0.0"
   ```
   ```powershell
   git tag v1.0.0
   ```
6. GitHub'da depo oluştur, uzak depoyu ekle ve gönder.
7. `.github/workflows/ci.yml` eklenirse ilk çalıştırma sonucunu kontrol et. **CI bu projede hiç çalıştırılmadı.**

## Depoya girmemesi gerekenler (`.gitignore` ile korunuyor)
`node_modules/`, `dist/`, `.work/` (tanıtım derlemesi, ara görüntüler), `.wrangler/`, `.env*`, `*.cepbackup`, `test-results/`, `playwright-report/`, `graphify-out/cache/`.

## Yayın notu taslağı
CHANGELOG.md içindeki v1.0.0 bölümü kullanılabilir. Canlı adres: https://cep-app.iz-app.workers.dev

## Yayın durumu (2026-12-11)

- Kullanıcının açık talebiyle herkese açık depo oluşturuldu: https://github.com/ErdemYy/cep
- Commit kimliği GitHub noreply adresidir; kişisel e-posta depoda yoktur.
- `References/` ve `reference-comparison-*.png` (üçüncü taraf logoları içerir) `.gitignore` ile dışarıda tutuldu.
- Lisans henüz seçilmedi (öneri: MIT). Seçilene kadar tüm hakları saklıdır.
- `.github/workflows/ci.yml` ilk push'ta çalıştı: ilk çalıştırma (48812544729) Chromium yedek geri yükleme testinde yönlendirme yarışı nedeniyle başarısız oldu; uygulama kodunda düzeltildi. Düzeltmeden sonraki çalıştırma (48817862474) başarılı oldu: lint, birim testleri, iki derleme ve üç motorda e2e testleri geçti.
- GitHub Release ve etiket oluşturulmadı.
