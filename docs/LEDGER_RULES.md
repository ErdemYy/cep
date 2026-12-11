# Kayıt Kuralları (`src/domain/ledger.ts`)

1. Her işlem türünün etkisi **tek bir yerde** tanımlanır: `journal` (dengeli yevmiye), `postings` (gerçek hesaplara düşen hareketler), `flow` (gelir/gider istatistiğine katkı).
2. `journal` her para biriminde toplamı sıfır olan satırlar üretir; dövizli transferde her para birimi için ayrı denge satırı eklenir.
3. Bakiye = açılış bakiyesi + `postings` toplamı. Gelecek tarihli işlemler (`isRealized` = false) bugünkü bakiyeye girmez.
4. Yalnızca `income`, `expense`, `refund` istatistiği etkiler. Transfer, kart ödemesi, borç ve alacak hareketleri **nötrdür**.
5. Kredi kartı bir yükümlülük hesabıdır: kart harcaması gider olarak **bir kez** sayılır; kart ödemesi ikinci kez gider sayılmaz.
6. Birikim hedefleri bir **ayrılmış tutar** (earmark) kaydıdır; hesaptan para çıkarmaz, net varlığa ikinci kez eklenmez.
7. Net varlık = hesaplar + manuel varlıklar (değerleme tarihi ≤ bugün) + alacaklar − kart borçları − alınan borçlar. Farklı para birimleri manuel kurlarla ana para birimine çevrilir; kuru eksik tutarlar ayrıca uyarılır.
8. `validateTransaction` her yazmadan önce çalışır: tutar > 0, tarih geçerli, hesaplar mevcut ve arşivli değil, transferde kaynak ≠ hedef, kart ödemesinin hedefi kart olmalı vb.

Testler: `tests/unit/ledger.test.ts`, e2e: transfer ve kart ödemesi senaryoları.
