"""Mode prématuré : preuve que rien ne change pour les autres bébés.

  python3 tests/prema/identique.py --avant http://localhost:8765 --apres http://localhost:8766

Ouvre les deux versions côte à côte, horloge et hasard figés, sur les mêmes familles fictives (tests/qa/mock.js), et compare
à chaque écran : le HTML, les écritures envoyées au serveur et l'image, pixel par pixel. Code de sortie 1 au moindre écart."""
import argparse, io, os, sys
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

FIGE = """(() => { const D = Date, T0 = %d; class F extends D { constructor(...a) { if (a.length) super(...a); else super(T0); } static now() { return T0; } }
 window.Date = F; let s = 7; Math.random = () => (s = (s * 16807) %% 2147483647) / 2147483647;
 let n = 0; crypto.randomUUID = () => '00000000-0000-4000-8000-' + String(++n).padStart(12, '0'); })()"""
CSS = "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}canvas{visibility:hidden!important}"
ONGLETS = ["#/", "#/journal", "#/tendances", "#/famille"]
# (nom, requête, heure figée) : âges de part et d'autre des seuils, jumeaux, bêta et site, jour et nuit
JOUR, NUIT = 1798192800000, 1798239600000
CAS = [("a%d%s" % (a, "-beta" if b else ""), "qa=auth&fx=a%d%s" % (a, ",alarme" if b else ""), JOUR) for a in (0, 3, 30, 59, 60, 90, 91, 107, 108, 121, 122, 123, 150, 200, 400, 730, 800) for b in (0, 1)]
CAS += [("nuit", "qa=auth&fx=a30,alarme", NUIT), ("nosleep", "qa=auth&fx=nosleep,a30", JOUR), ("sansdodo", "qa=auth&fx=sansdodo,a30", JOUR), ("un-dodo", "qa=auth&fx=sm1,a30", JOUR),
        ("sansbib", "qa=auth&fx=sansbib,a30", JOUR), ("div5", "qa=auth&fx=div5", JOUR), ("div14", "qa=auth&fx=div14", JOUR), ("divon", "qa=auth&fx=divon,a100", JOUR), ("divoff", "qa=auth&fx=divoff,a130", JOUR),
        ("obs", "qa=auth&fx=obs", JOUR), ("proche", "qa=auth&fx=proche,a115", JOUR), ("seul", "qa=auth&fx=seul,a115", JOUR)]
