// Fonction Supabase « mail-sages-femmes » : envoie le mail de présentation (ou la relance)
// depuis contact@gloups.info, une personne à la fois, avec son affichette et la fiche de suivi.
// Accès : en-tête x-outreach-key vérifié par public.outreach_key_ok (clé dans Vault).
// Mot de passe de la boîte : secret GLOUPS_SMTP_PASSWORD, jamais dans le code ni dans les réponses.
import nodemailer from "npm:nodemailer@6.9.16";
import { createClient } from "npm:@supabase/supabase-js@2";

const FROM = "contact@gloups.info";
const FILES = "https://raw.githubusercontent.com/Farmerleribs/gloups/f6162301e0007d554e3c452def34625ee6434924/";
const OBJET = "Pour aider les jeunes parents que vous suivez";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

// Annuaire où l'adresse a été trouvée : cité en bas de chaque mail
const SOURCES: Record<string, string> = {
  normandie: "l'annuaire des sages-femmes libérales de Haute-Normandie",
  perinat92: "l'annuaire public du Réseau Périnat 92",
  idf: "l'annuaire du Réseau Sages-Femmes Paris Île-de-France",
  ordre: "l'annuaire public de l'Ordre des sages-femmes",
  annm: "l'annuaire du site annm.fr",
  provence: "l'annuaire du Collectif des sages-femmes de Provence",
};
const pied = (source: string) => `J'ai trouvé votre adresse dans ${SOURCES[source]}. ` +
  "Si vous ne souhaitez plus de message de ma part, répondez simplement « non merci ».";

function presentation(nom: string, source: string) {
  return `Bonjour ${nom},

À la naissance de mon fils, on nous a recommandé à l'hôpital de tout suivre : ses repas, ses couches, son sommeil. Notre sage-femme nous l'a demandé aussi. Je voulais un outil plus clair et plus agréable qu'une feuille à remplir, alors j'ai créé Gloups.

Gloups est une application gratuite et sans publicité. En un geste, les parents notent :

• les repas : les tétées avec le côté et la durée, les biberons avec la quantité ;
• les pipis et les selles ;
• le rythme de sommeil, de jour comme de nuit ;
• le poids et leurs observations.

Les deux parents partagent le même carnet, chacun sur son téléphone. Fini les « il a mangé quand, déjà ? » à 3 h du matin.

Et quand vous leur demandez comment se passent les journées, la réponse est sous leurs yeux : combien de repas, combien de couches, combien d'heures de sommeil.

J'en ai parlé avec plusieurs sages-femmes. Elles m'ont dit que Gloups pouvait vraiment faciliter l'arrivée d'un bébé dans une famille. C'est pour cela que je me permets de vous écrire.

Gloups est disponible sur iPhone, dans l'App Store, et sur Android, depuis gloups.info.

Je vous joins une affichette avec un QR code pour votre salle d'attente, et une fiche de suivi à imprimer pour les familles qui préfèrent le papier.

Si Gloups vous semble utile, parlez-en aux parents que vous suivez. Et si vous avez une remarque ou une idée, répondez-moi : votre regard de sage-femme m'aidera à l'améliorer.

Bien à vous,

Le créateur de Gloups
contact@gloups.info

${pied(source)}`;
}

function relance(nom: string, source: string) {
  return `Bonjour ${nom},

Je vous ai écrit la semaine dernière au sujet de Gloups, l'application gratuite qui aide les jeunes parents à suivre les repas, les couches et le sommeil de leur bébé.

Pensez-vous qu'elle pourrait être utile aux familles que vous suivez ? Si ce n'est pas le cas, je ne vous écrirai plus.

Bonne journée,

Le créateur de Gloups
contact@gloups.info

${pied(source)}`;
}

