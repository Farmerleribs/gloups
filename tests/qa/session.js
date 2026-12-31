/* Gloups : une personne connectée le reste, même quand le réseau manque à l'ouverture.
   python3 tests/qa/serve.py 8765 &  puis  [ENGINE=webkit] node tests/qa/session.js [base] */
const moteur = require("playwright")[process.env.ENGINE || "chromium"];
const BASE = process.argv[2] || "http://localhost:8765", CLE = "sb-xdyiaitqqfetcrlhtzjw-auth-token";
let ko = 0;
function verdict(nom, ok, vu) { if (!ok) ko++; console.log((ok ? "OK  " : "KO  ") + nom + (ok ? "" : " (vu : " + JSON.stringify(vu) + ")")); }

(async () => {
  const nav = await moteur.launch();
  // panne : chemins sans réseau tant que window.__panne n'est pas vidé ; n : nombre d'échecs avant que cela passe
  async function ouvrir({ panne = "", refus = false, n = 1e9, perime = false, connu = false, hash = "" }) {
    const ctx = await nav.newContext({ viewport: { width: 393, height: 852 }, locale: "fr-FR", timezoneId: "Europe/Paris" });
    const p = await ctx.newPage();
    await p.addInitScript(({ panne, refus, n, perime, connu, CLE }) => {
      window.__panne = panne; let reste = n;
      // Le banc (mock.js) remplace fetch après ce script : on se place devant lui dès que la page est lue
      let faux = window.fetch;
      Object.defineProperty(window, "fetch", { configurable: true, get: () => function (u, i) {
        const url = typeof u === "string" ? u : u.url;
        if (window.__panne && url.includes(window.__panne) && reste-- > 0) return refus ? Promise.resolve(new Response('{"message":"refus"}', { status: 500, headers: { "Content-Type": "application/json" } })) : Promise.reject(new TypeError("Load failed"));
        return faux.call(window, u, i);
      }, set: (f) => { faux = f; } });
      const poser = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === CLE && perime && !window.__fait) { window.__fait = 1; const s = JSON.parse(v); s.expires_at = Math.floor(Date.now() / 1000) - 60; v = JSON.stringify(s);
          if (connu) poser.call(this, "gloups.me", s.user.id + "|Axel"); }
        else if (k === CLE && connu) poser.call(this, "gloups.me", JSON.parse(v).user.id + "|Axel");
        return poser.call(this, k, v);
      };
    }, { panne, refus, n, perime, connu, CLE });
    await p.goto(BASE + "/?qa=auth" + hash);
    return p;
  }
  const texte = (p) => p.evaluate(() => document.querySelector("#app, main").innerText);
  const accueil = (p) => p.locator(".dock").first().waitFor({ timeout: 15000 }).then(() => true, () => false);
  const session = (p) => p.evaluate((c) => !!localStorage.getItem(c), CLE);
  const sorties = (p) => p.evaluate(() => window.__qa.calls.filter((c) => c.p.endsWith("/logout")).map((c) => c.q));

  let p = await ouvrir({});
  verdict("Ouverture normale : accueil", await accueil(p), await texte(p));

  p = await ouvrir({ panne: "/profiles", refus: true, n: 2 });
  verdict("Prénom refusé deux fois par le serveur (cas du 31/12) : accueil", await accueil(p), await texte(p));

  p = await ouvrir({ panne: "/profiles", connu: true });
  verdict("Prénom illisible, déjà connu du téléphone : accueil", await accueil(p), await texte(p));

  p = await ouvrir({ panne: "/profiles" });
  await p.getByText("Pas de réseau").waitFor({ timeout: 25000 }).catch(() => {});
  let t = await texte(p);
  verdict("Prénom jamais lu : ni prénom demandé, ni « Se déconnecter »", /Vous restez connecté/.test(t) && !/appelez-vous|Se déconnecter/.test(t), t);
  await p.evaluate(() => { window.__panne = ""; window.dispatchEvent(new Event("online")); });
  verdict("Le réseau revient : accueil, sans rien toucher", await accueil(p), await texte(p));

  p = await ouvrir({ panne: "/auth/v1/token", perime: true });
  await p.getByText("Pas de réseau").waitFor({ timeout: 60000 }).catch(() => {});
  t = await texte(p);
  verdict("Jeton périmé sans réseau : pas d'écran de connexion", /Vous restez connecté/.test(t), t);
  verdict("Jeton périmé sans réseau : session gardée", await session(p));

  p = await ouvrir({ hash: "#/reglages" });
  await p.locator("main").waitFor(); await p.waitForTimeout(3000);
  const b = p.getByRole("button", { name: /déconnecter/ });
  await b.click();
  verdict("Réglages : un seul appui ne déconnecte pas", (await sorties(p)).length === 0 && await session(p));
  await b.click(); await p.waitForTimeout(800);
  verdict("Réglages : le second appui déconnecte cet appareil seulement", (await sorties(p)).join() === "scope=local" && !(await session(p)), await sorties(p));

  await nav.close();
  console.log(ko ? ko + " échec(s)" : "Tout est bon");
  process.exit(ko ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
