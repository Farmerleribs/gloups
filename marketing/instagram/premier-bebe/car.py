# Carrousels infos Gloups 1080x1350, DA des premiers posts (avent)
import sys, os
sys.path.insert(0, '/home/claude/teaser')
from teaser import font, text_img, mascot, shadowed, pill, CREME, NUIT, MIEL, LAIT, INK, MIELF
from teaser2 import hl_line
from PIL import Image, ImageDraw
W, H = 1080, 1350
GRIS2 = (78, 96, 86)

def footer(im, dark, page=None, n=None):
    d = ImageDraw.Draw(im); col = CREME if dark else NUIT
    m = mascot(46, CREME if dark else NUIT, NUIT if dark else CREME, mood='happy'); im.alpha_composite(m, (70, 62))
    d.text((128, 66), 'gloups', font=font(40, 'Bold'), fill=col)
    d.text((70, H - 86), 'Le carnet de bébé pour toute la famille', font=font(28, 'Medium'), fill=col)
    f = font(28, 'Bold'); w = d.textlength('@gloups_app', font=f); d.text((W - 70 - w, H - 86), '@gloups_app', font=f, fill=MIEL)
    if page:
        x0 = W / 2 - n * 16
        for i in range(n):
            c = MIEL if i == page - 1 else ((70, 110, 92) if dark else (210, 202, 186))
            ww = 34 if i == page - 1 else 14; d.rounded_rectangle((x0, H - 150, x0 + ww, H - 136), radius=7, fill=c); x0 += ww + 14

def tagr(im, text, dark):
    p = pill(text.upper(), MIEL, NUIT, 26); im.alpha_composite(p, (W - 70 - p.width, 60))

def cover(serie, title_lines, sub, n, out):
    im = Image.new('RGBA', (W, H), NUIT + (255,)); footer(im, True); tagr(im, serie, True)
    y = 260
    for segs in title_lines:
        li = hl_line(segs, 96, col=CREME, hcol=MIEL, htxt=NUIT); im.alpha_composite(li, (int((W - li.width) / 2), y)); y += li.height + 6
    s = text_img(sub, font(44, 'SemiBold'), MIEL, 900, lh=56, align='center'); im.alpha_composite(s, (int((W - s.width) / 2), y + 40))
    m = mascot(260, CREME, NUIT, mood='happy'); im.alpha_composite(m, (int((W - m.width) / 2), 780))
    g = text_img('Glissez pour lire →', font(36, 'SemiBold'), CREME, 900, align='center'); im.alpha_composite(g, (int((W - g.width) / 2), 1170))
    im.convert('RGB').save(out)

def slide(serie, num, title, body, aside, page, n, out, extra=None, mas=True):
    im = Image.new('RGBA', (W, H), CREME + (255,)); footer(im, False, page, n); tagr(im, serie, False)
    y = 200
    if num is not None:
        d = ImageDraw.Draw(im); d.rounded_rectangle((70, y, 190, y + 120), radius=26, fill=MIEL)
        f = font(76, 'ExtraBold'); w = d.textlength(str(num), font=f); d.text((130 - w / 2, y + 12), str(num), font=f, fill=NUIT); y += 160
    t = text_img(title, font(84, 'ExtraBold'), NUIT, 940, lh=92); im.alpha_composite(t, (70, y)); y += t.height + 36
    b = text_img(body, font(44, 'Medium', False), GRIS2, 920, lh=60); im.alpha_composite(b, (70, y)); y += b.height + 50
    if extra is not None:
        im.alpha_composite(extra, (int((W - extra.width) / 2), y)); y += extra.height + 40
    if aside:
        a = text_img(aside, font(40, 'BoldItalic', False), MIELF, 700 if mas else 900, lh=52)
        d = ImageDraw.Draw(im); yy = max(y, 900); d.rounded_rectangle((70, yy, 70 + a.width + 60, yy + a.height + 44), radius=30, fill=LAIT)
        im.alpha_composite(a, (100, yy + 20))
    if mas:
        m = mascot(150, NUIT, CREME, mood='sleep'); im.alpha_composite(m, (W - 70 - m.width, H - 330))
    im.convert('RGB').save(out)

def card(rows, w=900):
    h = 26 + len(rows) * 104
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius=40, fill=NUIT)
    for i, (a, b) in enumerate(rows):
        y = 14 + i * 104; d.rounded_rectangle((18, y, w - 18, y + 94), radius=28, fill=(24, 60, 47))
        d.text((46, y + 10), a, font=font(28, 'Bold'), fill=MIEL); d.text((44, y + 40), b, font=font(42, 'ExtraBold'), fill=CREME)
    return shadowed(im, 10, 60)

def source(serie, lines, page, n, out):
    im = Image.new('RGBA', (W, H), NUIT + (255,)); footer(im, True, page, n); tagr(im, serie, True)
    t = text_img('Nos sources', font(84, 'ExtraBold'), CREME, 940); im.alpha_composite(t, (70, 220))
    y = 380
    for l in lines:
        s = text_img(l, font(38, 'Medium', False), CREME, 920, lh=52); im.alpha_composite(s, (70, y)); y += s.height + 34
    w = text_img('Ces repères ne remplacent pas l\'avis de votre sage-femme, de votre médecin ou de votre pédiatre.', font(36, 'SemiBoldItalic', False), MIEL, 920, lh=48)
    im.alpha_composite(w, (70, max(y + 30, 960)))
    im.convert('RGB').save(out)
