// Gloups · fonction Edge « live-activity »
// Appelée par la base quand un minuteur démarre ou s'arrête : prévient les iPhone des autres parents
// (Activités en direct) par une notification Apple invisible, pour que leur écran verrouillé suive.
// Secret de la fonction : APNS_KEY_P8 (contenu du fichier .p8). Le secret partagé avec la base
// est dans le coffre de Supabase (vault « live_hook_secret ») et se vérifie par public.live_hook_ok.
import { createClient } from "npm:@supabase/supabase-js@2";
import { SignJWT, importPKCS8 } from "npm:jose@5";

const TEAM = "J53RL2UDZN";
const KEY_ID = Deno.env.get("APNS_KEY_ID") ?? "7RXA27993C";   // identifiant public de la clé APNs
const TOPIC = "info.gloups.app.push-type.liveactivity";
const HOST = "https://api.push.apple.com";
// Afficher aussi chez les autres un minuteur lancé par un parent (avec une alerte) : pas demandé, désactivé
const REMOTE_START = false;
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

let jwt = "", jwtAt = 0;
async function apnsToken(): Promise<string> {
  if (jwt && Date.now() - jwtAt < 40 * 60 * 1000) return jwt;
  const key = await importPKCS8(Deno.env.get("APNS_KEY_P8")!.trim(), "ES256");
  jwt = await new SignJWT({}).setProtectedHeader({ alg: "ES256", kid: KEY_ID })
    .setIssuer(TEAM).setIssuedAt().sign(key);
  jwtAt = Date.now();
  return jwt;
}

// ActivityKit encode les dates en secondes depuis le 1er janvier 2001
const ref = (iso: string) => new Date(iso).getTime() / 1000 - 978307200;
const SIDE: Record<string, string> = { left: "Sein gauche", right: "Sein droit" };

async function send(token: string, payload: unknown): Promise<number> {
  const r = await fetch(`${HOST}/3/device/${token}`, {
    method: "POST",
    headers: { authorization: `bearer ${await apnsToken()}`, "apns-topic": TOPIC, "apns-push-type": "liveactivity", "apns-priority": "10" },
    body: JSON.stringify(payload),
  });
  if (r.status !== 200) console.log("APNs", r.status, await r.text());
  return r.status;
}

Deno.serve(async (req) => {
  const ok = (await db.rpc("live_hook_ok", { s: req.headers.get("x-gloups-hook") ?? "" })).data === true;
  if (!ok) return new Response("non", { status: 401 });
  const e = await req.json();
  const now = Math.floor(Date.now() / 1000);
  const title = e.type === "sleep" ? "Sommeil" : e.type === "cry" ? "Pleurs" : (SIDE[e.side] ?? "Tétée");
  const state = { title, startedAt: ref(e.started_at) };
  // deno-lint-ignore no-explicit-any
  let rows: any[] = [];
  if (e.op === "end") {
    // Arrêter la carte de ce minuteur sur tous les iPhone de la famille
    rows = (await db.from("live_activity_tokens").select("*").eq("family_id", e.family_id).eq("event_id", e.id)).data ?? [];
    for (const t of rows) {
      if (t.rest) {
        // Carte permanente (1.2.1 et plus) : elle revient au repos, avec la fin du sommeil ou de la tétée
        const rest = structuredClone(t.rest);
        if (e.ended_at && rest.day && e.type === "sleep") rest.day.awakeSince = ref(e.ended_at);
        if (e.ended_at && rest.day && e.type === "feed.breast") { rest.day.feedAt = ref(e.ended_at); rest.day.feedLabel = title; }
        const s = await send(t.token, { aps: { timestamp: now, event: "update", "content-state": rest } });
        if (s === 400 || s === 410) await db.from("live_activity_tokens").delete().eq("token", t.token);
        else await db.from("live_activity_tokens").update({ event_id: "day", rest: null }).eq("token", t.token).eq("event_id", e.id);
        continue;
      }
      const s = await send(t.token, { aps: { timestamp: now, event: "end", "content-state": state, "dismissal-date": now } });
      if (s === 400 || s === 410) await db.from("live_activity_tokens").delete().eq("token", t.token);
    }
    await db.from("live_activity_tokens").delete().eq("event_id", e.id);
  } else if (REMOTE_START) {
    // Afficher le minuteur sur les iPhone des autres membres (démarrage à distance, iOS 17.2 et plus)
    const child = (await db.from("children").select("first_name").eq("id", e.child_id).single()).data?.first_name ?? "";
    rows = (await db.from("live_activity_tokens").select("token, user_id").eq("family_id", e.family_id).eq("event_id", "start")).data ?? [];
    for (const t of rows) {
      if (t.user_id === e.created_by) continue;
      const s = await send(t.token, { aps: { timestamp: now, event: "start", "content-state": state,
        "attributes-type": "GloupsTimerAttributes", attributes: { eventId: e.id, kind: e.type, child },
        alert: { title: child || "Gloups", body: title + " en cours" } } });
      if (s === 400 || s === 410) await db.from("live_activity_tokens").delete().eq("token", t.token);
    }
  }
  return new Response(JSON.stringify({ sent: rows.length }), { headers: { "content-type": "application/json" } });
});
