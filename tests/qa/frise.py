"""Gloups : les frises du jour et de la semaine de l'onglet Journal (dayFrise et weekFrise, js/app.js ; maquettes 89 et 90).

  python3 tests/qa/frise.py --engine webkit|chromium [--base http://localhost:8765] [--device 320,14]

Mêmes journées inventées que journal.py, plus des cas limites. À chaque taille : aucune saisie ne manque, rien ne se chevauche ni ne sort de la
carte. Puis les touchers : chaque saisie ouvre son détail, « Modifier » sa fiche ; la semaine s'isole par sorte ; lecture seule.
Captures : tests/qa/out/frise-<moteur>/. Code de sortie 1 si un problème est trouvé."""
import argparse, os, sys
from playwright.sync_api import sync_playwright
import journal as J

HERE = os.path.dirname(os.path.abspath(__file__))
A, C = J.AXEL, J.CAPU
J.DAYS.update({
    # Un sommeil saisi deux fois, un somme de 4 min, une couche entre deux sommeils séparés de 2 min, trois biberons et trois couches en une heure, tétée et sommeil en cours, rendez-vous passé et à venir
    "limites": ("13:20", [
        ("sleep", "12:50", None, {}, A, "x"), ("feed.bottle", "12:20", "", {"ml": 60, "milk": "formula"}, C, "x"), ("feed.bottle", "12:05", "", {"ml": 180, "milk": "breastmilk"}, C, "x"),
        ("feed.bottle", "11:50", "", {"ml": 90}, A, "x"), ("diaper", "12:25", "", {"pee": True}, A, "x"), ("diaper", "12:15", "", {"poo": True}, A, "x"), ("diaper", "12:00", "", {"pee": True, "poo": True}, A, "x"),
        ("sleep", "11:30", "11:34", {}, A, "x"), ("diaper", "11:35", "", {"pee": True}, C, "x"), ("sleep", "11:36", "11:48", {}, A, "x"), ("sleep", "8:00", "10:00", {}, A, "x"), ("sleep", "8:30", "9:40", {}, C, "x"), ("diaper", "9:00", "", {"pee": True}, A, "x"), ("feed.breast", "9:05", "9:20", {"side": "both"}, C, "x"),
        ("note", "10:30", "", {"text": "Une note assez longue pour tenir sur plusieurs lignes dans la fiche, avec une question à poser au pédiatre."}, C, "x"),
        ("temp_dc", "10:40", "", {"value": 385, "method": "rectal"}, A, "x"),
        ("appt", "10:45", "11:15", {"title": "Vaccins", "kind": "vaccin", "location": None}, A, "x"), ("appt", "17:00", "17:30", {"title": "Pédiatre", "kind": "pediatre", "location": "Cabinet"}, A, "x"),
        ("sleep", "-1 22:00", "6:30", {}, A, "x"),
    ], []),
    "tétée": ("0:20", [("feed.breast", "0:10", None, {"side": "left"}, C, "x"), ("sleep", "-1 21:00", "0:05", {}, A, "x")], []),
    "vide": ("16:00", [("diaper", "-1 9:00", "", {"pee": True}, A, "x")], []),
})

READ = """() => { const q = (s) => [...document.querySelectorAll('main ' + s)], box = (e) => e.getBoundingClientRect(), grid = box(q('.fz')[0]), card = box(q('.fzc')[0]);
  const it = [...q('.fz-e'), ...q('.fz-rdv')], text = q('.fz-t, .fz-w'), hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > .8 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > .8;
  const wide = (e) => { const R = [...e.children].map(box); return { left: Math.min(...R.map((r) => r.left)), right: Math.max(...R.map((r) => r.right)), top: box(e).top + 6, bottom: box(e).bottom - 6 }; }, L = [...it.map((e) => [e.ariaLabel || e.textContent, box(e)]), ...text.map((e) => [e.textContent, wide(e)])], bad = [];
  L.forEach(([n, r], i) => { L.slice(i + 1).forEach(([m, s]) => { if (hit(r, s)) bad.push(n + ' chevauche ' + m); }); if (r.left < card.left || r.right > card.right - 4 || r.top < grid.top - 1 || r.bottom > grid.bottom + 1) bad.push(n + ' sort de la frise'); });
  // Un pictogramme est entièrement dans un sommeil, ou entièrement en dehors
  q('.fz-e').forEach((e) => { const r = box(e); q('.fz-s').forEach((s) => { const b = box(s), over = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top); if (over > 1 && over < r.height - 1) bad.push(e.ariaLabel + ' à cheval sur un sommeil'); }); });
  const hs = q('.fz-h').map((e) => box(e).top); hs.forEach((y, i) => { if (i && y - hs[i - 1] < 14) bad.push('heures trop serrées'); });
  if (document.documentElement.scrollWidth > innerWidth) bad.push('la page défile en largeur');
  return { bad, n: q('.fz-e, .fz-s, .fz-rdv, .jl-top .item').length }; }"""

