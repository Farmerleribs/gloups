"""Gloups : animations d'ouverture (js/ouverture.js), une par une et dans les cas particuliers.

  python3 tests/qa/ouverture.py --engine webkit|chromium [--base http://localhost:8765]

Pour chaque cas : pas d'erreur, l'animation se retire, l'accueil est identique à celui sans animation
(mêmes places, aucun style oublié) et il répond au doigt dès que la transformation commence.
Captures : tests/qa/out/ouverture-<moteur>/. Code de sortie 1 si un problème est trouvé."""
import argparse, os, sys
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
SIZES = {"se": (375, 667), "15": (393, 852)}
NAMES = ["jour", "tetee", "bain", "bulles", "trait"]
LAYOUT = """() => [...document.querySelectorAll('#app main > *, #app .tile, #app .cav, #app .strip > *, .fab, .dock-wrap')].map(e => {
  const r = e.getBoundingClientRect(), s = getComputedStyle(e);
  return [e.className, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), e.matches('.now') ? '1' : s.opacity, s.visibility].join(' ') })"""
LEFT = """() => [...document.querySelectorAll('#app *, .fab, .fab *, .pills, #toast-root')].filter(e => ['opacity', 'transform', 'scale', 'visibility'].some(p => e.style[p]) && !e.closest('.dock')).map(e => e.className).slice(0, 5)"""
GONE = "() => !document.getElementById('ouverture')"
# Un élément encore en mouvement (la photo rebondit à chaque rafraîchissement) n'est pas à sa place : on attend la fin des animations qui en ont une
STILL = """() => document.getAnimations().every(a => a.playState !== 'running' || a.effect.getComputedTiming().endTime === Infinity)"""
CASES = [(n, "ouv=%d" % i, "") for i, n in enumerate(NAMES)]
CASES += [("%s-%s" % (n, k), "ouv=%d&%s" % (i, q), h) for i, n in enumerate(NAMES) for k, q, h in (("journal", "", "#/journal"), ("vide", "fx=empty", ""), ("deconnecte", "qa=anon", ""))]


def layout(page):
    return page.wait_for_function("() => (%s)() && (%s)()" % (STILL, LAYOUT), timeout=5000).json_value()


def same(a, b):
    """Même élément au même endroit (2 px de tolérance : la frise avance avec l'heure)."""
    a, b = a.split(" "), b.split(" ")
    return len(a) == len(b) and all(x == y or (x.lstrip("-").isdigit() and y.lstrip("-").isdigit() and abs(int(x) - int(y)) <= 2 and i < len(a) - 2) for i, (x, y) in enumerate(zip(a, b)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--engine", default="chromium"); ap.add_argument("--device", default="se,15"); ap.add_argument("--part", type=int, default=0, help="1 : accueil, 2 : autres écrans, 0 : tout"); ap.add_argument("--base", default="http://localhost:8765")
    a = ap.parse_args()
    out = os.path.join(HERE, "out", "ouverture-" + a.engine); os.makedirs(out, exist_ok=True)
    bad = []
    with sync_playwright() as p:
        opts = {"executable_path": "/usr/bin/google-chrome"} if a.engine == "chromium" and os.path.exists("/usr/bin/google-chrome") else {}
        b = getattr(p, a.engine).launch(**opts)
        for size, (w, h) in ((s, SIZES[s]) for s in a.device.split(",")):
            ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, locale="fr-FR", timezone_id="Europe/Paris")
            ctx.route("https://accounts.google.com/**", lambda r: r.abort())  # bouton Google : hauteur variable selon le réseau
            ref = {}
            for name, qs, hashp in {0: CASES, 1: CASES[:5], 2: CASES[5:]}[a.part]:
                page = ctx.new_page(); errs = []
                page.on("pageerror", lambda e: errs.append(str(e)) if "gis is not defined" not in str(e) else None)
                page.on("console", lambda m: errs.append(m.text) if m.type == "error" and "ouverture" in m.text else None)
                key = qs.split("&", 1)[1] + hashp if "&" in qs else hashp
                if key not in ref:
                    page.goto(a.base + "/?" + key.split("#")[0] + hashp); page.wait_for_selector("main"); page.wait_for_timeout(2600); ref[key] = layout(page)
                    page.goto("about:blank")
                try:
                    page.goto(a.base + "/?" + qs + hashp, wait_until="domcontentloaded")
                    if not page.evaluate("() => !!document.getElementById('ouverture')"): errs.append("animation absente")
                    page.wait_for_function("() => { const c = document.getElementById('ouverture'); return !c || c.style.pointerEvents === 'none' }", timeout=9000)
                    if page.evaluate("() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!e && e.id === 'ouverture' }"): errs.append("l'accueil ne répond pas pendant la transformation")
                    page.wait_for_timeout(450); page.screenshot(path=os.path.join(out, "%s-%s-pendant.png" % (size, name)))
                    page.wait_for_function(GONE, timeout=9000)
                    left = page.evaluate(LEFT)
                    if left: errs.append("styles oubliés : %s" % left)
                    page.wait_for_timeout(700)
                    got = layout(page)
                    diff = [x for x in zip(ref[key], got) if not same(*x)]
                    if diff or len(got) != len(ref[key]): errs.append("accueil différent : %s" % diff[:3])
                    page.screenshot(path=os.path.join(out, "%s-%s-fin.png" % (size, name)))
                except Exception as e:
                    errs.append(str(e).split("\n")[0])
                print(("OK   " if not errs else "KO   ") + size + " " + name, *errs, flush=True)
                if errs: bad.append(name)
                page.close()
            # Une animation différente à chaque ouverture : la mémoire avance d'un cran et revient au début
            page = ctx.new_page(); page.route("**/tests/qa/mock.js", lambda r: r.fulfill(body=open(os.path.join(HERE, "mock.js"), encoding="utf-8").read().replace('window.GLOUPS_OUV =', 'window.GLOUPS_OUV_ =', 1), content_type="application/javascript"))
            seen = []
            for _ in range(6):
                page.goto(a.base + "/", wait_until="domcontentloaded"); seen.append(page.evaluate("() => localStorage.getItem('gloups.ouverture')"))
            if seen != ["0", "1", "2", "3", "4", "0"]: bad.append("rotation"); print("KO   rotation", seen)
            else: print("OK   " + size + " rotation")
            ctx.close()
        b.close()
    print("%d problème(s)" % len(bad)); sys.exit(1 if bad else 0)


main()
