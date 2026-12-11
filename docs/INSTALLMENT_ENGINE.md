# Taksit Motoru (`src/domain/installments.ts`)

- Taksitli alışveriş bir **plan**dır; kendisi işlem değildir. Plan, kart üzerinde her ay bir `expense` işlemi üretir (kimlik: `${planId}-${i}`).
- Gider yalnızca taksit işlemleri üzerinden sayılır; aynı alışveriş hem toplam hem taksit olarak iki kez yazılmaz.
- `installmentSchedule`: taksitlerin toplamı daima orijinal tutara eşittir; kalan kuruşlar ilk taksitlere dağıtılır.
- Taksit tarihleri ilk taksit tarihinden itibaren aylık ilerler; ay sonu kısıtlaması uygulanır.
- Plan düzenlenince eski taksit işlemleri silinip yenileri aynı Dexie işleminde atomik olarak yazılır.
- `installmentProgress`: yansıyan taksit sayısı, kalan tutar, sonraki taksit tarihi.
