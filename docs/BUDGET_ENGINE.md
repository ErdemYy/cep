# Bütçe Motoru (`budgetStatus` — `src/domain/statistics.ts`)

- Her ay için en fazla bir bütçe (`budgets.&month` benzersiz indeksi). İsteğe bağlı genel limit ve kategori limitleri tutulur.
- Gerçekleşen harcama yalnızca gider akışıdır (`expense`, iadeler düşülerek); transfer ve kart ödemesi bütçeyi etkilemez.
- Her satır için harcanan, kalan ve yüzde hesaplanır; %100'ü aşan çubuklar "aşım" rengiyle gösterilir. İade ağırlıklı kategori sıfırın altına inmez.
- Kategori limitleri toplamı genel limiti aşarsa `categoryLimitsExceedTotal` uyarısı gösterilir.
- Kuru eksik dövizli işlemler toplama katılmaz, `unconverted` sayısı olarak bildirilir.
- Önceki ayın bütçesi tek dokunuşla kopyalanabilir.
- Planlanan gelir bir tahmindir; gerçekleşmiş gelir sayılmaz.
