"""docs/showcase görselleri — yalnızca gerçek arayüz ekran görüntülerinden (sentetik veri) üretilir.
Çerçeve, sahte durum çubuğu veya referans görsel kullanılmaz."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os, subprocess
EV = 'docs/reports/evidence/final-release'; OUT = 'docs/showcase'; os.makedirs(OUT, exist_ok=True)
F = 'src/assets/fonts/Inter_600SemiBold.ttf'; R = 'src/assets/fonts/Inter_400Regular.ttf'
def font(p, s): return ImageFont.truetype(p, s)
def load(n): return Image.open(os.path.join(EV, n)).convert('RGB')

def rounded(im, r):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, im.width - 1, im.height - 1), r, fill=255)
    out = im.convert('RGBA'); out.putalpha(m); return out

def card(c, im, xy, w, radius=36, shadow=True):
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im = rounded(im, radius)
    if shadow:
        sh = Image.new('RGBA', (im.width + 120, im.height + 120), (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle((60, 75, 60 + im.width, 75 + im.height), radius, fill=(10, 30, 20, 90))
        sh = sh.filter(ImageFilter.GaussianBlur(28)); c.alpha_composite(sh, (xy[0] - 60, xy[1] - 60))
    c.alpha_composite(im, xy)
    return im.size

def gradient(W, H, a, b):
    g = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(g)
    for y in range(H):
        t = y / H; d.line([(0, y), (W, y)], fill=tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,))
    return g

def logo(dark):
    p = f'.work/logo-{"dark" if dark else "light"}.png'
    src = f'public/brand/cep-logo{"-dark" if dark else ""}.svg'
    if not os.path.exists(p):
        subprocess.run(['node', '-e', f"const s=require('sharp');s('{src}',{{density:600}}).resize({{height:140}}).png().toFile('{p}')"], check=True)
    return Image.open(p).convert('RGBA')

# ---------- Hero
W, H = 2400, 1350
c = gradient(W, H, (240, 245, 241), (214, 228, 219))
d = ImageDraw.Draw(c)
# koyu yarı (sağ diyagonal)
dark = gradient(W, H, (20, 32, 26), (8, 14, 11))
mask = Image.new('L', (W, H), 0); ImageDraw.Draw(mask).polygon([(1750, 0), (W, 0), (W, H), (1350, H)], fill=255)
c.paste(dark, (0, 0), mask)
# yumuşak ışık halkaları
glow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); gd = ImageDraw.Draw(glow)
gd.ellipse((1500, -300, 2500, 700), fill=(60, 170, 110, 60)); gd.ellipse((-300, 800, 700, 1700), fill=(40, 120, 80, 40))
c.alpha_composite(glow.filter(ImageFilter.GaussianBlur(120)))
lg = logo(False); c.alpha_composite(lg, (110, 120))
d.text((110, 300), 'Paran senin kontrolünde.', font=font(F, 66), fill=(18, 36, 27))
d.text((112, 400), 'Your money, your control.', font=font(R, 36), fill=(70, 92, 80))
for i, t in enumerate(['Yerel öncelikli · hesap yok · sunucu yok', 'Kartlar, taksitler, abonelikler, bütçe, hedefler', 'AES-256-GCM şifreli yedek · çevrimdışı PWA']):
    d.ellipse((114, 500 + i * 56, 128, 514 + i * 56), fill=(31, 122, 77))
    d.text((146, 490 + i * 56), t, font=font(R, 30), fill=(40, 58, 48))
d.text((112, 1250), 'Gerçek uygulama ekranları · sentetik tanıtım verisi · tarayıcı emülasyonu', font=font(R, 22), fill=(100, 118, 108))
card(c, load('analytics-light.png'), (1010, 300), 330)
card(c, load('dashboard-light.png'), (1300, 170), 390)
card(c, load('dashboard-dark.png'), (1660, 250), 390)
card(c, load('budget-dark.png'), (2010, 380), 330)
c.convert('RGB').save(f'{OUT}/hero.webp', quality=88, method=6)

# ---------- Tekli ekranlar
def single(name, out, dark=False, title=None, wide=False):
    src = load(name)
    if wide:
        W, H = 1800, round(1800 * src.height / src.width) + 160
    else:
        W, H = 1200, 1500
    bg = gradient(W, H, (20, 32, 26), (8, 14, 11)) if dark else gradient(W, H, (242, 246, 243), (220, 232, 224))
    dd = ImageDraw.Draw(bg)
    if title: dd.text((70, 50), title, font=font(F, 40), fill=(230, 238, 233) if dark else (18, 36, 27))
    if wide: card(bg, src, (70, 130), W - 140, radius=18)
    else: card(bg, src, ((W - 560) // 2, 150), 560)
    bg.convert('RGB').save(f'{OUT}/{out}', quality=88, method=6)

single('dashboard-light.png', 'light-dashboard.webp', False, 'Ana sayfa · açık tema')
single('dashboard-dark.png', 'dark-dashboard.webp', True, 'Ana sayfa · koyu tema')
single('analytics-light.png', 'analytics.webp', False, 'Analiz')
single('accounts-light.png', 'accounts.webp', False, 'Hesaplar')
single('credit-card-detail.png', 'credit-cards.webp', False, 'Kredi kartı ve ekstre')
single('transaction-history.png', 'transactions.webp', False, 'İşlem geçmişi')
single('subscriptions.png', 'subscriptions.webp', False, 'Abonelikler')
single('budget-light.png', 'budgets.webp', False, 'Bütçe')
single('savings-goals.png', 'savings-goals.webp', False, 'Birikim hedefleri')
single('finance-calendar.png', 'finance-calendar.webp', False, 'Finans takvimi')
single('ipad-landscape.png', 'ipad.webp', True, 'iPad yatay · tarayıcı emülasyonu (fiziksel cihaz değil)', wide=True)
single('android-phone.png', 'android.webp', False, 'Android telefon · tarayıcı emülasyonu (fiziksel cihaz değil)')
single('desktop-light.png', 'desktop.webp', False, 'Masaüstü · 1440×900', wide=True)
Image.open('public/brand/icon-512.png').save(f'{OUT}/app-icon.png', optimize=True)
print('ok')
