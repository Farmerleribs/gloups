"""Gloups : journal du jour de l'accueil (homeJournal, js/app.js), saisie par saisie.

  python3 tests/qa/journal.py --engine webkit|chromium [--base http://localhost:8765] [--part 1|2]

Partie 1 : des journées inventées, à heure fixe, avec toutes les sortes de saisies. À chaque taille d'écran, aucune saisie ni
information ne manque, rien n'est coupé, les heures sont alignées, dans le même sens et régulièrement espacées, et la lune ouverte
d'un sommeil est d'un seul tenant au pixel près.
Partie 2 : les gestes (toucher, glisser, Rétablir, appui long, clic droit, clavier) et la lecture seule.
Captures : tests/qa/out/journal-<moteur>/. Code de sortie 1 si un problème est trouvé."""
import argparse, base64, datetime as dt, json, os, sys
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
# Largeur, hauteur et pixels par point de l'écran : un défaut d'un pixel peut n'exister qu'à l'une des deux finesses
SIZES = {"320": (320, 568, 2), "360": (360, 740, 3), "se": (375, 667, 2), "14": (390, 844, 3), "15": (393, 852, 3), "max": (430, 932, 3)}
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
# None : saisie qui ne se montre pas sur l'accueil (« Rien à signaler », ou avant le début de la journée) ; l'onglet Journal les a toutes.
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
        ("note", "14:10", "", {"kind": "obs", "sign": "none", "of": "reflux", "text": "s", "meal": MEAL}, CAPU, None),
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
    # Saisies faites pendant un sommeil, fini ou en cours : logées dans sa lune, leur heure à côté de leur nom
    "pendant": ("23:10", [
        ("diaper", "22:30", "", {"pee": True}, AXEL, "Pipi|par Axel"),
        ("sleep", "21:40", None, {"place": "stroller"}, CAPU, "Sommeil|en cours|poussette|1 h 30|par Capucine"),
        ("feed.breast", "21:10", "21:35", {"side": "right"}, CAPU, "Sein droit|25 min|par Capucine"),
        ("diaper", "18:05", "", {"pee": True, "poo": True, "color": "green", "texture": "soft"}, AXEL, "Pipi et selles|vert|molle|par Axel"),
        ("feed.breast", "17:10", "17:22", {"side": "left"}, CAPU, "Sein gauche|12 min|par Capucine"),
        ("sleep", "16:30", "19:20", {"place": "arms"}, CAPU, "19:20|Sommeil|dans les bras|2 h 50|par Capucine"),
        ("note", "15:15", "", {"text": "A bougé."}, AXEL, "A bougé.|par Axel"),
        ("sleep", "14:35", "15:50", {}, AXEL, "15:50|Sommeil|1 h 15|par Axel"),
        ("feed.bottle", "13:40", "", {"ml": 120, "milk": "formula"}, CAPU, "Biberon|lait infantile|120 ml|par Capucine"),
        ("sleep", "11:20", "13:30", {}, AXEL, "13:30|Sommeil|2 h 10|par Axel"),
        ("diaper", "9:20", "", {"pee": True}, AXEL, "Pipi|par Axel"),
        ("sleep", "8:35", "9:50", {}, AXEL, "09:50|Sommeil|1 h 15|par Axel"),
    ], ["Éveil 2 h 20", "Éveil 1 h 05"]),
    # Un signe noté pendant un sommeil, d'autres pendant les éveils (heures inventées, avec des secondes) : la durée d'un éveil terminé est
    # l'écart entre les deux heures qu'on lit (22:30 à 23:08 : 38 min)
    "signes": ("3:40", [
        ("sleep", "-1 23:08:50", None, {}, AXEL, "Sommeil|en cours|4 h 31|par Axel"),
        ("feed.bottle", "-1 22:55:12", "", {"ml": 150, "milk": "formula"}, AXEL, "Biberon|lait infantile|150 ml|par Axel"),
        ("diaper", "-1 22:47:30", "", {"pee": True, "poo": True, "color": "mustard", "texture": "liquid"}, CAPU, "Pipi et selles|moutarde|liquide|par Capucine"),
        ("note", "-1 20:50:20", "", sign("reflux", 1, meal={**MEAL, "gap": 45}), AXEL, "Reflux|léger|45 min après le biberon|par Axel"),
        ("note", "-1 20:35:40", "", sign("none", of="peau"), CAPU, None),
        ("sleep", "-1 20:20:05", "-1 22:30:05", {}, CAPU, "22:30|Sommeil|2 h 10|par Capucine"),
        ("feed.bottle", "-1 19:50:40", "", {"ml": 90, "milk": "breastmilk"}, CAPU, "Biberon|lait maternel|90 ml|par Capucine"),
        ("note", "-1 19:10:20", "", sign("none", of="peau"), AXEL, None),
        ("note", "-1 19:10:10", "", sign("none", of="reflux", meal={**MEAL, "what": "la tétée de 18:30", "gap": 25}), AXEL, None),
        ("diaper", "-1 18:00", "", {"pee": True}, AXEL, "Pipi|par Axel"),
        ("note", "-1 17:15:30", "", sign("reflux", 2, meal={**MEAL, "gap": 50}), AXEL, "Reflux|moyen|50 min après le biberon|par Axel"),
        ("sleep", "-1 16:05:50", "-1 17:15:10", {}, AXEL, "17:15|Sommeil|1 h 09|par Axel"),
        ("feed.breast", "-1 15:30", "-1 15:45", {"side": "left"}, CAPU, "Sein gauche|15 min|par Capucine"),
    ], ["Éveil 38 min", "Éveil 3 h 05", "Éveil"]),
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
        ("note", "-1 21:05", "", sign("none", of="hoquet"), AXEL, None),
        ("sleep", "-1 19:30", "6:05", {"place": "crib"}, CAPU, "06:05|Sommeil|berceau ou lit|10 h 35|par Capucine"),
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
    # La journée entière, même longue, et la nuit commencée la veille avec ce qu'on y a noté ; ce qui la précède n'y est plus
    "longue": ("23:50", [
        ("diaper", "23:41", "", {"pee": True, "poo": True, "color": "yellow"}, AXEL, "Pipi et selles|jaune|par Axel"),
        ("feed.bottle", "23:05", "", {"ml": 130, "milk": "formula"}, CAPU, "Biberon|lait infantile|130 ml|par Capucine"),
        ("sleep", "20:45", "22:40", {}, AXEL, "22:40|Sommeil|1 h 55|par Axel"),
        ("note", "20:31", "", sign("reflux", 2, meal={**MEAL, "gap": 80}), AXEL, "Reflux|moyen|80 min après le biberon|par Axel"),
        ("diaper", "20:05", "", {"pee": True}, CAPU, "Pipi|par Capucine"),
        ("sleep", "19:20", "19:50", {}, AXEL, "19:50|Sommeil|30 min|par Axel"),
        ("feed.breast", "18:55", "19:10", {"side": "right"}, CAPU, "Sein droit|15 min|par Capucine"),
        ("note", "18:30", "", {"text": "Promenade au parc."}, AXEL, "Promenade au parc.|par Axel"),
        ("diaper", "17:55", "", {"poo": True}, AXEL, "Selles|par Axel"),
        ("sleep", "16:10", "17:25", {}, CAPU, "17:25|Sommeil|1 h 15|par Capucine"),
        ("feed.bottle", "15:35", "", {"ml": 110, "milk": "breastmilk"}, AXEL, "Biberon|lait maternel|110 ml|par Axel"),
        ("diaper", "15:20", "", {"pee": True}, AXEL, "Pipi|par Axel"),
        ("note", "15:05", "", sign("none", of="reflux", meal=MEAL), AXEL, None),
        ("bath", "14:50", "15:00", {}, CAPU, "Bain|10 min|par Capucine"),
        ("sleep", "12:40", "14:30", {}, AXEL, "14:30|Sommeil|1 h 50|par Axel"),
        ("feed.breast", "12:15", "12:32", {"side": "left"}, CAPU, "Sein gauche|17 min|par Capucine"),
        ("diaper", "11:55", "", {"pee": True, "poo": True}, AXEL, "Pipi et selles|par Axel"),
        ("sleep", "10:20", "11:30", {}, AXEL, "11:30|Sommeil|1 h 10|par Axel"),
        ("feed.bottle", "9:45", "", {"ml": 100, "milk": "formula"}, CAPU, "Biberon|lait infantile|100 ml|par Capucine"),
        ("note", "9:30", "", {"text": "Vitamine D donnée."}, CAPU, "Vitamine D donnée.|par Capucine"),
        ("diaper", "9:10", "", {"pee": True}, AXEL, "Pipi|par Axel"),
        ("sleep", "7:05", "8:50", {}, AXEL, "08:50|Sommeil|1 h 45|par Axel"),
        ("feed.breast", "6:30", "6:48", {"side": "right"}, CAPU, "Sein droit|18 min|par Capucine"),
        ("diaper", "6:20", "", {"poo": True}, AXEL, "Selles|par Axel"),
        ("sleep", "3:30", "6:00", {}, CAPU, "06:00|Sommeil|2 h 30|par Capucine"),
        ("feed.bottle", "3:00", "", {"ml": 90, "milk": "formula"}, AXEL, "Biberon|lait infantile|90 ml|par Axel"),
        ("diaper", "2:45", "", {"pee": True}, AXEL, "Pipi|par Axel"),
        ("diaper", "0:50", "", {"pee": True}, CAPU, "Pipi|par Capucine"),
        ("note", "-1 23:50", "", sign("hoquet", 1), AXEL, "Hoquet|léger|par Axel"),
        ("sleep", "-1 23:20", "2:30", {}, AXEL, "02:30|Sommeil|3 h 10|par Axel"),
        ("feed.bottle", "-1 22:55", "", {"ml": 120, "milk": "formula"}, CAPU, None),
        ("diaper", "-1 22:30", "", {"pee": True}, CAPU, None),
    ], ["Éveil en cours 1 h 10", "Éveil 55 min", "Éveil 1 h 55", "Éveil 1 h 40", "Éveil 1 h 10", "Éveil 1 h 30", "Éveil 1 h 05", "Éveil 1 h"]),
    # Au petit matin, la journée commence à peine : les dernières saisies d'hier restent, douze lignes en tout
    "petit matin": ("5:40", [
        ("diaper", "5:25", "", {"pee": True}, AXEL, "Pipi|par Axel"),
        ("feed.bottle", "5:10", "", {"ml": 120, "milk": "formula"}, AXEL, "Biberon|lait infantile|120 ml|par Axel"),
        ("sleep", "1:10", "5:00", {}, CAPU, "05:00|Sommeil|3 h 50|par Capucine"),
        ("feed.breast", "0:45", "1:00", {"side": "left"}, CAPU, "Sein gauche|15 min|par Capucine"),
        ("sleep", "-1 21:30", "0:35", {}, AXEL, "00:35|Sommeil|3 h 05|par Axel"),
        ("diaper", "-1 21:05", "", {"pee": True, "poo": True}, AXEL, "Pipi et selles|par Axel"),
        ("feed.bottle", "-1 20:40", "", {"ml": 110, "milk": "breastmilk"}, CAPU, "Biberon|lait maternel|110 ml|par Capucine"),
        ("sleep", "-1 18:40", "-1 20:15", {}, AXEL, "20:15|Sommeil|1 h 35|par Axel"),
        ("feed.breast", "-1 18:10", "-1 18:28", {"side": "right"}, CAPU, "Sein droit|18 min|par Capucine"),
        ("diaper", "-1 17:50", "", {"pee": True}, AXEL, "Pipi|par Axel"),
        ("sleep", "-1 15:30", "-1 17:20", {}, AXEL, "17:20|Sommeil|1 h 50|par Axel"),
        ("note", "-1 15:00", "", {"text": "A souri."}, CAPU, "A souri.|par Capucine"),
        ("feed.bottle", "-1 14:40", "", {"ml": 100, "milk": "formula"}, AXEL, None),
        ("sleep", "-1 12:30", "-1 14:00", {}, AXEL, None),
    ], ["Éveil en cours 40 min", "Éveil 35 min", "Éveil 1 h 15", "Éveil 1 h 20", "Éveil 1 h 30"]),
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
  const list = document.querySelector('main .list'), L = list.getBoundingClientRect(), box = (e) => e.getBoundingClientRect(), one = (x) => Math.round(x * 10) / 10;
  // Une saisie logée dans la lune d'un sommeil est une saisie à part : on ne la lit pas une seconde fois avec ce sommeil
  const seen = (n) => [...n.childNodes].map((c) => c.nodeType === 3 ? c.data : c.nodeType !== 1 || c.matches('.del, .sr-only, .jl-o, svg') || getComputedStyle(c).display === 'none' ? '' : ' ' + seen(c)).join('');
  const own = (e, sel) => [...e.querySelectorAll(sel)].filter((x) => x.closest('.item') === e);
  const mid = (e) => { const r = box(e); return [one(r.left - L.left), one(r.top + r.height / 2 - L.top)]; };
  // Saisie dont le texte prend trois lignes : la moitié de ce qu'elle a en plus des 38 px, au-dessus et en dessous de son heure
  const more = (e) => e.matches('.jl-h, .jl-hs *') ? 0 : (e.closest('.item').offsetHeight - 38) / 2;
  return {
    rows: [...list.querySelectorAll('.item')].map((e) => ({ type: e.dataset.type, text: seen(e).replace(/\\s+/g, ' ').trim(), name: mid(own(e, '.what')[0])[0], lodged: !!e.closest('.jl-o'),
      when: e.closest('.jl-o') ? own(e, '.jl-t').map((w) => w.textContent.replace('à ', '')) : own(e, '.when').map((w) => w.textContent),
      cut: own(e, '.what b, .what span, .jl-v').filter((x) => getComputedStyle(x).display !== 'inline' && x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent),
      out: own(e, '.when, .jl-pic, .si, .what, .jl-v, .has-pic').some((x) => { const r = box(x), b = box(e); return r.top < b.top - 1 || r.bottom > b.bottom + 1 || r.right > b.right + 1; }) })),
    titles: [...list.querySelectorAll('.jl-h')].map((e) => [...e.children].map((x) => x.textContent.replace(/\\s+/g, ' ')).join(' ')),
    // De haut en bas : heures et titres, pour vérifier l'écart entre deux lignes qui se suivent
    flow: [...list.querySelectorAll('.when, .jl-h')].map((e) => [e.matches('.jl-h') ? '' : e.textContent, ...mid(e), more(e), e.matches('.jl-g .when:last-child')]).sort((a, b) => a[2] - b[2]),
    // Sommeils qui portent des saisies : la lune, son ouverture et ce qu'elle contient
    moons: [...list.querySelectorAll('.jl-g')].map((g) => {
      const item = g.querySelector('.item'), pic = own(item, '.jl-pic')[0], svg = box(pic.firstChild), o = g.querySelector('.jl-o'), rows = [...o.children], B = box(g), P = box(pic), O = box(o), before = getComputedStyle(o, '::before');
      const r = parseFloat(before.width), top = own(item, '.what')[0].offsetHeight + 3, hs = [...g.querySelector('.jl-hs').children].map((x) => mid(x)[1]);
      return { live: g.matches('.cur'), hours: rows.map((x) => x.querySelector('.jl-t').textContent),
        // Hauteur en plus de 38 px par saisie : textes qui prennent trois lignes
        gap: one(hs[1] - hs[0] - Math.max(0, top - 35) - rows.reduce((t, x, i) => t + x.offsetHeight - (rows.length === 1 ? 32 : i === 0 || i === rows.length - 1 ? 35 : 38), 0)),
        // La lune : 28 px de large, sur toute la hauteur de la bande à 3 px près, son dessin entier et au-dessus du reste
        moon: Math.abs(P.width - 28) < .6 && Math.abs(P.top - B.top - 3) < .6 && Math.abs(B.bottom - P.bottom - 3) < .6 && svg.top > P.top && svg.bottom < P.bottom && pic.contains(document.elementFromPoint(svg.left + svg.width / 2, svg.top + svg.height / 2)),
        // L'ouverture part de la lune, de la même couleur, jusqu'au même bas : une seule forme
        shape: Math.abs(O.left - P.left) < .6 && Math.abs(O.bottom - P.bottom) < .6 && O.top < P.bottom - 20 && before.backgroundColor === getComputedStyle(pic).backgroundColor && O.left + r <= B.right - 2,
        cuts: rows.filter((x) => { const s = getComputedStyle(x.querySelector('.item')), c = box(x.querySelector('.jl-c')); return s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none' || Math.abs(c.left - O.left) > .6 || Math.abs(c.width - r) > .6; }).map((x) => x.textContent),
        spill: rows.filter((x) => [...x.querySelectorAll('.what > * > *, .jl-v, .has-pic')].some((y) => box(y).right > O.left + r - 6)).map((x) => x.textContent) }; }),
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
        w, h, scale = SIZES[size]
        ctx = self.browser.new_context(viewport={"width": w, "height": height or h}, device_scale_factor=scale, has_touch=True, locale="fr-FR", timezone_id="Europe/Paris", reduced_motion=motion)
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
    asleep = [(at(a), at(b) if b else None) for kind, a, b, _, _, _ in rows if kind == "sleep"]
    for kind, a, b, _, _, words in rows:
        start = at(a).strftime("%H:%M")
        r = next((x for x in left if x["when"][-1] == start and x["when"][0] == (at(b).strftime("%H:%M") if kind == "sleep" and b else start)), None)
        if words is None:
            if r and "signaler" in r["text"]: bad.append("%s : « Rien à signaler » affiché sur l'accueil" % start)
            continue
        if not r:
            bad.append("%s %s absent" % (start, words)); continue
        left.remove(r)
        minute = at(a).replace(second=0)
        lodged = kind != "sleep" and any(s.replace(second=0) < minute and (e is None or minute < e.replace(second=0)) for s, e in asleep)
        if r["lodged"] != lodged: bad.append("%s : %s dans la lune d'un sommeil" % (start, "pas" if lodged else "à tort"))
        text, free = plain(r["text"]), "~" in words
        for word in words.split("|"):
            word = plain(word.lstrip("~"))
            # Sur un très petit écran, « lait maternel » devient « maternel »
            if word not in text and not (size == "320" and word.startswith("lait ") and word[5:] in text):
                bad.append("%s : « %s » manque dans « %s »" % (start, word, r["text"]))
        cut = [c for c in r["cut"] if not free]
        if cut: bad.append("%s : texte coupé %s" % (start, cut))
        if r["out"]: bad.append("%s : un élément sort de la ligne" % start)
    if left: bad.append("en trop : %s" % [x["text"] for x in left])
    if got["titles"] != titles: bad.append("titres %s au lieu de %s" % (got["titles"], titles))
    if got["wide"]: bad.append("la page défile en largeur")
    # Toutes les heures dans une colonne, tous les noms dans une autre ; de la plus récente à la plus ancienne, 38 px entre deux lignes qui se suivent
    flow = got["flow"]
    xs, names = {round(f[1]) for f in flow if f[0]}, {round(r["name"]) for r in got["rows"]}
    if max(xs) - min(xs) > 1: bad.append("heures mal alignées : %s" % sorted(xs))
    if max(names) - min(names) > 1: bad.append("noms mal alignés : %s" % sorted(names))
    gaps = [(p[0], n[0], round(n[2] - p[2] - p[3] - n[3], 1)) for p, n in zip(flow, flow[1:]) if p[0] and n[0] and not n[4]]
    odd = [g for g in gaps if not 37.4 <= g[2] <= 38.6]
    if odd: bad.append("écart irrégulier entre deux heures : %s" % odd)
    for m in got["moons"]:
        n = len(m["hours"])
        if not n * 38 - .6 <= m["gap"] <= n * 38 + .6: bad.append("sommeil avec %d saisie(s) : %s px entre ses deux heures au lieu de %d" % (n, m["gap"], n * 38))
        if not m["moon"]: bad.append("lune coupée ou déplacée (%s)" % m["hours"])
        if not m["shape"]: bad.append("la lune et son ouverture ne font pas une seule forme (%s)" % m["hours"])
        if m["cuts"]: bad.append("lune coupée par %s" % m["cuts"])
        if m["spill"]: bad.append("texte hors de la lune ouverte : %s" % m["spill"])
    return bad


# Autour de l'angle qui relie la lune à son ouverture, textes cachés : vers la droite, le clair laisse place au lilas ; vers le bas, le lilas au
# clair. Jamais l'inverse, même sur un seul pixel (un filet). La couleur se lit à l'écart entre bleu et rouge : clair -7, lilas 30
SEAM = """async (png) => {
  const im = new Image(), k = devicePixelRatio, L = document.querySelector('main .list').getBoundingClientRect(), bad = [];
  im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = im.width; c.height = im.height; g.drawImage(im, 0, 0);
  document.querySelectorAll('.jl-o').forEach((o, i) => {
    const O = o.getBoundingClientRect(), W = 40 * k, H = 21 * k, x0 = Math.round((O.left - L.left + 20) * k), y0 = Math.round((O.top - L.top - 11) * k), d = g.getImageData(x0, y0, W, H).data;
    const at = (x, y) => { const n = (y * W + x) * 4; return d[n + 2] - d[n]; };
    // La lune, le lilas à droite de l'angle, l'ouverture dessous, et l'angle lui-même (à 2 px de chacun des deux bords qu'il relie)
    const four = [at(0, 0), at(W - 1, 0), at(W - 1, H - 1), at(10 * k, 9 * k)];
    if (four[0] > 0 || four[1] < 25 || four[2] > 0 || four[3] > 0) bad.push('ouverture ' + (i + 1) + ' : couleurs inattendues ' + four);
    let n = 0, first = '';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x && at(x, y) < at(x - 1, y) - 4) || (y && at(x, y) > at(x, y - 1) + 4)) { n++; first = first || (20 + x / k).toFixed(1) + ', ' + (y / k - 11).toFixed(1); }
    if (n) bad.push('ouverture ' + (i + 1) + ' : ' + n + ' pixel(s) de filet, le premier à ' + first);
  });
  return bad; }"""


def check_seam(page):
    if not page.locator(".jl-o").count(): return []
    page.add_style_tag(content=".jl-g .what, .jl-g .jl-v, .jl-g svg, .jl-o .jl-pic, .jl-o .si { visibility: hidden !important } .jl-g > .item::before { width: 100% !important }")
    return page.evaluate(SEAM, base64.b64encode(page.locator("main .list").screenshot()).decode())


def errors(page):
    return page.errs + page.evaluate("() => window.__qa.errors")


def part_days(bench, out, sizes, say):
    for size in sizes:
        for day in DAYS:
            page = bench.open(day, size, height=2800)
            bad = check_day(page.evaluate(READ), day, size) + errors(page)
            page.locator("main .list").screenshot(path=os.path.join(out, "%s-%s.png" % (day.replace(" ", "-"), size)))
            say(size + " " + day, bad + check_seam(page))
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

    # Un signe noté pendant un sommeil, logé dans sa lune : mêmes gestes, sans jamais toucher au sommeil
    page = bench.open("signes", "14", height=1500, motion="no-preference")
    row = lambda t: page.locator('.jl-o .item:has(.jl-t:text-is("à %s"))' % t) if t == "20:50" and page.locator(".jl-o").count() else page.locator('.list .item:has(.when:text-is("%s"))' % t).last
    hours = lambda: page.evaluate("() => [...document.querySelectorAll('.list .item')].map((e) => { const l = e.closest('.jl-o'); return l ? e.querySelector('.jl-t').textContent.slice(2) : [...e.querySelectorAll('.when')].pop().textContent; })")
    inside = lambda: page.evaluate("() => [...document.querySelectorAll('.jl-o .jl-t')].map((e) => e.textContent)")
    look = lambda: page.evaluate("() => { const o = document.querySelector('.jl-o'); return [getComputedStyle(o.querySelector('.item')).backgroundColor, getComputedStyle(o.querySelector('.swipe-bg')).opacity]; }")
    high = lambda: page.evaluate("() => { const w = [...document.querySelectorAll('.jl-s .when')].find((e) => e.textContent === '20:20'); return w ? w.closest('.jl-s').offsetHeight : 0; }")

    def grab(t):
        # Le sommeil se prend par le haut : le bas de sa bande appartient à la saisie qu'il porte
        b = row(t).bounding_box(); y = b["y"] + (14 if t == "20:20" else b["height"] - 14)
        page.mouse.move(b["x"] + b["width"] * 0.8, y); page.mouse.down()
        return b["x"] + b["width"] * 0.8, y

    page.wait_for_timeout(1200)
    first, tall = hours(), high()
    say("lune ouverte après son animation : la même qu'à l'arrêt", check_day(page.evaluate(READ), "signes", "14"))
    rest = look()
    x, y = grab("20:50")
    for i in range(1, 11): page.mouse.move(x - 6 * i, y)
    page.wait_for_timeout(60); held = look()
    page.mouse.up(); page.wait_for_timeout(700)
    say("signe dans la lune, glissé : il emporte son morceau de lune, puis revient", [] if rest == ["rgba(0, 0, 0, 0)", "0"] and held == ["rgb(255, 253, 248)", "1"] and look() == rest and hours() == first else [rest, held, look(), hours()])
    for t in ("20:50", "20:20"):
        slide(t, -240)
        say("glisser %s : supprimé, l'autre reste" % t, [] if hours() == [x for x in first if x != t] and inside() == [] and (t == "20:20" or high() == tall) else [hours(), inside(), high()])
        page.locator(".toast button").click(); page.wait_for_timeout(1300)
        say("Rétablir %s : à la même place" % t, [] if hours() == first and inside() == ["à 20:50"] and high() == tall else [hours(), inside(), high()])
    for t, want in (("20:50", "Modifier le signe"), ("20:20", "Modifier le sommeil")):
        grab(t); page.wait_for_timeout(650); page.mouse.up(); page.wait_for_timeout(350)
        say("appui long %s : « %s »" % (t, want), [] if title() == want else [title()]); shut()
    b = page.locator(".jl-o .jl-r").bounding_box()
    page.mouse.move(b["x"] + b["width"] - 6, b["y"] + 16); page.mouse.down(); page.wait_for_timeout(650); page.mouse.up(); page.wait_for_timeout(350)
    say("appui long à côté du texte du signe : toujours le signe", [] if title() == "Modifier le signe" else [title()]); shut()
    row("20:50").locator(".del").evaluate("(e) => e.click()"); page.wait_for_timeout(500)
    say("lecteur d'écran : supprimer le signe seul", [] if hours() == [x for x in first if x != "20:50"] else [hours()])
    page.locator(".toast button").click(); page.wait_for_timeout(1300)
    say("signe rétabli dans un sommeil déjà affiché : sa lune s'est ouverte", check_day(page.evaluate(READ), "signes", "14"))
    say("aucune erreur", errors(page))
    page.context.close()

    # Une note dans la lune d'un sommeil se lit en la touchant, à la souris comme au clavier ; une saisie sur un sommeil en cours se modifie
    page = bench.open("pendant", "14", height=1500, motion="no-preference")
    page.wait_for_timeout(1200)
    note = page.locator('.jl-o .item[data-type="note"]')
    note.click(position={"x": 120, "y": 14}); page.wait_for_timeout(400)
    say("toucher une note dans la lune : son texte", [] if page.locator(".sheet .note-read").text_content() == "A bougé." else [title()]); shut()
    note.focus(); page.keyboard.press("Enter"); page.wait_for_timeout(400)
    say("clavier : Entrée lit la note", [] if title() == "Note" else [title()]); shut()
    live = page.locator(".jl-g.cur")
    b = live.locator(".jl-o .item").bounding_box()
    page.mouse.move(b["x"] + 60, b["y"] + 16); page.mouse.down(); page.wait_for_timeout(650); page.mouse.up(); page.wait_for_timeout(350)
    say("appui long sur une saisie d'un sommeil en cours : la saisie", [] if title() == "Modifier la couche" else [title()]); shut()
    b = live.bounding_box()
    page.mouse.move(b["x"] + 200, b["y"] + 14); page.mouse.down(); page.wait_for_timeout(650); page.mouse.up(); page.wait_for_timeout(350)
    say("appui long sur ce sommeil en cours : le sommeil", [] if title() == "Modifier le sommeil" else [title()]); shut()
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
