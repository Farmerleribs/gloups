/* Gloups : banc de test. Remplace Supabase par une famille fictive, avant le chargement de l'app.
   Chargé uniquement par tests/qa/serve.py (jamais publié sur gloups.info). */
(function () {
  "use strict";
  var P = new URLSearchParams(location.search);
  var MODE = P.get("qa") || "auth";          // auth | anon
  var FX = (P.get("fx") || "").split(",");   // empty, nosleep, avis, insta, android, longbreast
  var U = "11111111-1111-1111-1111-111111111111", C2 = "22222222-2222-2222-2222-222222222222";
  var F = "aaaaaaaa-0000-0000-0000-000000000001", CH = "bbbbbbbb-0000-0000-0000-000000000001", CH2 = "cccccccc-2222-2222-2222-222222222222";
  // Animation d'ouverture : coupée pour la revue des écrans, jouée avec ?ouv=0 à 4
  window.GLOUPS_OUV = P.has("ouv") ? Number(P.get("ouv")) : "off";
  var NOW = Date.now();
  function iso(m) { return new Date(NOW - m * 60000).toISOString(); }
  function fut(m) { return new Date(NOW + m * 60000).toISOString(); }
  function has(k) { return FX.indexOf(k) >= 0; }

  // Navigateur intégré simulé (Instagram iPhone ou Android)
  try { sessionStorage.removeItem("gloups.inapp"); } catch (e) { /* rien */ }
  if (has("insta") || has("android")) {
    var ua = has("android")
      ? "Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 Instagram 358.0.0.51.97 Android"
      : navigator.userAgent + " Instagram 385.0.0.25.84 (iPhone15,2; iOS 18_5; fr_FR; fr; scale=3.00)";
    try { Object.defineProperty(navigator, "userAgent", { get: function () { return ua; } }); } catch (e) { /* rien */ }
  }

  // App iPhone simulée (extensions natives factices) : gcalapp = Google donne un code, gcalannule = écran Google fermé
  var NAT = [], gcalOn = false;
  if (has("gcalapp") || has("gcalannule")) {
    var gmode = null, faux = {
      SocialLogin: {
        initialize: function (o) { NAT.push("init:" + (o.google && o.google.mode)); if (o.google) gmode = o.google.mode; return Promise.resolve(); },
        login: function (o) {
          NAT.push("login:" + gmode + ":" + o.options.scopes.join(" "));
          if (has("gcalannule")) return Promise.reject(new Error("The user canceled the sign-in flow."));
          return Promise.resolve({ provider: "google", result: gmode === "offline" ? { serverAuthCode: "code-app", responseType: "offline" } : { idToken: "x" } });
        }
      }
    };
    var plug = function (n) { return new Proxy(faux[n] || {}, { get: function (t, k) { return t[k] || function () { return Promise.resolve({}); }; } }); };
    window.Capacitor = { isNativePlatform: function () { return true; }, getPlatform: function () { return "ios"; }, Plugins: {}, registerPlugin: plug };
  }

  // ---------- Données ----------
  var ev = function (id, type, s, e, data, by, child) { return { id: id, family_id: F, child_id: child || CH, type: type, started_at: iso(s), ended_at: e == null ? null : iso(e), data: Object.assign({ v: 1 }, data || {}), created_by: by || U }; };
  var events = [
    ev("e1", "sleep", 57, null, { place: "cosleep" }, C2),
    ev("e2", "feed.breast", 110, 95, { side: "left" }, C2),
    ev("e3", "diaper", 102, 102, { pee: true, poo: true, color: "mustard", texture: "seedy" }),
    ev("e4", "feed.bottle", 300, 300, { ml: 90, milk: "breastmilk" }),
    ev("e5", "sleep", 400, 310),
    ev("e6", "note", 1600, 1600, { text: "Rendez-vous pédiatre jeudi <b>test</b>" }),
    ev("e7", "note", 75, 75, { text: "Petits boutons rouges sur les joues ce matin, à montrer au pédiatre jeudi." }, C2),
    ev("e8", "note", 60 * 24 * 3 + 200, 60 * 24 * 3 + 200, { text: "Gros rot après le biberon de 18 h, puis il s'est endormi tout de suite." }),
    ev("e9", "note", 60 * 24 * 12, 60 * 24 * 12, { text: "Premier vrai sourire en réponse !" }, C2),
    ev("j1", "feed.bottle", 200, 200, { ml: 120, milk: "formula" }, U, CH2),
    ev("j2", "sleep", 260, 205, {}, U, CH2)
  ];
  // 3 semaines d'historique (sommeils, repas, couches) pour la prédiction et les tendances
  for (var d = 1; d <= 21; d++) {
    var b = d * 1440;
    [[b - 180, b - 260], [b - 420, b - 510], [b - 700, b - 790], [b - 980, b - 1400]].forEach(function (p, k) { events.push(ev("h" + d + "s" + k, "sleep", p[1], p[0])); });
    [b - 150, b - 400, b - 650, b - 900, b - 1200].forEach(function (m, k) { events.push(ev("h" + d + "f" + k, k % 2 ? "feed.bottle" : "feed.breast", m, k % 2 ? m : m - 15, k % 2 ? { ml: 100 + d, milk: "formula" } : { side: k % 4 ? "right" : "left" })); });
    [b - 140, b - 620, b - 1100].forEach(function (m, k) { events.push(ev("h" + d + "d" + k, "diaper", m, m, { pee: true, poo: k === 1 })); });
  }
  events.forEach(function (e) { if (Date.parse(e.ended_at) < Date.parse(e.started_at)) { var t = e.started_at; e.started_at = e.ended_at; e.ended_at = t; } });
  // Alarme du repas (bêta) : active le canal bêta ; « sonne » place la fin du dernier repas pour que l'alarme de 2 h tombe 8 s après l'ouverture
  // Sans précision, l'alarme est proposée à toute heure (w0 = w1) ; « jour » : plage qui exclut maintenant ; « defaut » : réglages d'usine
  if (has("alarme") || has("sonne")) {
    var cfg; Object.defineProperty(window, "GLOUPS_CONFIG", { configurable: true, get: function () { return cfg; }, set: function (v) { v.channel = "beta"; cfg = v; } });
    try { if (has("sonne")) localStorage.setItem("gloups.alarme", JSON.stringify({ on: true, m: 120, child: CH, vol: 1, w0: 0, w1: 0 })); else if (has("defaut")) localStorage.removeItem("gloups.alarme"); else if (!has("garde")) localStorage.setItem("gloups.alarme", JSON.stringify(has("jour") ? { w0: (new Date().getHours() * 60 + 120) % 1440, w1: (new Date().getHours() * 60 + 180) % 1440 } : { w0: 0, w1: 0 })); } catch (e) { /* rien */ }
  }
  if (has("sonne")) events.forEach(function (e) { if (e.id === "e2") { e.started_at = iso(135); e.ended_at = iso(120 - 8 / 60); } });
  // Anciennes saisies de pleurs (la fonction n'existe plus depuis la bêta 19) : une finie hier, une laissée en cours par une version précédente
  if (has("pleurs")) { events.push(ev("cr1", "cry", 1440 + 60, 1440 + 40, { soothe: "chut" })); events.push(ev("cr2", "cry", 12, null)); }
  if (has("nosleep")) events = events.filter(function (e) { return e.id !== "e1"; });
  if (has("sansdodo")) events = events.filter(function (e) { return e.type !== "sleep"; });   // arc libre pour noter un sommeil après coup
  if (has("longbreast")) events.push(ev("e9", "feed.breast", 100, null, { side: "right" }));   // minuteur de tétée oublié (plus de 1 h 20)
  // Diversification : Auguste a 5 mois, repas solides des dernières semaines (une 1re fois hier, réaction pas encore demandée)
  if (has("div5")) {
    var sol = function (id, m, foods, extra) { return ev(id, "note", m, m, Object.assign({ kind: "solid", foods: foods, text: "Repas solide · " + foods.map(function (f) { return f.name; }).join(", ") }, extra || {})); };
    var F_ = function (id, name, first, allergen) { var o = { id: id, name: name }; if (first) o.first = true; if (allergen) o.allergen = allergen; return o; };
    events.push(sol("s1", 60 * 24 * 20, [F_("carotte", "Carotte", true)], { liked: 3, qty: "taste", reaction: "none" }));
    events.push(sol("s2", 60 * 24 * 18, [F_("courgette", "Courgette", true)], { liked: 2, reaction: "none" }));
    events.push(sol("s3", 60 * 24 * 15, [F_("carotte", "Carotte")], { liked: 3 }));
    events.push(sol("s4", 60 * 24 * 12, [F_("yaourt", "Yaourt nature", true, "lait")], { liked: 3, reaction: "none" }));
    for (var k = 0; k < 3; k++) events.push(sol("sp" + k, 60 * 24 * (10 - k * 3), [F_("epinards", "Épinards", k === 0)], { liked: 1, reaction: k === 0 ? "none" : undefined }));
    events.push(sol("s5", 60 * 24 * 5, [F_("pomme", "Pomme", true), F_("carotte", "Carotte")], { liked: 3, qty: "all", reaction: "none" }));
    events.push(sol("s6", 60 * 22, [F_("oeuf", "Œuf", true, "oeuf")], { liked: 2, qty: "some" }));
  }
  // Signes : suivi du reflux depuis 9 jours ; reflux après les biberons de lait infantile, plus rares après les tétées
  if (has("obs")) {
    var ob = function (id, m, d) { return ev(id, "note", m, m, Object.assign({ kind: "obs", text: "signe" }, d)); };
    for (var od = 1; od <= 13; od++) {
      var ob0 = od * 1440;
      [ob0 - 150, ob0 - 400, ob0 - 650, ob0 - 900, ob0 - 1200].forEach(function (m, k) {
        var e0 = events.filter(function (x) { return x.id === "h" + od + "f" + k; })[0]; if (!e0) return;
        var end = (Date.now() - Date.parse(e0.ended_at || e0.started_at)) / 60000, hr = new Date(Date.parse(e0.ended_at || e0.started_at)).getHours();
        if (hr >= 22 || hr < 7) return;
        var meal = { id: e0.id, type: e0.type, what: (e0.type === "feed.bottle" ? "le biberon" : "la tétée"), gap: 35 };
        var refl = e0.type === "feed.bottle" ? (od + k) % 3 !== 0 : (od + k) % 5 === 0;
        events.push(ob("o" + od + k, end - (refl ? 20 + (od * 7 + k * 11) % 50 : 35), refl ? { sign: "reflux", level: 1 + (od + k) % 3, meal: meal, q: "meal" } : { sign: "none", of: "reflux", meal: meal, q: "meal" }));
      });
    }
    events.push(ob("orr", 60 * 24 * 2 + 300, { sign: "regurg", level: 1 }));
    events.push(ev("ob1", "feed.bottle", 45, 45, { ml: 150, milk: "formula", brand: "Infantile AR" }));
  }
  if (has("empty") || has("rien")) events = [];
  // Tendances : biberons des deux laits seulement, tétées seulement, ou un seul jour de saisies
  if (has("bib")) events.forEach(function (e, i) { if (e.type === "feed.breast") { e.type = "feed.bottle"; e.ended_at = e.started_at; e.data = { ml: 90 + i % 4 * 10, milk: "breastmilk" }; } });
  if (has("sein")) events = events.filter(function (e) { return e.type !== "feed.bottle"; });
  if (has("unjour")) events = events.filter(function (e) { return Date.parse(e.started_at) >= new Date(NOW).setHours(0, 0, 0, 0); });
  if (window.GLOUPS_QA) events = window.GLOUPS_QA.events;   // saisies, mesures, rendez-vous et rôle choisis par un essai (journal.py)
  // Mesures : poids et températures (une à 38,2 °C il y a 2 jours, une ce matin)
  var mz = function (id, kind, value, m, method, by) { return { id: id, family_id: F, child_id: CH, kind: kind, value: value, method: method, measured_at: iso(m), created_by: by || U }; };
  var MEAS = has("empty") ? [] : [
    mz("w1", "weight_g", 3420, 30000, "doctor"), mz("w2", "weight_g", 3610, 15000, "home"), mz("w3", "weight_g", 3900, 1000, "home", C2), mz("w4", "weight_g", 4120, 80, "home"),
    mz("t1", "temp_dc", 371, 60 * 24 * 4, "axillary"), mz("t2", "temp_dc", 382, 60 * 24 * 2 + 30, "rectal", C2), mz("t3", "temp_dc", 379, 60 * 24 * 2 - 120, "rectal"), mz("t4", "temp_dc", 374, 40, "rectal", C2)
  ];
  // Tailles (cm) à deux dates, et sexe de l'enfant quand l'essai le demande (fx=garcon ou fx=fille)
  if (has("sansmesure")) MEAS = [];
  else if (!has("empty")) MEAS.push(mz("l1", "length_mm", 505, 30000, "doctor"), mz("l2", "length_mm", 531, 8000, "home"));
  // Trente pesées rapprochées : les valeurs ne doivent jamais se chevaucher
  if (has("pesees")) for (var pw = 0; pw < 26; pw++) MEAS.push(mz("pw" + pw, "weight_g", 3400 + pw * 27 + (pw % 3) * 40, 40000 - pw * 1440, "home"));
  var SEX = has("garcon") ? "m" : has("fille") ? "f" : null;
  var APPTS = [
    { id: "ap1", family_id: F, child_id: CH, title: "Pédiatre", kind: "pediatre", starts_at: fut(60 * 26), ends_at: fut(60 * 26 + 30), location: "Cabinet du Dr Martin", notes: "Carnet de santé", reminders: ["veille", "1h"] },
    { id: "ap3", family_id: F, child_id: null, title: "Vaccins 2 mois", kind: "vaccin", starts_at: fut(60 * 24 * 12), ends_at: null, location: "PMI", notes: null, reminders: [] }
  ];
  if (window.GLOUPS_QA) { MEAS = window.GLOUPS_QA.meas || []; APPTS = window.GLOUPS_QA.appts || []; }
  var CHILDREN = has("empty") ? [] : [
    { id: CH, family_id: F, first_name: "Auguste", color: "#2B7262", birth_date: new Date(NOW - (has("dixans") ? 3650 : has("pesees") ? 28 : has("div5") ? 150 : has("div14") ? 112 : 30) * 864e5).toISOString().slice(0, 10), due_date: null, sex: SEX },
    { id: CH2, family_id: F, first_name: "Jules", color: "#5A50A0", birth_date: new Date(NOW - 30 * 864e5).toISOString().slice(0, 10), due_date: null }
  ];
  var USER = { id: U, aud: "authenticated", role: "authenticated", email: "test@example.com", app_metadata: { provider: "google" }, user_metadata: { full_name: "Axel Test" }, created_at: "2026-11-16T00:00:00Z" };

  // ---------- Stockage local : session, visite déjà faite ----------
  try {
    if (MODE === "auth") {
      localStorage.setItem("sb-xdyiaitqqfetcrlhtzjw-auth-token", JSON.stringify({ access_token: "x.y.z", refresh_token: "r", expires_at: Math.floor(NOW / 1000) + 86400, expires_in: 86400, token_type: "bearer", user: USER }));
      localStorage.setItem("gloups.tour." + U, "done");
      localStorage.setItem("gloups.installHidden", "1");
      // Invitation vers l'App Store : seulement avec fx=appstore (sinon elle s'ouvrirait pendant les autres étapes)
      if (has("appstore")) localStorage.removeItem("gloups.asInvite"); else localStorage.setItem("gloups.asInvite", '{"done":true}');
    } else {
      localStorage.removeItem("sb-xdyiaitqqfetcrlhtzjw-auth-token");
    }
  } catch (e) { /* rien */ }

  // ---------- Outils du banc (lus par run.py) ----------
  var QA = window.__qa = { calls: [], errors: [], native: NAT };
  window.addEventListener("error", function (e) { QA.errors.push("error: " + (e.message || e.type) + (e.filename ? " @" + e.filename.split("/").pop() + ":" + e.lineno : "")); });
  window.addEventListener("unhandledrejection", function (e) { QA.errors.push("rejection: " + (e.reason && e.reason.message || String(e.reason))); });
  document.addEventListener("securitypolicyviolation", function (e) { QA.errors.push("csp: " + e.violatedDirective + " " + (e.blockedURI || "")); });
  var cerr = console.error;
  console.error = function () { QA.errors.push("console: " + Array.prototype.map.call(arguments, String).join(" ").slice(0, 300)); return cerr.apply(console, arguments); };

  // Pas de service worker pendant les tests (sinon d'anciens fichiers peuvent rester en cache)
  try { if (navigator.serviceWorker) navigator.serviceWorker.register = function () { return Promise.resolve({}); }; } catch (e) { /* rien */ }

  // Temps réel : une fausse connexion qui s'ouvre et accepte chaque abonnement (aucun message ensuite)
  function FakeWS(url) {
    var self = this; this.url = url; this.readyState = 0; this.binaryType = "arraybuffer"; this._l = {};
    setTimeout(function () { self.readyState = 1; self._emit("open", {}); }, 50);
  }
  FakeWS.prototype._emit = function (type, ev) {
    if (typeof this["on" + type] === "function") this["on" + type](ev);
    (this._l[type] || []).forEach(function (f) { f(ev); });
  };
  FakeWS.prototype.addEventListener = function (t, f) { (this._l[t] = this._l[t] || []).push(f); };
  FakeWS.prototype.removeEventListener = function (t, f) { this._l[t] = (this._l[t] || []).filter(function (g) { return g !== f; }); };
  FakeWS.prototype.close = function () { this.readyState = 3; this._emit("close", { code: 1000 }); };
  FakeWS.prototype.send = function (data) {
    var self = this, m; try { m = JSON.parse(data); } catch (e) { return; }
    var arr = Array.isArray(m), topic = arr ? m[2] : m.topic, event = arr ? m[3] : m.event, payload = (arr ? m[4] : m.payload) || {}, ref = arr ? m[1] : m.ref, jref = arr ? m[0] : m.join_ref;
    if (event !== "phx_join" && event !== "heartbeat" && event !== "access_token") return;
    var resp = {};
    if (event === "phx_join") {
      var pc = payload.config && payload.config.postgres_changes || [];
      resp = { postgres_changes: pc.map(function (b, i) { return Object.assign({ id: 1000 + i }, b); }) };
    }
    var rep = { status: "ok", response: resp };
    var out = arr ? JSON.stringify([jref, ref, topic, "phx_reply", rep]) : JSON.stringify({ topic: topic, event: "phx_reply", payload: rep, ref: ref, join_ref: jref });
    setTimeout(function () { self._emit("message", { data: out }); }, 20);
  };
  FakeWS.CONNECTING = 0; FakeWS.OPEN = 1; FakeWS.CLOSING = 2; FakeWS.CLOSED = 3;
  var RealWS = window.WebSocket;
  window.WebSocket = function (url, p) { return /supabase\.co/.test(url) ? new FakeWS(url) : new RealWS(url, p); };
  Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });

  // ---------- Faux Supabase ----------
  var realFetch = window.fetch.bind(window);
  function json(data, status) { return Promise.resolve(new Response(data === undefined ? "" : JSON.stringify(data), { status: status || 200, headers: { "Content-Type": "application/json" } })); }
  function eqParam(u, k) { var m = new RegExp("[?&]" + k + "=eq\\.([^&]+)").exec(u); return m ? decodeURIComponent(m[1]) : null; }
  var nid = 0;
  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : input.url;
    if (!/supabase\.co/.test(url)) return realFetch(input, init);
    init = init || {};
    var method = (init.method || (input && input.method) || "GET").toUpperCase();
    var hdr = init.headers || {}; var accept = (hdr.get ? hdr.get("Accept") : (hdr.Accept || hdr.accept)) || "";
    var body = null; try { body = init.body ? JSON.parse(init.body) : null; } catch (e) { body = init.body; }
    var path = url.replace(/^https:\/\/[^/]+/, "");
    QA.calls.push({ m: method, p: path.split("?")[0], q: path.split("?")[1] || "", b: body, t: Date.now() });
    function ok(data) { if (/vnd\.pgrst\.object/.test(accept) && Array.isArray(data)) data = data[0] || null; return json(data); }
    var has_ = function (s) { return path.indexOf(s) >= 0; };
    if (has_("/auth/v1/user")) return MODE === "auth" ? json(USER) : json({ msg: "no session" }, 401);
    if (has_("/auth/v1/token")) return MODE === "auth" ? json({ access_token: "x.y.z", refresh_token: "r2", expires_in: 86400, expires_at: Math.floor(Date.now() / 1000) + 86400, token_type: "bearer", user: USER }) : json({ error: "invalid_grant" }, 400);
    if (has_("/auth/v1/logout")) return json({}, 204);
    if (has_("/auth/v1/")) return json({});
    if (has_("/functions/v1/gcal") && body && body.action === "connect") gcalOn = true;
    if (has_("/functions/v1/")) return json({ ok: true, synced: 1, members: 1, errors: 0 });
    // Fonctions (RPC)
    if (has_("/rest/v1/rpc/api_admin_is_admin")) return ok(true);
    if (has_("/rest/v1/rpc/api_v1_gcal_status")) return ok({ family: "Famille Test", members: [{ user_id: U, connected: gcalOn, last_sync_at: gcalOn ? new Date().toISOString() : null, error: null }, { user_id: C2, connected: false, last_sync_at: null, error: null }] });
    if (has_("/rest/v1/rpc/api_v1_feedback_state")) return ok(has("avis") ? { prompt: {}, sent: 0, account_days: 5 } : { prompt: {}, sent: 1, account_days: 5 });
    if (has_("/rest/v1/rpc/api_v1_send_feedback")) return ok("f-1");
    if (has_("/rest/v1/rpc/api_admin_feedback")) return ok({ generated_at: new Date().toISOString(), prompts: { later: 2, never: 1 }, items: [{ id: "1", created_at: iso(30), rating: 4, topics: ["agenda", "saisie"], message: "Super app !", app_version: "0.15.1", origin: "invitation", first_name: "Capucine", initial: "L", role: "parent" }] });
    if (has_("/rest/v1/rpc/api_admin_stats")) {
      var daily = []; for (var i = 0; i < 30; i++) daily.push({ day: new Date(NOW - (29 - i) * 864e5).toISOString().slice(0, 10), active: i % 4, opens: (i * 7) % 14, events: (i * 13) % 40, new_users: i > 27 ? 1 : 0, new_families: i === 28 ? 1 : 0 });
      return ok({ generated_at: new Date().toISOString(), families: 3, children: 4, users: 6, members_by_role: { parent: 5, proche: 1 }, families_multi_child: 1, families_multi_parent: 2, active: { d1: 2, d7: 4, d30: 6 }, opens: { d1: 9, d7: 31, d30: 80 }, events: { total: 500, d1: 30, d7: 200 }, events_by_type_30d: { "feed.breast": 120, diaper: 90, sleep: 80 }, appointments_upcoming: 2, calendar_feeds: 0, daily: daily });
    }
    // fx=popup : quatre personnes à des étapes différentes de la pop-up App Store
    if (has("popup") && has_("/rest/v1/rpc/api_admin_people")) return ok({ generated_at: new Date().toISOString(), event_hours_7d: [], people: [
      ["Alice", ["action:appstore_popup_vue", "action:appstore_popup", "action:connexion_google_app"]], ["Bruno", ["action:appstore_popup_vue", "action:appstore_popup"]],
      ["Chloé", ["action:appstore_popup_vue", "action:appstore_popup_plus_tard"]], ["David", ["action:appstore_popup_vue"]], ["Emma", ["screen:accueil"]]
    ].map(function (x, i) { return { id: "p" + i, first_name: x[0], initial: "T", tracked: true, role: "parent", founder: true, family_no: i + 1, family_size: 1, children: 1, platform: "ios", created_at: iso(20000), last_at: iso(5), days30: 5, opens30: 9, events30: 12, events_total: 12, by_type: {}, features: x[1] }; }) });
    if (has_("/rest/v1/rpc/api_admin_people")) return ok({ generated_at: new Date().toISOString(), people: [{ user_id: U, first_name: "Axel", initial: "M", role: "parent", source: "ig", baby_age: "0-3 mois", device: "iPhone", created_at: iso(20000), last_seen: iso(5), opens_30d: 40, events_30d: 120, events_by_type: { sleep: 40, "feed.breast": 50, diaper: 30 }, features: ["agenda", "sons"], path: [] }], event_hours_7d: [] });
    if (has_("/rest/v1/rpc/api_v1_create_calendar_feed")) return ok("c".repeat(64));
    if (has_("/rest/v1/rpc/api_v1_create_invitation")) return ok("952W-B5F");
    if (has_("/rest/v1/rpc/api_v1_preview_invitation")) return ok(body && body.p_code === "952W-B5F" ? [{ family_name: "Famille Test", role: "proche", invited_by: "Axel", children: ["Auguste"], expires_at: fut(9000) }] : []);
    if (has_("/rest/v1/rpc/api_v1_accept_invitation")) return ok(F);
    if (has_("/rest/v1/rpc/")) return ok(null);
    // Tables
    if (has_("/rest/v1/appointments")) {
      if (method === "POST") { var a = Object.assign({ id: "ap-" + (++nid), created_at: new Date().toISOString() }, Array.isArray(body) ? body[0] : body); APPTS.push(a); return ok([a]); }
      if (method === "PATCH") { var aid = eqParam(path, "id"); var row = APPTS.filter(function (x) { return x.id === aid; })[0] || APPTS[0]; Object.assign(row, body); return ok([row]); }
      if (method === "DELETE") { var did = eqParam(path, "id"); APPTS = APPTS.filter(function (x) { return x.id !== did; }); return json(null, 204); }
      return ok(APPTS);
    }
    if (has_("/rest/v1/calendar_feeds")) return ok([]);
    if (has_("/rest/v1/measurements")) {
      if (method === "POST") { var mr = (Array.isArray(body) ? body : [body]).map(function (x) { return Object.assign({ id: "m-" + (++nid), created_by: U }, x); }); MEAS = mr.concat(MEAS); return ok(mr); }
      if (method === "PATCH") { var mid = eqParam(path, "id"); var mh = MEAS.filter(function (x) { return x.id === mid; }); mh.forEach(function (x) { Object.assign(x, body); }); return ok(mh); }
      var ml = MEAS.filter(function (x) { return !x.deleted_at; });
      if (has_("kind=eq.weight_g")) ml = ml.filter(function (x) { return x.kind === "weight_g"; });
      return ok(ml.slice().sort(function (a, b) { return a.measured_at < b.measured_at ? 1 : -1; }));
    }
    if (has_("/rest/v1/profiles")) return ok([{ id: U, first_name: "Axel" }]);
    if (has_("/rest/v1/family_members") && has_("families")) return ok(has("empty") ? [] : [{ family_id: F, role: (window.GLOUPS_QA || {}).role || (has("role-proche") ? "proche" : has("role-lecteur") ? "lecteur" : "parent"), status: "active", families: { id: F, name: "Famille Test", timezone: "Europe/Paris", settings: has("noconsent") ? { twins: true } : Object.assign({ twins: true, health_consent: { at: "2026-12-01T10:00:00Z", by: "u1" } }, has("obs") ? { suivi: (function () { var o = {}; o[CH] = { reflux: { from: iso(60 * 24 * 8), days: 14, stop7: true } }; return o; })(), milks: ["Infantile AR"] } : {}) } }]);
    if (has_("/rest/v1/family_members")) return ok([{ user_id: U, role: "parent", status: "active", profiles: { first_name: "Axel" } }, { user_id: C2, role: "parent", status: "active", profiles: { first_name: "Capucine" } }]);
    if (has_("/rest/v1/event_photos")) {
      window.__qaPhotos = window.__qaPhotos || {};
      if (method === "POST") { (Array.isArray(body) ? body : [body]).forEach(function (x) { window.__qaPhotos[x.event_id] = x.photo; }); return ok([]); }
      if (method === "DELETE") { delete window.__qaPhotos[eqParam(path, "event_id")]; return ok([]); }
      var pid = eqParam(path, "event_id"); return ok(window.__qaPhotos[pid] ? [{ photo: window.__qaPhotos[pid] }] : []);
    }
    if (has_("/rest/v1/children")) {
      if (method === "PATCH") { var cid = eqParam(path, "id"); var crow = CHILDREN.filter(function (x) { return x.id === cid; })[0] || CHILDREN[0]; Object.assign(crow, body); return ok([crow]); }
      return ok(CHILDREN);
    }
    if (has_("/rest/v1/events")) {
      if (method === "POST") {
        var rows = (Array.isArray(body) ? body : [body]).map(function (r) { return Object.assign({ id: "n-" + (++nid), created_by: U }, r, { data: Object.assign({ v: 1 }, r.data || {}) }); });
        events = rows.concat(events); return ok(rows);
      }
      if (method === "PATCH") {
        var eid = eqParam(path, "id"); var hit = events.filter(function (x) { return x.id === eid; });
        hit.forEach(function (x) { Object.assign(x, body); });
        return ok(hit);
      }
      if (method === "DELETE") { var xid = eqParam(path, "id"); events = events.filter(function (x) { return x.id !== xid; }); return json(null, 204); }
      var list = events.filter(function (x) { return !x.deleted_at; });
      var ty = /[?&]type=eq\.([^&]+)/.exec(path); if (ty) list = list.filter(function (x) { return x.type === decodeURIComponent(ty[1]); });
      var kd = /data-%3E%3Ekind=eq\.([^&]+)|data->>kind=eq\.([^&]+)/.exec(path); if (kd) list = list.filter(function (x) { return x.data && x.data.kind === decodeURIComponent(kd[1] || kd[2]); });
      var gte = /started_at=gte\.([^&]+)/.exec(path), lt = /started_at=lt\.([^&]+)/.exec(path);
      if (gte) list = list.filter(function (x) { return x.started_at >= decodeURIComponent(gte[1]); });
      if (lt) list = list.filter(function (x) { return x.started_at < decodeURIComponent(lt[1]); });
      return ok(list);
    }
    return ok([]);
  };

  // ---------- Contrôles (appelés après chaque étape) ----------
  QA.isField = function (el) { return !!(el && el.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)); };
  QA.rect = function (sel) { var e = document.querySelector(sel); if (!e) return null; var r = e.getBoundingClientRect(); return r.width ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null; };
  QA.check = function () {
    var out = { problems: [] }, H = window.innerHeight, W = window.innerWidth;
    var de = document.documentElement;
    // Valeurs techniques écrites à l'écran (« null », « undefined », « NaN », « [object … ] »)
    var tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), tn, bad = {};
    while ((tn = tw.nextNode())) {
      var m = /(^|[^\wÀ-ÿ])(null|undefined|NaN|\[object \w+\])(?![\wÀ-ÿ])/.exec(tn.nodeValue);
      if (m && tn.parentElement && tn.parentElement.closest("body") && !tn.parentElement.closest("script,style,textarea") && tn.parentElement.getClientRects().length) bad[m[2]] = (tn.parentElement.className || tn.parentElement.tagName).toString().slice(0, 40);
    }
    Object.keys(bad).forEach(function (k) { out.problems.push("Texte technique à l'écran : « " + k + " » dans « " + bad[k] + " »"); });
    if (de.scrollWidth > W + 1) out.problems.push("Débordement horizontal : la page fait " + de.scrollWidth + " px pour un écran de " + W + " px");
    // Éléments fixes piégés dans un parent animé (ils se déplacent avec la page)
    document.querySelectorAll("body *").forEach(function (el) {
      var cs = getComputedStyle(el); if (cs.position !== "fixed" || !el.getBoundingClientRect().width) return;
      for (var a = el.parentElement; a && a !== de; a = a.parentElement) {
        var s = getComputedStyle(a);
        if (s.transform !== "none" || (s.translate && s.translate !== "none") || s.filter !== "none" || /transform|translate|filter/.test(s.willChange)) {
          out.problems.push("Élément fixe « " + String(el.className || el.tagName).slice(0, 40) + " » piégé dans « " + String(a.className || a.tagName).slice(0, 40) + " »"); break;
        }
      }
    });
    // Éléments fixes du bas : dans l'écran et sous la moitié de l'écran
    [".dock-wrap", ".pills", ".fab"].forEach(function (s) {
      var e = document.querySelector(s); if (!e) return; var r = e.getBoundingClientRect(); if (!r.height) return;
      if (r.bottom > H + 2 || r.top < H * 0.45) out.problems.push("« " + s + " » mal placé : haut " + Math.round(r.top) + ", bas " + Math.round(r.bottom) + " pour un écran de " + H);
    });
    // Page décalée par Safari (clavier fermé mais vue toujours déplacée)
    var vv = window.visualViewport;
    if (vv && !QA.isField(document.activeElement) && (vv.offsetTop > 1 || H - vv.height > 60)) out.problems.push("Vue décalée sans clavier : décalage " + Math.round(vv.offsetTop) + " px, hauteur visible " + Math.round(vv.height) + " / " + H);
    var maxY = Math.max(0, de.scrollHeight - H);
    if (window.scrollY > maxY + 2) out.problems.push("Page défilée au-delà de sa fin (" + Math.round(window.scrollY) + " > " + maxY + ")");
    // Fiche ouverte : tient dans l'écran
    var sh = document.querySelector(".sheet");
    if (sh && !document.querySelector(".backdrop.closing")) {
      var r = sh.getBoundingClientRect(), vh = vv ? vv.height : H;
      out.sheet = { h: Math.round(r.height), scroll: sh.scrollHeight - sh.clientHeight };
      if (r.top < -1 || r.bottom > H + 2) out.problems.push("Fiche hors de l'écran (haut " + Math.round(r.top) + ", bas " + Math.round(r.bottom) + ")");
      if (sh.scrollHeight - sh.clientHeight > 4 && vh > 640 && !QA.isField(document.activeElement)) out.problems.push("La fiche défile (" + (sh.scrollHeight - sh.clientHeight) + " px de trop)");
    }
    // Textes coupés sur les boutons
    document.querySelectorAll("button, .btn").forEach(function (b) {
      var r = b.getBoundingClientRect(); if (r.width < 3 || r.bottom < 0 || r.top > H) return;
      if (b.scrollWidth > b.clientWidth + 2 && getComputedStyle(b).overflow !== "visible") out.problems.push("Texte coupé dans le bouton « " + (b.textContent || b.getAttribute("aria-label") || "").trim().slice(0, 30) + " »");
    });
    // Zones de toucher trop petites (boutons visibles)
    document.querySelectorAll("main button, .sheet button, .dock button, .fab").forEach(function (b) {
      var r = b.getBoundingClientRect(); if (r.width < 3 || r.bottom < 0 || r.top > H || getComputedStyle(b).visibility === "hidden") return;
      // zone de toucher agrandie par un pseudo-élément (ex. le « ? » de la prédiction)
      var af = getComputedStyle(b, "::after"); if (af.content !== "none" && af.position === "absolute" && parseFloat(af.top) <= -8) return;
      if (r.width < 30 || r.height < 30) out.problems.push("Bouton trop petit pour le doigt (" + Math.round(r.width) + " × " + Math.round(r.height) + ") : « " + (b.textContent || b.getAttribute("aria-label") || b.className).trim().slice(0, 30) + " »");
    });
    out.errors = QA.errors.splice(0);
    out.pos = { dock: QA.rect(".dock-wrap"), pills: QA.rect(".pills"), fab: QA.rect(".fab"), scrollY: Math.round(window.scrollY), vvTop: vv ? Math.round(vv.offsetTop) : 0, H: H };
    out.screen = (document.querySelector("main") || {}).className || "";
    out.hash = location.hash;
    out.frames = QA.frames;
    return out;
  };
  QA.text = function (sel) { var e = document.querySelector(sel); return e ? e.textContent.trim() : null; };
  QA.writes = function (since) { return QA.calls.filter(function (c) { return c.t >= (since || 0) && c.m !== "GET" && c.p.indexOf("/rpc/api_v1_track") < 0; }).map(function (c) { return c.m + " " + c.p; }); };

  // ---------- Gestes au doigt (simulés, pour les navigateurs sans écran tactile) ----------
  function fire(target, type, x, y, kind) {
    var ev;
    if (kind === "pointer") {
      ev = new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1, button: 0, width: 20, height: 20, pressure: type === "pointerup" ? 0 : 0.5 });
    } else {
      ev = new Event(type, { bubbles: true, cancelable: true, composed: true });
      var t = { identifier: 7, target: target, clientX: x, clientY: y, pageX: x + window.scrollX, pageY: y + window.scrollY, screenX: x, screenY: y, radiusX: 10, radiusY: 10, force: 0.5 };
      var list = type === "touchend" || type === "touchcancel" ? [] : [t];
      Object.defineProperty(ev, "touches", { value: list }); Object.defineProperty(ev, "targetTouches", { value: list }); Object.defineProperty(ev, "changedTouches", { value: [t] });
    }
    target.dispatchEvent(ev);
    return ev;
  }
  QA.gesture = function (sel, o) {
    // o : fx, fy (point de départ dans l'élément, 0 à 1), dx, dy (déplacement), ms (durée), hold (attente avant de bouger), jitter, noUp
    return new Promise(function (resolve) {
      var el = typeof sel === "string" ? document.querySelector(sel) : sel;
      if (!el) return resolve("absent: " + sel);
      var r0 = el.getBoundingClientRect();
      if (r0.top < 60 || r0.bottom > window.innerHeight - 110) { el.scrollIntoView({ block: "center" }); }
      var r = el.getBoundingClientRect();
      var x0 = r.left + r.width * (o.fx == null ? 0.5 : o.fx), y0 = r.top + r.height * (o.fy == null ? 0.5 : o.fy);
      var target = document.elementFromPoint(x0, y0) || el;
      // Le doigt se pose sur ce qui est vraiment affiché : si autre chose recouvre l'élément, on le dit au lieu de tricher
      if (!(target === el || el.contains(target) || target.contains(el))) return resolve("absent: " + sel + " (recouvert par « " + desc(target) + " »)");
      var steps = Math.max(2, Math.round((o.ms || 300) / 16)), k = 0, jit = o.jitter || 0;
      fire(target, "pointerdown", x0, y0, "pointer"); fire(target, "touchstart", x0, y0, "touch");
      function up(x, y) {
        if (o.noUp) { QA._held = { target: target, x: x, y: y }; return resolve("tenu"); }
        fire(target, "pointerup", x, y, "pointer"); fire(target, "touchend", x, y, "touch");
        if (!o.dx && !o.dy && !o.hold) target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y }));
        // Comme sur iPhone : après un appui long, le relâché envoie un clic à ce qui se trouve alors sous le doigt
        else if (o.hold && o.clickAfter && !o.dx && !o.dy) { var under = document.elementFromPoint(x, y); if (under) under.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y })); }
        resolve("ok");
      }
      function move() {
        k++;
        var x = x0 + (o.dx || 0) * k / steps + (k < steps ? (Math.random() - 0.5) * jit : 0);
        var y = y0 + (o.dy || 0) * k / steps + (k < steps ? (Math.random() - 0.5) * jit : 0);
        fire(target, "pointermove", x, y, "pointer"); fire(target, "touchmove", x, y, "touch");
        if (k < steps) setTimeout(move, 16); else setTimeout(function () { up(x, y); }, 30);
      }
      setTimeout(function () { if (o.dx || o.dy || jit) move(); else up(x0, y0); }, o.hold || 30);
    });
  };
  // ---------- Synchronisation du robot (attendre que l'écran soit vraiment prêt) ----------
  // Compteur d'images : s'il n'avance plus, le rendu est figé (animations bloquées)
  QA.frames = 0;
  (function tick() { QA.frames++; requestAnimationFrame(tick); })();
  QA._rk = {}; QA._scrolled = {};
  function desc(el) { return el ? (el.getAttribute && (el.getAttribute("aria-label") || el.getAttribute("data-b")) || String(el.className || el.tagName)).toString().slice(0, 40) : "rien"; }
  // Un élément est prêt quand il est visible, immobile (même position à deux lectures) et touchable en son centre
  QA.ready = function (sel) {
    var e = document.querySelector(sel);
    if (!e) return "absent";
    var r = e.getBoundingClientRect();
    if (!r.width || !r.height) return "invisible";
    for (var a = e; a && a !== document.documentElement; a = a.parentElement) { if (parseFloat(getComputedStyle(a).opacity) < 0.99) return "en train d'apparaître"; }
    var key = [r.left, r.top, r.width, r.height].map(Math.round).join(",");
    if (QA._rk[sel] !== key) { QA._rk[sel] = key; return "en mouvement"; }
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    var t = y < 0 || y > window.innerHeight || x < 0 || x > window.innerWidth ? null : document.elementFromPoint(x, y);
    if (!t || !(t === e || e.contains(t))) {
      // Élément sous le pli ou sorti d'une fiche qui défile : un parent ferait défiler pour le retrouver
      if (!QA._scrolled[sel] && (e.closest(".sheet") || e.closest("main"))) {
        QA._scrolled[sel] = 1; delete QA._rk[sel];
        if (e.closest(".sheet")) e.scrollIntoView({ block: "nearest" });
        else window.scrollBy(0, Math.round(r.top + r.height / 2 - window.innerHeight * 0.45));  // centre de l'écran, au-dessus de la barre du bas
        return "défilement";
      }
      return t ? "masqué par « " + desc(t) + " »" : "hors de l'écran";
    }
    delete QA._scrolled[sel];
    return "ok";
  };
  // État de la fiche : aucune, ouverture en cours, ouverte (titre), fermeture en cours
  QA.sheet = function () {
    var bd = document.querySelector("#sheet-root .backdrop"), sh = bd && bd.querySelector(".sheet, .avis-card");
    if (!bd) return { state: "aucune" };
    if (bd.classList.contains("closing")) return { state: "fermeture" };
    var r = sh ? sh.getBoundingClientRect() : null, key = r ? Math.round(r.top) + "," + Math.round(r.bottom) : "";
    var moving = QA._sk !== key; QA._sk = key;
    var vb = window.visualViewport ? visualViewport.offsetTop + visualViewport.height : window.innerHeight;
    return { state: moving ? "ouverture" : "ouverte", title: sh && sh.getAttribute("aria-label"), top: r && Math.round(r.top), bottom: r && Math.round(r.bottom), seated: !!r && Math.abs(r.bottom - Math.min(window.innerHeight, vb)) < 3 };
  };
  // Remise à zéro entre deux parcours : clavier fermé, fiche et menu + refermés
  QA.reset = function () {
    var left = []; QA._scrolled = {};
    if (QA.isField(document.activeElement)) { document.activeElement.blur(); left.push("clavier"); }
    if (document.querySelector("#sheet-root .backdrop:not(.closing)")) left.push("fiche « " + ((document.querySelector("#sheet-root [aria-label]") || {}).getAttribute ? document.querySelector("#sheet-root [aria-label]").getAttribute("aria-label") : "?") + " »");
    if (document.querySelector(".fab-root.open")) left.push("menu +");
    if (left.length) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    return left;
  };
  QA.idle = function () { return !document.querySelector("#sheet-root .backdrop") && !document.querySelector(".fab-root.open") && !document.documentElement.classList.contains("kb"); };
  // Clavier visible ? (iPhone : la zone visible rétrécit)
  QA.kb = function () { var vv = window.visualViewport; return { field: QA.isField(document.activeElement), vvH: vv ? Math.round(vv.height) : null, H: window.innerHeight, shown: !!vv && window.innerHeight - vv.height > 150, cls: document.documentElement.classList.contains("kb") }; };
  QA.value = function (sel) { var e = document.querySelector(sel); return e ? e.value : null; };
  // Écritures envoyées au faux serveur depuis un instant donné, avec leur contenu
  QA.patched = function (since, part) { return QA.calls.filter(function (c) { return c.t >= since && c.m === "PATCH" && c.p.indexOf(part) >= 0; }).map(function (c) { return c.b; }); };
  QA.posted = function (since, part) { return QA.calls.filter(function (c) { return c.t >= since && c.m === "POST" && c.p.indexOf(part) >= 0; }).map(function (c) { return c.b; }); };
  // Animations du minuteur : un minuteur qui redescend (out) ou remonte (in) sans raison
  QA.watchPills = function () {
    QA.pillMoves = [];
    var root = document.querySelector(".pills"); if (!root) return "absent";
    if (QA._po) QA._po.disconnect();
    QA._po = new MutationObserver(function (ms) { ms.forEach(function (m) {
      (m.addedNodes || []).forEach(function (n) { if (n.classList && n.classList.contains("in")) QA.pillMoves.push("remonte"); });
      if (m.type === "attributes" && m.target.classList.contains("out")) QA.pillMoves.push("redescend");
    }); });
    QA._po.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    return "ok";
  };
  QA.release = function () { var h = QA._held; if (!h) return "rien"; fire(h.target, "pointerup", h.x, h.y, "pointer"); fire(h.target, "touchend", h.x, h.y, "touch"); QA._held = null; return "ok"; };
})();
