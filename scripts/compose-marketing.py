"""Pazarlama afişleri (docs/marketing/{en,tr}/*.webp) ve hero görseli.

Tüm ekranlar gerçek Cep arayüzünden, sentetik tanıtım verisiyle alınmış kanıt görüntüleridir
(docs/reports/evidence/final-release). Cihaz çerçeveleri markasız ve sadedir: belirli bir telefon modeli,
sahte durum çubuğu, banka veya kart ağı logosu kullanılmaz.
Çalıştırma: python scripts/compose-marketing.py
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os, subprocess

EV = 'docs/reports/evidence/final-release'
NM = 'node_modules/@expo-google-fonts'
DISPLAY = f'{NM}/plus-jakarta-sans/700Bold/PlusJakartaSans_700Bold.ttf'
DISPLAY_X = f'{NM}/plus-jakarta-sans/800ExtraBold/PlusJakartaSans_800ExtraBold.ttf'
BODY = f'{NM}/inter/400Regular/Inter_400Regular.ttf'
MED = f'{NM}/inter/500Medium/Inter_500Medium.ttf'
SEMI = f'{NM}/inter/600SemiBold/Inter_600SemiBold.ttf'
if not os.path.exists(DISPLAY_X): DISPLAY_X = DISPLAY
W, H = 2400, 1350

THEMES = {
    'light': dict(top=(246, 249, 246), bottom=(220, 233, 224), glow1=(120, 200, 150, 90), glow2=(60, 140, 95, 55),
                  title=(16, 40, 28), body=(72, 92, 80), pill_bg=(20, 61, 42), pill_fg=(236, 248, 240), check=(31, 122, 77), foot=(110, 128, 118)),
    'dark': dict(top=(22, 36, 29), bottom=(8, 14, 11), glow1=(90, 200, 130, 70), glow2=(40, 120, 80, 60),
                 title=(240, 247, 242), body=(170, 190, 178), pill_bg=(160, 233, 178), pill_fg=(14, 40, 26), check=(160, 233, 178), foot=(120, 140, 128)),
}

def font(p, s): return ImageFont.truetype(p, s)
def shot(n): return Image.open(os.path.join(EV, n)).convert('RGB')

def background(theme):
    t = THEMES[theme]
    bg = Image.new('RGBA', (W, H))
    d = ImageDraw.Draw(bg)
    for y in range(H):
        k = y / H
        d.line([(0, y), (W, y)], fill=tuple(round(t['top'][i] + (t['bottom'][i] - t['top'][i]) * k) for i in range(3)) + (255,))
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
    g.ellipse((1300, -500, 2700, 900), fill=t['glow1'])
    g.ellipse((-500, 700, 900, 1900), fill=t['glow2'])
    bg.alpha_composite(glow.filter(ImageFilter.GaussianBlur(160)))
    # ince nokta ızgarası
    dots = Image.new('RGBA', (W, H), (0, 0, 0, 0)); dd = ImageDraw.Draw(dots)
    c = (255, 255, 255, 10) if theme == 'dark' else (20, 61, 42, 12)
    for x in range(0, W, 48):
        for y in range(0, H, 48): dd.ellipse((x, y, x + 3, y + 3), fill=c)
    bg.alpha_composite(dots)
    return bg

def rounded_mask(size, r):
    m = Image.new('L', size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), r, fill=255); return m

def shadow(canvas, box, r, strength=110, blur=40, dy=36):
    x0, y0, x1, y1 = box
    pad = blur * 3
    sh = Image.new('RGBA', (x1 - x0 + pad * 2, y1 - y0 + pad * 2), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((pad, pad + dy, pad + x1 - x0, pad + dy + y1 - y0), r, fill=(6, 20, 12, strength))
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(blur)), (x0 - pad, y0 - pad))

def phone(canvas, img, x, y, w):
    """Markasız telefon çerçevesi: koyu kenarlık + yuvarlatılmış ekran. Çentik/durum çubuğu yok."""
    bez = round(w * 0.035)
    sw = w - 2 * bez
    scr = img.resize((sw, round(img.height * sw / img.width)), Image.LANCZOS)
    h = scr.height + 2 * bez
    R = round(w * 0.13)
    shadow(canvas, (x, y, x + w, y + h), R)
    body = Image.new('RGBA', (w, h), (12, 16, 14, 255))
    ImageDraw.Draw(body).rounded_rectangle((1, 1, w - 2, h - 2), R - 1, outline=(70, 82, 75, 255), width=2)
    body.putalpha(rounded_mask((w, h), R))
    canvas.alpha_composite(body, (x, y))
    s = scr.convert('RGBA'); s.putalpha(rounded_mask(s.size, R - bez))
    canvas.alpha_composite(s, (x + bez, y + bez))
    return h

def tablet(canvas, img, x, y, w):
    bez = round(w * 0.025)
    sw = w - 2 * bez
    scr = img.resize((sw, round(img.height * sw / img.width)), Image.LANCZOS)
    h = scr.height + 2 * bez
    R = round(w * 0.045)
    shadow(canvas, (x, y, x + w, y + h), R)
    body = Image.new('RGBA', (w, h), (12, 16, 14, 255)); body.putalpha(rounded_mask((w, h), R))
    canvas.alpha_composite(body, (x, y))
    s = scr.convert('RGBA'); s.putalpha(rounded_mask(s.size, R - bez))
    canvas.alpha_composite(s, (x + bez, y + bez))
    return h

def browser(canvas, img, x, y, w, url='cep-app.iz-app.workers.dev'):
    bar = round(w * 0.035)
    scr = img.resize((w, round(img.height * w / img.width)), Image.LANCZOS)
    h = scr.height + bar
    R = 22
    shadow(canvas, (x, y, x + w, y + h), R)
    win = Image.new('RGBA', (w, h), (236, 240, 237, 255)); d = ImageDraw.Draw(win)
    pw = round(w * 0.36); px = (w - pw) // 2; py = round(bar * 0.2)
    d.rounded_rectangle((px, py, px + pw, bar - py), (bar - 2 * py) // 2, fill=(255, 255, 255, 255))
    f = font(MED, round(bar * 0.38))
    tw = d.textlength('🔒 ' + url, font=f) if False else d.textlength(url, font=f)
    d.text((px + (pw - tw) / 2, bar / 2), url, font=f, fill=(90, 104, 96), anchor='lm')
    win.paste(scr, (0, bar))
    win.putalpha(rounded_mask((w, h), R))
    canvas.alpha_composite(win, (x, y))
    return h

def text_block(canvas, theme, x, y, eyebrow, title, sub, bullets, maxw=980, title_size=88):
    t = THEMES[theme]; d = ImageDraw.Draw(canvas)
    if eyebrow:
        f = font(SEMI, 26); tw = d.textlength(eyebrow.upper(), font=f)
        d.rounded_rectangle((x, y, x + tw + 44, y + 52), 26, fill=t['pill_bg'])
        d.text((x + 22, y + 26), eyebrow.upper(), font=f, fill=t['pill_fg'], anchor='lm')
        y += 92
    # Başlık en fazla açık satır sayısı kadar (en az 2) satıra sığana kadar küçültülür; yalnız kalan kelime olmaz.
    max_lines = max(2, title.count('\n') + 1)
    while True:
        ft = font(DISPLAY_X, title_size)
        lines = wrap(d, title, ft, maxw)
        # Elle bölünmüş satırlar (\n) yalnız kelime sayılmaz; yalnızca otomatik kaydırma kontrol edilir.
        orphan = len(lines) > title.count('\n') + 1 and len(lines[-1].split()) == 1
        if (len(lines) <= max_lines and not orphan) or title_size <= 60: break
        title_size -= 4
    for line in lines:
        d.text((x, y), line, font=ft, fill=t['title']); y += round(title_size * 1.12)
    y += round(title_size * 0.42)
    fs = font(BODY, 36)
    for line in wrap(d, sub, fs, maxw):
        d.text((x, y), line, font=fs, fill=t['body']); y += 50
    y += 34
    fb = font(MED, 32)
    for b in bullets:
        d.ellipse((x, y + 4, x + 34, y + 38), fill=t['check'])
        cx, cy = x + 17, y + 21
        d.line([(cx - 8, cy), (cx - 2, cy + 6), (cx + 9, cy - 6)], fill=t['pill_fg'] if theme == 'light' else (14, 40, 26), width=4)
        d.text((x + 54, y), b, font=fb, fill=t['title']); y += 58
    return y

def wrap(d, text, f, maxw):
    out, cur = [], ''
    for part in text.split('\n'):
        cur = ''
        for w_ in part.split(' '):
            trial = (cur + ' ' + w_).strip()
            if d.textlength(trial, font=f) <= maxw: cur = trial
            else: out.append(cur); cur = w_
        out.append(cur)
    return out

def footnote(canvas, theme, text):
    d = ImageDraw.Draw(canvas)
    d.text((140, H - 70), text, font=font(BODY, 24), fill=THEMES[theme]['foot'])

def logo(dark):
    p = f'.work/logo-{"dark" if dark else "light"}-m.png'
    src = f'public/brand/cep-logo{"-dark" if dark else ""}.svg'
    if not os.path.exists(p):
        subprocess.run(['node', '-e', f"require('sharp')('{src}',{{density:600}}).resize({{height:96}}).png().toFile('{p}')"], check=True)
    return Image.open(p).convert('RGBA')

def three_phones(c, a, b, cc, x0=1340):
    # arka sol, ön orta, arka sağ
    phone(c, shot(a), x0, 250, 330)
    phone(c, shot(cc), x0 + 640, 250, 330)
    phone(c, shot(b), x0 + 280, 130, 400)

COPY = {
    'en': {
        'foot': 'Real app screens · synthetic demo data · captured in browser emulation',
        'hero': ('Your money,\nyour control.', 'A private, local-first personal finance app. No account, no server, no tracking: your records never leave your device.',
                 ['Accounts, cards, installments & subscriptions', 'Budgets, goals and clear analytics', 'Encrypted backups · works offline']),
        'overview': ('Everything at a glance', 'Your whole financial picture, at a glance.', 'Net worth, monthly income and spending, upcoming payments and recent activity on one calm screen, in light or dark.',
                     ['Net worth across all accounts', 'This month vs. last month, day by day', 'Upcoming card and subscription dates']),
        'cards': ('Credit cards', 'Cards, statements and installments.', 'Track statement cycles, due dates and limit usage. A card purchase is counted once and a card payment is never counted again.',
                  ['Statement status: due, partial, paid, overdue', 'Installment plans that add up to the cent', 'No card numbers, no CVV, ever']),
        'budget': ('Budgets & goals', 'Stay on budget. Reach your goals.', 'Monthly budgets with category limits, savings goals with realistic finish dates and subscriptions under control.',
                   ['Category limits with live progress', 'Goals as earmarks, never double-counted', '35 subscription templates, your own amounts']),
        'analytics': ('Analytics', 'See where your money goes.', 'Category breakdowns, cumulative spending, six-month trends and net-worth history, plus plain-language insights from your own data.',
                      ['Week, month and year views', 'Fair, equal-day comparisons', 'Income, expense and cash-flow views']),
        'privacy': ('Privacy first', 'No account. No server.\nYour data stays with you.', 'Everything lives in your browser. Back up with AES-256-GCM encryption and restore atomically, or hide amounts with one tap.',
                    ['Encrypted .cepbackup files', 'Works fully offline', 'No ads, analytics or trackers']),
        'devices': ('Every screen', 'Phone, tablet, desktop.', 'Install Cep from the browser on iPhone, iPad, Android or your computer. One app that adapts to every screen.',
                    ['Installable PWA, no app store', 'Sidebar layout on large screens', 'Free to use at cep-app.iz-app.workers.dev']),
    },
    'tr': {
        'foot': 'Gerçek uygulama ekranları · sentetik tanıtım verisi · tarayıcı emülasyonuyla alındı',
        'hero': ('Paran senin\nkontrolünde.', 'Gizlilik öncelikli, yerel çalışan kişisel finans uygulaması. Hesap yok, sunucu yok, takip yok: kayıtların cihazından çıkmaz.',
                 ['Hesaplar, kartlar, taksitler, abonelikler', 'Bütçe, hedefler ve anlaşılır analizler', 'Şifreli yedek · çevrimdışı çalışır']),
        'overview': ('Tek bakışta', 'Bütün finansın tek ekranda.', 'Net varlık, bu ayki gelir ve gider, yaklaşan ödemeler ve son işlemler: açık ya da koyu temada, sade bir ekranda.',
                     ['Tüm hesaplarda net varlık', 'Bu ay ile geçen ay, gün gün', 'Kart ve abonelik tarihleri önünde']),
        'cards': ('Kredi kartları', 'Kartlar, ekstreler, taksitler.', 'Ekstre dönemini, son ödeme tarihini ve limit kullanımını izle. Kart harcaması bir kez sayılır; kart ödemesi asla ikinci kez gider yazılmaz.',
                  ['Ekstre durumu: bekliyor, kısmi, ödendi', 'Kuruşu kuruşuna doğru taksit planı', 'Kart numarası ve CVV asla istenmez']),
        'budget': ('Bütçe ve hedefler', 'Bütçende kal. Hedefine ulaş.', 'Kategori limitli aylık bütçe, gerçekçi bitiş tarihli birikim hedefleri ve kontrol altındaki abonelikler.',
                   ['Canlı ilerleyen kategori limitleri', 'Hedefler net varlıkta iki kez sayılmaz', '35 abonelik şablonu, tutar senin']),
        'analytics': ('Analiz', 'Paranın nereye gittiğini gör.', 'Kategori dağılımı, birikimli harcama, altı aylık eğilim ve net varlık geçmişi; üstelik kendi verinden çıkan sade gözlemler.',
                      ['Hafta, ay ve yıl görünümü', 'Eşit gün sayısıyla adil karşılaştırma', 'Gelir, gider ve nakit akışı']),
        'privacy': ('Önce gizlilik', 'Hesap yok. Sunucu yok.\nVerin sende kalır.', 'Her şey tarayıcında durur. AES-256-GCM ile şifreli yedek al, tek adımda geri yükle; tutarları tek dokunuşla gizle.',
                    ['Şifreli .cepbackup dosyaları', 'Tamamen çevrimdışı çalışır', 'Reklam, analitik ve takip yok']),
        'devices': ('Her ekranda', 'Telefonda, tablette, masaüstünde.', 'Cep\'i iPhone, iPad, Android veya bilgisayarında tarayıcıdan kur. Her ekrana uyum sağlayan tek uygulama.',
                    ['Mağaza gerektirmeyen PWA kurulumu', 'Büyük ekranda kenar çubuğu', 'Ücretsiz: cep-app.iz-app.workers.dev']),
    },
}

def build(lang):
    out = f'docs/marketing/{lang}'; os.makedirs(out, exist_ok=True)
    C = COPY[lang]

    # Hero
    c = background('light')
    c.alpha_composite(logo(False), (140, 110))
    title, sub, bullets = C['hero']
    text_block(c, 'light', 140, 330, None, title, sub, bullets, maxw=1020, title_size=104)
    phone(c, shot('analytics-light.png'), 1300, 330, 330)
    phone(c, shot('dashboard-dark.png'), 1990, 330, 330)
    phone(c, shot('dashboard-light.png'), 1600, 190, 410)
    footnote(c, 'light', C['foot'])
    c.convert('RGB').save(f'{out}/hero.webp', quality=90, method=6)

    specs = [
        ('overview', 'light', ('dashboard-light.png', 'dashboard-dark.png', 'transaction-history.png')),
        ('cards', 'dark', ('credit-cards.png', 'credit-card-detail.png', 'installments.png')),
        ('budget', 'light', ('budget-light.png', 'savings-goals.png', 'subscriptions.png')),
        ('analytics', 'dark', ('analytics-dark.png', 'accounts-dark.png', 'budget-dark.png')),
        ('privacy', 'dark', ('privacy-mode.png', 'encrypted-backup.png', 'data-management.png')),
    ]
    for i, (key, theme, (a, center, b)) in enumerate(specs, 1):
        c = background(theme)
        eyebrow, title, sub, bullets = C[key]
        th = text_block(background(theme), theme, 140, 0, eyebrow, title, sub, bullets, maxw=1040)
        text_block(c, theme, 140, max(120, (H - th) // 2 - 30), eyebrow, title, sub, bullets, maxw=1040)
        phone(c, shot(a), 1340, 330, 330)
        phone(c, shot(b), 1980, 330, 330)
        phone(c, shot(center), 1620, 200, 400)
        footnote(c, theme, C['foot'])
        c.convert('RGB').save(f'{out}/{i:02d}-{key}.webp', quality=90, method=6)

    # Cihazlar
    c = background('light')
    eyebrow, title, sub, bullets = C['devices']
    th = text_block(background('light'), 'light', 140, 0, eyebrow, title, sub, bullets, maxw=900, title_size=80)
    text_block(c, 'light', 140, max(120, (H - th) // 2 - 30), eyebrow, title, sub, bullets, maxw=900, title_size=80)
    browser(c, shot('desktop-light.png'), 1110, 170, 1160)
    tablet(c, shot('ipad-landscape.png'), 1060, 640, 760)
    phone(c, shot('android-phone.png'), 1930, 560, 300)
    footnote(c, 'light', C['foot'])
    c.convert('RGB').save(f'{out}/06-devices.webp', quality=90, method=6)

for lang in COPY: build(lang)
print('ok')
