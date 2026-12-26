"""Gloups : journal du jour de l'accueil (homeJournal, js/app.js), saisie par saisie.

  python3 tests/qa/journal.py --engine webkit|chromium [--base http://localhost:8765] [--part 1|2]

Partie 1 : des journées inventées, à heure fixe, avec toutes les sortes de saisies. À chaque taille d'écran, aucune saisie ni
information ne manque, rien n'est coupé, les heures sont alignées, dans le même sens et régulièrement espacées.
Partie 2 : les gestes (toucher, glisser, Rétablir, appui long, clic droit, clavier) et la lecture seule.
Captures : tests/qa/out/journal-<moteur>/. Code de sortie 1 si un problème est trouvé."""
import argparse, datetime as dt, json, os, sys
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
SIZES = {"320": (320, 568), "360": (360, 740), "se": (375, 667), "14": (390, 844), "15": (393, 852), "max": (430, 932)}
AXEL, CAPU = "11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222"
FAMILY, CHILD = "aaaaaaaa-0000-0000-0000-000000000001", "bbbbbbbb-0000-0000-0000-000000000001"
DAY = dt.datetime(2026, 12, 25, tzinfo=dt.timezone(dt.timedelta(hours=1)))
MEAL = {"id": "x", "type": "feed.bottle", "what": "le biberon de 13:40", "gap": 35}


def sign(name, level=None, **more):
    return {"kind": "obs", "sign": name, "level": level, "text": "s", **more}


def at(s):
    """« 14:35 » le jour même, « -1 22:10 » la veille, « 14:35:20 » avec des secondes."""
    d, h = ([0] + s.split(" "))[-2:]
    h, m, sec = (h.split(":") + [0])[:3]
    return DAY + dt.timedelta(days=int(d), hours=int(h), minutes=int(m), seconds=int(sec))


