import base64, io, sys
sys.path.insert(0, "tests/qa")
import journal as J
from PIL import Image
from playwright.sync_api import sync_playwright

# Essai temporaire : la lune ouverte dans le moteur de Safari, à l'échelle d'un iPhone (3 pixels par point), et son animation image par image


def dire(nom, im):
    b = io.BytesIO(); im.convert("RGB").save(b, "PNG"); t = base64.b64encode(b.getvalue()).decode()
    for i in range(0, len(t), 3000): print("IMG %s %05d %s" % (nom, i // 3000, t[i:i + 3000]))


def ouvrir(B, jour, taille, motion):
    w, h = J.SIZES[taille][:2]; vieux = B.browser.new_context
    B.browser.new_context = lambda **k: vieux(**{**k, "device_scale_factor": 3})
    try: return B.open(jour, taille, height=1500, motion=motion)
    finally: B.browser.new_context = vieux


def pile(ims, col=1):
    w, h = max(i.width for i in ims), max(i.height for i in ims); n = (len(ims) + col - 1) // col
    o = Image.new("RGB", (col * (w + 12), n * (h + 12)), (120, 120, 120))
    for k, i in enumerate(ims): o.paste(i, (k // n * (w + 12), k % n * (h + 12)))
    return o


with sync_playwright() as p:
    B = J.Bench(p.webkit.launch(), "http://localhost:8766")
    for jour, taille in (("signes", "14"), ("pendant", "14"), ("pendant", "360")):
        pg = ouvrir(B, jour, taille, "reduce"); pg.wait_for_timeout(400); blocs = pg.locator(".jl-g"); print(jour, taille, blocs.count(), pg.errs)
        dire("%s-%s" % (jour, taille), pile([Image.open(io.BytesIO(blocs.nth(i).screenshot())) for i in range(min(3, blocs.count()))])); pg.context.close()
    pg = ouvrir(B, "signes", "14", "no-preference"); pg.wait_for_timeout(900)
    pg.evaluate("() => { location.hash = '#/journal'; }"); pg.wait_for_timeout(700)
    n = pg.evaluate("""() => new Promise((ok) => {
      addEventListener('hashchange', () => requestAnimationFrame(() => requestAnimationFrame(() => { window.A = document.getAnimations(); A.forEach((a) => a.pause()); ok(A.length); })), { once: true });
      location.hash = '#/'; })""")
    print("animations", n, pg.url); ims = []
    for t in (0, 120, 240, 340, 440, 540, 660, 800, 1000, 1400):
        pg.evaluate("(t) => A.forEach((a) => { a.currentTime = t; })", t); pg.wait_for_timeout(60)
        ims.append(Image.open(io.BytesIO(pg.locator(".jl-g").first.screenshot(animations="allow"))))
    dire("anim", pile(ims, 2)); print(pg.errs)
