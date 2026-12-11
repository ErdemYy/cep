# Yedek Biçimi (`.cepbackup`)

Uygulama: `src/db/backup.ts` · Doğrulama: `src/db/schemas.ts`

## Şifresiz arşiv
ZIP (fflate) içeriği:
- `manifest.json` — `{ format: "cep-backup", formatVersion: 1, appVersion, schemaVersion, createdAt, files: [{ path, size, sha256 }] }`
- `data.json` — tüm tabloların satırları
- `media/<id>.(jpg|webp|png)` — fiş ve avatar görselleri

Her dosyanın boyutu ve SHA-256 özeti manifestte tutulur; geri yüklemede tek bayt değişse yedek reddedilir.

## Şifreli arşiv (varsayılan)
```
"CEPENC1\n" | 4 bayt başlık uzunluğu (big-endian) | başlık JSON | AES-256-GCM şifreli ZIP
başlık = { v: 1, alg: "AES-256-GCM", kdf: "PBKDF2-SHA256", iter: 600000, salt: base64(16 bayt), iv: base64(12 bayt) }
```
- Anahtar türetme: Web Crypto PBKDF2-SHA256, **600.000 yineleme**, her yedekte rastgele 16 bayt tuz.
- Şifreleme: AES-256-GCM, her yedekte benzersiz 12 bayt IV; başlık ek doğrulanmış veri olarak bağlanır.
- Okurken yineleme sayısı 100.000–5.000.000 aralığı dışında ise reddedilir (kötü niyetli dosya ile işlemciyi kilitleme önlemi).
- Dış zarf yalnızca kriptografik parametreleri içerir: **isim, tutar, hesap adı veya tarih yoktur** (e2e testi dosyada hesap adının geçmediğini doğrular).
- Parola hiçbir yerde saklanmaz; en az 10 karakter. Unutulursa yedek açılamaz.

## Geri yükleme güvenliği
1. Dosya boyutu ≤ 300 MB; arşivde en fazla 5.002 kayıt; açılmış toplam ≤ 600 MB (`data.json` ≤ 150 MB, görsel ≤ 15 MB) — ZIP bombasına karşı.
2. Yalnızca izinli yollar (`manifest.json`, `data.json`, `media/<güvenli-ad>.<jpg|webp|png>`); manifestte olmayan veya tekrar eden dosya reddedilir.
3. SHA-256 ve boyut doğrulaması, ardından zod şeması ve her işlemin `validateTransaction` kontrolü.
4. Kullanıcıya özet gösterilir (hesap, işlem sayısı, tarih aralığı, uygulama sürümü) ve onay istenir.
5. Geri yükleme **tek bir Dexie işleminde** yapılır: tablolar temizlenir ve yeni veri yazılır; herhangi bir hata olursa işlem geri alınır, mevcut veri aynen kalır.
6. Cihazdaki PIN kaydı korunur (yedekteki PIN uygulanmaz).
7. Yanlış parola veya bozuk dosya mevcut veride **hiçbir değişiklik yapmaz** (e2e testiyle doğrulanır).

## Sürüm uyumluluğu
`formatVersion` 1 ve `schemaVersion` ≤ uygulamanın şema sürümü kabul edilir. Daha yeni bir uygulamadan alınmış yedek, açık bir mesajla reddedilir.
