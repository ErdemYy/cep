"""Kanıt kompozisyonları: referans karşılaştırması ve uygulama simgesi.
Referans dosyaları yalnızca okunur; değiştirilmez. Sağ taraftaki tüm görüntüler gerçek uygulamadan alınmıştır."""
from PIL import Image, ImageDraw, ImageFont
import sys, os
EV = 'docs/reports/evidence/final-release'
F = 'src/assets/fonts/Inter_600SemiBold.ttf'; R = 'src/assets/fonts/Inter_400Regular.ttf'
def font(p, s): return ImageFont.truetype(p, s)
REF = sorted(os.listdir('References'))

def fit(im, w, h):
    im = im.convert('RGB'); r = min(w / im.width, h / im.height)
    return im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)

def compare(ref_name, shots, out, dark):
    bg = (16, 20, 18) if dark else (244, 246, 243); fg = (236, 240, 237) if dark else (22, 28, 24)
    mut = (150, 160, 154) if dark else (96, 106, 100)
    W, H = 2400, 1500
    c = Image.new('RGB', (W, H), bg); d = ImageDraw.Draw(c)
    d.text((60, 44), 'Referans konsept ile gerçek uygulama karşılaştırması', font=font(F, 40), fill=fg)
    d.text((60, 100), ('Koyu tema' if dark else 'Açık tema') + ' · Sol: References klasöründeki yapay zekâ üretimi konsept görseli (ürün değildir) · Sağ: Cep v1.0.0 gerçek arayüzü, sentetik tanıtım verisi, Playwright emülasyonu (390×844)', font=font(R, 22), fill=mut)
    ref = fit(Image.open(os.path.join('References', ref_name)), 1000, 1250)
    c.paste(ref, (60, 170))
    d.rectangle((60, 170, 60 + ref.width, 170 + 44), fill=(180, 40, 40))
    d.text((76, 178), 'REFERANS KONSEPT — ÜRÜN EKRANI DEĞİL', font=font(F, 22), fill=(255, 255, 255))
    x0, y0 = 1120, 170; cw, ch = 300, 650
    for i, p in enumerate(shots):
        im = fit(Image.open(p), cw, ch)
        x = x0 + (i % 4) * (cw + 20); y = y0
        c.paste(im, (x, y)); d.rectangle((x - 1, y - 1, x + im.width, y + im.height), outline=mut)
    d.rectangle((x0, y0 + ch + 20, x0 + 4 * cw + 60, y0 + ch + 64), fill=(26, 107, 69))
    d.text((x0 + 16, y0 + ch + 28), 'GERÇEK UYGULAMA — Cep v1.0.0 (sentetik veri)', font=font(F, 22), fill=(255, 255, 255))
    notes = [
        'Bilinçli farklar:',
        '• Telefon çerçevesi ve sahte iOS durum çubuğu yok; gerçek tarayıcı görüntüsü.',
        '• Banka/kart ağı/marka logoları kullanılmadı (referanstaki Mastercard, Netflix, Spotify vb.).',
        '• "Para Gönder / QR ile Öde" gibi sahte ödeme işlevleri yok; yalnızca kayıt tutulur.',
        '• Abonelik şablonlarında fiyat yok; tutarlar kullanıcıya aittir.',
        '• Yazı tipi, renk ve kart dili referanstan esinlenildi; yerleşim erişilebilirlik için uyarlandı.',
    ]
    for j, t in enumerate(notes):
        d.text((x0, y0 + ch + 100 + j * 40), t, font=font(F if j == 0 else R, 24), fill=fg if j == 0 else mut)
    c.save(os.path.join(EV, out), optimize=True)

compare(REF[0], [f'{EV}/dashboard-light.png', f'{EV}/analytics-light.png', '.work/ref-light-cards.png', f'{EV}/budget-light.png'], 'reference-comparison-light.png', False)
compare(REF[1], [f'{EV}/dashboard-dark.png', '.work/ref-dark-summary.png', '.work/ref-dark-subs.png', '.work/ref-dark-goals.png'], 'reference-comparison-dark.png', True)

# Uygulama simgesi kanıtı: üretilen PNG simgeler
icons = ['public/brand/icon-512.png', 'public/brand/maskable-512.png', 'public/brand/apple-touch-icon.png', 'public/brand/icon-192.png']
c = Image.new('RGB', (1600, 700), (244, 246, 243)); d = ImageDraw.Draw(c)
d.text((60, 40), 'Cep uygulama simgeleri (scripts/generate-assets.mjs ile üretildi)', font=font(F, 36), fill=(22, 28, 24))
x = 60
for p in icons:
    im = Image.open(p).convert('RGBA'); s = 320 if im.width >= 180 else im.width
    im = im.resize((s, s), Image.LANCZOS)
    c.paste(im, (x, 140), im)
    d.text((x, 480), os.path.basename(p), font=font(R, 22), fill=(96, 106, 100))
    d.text((x, 512), f'{Image.open(p).width}×{Image.open(p).height}', font=font(R, 22), fill=(96, 106, 100))
    x += 380
d.text((60, 600), 'Maskeli sürüm Android uyarlanabilir simge güvenli alanına göre ortalanmıştır.', font=font(R, 22), fill=(96, 106, 100))
c.save(f'{EV}/app-icon.png', optimize=True)
print('ok')