// Vignettes placées sous le paragraphe « Gloups est disponible » (images jointes au mail)
const VIGNETTES = [
  { id: "ios", w: 152, alt: "Télécharger dans l'App Store", url: (_: string) => "https://apps.apple.com/fr/app/id6846200652" },
  { id: "android", w: 152, alt: "Aussi sur Android : gloups.info", url: (c: string) => "https://gloups.info/?src=" + c },
  { id: "instagram", w: 145, alt: "Suivez-nous sur Instagram", url: (_: string) => "https://www.instagram.com/gloups_app/" },
];
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function html(texte: string, code: string) {
  const blocs = texte.split("\n\n").map((b) => {
    if (b.startsWith("• ")) {
      return `<ul style="margin:0 0 16px;padding-left:20px">${b.split("\n").map((l) => `<li style="margin:0 0 6px">${esc(l.slice(2))}</li>`).join("")}</ul>`;
    }
    const petit = b.startsWith("J'ai trouvé votre adresse") ? ";font-size:12px;color:#5B655D" : "";
    const p = `<p style="margin:0 0 16px${petit}">${esc(b).replace(/\n/g, "<br>")}</p>`;
    if (b.startsWith("Les deux parents partagent")) {
      return p + `<p style="margin:0 0 16px"><a href="https://apps.apple.com/fr/app/id6846200652"><img src="cid:captures@gloups" width="600" alt="Trois écrans de Gloups : la journée de bébé, l’écran verrouillé et le suivi des reflux" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:12px"></a></p>`;
    }
    if (!b.startsWith("Gloups est disponible")) return p;
    return p + `<p style="margin:0 0 16px">${VIGNETTES.map((v) =>
      `<a href="${v.url(code)}" style="display:inline-block;margin:0 8px 8px 0;text-decoration:none"><img src="cid:${v.id}@gloups" width="${v.w}" height="48" alt="${v.alt}" style="display:block;border:0"></a>`).join("")}</p>`;
  });
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:16px;font:16px/1.5 Arial,sans-serif;color:#1E2A24"><div style="max-width:600px">${blocs.join("")}</div></body></html>`;
}

async function image(fichier: string, id: string, contentType: string) {
  const r = await fetch(`${FILES}marketing/sages-femmes/${fichier}`);
  if (!r.ok) throw new Error("Image introuvable : " + fichier);
  return { filename: fichier, cid: id + "@gloups", contentType, contentDisposition: "inline" as const, content: new Uint8Array(await r.arrayBuffer()) };
}

async function pdf(path: string, filename: string) {
  const r = await fetch(FILES + path);
  if (!r.ok) throw new Error("Pièce jointe introuvable : " + path);
  return { filename, content: new Uint8Array(await r.arrayBuffer()), contentType: "application/pdf" };
}

const json = (b: unknown, status = 200) => Response.json(b, { status });

Deno.serve(async (req) => {
  const { data: ok } = await db.rpc("outreach_key_ok", { p_key: req.headers.get("x-outreach-key") ?? "" });
  if (ok !== true) return json({ error: "refus" }, 401);
  const pass = Deno.env.get("GLOUPS_SMTP_PASSWORD");
  if (!pass) return json({ error: "mot_de_passe_absent" }, 503);
  const b = await req.json().catch(() => ({}));
  const smtp = nodemailer.createTransport({
    host: "smtp.mail.ovh.net", port: 465, secure: true, auth: { user: FROM, pass },
    connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000,
  });
  try {
    if (b.action === "verifier") { await smtp.verify(); return json({ ok: true }); }
    if (b.action !== "presentation" && b.action !== "relance") return json({ error: "action" }, 400);
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i.test(b.to ?? "") || !/^(sage|sf\d{2,3})$/.test(b.code ?? "") ||
      !/^[\p{L}' -]{2,60}$/u.test(b.nom ?? "") || !Object.hasOwn(SOURCES, b.source ?? "")) return json({ error: "champs" }, 400);
    const first = b.action === "presentation";
    const texte = first ? presentation(b.nom, b.source) : relance(b.nom, b.source);
    const info = await smtp.sendMail({
      from: { name: "Gloups", address: FROM }, to: b.to,
      subject: /^[^\r\n]{5,90}$/.test(b.objet ?? "") ? b.objet : OBJET,
      text: texte,
      html: html(texte, b.code),
      attachments: first
        ? [await pdf(`marketing/sages-femmes/${b.code}.pdf`, "affichette-gloups.pdf"),
          await pdf("guides/fiche-suivi-nouveau-ne.pdf", "fiche-suivi-nouveau-ne.pdf"),
          await image("captures.jpg", "captures", "image/jpeg"),
          ...await Promise.all(VIGNETTES.map((v) => image(`vignette-${v.id}.png`, v.id, "image/png")))]
        : [],
    });
    return json({ ok: true, code: b.code, accepted: info.accepted.length, response: info.response });
  } catch (e) {
    return json({ error: "envoi", code: b.code ?? null, detail: String((e as Error).message).slice(0, 300) }, 502);
  }
});
