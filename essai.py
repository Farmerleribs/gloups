import base64, io, sys
sys.path.insert(0, "tests/qa")
import journal as J
from PIL import Image
from playwright.sync_api import sync_playwright

def dire(nom, im):
    b = io.BytesIO(); im.convert("RGB").save(b, "JPEG", quality=80); t = base64.b64encode(b.getvalue()).decode()
    for i in range(0, len(t), 3000): print("IMG %s %05d %s" % (nom, i // 3000, t[i:i + 3000]))

def cote(noms):
    a = [Image.open("tests/qa/out/journal-webkit/%s.png" % n).convert("RGB") for n in noms]
    o = Image.new("RGB", (sum(i.width for i in a) + 24 * len(a), max(i.height for i in a)), (120, 120, 120)); x = 0
    for i in a: o.paste(i, (x, 0)); x += i.width + 24
    return o
dire("listes", cote(["jour-14", "precisions-14", "pendant-14", "rares-360"]))
with sync_playwright() as p:
    B = J.Bench(p.webkit.launch(), "http://localhost:8766")
    pg = B.open("jour", "14", motion="no-preference"); im = []
    prises = []
    def clic(): prises.append(Image.open(io.BytesIO(pg.screenshot())))
    clic(); pg.evaluate("() => { const c = document.querySelector('main .list').closest('.card'); scrollTo(0, c.getBoundingClientRect().top + scrollY - 60) }"); pg.wait_for_timeout(500); clic()
    r = pg.locator('.list .item:has(.when:text-is("14:35"))').last.bounding_box(); x, y = r["x"] + 260, r["y"] + 40
    pg.mouse.move(x, y); pg.mouse.down()
    for i in range(8): pg.mouse.move(x - 12 * i, y)
    clic(); pg.mouse.move(x - 200, y); pg.mouse.up(); pg.wait_for_timeout(90); clic(); pg.wait_for_timeout(900); clic()
    o = Image.new("RGB", (sum(i.width for i in prises) + 24 * len(prises), prises[0].height), (120, 120, 120)); x = 0
    for i in prises: o.paste(i, (x, 0)); x += i.width + 24
    dire("ecrans", o)
