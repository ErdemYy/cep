# Kredi Kartı Motoru (`src/domain/cards.ts`)

- Kart, hesap kesim günü (1–31) ve son ödeme günü ile tanımlanır. Ayda olmayan günler ayın son gününe kısılır (ör. 31 → Şubat 28/29).
- `cycleFor(card, date)` bir tarihin ait olduğu dönemi verir: önceki kesimden sonraki gün → kesim günü; son ödeme tarihi kesimden sonraki ilk son ödeme günüdür.
- `statementSummary` bir dönem için: dönem harcaması, iadeler, dönem içi ödemeler, ekstre borcu, durum (`open` Henüz kesilmedi, `due` Ödeme bekliyor, `partial` Kısmen ödendi, `paid` Ödendi, `overdue` Gecikmiş).
- `cardOverview`: güncel borç, kullanılabilir limit, kullanım oranı, kalan taksit yükümlülüğü.
- Kurallar:
  - Kart harcaması kart borcunu artırır ve gider olarak bir kez sayılır.
  - Kart ödemesi (`card_payment`) kaynak hesabı azaltır, kart borcunu azaltır; gider değildir.
  - Açılış borcu hiçbir dönemin harcaması sayılmaz.
  - Gelecek tarihli taksitler bugünkü borca dahil değildir; "kalan taksit yükümlülüğü" olarak ayrı gösterilir.
- Cep bir ödeme uygulaması değildir: "Ödeme Kaydet" yalnızca kullanıcının bankasında yaptığı ödemeyi kayda geçirir.

Testler: `tests/unit/ledger.test.ts` (kart bölümü).
