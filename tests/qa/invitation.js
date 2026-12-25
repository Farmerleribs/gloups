/* Gloups : invitation d'un proche, du message envoyé jusqu'à l'arrivée dans la famille.
   python3 tests/qa/serve.py 8765 &  puis  node tests/qa/invitation.js [base] [dossier de captures] */
const { chromium } = require("playwright");
const BASE = process.argv[2] || "http://localhost:8765", OUT = process.argv[3];
const LIEN = "https://gloups.info/?invite=952W-B5F";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
let ko = 0;
function verdict(nom, ok, vu) { if (!ok) ko++; console.log((ok ? "OK  " : "KO  ") + nom + (ok ? "" : " (vu : " + JSON.stringify(vu) + ")")); }

(async () => {
  const nav = await chromium.launch();
  async function ouvrir(qs, ua) {
    const ctx = await nav.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: "fr-FR", timezoneId: "Europe/Paris", userAgent: ua });
    const p = await ctx.newPage();
    await p.addInitScript(() => {
      window.__partage = []; window.__copie = [];
      navigator.share = (d) => { window.__partage.push(d); return Promise.resolve(); };
      Object.defineProperty(navigator, "clipboard", { value: { writeText: (t) => { window.__copie.push(t); return window.__refus ? Promise.reject(new Error("refus")) : Promise.resolve(); } } });
    });
    await p.goto(BASE + "/?" + qs);
    await p.waitForSelector("main"); await p.waitForTimeout(2500);
    return p;
  }
  const photo = async (p, nom) => { if (OUT) await p.screenshot({ path: OUT + "/" + nom + ".png" }); };
  const texte = (p, sel) => p.evaluate((s) => (document.querySelector(s) || {}).innerText || "", sel);
  const appels = (p, f) => p.evaluate((x) => window.__qa.calls.filter((c) => c.p.endsWith(x)).length, f);

  // 1. Le parent crée l'invitation (depuis localhost : l'adresse de la page ne doit jamais partir dans le message)
  let p = await ouvrir("qa=auth#/famille");
  await p.getByRole("button", { name: "Inviter quelqu'un" }).first().click(); await p.waitForTimeout(500);
  await p.getByRole("button", { name: "Créer une invitation" }).click(); await p.waitForTimeout(500);
  await photo(p, "1-inviter");
  await p.getByRole("button", { name: "Partager" }).click();
  const msg = await p.evaluate(() => window.__partage[0].text);
  console.log("---\n" + msg + "\n---");
  verdict("Message : lien public, seul sur sa ligne", msg.split("\n").includes(LIEN), msg);
  verdict("Message : aucune autre adresse", !/capacitor|localhost|\/beta/.test(msg), msg);
  verdict("Message : pas de « famille Famille »", /la famille Test sur Gloups/.test(msg), msg);
  await p.getByRole("button", { name: "Copier le code" }).click(); await p.waitForTimeout(100);
  verdict("Copier le code", (await p.evaluate(() => window.__copie.pop())) === "952W-B5F" && /Code copié/.test(await texte(p, "#toast-root")));
  await p.evaluate(() => { window.__refus = true; });
  await p.getByRole("button", { name: "Copier le message" }).click(); await p.waitForTimeout(200);
  verdict("Copier le message, même si le presse-papiers refuse", /Message copié|gloups\.info/.test(await texte(p, "#toast-root")), await texte(p, "#toast-root"));

  // 2. Le proche ouvre le lien, pas encore connecté
  p = await ouvrir("qa=anon&invite=952W-B5F");
  verdict("Lien ouvert : écran d'invitation", /On vous attend/.test(await texte(p, "main")), await texte(p, "main"));
  await photo(p, "2-lien-ouvert");
  verdict("L'invitation est gardée pendant la connexion", (await p.evaluate(() => localStorage.getItem("gloups.invite"))) === "952W-B5F");

  // 3. Juste après la connexion : un seul bouton, aucun code à saisir
  p = await ouvrir("qa=auth&invite=952W-B5F");
  verdict("Connecté : la famille s'affiche", /Famille Test/.test(await texte(p, "main")), await texte(p, "main"));
  verdict("Aucun champ de code", await p.locator("main input").count() === 0);
  await photo(p, "3-rejoindre");
  await p.getByRole("button", { name: "Rejoindre la famille" }).click(); await p.waitForTimeout(1500);
  verdict("Un appui : la famille est rejointe", await appels(p, "api_v1_accept_invitation") === 1 && !(await p.evaluate(() => localStorage.getItem("gloups.invite"))));
  verdict("Arrivée : bienvenue, avec les enfants et la personne qui invite", /Bienvenue\s+dans la famille/.test(await texte(p, "main")) && /Auguste et Jules avec Axel/.test(await texte(p, "main")), await texte(p, "main"));
  await p.getByRole("button", { name: "Ouvrir le carnet" }).click(); await p.waitForTimeout(900);
  verdict("Ouvrir le carnet mène à l'accueil", await p.locator(".dock").count() === 1);
  for (const [nom, ua, attendu] of [["iphone", IPHONE, ".as-badge"], ["android", ANDROID, ".wl-card .btn"]]) {
    p = await ouvrir("qa=auth&invite=952W-B5F", ua);
    await p.getByRole("button", { name: "Rejoindre la famille" }).click(); await p.waitForTimeout(2500);
    verdict("Arrivée sur " + nom + " : l'app est proposée", await p.locator(attendu).count() === 1);
    verdict("Arrivée sur " + nom + " : tout tient à l'écran", await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), await p.evaluate(() => document.documentElement.scrollHeight));
    await photo(p, "4-arrivee-" + nom);
  }

  // 4. Invitation périmée
  p = await ouvrir("qa=auth&invite=AAAA-BBB");
  verdict("Invitation périmée : message clair", /expiré ou a déjà servi/.test(await texte(p, "main")), await texte(p, "main"));

  // 5. Lien ouvert depuis Instagram ou Messenger sur iPhone : l'invitation n'est pas perdue vers l'App Store
  p = await ouvrir("qa=anon&invite=952W-B5F", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 350.0");
  verdict("Navigateur intégré : on propose le navigateur, avec l'invitation", await p.locator(".ia-steps").count() === 1 && await p.locator(".as-badge").count() === 0, await texte(p, "main"));
  await p.locator(".ia-copy").click(); await p.waitForTimeout(100);
  verdict("Navigateur intégré : le lien copié garde l'invitation", /invite=952W-B5F/.test(await p.evaluate(() => window.__copie.pop())));
  verdict("Aucune erreur dans la page", (await p.evaluate(() => window.__qa.errors)).filter((e) => !/fetch|Failed to load/.test(e)).length === 0, await p.evaluate(() => window.__qa.errors));

  await nav.close();
  console.log(ko ? ko + " échec(s)" : "Tout est bon");
  process.exit(ko ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
