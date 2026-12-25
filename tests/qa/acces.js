/* Gloups : gérer l'accès d'une personne invitée (lecture seule, retrait), et ce que voit cette personne.
   python3 tests/qa/serve.py 8765 &  puis  node tests/qa/acces.js [base] [dossier de captures] */
const { chromium } = require("playwright");
const BASE = process.argv[2] || "http://localhost:8765", OUT = process.argv[3];
let ko = 0;
function verdict(nom, ok, vu) { if (!ok) ko++; console.log((ok ? "OK  " : "KO  ") + nom + (ok ? "" : " (vu : " + JSON.stringify(vu) + ")")); }

(async () => {
  const nav = await chromium.launch();
  async function ouvrir(qs) {
    const ctx = await nav.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: "fr-FR", timezoneId: "Europe/Paris" });
    const p = await ctx.newPage();
    await p.goto(BASE + "/?" + qs); await p.waitForSelector("main"); await p.waitForTimeout(2500);
    return p;
  }
  const photo = async (p, nom) => { if (OUT) await p.screenshot({ path: OUT + "/" + nom + ".png" }); };
  const texte = (p, sel) => p.evaluate((s) => (document.querySelector(s) || {}).innerText || "", sel);
  const choisi = (p) => p.locator('.sheet .seg [aria-pressed="true"]').innerText();
  const retour = (p) => p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const gerer = async (p) => { await p.locator(".fam-who").click(); await p.waitForTimeout(400); await p.getByRole("button", { name: "Gérer l'accès de Mamie" }).click(); await p.waitForTimeout(400); };

  // 1. Le parent
  let p = await ouvrir("qa=auth&fx=mamie#/famille");
  await p.locator(".fam-who").click(); await p.waitForTimeout(400);
  await photo(p, "1-membres");
  verdict("Seule la personne invitée est gérable, pas les parents", await p.locator(".sheet .kid-member").count() === 1);
  await p.getByRole("button", { name: "Gérer l'accès de Mamie" }).click(); await p.waitForTimeout(400);
  await photo(p, "2-acces");
  verdict("Accès actuel affiché", await choisi(p) === "Proche", await choisi(p));
  await p.evaluate(() => { window.__qaRefus = true; });
  await p.getByRole("button", { name: "Lecture seule" }).click(); await p.waitForTimeout(500);
  verdict("Refus de la base : le choix revient, avec un message", await choisi(p) === "Proche" && /non autorisée/.test(await texte(p, "#toast-root")), await texte(p, "#toast-root"));
  await p.evaluate(() => { window.__qaRefus = false; });
  await p.getByRole("button", { name: "Lecture seule" }).click(); await p.waitForTimeout(500);
  verdict("Lecture seule enregistrée", await p.evaluate(() => window.__qaMamie.role) === "lecture" && await choisi(p) === "Lecture seule" && /Enregistré/.test(await texte(p, ".sheet")));
  verdict("L'écran Famille suit", /Mamie, en lecture/.test(await texte(p, "main")), await texte(p, "main"));
  await photo(p, "3-lecture");
  await p.getByRole("button", { name: "Retirer l'accès" }).click(); await p.waitForTimeout(200);
  verdict("Un premier appui ne retire rien", !(await p.evaluate(() => window.__qaMamie.status)));
  await photo(p, "4-confirmer");
  await p.getByRole("button", { name: "Touchez encore pour retirer Mamie" }).click(); await p.waitForTimeout(700);
  verdict("Second appui : accès retiré", await p.evaluate(() => window.__qaMamie.status) === "removed" && !/Mamie/.test(await texte(p, "main")) && await p.locator(".sheet").count() === 0);
  await photo(p, "5-retire");
  verdict("Aucune erreur (parent)", (await p.evaluate(() => window.__qa.errors)).filter((e) => !/fetch|Failed to load/.test(e)).length === 0, await p.evaluate(() => window.__qa.errors));

  // 2. Un proche ne gère personne
  p = await ouvrir("qa=auth&fx=mamie,proche#/famille");
  await p.locator(".fam-who").click(); await p.waitForTimeout(400);
  verdict("Un proche ne peut gérer personne", await p.locator(".sheet .kid-member").count() === 0);

  // 3. La personne concernée, au retour dans l'app
  p = await ouvrir("qa=auth&fx=proche");
  await retour(p); await p.waitForTimeout(600);
  verdict("Accès inchangé : rien ne bouge", !/accès/.test(await texte(p, "#toast-root")), await texte(p, "#toast-root"));
  await p.evaluate(() => { window.__qaAcces = null; });
  await retour(p); await p.waitForTimeout(1500);
  verdict("Accès retiré : la personne est prévenue", /n'avez plus accès/.test(await texte(p, "#toast-root")), await texte(p, "#toast-root"));
  verdict("Aucune erreur (proche)", (await p.evaluate(() => window.__qa.errors)).filter((e) => !/fetch|Failed to load/.test(e)).length === 0, await p.evaluate(() => window.__qa.errors));

  await nav.close();
  console.log(ko ? ko + " échec(s)" : "Tout est bon");
  process.exit(ko ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