# Une saisie : type, début, fin (None = en cours, "" = pas de durée), données, auteur, ce qu'on doit lire (séparé par |).
# « ~ » devant un texte libre : il peut être coupé par « … », car il se lit en entier en le touchant ou en le modifiant.
# Attendu ensuite : les titres des éveils avec leur durée, de haut en bas.
DAYS = {
    "jour": ("16:46", [
        ("feed.bottle", "16:05", "", {"ml": 100, "milk": "breastmilk"}, CAPU, "Biberon|lait maternel|100 ml|par Capucine"),
        ("note", "15:40", "", {"text": "Vitamine D donnée. Penser à demander au pédiatre pour les croûtes de lait."}, CAPU, "~Vitamine D donnée.|par Capucine"),
        ("diaper", "15:30", "", {"pee": True}, AXEL, "Pipi|par Axel"),
        ("sleep", "14:35", "15:20", {}, AXEL, "15:20|Sommeil|45 min|par Axel"),
        ("diaper", "13:50", "", {"pee": True, "poo": True, "color": "yellow", "photo": True}, AXEL, "Pipi et selles|jaune|par Axel"),
        ("feed.breast", "13:37", "14:07", {"side": "right"}, CAPU, "Sein droit|30 min|par Capucine"),
        ("sleep", "11:20", "13:30", {}, AXEL, "13:30|Sommeil|2 h 10|par Axel"),
        ("diaper", "11:10", "", {"pee": True}, AXEL, "Pipi|par Axel"),
        ("feed.bottle", "10:05", "", {"ml": 90, "milk": "formula"}, CAPU, "Biberon|lait infantile|90 ml|par Capucine"),
        ("sleep", "8:35", "9:50", {}, AXEL, "09:50|Sommeil|1 h 15|par Axel"),
        ("diaper", "7:25", "", {"poo": True}, AXEL, "Selles|par Axel"),
        ("sleep", "3:50", "7:00", {}, AXEL, "07:00|Sommeil|3 h 10|par Axel"),
    ], ["Éveil en cours 1 h 26", "Éveil 1 h 05", "Éveil 1 h 30", "Éveil 1 h 35"]),
    "precisions": ("16:46", [
        ("feed.breast", "16:40", None, {"side": "left"}, CAPU, "Sein gauche|en cours|6 min|par Capucine"),
        ("feed.pump", "16:05", "16:20", {"ml": 80, "side": "left"}, CAPU, "Tire-lait|sein gauche|80 ml|15 min|par Capucine"),
        ("diaper", "15:50", "", {"pee": True, "poo": True, "color": "mustard", "texture": "seedy"}, AXEL, "Pipi et selles|moutarde|grumeleuse|par Axel"),
        ("diaper", "15:35", "", {"poo": True, "color": "white", "texture": "liquid"}, CAPU, "Selles|blanc ou mastic|liquide|par Capucine"),
        ("sleep", "14:35", "15:20", {"place": "crib"}, AXEL, "15:20|Sommeil|berceau ou lit|45 min|par Axel"),
        ("note", "14:20", "", {"kind": "obs", "sign": "regurg", "level": 2, "text": "s", "meal": MEAL}, AXEL, "Régurgitation|moyen|35 min après le biberon|par Axel"),
        ("note", "14:10", "", {"kind": "obs", "sign": "none", "of": "reflux", "text": "s", "meal": MEAL}, CAPU, "Rien à signaler|(reflux)|35 min après le biberon|par Capucine"),
        ("note", "14:05", "", {"kind": "solid", "foods": [{"id": "carotte", "name": "Carotte"}, {"id": "pomme", "name": "Pomme"}], "text": "s"}, AXEL, "Solide|Carotte, Pomme|par Axel"),
        ("bath", "13:55", "14:05", {}, AXEL, "Bain|10 min|par Axel"),
        ("feed.breast", "13:36", "13:49", {"side": "both"}, CAPU, "Les 2 seins|13 min|par Capucine"),
        ("cry", "13:32", "13:35", {}, AXEL, "Pleurs|3 min|par Axel"),
        ("sleep", "11:20", "13:30", {"place": "arms"}, AXEL, "13:30|Sommeil|dans les bras|2 h 10|par Axel"),
    ], ["Éveil en cours 1 h 26", "Éveil 1 h 05"]),
    "rares": ("16:46", [
        ("feed.pump", "16:31", None, {"side": "both"}, CAPU, "Tire-lait|en cours|les 2 seins|15 min|par Capucine"),
        ("feed.bottle", "16:20", "", {"milk": "breastmilk"}, None, "Biberon|lait maternel"),
        ("feed.breast", "16:05", "", {}, AXEL, "Tétée|par Axel"),
        ("note", "15:50", "", {"kind": "obs", "sign": "autre", "label": "Yeux qui coulent le matin au réveil", "level": 3, "text": "s"}, AXEL, "~Yeux qui coulent|fort|par Axel"),
        ("note", "15:45", "", {"kind": "obs", "sign": "gaz", "night": True, "level": 3, "text": "s"}, AXEL, "Ventre dur, gaz|cette nuit|plusieurs|par Axel"),
        ("medoc", "15:40", "", {}, AXEL, "medoc|par Axel"),
        ("diaper", "15:30", "", {"pee": True}, None, "Pipi"),
        ("note", "15:25", "", {"text": ""}, AXEL, "Note|par Axel"),
        ("note", "15:22", "", {"text": "<b>gras</b> & « guillemets »"}, AXEL, "~<b>gras</b> & « guillemets »|par Axel"),
        ("sleep", "14:35", "15:20", {"place": "carrier"}, None, "15:20|Sommeil|porte-bébé|45 min"),
        ("feed.bottle", "14:00", "", {"ml": 30, "milk": "formula"}, AXEL, "Biberon|lait infantile|30 ml|par Axel"),
        ("sleep", "9:00", "13:40", {}, CAPU, "13:40|Sommeil|4 h 40|par Capucine"),
    ], ["Éveil en cours 1 h 26", "Éveil 55 min"]),
    # Saisies faites pendant un sommeil : écrites sur sa bande, dont l'heure du haut porte alors le mot « Réveil » ; sommeil en cours : une ligne
    "pendant": ("23:10", [
        ("diaper", "22:30", "", {"pee": True}, AXEL, "Pipi|par Axel"),
        ("sleep", "21:40", None, {"place": "stroller"}, CAPU, "Sommeil|en cours|poussette|1 h 30|par Capucine"),
        ("feed.breast", "21:10", "21:35", {"side": "right"}, CAPU, "Sein droit|25 min|par Capucine"),
        ("diaper", "18:05", "", {"pee": True, "poo": True, "color": "green", "texture": "soft"}, AXEL, "Pipi et selles|vert|molle|par Axel"),
        ("feed.breast", "17:10", "17:22", {"side": "left"}, CAPU, "Sein gauche|12 min|par Capucine"),
        ("sleep", "16:30", "19:20", {"place": "arms"}, CAPU, "19:20|Réveil|Sommeil|dans les bras|2 h 50|par Capucine"),
        ("note", "15:15", "", {"text": "A bougé."}, AXEL, "A bougé.|par Axel"),
        ("sleep", "14:35", "15:50", {}, AXEL, "15:50|Réveil|Sommeil|1 h 15|par Axel"),
        ("feed.bottle", "13:40", "", {"ml": 120, "milk": "formula"}, CAPU, "Biberon|lait infantile|120 ml|par Capucine"),
        ("sleep", "11:20", "13:30", {}, AXEL, "13:30|Sommeil|2 h 10|par Axel"),
        ("diaper", "9:20", "", {"pee": True}, AXEL, "Pipi|par Axel"),
        ("sleep", "8:35", "9:50", {}, AXEL, "09:50|Réveil|Sommeil|1 h 15|par Axel"),
    ], ["Éveil 2 h 20", "Éveil 1 h 05"]),
    # Un signe noté pendant un sommeil, d'autres pendant les éveils. Heures avec des secondes, comme en vrai : la durée d'un éveil terminé est
    # l'écart entre les deux heures qu'on lit (23:22 à 23:54 : 32 min)
    "signes": ("4:26", [
        ("sleep", "-1 23:54:50", None, {}, AXEL, "Sommeil|en cours|4 h 31|par Axel"),
        ("feed.bottle", "-1 23:44:12", "", {"ml": 120, "milk": "formula"}, AXEL, "Biberon|lait infantile|120 ml|par Axel"),
        ("diaper", "-1 23:36:30", "", {"pee": True, "poo": True, "color": "green", "texture": "seedy"}, CAPU, "Pipi et selles|vert|grumeleuse|par Capucine"),
        ("note", "-1 21:04:20", "", sign("none", of="reflux", meal={**MEAL, "gap": 59}), AXEL, "Rien à signaler|(reflux)|59 min après le biberon|par Axel"),
        ("sleep", "-1 20:59:05", "-1 23:22:05", {}, CAPU, "23:22|Réveil|Sommeil|2 h 23|par Capucine"),
        ("feed.bottle", "-1 20:05:40", "", {"ml": 120, "milk": "breastmilk"}, CAPU, "Biberon|lait maternel|120 ml|par Capucine"),
        ("note", "-1 19:35:20", "", sign("none", of="peau"), AXEL, "Rien à signaler|(rougeurs)|par Axel"),
        ("note", "-1 19:35:10", "", sign("none", of="reflux", meal={**MEAL, "what": "la tétée de 18:58", "gap": 37}), AXEL, "Rien à signaler|(reflux)|37 min après la tétée|par Axel"),
        ("diaper", "-1 18:20", "", {"pee": True}, AXEL, "Pipi|par Axel"),
        ("note", "-1 17:55:30", "", sign("reflux", 2, meal={**MEAL, "gap": 56}), AXEL, "Reflux|moyen|56 min après le biberon|par Axel"),
        ("sleep", "-1 17:09:50", "-1 17:55:10", {}, AXEL, "17:55|Sommeil|45 min|par Axel"),
        ("feed.breast", "-1 16:40", "-1 16:58", {"side": "left"}, CAPU, "Sein gauche|18 min|par Capucine"),
    ], ["Éveil 32 min", "Éveil 3 h 04", "Éveil"]),
    # Toutes les sortes de signes, pendant une même nuit
    "signes nuit": ("6:30", [
        ("note", "5:40", "", sign("reflux", 3, meal=MEAL), AXEL, "Reflux|fort|35 min après le biberon|par Axel"),
        ("note", "5:10", "", sign("regurg", 1, meal={**MEAL, "what": "la tétée de 04:50", "gap": 5}), CAPU, "Régurgitation|léger|5 min après la tétée|par Capucine"),
        ("note", "4:20", "", sign("rot", 2), AXEL, "Rot difficile|moyen|par Axel"),
        ("note", "3:30", "", sign("gaz", 3, night=True), AXEL, "Ventre dur, gaz|cette nuit|plusieurs|par Axel"),
        ("note", "2:45", "", sign("hoquet", 1), CAPU, "Hoquet|léger|par Capucine"),
        ("note", "1:50", "", sign("toux", 2), AXEL, "Toux|moyen|par Axel"),
        ("note", "0:40", "", sign("peau", 3), AXEL, "Rougeurs|fort|par Axel"),
        ("note", "-1 23:20", "", sign("selles", 2), CAPU, "Selles inhabituelles|moyen|par Capucine"),
        ("note", "-1 22:15", "", sign("autre", 1, label="Yeux qui coulent"), AXEL, "Yeux qui coulent|léger|par Axel"),
        ("note", "-1 21:05", "", sign("none", of="hoquet"), AXEL, "Rien à signaler|(hoquet)|par Axel"),
        ("sleep", "-1 19:30", "6:05", {"place": "crib"}, CAPU, "06:05|Réveil|Sommeil|berceau ou lit|10 h 35|par Capucine"),
        ("feed.bottle", "-1 19:00", "", {"ml": 150, "milk": "formula"}, AXEL, "Biberon|lait infantile|150 ml|par Axel"),
    ], ["Éveil"]),
    # Nuit à cheval sur minuit, saisie faite à la minute du réveil
    "minuit": ("6:20", [
        ("feed.bottle", "6:10", "", {"ml": 150, "milk": "formula"}, AXEL, "Biberon|lait infantile|150 ml|par Axel"),
        ("sleep", "2:50", "6:10", {}, AXEL, "06:10|Sommeil|3 h 20|par Axel"),
        ("feed.bottle", "2:30", "", {"ml": 120, "milk": "formula"}, CAPU, "Biberon|lait infantile|120 ml|par Capucine"),
        ("sleep", "-1 23:15", "2:20", {}, CAPU, "02:20|Sommeil|3 h 05|par Capucine"),
        ("diaper", "-1 22:50", "", {"pee": True}, CAPU, "Pipi|par Capucine"),
    ], ["Éveil en cours 10 min", "Éveil 30 min", "Éveil"]),
    # Une famille qui ne note pas les sommeils : la liste, sans titre d'éveil
    "sans sommeil": ("16:46", [
        ("feed.bottle", "16:05", "", {"ml": 100, "milk": "breastmilk"}, CAPU, "Biberon|lait maternel|100 ml|par Capucine"),
        ("diaper", "13:50", "", {"pee": True}, AXEL, "Pipi|par Axel"),
        ("feed.breast", "9:10", "9:30", {"side": "left"}, CAPU, "Sein gauche|20 min|par Capucine"),
    ], []),
    # Dernier sommeil noté il y a plus de 12 h : pas d'éveil annoncé
    "oubli": ("23:30", [
        ("feed.bottle", "22:05", "", {"ml": 100, "milk": "breastmilk"}, CAPU, "Biberon|lait maternel|100 ml|par Capucine"),
        ("sleep", "7:00", "9:00", {}, AXEL, "09:00|Sommeil|2 h|par Axel"),
    ], []),
}