WEEK = """() => { const q = (s) => [...document.querySelectorAll('main ' + s)], box = (e) => e.getBoundingClientRect(), bad = [];
  q('.wz-c').forEach((c, i) => { const m = [...c.querySelectorAll('.wz-m, .wz-d, .wz-n')].filter((e) => getComputedStyle(e).opacity > .5), C = box(c);
    m.forEach((e, j) => { const r = box(e); if (r.right > C.right + .6 || r.top < C.top - 1 || r.bottom > C.bottom + 1) bad.push('jour ' + i + ' : un repère sort de sa colonne');
      // Les repères ne touchent jamais un sommeil ; très nombreux au même moment, ils peuvent se resserrer entre eux
      c.querySelectorAll('.wz-s').forEach((o) => { const s = box(o); if (document.querySelector('.wz').dataset.f === 'tout' && Math.min(r.right, s.right) - Math.max(r.left, s.left) > .8 && Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > .8) bad.push('jour ' + i + ' : ' + e.className + ' chevauche ' + o.className); }); }); });
  if (document.documentElement.scrollWidth > innerWidth) bad.push('la page défile en largeur');
  return { bad, n: q('.wz-m, .wz-d, .wz-n, .wz-s').length }; }"""

TITLE = "() => (document.querySelector('.sheet h2') || {}).textContent || ''"
SHUT = "() => { const b = [...document.querySelectorAll('.sheet button')].find((x) => x.textContent === 'Fermer'); if (b) b.click(); }"


def frise(bench, day, size, role=None, **k):
    page = bench.open(day, size, role=role, view=0, wait=False, **k)
    page.locator(".seg.mini button").first.click(); page.wait_for_timeout(500)
    return page


