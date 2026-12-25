/* Mesure l'estimation de sieste du mode prématuré sur des carnets publics, avec le code réel de js/app.js.
   node tests/prema/sieste.js <dossier> [avance en jours] [maturation 0..1] [facteur des éveils]
   <dossier> contient les dépôts jiuguangw/Agenoria et jitney86/Baby-data-viz (licence MIT), clonés tels quels.
   Chaque bébé est prévu sans son propre carnet dans les repères. Ces bébés ne sont pas connus comme prématurés :
   une naissance en avance est SIMULÉE en décalant l'âge de comparaison (maturation 0 : suit l'âge corrigé, 1 : l'âge réel).
   Un nouvel enfant est créé tous les 14 jours d'âge jusqu'à 1 an, avec 28 jours de suivi. */
"use strict";
const fs = require("fs"), path = require("path"), DAY = 864e5;
const dir = process.argv[2], early = +(process.argv[3] || 56), lam = +(process.argv[4] || 0.5), scale = +(process.argv[5] || 1);
const src = fs.readFileSync(path.join(__dirname, "../../js/app.js"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("introuvable : " + a); return src.slice(i, j); };
const APP = new Function(cut("  var NAP_K =", "  function sleepEpisodes") + cut("  function wq(", "  function nextNap") + "return {wq,napKern,napRange,napPremState,NAP_K};")();

function date(s) { const m = s.match(/(\d+)\/(\d+)\/(\d+) (\d+):(\d+):\d+ (AM|PM)/); return m ? Date.UTC(+m[3], m[1] - 1, +m[2], +m[4] % 12 + (m[6] === "PM" ? 12 : 0), +m[5]) : NaN; }
function join(e, gap) { const o = []; e.filter(x => x[1] > x[0]).sort((a, b) => a[0] - b[0]).forEach(x => { const l = o[o.length - 1]; if (l && x[0] - l[1] <= gap) l[1] = Math.max(l[1], x[1]); else o.push(x.slice()); }); return o; }
const lines = f => fs.readFileSync(path.join(dir, f), "utf8").trim().split(/\r?\n/);
function glow(k, birth) { return { name: k, birth, eps: join(lines("Agenoria/data/" + k + "/glow_sleep.csv").slice(1).map(l => l.split(",").map(date)), 6e5) }; }
function viz() {
  const L = lines("Baby-data-viz/sleep-eat.csv").map(l => l.split(",")), birth = Date.UTC(2017, 0, 1), e = [];
  for (let c = 1; c < L[0].length; c++) if (+L[0][c]) for (let i = 1; i < L.length; i++) if (/^s$/i.test((L[i][c] || "").trim())) { const t = birth + L[0][c] * DAY + (i - 1) * 9e5; e.push([t, t + 9e5]); }
  return { name: "viz", birth, eps: join(e, 0) };
}
const babies = [glow("zyw", Date.UTC(2018, 10, 21)), glow("zlw", Date.UTC(2022, 1, 21)), viz()];
babies.forEach(b => { b.w = []; b.eps.forEach((e, i) => { const n = b.eps[i + 1]; if (!n) return; const g = (n[0] - e[1]) / 6e4; if (g >= 1 && g <= 480) b.w.push({ t: e[1], age: (e[1] - b.birth) / DAY, tod: e[1] / 6e4 % 1440, ld: Math.log(Math.max(1, (e[1] - e[0]) / 6e4)), g }); }); });

const out = { "ses sommeils seuls": [], "calcul actuel (âge réel)": [], "nouveau calcul": [] };
babies.forEach(b => {
  const P = []; babies.forEach(o => { if (o !== b) o.w.forEach(x => P.push(x.age, x.tod / 5, x.ld * 10, x.g)); });
  const W = b.w.map(x => Object.assign({}, x, { g: Math.max(1, x.g * scale) }));
  for (let s = Math.floor(b.w[0].age); s < 365; s += 14) {
    const past = [], st = APP.napPremState(P, early, t => (t - b.birth) / DAY - lam * early);
    W.filter(x => x.age >= s && x.age < Math.min(365, s + 28)).forEach(x => {
      const h = past.filter(o => x.t - o.t <= 21 * DAY), real = x.age + (1 - lam) * early;
      const own = h.map(o => [o.g, APP.napKern(o, x) * Math.pow(0.5, (x.t - o.t) / (7 * DAY))]), sum = r => r.reduce((a, q) => a + q[1], 0);
      const near = []; for (let j = 0; j < P.length; j += 4) if (Math.abs(P[j] - real) <= 15) near.push([P[j + 3], APP.napKern({ tod: P[j + 1] * 5, ld: P[j + 2] / 10 }, x)]);
      const note = (k, rows, lvl) => { if (!rows) return; const q = APP.napRange(rows, lvl); out[k].push({ d: x.age - s, win: b.name + s, e: Math.abs(q[1] - x.g), ok: x.g >= q[0] && x.g <= q[2], w: q[2] - q[0] }); };
      note("ses sommeils seuls", h.length < 3 ? null : sum(own) > 1e-6 ? own.slice() : h.map(o => [o.g, 1]), 0.1);
      const mix = own.concat(near.map(r => [r[0], r[1] * 24 / near.length])); note("calcul actuel (âge réel)", sum(mix) > 1e-6 ? mix : h.length < 3 ? null : h.map(o => [o.g, 1]), 0.1);
      const r = st.rows(h, x); note("nouveau calcul", r && r.rows, st.level());
      st.learn(h, x); past.push(x);
    });
  }
});
console.log("avance " + early + " j, maturation " + lam + ", éveils ×" + scale);
Object.keys(out).forEach(k => {
  const m = (r, f) => r.reduce((s, x) => s + f(x), 0) / r.length, first = out[k].filter(x => x.d < 3), win = {};
  out[k].forEach(x => (win[x.win] = win[x.win] || []).push(x.ok));
  const worst = Math.min(...Object.values(win).filter(v => v.length > 20).map(v => v.filter(Boolean).length / v.length));
  const f = r => "écart " + m(r, x => x.e).toFixed(1) + " min, dedans " + (100 * m(r, x => x.ok)).toFixed(0) + " %, largeur " + m(r, x => x.w).toFixed(0);
  console.log("  " + k.padEnd(25) + " | 3 premiers jours (n=" + first.length + ") : " + f(first) + " | total (n=" + out[k].length + ") : " + f(out[k]) + " | pire suivi " + (100 * worst).toFixed(0) + " %");
});