READ = """() => {
  const list = document.querySelector('main .list'), L = list.getBoundingClientRect(), seen = (n) => [...n.childNodes].map((c) => c.nodeType === 3 ? c.data : c.nodeType !== 1 || c.matches('.del, .sr-only, svg') || getComputedStyle(c).display === 'none' ? '' : ' ' + seen(c)).join('');
  // Saisie dont le texte prend trois lignes : la moitié de ce qu'elle a en plus des 38 px, au-dessus et en dessous de son heure
  const more = (e) => e.matches('.jl-h, .jl-hs *') ? 0 : (e.closest('.item').offsetHeight - 38) / 2;
  const mid = (e) => { const r = e.getBoundingClientRect(); return [Math.round((r.left - L.left) * 10) / 10, Math.round((r.top + r.height / 2 - L.top) * 10) / 10]; };
  return {
    rows: [...list.querySelectorAll('.item')].map((e) => ({ type: e.dataset.type, text: seen(e).replace(/\\s+/g, ' ').trim(), when: [...e.querySelectorAll('.when')].map((w) => [w.textContent, ...mid(w)]), photo: !!e.querySelector('.has-pic'),
      cut: [...e.querySelectorAll('.what b, .what span, .jl-v')].filter((x) => getComputedStyle(x).display !== 'inline' && x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent),
      out: [...e.querySelectorAll('.when, .jl-pic, .fi, .what, .jl-v, .has-pic')].some((x) => { const r = x.getBoundingClientRect(), b = e.getBoundingClientRect(); return r.top < b.top - 1 || r.bottom > b.bottom + 1 || r.right > b.right + 1; }) })),
    titles: [...list.querySelectorAll('.jl-h')].map((e) => [...e.children].map((x) => x.textContent.replace(/\\s+/g, ' ')).join(' ')),
    // De haut en bas : heures et titres, pour vérifier l'écart entre deux lignes qui se suivent (sauf sous un sommeil dont le texte prend trois lignes)
    flow: [...list.querySelectorAll('.when, .jl-h')].map((e) => [e.matches('.jl-h') ? '' : e.textContent, ...mid(e), e.matches('.tall > .jl-s .when:last-child'), more(e)]).sort((a, b) => a[2] - b[2]),
    // Sommeils qui contiennent des saisies : leurs heures de haut en bas, et les saisies qui font un trou dans la bande (fond à elles) ou en débordent
    bands: [...list.querySelectorAll('.jl-g')].map((g) => { const z = g.querySelector('.jl-s .item').getBoundingClientRect(); return {
      hours: [...g.querySelectorAll('.when')].map((w) => [w.textContent, mid(w)[1], more(w)]).sort((a, b) => a[1] - b[1]),
      holes: [...g.children].filter((c) => !c.matches('.jl-s')).filter((c) => { const r = c.getBoundingClientRect(), s = getComputedStyle(c.querySelector('.item')); return s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none' || r.left < z.left - .5 || r.right > z.right + .5 || r.top < z.top + 30 || r.bottom > z.bottom - 30; }).map((c) => c.querySelector('.when').textContent) }; }),
    wide: document.documentElement.scrollWidth > innerWidth }; }"""


