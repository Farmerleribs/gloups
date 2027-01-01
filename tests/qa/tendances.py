"""Gloups : Tendances, cartes Rythme (la vague), Sommeil et Repas (js/app.js, rhythmCard, sleepCard, feedCard).

  python3 tests/qa/tendances.py --engine webkit|chromium [--base http://localhost:8765]

Partie 1 : à chaque taille d'écran et pour cinq familles, rien ne déborde, aucune écriture de la vague n'en touche une autre.
Partie 2 : les gestes (jour touché, doigt sur la vague, défilement, saisie corrigée) et l'animation.
Données inventées (tests/qa/mock.js). Captures : tests/qa/out/tendances-<moteur>/. Code de sortie 1 si un problème est trouvé."""
import argparse, os, sys
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
SIZES = {"320": (320, 568), "15": (393, 852), "max": (430, 932), "ordi": (1280, 860)}
CASES = {"mixte": "nosleep", "biberons": "nosleep,bib", "tetees": "nosleep,sein", "un-jour": "unjour", "rien": "rien"}

CHECK = """() => {
  const out = [], tight = r => ({ l: r.left + 1.5, r: r.right - 1.5, t: r.top + 3, b: r.bottom - 3 });
  if (document.documentElement.scrollWidth > innerWidth) out.push('la page déborde en largeur');
  const card = document.querySelector('.rh').getBoundingClientRect(), T = [...document.querySelectorAll('.rh-wave text')].filter(t => t.getAttribute('opacity') > .5).map(t => ({ t: t.textContent, r: t.getBoundingClientRect() }));
  T.forEach((x, i) => {
    if (x.r.left < card.left - 1 || x.r.right > card.right + 1) out.push('« ' + x.t + ' » sort de la vague');
    T.slice(i + 1).forEach(y => { const a = tight(x.r), b = tight(y.r); if (a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t) out.push('« ' + x.t + ' » touche « ' + y.t + ' »'); });
  });
  document.querySelectorAll('.tw b, .tw span, .rh b, .rh h2, .rh p, .rh span').forEach(e => { if (e.clientWidth && e.scrollWidth > e.clientWidth + 1) out.push('texte coupé : ' + e.textContent); });
  document.querySelectorAll('.tw-bars').forEach(b => { const L = [...b.querySelectorAll('.col > b')].map(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }); L.forEach((r, i) => { if (i && r.width && L[i - 1].width && r.left < L[i - 1].right && Math.abs(r.top - L[i - 1].top) < 9) out.push('deux totaux se touchent'); if (r.width && r.top < b.previousElementSibling.getBoundingClientRect().bottom) out.push('un total monte sur la légende'); }); });
  document.querySelectorAll('.tw button, .rh button').forEach(b => { const r = b.getBoundingClientRect(); if (!b.matches('.avg') && (r.width < 28 || r.height < 40)) out.push('bouton trop petit : ' + b.className + ' ' + Math.round(r.width) + ' × ' + Math.round(r.height)); });
  return out;
}"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--engine", default="chromium"); ap.add_argument("--base", default="http://localhost:8765")
    a = ap.parse_args()
    out = os.path.join(HERE, "out", "tendances-" + a.engine); os.makedirs(out, exist_ok=True)
    total = []

    def say(name, bad):
        print(("OK   " if not bad else "KO   ") + name, *bad, flush=True)
        if bad: total.append(name)

    def open_page(browser, size, fx, calm=True):
        ctx = browser.new_context(viewport={"width": size[0], "height": size[1]}, device_scale_factor=2, has_touch=True, reduced_motion="reduce" if calm else "no-preference", locale="fr-FR", timezone_id="Europe/Paris", service_workers="block")
        page = ctx.new_page(); page.errors = []
        page.on("pageerror", lambda e: page.errors.append(str(e)))
        page.goto(a.base + "/?qa=auth&fx=" + fx + "#/tendances")
        page.wait_for_selector(".rh"); page.wait_for_selector(".growth[data-kind=length_mm] .wsvg"); page.wait_for_timeout(400)
        return page

    def launch(p):
        opts = {"executable_path": "/usr/bin/google-chrome"} if a.engine == "chromium" and os.path.exists("/usr/bin/google-chrome") else {}
        return getattr(p, a.engine).launch(**opts)

    def shot(page, name):
        page.evaluate("scrollTo(0, 0)"); page.screenshot(path=os.path.join(out, name + ".png"), full_page=True)

    def drawings(item):
        name, fx = item
        with sync_playwright() as p:
            browser = launch(p)
            for key, size in SIZES.items():
                page = open_page(browser, size, fx); bad = page.evaluate(CHECK)
                text = lambda s: page.locator(s).first.inner_text() if page.locator(s).count() else ""
                if name == "rien" and ("premier sommeil noté" not in text(".rh") or page.locator(".rh-days").count()): bad.append("message absent sans saisie")
                if (page.locator(".tw-feed").count() == 1) == (name in ("tetees", "rien")) and name != "un-jour": bad.append("carte Repas inattendue")
                if name == "biberons" and ("Lait maternel" not in text(".tw-feed") or "Lait infantile" not in text(".tw-feed")): bad.append("un lait manque")
                shot(page, "%s-%s" % (name, key))
                if name != "rien":
                    for sel in (".rh-days button", ".tw-sleep .col", ".tw-feed .col"):
                        if page.locator(sel).count(): page.locator(sel).nth(6 if name == "un-jour" else 4).click(); page.wait_for_timeout(120)
                    bad += ["un jour : " + x for x in page.evaluate(CHECK)]
                    if not page.locator(".tw-sleep .tw-row").count() and name != "un-jour": bad.append("détail du sommeil vide")
                    shot(page, "%s-%s-jour" % (name, key))
                say("%s, %s" % (name, key), bad + page.errors); page.context.close()
            browser.close()

    def gestures(_):
        with sync_playwright() as p:
            browser = launch(p); page = open_page(browser, SIZES["15"], "nosleep")
            text = lambda s: page.locator(s).first.inner_text()
            wave = page.locator(".rh-wave").bounding_box(); y = wave["y"] + 150
            page.mouse.move(wave["x"] + 60, y); page.mouse.down(); page.mouse.move(wave["x"] + wave["width"] / 2, y, steps=4); page.wait_for_timeout(200)
            say("le doigt sur la vague lit l'heure", [] if text(".rh h2") == "À 12:00" and " sur " in text(".rh-top p") else [text(".rh-top")])
            page.mouse.up(); page.wait_for_timeout(200)
            say("doigt levé : la semaine revient", [] if text(".rh h2").startswith("Quand ") and page.evaluate("location.hash") == "#/tendances" else [text(".rh-top")])
            page.locator(".rh-days button").nth(3).click(); page.wait_for_timeout(200)
            say("un jour touché montre sa vague", [] if "sommeils" in text(".rh-top p") and "plus long" in text(".rh-key") else [text(".rh-top")])
            page.locator(".tw-sleep .col").nth(3).click(); page.wait_for_timeout(200); n = page.locator(".tw-sleep .tw-row").count()
            # Un sommeil qui passe minuit ne compte que pour sa part dans ce jour : les journées inventées suivent l'heure du test
            mins = lambda t: int(t.split(":")[0]) * 60 + int(t.split(":")[1])
            rows = [[mins(x) for x in t.split("\n")[0].split(" à ")] for t in page.locator(".tw-sleep .tw-row").all_inner_texts()]
            got = sum(e - s if e > s else 1440 - s if i else e for i, (s, e) in enumerate(rows)); shown = page.locator(".tw-sleep .col").nth(3).inner_text().split("\n")[0]
            say("le total du jour est celui de ses lignes", [] if n and abs(got - mins(shown.replace("h", ":"))) <= n else ["%s affiché, %d min dans les %d lignes" % (shown, got, n)])
            page.locator(".tw-sleep .tw-row").first.click(); page.wait_for_timeout(600)
            say("toucher un sommeil ouvre sa fiche", [] if page.locator(".sheet").count() and "ommeil" in text(".sheet h2") else ["fiche absente"])
            page.locator(".sheet .btn.ghost").first.click(); page.wait_for_timeout(500)
            page.evaluate("dispatchEvent(new Event('hashchange'))"); page.wait_for_timeout(500)
            say("un écran redessiné garde le jour choisi", [] if page.locator(".tw-sleep .tw-row").count() == n and page.locator('.rh-days [aria-pressed="true"]').count() == 1 else ["choix perdu"])
            page.locator(".tw-sleep .avg").click(); page.wait_for_timeout(200)
            say("« La semaine » ramène aux moyennes", [] if page.locator(".tw-sleep .tw-tiles").count() and "moy." in text(".tw-sleep .avg") else [text(".tw-sleep .avg")])
            page.locator(".tw-sleep .avg").click(); page.wait_for_timeout(600)
            say("la moyenne ouvre les 7 jours", [] if "7 jours" in text(".sheet h2") else ["fiche absente"])
            say("aucune erreur", page.errors); page.context.close()

            page = open_page(browser, SIZES["15"], "nosleep", calm=False)
            frame = lambda: page.locator(".rh-wave svg").inner_html()
            say("la vague monte jour après jour", [] if "7 derniers jours" in text(".rh h2") and frame().count("<path d=\"M0") < 7 else [text(".rh-top")])
            page.wait_for_timeout(5500); f1 = frame(); page.wait_for_timeout(200); f2 = frame()
            say("puis elle ondule, avec les repas, sans nombre de jours", [] if f1 != f2 and text(".rh h2").startswith("Quand ") and "jours sur" not in f2 and "translate(" in f2 else [text(".rh-top")])
            page.evaluate("scrollTo(0, document.body.scrollHeight)"); page.wait_for_timeout(500); f1 = frame(); page.wait_for_timeout(300)
            say("hors de l'écran, elle s'arrête", [] if f1 == frame() else ["elle continue de se dessiner"])
            page.evaluate("scrollTo(0, 0)"); page.wait_for_timeout(400); f1 = frame(); page.wait_for_timeout(300)
            say("de retour à l'écran, elle repart", [] if f1 != frame() else ["elle reste figée"])
            page.wait_for_timeout(23500); f1 = frame(); page.wait_for_timeout(400)
            say("sans toucher pendant 20 s, elle se repose", [] if f1 == frame() else ["elle continue de se dessiner"])
            page.evaluate("dispatchEvent(new Event('hashchange'))"); page.wait_for_timeout(700); f1 = frame(); page.wait_for_timeout(300)
            say("un rafraîchissement ne la réveille pas", [] if f1 == frame() else ["elle repart"])
            page.locator(".rh-days button").nth(2).click(); page.wait_for_timeout(1500); f1 = frame(); page.wait_for_timeout(300)
            say("un toucher la réveille", [] if f1 != frame() and "sommeils" in text(".rh-top p") else [text(".rh-top")])
            say("aucune erreur pendant l'animation", page.errors); browser.close()

    with ThreadPoolExecutor(3) as ex: list(ex.map(lambda j: j[0](j[1]), [(gestures, None)] + [(drawings, c) for c in CASES.items()]))
    print("%d problème(s)" % len(total)); sys.exit(1 if total else 0)


if __name__ == "__main__":
    main()
