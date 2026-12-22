// node --test tests/android/carte.test.js
const test = require("node:test"), assert = require("node:assert");
const C = require("../../js/carte.js");
const T = Date.parse("2026-12-22T09:00:00+01:00");
let n = 0; const id = () => "id" + (++n);
const base = x => Object.assign({ child: "Léa", childId: "c", familyId: "f", step: "", feedAt: T - 73 * 60000, feedLabel: "Biberon 120 ml", bottleMl: 120, milk: "formula", nextSide: "left", breast: null, sleep: null }, x);
const play = (s, ...acts) => acts.reduce((r, a, i) => { const x = C.reduce(r.state, a, T + i * 1000, id); return { state: x.state, ops: r.ops.concat(x.ops) }; }, { state: s, ops: [] });
const kinds = r => r.ops.map(o => o.op + (o.type ? ":" + o.type : ""));

test("jamais plus de 2 boutons, titres courts, dans tous les états atteignables", () => {
  const seen = new Set(), todo = [base(), base({ feedAt: null, feedLabel: null }), base({ breast: { id: "b", side: "both", at: T } }), base({ sleep: { id: "z", at: T } })];
  while (todo.length) {
    const s = todo.pop(), v = C.view(s), k = v.title.replace(/\d+/g, "#") + v.actions.map(a => a.action);
    if (seen.has(k)) continue; seen.add(k);
    assert.ok(v.actions.length >= 1 && v.actions.length <= 2, k); assert.ok(!/undefined|null|NaN/.test(JSON.stringify([v.title, v.body, v.actions])), k);
    v.actions.forEach(a => { assert.ok(a.title.length <= 16, a.title); todo.push(C.reduce(s, a.action, T, id).state); });
  }
  assert.ok(seen.size >= 12, String(seen.size));
});
test("biberon : deux touchers, puis correction du même événement", () => {
  const r = play(base(), "repas", "biberon", "plus");
  assert.deepEqual(kinds(r), ["log:feed.bottle", "patch"]); assert.equal(r.ops[0].id, r.ops[1].id);
  assert.deepEqual(r.ops[1].data, { ml: 150, milk: "formula" }); assert.equal(r.ops[0].family_id, "f");
});
test("sein : lance, change de côté, arrête", () => {
  const r = play(base(), "repas", "sein", "changer", "stop-sein");
  assert.deepEqual(kinds(r), ["start:feed.breast", "stop", "start:feed.breast", "stop"]);
  assert.equal(r.ops[0].data.side, "left"); assert.equal(r.ops[2].data.side, "right"); assert.equal(r.state.nextSide, "left"); assert.equal(r.state.breast, null);
});
test("un repas pendant le dodo n'arrête pas le sommeil (comme sur iPhone)", () => {
  const r = play(base({ sleep: { id: "z", at: T - 6e5 } }), "repas", "biberon");
  assert.deepEqual(kinds(r), ["log:feed.bottle"]); assert.equal(r.state.sleep.id, "z");
});
test("couche : pipi puis selles donnent un seul change", () => {
  const r = play(base(), "autre", "couche", "pipi", "deux", "deux");
  assert.deepEqual(kinds(r), ["log:diaper", "patch"]); assert.deepEqual(r.ops[1].data, { pee: true, poo: true });
});
test("toucher en double ou périmé : aucune écriture", () => {
  for (const a of ["plus", "moins", "deux", "biberon", "sein", "pipi", "dodo", "changer", "stop-sein", "stop-dodo", "inconnu"]) assert.equal(play(base(), a).ops.length, 0, a);
  assert.equal(play(base(), "repas", "biberon", "biberon").ops.length, 1);
});
test("état de l'app : inchangé = la carte balayée ne revient pas ; changé = mise à jour ; menu récent gardé", () => {
  const a = C.merge(null, base(), T); assert.ok(a); assert.equal(C.merge(a, base(), T), null);
  const menu = C.reduce(a, "repas", T, id).state, sleep = base({ sleep: { id: "z", at: T } });
  assert.equal(C.merge(menu, sleep, T + 5000).step, "repas"); assert.equal(C.merge(menu, sleep, T + 3e5).step, "");
  assert.equal(C.merge(menu, base({ childId: "autre" }), T + 5000).step, "");
});
test("hors ligne : la correction et l'arrêt se fondent dans la saisie en attente", () => {
  let q = []; play(base(), "repas", "biberon", "plus").ops.forEach(o => q = C.enqueue(q, o));
  assert.equal(q.length, 1); assert.equal(q[0].data.ml, 150);
  q = []; play(base(), "repas", "sein", "stop-sein").ops.forEach(o => q = C.enqueue(q, o));
  assert.equal(q.length, 1); assert.equal(q[0].op, "log"); assert.ok(q[0].ended_at > q[0].started_at);
});
test("réponses de la base : réessayer, ou ne pas bloquer la file", () => {
  assert.deepEqual([201, 204, 409, 401, 0, 503, 400, 403].map(C.outcome), ["ok", "ok", "ok", "garde", "garde", "garde", "perdu", "perdu"]);
});