def events(rows):
    out = []
    for i, (kind, a, b, data, by, _) in enumerate(rows):
        a = at(a)
        out.append({"id": "q%02d" % i, "family_id": FAMILY, "child_id": CHILD, "type": kind, "started_at": a.isoformat(), "ended_at": None if b is None else (at(b) if b else a).isoformat(), "data": {"v": 1, **data}, "created_by": by})
    return out


def plain(s):
    return " ".join(s.lower().split())


class Bench:
    def __init__(self, browser, base):
        self.browser, self.base = browser, base

    def open(self, day, size, role=None, height=None, motion="reduce"):
        now, rows, _ = DAYS[day]
        w, h = SIZES[size]
        ctx = self.browser.new_context(viewport={"width": w, "height": height or h}, device_scale_factor=2, has_touch=True, locale="fr-FR", timezone_id="Europe/Paris", reduced_motion=motion)
        ctx.route("https://accounts.google.com/**", lambda r: r.abort())
        page = ctx.new_page()
        page.errs = []
        page.on("pageerror", lambda e: page.errs.append(str(e)) if "gis is not defined" not in str(e) else None)
        page.clock.set_fixed_time(at(now))
        page.add_init_script("window.GLOUPS_QA = %s;" % json.dumps({"events": events(rows), "role": role}))
        page.goto(self.base + "/?qa=auth")
        page.wait_for_selector("main .list .item")
        page.wait_for_timeout(500)
        # Le bouton + et la barre du bas flottent au-dessus de la liste : retirés pour les captures et les gestes
        page.add_style_tag(content=".fab-root, .dock-wrap, .pills { display: none !important }")
        return page