# Interrupteur allumé mais bébé né à terme : mêmes écrans, sauf la question ajoutée dans la fiche enfant et l'inscription
CAS += [("on-a%d" % a, "qa=auth&fx=prema,a%d" % a, JOUR) for a in (3, 30, 91, 115, 123, 200, 730)]
GESTES = {
    "biberon": "document.querySelector('.fab').click() > .bub.on[data-b=repas] > .bub.on[data-b=biberon]",
    "temperature": "document.querySelector('.fab').click() > .bub.on[data-b=plus] > .bub.on[data-b=temp]",
    "repas-menu": "document.querySelector('.fab').click() > .bub.on[data-b=repas]",
    "enfant": "document.querySelector('.child-btn').click()",
    "sieste-aide": "(document.querySelector('.nap-help')||document.body).click()",
}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--avant", default="http://localhost:8765"); ap.add_argument("--apres", default="http://localhost:8766")
    ap.add_argument("--part", default="0/1", help="i/n : une part des cas, pour lancer en parallèle"); ap.add_argument("--out", default="/tmp/prema-identique"); a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    bad = n = 0
    with sync_playwright() as p:
        br = p.chromium.launch()
        def page(t0):
            c = br.new_context(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True, locale="fr-FR", timezone_id="Europe/Paris", reduced_motion="reduce")
            c.add_init_script(FIGE % t0); c.add_init_script("localStorage.setItem('gloups.pillHint', '3')");   # aide affichée après un vrai délai : écartée
            g = c.new_page(); g.set_default_timeout(8000); return g
        def read(g):
            # La page d'installation affiche l'adresse du serveur : le port, seul, diffère
            g.evaluate("(() => { const w = document.createTreeWalker(document.body, 4); let t; while ((t = w.nextNode())) if (/:876\\d/.test(t.nodeValue)) t.nodeValue = t.nodeValue.replace(/:876\\d/, ':8000'); })()")
            g.add_style_tag(content=CSS); g.wait_for_timeout(120)
            html = g.evaluate("document.documentElement.outerHTML.replace(/<style>[^<]*caret-color[^<]*<\\/style>/g, '')").replace(":8765", "").replace(":8766", "")
            wr = g.evaluate("__qa.calls.filter(c => c.m !== 'GET').map(c => JSON.stringify([c.m, c.p, c.q, c.b]))")
            return html, wr, Image.open(io.BytesIO(g.screenshot(full_page=True))).convert("RGB"), g.evaluate("__qa.errors")
        def same(nom, A, B):
            nonlocal bad, n
            n += 1; x, y = read(A), read(B); why = []
            if x[0] != y[0]: why.append("HTML")
            if x[1] != y[1]: why.append("écritures")
            # Tolérance de 2 niveaux sur 255 : bruit du navigateur, invisible, présent aussi entre deux ouvertures de la même version
            if x[2].size != y[2].size or max(m for _, m in ImageChops.difference(x[2], y[2]).getextrema()) > 2: why.append("image")
            if y[3] != x[3]: why.append("erreurs %s" % y[3])
            if why:
                bad += 1; print("ÉCART", nom, ", ".join(why), flush=True)
                f = os.path.join(a.out, nom.replace("/", "_").replace("#", "").replace(" ", ""))
                x[2].save(f + ".avant.png"); y[2].save(f + ".apres.png"); open(f + ".avant.html", "w").write(x[0]); open(f + ".apres.html", "w").write(y[0])
        def both(P, f): [f(g) for g in P]
        i, k = map(int, a.part.split("/"))
        for nom, q, t0 in CAS[i::k]:
            P = [page(t0), page(t0)]
            for g, base in zip(P, (a.avant, a.apres)):
                g.goto(base + "/?" + q); g.wait_for_selector("main .top"); g.wait_for_timeout(700)
            for o in ONGLETS:
                both(P, lambda g: (g.evaluate("h => { location.hash = h }", o), g.wait_for_timeout(450)))
                same(nom + " " + o, *P)
            both(P, lambda g: (g.evaluate("location.hash = '#/'"), g.wait_for_timeout(300)))
            for ge, seq in GESTES.items():
                if ge == "enfant" and nom.startswith("on-"): continue
                if "proche" in nom and ge == "enfant": continue
                def act(g):
                    for i, st in enumerate(seq.split(" > ")):
                        if i == 0: g.evaluate(st)
                        elif g.locator(st).count(): g.evaluate("s => document.querySelector(s).click()", st)
                        g.wait_for_timeout(350)
                both(P, act); same(nom + " fiche-" + ge, *P)
                if ge == "biberon":
                    both(P, lambda g: (g.evaluate("(document.querySelector('.sheet .btn.primary')||document.body).click()"), g.wait_for_timeout(400))); same(nom + " biberon-enregistré", *P)
                both(P, lambda g: (g.evaluate("__qa.reset()"), g.wait_for_timeout(500)))
            for g in P: g.context.close()
            print("vu", nom, flush=True)
        # Inscription, interrupteur éteint
        P = [page(JOUR), page(JOUR)]
        for g, base in zip(P, (a.avant, a.apres)): g.goto(base + "/?qa=auth&fx=empty,creer"); g.wait_for_selector("main"); g.wait_for_timeout(700)
        same("inscription accueil", *P)
        def creer(g): g.evaluate("[...document.querySelectorAll('button')].find(b => /cr[ée]e/i.test(b.textContent)).click()"); g.wait_for_timeout(400)
        both(P, creer); same("inscription formulaire", *P)
        def remplir(g):
            g.fill("input[placeholder='Famille Dupont']", "Test"); g.fill("input[placeholder='Prénom']", "Lou"); g.fill("input[type=date]", "2026-11-20"); g.check(".consent-box"); g.click("form button[type=submit]"); g.wait_for_timeout(1500)
        both(P, remplir); same("inscription envoyée", *P)
        br.close()
    print("%d comparaisons, %d écart(s)" % (n, bad)); sys.exit(1 if bad else 0)


main()
