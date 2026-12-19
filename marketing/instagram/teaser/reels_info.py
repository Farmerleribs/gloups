# Reels infos « Premier bébé » : une idée par écran, phrases courtes, DA Gloups
import sys
sys.path.insert(0, '/home/claude/teaser')
from reels_v2 import native, boxed, mini_card, end_card, cx, hl_line
from reels_pexels import seg_drawn, OUT
from reel_types import concat_slide
from teaser import appear, put, font, text_img, mascot, shadowed, pill, W, H, CREME, NUIT, MIEL, LAIT, INK
from PIL import Image, ImageDraw

BG = Image.new('RGBA', (W, H), CREME + (255,))
def tagc(im):
    p = pill('gloups', NUIT, CREME, 26); im.alpha_composite(p, (70, 150))
    s = pill('PREMIER BÉBÉ', MIEL, NUIT, 26); im.alpha_composite(s, (W - 70 - s.width, 150))
MAS = mascot(170, NUIT, CREME, mood='sleep')

def badge(n):
    s = 170; im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, s - 1, s - 1), radius=40, fill=MIEL); f = font(110, 'ExtraBold'); w = d.textlength(str(n), font=f)
    d.text(((s - w) / 2, 14), str(n), font=f, fill=NUIT); return shadowed(im, 6, 40)

def hook(l1, l2, sub):
    A = hl_line(l1, 118, col=NUIT); B = hl_line(l2, 118, col=NUIT)
    S = shadowed(native([(sub, None)], 76), 10, 50); M = mascot(260, NUIT, CREME, mood='wide')
    def fn(t, T):
        im = BG.copy(); tagc(im)
        put(im, A, cx(A), 440, 1.0, rise=0); put(im, B, cx(B), 600, 1.0, rise=0)
        put(im, M, cx(M), 860, appear(t, 0.2, 0.3), rise=16)
        put(im, S, cx(S), 1200, appear(t, 0.6, 0.3), rise=10)
        return im
    return fn

def fact(n, title, line, extra=None):
    Bd = badge(n); T_ = text_img(title, font(96, 'ExtraBold'), NUIT, 940, lh=106, align='center')
    L = shadowed(native([(x, None) for x in line.split('\n')], 76), 10, 50) if line else None
    def fn(t, T):
        im = BG.copy(); tagc(im)
        put(im, Bd, cx(Bd), 500, appear(t, 0.0, 0.25), rise=16)
        put(im, T_, cx(T_), 740, appear(t, 0.1, 0.3), rise=14)
        y = 740 + T_.height + 80
        if extra is not None: put(im, extra, cx(extra), y, appear(t, 0.5, 0.35), rise=20); y += extra.height + 60
        if L is not None: put(im, L, cx(L), y, appear(t, 0.6, 0.3), rise=10)
        im.alpha_composite(MAS, (W - 70 - MAS.width, 1480))
        return im
    return fn

def build(name, scenes, end, music, mstart=0.0):
    parts = [seg_drawn(f'{name}{i}', d, fn) for i, (fn, d) in enumerate(scenes)]
    parts.append(seg_drawn(f'{name}e', 2.8, end))
    return concat_slide(parts, f'{OUT}/reel-info-{name}.mp4', music, mstart)

def faim():
    return build('faim', [
        (hook([('Il a', False), ('encore', True)], [('faim ?!', False)], 'Oui. C\'est *normal.*'), 2.4),
        (fact(1, '8 à 12 tétées\npar 24 h.', '*Nuit comprise.*'), 2.8),
        (fact(2, 'Les premiers jours,\nil ne réclame pas.', 'Guettez son *réveil.*'), 2.8),
        (fact(3, 'Moins de 5 min ?\nTrop court.', 'Plus de 45 min ?\n*Trop long.*'), 2.8),
        (fact(4, 'Le meilleur signe ?\nSon poids.', '*25 à 30 g* par jour\nau début.'), 2.8)],
        end_card([('8 à 12 tétées ?', False)], [('Gloups', False), ('compte.', True)]), '/tmp/mus/playful.mp3')

def bib():
    tab = mini_card([('1 mois', '6 × 120 ml'), ('2 mois', '5 × 150 ml'), ('3 mois', '4 × 180 ml'), ('4 mois', '4 × 210 ml')], w=640)
    return build('biberon', [
        (hook([('Au biberon,', False)], [('il boit', False), ('combien ?', True)], 'Les repères des *pédiatres.*'), 2.4),
        (fact(1, 'Mois par mois.', None, extra=tab), 3.4),
        (fact(2, 'La formule :', 'Son poids ÷ 10\n*+ 200 à 250 g* par jour'), 3.0),
        (fact(3, 'Il laisse 20 ml ?', 'On ne force *jamais.*'), 2.6),
        (fact(4, 'Une pesée\npar semaine.', 'Même si la balance\n*vous tente.*'), 2.8)],
        end_card([('Biberons notés,', False)], [('courbe', False), ('tracée.', True)]), '/tmp/mus/whimsical.mp3', 3.0)

def pleurs():
    return build('pleurs', [
        (hook([('Il pleure.', False)], [('Beaucoup.', True)], 'Ce qu\'on ne vous *dit pas.*'), 2.4),
        (fact(1, '2 à 3 h de pleurs\npar jour.', 'Pic vers 6 semaines.\n*Puis ça baisse.*'), 2.8),
        (fact(2, 'Le laisser pleurer ?', 'Idée reçue. *Répondez vite.*'), 2.6),
        (fact(3, 'Mal au ventre ?', 'À plat ventre\n*sur votre avant-bras.*'), 2.8),
        (fact(4, 'Pire le soir ?', 'Il est épuisé. *Vous aussi.*'), 2.6),
        (fact(5, 'Nuque moite ?', 'Il a *trop chaud.*'), 2.4)],
        end_card([('Qui prend le relais ?', False)], [('Gloups', False), ('le dit.', True)]), '/tmp/mus/gloups-music-funny-ukulele.mp3', 0.0)

if __name__ == '__main__':
    print({'f': faim, 'b': bib, 'p': pleurs}[sys.argv[1]]())
