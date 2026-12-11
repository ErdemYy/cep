# Para Birimi İşleme

- Desteklenen: **TRY** (varsayılan ana para birimi), USD, EUR, GBP.
- Kurlar **yalnızca kullanıcı tarafından elle** girilir (`/kurlar`). Cep hiçbir kur servisine bağlanmaz.
- Her hesap ve işlem kendi para biriminde saklanır; dönüşüm yalnızca özet ve net varlık gösteriminde yapılır (`convertMinor`, `convertedTotal`).
- Kur eksikse ilgili tutar toplama katılmaz ve ekranda "kur eksik" uyarısı gösterilir; sessizce 1:1 varsayılmaz.
- Dövizli transferde kaynak ve hedef tutarları ayrı girilir; aradaki fark kur farkı denge satırıyla dengelenir.
- Kur geçmişi tarihli tutulur; en güncel kur kullanılır.