def shown(day):
    """Saisies attendues dans la frise du jour : tout ce qui touche ce jour."""
    a, b = J.DAY, J.DAY + J.dt.timedelta(days=1)
    n = 0
    for kind, s, e, *_ in J.DAYS[day][1]:
        s, end = J.at(s), J.at(e) if e else J.at(J.DAYS[day][0]) if e is None else J.at(s)
        n += a <= s < b or (kind == "sleep" and s < b and end > a)
    return n


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--part", type=int, default=0, help="1 : journées, 2 : touchers, 0 : tout")
    ap.add_argument("--engine", default="chromium"); ap.add_argument("--base", default="http://localhost:8765"); ap.add_argument("--device", default="320,360,14,max")
    a = ap.parse_args(); out = os.path.join(HERE, "out", "frise-" + a.engine); os.makedirs(out, exist_ok=True); total = []

    def say(name, bad):
        print(("OK   " if not bad else "KO   ") + name, *bad, flush=True)
        if bad: total.append(name)

    with sync_playwright() as p:
        browser = getattr(p, a.engine).launch(**({"executable_path": "/usr/bin/google-chrome"} if a.engine == "chromium" and os.path.exists("/usr/bin/google-chrome") else {})); bench = J.Bench(browser, a.base)
        for size in a.device.split(",") if a.part != 2 else ():
            for day in J.DAYS:
                page = frise(bench, day, size, height=1800); got = page.evaluate(READ); want = shown(day)
                page.locator("main .jbody").screenshot(path=os.path.join(out, "jour-%s-%s.png" % (day.replace(" ", "-"), size)))
                say("%s %s, frise du jour" % (size, day), got["bad"] + ([] if got["n"] == want else ["%d saisies au lieu de %d" % (got["n"], want)]) + J.errors(page))
                page.locator(".seg:not(.mini) button").nth(1).click(); page.wait_for_timeout(500); bad = []
                for k in ("tout", "sommeil", "repas", "couche"):
                    page.locator('.wz-f [data-k="%s"]' % k).click(); page.wait_for_timeout(350); bad += ["%s : %s" % (k, x) for x in page.evaluate(WEEK)["bad"]]
                    if day in ("deux jours", "limites"): page.locator("main .jbody").screenshot(path=os.path.join(out, "semaine-%s-%s-%s.png" % (day.replace(" ", "-"), k, size)))
                say("%s %s, frise de la semaine" % (size, day), bad + J.errors(page)); page.context.close()

        if a.part == 1: browser.close(); print("%d problème(s)" % len(total)); sys.exit(1 if total else 0)
        # Les touchers : chaque saisie du jour ouvre son détail
        page = frise(bench, "limites", "14", height=1800); bad = []
        for el in page.locator("main .fz-e, main .fz-s").all():
            name = el.get_attribute("aria-label"); el.click(position={"x": 12, "y": 12}); page.wait_for_timeout(330)
            text = page.locator(".sheet").text_content() if page.locator(".sheet").count() else ""
            if not text or name[-5:] not in text: bad.append("%s ouvre « %s »" % (name, text[:80]))
            page.evaluate(SHUT); page.wait_for_timeout(330)
        say("toucher chaque saisie du jour : son détail", bad)
        note = page.locator('main .fz-e:has-text("Note")'); note.click(); page.wait_for_timeout(350)
        say("la note se lit en entier", [] if page.locator(".sheet .note-read").text_content().endswith("au pédiatre.") else [page.evaluate(TITLE)])
        page.screenshot(path=os.path.join(out, "detail-note.png"), clip={"x": 0, "y": 1300, "width": 390, "height": 500})
        page.locator('.sheet button:text-is("Modifier")').click(); page.wait_for_timeout(500)
        say("« Modifier » ouvre la fiche de la note", [] if page.evaluate(TITLE) == "Modifier la note" and page.locator(".sheet textarea").count() else [page.evaluate(TITLE)])
        page.locator(".sheet textarea").fill("Texte corrigé"); page.locator(".sheet .edit-acts .btn.primary").click(); page.wait_for_timeout(700)
        page.evaluate(SHUT); note.click(); page.wait_for_timeout(350)
        say("la note corrigée s'affiche", [] if page.locator(".sheet .note-read").text_content() == "Texte corrigé" else [page.locator(".sheet").text_content()]); page.evaluate(SHUT); page.wait_for_timeout(350)
        page.locator('main .fz-e:has-text("180")').click(); page.wait_for_timeout(350)
        page.screenshot(path=os.path.join(out, "detail-biberon.png"), clip={"x": 0, "y": 1300, "width": 390, "height": 500})
        t = page.locator(".sheet").text_content(); say("le biberon dit sa quantité, son lait, son heure et son auteur", [x for x in ("180", "ait maternel", "12:05", "par Capucine") if x not in t]); page.evaluate(SHUT); page.wait_for_timeout(350)
        page.locator("main .fz-e").first.focus(); page.keyboard.press("Enter"); page.wait_for_timeout(350); say("clavier : Entrée ouvre le détail", [] if page.locator(".sheet").count() else ["rien"]); page.evaluate(SHUT); page.wait_for_timeout(350)

        # La semaine : on touche à côté, la plus proche s'ouvre ; ce qui est masqué ne s'ouvre pas
        page.locator(".seg:not(.mini) button").nth(1).click(); page.wait_for_timeout(500)
        def tap(sel, dx=0):
            b = page.locator("main " + sel).last.bounding_box(); page.mouse.click(b["x"] + b["width"] / 2 + dx, b["y"] + b["height"] / 2); page.wait_for_timeout(350); t = page.evaluate(TITLE); page.evaluate(SHUT); page.wait_for_timeout(350); return t
        for sel, want in ((".wz-n:not(.rdv)", ("Note",)), (".wz-n.rdv", ("Vaccins", "Vaccin")), (".wz-m", ("Biberon", "Les 2 seins")), (".wz-d", ("Pipi", "Selles", "Pipi et selles")), (".wz-s", ("Sommeil", "Sommeil en cours"))):
            got = tap(sel, 2); say("semaine, toucher %s" % sel, [] if got in want else [got])
        page.locator('.wz-f [data-k="repas"]').click(); page.wait_for_timeout(400); got = tap(".wz-s"); say("semaine, Repas seuls : un sommeil ne s'ouvre pas", [] if "Sommeil" not in got else [got])
        page.locator(".wz-head button").nth(4).click(); page.wait_for_timeout(500); say("semaine, toucher un jour : sa frise", [] if page.locator("main .fz").count() else ["pas de frise"])
        say("touchers : aucune erreur", J.errors(page)); page.context.close()

        page = frise(bench, "limites", "14", role="lecteur", height=1800)
        page.locator('main .fz-e:has-text("Note")').click(); page.wait_for_timeout(350)
        say("lecture seule : la note se lit, sans « Modifier »", [] if page.locator(".sheet .note-read").count() and not page.locator('.sheet button:text-is("Modifier")').count() else [page.locator(".sheet").text_content()])
        page.context.close(); browser.close()
    print("%d problème(s)" % len(total)); sys.exit(1 if total else 0)


if __name__ == "__main__":
    main()
