// Contenu de la carte permanente de l'iPhone, calculé d'après les saisies de la famille.
// Mêmes règles que l'app : nativeSync (js/app.js) et GloupsDay.state (ios/App/Shared/GloupsShared.swift).
// Les noms des champs sont ceux de GloupsTimerAttributes.ContentState : un champ obligatoire absent
// ou mal nommé, et iOS ignore l'envoi sans rien dire.

export type Ev = { id: string; type: string; started_at: string; ended_at: string | null; data: Record<string, unknown> | null };
export type Facts = {
  now: number;                 // heure de lecture de la base, en ms
  child: { first_name: string; birth_date: string | null };
  feed: Ev | null;             // dernier repas terminé
  sleep: Ev | null;            // dernier sommeil terminé
  bottle: Ev | null;           // dernier biberon avec une quantité
  running: Ev[];               // minuteurs en cours, le plus récent d'abord
};

// ActivityKit encode les dates en secondes depuis le 1er janvier 2001
export const ref = (t: string | number) => new Date(t).getTime() / 1000 - 978307200;

const NB = "\u00a0";
export function breast(side: unknown): string {
  return side === "left" ? "Sein gauche" : side === "right" ? "Sein droit" : "Tétée";
}
export function feedLabel(e: Ev): string {
  const d = e.data ?? {}, ml = d.ml != null ? ` ${d.ml}${NB}ml` : "";
  if (e.type === "feed.breast") return breast(d.side);
  if (e.type === "feed.bottle") {
    return "Biberon" + ml + (d.brand ? " · " + String(d.brand).toLowerCase()
      : d.milk === "breastmilk" ? " · lait maternel" : d.milk === "formula" ? " · lait infantile" : "");
  }
  if (e.type === "feed.pump") return "Tire-lait" + ml;
  return "Solide · " + ((d.foods as { name: string }[] | undefined) ?? []).map((x) => x.name).join(", ");
}

// Quatre quantités en multiples de 30 ml, selon l'âge (GloupsDay.steps)
export function steps(ageDays: number): number[] {
  const lo = ageDays < 21 ? 30 : ageDays < 45 ? 60 : ageDays < 90 ? 90 : ageDays < 150 ? 120 : 150;
  return [0, 1, 2, 3].map((i) => lo + i * 30);
}

export function cardState(f: Facts) {
  const from = f.now - 12 * 3600000;
  const age = f.child.birth_date ? Math.max(0, Math.floor((f.now - Date.parse(f.child.birth_date + "T12:00:00Z")) / 86400000)) : 30;
  const qs = steps(age), usual = Number(f.bottle?.data?.ml) || qs[1];
  const milk = f.bottle?.data?.milk, side = f.feed?.type === "feed.breast" ? f.feed.data?.side : null;
  const sleeping = f.running.find((e) => e.type === "sleep"), feeding = f.running.find((e) => e.type === "feed.breast");
  const run = feeding ?? sleeping;
  const day: Record<string, unknown> = {
    from: ref(from), span: 900, sleeps: [], feeds: [], breast: !!side, nextSide: side === "left" ? "d" : "g",
    step: "", q: qs.reduce((a, b) => (Math.abs(b - usual) < Math.abs(a - usual) ? b : a)), qs, server: ref(f.now),
  };
  if (f.feed) { day.feedAt = ref(f.feed.ended_at ?? f.feed.started_at); day.feedLabel = feedLabel(f.feed); }
  if (f.sleep && !sleeping) day.awakeSince = ref(f.sleep.ended_at!);
  if (milk === "breastmilk" || milk === "formula") day.milk = milk;
  if (sleeping) { day.sleepId = sleeping.id; day.sleepStart = ref(sleeping.started_at); }
  return {
    title: feeding ? breast(feeding.data?.side) : sleeping ? "Sommeil" : f.child.first_name,
    startedAt: run ? ref(run.started_at) : ref(from),
    day, ...(run ? { run: { id: run.id, kind: run.type } } : {}),
  };
}
