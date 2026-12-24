/* Gloups : un double appui sur « Enregistrer » ne doit noter qu'une seule saisie, même si le serveur est lent.
   python3 tests/qa/serve.py 8765 &  puis  node tests/qa/double.js [base] */
const { chromium } = require("playwright");
const BASE = process.argv[2] || "http://localhost:8765";
let ko = 0;
function verdict(nom, ok, vu) { if (!ok) ko++; console.log((ok ? "OK  " : "KO  ") + nom + (ok ? "" : " (vu : " + JSON.stringify(vu) + ")")); }

(async () => {
  const nav = await chromium.launch();
  // Serveur ralenti de 800 ms sur les envois ; window.__panne fait échouer les envois
  async function ouvrir(fx) {
    const page = await nav.newPage({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true, locale: "fr-FR", timezoneId: "Europe/Paris" });
    await page.goto(BASE + "/?qa=auth&fx=" + (fx || "nosleep"));
    await page.waitForSelector("main"); await page.waitForTimeout(900);
    await page.evaluate(() => {
      const vrai = window.fetch;
      window.__envois = [];
      window.fetch = async (u, i) => {
        const url = String(u.url || u), poste = i && i.method === "POST" && /\/rest\/v1\/(events|measurements)/.test(url);
        if (!poste) return vrai(u, i);
        window.__envois.push(JSON.parse(i.body));
        await new Promise((r) => setTimeout(r, 800));
        if (window.__panne) throw new TypeError("Failed to fetch");
        return vrai(u, i);
      };
    });
    return page;
  }
  const envois = (p) => p.evaluate(() => window.__envois.length);
  async function fiche(page, chemin) {
    await page.locator(".fab").click({ force: true });
    for (const id of chemin) { await page.waitForTimeout(700); await page.locator(`.bub.on[data-b=${id}]`).click({ force: true }); }
    await page.waitForSelector(".sheet"); await page.waitForTimeout(500);
  }
  const bouton = ".sheet .btn.primary.full";
  const appui = (p, sel) => p.evaluate((s) => document.querySelector(s).click(), sel || bouton);

  let p = await ouvrir();
  await fiche(p, ["repas", "biberon"]);
  await appui(p); await p.waitForTimeout(60);
  verdict("Biberon : le bouton réagit tout de suite", await p.evaluate((s) => document.querySelector(s).classList.contains("sending"), bouton));
  await p.waitForTimeout(500); await appui(p);
  await p.evaluate(() => document.querySelector(".bd-same") && document.querySelector(".bd-same").click()); await appui(p);
  await p.waitForTimeout(1800);
  verdict("Biberon : trois appuis, un seul envoi", await envois(p) === 1, await envois(p));
  verdict("Biberon : la fiche se ferme", await p.locator(".sheet").count() === 0);
  await fiche(p, ["repas", "biberon"]);
  await appui(p); await p.waitForTimeout(1800);
  verdict("Biberon : un second biberon identique, voulu, est bien noté", await envois(p) === 2, await envois(p));
  await p.close();

  p = await ouvrir();
  await fiche(p, ["repas", "biberon"]);
  await p.evaluate(() => { window.__panne = true; });
  await appui(p); await p.waitForTimeout(1500);
  const n = await envois(p);
  verdict("Panne : la fiche reste ouverte et le bouton redevient normal", await p.evaluate((s) => { const b = document.querySelector(s); return !!b && !b.classList.contains("sending") && !b.hasAttribute("aria-busy"); }, bouton));
  await p.evaluate(() => { window.__panne = false; });
  await appui(p); await p.waitForTimeout(1800);
  verdict("Panne : réessayer enregistre", await envois(p) === n + 1 && await p.locator(".sheet").count() === 0, await envois(p));
  const err = await p.evaluate(() => window.__qa.errors.filter((e) => !/fetch/.test(e)));
  verdict("Aucune erreur dans la page", err.length === 0, err);
  await nav.close();
  console.log(ko ? ko + " échec(s)" : "Tout est bon");
  process.exit(ko ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
