// Fonction Supabase « mail-libre » : envoie un mail écrit à l'avance depuis contact@gloups.info
// (presse, associations), avec les vignettes App Store et gloups.info sous « Gloups est disponible ».
import nodemailer from "npm:nodemailer@6.9.16";
import { createClient } from "npm:@supabase/supabase-js@2";

const FROM = "contact@gloups.info";
const FILES = "https://raw.githubusercontent.com/Farmerleribs/gloups/f6162301e0007d554e3c452def34625ee6434924/marketing/sages-femmes/";
const PRESSE = "https://raw.githubusercontent.com/Farmerleribs/gloups/3dad2e2fe582f2c55664826c52cb24f120b699f7/marketing/presse/ecran-verrouille.jpg";
const STORE = "https://apps.apple.com/fr/app/id6846200652";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (b: unknown, status = 200) => Response.json(b, { status });
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function html(texte: string, site: string) {
  const lien = (t: string) => t
    .replace(/App Store/g, `<a href="${STORE}" style="color:#1F4A3A">App Store</a>`)
    .replace(/(^|[^@\w])gloups\.info/g, `$1<a href="${site}" style="color:#1F4A3A">gloups.info</a>`);
  const badge = (id: string, url: string, alt: string) =>
    `<a href="${url}" style="display:inline-block;margin:0 8px 8px 0;text-decoration:none"><img src="cid:${id}@gloups" width="152" height="48" alt="${alt}" style="display:block;border:0"></a>`;
  const blocs = texte.split("\n\n").map((b) => {
    if (b.startsWith("• ")) {
      return `<ul style="margin:0 0 16px;padding-left:20px">${b.split("\n").map((l) => `<li style="margin:0 0 6px">${esc(l.slice(2))}</li>`).join("")}</ul>`;
    }
    const p = `<p style="margin:0 0 16px">${lien(esc(b)).replace(/\n/g, "<br>")}</p>`;
    if (b.startsWith("Avec Gloups, la réponse")) {
      return p + `<p style="margin:0 0 16px"><img src="cid:capture@gloups" width="260" alt="L'écran verrouillé de l'iPhone à 3 h 12 : dernier repas il y a 2 h 5 min" style="display:block;border:0;border-radius:12px"></p>`;
    }
    return b.startsWith("Gloups est disponible")
      ? p + `<p style="margin:0 0 16px">${badge("ios", STORE, "Télécharger dans l'App Store")}${badge("android", site, "Aussi sur Android : gloups.info")}</p>`
      : p;
  });
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:16px;font:16px/1.5 Arial,sans-serif;color:#1E2A24"><div style="max-width:600px">${blocs.join("")}</div></body></html>`;
}

async function image(id: string) {
  const jpg = id === "capture";
  const r = await fetch(jpg ? PRESSE : `${FILES}vignette-${id}.png`);
  if (!r.ok) throw new Error("Image introuvable : " + id);
  return { filename: jpg ? "gloups-ecran-verrouille.jpg" : `vignette-${id}.png`, cid: id + "@gloups", contentType: jpg ? "image/jpeg" : "image/png", contentDisposition: "inline" as const, content: new Uint8Array(await r.arrayBuffer()) };
}

Deno.serve(async (req) => {
  const { data: ok } = await db.rpc("outreach_key_ok", { p_key: req.headers.get("x-outreach-key") ?? "" });
  if (ok !== true) return json({ error: "refus" }, 401);
  const pass = Deno.env.get("GLOUPS_SMTP_PASSWORD");
  if (!pass) return json({ error: "mot_de_passe_absent" }, 503);
  const b = await req.json().catch(() => ({}));
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i.test(b.to ?? "") || !/^[^\r\n]{5,90}$/.test(b.objet ?? "") ||
    !/^[a-z]{2,20}$/.test(b.src ?? "") || typeof b.texte !== "string" || b.texte.length < 50 || b.texte.length > 5000) return json({ error: "champs" }, 400);
  try {
    const smtp = nodemailer.createTransport({
      host: "smtp.mail.ovh.net", port: 465, secure: true, auth: { user: FROM, pass },
      connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000,
    });
    const info = await smtp.sendMail({
      from: { name: "Gloups", address: FROM }, to: b.to, subject: b.objet, text: b.texte,
      html: html(b.texte, "https://gloups.info/?src=" + b.src),
      attachments: await Promise.all(["ios", "android", ...(b.texte.includes("Avec Gloups, la réponse") ? ["capture"] : [])].map(image)),
    });
    return json({ ok: true, accepted: info.accepted.length, response: info.response });
  } catch (e) {
    return json({ error: "envoi", detail: String((e as Error).message).slice(0, 300) }, 502);
  }
});