def check_day(got, day, size):
    """Compare ce qui est affiché à ce qui est attendu ; rend la liste des problèmes."""
    _, rows, titles = DAYS[day]
    bad, left = [], list(got["rows"])
    for kind, a, b, _, _, words in rows:
        start = at(a).strftime("%H:%M")
        r = next((x for x in left if x["when"][-1][0] == start and x["when"][0][0] == (at(b).strftime("%H:%M") if kind == "sleep" and b else start)), None)
        if not r:
            bad.append("%s %s absent" % (start, words)); continue
        left.remove(r)
        text, free = plain(r["text"]), "~" in words
        for word in words.split("|"):
            word = plain(word.lstrip("~"))
            # Sur un très petit écran, « lait maternel » devient « maternel »
            if word not in text and not (size == "320" and word.startswith("lait ") and word[5:] in text):
                bad.append("%s : « %s » manque dans « %s »" % (start, word, r["text"]))
        cut = [c for c in r["cut"] if not free]
        if cut: bad.append("%s : texte coupé %s" % (start, cut))
        if r["out"]: bad.append("%s : un élément sort de la ligne" % start)
        if kind == "sleep" and ("réveil" in text) != ("Réveil" in words): bad.append("%s : « Réveil » %s" % (start, "en trop" if "réveil" in text else "manque"))
    if left: bad.append("en trop : %s" % [x["text"] for x in left])
    if got["titles"] != titles: bad.append("titres %s au lieu de %s" % (got["titles"], titles))
    if got["wide"]: bad.append("la page défile en largeur")
    # Toutes les heures dans une colonne, de la plus récente à la plus ancienne, avec le même écart de 38 px entre deux lignes qui se suivent
    flow = got["flow"]
    xs = {round(f[1]) for f in flow if f[0]}
    if max(xs) - min(xs) > 1: bad.append("heures mal alignées : %s" % sorted(xs))
    if size != "320":
        gaps = [(p[0], n[0], round(n[2] - p[2] - p[4] - n[4], 1)) for p, n in zip(flow, flow[1:]) if p[0] and n[0] and not p[3]]
        # Entre deux blocs (avant ou après une zone de sommeil), 3 à 6 px d'air en plus
        odd = [g for g in gaps if not 37.4 <= g[2] <= 44.6]
        if odd: bad.append("écart irrégulier entre deux heures : %s" % odd)
        # Dans la bande d'un sommeil, il n'y a pas de bloc : 38 px partout
        for b in got["bands"]:
            odd = [(p[0], n[0], round(n[1] - p[1], 1)) for p, n in zip(b["hours"], b["hours"][1:]) if not 37.4 <= n[1] - p[1] - p[2] - n[2] <= 38.6]
            if odd: bad.append("écart irrégulier pendant un sommeil : %s" % odd)
    for b in got["bands"]:
        if b["holes"]: bad.append("bande du sommeil coupée par %s" % b["holes"])
    return bad


