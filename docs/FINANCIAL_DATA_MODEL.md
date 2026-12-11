# Finansal Veri Modeli

IndexedDB veritabanı: `cep`, şema sürümü 1 (`src/db/database.ts`). Türler: `src/domain/types.ts`. Doğrulama şemaları: `src/db/schemas.ts` (zod).

| Tablo | Anahtar / indeksler | İçerik |
|---|---|---|
| `meta` | `&key` | profil, tercihler, PIN kaydı (`lock`), son yedek zamanı |
| `accounts` | `&id, kind, archived, order` | vadesiz, nakit, birikim, yatırım, döviz, **kredi kartı** (kesim günü, son ödeme günü, limit, isteğe bağlı son 4 hane) |
| `transactions` | `&id, date, accountId, toAccountId, kind, categoryId, debtId, installmentPlanId, subscriptionId, recurringRuleId, &occurrenceKey, importBatchId, [accountId+date]` | tüm hareketler |
| `categories` | `&id, kind, archived` | gelir/gider kategorileri |
| `installmentPlans` | `&id, cardId` | taksitli alışveriş planı |
| `subscriptions` | `&id, status, nextDate` | abonelikler (aktif/duraklatıldı/iptal) |
| `recurringRules`, `recurringOccurrences` | `&id`, `&key` | tekrarlayan kurallar ve onaylanan/atlanan tekrarlar |
| `budgets` | `&id, &month` | ay başına tek bütçe |
| `goals`, `goalContributions` | | birikim hedefleri ve ayrılan katkılar |
| `debts` | `&id, direction` | alınan borçlar / verilen alacaklar |
| `assets`, `valuations` | | manuel varlıklar ve değerlemeleri |
| `exchangeRates` | `[from+to], date` | manuel kurlar |
| `statementMeta` | `&key, cardId` | ekstre notları |
| `media` | `&id, kind` | fiş görselleri (EXIF temizlenmiş) ve avatar |

## İşlem türleri
| Tür | Hesap etkisi | İstatistik etkisi |
|---|---|---|
| `income` | hesap +tutar | gelir |
| `expense` | hesap −tutar (kartta borç artar) | gider |
| `refund` | hesap +tutar | gideri azaltır |
| `transfer` | kaynak −, hedef + (kur farklıysa hedef tutarı ayrı) | **nötr** |
| `card_payment` | kaynak −, kart borcu − | **nötr** (gider zaten harcamada sayıldı) |
| `adjustment` | bakiye düzeltmesi ± | nötr |
| `debt_borrow` / `debt_repay` | hesap + / − | nötr |
| `loan_give` / `loan_collect` | hesap − / + | nötr |

## Asla saklanmayanlar
Banka şifresi, SMS kodu, CVV, kart PIN'i, tam kart numarası, manyetik şerit verisi, ödeme belirteci. Kart için yalnızca isteğe bağlı **son 4 hane** tutulur.

## Kimlikler
Kimlikler istemci tarafında üretilir (`src/lib/id.ts`) ve form açılırken önceden ayrılır; böylece çift tıklama veya yeniden deneme ikinci bir kayıt üretmez (aynı kimlik ikinci kez eklenemez).
