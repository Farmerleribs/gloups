// node --test tests/android/carte.test.js
const test = require("node:test"), assert = require("node:assert");
const C = require("../../prototypes/android-notifications/carte.js");
const T = Date.parse("2026-12-22T09:00:00+01:00");
let n = 0; const id = () => "id" + (++n);
const base = () => ({ child: "Léa", step: "", feedAt: T - 73 * 60000, feedLabel: "Biberon 120 ml", bottleMl: 120, milk: "formula", nextSide: "left", run: null });
const play = (s, ...acts) => acts.reduce((r, a, i) => { const x = C.reduce(r.state, a, T + i * 1000, id); return { state: x.state, ops: r.ops.concat(x.ops) }; }, { state: s, ops: [] });

test("jamais plus de 2 boutons, dans tous les états atteignables", () => {
  const seen = new Set(), todo = [base()];
  while (todo.length) {
    const s = todo.pop(), v = C.view(s), k = v.title.replace(/\d+/g, "#") + v.actions.map(a => a.action);
    if (seen.has(k)) continue; seen.add(k);
    assert.ok(v.actions.length >= 1 && v.actions.length <= 2, k);
    v.actions.forEach(a => { assert.ok(a.title.length <= 16, a.title); todo.push(C.reduce(s, a.action, T, id).state); });
  }
  assert.ok(seen.size >= 9, String(seen.size));
});
test("biberon : deux touchers, puis correction du même événement", () => {
  const r = play(base(), "repas", "biberon", "plus");
  assert.deepEqual(r.ops.map(o => o.op), ["log", "patch"]);
  assert.equal(r.ops[0].id, r.ops[1].id); assert.equal(r.ops[0].data.ml, 120); assert.equal(r.ops[1].data.ml, 150);
  assert.equal(r.state.feedLabel, "Biberon 150 ml");
});
test("sein : lance, change de côté, arrête", () => {
  const r = play(base(), "repas", "sein", "changer", "stop");
  assert.deepEqual(r.ops.map(o => o.op + (o.data ? ":" + o.data.side : "")), ["start:left", "stop", "start:right", "stop"]);
  assert.equal(r.state.run, null); assert.equal(r.state.nextSide, "left");
});
test("couche : pipi puis selles donnent un seul change", () => {
  const r = play(base(), "autre", "couche", "pipi", "deux");
  assert.equal(r.ops.length, 2); assert.equal(r.ops[0].type, "diaper"); assert.deepEqual(r.ops[1].data, { pee: true, poo: true });
});
test("double toucher sur une ancienne carte : aucune écriture parasite", () => {
  assert.equal(play(base(), "plus").ops.length, 0); assert.equal(play(base(), "deux").ops.length, 0); assert.equal(play(base(), "stop").ops.length, 0);
});
