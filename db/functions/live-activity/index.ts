// Gloups · fonction Edge « live-activity »
// Appelée par la base quand un minuteur démarre ou s'arrête, et à chaque repas : prévient les iPhone des autres parents
// (Activités en direct) par une notification Apple invisible, pour que leur écran verrouillé suive.
// Secret de la fonction : APNS_KEY_P8 (contenu du fichier .p8). Le secret partagé avec la base
// est dans le coffre de Supabase (vault « live_hook_secret ») et se vérifie par public.live_hook_ok.
import { createClient } from "npm:@supabase/supabase-js@2";
import { SignJWT, importPKCS8 } from "npm:jose@5";
import { cardState, ref } from "./card.ts";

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

const SIDE: Record<string, string> = { left: "Sein gauche", right: "Sein droit" };

async function send(token: string, payload: unknown): Promise<number> {
  const r = await fetch(`${HOST}/3/device/${token}`, {
    method: "POST",
    headers: { authorization: `bearer ${await apnsToken()}`, "apns-topic": TOPIC, "apns-push-type": "liveactivity", "apns-priority": "10",
      // iPhone sans réseau : Apple garde le dernier envoi 4 h
      "apns-expiration": String(Math.floor(Date.now() / 1000) + 4 * 3600) },
    body: JSON.stringify(payload),
  });
  if (r.status !== 200) console.log("APNs", r.status, await r.text());
  return r.status;
}

// Cartes permanentes à partir de l'app 1.2.1 build 15 (jeton avec child_id) : le serveur recalcule tout leur
// contenu d'après la base, au lieu de rejouer l'événement reçu. Deux saisies rapprochées donnent ainsi le même résultat.
// deno-lint-ignore no-explicit-any
async function refreshCards(e: any): Promise<number> {
  await new Promise((r) => setTimeout(r, 700));   // changement de sein : l'arrêt et le départ arrivent ensemble
  const [tokens, members] = await Promise.all([
    db.from("live_activity_tokens").select("token, user_id").eq("family_id", e.family_id).eq("child_id", e.child_id)
      .gte("updated_at", new Date(Date.now() - 13 * 3600000).toISOString()),   // iOS retire une carte après 12 h au plus
    db.from("family_members").select("user_id").eq("family_id", e.family_id).eq("status", "active"),
  ]);
  const active = new Set((members.data ?? []).map((m) => m.user_id));
  const targets = (tokens.data ?? []).filter((t) => active.has(t.user_id) && t.user_id !== e.app_user);
  if (!targets.length) return 0;
  const now = Date.now();
  const FEED = "type.in.(feed.breast,feed.bottle,feed.pump),and(type.eq.note,data->>kind.eq.solid)";
  const evs = () => db.from("events").select("id, type, started_at, ended_at, data").eq("family_id", e.family_id).eq("child_id", e.child_id)
    .is("deleted_at", null).order("started_at", { ascending: false });
  const [child, feed, sleep, bottle, running] = await Promise.all([
    db.from("children").select("first_name, birth_date").eq("id", e.child_id).is("deleted_at", null).maybeSingle(),
    evs().or(FEED).not("ended_at", "is", null).limit(1).maybeSingle(),
    evs().eq("type", "sleep").not("ended_at", "is", null).limit(1).maybeSingle(),
    evs().eq("type", "feed.bottle").not("data->>ml", "is", null).limit(1).maybeSingle(),
    evs().in("type", ["sleep", "feed.breast"]).is("ended_at", null).limit(10),
  ]);
  const bad = [tokens, members, child, feed, sleep, bottle, running].find((r) => r.error);
  if (bad || !child.data) { console.log("lecture", bad?.error?.message ?? "enfant absent"); return 0; }   // mieux vaut une carte en retard qu'une carte fausse
  const state = cardState({ now, child: child.data, feed: feed.data, sleep: sleep.data, bottle: bottle.data, running: running.data ?? [] });
  await Promise.all(targets.map(async (t) => {
    const s = await send(t.token, { aps: { timestamp: Math.floor(now / 1000), event: "update", "content-state": state } });
    if (s === 400 || s === 410) await db.from("live_activity_tokens").delete().eq("token", t.token);
  }));
  return targets.length;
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
  const cards = refreshCards(e);
  if (e.op === "end") {
    // Arrêter la carte de ce minuteur sur tous les iPhone de la famille
    rows = (await db.from("live_activity_tokens").select("*").eq("family_id", e.family_id).eq("event_id", e.id).is("child_id", null)).data ?? [];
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
    await db.from("live_activity_tokens").delete().eq("event_id", e.id).is("child_id", null);
  } else if (REMOTE_START && e.op === "start") {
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
  return new Response(JSON.stringify({ sent: rows.length, cards: await cards }), { headers: { "content-type": "application/json" } });
});
