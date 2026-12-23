// Contenu de la carte calculé par le serveur : node --experimental-strip-types --test tests/carte-serveur/card.test.js
import test from "node:test";
import assert from "node:assert/strict";
import { cardState, ref } from "../../db/functions/live-activity/card.ts";

const now = Date.parse("2026-12-23T10:00:00Z"), at = (min) => new Date(now - min * 60000).toISOString();
const ev = (type, a, b, data = {}, id = type) => ({ id, type, started_at: at(a), ended_at: b == null ? null : at(b), data });
const base = {
  now, child: { first_name: "Léa", birth_date: "2026-11-23" }, running: [],
  feed: ev("feed.bottle", 90, 90, { ml: 120, milk: "breastmilk" }), sleep: ev("sleep", 200, 60), bottle: ev("feed.bottle", 90, 90, { ml: 120, milk: "breastmilk" }),
};

test("repos : dernier repas, sans minuteur", () => {
  const s = cardState(base);
  assert.equal(s.title, "Léa"); assert.equal(s.run, undefined);
  assert.equal(s.day.feedAt, ref(at(90))); assert.equal(s.day.feedLabel, "Biberon 120\u00a0ml · lait maternel");
  assert.equal(s.day.awakeSince, ref(at(60))); assert.deepEqual(s.day.qs, [60, 90, 120, 150]); assert.equal(s.day.q, 120);
});
test("sommeil lancé par l'autre parent : minuteur depuis son vrai début", () => {
  const s = cardState({ ...base, running: [ev("sleep", 7, null, {}, "z")] });
  assert.equal(s.title, "Sommeil"); assert.deepEqual(s.run, { id: "z", kind: "sleep" }); assert.equal(s.startedAt, ref(at(7)));
  assert.equal(s.day.sleepId, "z"); assert.equal(s.day.awakeSince, undefined);
});
test("tétée pendant un sommeil : la tétée est affichée, le sommeil n'est pas oublié", () => {
  const s = cardState({ ...base, running: [ev("feed.breast", 2, null, { side: "right" }, "t"), ev("sleep", 7, null, {}, "z")] });
  assert.equal(s.title, "Sein droit"); assert.equal(s.run.id, "t"); assert.equal(s.day.sleepId, "z");
});
test("tétée finie, tire-lait, solide, et journal vide", () => {
  assert.equal(cardState({ ...base, feed: ev("feed.breast", 40, 25, { side: "left" }) }).day.feedAt, ref(at(25)));
  assert.equal(cardState({ ...base, feed: ev("feed.breast", 40, 25, { side: "left" }) }).day.nextSide, "d");
  assert.equal(cardState({ ...base, feed: ev("feed.pump", 9, 9, { ml: 80 }) }).day.feedLabel, "Tire-lait 80\u00a0ml");
  assert.equal(cardState({ ...base, feed: ev("note", 9, 9, { kind: "solid", foods: [{ name: "Carotte" }, { name: "Riz" }] }) }).day.feedLabel, "Solide · Carotte, Riz");
  const s = cardState({ ...base, feed: null, sleep: null, bottle: null });
  assert.equal(s.day.feedAt, undefined); assert.equal(s.day.q, 90);
});
test("tous les champs obligatoires de la carte iPhone sont là", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../../ios/App/Shared/GloupsShared.swift", import.meta.url), "utf8");
  const body = src.match(/struct DayState[^{]*\{([\s\S]*?)\n    \}/)[1];
  const all = [...body.matchAll(/var (\w+): ([^=\n/]+)/g)].map((m) => [m[1], m[2].trim()]);
  const s = cardState({ ...base, running: [ev("sleep", 7, null)] });
  for (const [n, t] of all) if (!t.endsWith("?")) assert.ok(n in s.day, n + " manque");
  for (const n of Object.keys(s.day)) assert.ok(all.some((x) => x[0] === n), n + " inconnu de l'app");
});
// Le banc de l'iPhone simulé (tests/ios-carte) affiche ce fichier : il doit rester ce que le serveur envoie
test("tests/ios-carte/App/distant.json est à jour", async () => {
  const { readFileSync } = await import("node:fs");
  const b = ev("feed.bottle", 30, 30, { ml: 90, milk: "formula" });
  const s = cardState({ ...base, feed: b, bottle: b, running: [ev("sleep", 7, null, {}, "sommeil-de-l-autre")] });
  assert.deepEqual(JSON.parse(readFileSync(new URL("../ios-carte/App/distant.json", import.meta.url), "utf8")), JSON.parse(JSON.stringify(s)));
});
