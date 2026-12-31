"""Gloups : poids et taille dans Tendances (growthCard, js/app.js), courbes de l'OMS et saisie.

  python3 tests/qa/croissance.py --engine webkit|chromium [--base http://localhost:8765]

Partie 1 : à chaque taille d'écran, toutes les écritures du dessin font 11 points, aucune valeur n'en touche une autre ni ne sort
de la carte, et les percentiles sont dans l'ordre.
Partie 2 : les gestes (fille ou garçon, saisie datée, correction, suppression) et la lecture seule.
Mesures inventées (tests/qa/mock.js). Captures : tests/qa/out/croissance-<moteur>/. Code de sortie 1 si un problème est trouvé."""
import argparse, datetime as dt, os, sys
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
SIZES = {"320": (320, 568), "se": (375, 667), "15": (393, 852), "max": (430, 932), "ordi": (1280, 860)}
CASES = {"garcon": "garcon", "fille": "fille", "sans-sexe": "", "pesees": "garcon,pesees", "vide": "garcon,sansmesure", "5mois": "garcon,div5", "10ans": "garcon,dixans"}

CHECK = """(kind) => {
  const card = document.querySelector('.growth[data-kind=' + kind + ']'), out = [];
  if (!card) return ['carte absente'];
  const C = card.getBoundingClientRect(), svg = card.querySelector('.wsvg'), S = svg.getBoundingClientRect(), scale = S.width / svg.viewBox.baseVal.width;
  if (Math.abs(scale - 1) > .005) out.push('dessin agrandi ou réduit : ' + scale.toFixed(3));
  const texts = [...svg.querySelectorAll('text')].map(t => ({ t: t.textContent, cls: t.getAttribute('class'), s: getComputedStyle(t).fontSize, r: t.getBoundingClientRect() }));
  texts.forEach(x => {
    if (x.s !== '11px') out.push('« ' + x.t + ' » en ' + x.s);
    if (x.r.left < C.left || x.r.right > C.right || x.r.top < C.top) out.push('« ' + x.t + ' » sort de la carte');
  });
  // Hauteur utile d'un chiffre : la boîte d'un texte compte aussi l'espace au-dessus et en dessous
  const tight = r => ({ l: r.left + 1, r: r.right - 1, t: r.top + 2.5, b: r.bottom - 2.5 });
  texts.forEach((x, i) => texts.slice(i + 1).forEach(y => { const a = tight(x.r), b = tight(y.r); if (a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t) out.push('« ' + x.t + ' » touche « ' + y.t + ' »'); }));
  const dots = [...card.querySelectorAll('.wdot')].map(d => d.getBoundingClientRect());
  dots.forEach(d => { const x = (d.left + d.right) / 2, y = (d.top + d.bottom) / 2; if (x < S.left || x > S.right || y < S.top || y > S.bottom) out.push('un point sort du dessin'); });
  texts.filter(x => x.cls === 'g-val').forEach(x => { const a = tight(x.r); dots.forEach(d => { const px = (d.left + d.right) / 2, py = (d.top + d.bottom) / 2; if (px > a.l && px < a.r && py > a.t && py < a.b) out.push('« ' + x.t + ' » couvre un point'); }); });
  return out;
}"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--engine", default="chromium"); ap.add_argument("--base", default="http://localhost:8765")
    ap.add_argument("--part", type=int, default=0, help="1 : dessins, 2 : gestes, 0 : tout")
    a = ap.parse_args()
    out = os.path.join(HERE, "out", "croissance-" + a.engine); os.makedirs(out, exist_ok=True)
    total = []

    def say(name, bad):
        print(("OK   " if not bad else "KO   ") + name, *bad, flush=True)
        if bad: total.append(name)

    with sync_playwright() as p:
        opts = {"executable_path": "/usr/bin/google-chrome"} if a.engine == "chromium" and os.path.exists("/usr/bin/google-chrome") else {}
        browser = getattr(p, a.engine).launch(**opts)

        def open_page(size, fx, role=None):
            ctx = browser.new_context(viewport={"width": size[0], "height": size[1]}, device_scale_factor=2, has_touch=True, reduced_motion="reduce", locale="fr-FR", timezone_id="Europe/Paris", service_workers="block")
            page = ctx.new_page(); page.errors = []
            page.on("pageerror", lambda e: page.errors.append(str(e)))
            page.goto(a.base + "/?qa=auth&fx=nosleep" + ("," + fx if fx else "") + (",role-" + role if role else "") + "#/tendances")
            page.wait_for_selector(".growth[data-kind=length_mm] .wsvg"); page.wait_for_timeout(500)
            return page

        W, L = ".growth[data-kind=weight_g]", ".growth[data-kind=length_mm]"
        if a.part != 2:
            for name, fx in CASES.items():
                for key, size in SIZES.items():
                    page = open_page(size, fx)
                    bad = ["poids : " + x for x in page.evaluate(CHECK, "weight_g")] + ["taille : " + x for x in page.evaluate(CHECK, "length_mm")]
                    want = 0 if name in ("sans-sexe", "10ans") else 5
                    for k in (W, L):
                        n = page.locator(k + " .g-pct").count()
                        if n != want: bad.append("%d percentiles au lieu de %d" % (n, want))
                        if want and page.locator(k + " .oms a").get_attribute("href") != "https://www.who.int/tools/child-growth-standards/standards": bad.append("lien de l'OMS absent")
                        if not want and "OMS" in page.locator(k).inner_text() and name == "10ans": bad.append("l'OMS est citée sans courbes")
                    phrase = "pour les filles." if name == "fille" else "pour les garçons."
                    if want and phrase not in page.locator(L).inner_text(): bad.append("phrase « %s » absente" % phrase)
                    if (page.locator(".oms-ask").count() == 1) != (name == "sans-sexe"): bad.append("question fille ou garçon mal placée")
                    if name == "vide" and page.locator(".growth .wempty").count() != 2: bad.append("message absent sans mesure")
                    if page.evaluate("document.documentElement.scrollWidth > innerWidth"): bad.append("la page déborde en largeur")
                    say("%s, %s" % (name, key), bad + page.errors)
                    page.locator(W).scroll_into_view_if_needed()
                    y = page.evaluate("document.querySelector('%s').getBoundingClientRect().top + scrollY - 12" % W)
                    page.evaluate("y => scrollTo(0, y)", y); page.wait_for_timeout(120)
                    page.screenshot(path=os.path.join(out, "%s-%s.png" % (name, key)))
                    page.context.close()

        if a.part != 1:
            page = open_page(SIZES["15"], "")
            text = lambda s: page.locator(s).first.inner_text()
            day = lambda n: (dt.date.today() - dt.timedelta(days=n)).isoformat()
            toast = lambda: page.locator(".toast").last.inner_text() if page.locator(".toast").count() else ""
            shot = lambda n: page.screenshot(path=os.path.join(out, n + ".png"))
            page.locator(".oms-ask button", has_text="Garçon").click(); page.wait_for_timeout(500)
            say("toucher « Garçon » affiche les courbes", [] if page.locator(".g-pct").count() == 10 and "pour les garçons" in text(W) and not page.locator(".oms-ask").count() else ["courbes absentes"])
            n0 = page.locator(L + " .wdot").count()

            def plus():
                page.locator(".fab").click(); page.wait_for_timeout(600)
                page.locator("[data-b=plus]").click(); page.wait_for_timeout(600)
                page.locator("[data-b=poids]").click(); page.wait_for_selector(".growth-sheet"); page.wait_for_timeout(600)
            save = lambda: page.locator(".growth-sheet .btn.primary").click()
            plus(); shot("saisie")
            f = page.locator(".growth-sheet input")
            say("fiche : poids, taille et date du jour", [] if f.count() == 3 and f.nth(2).input_value() == day(0) else ["champs inattendus"])
            save(); page.wait_for_timeout(200)
            say("fiche vide : rien n'est envoyé", [] if "Notez un poids" in toast() and page.locator(".growth-sheet").count() else [toast()])
            f.nth(1).fill("5,3"); save(); page.wait_for_timeout(200)
            say("taille impossible refusée", [] if "Taille invalide" in toast() else [toast()])
            f.nth(1).fill("52,4"); f.nth(2).fill(day(-2)); save(); page.wait_for_timeout(200)
            say("date à venir refusée", [] if "pas encore passée" in toast() else [toast()])
            f.nth(2).fill(day(400)); save(); page.wait_for_timeout(200)
            say("date avant la naissance refusée", [] if "avant la naissance" in toast() else [toast()])
            f.nth(0).fill("3,555"); f.nth(2).fill(day(12)); save(); page.wait_for_timeout(700)
            lab = page.locator(L + " .wdot").evaluate_all("l => l.map(x => x.getAttribute('aria-label'))")
            say("poids et taille notés ensemble, à une date passée", [] if len(lab) == n0 + 1 and any("52,4" in x for x in lab) and page.locator(W + " .wdot[aria-label*='3,555']").count() == 1 and page.locator(".sheet").count() == 0 else [str(lab)])
            shot("apres-saisie")

            page.locator(L + " .avg").click(); page.wait_for_timeout(700); shot("liste-tailles")
            say("liste « Tailles »", [] if text(".sheet h2") == "Tailles" and "52,4" in text(".sheet") else [text(".sheet h2")])
            page.locator(".sheet .btn.ghost").first.click(); page.wait_for_timeout(600)
            page.locator(L + " .wdot[aria-label*='52,4']").click(force=True); page.wait_for_timeout(700); shot("correction")
            g = page.locator(".sheet input")
            say("toucher un point ouvre sa fiche, avec sa date", [] if "Taille" in text(".sheet h2") and g.nth(1).input_value() == day(12) else [text(".sheet h2")])
            g.nth(1).fill(day(6)); page.locator(".sheet .edit-acts .btn.primary").click(); page.wait_for_timeout(700)
            iso = page.evaluate("document.querySelector(\"%s .wdot[aria-label*='52,4']\").getAttribute('aria-label')" % L)
            say("la date d'une mesure se corrige", [] if " %d " % (dt.date.today() - dt.timedelta(days=6)).day in iso else [iso])
            page.locator(L + " .wdot[aria-label*='52,4']").click(force=True); page.wait_for_timeout(700)
            page.locator(".sheet .edit-acts .btn:not(.primary)").first.click(); page.wait_for_timeout(500)
            if page.locator(L + " .wdot").count() != n0: page.locator(".sheet .btn", has_text="Supprimer").last.click(); page.wait_for_timeout(700)
            say("supprimer une taille", [] if page.locator(L + " .wdot").count() == n0 and "Taille" in toast() and "supprimée" in toast() else [toast()])
            say("aucune erreur", page.errors); page.context.close()

            page = open_page(SIZES["15"], "", "proche")
            say("un proche ne règle pas fille ou garçon", [] if not page.locator(".oms-ask").count() else ["question affichée"]); page.context.close()
        browser.close()
    print("%d problème(s)" % len(total)); sys.exit(1 if total else 0)


if __name__ == "__main__":
    main()
