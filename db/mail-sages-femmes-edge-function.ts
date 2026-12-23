// Fonction Supabase « mail-sages-femmes » : envoie le mail de présentation (ou la relance)
// depuis contact@gloups.info, une personne à la fois, avec son affichette et la fiche de suivi.
// Accès : en-tête x-outreach-key vérifié par public.outreach_key_ok (clé dans Vault).
// Mot de passe de la boîte : secret GLOUPS_SMTP_PASSWORD, jamais dans le code ni dans les réponses.
import nodemailer from "npm:nodemailer@6.9.16";
import { createClient } from "npm:@supabase/supabase-js@2";

const FROM = "contact@gloups.info";
const FILES = "https://raw.githubusercontent.com/Farmerleribs/gloups/a391d358a8a47dfa2c9bd53cca1995224a1fa061/";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const PIED = "J'ai trouvé votre adresse dans l'annuaire des sages-femmes libérales de Haute-Normandie. " +
  "Si vous ne souhaitez plus de message de ma part, répondez simplement « non merci ».";

function presentation(nom: string) {
  return `Bonjour ${nom},

Je m'appelle Axel et je suis jeune papa. J'ai créé Gloups pour mon fils : une application gratuite et sans publicité où les deux parents notent les tétées, les biberons, les couches et le sommeil dans le même carnet.

Le jour de votre visite, les parents peuvent ainsi vous montrer ce qui s'est passé, au lieu d'essayer de s'en souvenir.

Je vous joins deux documents : une affichette A5 pour votre salle d'attente, et une fiche de suivi à imprimer pour les parents qui préfèrent le papier. Vous pouvez utiliser la fiche même si l'application ne vous intéresse pas.

Et si quelque chose manque ou vous gêne dans Gloups, votre avis de professionnelle m'intéresse beaucoup.

Merci pour votre temps,

Axel, créateur de Gloups
gloups.info

${PIED}`;
}

function relance(nom: string) {
  return `Bonjour ${nom},

Je me permets une seule relance au sujet de l'affichette Gloups. Est-ce qu'elle pourrait être utile aux parents que vous suivez ? Si ce n'est pas le cas, je ne vous écrirai plus.

Bonne journée,
Axel

${PIED}`;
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
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i.test(b.to ?? "") || !/^(sage|sf\d\d)$/.test(b.code ?? "") ||
      !/^[\p{L}' -]{2,60}$/u.test(b.nom ?? "")) return json({ error: "champs" }, 400);
    const first = b.action === "presentation";
    const info = await smtp.sendMail({
      from: { name: "Axel de Gloups", address: FROM }, to: b.to,
      subject: "Une affichette pour les jeunes parents que vous suivez",
      text: first ? presentation(b.nom) : relance(b.nom),
      attachments: first
        ? [await pdf(`marketing/sages-femmes/${b.code}.pdf`, "affichette-gloups.pdf"),
          await pdf("guides/fiche-suivi-nouveau-ne.pdf", "fiche-suivi-nouveau-ne.pdf")]
        : [],
    });
    return json({ ok: true, code: b.code, accepted: info.accepted.length, response: info.response });
  } catch (e) {
    return json({ error: "envoi", code: b.code ?? null, detail: String((e as Error).message).slice(0, 300) }, 502);
  }
});
