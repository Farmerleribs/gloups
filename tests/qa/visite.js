/* Gloups : visite de bienvenue (maquette 101). Qui la voit, chaque parcours jusqu'au bout, rien de coupé ni de recouvert.
   python3 tests/qa/serve.py 8765 &  puis  ENGINE=webkit node tests/qa/visite.js [base] */
const pw = require("playwright"), nav = pw[process.env.ENGINE || "chromium"];
const BASE = process.argv[2] || "http://localhost:8765", U = "11111111-1111-1111-1111-111111111111";
let ko = 0;
function verdict(nom, ok, vu) { if (!ok) ko++; console.log((ok ? "OK  " : "KO  ") + nom + (ok ? "" : " (vu : " + JSON.stringify(vu) + ")")); }
(async () => {
  const b = await nav.launch();
  async function ouvrir(o) {
    const c = await b.newContext({ viewport: o.vp || { width: 393, height: 852 }, hasTouch: true, ...(process.env.ENGINE === "firefox" ? {} : { isMobile: true }), locale: "fr-FR", timezoneId: "Europe/Paris" });
    const p = await c.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message));
    await p.route("**/mock.js", async (r) => {
      let t = await (await r.fetch()).text(), C2 = "created_by: by || C2";
      const avant = t, rep = (x, y) => { const n = t.replace(x, y); if (n === t) throw new Error("banc de test modifié : " + x); t = n; };
      rep('created_at: "2026-11-16T00:00:00Z"', 'created_at: "' + (o.cree || "2099-01-01T00:00:00Z") + '"' );
      if (o.vu) rep('user_metadata: { full_name: "Axel Test" }', 'user_metadata: { full_name: "Axel Test", tour_seen: "2027-01-02" }');
      rep('localStorage.setItem("gloups.tour." + U, "done");', "");
      if (!o.jumeaux) rep(/,\n\s*\{ id: CH2[^\n]*\n/, "\n");
      if (!o.plein) rep('has("rien")', "true");
      if (!o.aMoi) { rep("created_by: by || U", C2); rep(/, U, CH2\)/g, ", C2, CH2)"); }
      if (o.seul) rep(/, \{ user_id: C2, role: "parent", status: "active", profiles: \{[^}]*\} \}/g, "");
      if (o.role) rep("(window.GLOUPS_QA || {}).role", '"' + o.role + '"');
      if (o.naitre) rep(/birth_date: [^\n]*?slice\(0, 10\), due_date: null/, 'birth_date: null, due_date: "2099-02-20"');
      r.fulfill({ contentType: "text/javascript", body: t });
    });
    if (o.app) await p.route("**/native.js", async (r) => r.fulfill({ contentType: "text/javascript", body: await (await r.fetch()).text() + ';Object.assign(window.GloupsNative,{isNative:true,platform:"ios",widget:function(){},tap:function(){},widgetAuth:function(){},widgetQueue:function(){return Promise.resolve([])}});' }));
    await p.goto(BASE + "/?qa=auth"); await p.waitForSelector("main"); await p.waitForTimeout(2600);
    return p;
  }
  const titre = (p) => p.evaluate(() => { const e = document.querySelector(".tour-tip > b, .tour-card > h2"); return e ? e.textContent : null; });
  const defauts = (p) => p.evaluate(() => {
    const e = document.querySelector(".tour-tip, .tour-card"), q = []; if (!e) return q;
    const r = e.getBoundingClientRect(), s = document.querySelector(".tour-spot:not(.off)");
    if (r.top < 0 || r.bottom > innerHeight + 1 || r.left < 0 || r.right > innerWidth) q.push("hors de l'écran");
    if (e.scrollHeight > e.clientHeight + 1 && e.className === "tour-card") q.push("il faut défiler");
    e.querySelectorAll("*").forEach((x) => { const z = x.getBoundingClientRect(); if (z.width && !x.closest("svg, .tg, .tt-w") && (z.right > r.right + 1 || z.left < r.left - 1)) q.push("dépasse : " + x.className); });
    if (s) { const z = s.getBoundingClientRect(); if (z.top < r.bottom && z.bottom > r.top) q.push("recouvre ce qu'il montre"); }
    const w = document.querySelector(".fab-root.open.has-who .fab-who"); if (w && w.getBoundingClientRect().top < r.bottom) q.push("recouvre le choix de l'enfant");
    return q;
  });
  // Va jusqu'au bout en touchant « Suivant » ou « Plus tard » ; rend la liste des titres
  async function parcours(nom, o, premiere) {
    const p = await ouvrir(o), vus = [], bad = [];
    const voir = async () => { const t = await titre(p); if (t) { vus.push(t); (await defauts(p)).forEach((d) => bad.push(t + " : " + d)); } return t; };
    await voir(); await p.tap(".tour-card .primary"); await p.waitForTimeout(700);
    if (premiere) {
      await voir();
      await p.tap('.dock [data-tab="famille"]', { force: true }).catch(() => {}); await p.waitForTimeout(200);
      verdict(nom + " : seul le + répond", (await p.evaluate(() => location.hash)).replace(/^#\/?/, "") === "", await p.evaluate(() => location.hash));
      await p.tap(".fab"); await p.waitForTimeout(800); await voir();
      await p.tap('.bub[data-b="couche"]'); await p.waitForTimeout(800); await voir();
      await p.tap('.bub[data-b="pipi"]'); await p.waitForTimeout(2100);
      const n = await p.evaluate(() => window.__qa.calls.filter((c) => c.m === "POST" && c.p.endsWith("/events")).length);
      verdict(nom + " : une seule saisie, vraie", n === 1, n);
    }
    for (let i = 0; i < 12 && await voir(); i++) { await p.tap(await p.$(".tour-foot .btn") ? ".tour-foot .btn" : ".tour-card .btn:last-child"); await p.waitForTimeout(1300); }
    verdict(nom + " : rien de coupé ni de recouvert", !bad.length, bad);
    verdict(nom + " : l'app répond après la visite", await p.evaluate(() => !document.querySelector(".tour, .fab-root.open") && !document.documentElement.classList.contains("tour-open")));
    verdict(nom + " : aucune erreur", !p.errs.length, p.errs);
    await p.reload(); await p.waitForTimeout(3200); verdict(nom + " : ne revient pas", await titre(p) === null, await titre(p));
    await p.context().close(); return vus.join(" > ");
  }
  const egal = (nom, vu, attendu) => verdict(nom + " : étapes", vu === attendu, vu);
  const NOTE = "Touchez le + > Qu'a fait Auguste en dernier ? > Quelle couche ? > C'est noté > Tout le reste est dans Plus > Aujourd'hui > Journal > Tendances > Famille";
  for (const [w, h] of [[393, 852], [320, 568]]) egal("Nouveau parent, app iPhone, " + w, await parcours("Nouveau parent " + w, { app: 1, seul: 1, vp: { width: w, height: h } }, true), "Bienvenue dans le carnet d'Auguste > " + NOTE + " > La nuit, sans ouvrir l'app");
  await parcours("Jumeaux 320", { jumeaux: 1, seul: 1, vp: { width: 320, height: 568 } }, true);
  egal("Bébé à naître", await parcours("Bébé à naître", { naitre: 1, seul: 1 }), "En attendant Auguste > Famille > Journal > Tendances");
  egal("Proche invité", await parcours("Proche invité", { plein: 1, role: "proche" }), "Le carnet d'Auguste > Tout se note avec + > Une erreur ? > Tout le reste est dans Plus > Aujourd'hui > Journal > Tendances > Famille");
  egal("Lecture seule", await parcours("Lecture seule", { plein: 1, role: "lecture" }), "Bienvenue > Aujourd'hui > Journal > Tendances > Famille");
  // Qui ne doit jamais la voir s'ouvrir seule
  for (const [nom, o] of [["Compte d'avant la mise en ligne", { cree: "2026-12-20T00:00:00Z" }], ["Déjà vue sur un autre téléphone", { vu: 1 }], ["A déjà noté une saisie", { plein: 1, aMoi: 1 }]]) {
    const p = await ouvrir(o); verdict(nom + " : pas de visite", await titre(p) === null, await titre(p));
    if (o.cree) {
      await p.evaluate(() => { location.hash = "#/reglages"; }); await p.waitForTimeout(900); await p.getByRole("button", { name: "Revoir la visite" }).tap(); await p.waitForTimeout(1600);
      verdict("Revoir la visite depuis Réglages et aide", await titre(p) === "Le carnet d'Auguste", await titre(p));
    }
    await p.context().close();
  }
  // L'invitation s'ouvre sur « Parent », puis la visite reprend
  const p = await ouvrir({ naitre: 1, seul: 1 }); await p.tap(".tour-card .primary"); await p.waitForTimeout(700);
  await p.tap(".tour-tip .btn.full"); await p.waitForTimeout(700);
  verdict("Inviter l'autre parent : rôle Parent", await p.evaluate(() => { const e = document.querySelector('.sheet .seg [aria-pressed="true"]'); return e && e.textContent; }) === "Parent");
  await p.tap(".sheet .btn.ghost"); await p.waitForTimeout(1200); verdict("Fiche fermée : la visite continue", await titre(p) === "Journal", await titre(p));
  await b.close(); console.log(ko ? ko + " échec(s)" : "Tout est bon"); process.exit(ko ? 1 : 0);
})();
