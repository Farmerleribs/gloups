#!/usr/bin/env python3
"""Écrit js/oms.js : repères de croissance de l'OMS (0 à 5 ans), poids et taille, filles et garçons.
Source : tables jour par jour de l'OMS (https://www.who.int/tools/child-growth-standards/standards),
fichiers weianthro.txt et lenanthro.txt de github.com/WorldHealthOrganization/anthro (data-raw/growthstandards).
Usage : python3 scripts/oms.py weianthro.txt lenanthro.txt
Chaque percentile est gardé à quelques âges ; entre deux, l'app trace une droite (écart maximal affiché à la fin)."""
import sys, os
from statistics import NormalDist

PCT = (3, 15, 50, 85, 97)
Z = [NormalDist().inv_cdf(p / 100) for p in PCT]
AGES = list(range(0, 15)) + list(range(17, 63, 3)) + list(range(66, 183, 7)) + list(range(190, 366, 14)) + list(range(380, 730, 25)) + [730, 731] + list(range(760, 1826, 40)) + [1826]


def lire(path):
    out = {}
    for row in open(path).read().strip().split("\n")[1:]:
        q = row.split()
        out[(q[0], int(q[1]))] = tuple(map(float, q[2:5]))
    return out


def valeurs(t, sexe, jour, mult):
    l, m, s = t[(sexe, jour)]
    return [m * (1 + l * s * z) ** (1 / l) * mult for z in Z]


tables = {"weight_g": (lire(sys.argv[1]), 1000), "length_mm": (lire(sys.argv[2]), 10)}
js, pire = [], {}
for kind, (t, mult) in tables.items():
    parts = []
    for code, sexe in (("m", "1"), ("f", "2")):
        pts = [[round(v) for v in valeurs(t, sexe, a, mult)] for a in AGES]
        parts.append('%s: [%s]' % (code, ",".join(str(v) for p in pts for v in p)))
        for i in range(len(AGES) - 1):
            a, b = AGES[i], AGES[i + 1]
            for j in range(a, b + 1):
                vrai = valeurs(t, sexe, j, mult)
                for k in range(5):
                    est = pts[i][k] + (pts[i + 1][k] - pts[i][k]) * (j - a) / (b - a)
                    pire[kind] = max(pire.get(kind, 0), abs(est - vrai[k]))
    js.append("  %s: { %s }" % (kind, ", ".join(parts)))
txt = """/* Repères de croissance de l'OMS, de la naissance à 5 ans : percentiles 3, 15, 50, 85 et 97, en grammes et en millimètres.
   Écrit par scripts/oms.py à partir des tables de l'OMS (https://www.who.int/tools/child-growth-standards/standards). Ne pas modifier à la main.
   ages : en jours ; m : garçons, f : filles ; cinq valeurs par âge. Taille couchée jusqu'à 2 ans, debout ensuite. */
window.GLOUPS_OMS = {
  pct: [%s],
  ages: [%s],
%s
};
""" % (",".join(map(str, PCT)), ",".join(map(str, AGES)), ",\n".join(js))
dest = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "js", "oms.js")
open(dest, "w").write(txt)
print(len(AGES), "âges,", len(txt), "octets ; écart maximal :", {k: round(v, 1) for k, v in pire.items()})
