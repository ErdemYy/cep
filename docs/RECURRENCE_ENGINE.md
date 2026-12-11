# Tekrar Motoru (`src/domain/recurrence.ts`, `src/domain/schedule.ts`)

- Dönemler: haftalık, aylık, 3 aylık, 6 aylık, yıllık, özel (N gün).
- `occurrenceAt(rule, n)` n'inci tekrarın tarihini **başlangıç tarihinden** hesaplar; böylece ay sonu kısıtlaması birikmez (31 Ocak → 28 Şubat → 31 Mart).
- Tekrarlar otomatik işleme dönüşmez. Kullanıcı bekleyen tekrarı **Onayla** (tutar/tarih değiştirilebilir) veya **Atla** ile işler. Onay, `occurrenceKey` benzersiz indeksiyle tek işlem üretir; iki sekmeden aynı anda onay ikinci kaydı oluşturamaz.
- Abonelikler aynı motoru kullanır; "ödendi" işareti bir gider işlemi oluşturur ve sonraki tarihi ilerletir. Duraklatılan/iptal edilen abonelik planlı olay üretmez.
- `monthlyEquivalent` / `yearlyEquivalent` abonelik özetlerini tahmini olarak verir.
- `plannedEvents` takvim ve "yaklaşan ödemeler" için kart son ödemeleri, taksitler, abonelikler, tekrarlar ve borç vadelerini birleştirir.
