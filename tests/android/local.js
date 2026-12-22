// Parcours rapide de la carte dans Chromium (sans téléphone) : node tests/android/local.js  (serve.py 8765 lancé)
const { chromium } = require("playwright"), assert = require("node:assert"), O = "http://localhost:8765";
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium", args: ["--headless=new"], ignoreDefaultArgs: ["--headless", "--headless=old"] }), c = await b.newContext({ viewport: { width: 412, height: 892 }, isMobile: true, hasTouch: true, timezoneId: "Europe/Paris", locale: "fr-FR",
    userAgent: "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36" });
  await c.grantPermissions(["notifications"], { origin: O });
  const p = await c.newPage(), errs = []; p.on("pageerror", e => /gis is not defined/.test(String(e)) || errs.push(String(e))) /* script Google bloqué hors ligne */;
  await p.goto(O + "/?fx=nosleep#/reglages"); await p.waitForTimeout(3500);
  const sw = c.serviceWorkers()[0] || await c.waitForEvent("serviceworker");
  const cartes = () => sw.evaluate(async () => (await registration.getNotifications()).map(n => ({ t: n.title, b: n.body, a: n.actions.map(x => x.title), img: (n.image || "").length, silent: n.silent })));
  const tap = async a => { await sw.evaluate(async a => { const [n] = await registration.getNotifications(); dispatchEvent(new NotificationEvent("notificationclick", { notification: n, action: a })); }, a); await p.waitForTimeout(900); return (await cartes())[0]; };
  const ops = async () => (await (await fetch(O + "/_ops")).json());
  assert.deepEqual(await cartes(), [], "rien tant que le réglage est éteint");
  const sw1 = p.getByRole("switch", { name: /écran verrouillé/ }); await sw1.scrollIntoViewIfNeeded(); await sw1.click(); await p.waitForTimeout(1800);
  await p.screenshot({ path: "/tmp/reglage.png" });
  let k = await cartes(); console.log(k); assert.equal(k.length, 1); assert.equal(k[0].a.length, 2);
  console.log(await tap("repas")); console.log(await tap("biberon")); console.log(await tap("plus"));
  let o = await ops(); console.log(JSON.stringify(o)); assert.deepEqual(o.map(x => x.m), ["POST", "PATCH"]); assert.equal(o[0].corps[0].id, /id=eq\.([^&]+)/.exec(o[1].url)[1]); assert.ok(o[0].jeton);
  // Hors service : gardé, dit clairement, puis envoyé quand l'app se rouvre
  await fetch(O + "/_statut?503"); await tap("retour"); await tap("autre"); await tap("couche"); k = await tap("pipi"); console.log(k); assert.match(k.b, /Gardé sur ce téléphone/); assert.equal((await ops()).length, 2);
  await fetch(O + "/_statut?0"); await p.reload(); await p.waitForTimeout(4000); assert.equal((await ops()).length, 3, "la file part à l'ouverture");
  // Sans toucher, retour au repos
  await tap("repas"); await p.waitForTimeout(21000); k = (await cartes())[0]; console.log(k); assert.ok(k.a.includes("Repas"), "retour au repos");
  // Balayée : elle ne revient pas toute seule
  await sw.evaluate(async () => (await registration.getNotifications()).forEach(n => n.close())); await p.evaluate(() => location.hash = "#/journal"); await p.waitForTimeout(1500); await p.evaluate(() => location.hash = "#/reglages"); await p.waitForTimeout(1500); assert.equal((await cartes()).length, 0, "balayée = absente");
  // Éteindre le réglage, puis déconnexion : plus rien, plus d'accès gardé
  await sw1.click(); await p.waitForTimeout(800); await sw1.click(); await p.waitForTimeout(1500); assert.equal((await cartes()).length, 1);
  await p.getByRole("button", { name: "Se déconnecter" }).click(); await p.waitForTimeout(1500); assert.equal((await cartes()).length, 0);
  const reste = await sw.evaluate(() => new Promise(ok => { const r = indexedDB.open("gloups-carte:" + registration.scope); r.onsuccess = () => { const q = r.result.transaction("kv").objectStore("kv").getAllKeys(); q.onsuccess = () => ok(q.result); }; }));
  assert.deepEqual(reste, []); assert.deepEqual(errs, []); console.log("PARCOURS OK"); await b.close();
})().catch(e => { console.error("ÉCHEC", e.message); process.exit(1); });
