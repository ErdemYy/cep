# İstatistik Motoru (`src/domain/statistics.ts`)

- `flowSummary`: aralık içi gelir, gider, net akış (yalnızca gerçekleşmiş işlemler).
- `categoryBreakdown`: kategori payları (pozitif toplamlar). Analiz ekranındaki halka grafik küçük payları "Diğer" altında toplar; yüzdeler aynı toplam tabanından hesaplanır.
- `dailySeries` / `cumulative`: günlük ve birikimli seriler.
- `monthlyComparison`: son N ayın gelir/gider karşılaştırması.
- **Eşit gün karşılaştırması:** "Bu ay geçen aya göre" oranı, geçen ayın aynı gün sayısıyla kıyaslanır (ayın 10'unda, geçen ayın ilk 10 günüyle).
- `netWorth` / `netWorthHistory`: ay sonu net varlık serisi; varlık değerlemeleri yalnızca kendi tarihinden itibaren dahil edilir.
- `insights`: yalnızca ölçülen veriden türetilen kısa Türkçe gözlemler (ör. en çok artan kategori); tavsiye veya tahmin içermez.

Performans (Node, 5 tekrar ortalaması, `docs/reports/evidence/final-release/performance.json`): 10.000 işlemde bakiye hesaplama 1,46 ms, net varlık 0,66 ms, 12 aylık karşılaştırma 3,23 ms (2026-12-10 ölçümü; değerler makineye göre değişir).
