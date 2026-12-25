/* Alarme du prochain repas sur Android, hors bêta : proposée au lancement d'un sommeil de nuit, y compris pour un proche invité,
   mise au doigt, puis elle sonne à l'heure. Sur iPhone et ordinateur, le site ne la montre pas.
   Usage : python3 tests/qa/serve.py 8765 & node tests/qa/alarme-android.js [base] */
const { chromium, devices } = require("playwright");
const BASE = process.argv[2] || "http://localhost:8765";
const UA_ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
let fails = 0;
const check = (name, ok, more) => { if (!ok) fails++; console.log((ok ? "✓ " : "✗ ") + name + (ok || more === undefined ? "" : " : " + JSON.stringify(more))); };

(async () => {
  const b = await chromium.launch();
  const open = async (time, opts, role) => {
    const c = await b.newContext(Object.assign({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block" }, opts));
    const p = await c.newPage(); p.on("pageerror", (e) => check("aucune erreur", false, e.message));
    await p.clock.install({ time: new Date("2026-12-25T" + time + "+01:00") });
    await p.goto(BASE + "/?qa=auth&fx=nosleep" + (role ? "," + role : "")); await p.waitForSelector(".fab"); await p.waitForTimeout(700);
    await p.tap(".fab"); await p.waitForTimeout(600); await p.tap(".bub[data-b=sommeil]"); await p.waitForTimeout(2200);
    return p;
  };
  const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("gloups.alarme") || "{}"));

  for (const role of [null, "proche"]) {
    const p = await open("23:30:00", { userAgent: UA_ANDROID }, role), who = role || "parent";
    check(who + " : la nuit, le minuteur se déplie", await p.locator(".pill.al-on").count() === 1);
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/android-" + who + ".png" });
    const z = await p.locator(".al-zone").boundingBox();
    const cdp = await p.context().newCDPSession(p), touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    const x = z.x + z.width * 0.5, y = z.y + z.height * 0.6;
    await touch("touchStart", x, y); for (let i = 1; i <= 12; i++) { await touch("touchMove", x - i * 7, y + i * 2); await p.waitForTimeout(16); } await touch("touchEnd");
    await p.waitForTimeout(2600);
    const s = await state(p);
    check(who + " : la lune suit le doigt de droite à gauche", s.on === true && s.m < 200 && !!s.at, s);
    check(who + " : l'heure reste dans le minuteur replié", /Alarme à \d\d:\d\d/.test(await p.locator(".al-line2").innerText().catch(() => "")));
    check(who + " : il est dit de laisser Gloups ouvert", /Laissez Gloups ouvert/.test(await p.locator("#toast-root").innerText()));
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/android-" + who + "-mise.png" });
    await p.clock.fastForward(Math.max(0, s.at - Date.parse("2026-12-25T23:30:20+01:00"))); await p.waitForTimeout(500); await p.clock.runFor(90000); await p.waitForTimeout(500);
    check(who + " : elle sonne à l'heure", await p.locator(".al-ring").count() === 1, await state(p));
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/android-" + who + "-sonne.png" });
    await p.context().close();
  }
  let p = await open("15:30:00", { userAgent: UA_ANDROID });
  check("le jour, elle ne se propose pas mais reste accessible", await p.locator(".pill.al-on").count() === 0 && await p.locator(".pill .al-lune").count() === 1);
  await p.evaluate(() => { location.hash = "#/reglages"; }); await p.waitForTimeout(900);
  check("l'interrupteur est dans Réglages et aide, allumé", await p.locator('[aria-checked="true"]:has-text("Alarme du prochain repas"), [aria-pressed="true"]:has-text("Alarme du prochain repas")').count() === 1);
  await p.context().close();
  p = await open("23:30:00", { userAgent: devices["iPhone 15"].userAgent });
  check("site sur iPhone : inchangé", await p.locator(".pill").count() === 1 && await p.locator(".al-lune").count() === 0);
  await b.close(); console.log(fails ? fails + " échec(s)" : "Tout est bon"); process.exit(fails ? 1 : 0);
})();