def errors(page):
    return page.errs + page.evaluate("() => window.__qa.errors")


def part_days(bench, out, sizes, say):
    for size in sizes:
        for day in DAYS:
            page = bench.open(day, size, height=1500)
            bad = check_day(page.evaluate(READ), day, size) + errors(page)
            page.locator("main .list").screenshot(path=os.path.join(out, "%s-%s.png" % (day.replace(" ", "-"), size)))
            say(size + " " + day, bad)
            page.context.close()


def part_gestures(bench, out, say):
    page = bench.open("jour", "14", height=1500, motion="no-preference")
    row = lambda t: page.locator('.list .item:has(.when:text-is("%s"))' % t).last
    hours = lambda: page.evaluate("() => [...document.querySelectorAll('.list .item')].map((e) => [...e.querySelectorAll('.when')].pop().textContent)")
    title = lambda: page.evaluate("() => (document.querySelector('.sheet h2') || {}).textContent || ''")

    def shut():
        page.evaluate("() => { const b = [...document.querySelectorAll('.sheet button')].find((x) => x.textContent === 'Fermer'); if (b) b.click(); }")
        page.wait_for_timeout(450)

    def grab(t):
        b = row(t).bounding_box()
        page.mouse.move(b["x"] + b["width"] * 0.8, b["y"] + b["height"] - 14); page.mouse.down()
        return b["x"] + b["width"] * 0.8, b["y"] + b["height"] - 14

    def slide(t, dx):
        x, y = grab(t)
        for i in range(1, 11): page.mouse.move(x + dx * i / 10, y)
        page.mouse.up(); page.wait_for_timeout(700)

    first = hours()
    slide("15:30", -60)
    say("glisser à moitié : la ligne revient", [] if hours() == first else [hours()])
    for t in ("15:30", "14:35"):
        slide(t, -240)
        say("glisser %s : supprimée, avec « Rétablir »" % t, [] if t not in hours() and page.locator(".toast").text_content() == "Saisie suppriméeRétablir" else [hours()])
        page.locator(".toast button").click(); page.wait_for_timeout(500)
        say("Rétablir %s : à la même place" % t, [] if hours() == first else [hours()])
    for t, want in (("16:05", "Modifier le biberon"), ("15:40", "Modifier la note"), ("15:30", "Modifier la couche"), ("14:35", "Modifier le sommeil"), ("13:37", "Modifier la tétée")):
        grab(t); page.wait_for_timeout(650); page.mouse.up(); page.wait_for_timeout(350)
        say("appui long %s : « %s »" % (t, want), [] if title() == want else [title()]); shut()
    row("15:40").click(position={"x": 150, "y": 16}); page.wait_for_timeout(400)
    say("toucher une note : son texte entier", [] if "croûtes de lait" in (page.locator(".sheet").text_content() or "") else [title()]); shut()
    row("13:50").click(position={"x": 150, "y": 16}); page.wait_for_timeout(400)
    say("toucher une couche avec photo : la photo", [] if title().startswith("Pipi et selles") else [title()]); shut()
    for t in ("16:05", "15:30", "14:35", "13:37"):
        row(t).click(position={"x": 150, "y": 16}); page.wait_for_timeout(200)
        say("toucher %s : rien ne s'ouvre" % t, [title()] if title() else [])
    named = page.evaluate("() => [...document.querySelectorAll('.list .item[role=button]')].map((e) => [e.getAttribute('aria-label'), e.tabIndex])")
    say("lignes à lire annoncées", [] if named == [["Lire la note", 0], ["Voir la photo des selles", 0]] else named)
    row("15:40").focus(); page.keyboard.press("Enter"); page.wait_for_timeout(400)
    say("clavier : Entrée lit la note", [] if title() == "Note" else [title()]); shut()
    row("11:10").locator(".del").evaluate("(e) => e.click()"); page.wait_for_timeout(500)
    say("lecteur d'écran : supprimer sans glisser", [] if hours() == [t for t in first if t != "11:10"] else [hours()])
    row("15:40").click(button="right", position={"x": 150, "y": 16}); page.wait_for_timeout(400)
    say("clic droit : modifier", [] if title() == "Modifier la note" else [title()])
    say("aucune erreur", errors(page))
    page.context.close()

    # Un signe noté pendant un sommeil : mêmes gestes, sur la bande lilas
    page = bench.open("signes", "14", height=1500, motion="no-preference")
    first = hours()
    look = lambda: page.evaluate("() => { const i = document.querySelector('.jl-g > :not(.jl-s) .item'), s = getComputedStyle(i); return [s.backgroundColor, getComputedStyle(i, '::before').opacity]; }")
    inside = lambda: page.evaluate("() => [...document.querySelectorAll('.jl-g > :not(.jl-s) .when')].map((e) => e.textContent)")
    rest = look()
    x, y = grab("21:04")
    for i in range(1, 11): page.mouse.move(x - 6 * i, y)
    page.wait_for_timeout(60); held = look()
    page.mouse.up(); page.wait_for_timeout(700)
    say("signe pendant un sommeil, glissé : il emporte son morceau de bande, puis revient", [] if rest == ["rgba(0, 0, 0, 0)", "0"] and held == ["rgb(239, 236, 250)", "1"] and look() == rest and hours() == first else [rest, held, look(), hours()])
    for t, stay in (("21:04", []), ("20:59", ["21:04"])):
        slide(t, -240)
        say("glisser %s, pendant un sommeil : supprimé, le reste ne bouge pas" % t, [] if hours() == [x for x in first if x != t] and inside() == [] else [hours(), inside()])
        page.locator(".toast button").click(); page.wait_for_timeout(500)
        say("Rétablir %s : à la même place" % t, [] if hours() == first and inside() == ["21:04"] else [hours(), inside()])
    for t, want in (("21:04", "Modifier le signe"), ("20:59", "Modifier le sommeil")):
        grab(t); page.wait_for_timeout(650); page.mouse.up(); page.wait_for_timeout(350)
        say("appui long %s : « %s »" % (t, want), [] if title() == want else [title()]); shut()
    b = page.locator(".jl-w").bounding_box()
    page.mouse.move(b["x"] + 20, b["y"] + 12); page.mouse.down(); page.wait_for_timeout(650); page.mouse.up(); page.wait_for_timeout(350)
    say("appui long sur « Réveil » : « Modifier le sommeil »", [] if title() == "Modifier le sommeil" else [title()]); shut()
    say("aucune erreur", errors(page))
    page.context.close()

    page = bench.open("jour", "14", role="lecteur", height=1500)
    say("lecture seule : tout est affiché", check_day(page.evaluate(READ), "jour", "14"))
    say("lecture seule : rien à glisser ni à supprimer", page.evaluate("() => [...document.querySelectorAll('.list .swipe, .list .del')].map((e) => e.className)"))
    row = lambda t: page.locator('.list .item:has(.when:text-is("%s"))' % t).last
    row("15:40").click(position={"x": 150, "y": 16}); page.wait_for_timeout(400)
    say("lecture seule : la note se lit", [] if page.locator(".sheet .note-read").count() else ["fiche absente"])
    page.screenshot(path=os.path.join(out, "lecture-seule.png"))
    page.context.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--engine", default="chromium"); ap.add_argument("--base", default="http://localhost:8765")
    ap.add_argument("--device", default=",".join(SIZES)); ap.add_argument("--part", type=int, default=0, help="1 : journées, 2 : gestes, 0 : tout")
    a = ap.parse_args()
    out = os.path.join(HERE, "out", "journal-" + a.engine); os.makedirs(out, exist_ok=True)
    total = []

    def say(name, bad):
        print(("OK   " if not bad else "KO   ") + name, *bad, flush=True)
        if bad: total.append(name)

    with sync_playwright() as p:
        opts = {"executable_path": "/usr/bin/google-chrome"} if a.engine == "chromium" and os.path.exists("/usr/bin/google-chrome") else {}
        browser = getattr(p, a.engine).launch(**opts)
        bench = Bench(browser, a.base)
        if a.part != 2: part_days(bench, out, a.device.split(","), say)
        if a.part != 1: part_gestures(bench, out, say)
        browser.close()
    print("%d problème(s)" % len(total)); sys.exit(1 if total else 0)


if __name__ == "__main__":
    main()
