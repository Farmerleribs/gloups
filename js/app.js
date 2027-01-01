/* Gloups · app web (V0)
   Sans compilation : HTML, CSS et ce fichier. Données dans Supabase (règles d'accès côté base).
   Tout texte venant des utilisateurs est inséré avec textContent (jamais innerHTML). */
(function () {
  "use strict";

  var CFG = window.GLOUPS_CONFIG;
  var BETA = CFG.channel === "beta";
  var NB = " ";

  /* ---------- Session : stockage local + copie en cookie (récupérée par l'app installée sur iPhone) ---------- */
  var COOKIE_PATH = location.pathname.replace(/[^/]*$/, "") || "/";
  var CHUNK = 3000;
  function readCookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + name.replace(/[.$?*|{}()[\]\\/+^]/g, "\\$&") + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : null;
  }
  function writeCookie(name, value, maxAge) {
    document.cookie = name + "=" + encodeURIComponent(value) + "; Path=" + COOKIE_PATH + "; Max-Age=" + maxAge + "; SameSite=Lax; Secure";
  }
  var cookieStorage = {
    getItem: function (key) {
      var v = null;
      try { v = localStorage.getItem(key); } catch (e) { /* stockage indisponible */ }
      if (v) return v;
      var n = parseInt(readCookie(key + ".n") || "0", 10);
      if (!n) return null;
      var out = "";
      for (var i = 0; i < n; i++) { var part = readCookie(key + "." + i); if (part == null) return null; out += part; }
      try { localStorage.setItem(key, out); } catch (e) { /* ignore */ }
      return out;
    },
    setItem: function (key, value) {
      try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
      var old = parseInt(readCookie(key + ".n") || "0", 10);
      var parts = Math.ceil(value.length / CHUNK);
      for (var i = 0; i < parts; i++) writeCookie(key + "." + i, value.slice(i * CHUNK, (i + 1) * CHUNK), 34560000);
      for (var j = parts; j < old; j++) writeCookie(key + "." + j, "", 0);
      writeCookie(key + ".n", String(parts), 34560000);
    },
    removeItem: function (key) {
      try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
      var n = parseInt(readCookie(key + ".n") || "0", 10);
      for (var i = 0; i < n; i++) writeCookie(key + "." + i, "", 0);
      writeCookie(key + ".n", "", 0);
    }
  };

  var sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {
    auth: { storage: cookieStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }
  });
  var health = sb.schema("health");

  /* ---------- Petits outils ---------- */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k === "vars") Object.keys(v).forEach(function (p) { el.style.setProperty(p, v[p]); });
      else if (k.indexOf("on") === 0) el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v === true) el.setAttribute(k, "");
      else el.setAttribute(k, String(v));
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(el, x); }); return; }
    el.append(c instanceof Node ? c : String(c));
  }
  // Remplace le contenu d'un élément. Contrairement à replaceChildren, ignore null / false et aplatit les listes
  // (replaceChildren(null) écrit « null » à l'écran : vu sur iPhone le 21/12).
  function fill(el) {
    var f = document.createDocumentFragment();
    for (var i = 1; i < arguments.length; i++) append(f, arguments[i]);
    el.replaceChildren(f);
    return el;
  }
  var SVGNS = "http://www.w3.org/2000/svg";
  var ICONS = {
    spoon: "M12 3c2.2 0 3.6 2 3.6 4.3S14.2 11.6 12 11.6 8.4 9.6 8.4 7.3 9.8 3 12 3zM12 11.6V21",
    x: "M6 6l12 12M18 6L6 18",
    up: "M12 19V6M6.5 11.5L12 6l5.5 5.5M6 3h12",
    bubble2: "M9 14a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM16.5 19a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 8.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
    swirl: "M12 12a2 2 0 1 1 2-2c0 3-3 5-6 4.5S3.5 11 4.5 8 9 3.5 12.5 4 19 8 18.5 12 14 19.5 10 19.5",
    cough: "M4 9h6M4 13h9M4 17h6M16 8c2.5 1 3.5 3 3.5 5s-1 4-3.5 5",
    spots: "M8 8h.01M15 7h.01M11 12h.01M17 13h.01M7 15h.01M13 17h.01",
    alert: "M12 4l9 16H3zM12 10v4M12 17h.01",
    phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z",
    bubble: "M4 6.5A3.5 3.5 0 0 1 7.5 3h9A3.5 3.5 0 0 1 20 6.5v6a3.5 3.5 0 0 1-3.5 3.5H11l-4.5 4v-4A3.5 3.5 0 0 1 4 12.5zM8.5 8.5h7M8.5 11.5h4",
    check: "M5 12.5l4.5 4.5L19 7.5",
    gear: "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19.4 13a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.4 7.4 0 0 0-1.7 1l-2.4-1-2 3.4L6.6 11a7.6 7.6 0 0 0 0 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.7 1.7 1l.3 2.5h4l.4-2.5c.6-.3 1.2-.6 1.7-1l2.4 1 2-3.4z",
    trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
    share: "M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1",
    plus: "M12 5v14M5 12h14",
    check: "M5 12l5 5 9-10",
    moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
    drop: "M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z",
    bottle: "M10 2h4M10 2v3M14 2v3M8 5h8v2H8zM8 7h8l1 3v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10z",
    back: "M15 5l-7 7 7 7",
    dots: "M5 12h.01M12 12h.01M19 12h.01",
    diaper: "M3 7h18v2.5A9 9 0 0 1 12 18.5A9 9 0 0 1 3 9.5zM8 7v3M16 7v3",
    wave: "M3 12h3l2-5 3 10 3-8 2 3h5",
    bath: "M4 12h16v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 4 0",
    temp: "M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z",
    scale: "M6 7h12l2 13H4zM9 7a3 3 0 0 1 6 0",
    note: "M5 4h14v16H5zM8 9h8M8 13h8M8 17h5",
    swap: "M7 7h11l-3-3M17 17H6l3 3",
    home: "M4 11l8-7 8 7v9H4zM10 20v-5h4v5",
    list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
    chart: "M5 20V11M12 20V5M19 20v-8",
    cal: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
    chev: "M9 6l6 6-6 6",
    up: "M6 15l6-6 6 6",
    down: "M6 9l6 6 6-6",
    music: "M9 18V5l11-2v13M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
    noise: "M3 12h2M7 8v8M11 5v14M15 9v6M19 7v10",
    play: "M8 5l11 7-11 7z",
    heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z",
    pause: "M9 5v14M15 5v14",
    stop: "M7 7h10v10H7z",
    addsq: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM12 8v8M8 12h8",
    camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7",
    image: "M4 5h16v14H4zM4 16l4.5-4.5 3.5 3.5 2.5-2.5L20 17.5M15.5 9.5a1.5 1.5 0 1 0 0-.01",
    family: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15.5c3 0 8 1 8 4.5"
  };
  function icon(name, size) {
    var s = document.createElementNS(SVGNS, "svg");
    s.setAttribute("width", size || 22); s.setAttribute("height", size || 22); s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", name === "dots" ? "3.2" : name === "plus" ? "2.4" : "2");
    s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true");
    var p = document.createElementNS(SVGNS, "path"); p.setAttribute("d", ICONS[name]); s.appendChild(p);
    return s;
  }
  function logo(cls) { return h("img", { src: "icons/icon.svg", alt: "", class: "logo" + (cls ? " " + cls : ""), width: 64, height: 64 }); }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function hhmm(d) { d = new Date(d); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function dur(min) {
    min = Math.max(0, Math.round(min));
    if (min < 60) return min + NB + "min";
    var hh = Math.floor(min / 60), mm = min % 60;
    return mm ? hh + NB + "h" + NB + pad(mm) : hh + NB + "h";
  }
  // « il y a 1 h 52 » : heures ET minutes (v0.16.0 ; avant, la fonction du tableau de bord, homonyme, arrondissait à l'heure)
  function ago(d) { return "il y a " + dur((Date.now() - new Date(d).getTime()) / 60000); }
  function clock(sec) {
    sec = Math.max(0, Math.floor(sec));
    var hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60), ss = sec % 60;
    return hh ? hh + ":" + pad(mm) + ":" + pad(ss) : pad(mm) + ":" + pad(ss);
  }
  function startOfDay(d) { d = new Date(d); d.setHours(0, 0, 0, 0); return d; }
  var DAYS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  var MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  function dayLabel(d) {
    d = new Date(d);
    var t = startOfDay(new Date()).getTime(), x = startOfDay(d).getTime();
    if (x === t) return "Aujourd'hui";
    if (x === t - 86400000) return "Hier";
    return DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()];
  }
  function ageLabel(child) {
    if (!child.birth_date) return child.due_date ? "naissance prévue le " + new Date(child.due_date).toLocaleDateString("fr-FR") : "";
    var days = Math.floor((startOfDay(new Date()) - startOfDay(new Date(child.birth_date + "T00:00:00"))) / 86400000);
    if (days < 0) return "";
    if (days < 60) return days + NB + (days > 1 ? "jours" : "jour");
    var months = Math.floor(days / 30.44);
    return months + NB + "mois";
  }
  var MEMBER_COLORS = ["#1F4A3A", "#5A50A0", "#A8661A", "#8E3829", "#2B6A8A", "#5B655D"];
  function memberColor(uid) { var i = S.members.findIndex(function (m) { return m.user_id === uid; }); return MEMBER_COLORS[(i < 0 ? 0 : i) % MEMBER_COLORS.length]; }
  function memberInitials(name) { var w = (name || "?").trim().split(/\s+/); return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase() || "?"; }
  function memberAvatar(m, size) {
    var on = S.online[m.user_id] && m.user_id !== S.user.id;
    return h("span", { class: "avatar mav" + (on ? " on" : ""), "data-uid": m.user_id, vars: { background: memberColor(m.user_id), color: "#FFFFFF", width: size, height: size, "font-size": size === "34px" ? "13px" : null }, text: memberInitials(S.profiles[m.user_id]) });
  }
  // Présence en direct : qui a Gloups ouvert en ce moment, et état de la synchronisation
  function paintPresence() {
    Array.prototype.forEach.call(document.querySelectorAll(".mav[data-uid]"), function (el) {
      var uid = el.getAttribute("data-uid");
      el.classList.toggle("on", !!S.online[uid] && S.user && uid !== S.user.id);
    });
    Array.prototype.forEach.call(document.querySelectorAll(".sync"), function (el) { el.className = "sync " + S.sync; el.textContent = SYNC_LBL[S.sync]; });
    Array.prototype.forEach.call(document.querySelectorAll(".mstate[data-uid]"), function (el) {
      var uid = el.getAttribute("data-uid"), me = S.user && uid === S.user.id;
      el.textContent = me ? "cet appareil" : S.online[uid] ? "dans l'app" : "";
    });
  }
  var SYNC_LBL = { ok: "Synchronisé", wait: "Connexion…", off: "Hors ligne" };
  function syncBadge() { return h("span", { class: "sync " + S.sync, role: "status", text: SYNC_LBL[S.sync] }); }
  function initials(name) { return (name || "?").trim().split(/\s+/).map(function (w) { return w[0] || ""; }).join("").slice(0, 2).toUpperCase() || "?"; }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var x = Array.from(b, function (v) { return pad16(v); }).join("");
    return x.slice(0, 8) + "-" + x.slice(8, 12) + "-" + x.slice(12, 16) + "-" + x.slice(16, 20) + "-" + x.slice(20);
  }
  function pad16(v) { return (v < 16 ? "0" : "") + v.toString(16); }
  var NATIVE = window.GloupsNative || { isNative: false };
  function vib(ms) { if (NATIVE.isNative) { NATIVE.tap(ms > 8 ? "medium" : "light"); return; } if (navigator.vibrate) try { navigator.vibrate(ms); } catch (x) { /* rien */ } }
  function isStandalone() { return NATIVE.isNative || window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; }
  function errMsg(e) {
    if (!e) return "Erreur inconnue";
    var m = e.message || String(e);
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Pas de connexion. Réessayez dans un instant.";
    if (/row-level security|permission denied|non autorisé/i.test(m)) return "Action non autorisée pour votre rôle.";
    return m;
  }

  /* ---------- Libellés ---------- */
  var SIDE = { left: "gauche", right: "droite", both: "les deux" };
  var COLORS = { yellow: "jaune", mustard: "moutarde", green: "vert", brown: "marron", black: "noir", white: "blanc ou mastic", red: "avec du sang" };
  var TEXTURES = { liquid: "liquide", soft: "molle", seedy: "grumeleuse", firm: "dure", mucus: "glaireuse" };
  var PLACES = { cosleep: "co-dodo", crib: "berceau ou lit", arms: "dans les bras", stroller: "poussette", car: "voiture", carrier: "porte-bébé", other: "autre" };
  var CAT = {
    "feed.breast": "repas", "feed.bottle": "repas", "feed.pump": "repas",
    sleep: "sommeil", diaper: "couche", cry: "pleurs", bath: "couche", note: "sante"
  };
  var CAT_COLOR = { repas: "#A8661A", sommeil: "#5A50A0", couche: "#2B7262", pleurs: "#B04A3A", sante: "#2E5D94" };
  function label(ev) {
    var d = ev.data || {};
    switch (ev.type) {
      case "feed.breast": return "Tétée " + (SIDE[d.side] || "");
      case "feed.bottle": return "Biberon" + (d.ml != null ? " " + d.ml + NB + "ml" : "") + (d.brand ? " · " + d.brand.toLowerCase() : d.milk === "breastmilk" ? " · lait maternel" : d.milk === "formula" ? " · lait infantile" : "");
      case "feed.pump": return "Tire-lait" + (d.ml != null ? " " + d.ml + NB + "ml" : "") + (d.side ? " · " + SIDE[d.side] : "");
      case "sleep": return "Sommeil" + (d.place ? " · " + PLACES[d.place] : "");
      case "diaper": return "Couche · " + (d.pee && d.poo ? "pipi et selles" : d.poo ? "selles" : "pipi") + (d.color ? " · " + COLORS[d.color] : "") + (d.texture ? " · " + TEXTURES[d.texture] : "");
      case "cry": return "Pleurs";
      case "bath": return "Bain";
      case "note": return "Note · " + (d.text || "");
      case "obs": return obsLabel(d) + (d.meal ? " · " + d.meal.gap + NB + "min après " + d.meal.what.replace(/ de \d\d:\d\d$/, "") : "");
      case "feed.solid": return "Solide · " + (d.foods || []).map(function (x) { return x.name; }).join(", ");
      default: return ev.type;
    }
  }
  function evDuration(ev) {
    if (!ev.ended_at) return null;
    var m = (new Date(ev.ended_at) - new Date(ev.started_at)) / 60000;
    return m >= 1 ? dur(m) : null;
  }

  /* ---------- État ---------- */
  var S = {
    session: null, user: null, profile: null,
    memberships: [], family: null, role: null,
    children: [], child: null, members: [], profiles: {},
    events: [], appts: [], evFrom: null, evChild: null, loading: true, channel: null, tick: null, online: {}, sync: "wait", isAdmin: false,
    deferredInstall: null
  };
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  /* ---------- Alarme du prochain repas : sur Android, et partout en bêta (js/alarme.js). L'iPhone l'a dans l'app. ---------- */
  var ALARM = (BETA || /Android/.test(navigator.userAgent)) && window.GLOUPS_ALARME ? window.GLOUPS_ALARME({
    h: h, vib: vib, dur: dur, lsGet: lsGet, lsSet: lsSet, native: false, root: document.getElementById("app"),
    toast: function (m, o) { toast(m, o); }, track: function (a, b) { track(a, b); }, switchBtn: function (a, b, c, d) { return switchBtn(a, b, c, d); },
    ready: function () { return !S.loading && !!S.user && !!S.child; },
    childId: function () { return S.child ? S.child.id : null; }, childName: function () { return S.child ? S.child.first_name : ""; },
    // Dernier repas : tétée (même en cours), biberon ou repas solide ; le tire-lait n'en est pas un
    lastMeal: function () { return S.events.filter(function (e) { return CAT[e.type] === "repas" && e.type !== "feed.pump"; }).sort(function (a, b) { return new Date(b.started_at) - new Date(a.started_at); })[0] || null; },
    typing: function () { return !!sheetRoot.firstChild || isField(document.activeElement); },
    // Jumeaux : l'alarme peut concerner l'enfant qui n'est pas affiché, on repasse d'abord sur lui
    openFeed: async function (id) {
      var c = S.children.find(function (x) { return x.id === id; });
      if (c && S.child.id !== c.id) { S.child = c; MEAS = null; lsSet("gloups.child", c.id); await loadEvents(); route(); }
      sheetFeed();
    }, redraw: function () { route(); }
  }) : null;

  /* ---------- Rendu ---------- */
  var appEl = document.getElementById("app");
  var sheetRoot = document.getElementById("sheet-root");
  var toastRoot = document.getElementById("toast-root");
  var PEEK = false; // vrai pendant le rendu de l'écran voisin, affiché sous le doigt
  var SCROLL_TOP = true; // vrai seulement quand on arrive sur un autre écran
  function isField(el) { return !!(el && el.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)); }
  function mount(node) {
    if (PEEK) { fill(appEl, node); return; }
    if (isField(document.activeElement) && appEl.contains(document.activeElement)) document.activeElement.blur();
    // Bouton + et minuteurs : on ne les démonte pas à chaque rafraîchissement (sinon le minuteur redescend et remonte).
    // Ils ne sont masqués que si le nouvel écran ne les réaffiche pas.
    if (fab.el) { fab.stale = true; Promise.resolve().then(function () { if (fab.stale) { fab.stale = false; fabSync(false); } }); }
    var y = window.scrollY;
    fill(appEl, node);
    if (SCROLL_TOP) window.scrollTo(0, 0); else if (window.scrollY !== y) window.scrollTo(0, y);
    SCROLL_TOP = false;
  }

  var toastTimer = null;
  function toast(msg, opts) {
    opts = opts || {};
    clearTimeout(toastTimer);
    var t = h("div", { class: "toast" + (opts.error ? " err" : "") }, h("span", { class: "grow", text: msg }),
      opts.action ? h("button", { onclick: function () { toastRoot.replaceChildren(); opts.action.fn(); }, text: opts.action.label }) : null);
    fill(toastRoot, t);
    toastTimer = setTimeout(function () { toastRoot.replaceChildren(); }, opts.error ? 6000 : 5000);
  }

  function closeSheet() {
    var bd = sheetRoot.firstChild;
    if (!bd) return;
    if (bd.classList.contains("closing")) return;
    if (document.activeElement && bd.contains(document.activeElement)) document.activeElement.blur();
    bd.classList.add("closing");
    setTimeout(function () { if (bd.parentNode === sheetRoot) sheetRoot.removeChild(bd); if (!sheetRoot.firstChild) document.documentElement.classList.remove("sheet-open"); }, 240);
  }
  function openSheet(title, body) {
    clearTimeout(toastTimer); toastRoot.replaceChildren(); // le bandeau ne doit pas masquer la feuille
    var sheet = h("div", { class: "sheet", role: "dialog", "aria-modal": "true", "aria-label": title },
      h("div", { class: "grab" }),
      h("div", { class: "row between" }, h("h2", { class: "title-m", text: title }), h("button", { class: "btn ghost small", onclick: closeSheet, text: "Fermer" })),
      body);
    // Fermer en touchant le fond : seulement si le doigt s'est posé sur le fond (pas le relâché d'un appui long qui a ouvert la fiche)
    var bdDown = false;
    var bd = h("div", { class: "backdrop", onclick: function (e) { if (e.target === bd && bdDown) closeSheet(); bdDown = false; } }, sheet);
    bd.addEventListener("pointerdown", function (e) { bdDown = e.target === bd; });
    fill(sheetRoot, bd);
    document.documentElement.classList.add("sheet-open");
    // Tirer la feuille vers le bas pour la fermer
    var y0 = null, x0 = 0, dy = 0, t0 = 0, vert = false;
    sheet.addEventListener("touchstart", function (e) {
      vert = false;
      if (sheet.scrollTop > 0 || e.touches.length > 1 || isField(document.activeElement) || (e.target.closest && e.target.closest("[data-nodrag], input, textarea, select"))) { y0 = null; return; }
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; t0 = Date.now();
    }, { passive: true });
    sheet.addEventListener("touchmove", function (e) {
      if (y0 == null) return;
      dy = e.touches[0].clientY - y0;
      if (!vert) {
        var ax = Math.abs(e.touches[0].clientX - x0);
        if (Math.abs(dy) < 8 && ax < 8) return;
        // Geste horizontal (puces qui défilent...) ou vers le haut : la feuille ne bouge pas
        if (dy <= 0 || ax * 1.2 > dy || sheet.scrollTop > 0) { y0 = null; return; }
        vert = true; y0 += 8; dy -= 8; t0 = Date.now();
      }
      if (dy > 0) { e.preventDefault(); sheet.classList.add("dragging"); sheet.style.transform = "translateY(" + dy + "px)"; bd.style.setProperty("--dim", Math.max(0, 1 - dy / 400).toFixed(2)); }
      else if (sheet.classList.contains("dragging")) { sheet.style.transform = ""; }
    }, { passive: false });
    var end = function () {
      if (y0 == null) return;
      y0 = null; sheet.classList.remove("dragging");
      if (!vert) return;
      var v = dy / Math.max(1, Date.now() - t0);
      if (dy > 110 || (dy > 40 && v > 0.6)) closeSheet();
      else { sheet.style.transform = ""; bd.style.removeProperty("--dim"); }
    };
    sheet.addEventListener("touchend", end); sheet.addEventListener("touchcancel", end);
  }
  // Petit rebond sur le choix qu'on vient de toucher (puces, segments, couleurs)
  document.addEventListener("click", function (e) {
    var box = e.target.closest && e.target.closest(".chips, .seg, .colors");
    if (!box) return;
    setTimeout(function () { var p = box.querySelector('[aria-pressed="true"]'); if (p) { p.classList.remove("pop"); void p.offsetWidth; p.classList.add("pop"); } }, 0);
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { closeSheet(); if (fab.level) fabLevel(null); } });
  // Navigation au clavier ou au doigt : sert à ne déplacer le focus (et son cadre) que pour le clavier
  var KBD_NAV = false;
  document.addEventListener("keydown", function (e) { if (e.key === "Tab" || e.key === "Enter" || e.key === " ") KBD_NAV = true; }, true);
  document.addEventListener("pointerdown", function () { KBD_NAV = false; }, true);

  /* ---------- Données ---------- */
  async function loadProfile() {
    var r, k = "gloups.me", known = (lsGet(k) || "").split("|");
    var t0 = Date.now(), has = known[0] === S.user.id && !!known[1];
    // Coupure : supabase-js réessaie déjà pendant 7 s. Refus immédiat du serveur : on réessaie ici, 2 s au plus.
    for (;;) {
      r = await sb.from("profiles").select("id, first_name").eq("id", S.user.id).maybeSingle();
      if (!r.error || has || Date.now() - t0 > 2000) break;
      await new Promise(function (ok) { setTimeout(ok, 500); });
    }
    // Lecture ratée (réseau) : ne jamais la prendre pour un compte sans prénom. L'app demandait alors le prénom,
    // avec « Se déconnecter » dessous, à quelqu'un de bien connecté (31/12).
    if (r.error) {
      if (!has) throw r.error;
      S.profile = { id: S.user.id, first_name: known.slice(1).join("|") };
      return;
    }
    S.profile = r.data || { id: S.user.id, first_name: "" };
    lsSet(k, S.profile.first_name ? S.user.id + "|" + S.profile.first_name : null);
    var pending = lsGet("gloups.pendingName");
    if (pending) {
      lsSet("gloups.pendingName", null);
      if (!S.profile.first_name) {
        var up = await sb.from("profiles").update({ first_name: pending.slice(0, 40) }).eq("id", S.user.id);
        if (!up.error) S.profile.first_name = pending.slice(0, 40);
      }
    }
  }
  async function loadMemberships() {
    var r = await sb.from("family_members").select("family_id, role, status, families(id, name, timezone, settings)").eq("user_id", S.user.id).eq("status", "active");
    if (r.error) throw r.error;
    S.memberships = (r.data || []).filter(function (m) { return m.families; });
    var wanted = lsGet("gloups.family");
    var m = S.memberships.find(function (x) { return x.family_id === wanted; }) || S.memberships[0] || null;
    S.family = m ? m.families : null;
    S.role = m ? m.role : null;
    if (S.family) lsSet("gloups.family", S.family.id);
  }
  async function loadFamily() {
    if (!S.family) return;
    var fid = S.family.id;
    var res = await Promise.all([
      sb.from("children").select("*").eq("family_id", fid).is("deleted_at", null).order("created_at"),
      sb.from("family_members").select("user_id, role, status, profiles!family_members_user_id_fkey(first_name)").eq("family_id", fid).eq("status", "active")
    ]);
    if (res[0].error) throw res[0].error;
    if (res[1].error) console.warn("membres", res[1].error);
    S.children = res[0].data || [];
    S.members = res[1].data || [];
    S.profiles = {};
    S.members.forEach(function (m) { S.profiles[m.user_id] = (m.profiles && m.profiles.first_name) || "Membre"; });
    var wanted = lsGet("gloups.child");
    S.child = S.children.find(function (c) { return c.id === wanted; }) || S.children[0] || null;
    if (S.child) lsSet("gloups.child", S.child.id);
  }
  async function loadEvents() {
    if (!S.child) { S.events = []; return; }
    // Au moins les 7 derniers jours, ou plus si le journal a déjà remonté plus loin
    var def = startOfDay(new Date()).getTime() - 7 * 86400000;
    if (S.evChild !== S.child.id) S.evFrom = null;
    var from = S.evFrom != null ? Math.min(S.evFrom, def) : def;
    var since = new Date(from).toISOString();
    var r = await sb.from("events").select("*").eq("child_id", S.child.id).is("deleted_at", null)
      .or("started_at.gte." + since + ",ended_at.is.null").order("started_at", { ascending: false }).limit(4000);
    if (r.error) throw r.error;
    S.events = evsIn(r.data || []);
    S.evFrom = from; S.evChild = S.child.id;
    await loadSleepHist();
  }
  // Historique de sommeils et repas sur 3 semaines pour la prédiction (heures seules, mis en cache 6 h)
  var sleepHist = { child: null, at: 0, rows: [] };
  async function loadSleepHist() {
    if (!S.child || (sleepHist.child === S.child.id && Date.now() - sleepHist.at < 6 * 3600000)) return;
    var r = await sb.from("events").select("id, type, started_at, ended_at").eq("child_id", S.child.id).in("type", ["sleep", "feed.breast", "feed.bottle"]).is("deleted_at", null)
      .gte("started_at", new Date(Date.now() - 22 * 86400000).toISOString()).order("started_at", { ascending: false }).limit(3000);
    if (r.error) return;
    sleepHist = { child: S.child.id, at: Date.now(), rows: r.data || [] };
  }
  function subscribe() {
    if (S.channel) { sb.removeChannel(S.channel); S.channel = null; }
    if (!S.family) return;
    S.online = {}; S.sync = navigator.onLine === false ? "off" : "wait";
    var ch = sb.channel("family-" + S.family.id, { config: { presence: { key: S.user.id } } });
    S.channel = ch;
    ch.on("postgres_changes", { event: "*", schema: "public", table: "events", filter: "family_id=eq." + S.family.id }, function () { refresh(); })
      .on("presence", { event: "sync" }, function () {
        var st = ch.presenceState(), on = {};
        Object.keys(st).forEach(function (k) { on[k] = true; });
        S.online = on; paintPresence();
      })
      .subscribe(function (status) {
        if (S.channel !== ch) return;
        if (status === "SUBSCRIBED") { S.sync = "ok"; if (document.visibilityState === "visible") ch.track({ at: new Date().toISOString() }); }
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") { S.sync = "off"; S.online = {}; }
        paintPresence();
      });
    paintPresence();
  }
  var refreshing = null;
  function refresh() {
    clearTimeout(refreshing);
    refreshing = setTimeout(async function () {
      try { await Promise.all([loadEvents(), loadAppts(), loadMeasures(true)]); route(); } catch (e) { /* hors ligne : on garde l'affichage */ }
    }, 250);
  }

  /* ---------- Jumeaux et multiples : noter pour un enfant ou pour tous d'un coup ---------- */
  function twinMode() { return !!(S.family && S.family.settings && S.family.settings.twins && S.children.length > 1); }
  function forAll() { return twinMode() && lsGet("gloups.forAll." + S.family.id) === "1"; }
  function allLabel() { return S.children.length === 2 ? "Les deux" : "Tous"; }
  function forPicker(onDone) {
    var seg = h("div", { class: "seg for-seg", role: "group", "aria-label": "Pour quel enfant" });
    function draw() {
      var all = forAll();
      fill(seg, S.children.map(function (c) {
        return h("button", { type: "button", "aria-pressed": !all && S.child.id === c.id ? "true" : "false", vars: { "--child": c.color }, onclick: async function () {
          lsSet("gloups.forAll." + S.family.id, null); track("action", "pour_un");
          if (S.child.id !== c.id) { S.child = c; MEAS = null; lsSet("gloups.child", c.id); await loadEvents(); route(); }
          draw(); if (onDone) onDone();
        } }, childAvatar(c, 20), c.first_name);
      }).concat([h("button", { type: "button", "aria-pressed": all ? "true" : "false", onclick: function () { lsSet("gloups.forAll." + S.family.id, "1"); track("action", "pour_tous"); draw(); if (onDone) onDone(); }, text: allLabel() })]));
    }
    draw();
    return seg;
  }
  function entryPicker() { return twinMode() ? h("div", { class: "field" }, h("span", { text: "Pour" }), forPicker()) : null; }

  /* Une saisie à la fois : tant que l'envoi n'est pas terminé, un second appui est ignoré (biberon noté deux fois le 24/12).
     Depuis une fiche, toute la fiche est verrouillée ; ailleurs, seule la même saisie l'est. Rend null si l'appui est à ignorer,
     sinon la fonction à appeler à la fin de l'envoi (true = enregistré, false = échec : on peut réessayer aussitôt). */
  var SENDING = new Set();
  function sendLock(key) {
    var b = window.event && window.event.currentTarget;
    b = b && b.closest && b.closest(".btn, .bigbtn");
    var sheet = b && b.closest(".sheet");
    if (SENDING.has(key) || (sheet && SENDING.has(sheet))) return null;
    SENDING.add(key);
    if (sheet) { SENDING.add(sheet); b.classList.add("sending"); b.setAttribute("aria-busy", "true"); }
    return function (ok) {
      function free() { SENDING.delete(key); if (sheet) SENDING.delete(sheet); }
      if (ok) { setTimeout(free, 700); return; }   // le temps que la fiche se referme
      free();
      if (sheet) { b.classList.remove("sending"); b.removeAttribute("aria-busy"); }
    };
  }
  async function logEvent(type, data, opts) {
    var done = sendLock("log:" + type + ":" + (forAll() ? "tous" : S.child.id) + ":" + JSON.stringify(data || {})), ev = null;
    if (!done) return null;
    try { ev = await sendEvent(type, data, opts); } finally { done(!!ev); }
    return ev;
  }
  async function sendEvent(type, data, opts) {
    opts = opts || {};
    var now = new Date();
    var kids = forAll() ? S.children.map(function (c) { return c.id; }) : [S.child.id];
    var group = kids.length > 1 ? uuid() : null;
    var rows = kids.map(function (cid) {
      var d = Object.assign({}, data || {});
      if (group) d.twin_group = group;
      return {
        id: uuid(), family_id: S.family.id, child_id: cid, type: dbType(type),
        started_at: (opts.started || now).toISOString(),
        ended_at: opts.running ? null : (opts.ended || opts.started || now).toISOString(),
        data: d, source: "app"
      };
    });
    var r = await sb.from("events").insert(rows).select();
    if (r.error) { toast(errMsg(r.error), { error: true }); return null; }
    track("log", type + (group ? ":tous" : ""));
    evsIn(r.data);
    var mine = (r.data || []).find(function (x) { return x.child_id === S.child.id; }) || r.data[0];
    mine._rows = r.data || [mine];
    S.events.unshift(mine);
    S.fresh = { id: mine.id, cat: CAT[mine.type], t: Date.now() };
    closeSheet();
    route();
    // Minuteur lancé : la pastille du minuteur suffit, pas de bandeau en plus
    if (!opts.running) toast(label(mine) + (group ? " · " + allLabel().toLowerCase() : "") + " · " + hhmm(mine.started_at), {
      action: { label: "Annuler", fn: function () { removeEvent(mine, true, true); } }
    });
    avisAfterLog();
    if (ALARM && opts.running && type === "sleep" && mine.child_id === S.child.id) ALARM.propose();
    return mine;
  }
  // Tétée : au-delà de 1 h 20, le minuteur a sans doute été oublié ; on note 25 min (demandé par Axel le 06/12, durées revues le 07/12)
  var BREAST_FORGOT = 80, BREAST_DEFAULT = 25;   // 1 h 20, puis 25 min (Axel, 07/12)
  function breastForgotten(ev, now) { return ev.type === "feed.breast" && !ev.ended_at && (now || Date.now()) - new Date(ev.started_at).getTime() > BREAST_FORGOT * 60000; }
  async function stopEvent(ev) {
    var forgot = breastForgotten(ev);
    var at = forgot ? new Date(new Date(ev.started_at).getTime() + BREAST_DEFAULT * 60000).toISOString() : new Date().toISOString();
    var patch = { ended_at: at };
    if (SND.id && SND.linked === ev.id) {
      // Sieste : le son s'arrête avec elle
      if (ev.type === "sleep") sndStop();
    }
    var r = await sb.from("events").update(patch).eq("id", ev.id).select().single();
    if (r.error) { toast(errMsg(r.error), { error: true }); return null; }
    // Minuteur lancé pour les deux : on l'arrête aussi pour l'autre enfant
    if (ev.data && ev.data.twin_group) await sb.from("events").update({ ended_at: at }).eq("family_id", S.family.id).eq("data->>twin_group", ev.data.twin_group).is("ended_at", null);
    replaceEvent(r.data); route();
    if (forgot) r.data.forgot = true;
    return r.data;
  }
  function forgotToast(x) {
    toast("Minuteur oublié : tétée notée " + BREAST_DEFAULT + NB + "min", { action: { label: "Modifier", fn: function () { sheetEdit(x); } } });
  }
  // Minuteur de tétée resté ouvert plus de 50 min : arrêté tout seul, durée 20 min
  var autoClosing = {};
  function autoCloseBreast() {
    if (!S.family || !fab.canWrite) return;
    running().forEach(function (e) {
      if (!breastForgotten(e) || autoClosing[e.id]) return;
      autoClosing[e.id] = 1;
      stopEvent(e).then(function (x) { if (x) { track("action", "breast_autostop"); forgotToast(x); } else delete autoClosing[e.id]; });
    });
  }
  setInterval(autoCloseBreast, 30000);
  async function removeEvent(ev, silent, wholeGroup) {
    if (SND.id && SND.linked === ev.id) sndStop();
    if (wholeGroup && ev.data && ev.data.twin_group) await sb.from("events").update({ deleted_at: new Date().toISOString() }).eq("family_id", S.family.id).eq("data->>twin_group", ev.data.twin_group).neq("id", ev.id);
    var r = await sb.from("events").update({ deleted_at: new Date().toISOString() }).eq("id", ev.id);
    if (r.error) { toast(errMsg(r.error), { error: true }); return; }
    S.events = S.events.filter(function (x) { return x.id !== ev.id; });
    route();
    if (!silent) toast("Saisie supprimée", { action: { label: "Rétablir", fn: async function () {
      var u = await sb.from("events").update({ deleted_at: null }).eq("id", ev.id).select().single();
      if (!u.error) { S.events.push(evIn(u.data)); S.events.sort(function (a, b) { return new Date(b.started_at) - new Date(a.started_at); }); route(); }
    } } });
  }
  // Âge de la dernière saisie, pour que son animation continue sans repartir de zéro si l'écran est redessiné
  function freshAge(id) {
    if (!S.fresh || (id && S.fresh.id !== id)) return null;
    var a = Date.now() - S.fresh.t;
    return a < 1600 ? a : null;
  }
  function replaceEvent(ev) { evIn(ev); S.events = S.events.map(function (x) { return x.id === ev.id ? ev : x; }); }
  function running() { return S.events.filter(function (e) { return !e.ended_at; }); }
  function lastOf(pred) { return S.events.find(function (e) { return pred(e) && e.ended_at; }) || S.events.find(pred) || null; }

  /* ---------- Écran : connexion (v0.9.0) ---------- */
  var GOOGLE_CLIENT_ID = "173413659711-9o3rmks12srae5plp79usag0d496e5kf.apps.googleusercontent.com";
  var WL = { timer: null, slide: 0, gsi: null, raw: null };
  function sv(tag, attrs) {
    var el = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "vars") Object.keys(attrs.vars).forEach(function (p) { el.style.setProperty(p, attrs.vars[p]); });
      else el.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) el.appendChild(arguments[i]);
    return el;
  }
  function wlStars(list) {
    return sv.apply(null, ["svg", { class: "wl-stars", "aria-hidden": "true", viewBox: "0 0 390 460", preserveAspectRatio: "xMidYMid slice" }].concat(list.map(function (s) {
      return sv("circle", { cx: s[0], cy: s[1], r: s[2], class: "wl-star", vars: { "--d": s[3] + "s", "--t": s[4] + "s" } });
    })));
  }
  // Le bébé du logo : endormi, ou qui se réveille (yeux qui s'ouvrent, sourire).
  // Le cadre suit le visage, la mèche en dépasse ; avec round, il contient tout, aux proportions de l'icône de l'app
  function wlBaby(size, wake, round) {
    var mouth = wake ? "M40 67.5q6 5.5 12 0" : "M42 69q4 2.5 8 0";
    return sv("svg", { width: size, height: size, viewBox: round ? "0 4 92 92" : "16 26 60 60", role: "img", "aria-label": "Gloups" },
      sv("circle", { cx: 46, cy: 57, r: 26, fill: "#F4EFE4" }),
      sv("path", { d: "M46 31c4-5 3-10-1-13", fill: "none", stroke: "#F4EFE4", "stroke-width": 3.2, "stroke-linecap": "round" }),
      sv("path", { d: "M33 56q5 4.6 10 0M49 56q5 4.6 10 0", fill: "none", stroke: "#1F4A3A", "stroke-width": 3.4, "stroke-linecap": "round", class: wake ? "wl-shut" : null }),
      wake ? sv("g", { class: "wl-open" },
        sv("circle", { cx: 38, cy: 56, r: 3.4, fill: "#1F4A3A" }), sv("circle", { cx: 54, cy: 56, r: 3.4, fill: "#1F4A3A" }),
        sv("circle", { cx: 39.2, cy: 54.8, r: 1, fill: "#F4EFE4" }), sv("circle", { cx: 55.2, cy: 54.8, r: 1, fill: "#F4EFE4" })) : null,
      sv("circle", { cx: 32, cy: 64.5, r: 3.6, fill: "#E9B97A", class: wake ? null : "wl-cheek" }),
      sv("circle", { cx: 60, cy: 64.5, r: 3.6, fill: "#E9B97A", class: wake ? null : "wl-cheek" }),
      sv("path", { d: mouth, fill: "none", stroke: "#1F4A3A", "stroke-width": 2.8, "stroke-linecap": "round" }));
  }
  function wlMoon() {
    return sv("svg", { class: "wl-moon", width: 60, height: 60, viewBox: "-2.5 0 20 20", "aria-hidden": "true" },
      sv("path", { d: "M8 0a10 10 0 1 0 8 15.5a8 8 0 1 1-8-15.5z", fill: "#E9B97A" }));
  }
  function wlSlide(i) {
    var cap = function (t1, t2) { return h("div", { class: "wl-cap" }, h("b", { text: t1 }), h("span", { text: t2 })); };
    var bub = function (ic, cls, ripple) { return h("span", { class: "wl-bub " + cls }, ripple ? h("span", { class: "wl-rip", "aria-hidden": "true" }) : null, icon(ic, 26)); };
    if (i === 0) return h("div", { class: "wl-slide" },
      h("div", { class: "wl-bubs" }, bub("bottle", "repas"), bub("moon", "sommeil", true), bub("diaper", "couche")),
      h("span", { class: "wl-live" }, h("i", { "aria-hidden": "true" }), "Sieste en cours · 0:12"),
      cap("Un tap, c'est noté", "Tétées, biberons, couches, sommeil."));
    if (i === 1) return h("div", { class: "wl-slide" },
      h("div", { class: "wl-duo" },
        h("span", { class: "wl-who" }, h("span", { class: "wl-av a", text: "P" }), h("span", { text: "Papa" })),
        h("span", { class: "wl-line", "aria-hidden": "true" }),
        h("span", { class: "wl-fly", text: "Biberon 120 ml" }),
        h("span", { class: "wl-who" }, h("span", { class: "wl-av b", text: "M" }), h("span", { text: "Maman" }))),
      cap("Partagé à deux, en direct", "Chaque saisie arrive aussitôt chez l'autre."));
    return h("div", { class: "wl-slide" },
      h("div", { class: "wl-arcbox" },
        sv("svg", { width: 190, height: 96, viewBox: "0 0 190 96", "aria-hidden": "true" },
          sv("path", { d: "M15 90a80 80 0 0 1 160 0", fill: "none", stroke: "#E6E2F5", "stroke-width": 12, "stroke-linecap": "round" }),
          sv("path", { d: "M15 90a80 80 0 0 1 160 0", fill: "none", stroke: "#4A4190", "stroke-width": 12, "stroke-linecap": "round", "stroke-dasharray": 252, class: "wl-arc" })),
        h("span", { class: "wl-arct", text: "15" + NB + "h" + NB + "20" })),
      cap("Sa prochaine sieste, anticipée", "D'après son propre rythme."));
  }
  function wlCarousel() {
    var stage = h("div", { class: "wl-stage" });
    var dots = h("div", { class: "wl-dots" });
    var labels = ["Un tap, c'est noté", "Partagé à deux", "Prochaine sieste"];
    function show(i) {
      WL.slide = i;
      fill(stage, wlSlide(i));
      fill(dots, labels.map(function (l, k) {
        return h("button", { type: "button", class: k === i ? "on" : null, "aria-label": "Voir : " + l, "aria-current": k === i ? "true" : null, onclick: function () { show(k); start(); } });
      }));
    }
    function start() {
      clearInterval(WL.timer);
      WL.timer = setInterval(function () {
        if (!stage.isConnected) { clearInterval(WL.timer); return; }
        if (document.hidden) return;
        show((WL.slide + 1) % 3);
      }, 3600);
    }
    show(0); start();
    return h("div", { class: "wl-card wl-in", vars: { "--d": ".5s" } }, stage, dots);
  }
  // Bouton officiel Google (Google Identity Services) : l'écran Google affiche gloups.info.
  // Repli sur l'ancienne connexion par redirection si le bouton ne se charge pas, ou dans l'app installée.
  function loadGsi() {
    if (WL.gsi) return WL.gsi;
    WL.gsi = new Promise(function (ok, ko) {
      var s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = function () { window.google && google.accounts && google.accounts.id ? ok() : ko(new Error("gsi")); };
      s.onerror = function () { WL.gsi = null; ko(new Error("gsi")); };
      document.head.appendChild(s);
      setTimeout(function () { ko(new Error("timeout")); }, 6000);
    });
    return WL.gsi;
  }
  async function sha256hex(t) {
    var b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
    return Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, "0"); }).join("");
  }
  function appleLogo() {
    var ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path");
    svg.setAttribute("viewBox", "0 0 814 1000"); svg.setAttribute("aria-hidden", "true");
    p.setAttribute("d", "M788 341c-6 4-108 62-108 190 0 148 130 200 134 201-1 3-21 72-69 142-43 62-88 123-156 123s-86-40-164-40c-77 0-104 41-167 41s-106-57-156-128C44 788 0 667 0 553c0-184 120-282 238-282 63 0 115 41 155 41 38 0 97-44 168-44 27 0 124 3 188 73zM554 169c29-35 50-83 50-131 0-7-1-14-2-20-48 2-104 32-138 71-27 30-51 78-51 127 0 7 1 15 2 17 3 1 8 1 13 1 43 0 97-29 126-65z");
    svg.appendChild(p); return svg;
  }
  // App iPhone : Se connecter avec Apple (exigé par l'App Store) et Google natif
  function nativeButtons() {
    var busy = false;
    var go = async function (provider, b) {
      if (busy) return; busy = true; b.classList.add("busy");
      var r = await NATIVE.signIn(sb, provider);
      busy = false; b.classList.remove("busy");
      if (r.cancelled) return;
      if (r.error) { toast(errMsg(r.error), { error: true }); return; }
      if (r.firstName) lsSet("gloups.pendingName", r.firstName);
      track("action", "connexion_" + provider + "_app");
    };
    var apple = h("button", { class: "btn wl-apple full", type: "button", onclick: function () { go("apple", apple); } }, appleLogo(), "Continuer avec Apple");
    var google = NATIVE.hasGoogle() ? h("button", { class: "btn wl-gfb full", type: "button", onclick: function () { go("google", google); }, text: "Continuer avec Google" }) : null;
    return h("div", { class: "wl-gbox stack" }, apple, google);
  }
  function googleButton() {
    if (NATIVE.isNative) return nativeButtons();
    var slot = h("div", { class: "wl-gslot" });
    var fallback = h("button", { class: "btn wl-gfb full", type: "button", onclick: signIn, text: "Continuer avec Google" });
    var help = h("button", { class: "wl-alt", type: "button", onclick: signIn, text: "Le bouton ne s'affiche pas ? Autre méthode" });
    var box = h("div", { class: "wl-gbox" }, slot, help);
    var useFallback = function () { fill(box, fallback); };
    if (isStandalone() || !window.crypto || !crypto.subtle) { useFallback(); return box; }
    help.hidden = true;
    (async function () {
      try {
        WL.raw = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(function (x) { return x.toString(16).padStart(2, "0"); }).join("");
        var hashed = await sha256hex(WL.raw);
        await loadGsi();
        google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: onGoogleCredential, nonce: hashed, ux_mode: "popup", itp_support: true, context: "use" });
        var w = Math.max(240, Math.min(400, Math.round(slot.getBoundingClientRect().width || 340)));
        google.accounts.id.renderButton(slot, { type: "standard", theme: "outline", size: "large", shape: "pill", text: "continue_with", logo_alignment: "center", locale: "fr", width: w });
        setTimeout(function () { help.hidden = false; }, 2500);
      } catch (e) { if (slot.isConnected) useFallback(); }
    })();
    return box;
  }
  async function onGoogleCredential(resp) {
    var slot = document.querySelector(".wl-gbox");
    if (slot) slot.classList.add("busy");
    var r = await sb.auth.signInWithIdToken({ provider: "google", token: resp.credential, nonce: WL.raw });
    if (r.error) {
      if (slot) slot.classList.remove("busy");
      toast(errMsg(r.error), { error: true });
      return;
    }
    track("action", "connexion_google_gsi");
  }
  function legal(extra) {
    return h("p", { class: "wl-legal" }, extra || "Données hébergées dans l'Union européenne.", h("br"),
      h("a", { href: "confidentialite.html", text: "Confidentialité" }), " · ", h("a", { href: "conditions.html", text: "Conditions" }));
  }
  /* ---------- Navigateur intégré (Instagram, Facebook...) : sortir avant l'inscription (v0.15.0) ---------- */
  var INAPP_NAMES = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", linkedin: "LinkedIn", snapchat: "Snapchat", pinterest: "Pinterest" };
  function inApp() {
    var ua = navigator.userAgent || "";
    if (/Instagram/.test(ua)) return "instagram";
    if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A|Messenger/.test(ua)) return "facebook";
    if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return "tiktok";
    if (/LinkedInApp/.test(ua)) return "linkedin";
    if (/Snapchat/.test(ua)) return "snapchat";
    if (/Pinterest/.test(ua)) return "pinterest";
    return null;
  }
  function isIOS() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); }
  /* ---------- App iPhone sur l'App Store (v0.21.1) : badge officiel Apple, jamais redessiné ---------- */
  var APP_STORE_URL = "https://apps.apple.com/fr/app/gloups-le-carnet-de-b%C3%A9b%C3%A9/id6846200652";
  // Badge proposé sur iPhone et sur ordinateur ; pas dans l'app elle-même, ni sur Android (version web)
  function wantsAppStore() { return !NATIVE.isNative && !/Android/.test(navigator.userAgent); }
  function appStoreBadge(where, big) {
    return h("a", { class: "as-badge" + (big ? " big" : ""), href: APP_STORE_URL, rel: "noopener", onclick: function () { track("action", "appstore_" + where); } },
      h("img", { src: "icons/app-store-fr.svg", alt: "Télécharger dans l'App Store", width: big ? 177 : 152, height: big ? 56 : 48, draggable: "false" }));
  }
  // Adresse à ouvrir dehors : gloups.info, avec l'invitation et la source si présentes
  function outUrl() {
    var q = new URLSearchParams(), inv = lsGet("gloups.invite"), src = lsGet("gloups.src");
    if (inv) q.set("invite", inv);
    if (src) q.set("src", src);
    var t = q.toString();
    return location.origin + location.pathname + (t ? "?" + t : "");
  }
  // Copie avec repli pour les navigateurs sans presse-papiers moderne ; si tout échoue, le texte s'affiche
  function copyText(txt, okMsg, failMsg) {
    var done = function () { toast(okMsg); };
    var legacy = function () {
      var t = document.createElement("textarea"); t.value = txt; t.setAttribute("readonly", "");
      t.style.cssText = "position:fixed;top:0;left:0;opacity:0"; document.body.appendChild(t);
      t.select(); t.setSelectionRange(0, txt.length);
      var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
      t.remove();
      if (ok) done(); else toast(failMsg || txt);
      return ok;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(txt).then(function () { done(); return true; }, legacy);
    return Promise.resolve(legacy());
  }
  function copyOut() {
    var u = outUrl();
    copyText(u, isIOS() ? "Lien copié. Collez-le dans Safari." : "Lien copié. Collez-le dans votre navigateur.", "Adresse à ouvrir : " + u.replace(/^https?:\/\//, ""))
      .then(function (ok) { if (ok) track("action", "inapp_copie"); });
  }
  function openOutside() {
    track("action", "inapp_ouvrir");
    location.href = "intent://" + outUrl().replace(/^https?:\/\//, "") + "#Intent;scheme=https;end";
  }
  var IA_ARROW = '<svg width="40" height="40" viewBox="0 0 34 34"><path d="M8 28L26 8M26 8H14M26 8v12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function inAppArrow() { var a = h("span", { class: "ia-arrow", "aria-hidden": "true" }); a.innerHTML = IA_ARROW; return a; }
  function inAppGuide(kind) {
    var copy = h("button", { class: "btn full ia-copy", type: "button", onclick: copyOut, text: "Copier le lien gloups.info" });
    if (isIOS()) {
      var step = function (n, a, b, c) { return h("li", null, h("span", { class: "n", text: String(n) }), h("span", { class: "t" }, h("span", null, a, h("b", { text: b }), c || ""))); };
      return h("div", { class: "ia-guide" },
        h("ol", { class: "ia-steps" },
          step(1, "Touchez ", "···", " en haut à droite"),
          step(2, "Choisissez ", kind === "instagram" ? "«\u00a0Ouvrir dans le navigateur externe\u00a0»" : "«\u00a0Ouvrir dans le navigateur\u00a0»")),
        copy);
    }
    return h("div", { class: "ia-guide" },
      h("button", { class: "btn primary full", type: "button", onclick: openOutside, text: "Ouvrir dans le navigateur" }),
      copy,
      h("span", { class: "small muted center", text: "Rien ne se passe\u00a0? Touchez\u00a0⋮ en haut à droite, puis «\u00a0Ouvrir dans le navigateur\u00a0»." }));
  }
  function inAppArrowIf() { return isIOS() ? inAppArrow() : null; }
  function inAppSkipped() { try { return WL.inappSkip || sessionStorage.getItem("gloups.inapp") === "1"; } catch (e) { return !!WL.inappSkip; } }
  function screenInApp(kind) {
    if (appEl.querySelector("main.wl.inapp")) return;
    clearInterval(WL.timer);
    var name = INAPP_NAMES[kind] || "Cette app";
    track("screen", "inapp_" + kind);
    // Avec une invitation, on passe par le navigateur : le lien la garde, l'App Store la perdrait
    if (isIOS() && wantsAppStore() && !lsGet("gloups.invite")) {
      mount(h("main", { class: "wl inapp as", "data-k": "inapp" },
        h("div", { class: "ia-body" },
          h("span", { class: "ia-logo", "aria-hidden": "true" }, wlBaby(96, false, true)),
          h("h1", { class: "ia-title", text: "Bienvenue sur Gloups" }),
          h("p", { class: "ia-text", text: "Le carnet de bébé pour toute la famille. Installez l'app iPhone, gratuite, puis connectez-vous en un tap." }),
          appStoreBadge("inapp_" + kind, true)),
        h("div", { class: "ia-foot" },
          h("button", { class: "ia-skip", type: "button", onclick: function () {
            WL.inappSkip = true; try { sessionStorage.setItem("gloups.inapp", "1"); } catch (e) {}
            track("action", "inapp_continuer"); screenWelcome();
          }, text: "Continuer sur le web" }))));
      return;
    }
    mount(h("main", { class: "wl inapp", "data-k": "inapp" },
      isIOS() ? inAppArrow() : null,
      h("div", { class: "ia-body" },
        h("span", { class: "ia-logo", "aria-hidden": "true" }, wlBaby(96, false, true)),
        h("h1", { class: "ia-title", text: "Bienvenue sur Gloups" }),
        h("p", { class: "ia-text", text: name + " ne permet ni de se connecter facilement, ni d'installer l'app. Ouvrez Gloups dans votre navigateur pour continuer" + (isIOS() ? " :" : ".") }),
        inAppGuide(kind)),
      h("div", { class: "ia-foot" },
        h("button", { class: "ia-skip", type: "button", onclick: function () {
          WL.inappSkip = true; try { sessionStorage.setItem("gloups.inapp", "1"); } catch (e) {}
          track("action", "inapp_continuer"); screenWelcome();
        }, text: "Continuer dans " + name + " quand même" }))));
  }
  function screenWelcome() {
    var ia = inApp();
    if (ia && !isStandalone() && !inAppSkipped()) { screenInApp(ia); return; }
    var invite = lsGet("gloups.invite");
    // Déjà affiché : on ne relance pas les animations
    var cur = appEl.querySelector("main.wl");
    if (cur && cur.getAttribute("data-k") === (invite ? "inv:" + invite : "welcome")) return;
    clearInterval(WL.timer);
    if (invite) { welcomeInvite(invite); return; }
    var badge = wantsAppStore() && !isStandalone();
    var zz = [0, 1, 2].map(function (k) { return h("span", { class: "wl-z z" + k, "aria-hidden": "true", text: "z" }); });
    mount(h("main", { class: "wl", "data-k": "welcome" },
      h("div", { class: "wl-hero" + (badge ? " with-badge" : "") },
        wlStars([[42, 88, 1.8, 0, 3.2], [96, 46, 1.2, .8, 2.6], [150, 120, 1.5, .3, 4], [250, 70, 1.3, 1.4, 3.4], [340, 196, 1.7, .6, 2.9], [30, 232, 1.2, 1.1, 3.8], [64, 330, 1.5, 2, 3.1], [352, 300, 1.3, .2, 2.7], [210, 30, 1.1, 1.7, 3.6]]),
        wlMoon(),
        h("div", { class: "wl-center wl-in" },
          h("div", { class: "wl-baby" }, wlBaby(150), zz),
          h("h1", { class: "wl-title wl-in", vars: { "--d": ".15s" }, text: "Gloups" }),
          h("p", { class: "wl-tag wl-in", vars: { "--d": ".3s" } }, "Le carnet de bébé", h("br"), "pour toute la famille."),
          badge ? h("div", { class: "as-hero wl-in", vars: { "--d": ".45s" } }, appStoreBadge("accueil")) : null)),
      wlCarousel(),
      h("div", { class: "wl-foot wl-in", vars: { "--d": ".8s" } }, googleButton(), legal())));
  }
  function welcomeInvite(code) {
    var step = function (n, on, b, t) { return h("li", { class: on ? "on" : null }, h("span", { class: "wl-n", text: String(n) }), h("span", null, b ? h("b", { text: b }) : null, t)); };
    mount(h("main", { class: "wl", "data-k": "inv:" + code },
      h("div", { class: "wl-hero inv" },
        wlStars([[40, 70, 1.6, 0, 3.2], [120, 40, 1.2, .8, 2.6], [300, 56, 1.5, .3, 4], [356, 150, 1.3, 1.4, 3.4], [26, 200, 1.4, .6, 2.9], [340, 290, 1.2, 1.1, 3.8]]),
        h("div", { class: "wl-center" },
          h("span", { class: "wl-chip wl-in" }, h("i", { "aria-hidden": "true" }), "Invitation"),
          h("div", { class: "wl-trio" },
            h("span", { class: "wl-ring", "aria-hidden": "true" }),
            h("span", { class: "wl-side l", "aria-hidden": "true" }, icon("family", 26)),
            h("div", { class: "wl-pop" }, h("div", { class: "wl-baby s" }, wlBaby(110))),
            h("span", { class: "wl-side r", "aria-hidden": "true" }, icon("plus", 26))),
          h("h1", { class: "wl-title s wl-in", vars: { "--d": ".7s" } }, "On vous attend", h("br"), "dans la famille"),
          h("p", { class: "wl-tag s wl-in", vars: { "--d": ".85s" }, text: "Quelqu'un vous invite à suivre bébé sur Gloups." }))),
      h("div", { class: "wl-card inv wl-in", vars: { "--d": "1s" } },
        h("div", { class: "wl-ticket" },
          h("span", { class: "wl-code" }, h("span", { text: "Votre code" }), h("b", { text: code })),
          h("span", { class: "wl-kept" }, icon("check", 14), "Gardé")),
        h("ol", { class: "wl-steps" },
          step(1, true, "Connectez-vous", " avec Google"),
          step(2, false, null, "Vous rejoignez la famille"),
          step(3, false, null, "Gloups s'installe sur votre écran"))),
      h("div", { class: "wl-foot wl-in", vars: { "--d": "1.2s" } }, googleButton(), legal())));
  }
  // Le proche vient de rejoindre la famille : on le lui dit, et l'app est proposée sans mode d'emploi
  function screenJoined() {
    var k = "joined:" + S.family.id, cur = appEl.querySelector("main.wl");
    if (cur && cur.getAttribute("data-k") === k) return;
    var kids = S.children.map(function (c) { return c.first_name; });
    kids = kids.length < 2 ? kids.join("") : kids.slice(0, -1).join(", ") + " et " + kids[kids.length - 1];
    var android = /Android/.test(navigator.userAgent), store = wantsAppStore() && isIOS(), card = null;
    if (store) {
      // L'App Store est proposé ici : la pop-up ne le redemande pas dans la foulée
      var st = asInviteState();
      if (!st.done) lsSet(ASI.KEY, JSON.stringify({ n: (st.n || 0) + 1, at: Date.now() }));
      card = [h("b", { class: "title-m", text: "L'application Gloups" }),
        h("span", { class: "small muted", text: "Gratuite sur l'App Store. Connectez-vous avec le même compte Google." }), appStoreBadge("bienvenue")];
    } else if (android) {
      card = [h("b", { class: "title-m", text: "L'application Gloups" }),
        h("span", { class: "small muted", text: "Gratuite, elle s'installe en quelques secondes et vous restez connecté." }),
        h("button", { class: "btn full", type: "button", onclick: async function () {
          if (!S.deferredInstall) { toast("Menu ⋮ puis « Ajouter à l'écran d'accueil »."); return; }
          S.deferredInstall.prompt(); await S.deferredInstall.userChoice; S.deferredInstall = null;
        }, text: "Installer l'application" })];
    }
    mount(h("main", { class: "wl joined", "data-k": k },
      h("div", { class: "wl-hero inv" },
        wlStars([[40, 70, 1.6, 0, 3.2], [120, 40, 1.2, .8, 2.6], [300, 56, 1.5, .3, 4], [356, 150, 1.3, 1.4, 3.4], [26, 200, 1.4, .6, 2.9], [340, 290, 1.2, 1.1, 3.8]]),
        h("div", { class: "wl-center" },
          h("div", { class: "wl-pop" }, h("div", { class: "wl-baby" }, wlBaby(140, true)), h("span", { class: "wl-ok", "aria-hidden": "true" }, icon("check", 20))),
          h("h1", { class: "wl-title s wl-in", vars: { "--d": ".35s" } }, "Bienvenue", h("br"), "dans la famille"),
          h("p", { class: "wl-tag s wl-in", vars: { "--d": ".5s" }, text: (kids ? "Vous suivez maintenant " + kids : "Vous avez rejoint " + S.family.name) + (S.invitedBy ? " avec " + S.invitedBy : "") + "." }))),
      card ? h("div", { class: "wl-card inv wl-in", vars: { "--d": ".65s" } }, card) : null,
      h("div", { class: "wl-foot wl-in", vars: { "--d": ".8s" } },
        h("button", { class: "btn primary full", type: "button", onclick: function () { location.hash = "#/"; }, text: "Ouvrir le carnet" }))));
  }
  // Juste après la connexion, avant de créer ou rejoindre une famille
  function screenHello() {
    var cur = appEl.querySelector("main.wl.hello");
    if (cur && cur.getAttribute("data-k") === "hello:" + (S.profile.first_name || "")) return;
    var first = !S.helloSeen; S.helloSeen = true;
    var burst = [0, 60, 120, 180, 240, 300].map(function (a, k) { return h("span", { class: "wl-spark" + (k % 2 ? " w" : ""), "aria-hidden": "true", vars: { "--a": a + "deg", "--d": (1.2 + (k % 3) * .04) + "s" } }); });
    var choice = function (ic, cls, t1, t2, fn) {
      return h("button", { class: "wl-choice", type: "button", onclick: fn },
        h("span", { class: "wico " + cls }, icon(ic, 24)),
        h("span", { class: "wtx grow" }, h("b", { text: t1 }), h("span", { text: t2 })),
        icon("back", 20));
    };
    mount(h("main", { class: "wl hello" + (first ? "" : " still"), "data-k": "hello:" + (S.profile.first_name || "") },
      h("div", { class: "wl-hero hello" },
        h("span", { class: "wl-fill", "aria-hidden": "true" }),
        h("div", { class: "wl-center" },
          h("div", { class: "wl-pop d5" },
            burst,
            h("div", { class: "wl-baby" }, wlBaby(150, true)),
            h("span", { class: "wl-ok", "aria-hidden": "true" }, icon("check", 20))),
          h("h1", { class: "wl-title wl-in", vars: { "--d": "1.3s" }, text: "Bonjour " + (S.profile.first_name || "") }),
          h("p", { class: "wl-tag wl-in", vars: { "--d": "1.45s" }, text: "Votre compte est prêt." }))),
      h("div", { class: "wl-next wl-in", vars: { "--d": "1.7s" } },
        h("span", { class: "eyebrow", text: "Pour commencer" }),
        choice("plus", "couche", "Créer notre famille", "Bébé né ou à naître, jumeaux compris", function () { screenOnboarding("create"); }),
        choice("note", "repas", "J'ai un code d'invitation", "Rejoindre une famille existante", function () { screenOnboarding("join"); })),
      h("button", { class: "btn ghost wl-out wl-in", vars: { "--d": "1.9s" }, onclick: signOut, text: "Se déconnecter" })));
  }
  function emailBlock() {
    var box = h("div", { class: "stack" });
    var email = h("input", { class: "input", type: "email", inputmode: "email", autocomplete: "email", placeholder: "prenom@exemple.fr", "aria-label": "Adresse e-mail" });
    function stepEmail() {
      var send = h("button", { class: "btn full", type: "submit", text: "Recevoir un code par e-mail" });
      fill(box, 
        h("div", { class: "row", vars: { gap: "10px", color: "var(--muted)", "font-size": "13px" } }, h("span", { class: "grow", vars: { height: "1px", background: "var(--line)" } }), "ou", h("span", { class: "grow", vars: { height: "1px", background: "var(--line)" } })),
        h("form", { class: "stack", onsubmit: async function (e) {
          e.preventDefault();
          var v = email.value.trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { toast("Adresse e-mail invalide.", { error: true }); return; }
          send.disabled = true;
          var r = await sb.auth.signInWithOtp({ email: v, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } });
          send.disabled = false;
          if (r.error) { toast(/rate limit/i.test(r.error.message) ? "Trop de demandes. Réessayez dans quelques minutes." : /not authorized/i.test(r.error.message) ? "L'envoi d'e-mails n'est pas encore activé sur le serveur." : errMsg(r.error), { error: true }); return; }
          stepCode(v);
        } }, email, send));
    }
    function stepCode(v) {
      var code = h("input", { class: "input code-input", inputmode: "numeric", autocomplete: "one-time-code", maxlength: 8, placeholder: "123456", "aria-label": "Code reçu par e-mail" });
      var ok = h("button", { class: "btn primary full", type: "submit", text: "Valider le code" });
      fill(box, 
        h("p", { class: "small", text: "Code envoyé à " + v + ". Il est valable 1 heure. Pensez aux courriers indésirables." }),
        h("form", { class: "stack", onsubmit: async function (e) {
          e.preventDefault();
          var t = code.value.replace(/\D/g, "");
          if (t.length < 6) { toast("Le code fait 6 chiffres.", { error: true }); return; }
          ok.disabled = true;
          var r = await sb.auth.verifyOtp({ email: v, token: t, type: "email" });
          ok.disabled = false;
          if (r.error) { toast(/expired|invalid/i.test(r.error.message) ? "Code incorrect ou expiré." : errMsg(r.error), { error: true }); return; }
        } }, code, ok),
        h("button", { class: "btn ghost", type: "button", onclick: stepEmail, text: "Changer d'adresse ou renvoyer un code" }));
      setTimeout(function () { code.focus(); }, 50);
    }
    stepEmail();
    return box;
  }
  async function signIn() {
    var redirectTo = location.origin + location.pathname;
    var r = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo } });
    if (r.error) toast(/provider is not enabled|Unsupported provider/i.test(r.error.message) ? "La connexion Google n'est pas encore activée sur le serveur." : errMsg(r.error), { error: true });
  }

  /* ---------- Écran : première famille ---------- */
  function screenOnboarding(tab) {
    if (!tab) { screenHello(); return; }
    var body = h("div", { class: "stack" });
    var seg = h("div", { class: "seg", role: "tablist" },
      h("button", { "aria-pressed": tab === "create" ? "true" : "false", onclick: function () { screenOnboarding("create"); }, text: "Créer une famille" }),
      h("button", { "aria-pressed": tab === "join" ? "true" : "false", onclick: function () { screenOnboarding("join"); }, text: "J'ai un code" }));
    mount(h("main", { class: "screen plain" },
      h("div", { class: "row" }, logo("s"), h("span", { class: "muted", text: "Bonjour " + (S.profile.first_name || "") })),
      h("h1", { class: "title-l", text: tab === "create" ? "Créons votre famille" : "Rejoindre une famille" }),
      seg, body,
      h("button", { class: "btn ghost", onclick: function () { screenHello(); }, text: "Retour" })));
    if (tab === "create") body.append(familyForm(async function (vals) {
      var r = await sb.rpc("api_v1_create_family", { p_family_name: vals.family, p_child_first_name: vals.child, p_child_birth_date: vals.born ? vals.date : null, p_child_due_date: vals.born ? null : vals.date, p_child_color: vals.color });
      if (r.error) { toast(errMsg(r.error), { error: true }); return; }
      if (vals.more && vals.more.length) {
        var others = CHILD_COLORS.map(function (c) { return c[0]; }).filter(function (c) { return c !== vals.color; });
        var add = await sb.from("children").insert(vals.more.map(function (n, i) { return { family_id: r.data, first_name: n, birth_date: vals.born ? vals.date : null, due_date: vals.born ? null : vals.date, color: others[i % others.length] }; }));
        if (add.error) toast(errMsg(add.error), { error: true });
        track("action", "inscription_multiples_" + (vals.more.length + 1));
      }
      var st0 = { health_consent: { at: new Date().toISOString(), by: S.user.id } };
      if (vals.more && vals.more.length) st0.twins = true;
      await sb.from("families").update({ settings: st0 }).eq("id", r.data);
      lsSet("gloups.family", r.data);
      await boot(true);
      if (!isStandalone()) location.hash = "#/installer";
    }));
    else body.append(joinForm(""));
  }

  var CHILD_COLORS = [["#2B7262", "Vert"], ["#5A50A0", "Lavande"], ["#A8661A", "Ocre"], ["#2E5D94", "Bleu"], ["#B04A3A", "Corail"]];
  function familyForm(onSubmit, opts) {
    opts = opts || {};
    var born = true, color = CHILD_COLORS[0][0], mult = 1;
    var extras = [h("input", { class: "input", maxlength: 40, placeholder: "Prénom du 2e", autocomplete: "off" }), h("input", { class: "input", maxlength: 40, placeholder: "Prénom du 3e", autocomplete: "off" })];
    var extraBox = h("div", { class: "stack" });
    var multSeg = h("div", { class: "seg", role: "group", "aria-label": "Nombre d'enfants" });
    function drawMult() {
      fill(multSeg, [[1, "Un bébé"], [2, "Jumeaux"], [3, "Triplés"]].map(function (o) {
        return h("button", { type: "button", "aria-pressed": mult === o[0] ? "true" : "false", onclick: function () { mult = o[0]; drawMult(); }, text: o[1] });
      }));
      fill(extraBox, extras.slice(0, mult - 1).map(function (inp, i) { return h("label", { class: "field" }, h("span", { text: "Prénom du " + (i + 2) + "e enfant" }), inp); }));
      child.placeholder = mult > 1 ? "Prénom du 1er" : "Prénom";
    }
    var fam = h("input", { class: "input", required: true, maxlength: 60, placeholder: "Famille Dupont", autocomplete: "off" });
    var child = h("input", { class: "input", required: true, maxlength: 40, placeholder: "Prénom", autocomplete: "off" });
    var date = h("input", { class: "input", type: "date", required: true, max: new Date().toISOString().slice(0, 10) });
    var dateLbl = h("span", { text: "Date de naissance" });
    var bornSeg = h("div", { class: "seg" });
    function drawBorn() {
      fill(bornSeg, 
        h("button", { type: "button", "aria-pressed": born ? "true" : "false", onclick: function () { born = true; date.max = new Date().toISOString().slice(0, 10); dateLbl.textContent = "Date de naissance"; drawBorn(); }, text: "Déjà né(e)" }),
        h("button", { type: "button", "aria-pressed": born ? "false" : "true", onclick: function () { born = false; date.removeAttribute("max"); dateLbl.textContent = "Date prévue"; drawBorn(); }, text: "Pas encore né(e)" }));
    }
    drawBorn();
    if (!opts.childOnly) drawMult();
    var colors = h("div", { class: "colors" });
    function drawColors() {
      fill(colors, CHILD_COLORS.map(function (c) {
        return h("button", { type: "button", "aria-label": c[1], "aria-pressed": color === c[0] ? "true" : "false", vars: { "--c": c[0] }, onclick: function () { color = c[0]; drawColors(); } });
      }));
    }
    drawColors();
    var submit = h("button", { class: "btn primary full", type: "submit", text: opts.childOnly ? "Ajouter l'enfant" : "Créer la famille" });
    // Consentement explicite aux données de santé (RGPD, article 9) : demandé une fois, à la création de la famille
    var consent = opts.childOnly ? null : h("input", { type: "checkbox", class: "consent-box" });
    var consentRow = consent ? h("label", { class: "consent" }, consent,
      h("span", null, "J'accepte que Gloups enregistre les informations de santé de mon enfant (poids, taille, température, médicaments, photos) pour les partager avec ma famille. ",
        h("a", { href: "confidentialite.html", text: "En savoir plus" }))) : null;
    var form = h("form", { class: "stack", onsubmit: async function (e) {
      e.preventDefault();
      var more = opts.childOnly ? [] : extras.slice(0, mult - 1).map(function (x) { return x.value.trim(); });
      if (!child.value.trim() || !date.value || (!opts.childOnly && !fam.value.trim()) || more.some(function (x) { return !x; })) { toast("Complétez les champs.", { error: true }); return; }
      if (consent && !consent.checked) { toast("Cochez la case d'accord pour créer le carnet.", { error: true }); consentRow.classList.add("shake-off"); return; }
      submit.disabled = true;
      await onSubmit({ family: fam.value.trim(), child: child.value.trim(), born: born, date: date.value, color: color, more: more });
      submit.disabled = false;
    } },
      opts.childOnly ? null : h("label", { class: "field" }, h("span", { text: "Nom de la famille" }), fam),
      opts.childOnly ? null : h("div", { class: "field" }, h("span", { text: "Combien d'enfants arrivent ?" }), multSeg),
      h("label", { class: "field" }, h("span", { text: opts.childOnly ? "Prénom de l'enfant" : "Prénom" }), child),
      extraBox,
      bornSeg,
      h("label", { class: "field" }, dateLbl, date),
      h("div", { class: "field" }, h("span", { text: opts.childOnly ? "Couleur de l'enfant" : "Couleur (en cas de jumeaux, les autres en reçoivent une différente)" }), colors),
      consentRow,
      submit);
    return form;
  }

  function joinForm(prefill) {
    var input = h("input", { class: "input code-input", maxlength: 9, placeholder: "K7P4-2QX", autocomplete: "off", autocapitalize: "characters", value: prefill || "" });
    var out = h("div", { class: "stack" });
    async function check() {
      out.replaceChildren();
      if (prefill) out.append(h("p", { class: "muted", text: "On retrouve votre invitation…" }));
      var code = input.value.trim();
      if (code.replace(/[^A-Za-z0-9]/g, "").length < 7) { toast("Le code fait 7 caractères.", { error: true }); return; }
      var r = await sb.rpc("api_v1_preview_invitation", { p_code: code });
      out.replaceChildren();
      if (r.error) {
        toast(errMsg(r.error), { error: true });
        if (prefill) out.append(h("button", { class: "btn dark full", onclick: check, text: "Réessayer" }));
        return;
      }
      var inv = (r.data || [])[0];
      if (!inv) { out.append(h("div", { class: "card alert", text: prefill ? "Cette invitation a expiré ou a déjà servi. Demandez-en une nouvelle." : "Code inconnu ou expiré. Demandez une nouvelle invitation." })); return; }
      var roleTxt = { parent: "Parent : voit et saisit tout, gère la famille.", proche: "Proche : voit et saisit, ne modifie pas la famille.", lecture: "Lecture seule." }[inv.role];
      out.append(h("div", { class: "card" },
        h("span", { class: "eyebrow", text: "Invitation de " + (inv.invited_by || "la famille") }),
        h("b", { class: "title-m", text: inv.family_name }),
        h("span", { class: "muted", text: (inv.children || []).join(", ") }),
        h("span", { class: "small", text: roleTxt }),
        h("button", { class: "btn primary full", onclick: async function (e) {
          e.target.disabled = true;
          var a = await sb.rpc("api_v1_accept_invitation", { p_code: code });
          if (a.error) { e.target.disabled = false; toast(errMsg(a.error), { error: true }); return; }
          lsSet("gloups.invite", null); lsSet("gloups.family", a.data);
          // Adresse posée avant le chargement : on arrive directement sur la bienvenue, sans voir passer l'accueil
          S.invitedBy = inv.invited_by || "";
          if (!isStandalone()) history.replaceState(null, "", "#/bienvenue");
          await boot(true);
        }, text: "Rejoindre la famille" })));
    }
    // Arrivée par le lien : la famille s'affiche tout de suite, il ne reste qu'à toucher « Rejoindre la famille »
    if (prefill) { setTimeout(check, 0); return out; }
    return h("div", { class: "stack" },
      h("label", { class: "field" }, h("span", { text: "Code reçu par message" }), input),
      h("button", { class: "btn dark full", onclick: check, text: "Vérifier le code" }), out);
  }

  /* ---------- Écran : accueil ---------- */
  var consentAsked = false;
  function askHealthConsent() {
    if (consentAsked || S.role !== "parent" || !S.family || (S.family.settings && S.family.settings.health_consent)) return;
    if ((typeof TOUR !== "undefined" && TOUR.on) || document.documentElement.classList.contains("sheet-open") || location.hash.replace(/^#\/?/, "")) return;
    consentAsked = true;
    var ok = h("button", { class: "btn primary full", onclick: async function () {
      ok.disabled = true;
      var st = Object.assign({}, S.family.settings || {}, { health_consent: { at: new Date().toISOString(), by: S.user.id } });
      var u = await sb.from("families").update({ settings: st }).eq("id", S.family.id);
      if (u.error) { ok.disabled = false; toast(errMsg(u.error), { error: true }); return; }
      S.family.settings = st; closeSheet(); toast("Merci, c'est noté.");
    }, text: "J'accepte" });
    openSheet("Vos données de santé", h("div", { class: "stack" },
      h("p", { text: "Gloups enregistre des informations de santé de votre enfant : poids, taille, température, médicaments, photos de couches. Elles restent réservées à votre famille, hébergées dans l'Union européenne, et ne sont jamais revendues." }),
      h("p", { class: "small muted" }, "Pour continuer à les enregistrer, nous avons besoin de votre accord explicite. Vous pouvez le retirer à tout moment en supprimant votre compte. ", h("a", { href: "confidentialite.html", text: "En savoir plus" })),
      ok));
  }
  function screenHome() {
    setTimeout(askHealthConsent, 1500 + openingLeft());
    var c = S.child;
    if (!c) { mount(h("main", { class: "screen plain" }, h("h1", { class: "title-l", text: "Aucun enfant" }), S.role === "parent" ? familyForm(addChild, { childOnly: true }) : h("p", { text: "Demandez à un parent d'ajouter l'enfant." }))); return; }
    var today = startOfDay(new Date()).getTime();
    var evToday = S.events.filter(function (e) { return new Date(e.started_at).getTime() >= today; });
    var lastFeed = lastOf(function (e) { return CAT[e.type] === "repas"; });
    var lastDiaper = lastOf(function (e) { return e.type === "diaper"; });
    var lastSleep = lastOf(function (e) { return e.type === "sleep"; });
    var sleeping = running().find(function (e) { return e.type === "sleep"; });
    var sleepMin = evToday.filter(function (e) { return e.type === "sleep"; }).reduce(function (s, e) {
      var a = Math.max(new Date(e.started_at).getTime(), today), b = e.ended_at ? new Date(e.ended_at).getTime() : Date.now();
      return s + Math.max(0, b - a) / 60000;
    }, 0);
    var canWrite = S.role === "parent" || S.role === "proche";

    var fAge = freshAge();
    // Tuile : intitulé, petite ligne (« il y a », « depuis »...), valeur en grand, détail
    var tile = function (k, color, pre, v, s, onclick, cat) {
      var roll = fAge != null && S.fresh.cat === cat;
      return h("button", { class: "tile" + (roll ? " roll" : ""), vars: roll ? { "--age": -fAge + "ms" } : null, onclick: onclick, disabled: !canWrite },
        h("span", { class: "k", vars: { color: color }, text: k }), h("span", { class: "pre", text: pre || NB }), h("span", { class: "vbox" }, h("span", { class: "v", text: v })), h("span", { class: "s", text: s }));
    };
    var since = function (d) { return dur((Date.now() - new Date(d).getTime()) / 60000); };

    // Les dernières 24 heures (Axel, 31/12) ; la frise et les totaux, eux, partent de minuit.
    // « Rien à signaler » se lit dans l'onglet Journal ; l'accueil ne montre que ce qui s'est passé (Axel, 26/12)
    var recent = rowsIn(Date.now() - DAY_MS, Infinity).filter(function (e) { return !(e.type === "obs" && e.data.sign === "none"); });
    var mems = S.members.slice().sort(function (a, b) { return (b.user_id === S.user.id) - (a.user_id === S.user.id); });
    var membersInit = mems.slice(0, 3).map(function (m) { return memberAvatar(m, "34px"); });
    if (mems.length > 3) membersInit.push(h("span", { class: "avatar mav more", text: "+" + (mems.length - 3) }));

    mount(h("main", { class: "screen" },
      h("div", { class: "top" },
        h("div", { class: "who" },
          h("span", { class: "eyebrow", text: S.family.name + " · " + DAYS[new Date().getDay()] + " " + new Date().getDate() + " " + MONTHS[new Date().getMonth()] }),
          h("button", { class: "child-btn", vars: { "--child": c.color }, onclick: S.children.length > 1 ? childSwitcher : S.role === "parent" ? function () { sheetChild(c); } : null, "aria-label": S.children.length > 1 ? "Changer d'enfant" : S.role === "parent" ? "Fiche de " + c.first_name : null },
            childAvatar(c, 44),
            // Âge sous le prénom, aligné sur le A et sur le bas du rond de la photo (demande d'Axel)
            h("span", { class: "name-col" },
              h("span", { class: "name-row" }, h("span", { class: "name", text: c.first_name }), S.children.length > 1 ? h("span", { class: "muted", vars: { "font-size": "20px" }, text: "▾" }) : null),
              ageLabel(c) ? h("span", { class: "age small muted", text: ageLabel(c) }) : null))),
        h("div", { class: "who-side" },
          h("a", { href: "#/famille", class: "mstack", "aria-label": "Membres de la famille" }, membersInit),
          syncBadge())),
      reactionCard(canWrite),
      suiviCard(canWrite),
      divSoonCard(canWrite),
      !sleeping ? napCard(canWrite) : null,
      nextApptCard(),
      h("section", { class: "stack", vars: { gap: "8px" } },
        h("span", { class: "eyebrow", text: "En ce moment" }),
        h("div", { class: "tiles" },
          tile("Dernier repas", CAT_COLOR.repas, lastFeed ? "il y a" : "", lastFeed ? since(lastFeed.ended_at || lastFeed.started_at) : "-", lastFeed ? label(lastFeed).replace("Tétée ", "sein ") : "aucun", function () { sheetFeed(); }, "repas"),
          // Couches : une quantité (changes du jour), pas une durée
          (function () { var nd = evToday.filter(function (e) { return e.type === "diaper"; }).length;
            return tile("Couches", CAT_COLOR.couche, "aujourd'hui", String(nd), lastDiaper ? "dernière à " + hhmm(lastDiaper.started_at) : "aucune", function () { sheetDiaper(); }, "couche"); })(),
          tile("Sommeil", CAT_COLOR.sommeil, sleeping ? "il dort depuis" : lastSleep ? "éveillé depuis" : "", sleeping ? since(sleeping.started_at) : lastSleep ? since(lastSleep.ended_at || lastSleep.started_at) : "-", sleeping ? "endormi à " + hhmm(sleeping.started_at) : lastSleep ? "réveil à " + hhmm(lastSleep.ended_at || lastSleep.started_at) : "aucun", function () { sheetSleep(); }, "sommeil"))),
      h("section", { class: "card" },
        h("div", { class: "row between" }, h("span", { class: "eyebrow", text: "Aujourd'hui" }), h("a", { href: "#/journal", class: "small", text: "Voir le journal" })),
        dayStrip(today, { label: "Frise des 24 heures : sommeils, repas et couches" }), hourAxis(),
        legend([["l-sleep", "Sommeil"], ["l-feed", "Repas"], ["l-diaper", "Couches"]]),
        h("div", { class: "counts" + (ENTER ? " enter" : "") },
          h("div", null, h("b", { text: evToday.filter(function (e) { return CAT[e.type] === "repas" && e.type !== "feed.pump"; }).length }), h("span", { vars: { color: CAT_COLOR.repas }, text: "repas" })),
          h("div", null, h("b", { text: evToday.filter(function (e) { return e.type === "diaper" && e.data.pee; }).length }), h("span", { vars: { color: CAT_COLOR.couche }, text: "mouillées" })),
          h("div", null, h("b", { text: evToday.filter(function (e) { return e.type === "diaper" && e.data.poo; }).length }), h("span", { vars: { color: CAT_COLOR.couche }, text: "selles" })),
          h("div", null, h("b", { text: dur(sleepMin).replace(NB + "h" + NB, "h") }), h("span", { vars: { color: CAT_COLOR.sommeil }, text: "sommeil" }))),
        recent.length ? journalList(recent, canWrite) : h("div", { class: "list" }, h("span", { class: "empty", text: S.events.length ? "Rien de noté ces dernières 24 heures. Touchez le bouton + en bas pour ajouter une saisie." : "Pas encore de saisie. Touchez le bouton + en bas, elles s'afficheront sur la frise." }))),
      !isStandalone() && !lsGet("gloups.installHidden") ? h("a", { href: "#/installer", class: "card ok", vars: { "text-decoration": "none" } }, h("b", { text: "Installer Gloups sur l'écran d'accueil" }), h("span", { class: "small", text: "Plein écran, plus rapide, un tap pour noter." })) : null
    ));
    appEl.append(dock("home", canWrite));
  }

  // Prochain rendez-vous dans les 14 jours
  function nextApptCard() {
    var now = Date.now();
    var a = myAppts().filter(function (x) { return apptEnd(x).getTime() > now && new Date(x.starts_at).getTime() < now + 14 * DAY_MS; })[0];
    if (!a) return null;
    return h("button", { class: "appt-card", onclick: function () { sheetApptDetail(a); } },
      h("span", { class: "ic", "aria-hidden": "true" }, icon("cal", 22)),
      h("span", { class: "grow" }, h("span", { class: "k", text: "Prochain rendez-vous" }), h("b", { text: a.title }), h("span", { class: "s", text: apptWhen(a) + (a.location ? " · " + a.location : "") })));
  }
  // Ce qu'ouvre un toucher : le texte d'une note, la photo d'une couche, la fiche d'une mesure ; rien pour les autres saisies
  function rowOpen(e) {
    if (e.type === "meas") return { label: measName(e.data) + " " + measVal(e.data) + (e.dayOnly ? "" : ", " + hhmm(e.started_at)) + ", ouvrir", fn: function () { sheetMeas(e.data); } };
    if (e.type === "note") return { label: "Lire la note", fn: function () { sheetNoteRead(e); } };
    if (e.type === "diaper" && e.data && e.data.photo && !photoExpired(e)) return { label: "Voir la photo des selles", pic: true, fn: function () { sheetPooRead(e); } };
    return null;
  }
  // Supprimer au clavier ou avec un lecteur d'écran (le glissé ne leur est pas accessible)
  function rowDel(e) { return h("button", { class: "del sr-only", "aria-label": "Supprimer " + label(e), onclick: function () { removeEvent(e); } }, icon("trash", 18)); }
  // Gestes d'une saisie (accueil et onglet Journal) : toucher pour lire, glisser pour supprimer, appui long pour modifier.
  // wrap : la bande qui porte le fond rouge ; absente en lecture seule, où l'on peut seulement lire.
  // hit : ce qui reçoit le doigt, quand c'est plus large que ce qui bouge (saisie logée dans un sommeil)
  function rowGestures(e, item, wrap, openIt, hit) {
    hit = hit || item;
    // Une note se lit en entier en la touchant (lecture seule : le toucher ne modifie rien) ; le bouton masqué « Supprimer » garde son effet
    var moved = false, isDel = function (ev) { return !!ev.target.closest(".del"); };
    if (openIt) {
      hit.addEventListener("click", function (ev) { if (!moved && !isDel(ev)) openIt(); });
      hit.addEventListener("keydown", function (ev) { if ((ev.key === "Enter" || ev.key === " ") && !isDel(ev)) { ev.preventDefault(); openIt(); } });
    }
    if (!wrap) return;
    var x0 = null, y0 = 0, dx = 0, mode = null;
    // Appui long (sans bouger) : modifier la saisie ; le toucher simple et le glissé gardent leur effet
    var lp = null, lpDone = false;
    var lpCancel = function () { clearTimeout(lp); lp = null; item.classList.remove("press"); };
    hit.addEventListener("pointerdown", function (ev) {
      if (ev.button) return; x0 = ev.clientX; y0 = ev.clientY; dx = 0; mode = null; moved = false; lpDone = false;
      lpCancel(); item.classList.add("press");
      lp = setTimeout(function () {
        lp = null; lpDone = true; item.classList.remove("press");
        vib(12);
        track("edit_open", e.type); sheetEdit(e);
      }, 500);
    });
    hit.addEventListener("contextmenu", function (ev) { ev.preventDefault(); if (!lpDone && ev.pointerType !== "touch") { lpCancel(); lpDone = true; sheetEdit(e); } });
    hit.addEventListener("click", function (ev) { if (lpDone) { lpDone = false; if (!isDel(ev)) ev.stopImmediatePropagation(); } }, true);
    hit.addEventListener("pointermove", function (ev) {
      if (x0 == null) return;
      // Ordinateur : bouton relâché sur la fiche ouverte par l'appui long, la ligne ne doit pas suivre la souris ensuite
      if (ev.pointerType === "mouse" && !ev.buttons) { end(); return; }
      var mx = ev.clientX - x0, my = ev.clientY - y0;
      if (!mode) {
        if (Math.abs(mx) > 8 || Math.abs(my) > 8) { moved = true; lpCancel(); }
        if (Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my) * 1.2) { mode = "h"; try { item.setPointerCapture(ev.pointerId); } catch (er) { /* ignore */ } wrap.classList.add("moving"); }
        else if (Math.abs(my) > 8) { x0 = null; return; }
      }
      if (mode === "h") {
        dx = Math.min(0, mx); if (dx < -140) dx = -140 + (dx + 140) * 0.35;
        item.style.transform = "translateX(" + dx + "px)";
        wrap.classList.toggle("armed", dx < -90);
      }
    });
    var end = function () {
      if (mode === "h") {
        wrap.classList.remove("moving");
        if (dx < -90) {
          item.style.transform = "translateX(-105%)";
          wrap.style.height = wrap.offsetHeight + "px"; void wrap.offsetHeight;
          wrap.classList.add("gone");
          setTimeout(function () { removeEvent(e); }, 300);
        } else { item.style.transform = ""; wrap.classList.remove("armed"); }
      }
      x0 = null; mode = null; lpCancel();
    };
    hit.addEventListener("pointerup", end); hit.addEventListener("pointercancel", end);
  }

  /* ---------- Le journal, par périodes d'éveil et de sommeil (maquette 63, retenue par Axel le 25/12) ----------
     Sur l'accueil (les dernières 24 heures) et dans l'onglet Journal, en liste (un jour, avec aussi les mesures, les rendez-vous et « Rien à signaler »). */
  var SLEEP_FULL = 4 * 3600000;   // la bande lilas d'un sommeil est pleine à 4 h
  var AWAKE_MAX = 12 * 3600000;   // au-delà, un sommeil n'a pas été noté : on n'écrit pas « Éveil »
  var BREAST = { left: "sein gauche", right: "sein droit", both: "les 2 seins" };
  // Pictogrammes « couleurs vraies, disque pâle », grille 48 comme les aliments et les signes : [fond du disque, dessin]
  var NAPPY = '<path d="M9 11h30a3 3 0 0 1 3 3v4.7c0 1-.7 1.8-1.7 2-4 .9-6.5 4.1-6.9 8.8C32.9 35.6 29.3 39 24 39s-8.9-3.4-9.4-9.5c-.4-4.7-2.9-7.9-6.9-8.8-1-.2-1.7-1-1.7-2V14a3 3 0 0 1 3-3z" fill="#FFFDF8" stroke="#6FAE9C" stroke-width="2"/><path d="M9 11h30a3 3 0 0 1 3 3v1.7H6V14a3 3 0 0 1 3-3z" fill="#3C8D79"/>';
  var ROW_SVG = {
    sleep: ["#FFFDF8", '<path d="M40 29A16 16 0 0 1 19 8a16 16 0 1 0 21 21z" fill="#5A50A0"/>'],
    drop: ["#F5E4C8", '<path d="M24 6.5c5 7 12 14 12 22a12 12 0 0 1-24 0c0-8 7-15 12-22z" fill="#FFFDF8" stroke="#C49A55" stroke-width="2"/><path d="M18 29a6 6 0 0 0 5.3 6" fill="none" stroke="#DDA258" stroke-width="2.6" stroke-linecap="round"/>'],
    pee: ["#D6ECE4", NAPPY + '<path d="M24 18.7c2.35 3.2 5.05 6 5.05 9.45a5.05 5.05 0 0 1-10.1 0c0-3.45 2.7-6.25 5.05-9.45z" fill="#3C8D79"/>'],
    poo: ["#D6ECE4", NAPPY + '<circle cx="24" cy="26" r="5" fill="#A8661A"/>'],
    both: ["#D6ECE4", NAPPY + '<path d="M20.05 20.7c1.77 2.42 3.81 4.56 3.81 7.16a3.81 3.81 0 0 1-7.62 0c0-2.6 2.04-4.74 3.81-7.16z" fill="#3C8D79"/><circle cx="28.25" cy="27.3" r="3.55" fill="#A8661A"/>'],
    solid: ["#F5E4C8", '<path d="M10.5 24.5c0-6 6-10 13.5-10s13.5 4 13.5 10z" fill="#FFFDF8"/><path d="M6.5 23.5h35c.8 0 1.5.7 1.5 1.5 0 8.7-8 15.5-19 15.5S5 33.7 5 25c0-.8.7-1.5 1.5-1.5z" fill="#C98A3E"/><path d="M31 20l8-12.5" fill="none" stroke="#A8661A" stroke-width="3" stroke-linecap="round"/>'],
    bath: ["#DAE5F2", '<path d="M12.5 24V12.5a4.5 4.5 0 0 1 9 0" fill="none" stroke="#6E97C6" stroke-width="3" stroke-linecap="round"/><path d="M5 24.5A1.5 1.5 0 0 1 6.5 23h35a1.5 1.5 0 0 1 1.5 1.5V27c0 7.5-5.5 13-13 13H18C10.5 40 5 34.5 5 27z" fill="#FFFDF8" stroke="#6E97C6" stroke-width="2"/><circle cx="30" cy="16" r="3" fill="#8FB0D6"/><circle cx="36.5" cy="12" r="2" fill="#8FB0D6"/><path d="M11 29.5c.6 2.8 2.2 4.6 4.5 5.5" fill="none" stroke="#8FB0D6" stroke-width="2.2" stroke-linecap="round"/>'],
    note: ["#ECE6DA", '<path d="M13.5 7H28a3 3 0 0 1 2.1.9l5 5A3 3 0 0 1 36 15v23a3 3 0 0 1-3 3H13.5a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3z" fill="#FFFDF8" stroke="#8E948C" stroke-width="2"/><path d="M17 20h12M17 27h12M17 34h7" fill="none" stroke="#9AA39C" stroke-width="2.5" stroke-linecap="round"/>'],
    cry: ["#F4DDD6", '<path d="M9.5 21.5v5M17 14.5v19M24 9.5v29M31 16.5v15M38.5 21.5v5" fill="none" stroke="#B04A3A" stroke-width="5" stroke-linecap="round"/>'],
    fine: ["#D6ECE4", '<path d="M11.5 25.5l8.5 8.5 16.5-19" fill="none" stroke="#3C8D79" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>'],
    weight: ["#DAE5F2", '<rect x="6" y="8" width="36" height="33" rx="8.5" fill="#FFFDF8" stroke="#6E97C6" stroke-width="2"/><path d="M13 25.5a11 11 0 0 1 22 0 1.5 1.5 0 0 1-1.5 1.5h-19a1.5 1.5 0 0 1-1.5-1.5z" fill="#B9CFE8"/><path d="M24 25.5l5-6.5" fill="none" stroke="#264F80" stroke-width="3" stroke-linecap="round"/>'],
    length: ["#DAE5F2", '<g transform="rotate(-45 24 24)"><rect x="2.5" y="15.5" width="43" height="17" rx="3.5" fill="#F3D6A2" stroke="#C49A55" stroke-width="2"/><path d="M10.5 16.5v5M17.25 16.5v7.5M24 16.5v5M30.75 16.5v7.5M37.5 16.5v5" fill="none" stroke="#A8661A" stroke-width="2.4" stroke-linecap="round"/></g>'],
    appt: ["#FFFDF8", '<rect x="6.5" y="9" width="35" height="32" rx="6.5" fill="#FFFDF8" stroke="#4A7DB5" stroke-width="2.2"/><path d="M13 9h22a6.5 6.5 0 0 1 6.5 6.5V19h-35v-3.5A6.5 6.5 0 0 1 13 9z" fill="#4A7DB5"/><path d="M16 5.5v6M32 5.5v6" fill="none" stroke="#264F80" stroke-width="3.4" stroke-linecap="round"/><circle cx="24" cy="30" r="4.8" fill="#E9B97A"/>'],
    other: ["#ECE6DA", '<path d="M11 24h.01M24 24h.01M37 24h.01" fill="none" stroke="#5E6B63" stroke-width="8" stroke-linecap="round"/>']
  };
  function rowPic(p) {
    var el = h("span", { class: "jl-pic", "aria-hidden": "true", vars: { background: p[0] } });
    // Dessins constants du code (aucune donnée saisie, sauf le niveau du biberon et du thermomètre, calculés) : innerHTML sans risque
    el.innerHTML = '<svg viewBox="0 0 48 48">' + p[1] + "</svg>";
    return el;
  }
  // Tétée : la lettre du sein dans la pastille
  function breastPic(side) {
    if (!BREAST[side]) return ROW_SVG.drop;
    return ["#F5E4C8", '<text x="24" y="24" dy=".355em" text-anchor="middle" font-weight="750" font-size="' + (side === "both" ? 23 : 31) + '" fill="#8A5212">' + (side === "both" ? "GD" : side === "right" ? "D" : "G") + "</text>"];
  }
  // Biberon : le niveau du lait suit la quantité, d'un fond de biberon (30 ml) à plein (150 ml et plus)
  function bottlePic(ml) {
    var q = ml == null || isNaN(ml) ? 0.75 : Math.max(0.18, Math.min(1, (ml - 30) / 120)), y = 43 - q * 19.5;
    var b = Math.max(y, 37), dx = Math.sqrt(42.25 - (b - 37) * (b - 37)), l = (20 - dx).toFixed(2), r = (28 + dx).toFixed(2);
    var milk = "M" + l + " " + y.toFixed(2) + "H" + r + "V" + b.toFixed(2) + "A6.5 6.5 0 0 1 28 43.5H20A6.5 6.5 0 0 1 " + l + " " + b.toFixed(2) + "z";
    return ["#F5E4C8", '<g transform="rotate(12 24 24)"><rect x="13.5" y="19.5" width="21" height="24" rx="6.5" fill="#FFFDF8"/><path d="' + milk + '" fill="#F3D6A2"/>' +
      '<rect x="13.5" y="19.5" width="21" height="24" rx="6.5" fill="none" stroke="#C49A55" stroke-width="2"/><path d="M24 3.5c-2.5 0-4.2 2.4-4.2 5.3V12h8.4V8.8c0-2.9-1.7-5.3-4.2-5.3z" fill="#DDA258"/>' +
      '<rect x="14.5" y="11.5" width="19" height="6" rx="2.6" fill="#A8661A"/><path d="M18.5 27h4M18.5 32h6M18.5 37h4" fill="none" stroke="#A8661A" stroke-width="2" stroke-linecap="round"/></g>'];
  }
  // Thermomètre : il monte avec la température (vide à 35 °C, plein à 40) et passe au rouge à 38, comme la valeur
  function tempPic(m) {
    var q = Math.max(0, Math.min(1, (m.value - 350) / 50)), hot = measHot(m), c = hot ? "#C8503C" : "#4A7DB5";
    return [hot ? "#F4DDD6" : "#DAE5F2", '<g transform="rotate(28 24 24)"><path d="M24 3a5.5 5.5 0 0 1 5.5 5.5v19.3a9.5 9.5 0 1 1-11 0V8.5A5.5 5.5 0 0 1 24 3z" fill="#FFFDF8" stroke="' + (hot ? "#D98B7C" : "#6E97C6") + '" stroke-width="2"/>' +
      '<path d="M24 35V' + (30 - q * 19).toFixed(2) + '" fill="none" stroke="' + c + '" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="35.5" r="6" fill="' + c + '"/></g>'];
  }
  // Tout ce qu'écrit label(), réparti : nom, précisions à côté, quantité ou durée à droite, suite sur la seconde ligne
  function rowText(e) {
    var d = e.data || {}, live = !e.ended_at, t = live ? dur((Date.now() - new Date(e.started_at).getTime()) / 60000) : evDuration(e);
    var r = { name: e.type, more: [], qty: null, time: t, under: [], pic: ROW_SVG.other }, ml = function () { r.qty = d.ml != null ? [String(d.ml), "ml"] : null; };
    switch (e.type) {
      case "feed.breast": r.name = d.side === "both" ? "Les 2 seins" : BREAST[d.side] ? BREAST[d.side].replace("sein", "Sein") : "Tétée"; r.pic = breastPic(d.side); break;
      case "feed.bottle": r.name = "Biberon"; ml(); r.pic = bottlePic(d.ml);
        r.more.push(d.brand ? d.brand.toLowerCase() : d.milk === "breastmilk" ? "lait maternel" : d.milk === "formula" ? "lait infantile" : null); break;
      case "feed.pump": r.name = "Tire-lait"; ml(); r.pic = ROW_SVG.drop; r.more.push(BREAST[d.side]); break;
      case "feed.solid": r.name = "Solide"; r.pic = ROW_SVG.solid; r.more.push((d.foods || []).map(function (x) { return x.name; }).join(", ")); break;
      case "sleep": r.name = "Sommeil"; r.pic = ROW_SVG.sleep; r.more.push(PLACES[d.place]); break;
      case "diaper": r.name = d.pee && d.poo ? "Pipi et selles" : d.poo ? "Selles" : "Pipi"; r.pic = d.pee && d.poo ? ROW_SVG.both : d.poo ? ROW_SVG.poo : ROW_SVG.pee; r.more.push(COLORS[d.color], TEXTURES[d.texture]); break;
      case "bath": r.name = "Bain"; r.pic = ROW_SVG.bath; break;
      case "note": r.name = d.text || "Note"; r.pic = ROW_SVG.note; break;
      case "cry": r.name = "Pleurs"; r.pic = ROW_SVG.cry; break;
      case "meas": r.name = measName(d); r.qty = [measNum(d), measUnit(d)]; r.under.push(METHOD[d.method]); r.pic = d.kind === "temp_dc" ? tempPic(d) : d.kind === "length_mm" ? ROW_SVG.length : ROW_SVG.weight; break;
      case "obs": r.name = signName(d); r.pic = d.sign === "none" ? ROW_SVG.fine : null;
        // « Rien à signaler » : le signe que l'on suivait
        r.more.push(d.sign === "none" && SIGNS[d.of] ? SIGNS[d.of][0].toLowerCase() : null, d.night ? "cette nuit" : null, d.level ? (d.night ? (d.level >= 3 ? "plusieurs" : "1 ou 2") : LEVELS3[d.level]) : null);
        if (d.meal) r.under.push(d.meal.gap + NB + "min après " + d.meal.what.replace(/ de \d\d:\d\d$/, "")); break;
    }
    // En cours : c'est la précision qui compte, les autres (sein du tire-lait) passent sur la seconde ligne
    if (live && e.type !== "sleep") { r.under = r.more.concat(r.under); r.more = ["en cours"]; }
    return r;
  }
  // inside : saisies faites pendant ce sommeil ; sa lune s'ouvre pour les accueillir (maquette 74). lodged : cette saisie est l'une d'elles
  function journalRow(e, canWrite, inside, lodged) {
    // Une mesure se modifie et se supprime dans sa fiche, qu'un toucher ouvre : elle ne se glisse pas
    if (e.type === "meas") canWrite = false;
    var r = rowText(e), o = rowOpen(e), age = freshAge(e.id), live = !e.ended_at, sleep = e.type === "sleep", block = sleep && (!live || inside), vars = {};
    if (age != null) vars["--age"] = -age + "ms";
    if (sleep) vars["--w"] = Math.max(0, Math.min(1, ((live ? Date.now() : new Date(e.ended_at).getTime()) - new Date(e.started_at).getTime()) / SLEEP_FULL)).toFixed(4);
    // La durée va à droite ; si la place est déjà prise (quantité, photo), elle passe devant l'auteur
    if (r.time && !live && (r.qty || (o && o.pic))) r.under.unshift(r.time);
    var more = r.more.filter(Boolean).join(", "), under = r.under.filter(Boolean).join(", "), by = S.profiles[e.created_by] ? "par " + S.profiles[e.created_by] : null;
    var pic = r.pic ? rowPic(r.pic) : signIcon(e.data.sign, 28);
    if (live && !sleep) pic.classList.add("jl-live");
    var item = h("div", { class: "item" + (age != null ? " fresh" : "") + (e.type === "meas" && measHot(e.data) ? " hot" : ""), "data-type": e.type, "data-kind": e.type === "meas" ? e.data.kind : null, vars: vars,
      role: o ? "button" : null, tabindex: o ? "0" : null, "aria-label": o ? o.label : null },
      // Sommeil : le réveil en haut (un point qui clignote s'il est en cours), l'endormissement en bas, comme le reste de la journée.
      // Une saisie logée lui laisse la colonne des heures et écrit la sienne à côté de son nom
      block ? h("span", { class: "jl-hs", "aria-hidden": "true" }, live ? h("i") : h("span", { class: "when", text: hhmm(e.ended_at) }), h("span", { class: "when", text: hhmm(e.started_at) }))
        : lodged ? null : h("span", { class: "when", text: e.dayOnly ? "" : hhmm(e.started_at) }),
      block ? h("span", { class: "sr-only", text: live ? "depuis " + hhmm(e.started_at) : "de " + hhmm(e.started_at) + " à " + hhmm(e.ended_at) }) : null,
      pic,
      h("span", { class: "what" },
        h("span", { class: "jl-1" },
          live && sleep ? h("b", null, r.name, h("span", { class: "long", text: " en cours" }), inside ? null : h("i", { "aria-hidden": "true" })) : h("b", { text: r.name }),
          // « lait » s'efface sur un très petit écran : « maternel » suffit
          more ? h("span", { class: "jl-d", "data-k": e.type + (live ? " en cours" : "") + (lodged ? " logé" : "") }, /^lait /.test(more) ? [h("i", { text: "lait " }), more.slice(5)] : more) : null,
          lodged ? h("span", { class: "jl-t", text: "à " + hhmm(e.started_at) }) : null),
        h("span", { class: "jl-2" }, live && sleep ? h("span", { class: "short", text: "en cours" }) : null, under ? h("span", { text: under }) : null, by ? h("span", { text: by }) : null)),
      o && o.pic ? h("span", { class: "has-pic", "aria-hidden": "true" }, icon("camera", 18))
        : r.qty ? h("span", { class: "jl-v" }, r.qty[0], h("small", { text: NB + r.qty[1] }))
          : r.time ? h("span", { class: "jl-v", text: r.time }) : null,
      inside ? h("div", { class: "jl-o", "data-id": e.id }, inside.map(function (x, i) { var row = journalRow(x, canWrite, null, true); row.style.setProperty("--i", i); return row; })) : null,
      canWrite ? rowDel(e) : null);
    var red = canWrite ? h("div", { class: "swipe-bg", "aria-hidden": "true" }, icon("trash", 22)) : null;
    var box = h("div", { class: "jl-r" + (block ? " jl-s" : sleep ? " jl-on" : "") + (inside ? " jl-g" + (live ? " cur" : "") : "") + (canWrite ? " swipe" : "") }, lodged ? h("div", { class: "jl-c" }, red, item) : [red, item]);
    rowGestures(e, item, canWrite ? box : null, o && o.fn, lodged ? box : null);
    // Le geste fait sur une saisie logée est pour elle, pas pour le sommeil qui la porte
    if (lodged) ["pointerdown", "contextmenu", "click", "keydown"].forEach(function (n) { box.addEventListener(n, function (ev) { ev.stopPropagation(); }); });
    return box;
  }
  // Rendez-vous du jour (onglet Journal) : une bande bleue, sur les mêmes colonnes que les saisies
  function apptBand(a) {
    return h("div", { class: "jl-r jl-a" }, h("button", { type: "button", class: "item", "data-type": "appt", onclick: function () { sheetApptDetail(a); } },
      h("span", { class: "when", text: hhmm(a.starts_at) }), rowPic(ROW_SVG.appt),
      h("span", { class: "what" }, h("span", { class: "jl-1" }, h("b", { text: a.title })),
        // La sorte de rendez-vous, si le titre ne la dit pas déjà
        h("span", { class: "jl-2" }, [KIND_LBL[a.kind] !== a.title ? KIND_LBL[a.kind] : null, a.location].filter(Boolean).map(function (t) { return h("span", { text: t }); })))));
  }
  // Une mesure, sous la forme d'une saisie. Poids ou taille notés après coup : on en sait le jour, pas l'heure (dayField enregistre midi pile)
  function measEvent(m) {
    var t = new Date(m.measured_at);
    return { id: m.id, type: "meas", started_at: m.measured_at, ended_at: m.measured_at, created_by: m.created_by, data: m, dayOnly: m.kind !== "temp_dc" && t.getTime() === new Date(t).setHours(12, 0, 0, 0) };
  }
  // Les saisies d'une période, et les sommeils à cheval sur ses bords : entiers, avec ce qu'on y a noté. Un sommeil oublié en cours depuis plus
  // de 24 h ne ramène que lui-même. from : d'autres lignes que les saisies (mesures)
  function rowsIn(a, b, from) {
    var ms = function (d) { return new Date(d).getTime(); }, minute = function (t) { return Math.floor(t / 60000); }, nights = [];
    var over = S.events.filter(function (s) {
      if (s.type !== "sleep") return false;
      var t = ms(s.started_at), end = s.ended_at ? ms(s.ended_at) : Date.now();
      if (t >= b || end <= a) return false;
      if ((t < a || end > b) && end - t <= DAY_MS) nights.push([minute(t), minute(end)]);
      return true;
    });
    return (from || S.events).filter(function (e) {
      var t = ms(e.started_at), m = minute(t);
      return (t >= a && t < b) || over.indexOf(e) >= 0 || nights.some(function (n) { return n[0] < m && m < n[1]; });
    });
  }
  // Dernier affichage de chaque liste (accueil, jour de l'onglet Journal), pour animer ce qui a changé : par sommeil, le nombre de saisies logées,
  // l'ouverture de sa lune (depuis quand, sur quelle largeur) ; et ces saisies : si leur sommeil disparaît, elles redeviennent des lignes, en fondu
  var JLAST = {};
  // day : début du jour affiché par l'onglet Journal ; absent sur l'accueil, qui remonte à la veille
  function journalList(recent, canWrite, day) {
    var slot = day == null ? "accueil" : "jour", prev = JLAST[slot], now = Date.now();
    if (!prev || prev.day !== day) prev = { moons: {}, lodged: {}, enter: 0 };
    // Redessinée pendant son arrivée à l'écran (les mesures viennent d'être lues), elle reprend le mouvement où il en était
    var enter = ENTER ? now : now - prev.enter < 1300 ? prev.enter : 0;
    var list = h("div", { class: "list jl" + (enter ? " enter" : ""), vars: enter ? { "--in": enter - now + "ms" } : null });
    var is = list.jl = JLAST[slot] = { day: day, moons: {}, lodged: {}, enter: enter };
    var ms = function (d) { return new Date(d).getTime(); }, minute = function (d) { return Math.floor(ms(d) / 60000); };
    // De la plus récente à la plus ancienne ; à la même minute, l'endormissement passe après l'autre saisie
    var down = function (a, b) { return minute(b.started_at) - minute(a.started_at) || (b.type === "sleep") - (a.type === "sleep") || ms(b.started_at) - ms(a.started_at); };
    // Les durées d'éveil se calculent sur tous les sommeils chargés (des mois, parfois : dates lues une seule fois), pas seulement sur ceux qu'on affiche
    var sleeps = S.events.filter(function (e) { return e.type === "sleep"; }).map(function (e) { return { e: e, a: minute(e.started_at), b: e.ended_at ? minute(e.ended_at) : Infinity, end: ms(e.ended_at) }; })
      .sort(function (x, y) { return y.a - x.a || down(x.e, y.e); });
    var sleepAt = function (t) { return (sleeps.find(function (s) { return s.a < t && t < s.b; }) || {}).e; };
    // Une saisie faite pendant un sommeil, fini ou en cours, se loge dans son bloc
    var shown = [], inside = {};
    recent.forEach(function (e) {
      var s = e.type === "sleep" ? e : sleepAt(minute(e.started_at));
      if (s && s !== e) { (inside[s.id] = inside[s.id] || []).push(e); is.lodged[e.id] = true; }
      if (shown.indexOf(s || e) < 0) shown.push(s || e);
    });
    shown.sort(down);
    // Accueil : ce qui s'est terminé avant minuit vient sous « Hier », puisque les heures se répètent
    var last = null, midnight = day == null ? startOfDay(now).getTime() : null;
    shown.forEach(function (e) {
      if (midnight && (e.type === "sleep" ? ms(e.ended_at || now) : ms(e.started_at)) < midnight) { midnight = null; list.append(h("div", { class: "jl-day eyebrow", text: "Hier" })); }
      if (e.type === "sleep") {
        last = null;
        var rows = inside[e.id], box = journalRow(e, canWrite, rows && rows.sort(down)), was = prev.moons[e.id];
        var m = is.moons[e.id] = { n: rows ? rows.length : 0, t: 0 };
        if (rows) box.style.setProperty("--n", m.n);
        // La lune s'ouvre si ce sommeil était affiché sans saisie ; redessinée en plein mouvement, elle le reprend où il en était
        if (rows && was) { m.t = was.n ? was.t : now; if (was.n) { m.r = was.r; m.r0 = was.r0; m.rt = was.rt; } }
        if (!ENTER && now - m.t < 1000) { box.classList.add("open"); box.style.setProperty("--open", m.t - now + "ms"); }
        list.append(box); return;
      }
      var t = minute(e.started_at), before = sleeps.filter(function (x) { return x.a < t; }), next = sleeps[sleeps.length - before.length - 1], key = before.length;
      if (key !== last) {
        last = key;
        // Réveil précédent (le même que la tuile « éveillé depuis » pour l'éveil en cours) ; inconnu : on part de la première saisie affichée
        var wake = before.length ? (next ? Math.max.apply(null, before.map(function (x) { return x.end; })) : before[0].end) : null;
        var from = wake != null ? wake : ms(shown[shown.length - 1].started_at);
        // Éveil terminé : l'écart entre les deux heures qu'on lit ; en cours : la même durée que la tuile « éveillé depuis »
        var len = next ? (next.a - minute(from)) * 60000 : Date.now() - from;
        if (sleeps.length && len > 0 && len <= AWAKE_MAX) list.append(h("div", { class: "jl-h" }, h("b", { text: next ? "Éveil" : "Éveil en cours" }), wake != null ? h("span", { text: dur(len / 60000) }) : null));
      }
      var row = journalRow(e, canWrite); if (prev.lodged[e.id]) row.classList.add("jl-in");
      list.append(row);
    });
    // Au premier affichage (avant que l'écran ne se dessine), puis quand la police arrive ; ensuite, à chaque changement de taille
    var fit = function () { journalFit(list); if (document.fonts && document.fonts.status === "loading") document.fonts.ready.then(function () { journalFit(list); }); };
    if (window.ResizeObserver) { var ro = new ResizeObserver(function () { ro.disconnect(); fit(); }); ro.observe(list); } else requestAnimationFrame(fit);
    return list;
  }
  window.addEventListener("resize", function () { document.querySelectorAll(".jl").forEach(journalFit); });
  // Une précision qui ne tient pas à côté du nom (petit écran, marque de lait longue) descend sur la seconde ligne au lieu d'être coupée.
  // Les saisies d'une même sorte bougent ensemble : leurs précisions restent alignées d'une ligne à l'autre
  function journalFit(list) {
    if (!list.offsetWidth || !list.jl) return;   // plus à l'écran, ou rendez-vous au-dessus de la liste : rien à ajuster
    var low = {}, each = function (sel, fn) { return Array.prototype.map.call(list.querySelectorAll(sel), fn); }, right = function (el) { return el.getBoundingClientRect().right; };
    var line = function (el) { var w = el.closest(".what"); return { el: el, one: w.firstChild, two: w.lastChild, hour: w.querySelector(".jl-t"), k: el.getAttribute("data-k") }; };
    var over = function (x) { return right(x.one.lastChild) > right(x.one) + 0.5; }, all = each(".jl-d", line), hours = each(".jl-t", line), opens = each(".jl-o", function (o) { return o; });
    opens.forEach(function (o) { o.style.removeProperty("--r"); });
    hours.forEach(function (x) { if (x.el.parentNode !== x.one) x.one.append(x.el); });
    all.forEach(function (x) { if (x.el.parentNode !== x.one) x.one.insertBefore(x.el, x.hour); });
    all.forEach(function (x) { if (over(x)) low[x.k] = true; });
    all.forEach(function (x) { if (low[x.k]) x.two.prepend(x.el); });
    // Saisie logée dans un sommeil : si son nom prend toute la ligne, son heure ouvre la seconde
    hours.filter(over).forEach(function (x) { x.two.prepend(x.el); });
    // Ouverture de la lune : la largeur de la plus longue saisie logée, ou tout le bloc si l'une d'elles a une quantité ou une durée à droite.
    // Mesures ramenées à la taille réelle du bloc, qui peut être en train d'arriver à l'écran
    opens.map(function (o) {
      var b = o.getBoundingClientRect(), full = o.offsetWidth - 3, w = 0;
      Array.prototype.forEach.call(o.querySelectorAll(".jl-1 > *, .jl-2 > *"), function (el) { w = Math.max(w, right(el) - b.left); });
      w = Math.ceil(w * o.offsetWidth / b.width) + 14;
      return o.querySelector(".jl-v, .has-pic") || w > full - 8 ? full : w;
    }).forEach(function (w, i) {
      var o = opens[i], m = list.jl.moons[o.getAttribute("data-id")] || {}, now = Date.now(), top = Math.max(35, o.parentNode.querySelector(".what").offsetHeight + 3);
      // D'un affichage à l'autre, elle glisse vers sa nouvelle largeur
      if (m.r && m.r !== w) { m.r0 = m.r; m.rt = now; }
      m.r = w;
      if (now - m.rt < 400 && !o.classList.contains("slide")) { o.classList.add("slide"); o.style.setProperty("--r0", m.r0 + "px"); o.style.setProperty("--slide", m.rt - now + "ms"); }
      o.classList.toggle("full", w === o.offsetWidth - 3);
      o.style.setProperty("--r", w + "px");
      // Nom du sommeil sur trois lignes (petit écran) : la première ligne du bloc grandit d'autant. --h : la hauteur du bloc, pour le déplier et le replier
      o.parentNode.style.setProperty("--top", top + "px");
      o.parentNode.parentNode.style.setProperty("--h", top + o.offsetHeight + 3 + "px");
    });
  }

  /* ---------- Barre du bas : onglets et bouton central qui éclot ---------- */
  var tabInd = { x: null };
  function slideInd(ind, from, to, elapsed) {
    if (!ind.animate) return;
    try {
      ind.animate([{ translate: from + "px 0" }, { translate: to + "px 0" }], { duration: 450, easing: "cubic-bezier(.34,1.45,.64,1)" }).currentTime = elapsed;
      if (elapsed < 380) ind.animate([{ scale: "1 1" }, { scale: "2.2 1", offset: 0.5 }, { scale: "1 1" }], { duration: 380, easing: "ease" }).currentTime = elapsed;
    } catch (e) {}
  }
  function dock(active, canWrite) {
    var tab = function (href, ic, txt, key) {
      return h("a", { href: href, "aria-current": active === key ? "page" : null, "data-tab": key }, icon(ic, 22), h("span", { text: txt }));
    };
    if (!PEEK) fabSync(true, canWrite);
    // L'indicateur naît déjà à sa dernière place : pas de glissement depuis la gauche à chaque nouvel affichage
    var ind = h("span", { class: "tab-ind" + (tabInd.x != null ? " on" : ""), "aria-hidden": "true" });
    if (tabInd.x != null) ind.style.translate = tabInd.x + "px 0";
    var nav = h("nav", { class: "dock" + (canWrite ? " has-fab" : ""), "aria-label": "Navigation principale" },
      tab("#/", "home", "Aujourd'hui", "home"), tab("#/journal", "list", "Journal", "journal"),
      canWrite ? h("span", { class: "fab-gap", "aria-hidden": "true" }) : null,
      tab("#/tendances", "chart", "Tendances", "tendances"), tab("#/famille", "family", "Famille", "famille"), ind);
    if (!PEEK) requestAnimationFrame(function () {
      var a = nav.querySelector('[data-tab="' + active + '"]'); if (!a || !nav.isConnected) return;
      var x = a.offsetLeft + a.offsetWidth / 2 - 10, A = tabInd.anim, now = Date.now();
      // translate et non transform : l'étirement (scale) ne multiplie plus la position, l'indicateur ne sort plus de l'écran.
      // Si l'écran se redessine pendant le glissement (chargement du Journal…), l'animation reprend où elle en était.
      if (A && A.to === x && now - A.t < 450) slideInd(ind, A.from, x, now - A.t);
      else if (tabInd.x != null && tabInd.x !== x) { tabInd.anim = { from: tabInd.x, to: x, t: now }; slideInd(ind, tabInd.x, x, 0); }
      ind.style.transition = "none"; ind.style.translate = x + "px 0"; ind.classList.add("on");
      tabInd.x = x;
    });
    return h("div", { class: "dock-wrap" }, nav);
  }

  // Bulles : libellé, couleur, icône (ou lettre), diamètre
  var BUB = {
    repas: ["Repas", "repas", "bottle", 60], sommeil: ["Sommeil", "sommeil", "moon", 60], couche: ["Couche", "couche", "diaper", 60],
    plus: ["Plus", "neutre", "dots", 60],
    g: ["Sein gauche", "repas", "G", 78], d: ["Sein droit", "repas", "D", 78], biberon: ["Biberon", "repas", "bottle", 58], tirelait: ["Tire-lait", "repas", "drop", 58], solide: ["Solide", "repas", "spoon", 58],
    pipi: ["Pipi", "couche", "drop", 64], deux: ["Les deux", "couche", "diaper", 64], selles: ["Selles", "couche", "diaper", 64],
    bain: ["Bain", "sante", "bath", 56], temp: ["Température", "sante", "temp", 56], poids: ["Poids, taille", "sante", "scale", 56], note: ["Note ou signe", "neutre", "note", 56], sons: ["Sons", "sommeil", "music", 56]
  };
  function arc(ids) {
    var o = {}, n = ids.length;
    ids.forEach(function (id, i) { var a = (155 - 130 * i / (n - 1)) * Math.PI / 180; o[id] = [Math.round(135 * Math.cos(a)), Math.round(-150 * Math.sin(a))]; });
    return o;
  }
  var LEVELS = {
    root: arc(["repas", "sommeil", "couche", "plus"]),
    repas: { g: [-92, -112], d: [92, -112], biberon: [-46, -218], tirelait: [46, -218] },
    // Avec les repas solides (dès 4 mois) : cinq bulles en éventail
    repas5: { g: [-112, -70], d: [-84, -178], biberon: [6, -228], solide: [92, -166], tirelait: [114, -62] },
    couche: { pipi: [-104, -96], deux: [0, -168], selles: [104, -96] },
    // Écartées en hauteur : les libellés (« Température », « Note ou signe ») ne touchent plus les bulles voisines
    plus: { bain: [-128, -64], temp: [-90, -172], poids: [0, -222], note: [90, -172], sons: [128, -64] }
  };
  var QUESTION = { root: "Que se passe-t-il ?", repas: "Quel repas ?", couche: "Quelle couche ?", plus: "Autre saisie" };
  var fab = { el: null, level: null, canWrite: false, bubbles: {}, pills: {} };

  function suggestedSide() {
    var kid = !forAll() && S.child ? S.child.id : null;
    var last = null;
    S.events.forEach(function (e) { if (e.type === "feed.breast" && (!kid || e.child_id === kid) && (!last || new Date(e.started_at) > new Date(last.started_at))) last = e; });
    return last ? (last.data.side === "left" ? "right" : last.data.side === "right" ? "left" : null) : null;
  }
  function runningOf(type) { return running().find(function (e) { return e.type === type; }); }
  function stopWithToast(ev) {
    stopEvent(ev).then(function (x) { if (!x) return; if (x.forgot) forgotToast(x); else toast(label(x) + " · " + dur((new Date(x.ended_at) - new Date(x.started_at)) / 60000)); });
  }
  function fabAction(id) {
    var go = function (l) { fabLevel(l); };
    var then = function (fn) { fabLevel(null); fn(); };
    track("fab", id);
    switch (id) {
      case "repas": case "couche": case "plus": go(id); return;
      case "sommeil": then(async function () {
        var c = runningOf("sleep"); if (c) { stopWithToast(c); return; }
        var ev = await logEvent("sleep", {}, { running: true }); var s2 = lsGet("gloups.sndSleep");
        if (ev && s2 && s2 !== "none") sndPlay(s2, sndMinutes(), ev.id);
      }); return;
      case "g": then(function () { dockBreast("left"); }); return;
      case "d": then(function () { dockBreast("right"); }); return;
      case "biberon": then(sheetBottle); return;
      case "tirelait": then(sheetPump); return;
      case "solide": then(function () { if (divOn(S.child)) sheetSolid(); else sheetDivEarly(); }); return;
      case "pipi": then(function () { logEvent("diaper", { pee: true, poo: false }); }); return;
      case "selles": then(function () { sheetPoo(false); }); return;
      case "deux": then(function () { sheetPoo(true); }); return;
      case "bain": then(function () { logEvent("bath", {}); }); return;
      case "temp": then(sheetTemp); return;
      case "poids": then(function () { sheetGrowth(); }); return;
      case "note": then(function () { sheetObs(); }); return;
      case "sons": then(function () { sheetSounds(); }); return;
    }
  }
  function fabBuild() {
    var bd = h("div", { class: "fab-bd", onclick: function () { fabLevel(null); } });
    var q = h("div", { class: "fab-q", "aria-hidden": "true" });
    var layer = h("div", { class: "fab-bubbles" });
    Object.keys(BUB).forEach(function (id) {
      var b = BUB[id];
      var disc = h("span", { class: "disc" }, b[2].length === 1 ? h("b", { text: b[2] }) : icon(b[2], b[3] > 60 ? 26 : 24),
        id === "g" || id === "d" ? h("span", { class: "sug", text: "suggéré" }) : null);
      var lbl = h("span", { class: "lbl", text: b[0] });
      var lp = null, lpDone = false;
      var btn = h("button", { class: "bub c-" + b[1], "data-b": id, tabindex: "-1", "aria-hidden": "true", vars: { "--d": b[3] + "px" }, onclick: function () { if (lpDone) { lpDone = false; return; } fabAction(id); } }, disc, lbl);
      // Appui long : noter après coup (le tap reste instantané)
      if (AFTER[id]) {
        var cancel = function () { clearTimeout(lp); lp = null; };
        var lx = 0, ly = 0;
        btn.addEventListener("pointermove", function (e) { if (lp && Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly) > 12) cancel(); });
        btn.addEventListener("pointerdown", function (e) { lx = e.clientX; ly = e.clientY; lpDone = false; cancel(); lp = setTimeout(function () {
          lpDone = true; lp = null; vib(12);
          lsSet("gloups.lpUsed", "1"); track("fab", "apres_" + id); fabLevel(null); sheetAfter(id);
        }, 450); });
        ["pointerup", "pointerleave", "pointercancel"].forEach(function (n) { btn.addEventListener(n, cancel); });
        btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
      }
      fab.bubbles[id] = { btn: btn, lbl: lbl };
      layer.append(btn);
    });
    var btn = h("button", { class: "fab", "aria-label": "Nouvelle saisie", "aria-expanded": "false", onclick: function () { fabLevel(fab.level === "root" ? null : "root"); } }, h("span", { class: "rot" }, icon("plus", 30)));
    var pills = h("div", { class: "pills", role: "group", "aria-label": "Activités en cours" });
    var who = h("div", { class: "fab-who" });
    fab.el = h("div", { class: "fab-root" }, pills, bd, who, q, layer, btn);
    fab.parts = { bd: bd, q: q, btn: btn, pills: pills, who: who };
    document.body.append(fab.el);
  }
  function fabLevel(l) {
    if (!fab.el) return;
    if (l && !fab.canWrite) l = null;
    fab.level = l;
    var soon = l === "repas" ? divSoon(S.child) : null;
    var cur = l ? LEVELS[l === "repas" && (soon || divOn(S.child)) ? "repas5" : l] : {}, keys = Object.keys(cur);
    // Bulle « Solide » en pointillés dans les 2 semaines avant les 4 mois
    var sol = fab.bubbles.solide;
    if (sol) {
      sol.btn.classList.toggle("soon", !!soon);
      var tag = sol.btn.querySelector(".sug");
      if (soon) { if (!tag) { tag = h("span", { class: "sug" }); sol.btn.querySelector(".disc").append(tag); } tag.textContent = "dans " + soon + NB + "j"; }
      else if (tag) tag.remove();
    }
    var k = Math.min(1, Math.max(0.72, (window.innerWidth / 2 - 52) / 135));
    var sug = suggestedSide(), sleeping = runningOf("sleep");
    fab.bubbles.sommeil.lbl.textContent = sleeping ? "Réveil" : "Sommeil";
    Object.keys(fab.bubbles).forEach(function (id) {
      var b = fab.bubbles[id], p = cur[id], on = !!p;
      b.btn.style.setProperty("--x", (on ? p[0] * k : 0) + "px");
      b.btn.style.setProperty("--y", (on ? p[1] : 24) + "px");
      b.btn.style.setProperty("--dl", (on ? keys.indexOf(id) * 40 : 0) + "ms");
      b.btn.classList.toggle("on", on);
      b.btn.classList.toggle("is-sug", (id === "g" && sug === "left") || (id === "d" && sug === "right"));
      b.btn.tabIndex = on ? 0 : -1;
      b.btn.setAttribute("aria-hidden", on ? "false" : "true");
    });
    fill(fab.parts.q, l ? QUESTION[l] : "", l && l !== "plus" && !lsGet("gloups.lpUsed") ? h("span", { class: "fab-hint", text: "Appui long sur une bulle : noter après coup" }) : "");
    if (l && twinMode()) fill(fab.parts.who, forPicker(function () { if (fab.level) fabLevel(fab.level); })); else if (!l) fab.parts.who.replaceChildren();
    fab.el.classList.toggle("has-who", !!l && twinMode());
    fab.el.classList.toggle("open", !!l);
    document.documentElement.classList.toggle("fab-open", !!l);
    fab.parts.btn.setAttribute("aria-expanded", l ? "true" : "false");
    fab.parts.btn.setAttribute("aria-label", !l ? "Nouvelle saisie" : l === "root" ? "Fermer" : "Retour");
    if (l && KBD_NAV) { var first = fab.bubbles[keys[0]]; if (first) setTimeout(function () { if (fab.level === l) first.btn.focus({ preventScroll: true }); }, 60); }
  }
  // Appelé à chaque rendu : visibilité du bouton, pilules des activités en cours
  function fabSync(visible, canWrite) {
    if (!fab.el) fabBuild();
    fab.stale = false;
    fab.canWrite = !!canWrite;
    fab.el.classList.toggle("shown", !!visible);
    fab.el.classList.toggle("can-write", !!(visible && canWrite));
    if (!visible || !canWrite) { if (fab.level) fabLevel(null); }
    else if (fab.level) fabLevel(fab.level);
    var live = visible ? running().slice(0, 2) : [];
    var ids = live.map(function (e) { return e.id; });
    Object.keys(fab.pills).forEach(function (id) {
      if (ids.indexOf(id) >= 0) return;
      var el = fab.pills[id]; delete fab.pills[id];
      el.classList.add("out");
      setTimeout(function () { el.remove(); }, 260);
    });
    live.forEach(function (ev) {
      var el = pill(ev, canWrite);
      if (fab.pills[ev.id]) fab.pills[ev.id].replaceWith(el); else el.classList.add("in");
      fab.pills[ev.id] = el;
      fab.parts.pills.append(el);
    });
    document.documentElement.style.setProperty("--pills-h", (live.length * 72) + "px");
    sndRender();
    if (visible && canWrite) setTimeout(autoCloseBreast, 0);
  }
  var pillHintShown = false;
  function pill(ev, canWrite) {
    var acts = h("div", { class: "acts" });
    if (canWrite) {
      if (ev.type === "feed.breast" && ev.data.side !== "both") acts.append(h("button", { class: "swap", "aria-label": "Changer de côté", onclick: async function () {
        var stopped = await stopEvent(ev); if (!stopped) return;
        await logEvent("feed.breast", { side: ev.data.side === "left" ? "right" : "left" }, { running: true });
      } }, icon("swap", 18), h("span", { text: "Côté" })));
      if (ev.type === "sleep" && !(SND.id && SND.linked === ev.id)) acts.append(h("button", { class: "swap", "aria-label": "Lancer un son", onclick: function () { sheetSleep(); } }, icon("music", 18), h("span", { text: "Son" })));
      acts.append(h("button", { class: "stop", onclick: function () { stopWithToast(ev); }, text: ev.type === "sleep" ? "Réveil" : "Terminer" }));
    }
    var tEl = h("span", { class: "t", text: label(ev) + " · depuis " + hhmm(ev.started_at) });
    var tm = h("span", { class: "time", "data-start": ev.started_at, text: clock((Date.now() - new Date(ev.started_at)) / 1000) });
    var txt = h("div", { class: "txt" }, tEl, tm);
    var el = h("div", { class: "pill", "data-id": ev.id }, h("span", { class: "breath", "aria-hidden": "true" }), txt, acts);
    if (ALARM && canWrite && ev.type === "sleep") ALARM.pill(el);
    // Tant que le geste n'a jamais servi : la pastille esquisse le mouvement et une bulle l'explique (3 fois au plus, v0.18.2)
    if (canWrite && !TOUR.on && !(ALARM && ev.type === "sleep" && ALARM.asks()) && !lsGet("gloups.pillDragUsed") && !pillHintShown && +(lsGet("gloups.pillHint") || 0) < 3 && !fab.pills[ev.id]) {
      pillHintShown = true; lsSet("gloups.pillHint", String(+(lsGet("gloups.pillHint") || 0) + 1));
      el.classList.add("hint-drag");
      setTimeout(function () { toast("Glissez la pastille vers la gauche ou la droite pour corriger l'heure de début"); }, 900);
    }
    // Lancé trop tard (ou trop tôt) : glisser la pastille décale le début, minute par minute
    if (canWrite) {
      var px = null, shift = 0, s0 = new Date(ev.started_at).getTime();
      var floor = S.events.filter(function (e) { return e.type === ev.type && e.id !== ev.id && e.ended_at && new Date(e.ended_at).getTime() <= s0; })
        .reduce(function (m, e) { return Math.max(m, new Date(e.ended_at).getTime()); }, s0 - 6 * 3600000);
      var lim = function (m) { return Math.max(Math.round((floor - s0) / 60000), Math.min(m, Math.floor((Date.now() - s0) / 60000) - 1)); };
      var on = false;
      txt.addEventListener("pointerdown", function (e) { px = e.clientX; shift = 0; on = false; try { txt.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } });
      txt.addEventListener("pointermove", function (e) {
        if (px == null) return;
        // Moins sensible (v0.18.2) : 10 px de glissé par minute, le geste ne démarre qu'après 16 px
        if (!on) { if (Math.abs(e.clientX - px) < 16) return; on = true; px = e.clientX; el.classList.add("drag"); }
        var dx = e.clientX - px; shift = lim(Math.round(dx / 10));
        el.style.transform = "translateX(" + Math.max(-40, Math.min(40, dx * 0.15)) + "px)";
        var st = s0 + shift * 60000;
        tEl.textContent = (ev.type === "sleep" ? "Endormi à " : "Début à ") + hhmm(new Date(st)) + (shift ? " · " + (shift < 0 ? "−" : "+") + Math.abs(shift) + NB + "min" : "");
        tm.dataset.start = new Date(st).toISOString(); tm.textContent = clock((Date.now() - st) / 1000);
      });
      var done = async function () {
        if (px == null) return;
        px = null; el.classList.remove("drag"); el.style.transform = "";
        if (!on || !shift) { on = false; return; }
        on = false; lsSet("gloups.pillDragUsed", "1");
        var iso = new Date(s0 + shift * 60000).toISOString(), old = ev.started_at;
        var q = sb.from("events").update({ started_at: iso });
        var r = ev.data && ev.data.twin_group ? await q.eq("family_id", S.family.id).eq("data->>twin_group", ev.data.twin_group).is("ended_at", null).select()
          : await q.eq("id", ev.id).select();
        if (r.error) { toast(errMsg(r.error), { error: true }); route(); return; }
        (r.data || []).forEach(replaceEvent); route();
        toast((ev.type === "sleep" ? "Endormi à " : "Début à ") + hhmm(new Date(iso)), { action: { label: "Annuler", fn: async function () {
          var r2 = await sb.from("events").update({ started_at: old }).eq("id", ev.id).select(); if (!r2.error) { (r2.data || []).forEach(replaceEvent); route(); }
        } } });
      };
      txt.addEventListener("pointerup", done); txt.addEventListener("pointercancel", done);
    }
    return el;
  }

  // Vignette ronde de l'enfant : sa photo (réduite, privée à la famille) ou son initiale, entourée de sa couleur (v0.17.0)
  function childAvatar(c, size) {
    size = size || 40;
    var inner = c.photo ? h("img", { src: c.photo, alt: "", width: size, height: size, decoding: "async" })
      : h("span", { class: "cav-ini", vars: { "font-size": Math.round(size * 0.44) + "px" }, text: initials(c.first_name).slice(0, 1) });
    return h("span", { class: "cav" + (c.photo ? " has-photo" : ""), "aria-hidden": "true", vars: { "--child": c.color || "#2B7262", "--s": size + "px" }, title: c.first_name }, inner);
  }
  function childSwitcher() {
    var isParent = S.role === "parent";
    openSheet("Quel enfant ?", h("div", { class: "stack", vars: { gap: "8px" } }, S.children.map(function (c) {
      var on = S.child && S.child.id === c.id;
      return h("div", { class: "kid-row" + (on ? " on" : ""), vars: { "--child": c.color } },
        h("button", { class: "kid-pick", "aria-pressed": on ? "true" : "false", onclick: async function () { closeSheet(); if (on) return; S.child = c; MEAS = null; lsSet("gloups.child", c.id); await loadEvents(); route(); } },
          childAvatar(c, 40), h("span", { class: "grow" }, h("b", { text: c.first_name }), h("span", { class: "small muted", text: c.photo || !isParent ? ageLabel(c) : "pas encore de photo" }))),
        isParent ? h("button", { class: "kid-edit", onclick: function () { sheetChild(c); }, text: c.photo ? "Modifier" : "Ajouter" }) : null);
    })));
  }
  function applyChild(row) {
    S.children = S.children.map(function (x) { return x.id === row.id ? row : x; });
    if (S.child && S.child.id === row.id) S.child = row;
  }
  // Fiche de l'enfant : photo, prénom, date de naissance, fille ou garçon, couleur (parents seulement)
  function sheetChild(c) {
    var photo = c.photo || null, color = c.color || CHILD_COLORS[0][0], busy = false;
    var pic = h("button", { type: "button", class: "kid-photo", "aria-label": photo ? "Changer la photo" : "Ajouter une photo", onclick: function () { pickFile(false); } });
    var del = h("button", { type: "button", class: "btn ghost small", onclick: function () { photo = null; drawPic(); }, text: "Retirer la photo" });
    function drawPic() {
      pic.style.setProperty("--child", color);
      fill(pic, photo ? h("img", { src: photo, alt: "" }) : h("span", { class: "kid-photo-add" }, icon("camera", 34), h("span", { text: "Ajouter une photo" })));
      pic.classList.toggle("has-photo", !!photo);
      pic.setAttribute("aria-label", photo ? "Changer la photo" : "Ajouter une photo");
      del.hidden = !photo;
    }
    function pickFile(camera) {
      var inp = h("input", { type: "file", accept: "image/*", hidden: true });
      if (camera) inp.setAttribute("capture", "environment");
      inp.addEventListener("change", function () {
        var f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
        var rd = new FileReader();
        rd.onload = function () { cropPhoto(rd.result, function (url) { photo = url; drawPic(); }); };
        rd.onerror = function () { toast("Photo illisible", { error: true }); };
        rd.readAsDataURL(f);
      });
      document.body.append(inp); inp.click();
    }
    var name = h("input", { class: "input", value: c.first_name, maxlength: "40", autocomplete: "off", "aria-label": "Prénom" });
    var born = h("input", { class: "input", type: "date", value: c.birth_date || "", max: new Date(Date.now() + 86400000).toISOString().slice(0, 10), "aria-label": "Date de naissance" });
    var colors = h("div", { class: "colors", role: "group", "aria-label": "Couleur" });
    function drawColors() {
      fill(colors, CHILD_COLORS.map(function (x) {
        return h("button", { type: "button", "aria-pressed": color === x[0] ? "true" : "false", "aria-label": x[1], vars: { "--c": x[0] }, onclick: function () { color = x[0]; drawColors(); drawPic(); } });
      }));
    }
    var sex = c.sex || null, sexes = h("div", { class: "seg", role: "group", "aria-label": "Fille ou garçon" });
    function drawSex() {
      fill(sexes, [["f", "Fille"], ["m", "Garçon"]].map(function (x) {
        return h("button", { type: "button", "aria-pressed": sex === x[0] ? "true" : "false", onclick: function () { sex = sex === x[0] ? null : x[0]; drawSex(); }, text: x[1] });
      }));
    }
    drawPic(); drawColors(); drawSex();
    var save = h("button", { class: "btn primary full", onclick: async function () {
      if (busy) return;
      var nm = name.value.trim(); if (!nm) { name.focus(); return; }
      var patch = { first_name: nm, birth_date: born.value || null, color: color, sex: sex };
      if (born.value) patch.due_date = null;
      if (photo !== (c.photo || null)) { patch.photo = photo; patch.photo_at = photo ? new Date().toISOString() : null; }
      busy = true; save.disabled = true;
      var r = await sb.from("children").update(patch).eq("id", c.id).select().single();
      busy = false; save.disabled = false;
      if (r.error) { toast(errMsg(r.error), { error: true }); return; }
      applyChild(r.data); MEAS = null; closeSheet(); route();
      if ("photo" in patch) track("action", patch.photo ? "photo_enfant" : "photo_enfant_retiree");
      toast(nm + " : modifié");
    }, text: "Enregistrer" });
    openSheet(c.first_name, h("div", { class: "stack kid-sheet" },
      h("div", { class: "kid-photo-wrap" }, pic),
      h("div", { class: "big2" },
        h("button", { type: "button", class: "btn primary", onclick: function () { pickFile(true); } }, icon("camera", 18), "Prendre une photo"),
        h("button", { type: "button", class: "btn", onclick: function () { pickFile(false); }, text: "Choisir une photo" })),
      del,
      h("p", { class: "small muted kid-priv" }, "Visible seulement par les membres de votre famille."),
      h("div", { class: "kid-2col" },
        h("label", { class: "field" }, h("span", { text: "Prénom" }), name),
        h("label", { class: "field" }, h("span", { text: "Date de naissance" }), born)),
      h("div", { class: "field" }, h("span", { text: "Fille ou garçon, pour les courbes de l'OMS" }), sexes),
      h("div", { class: "field" }, h("span", { text: "Couleur" }), colors),
      save,
      divSetting(c)));
  }
  // Recadrage rond : glisser pour centrer, pincer ou curseur pour zoomer ; sortie 256 × 256 (WebP si possible, sinon JPEG)
  function cropPhoto(src, done) {
    var img = new Image();
    img.onerror = function () { toast("Ce format de photo n'est pas lu par ce téléphone", { error: true }); };
    img.onload = function () {
      var V = Math.min(300, window.innerWidth - 60), base = Math.max(V / img.naturalWidth, V / img.naturalHeight);
      var z = 1, x = 0, y = 0, pts = {}, start = null;
      var cv = h("canvas", { class: "crop-cv", width: V * 2, height: V * 2, vars: { width: V + "px", height: V + "px" } });
      var ctx = cv.getContext("2d");
      var range = h("input", { type: "range", min: "1", max: "4", step: "0.01", value: "1", "aria-label": "Zoom" });
      function clamp() {
        var w = img.naturalWidth * base * z, hh = img.naturalHeight * base * z;
        x = Math.min((w - V) / 2, Math.max(-(w - V) / 2, x)); y = Math.min((hh - V) / 2, Math.max(-(hh - V) / 2, y));
      }
      function draw(c2, S2) {
        var k = S2 / V, w = img.naturalWidth * base * z * k, hh = img.naturalHeight * base * z * k;
        c2.fillStyle = "#141A17"; c2.fillRect(0, 0, S2, S2);
        c2.drawImage(img, S2 / 2 - w / 2 + x * k, S2 / 2 - hh / 2 + y * k, w, hh);
      }
      function paint() { clamp(); draw(ctx, V * 2); }
      cv.addEventListener("pointerdown", function (e) { cv.setPointerCapture(e.pointerId); pts[e.pointerId] = { x: e.clientX, y: e.clientY }; start = null; e.preventDefault(); });
      cv.addEventListener("pointermove", function (e) {
        if (!pts[e.pointerId]) return;
        var ids = Object.keys(pts);
        if (ids.length === 1) { x += e.clientX - pts[e.pointerId].x; y += e.clientY - pts[e.pointerId].y; }
        pts[e.pointerId] = { x: e.clientX, y: e.clientY };
        if (ids.length === 2) {
          var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (!start) start = { d: d, z: z }; else { z = Math.min(4, Math.max(1, start.z * d / start.d)); range.value = String(z); }
        }
        paint();
      });
      ["pointerup", "pointercancel"].forEach(function (t) { cv.addEventListener(t, function (e) { delete pts[e.pointerId]; start = null; }); });
      cv.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false });
      range.addEventListener("input", function () { z = +range.value; paint(); });
      var root = h("div", { class: "crop", role: "dialog", "aria-modal": "true", "aria-label": "Recadrer la photo", "data-nodrag": "" },
        h("div", { class: "crop-bar" },
          h("button", { type: "button", class: "crop-btn", onclick: function () { root.remove(); }, text: "Annuler" }),
          h("b", { text: "Recadrer" }),
          h("button", { type: "button", class: "crop-btn ok", onclick: function () {
            var out = h("canvas", { width: 256, height: 256 }); draw(out.getContext("2d"), 256);
            var url = out.toDataURL("image/webp", 0.82);
            if (url.indexOf("data:image/webp") !== 0 || url.length > 140000) url = out.toDataURL("image/jpeg", 0.85);
            if (url.length > 140000) url = out.toDataURL("image/jpeg", 0.7);
            root.remove(); done(url);
          }, text: "Utiliser" })),
        h("div", { class: "crop-stage" }, cv, h("span", { class: "crop-ring", vars: { width: V + "px", height: V + "px" } })),
        h("p", { class: "crop-hint", text: "Glissez pour centrer le visage, pincez pour zoomer." }),
        h("div", { class: "crop-zoom" }, h("span", { class: "crop-dot s" }), range, h("span", { class: "crop-dot" })));
      document.body.append(root); paint();
    };
    img.src = src;
  }

  /* ---------- Berceuses et sons apaisants ---------- */
  // Créés pour Gloups : airs traditionnels ou classiques libres de droits, bruits générés. Fichiers dans audio/.
  // Les berceuses chantées (claude/v0.17.2-berceuses-chantees.patch) arriveront avec leurs fichiers mp3 ; champ ext déjà géré
  var SOUNDS = [
    { id: "clair", name: "Au clair de la lune", kind: "berceuse" }, { id: "etoile", name: "Ah ! vous dirai-je, maman", kind: "berceuse" },
    { id: "jacques", name: "Frère Jacques", kind: "berceuse" }, { id: "brahms", name: "Berceuse de Brahms", kind: "berceuse" },
    { id: "gymno", name: "Gymnopédie n° 1", kind: "berceuse" }, { id: "canon", name: "Canon de Pachelbel", kind: "berceuse" },
    { id: "green", name: "Greensleeves", kind: "berceuse" }, { id: "ode", name: "Ode à la joie", kind: "berceuse" },
    { id: "blanc", name: "Bruit blanc", kind: "bruit" }, { id: "rose", name: "Bruit rose, plus doux", kind: "bruit" },
    { id: "grave", name: "Bruit grave, comme un ventilateur", kind: "bruit" }, { id: "pluie", name: "Pluie douce", kind: "bruit" },
    { id: "chut", name: "Chut répété", kind: "bruit" }, { id: "coeur", name: "Battements de cœur", kind: "bruit" },
    { id: "vagues", name: "Vagues", kind: "bruit" }
  ];
  var IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var SND = { audio: null, id: null, until: null, paused: false, timer: null, el: null, linked: null, vol: +(lsGet("gloups.sndVol") || 0.8) };
  function sndInfo(id) { return SOUNDS.find(function (x) { return x.id === id; }); }
  function sndMinutes() { return lsGet("gloups.sndT") || "30"; }
  function sndPlay(id, minutes, linkedId) {
    if (!SND.audio) { SND.audio = new Audio(); SND.audio.loop = true; SND.audio.preload = "auto"; SND.audio.setAttribute("playsinline", ""); }
    var a = SND.audio;
    if (SND.id !== id || !a.src) a.src = "audio/" + id + "." + ((sndInfo(id) || {}).ext || "m4a");
    SND.id = id; SND.paused = false; SND.linked = linkedId || null;
    if (!IOS) a.volume = SND.vol;
    var m = minutes || sndMinutes();
    SND.until = m === "inf" ? null : Date.now() + (+m) * 60000;
    var pr = a.play(); if (pr && pr.catch) pr.catch(function () { SND.paused = true; sndRender(); });
    clearInterval(SND.timer); SND.timer = setInterval(sndTick, 1000);
    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: sndInfo(id).name, artist: "Gloups", artwork: [{ src: "icons/icon-512.png", sizes: "512x512", type: "image/png" }] });
        navigator.mediaSession.setActionHandler("play", function () { sndToggle(); });
        navigator.mediaSession.setActionHandler("pause", function () { sndToggle(); });
        navigator.mediaSession.setActionHandler("stop", function () { sndStop(); });
      } catch (e) { /* rien */ }
    }
    track("action", "son_" + id);
    sndRefresh();
  }
  function sndToggle() {
    if (!SND.id) return;
    if (SND.paused) { SND.paused = false; var pr = SND.audio.play(); if (pr && pr.catch) pr.catch(function () {}); }
    else { SND.paused = true; SND.audio.pause(); }
    sndRender();
  }
  function sndStop() {
    if (SND.audio) { SND.audio.pause(); if (!IOS) SND.audio.volume = SND.vol; }
    SND.id = null; SND.until = null; SND.linked = null; clearInterval(SND.timer);
    if ("mediaSession" in navigator) { try { navigator.mediaSession.metadata = null; } catch (e) { /* rien */ } }
    sndRefresh();
  }
  function sndTick() {
    if (!SND.id) return;
    if (SND.until && !SND.paused) {
      var left = SND.until - Date.now();
      if (left <= 0) { sndStop(); return; }
      if (left < 60000 && !IOS) SND.audio.volume = SND.vol * left / 60000; // baisse douce la dernière minute
    }
    var t = SND.el && SND.el.querySelector(".snd-left"); if (t) t.textContent = sndLeftText();
  }
  function sndLeftText() {
    if (SND.paused) return "en pause";
    if (!SND.until) return "en boucle";
    var m = Math.max(1, Math.ceil((SND.until - Date.now()) / 60000));
    return "s'arrête dans " + m + NB + "min";
  }
  function sndRefresh() { if (fab.el && fab.parts) fabSync(fab.el.classList.contains("shown"), fab.canWrite); else sndRender(); }
  // Pastille de lecture, au-dessus des minuteurs
  function sndRender() {
    if (SND.el) { SND.el.remove(); SND.el = null; }
    if (SND.id && fab.parts && fab.el && fab.el.classList.contains("shown")) {
      var inf = sndInfo(SND.id);
      SND.el = h("div", { class: "pill snd" },
        h("button", { class: "snd-open", "aria-label": "Tous les sons", onclick: function () { sheetSounds(); } },
          h("span", { class: "snd-ico" + (SND.paused ? "" : " on") }, SND.paused ? icon(inf.kind === "berceuse" ? "music" : "noise", 18) : h("span", { class: "eq", "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i"))),
          h("span", { class: "txt" }, h("span", { class: "t2", text: inf.name }), h("span", { class: "snd-left", text: sndLeftText() }))),
        h("div", { class: "acts" },
          h("button", { class: "rnd", "aria-label": SND.paused ? "Reprendre" : "Pause", onclick: sndToggle }, icon(SND.paused ? "play" : "pause", 18)),
          h("button", { class: "rnd", "aria-label": "Arrêter le son", onclick: sndStop }, icon("stop", 16))));
      fab.parts.pills.append(SND.el);
    }
    var n = Object.keys(fab.pills || {}).length + (SND.el ? 1 : 0);
    document.documentElement.style.setProperty("--pills-h", (n * 72) + "px");
  }
  // Toute la bibliothèque : berceuses, bruits, minuterie, volume
  function sheetSounds(tab) {
    tab = tab || ((sndInfo(SND.id || lsGet("gloups.snd") || "clair") || {}).kind) || "berceuse";
    var body = h("div", { class: "stack" });
    function draw() {
      var seg = h("div", { class: "seg" }, [["berceuse", "Berceuses"], ["bruit", "Bruits apaisants"]].map(function (o) {
        return h("button", { "aria-pressed": tab === o[0] ? "true" : "false", onclick: function () { tab = o[0]; draw(); }, text: o[1] });
      }));
      var list = h("div", { class: "snd-list" }, SOUNDS.filter(function (x) { return x.kind === tab; }).map(function (x) {
        var on = SND.id === x.id && !SND.paused;
        return h("button", { class: "snd-row" + (on ? " on" : ""), "aria-pressed": on ? "true" : "false", onclick: function () {
          if (SND.id === x.id) sndToggle(); else sndPlay(x.id, null, SND.linked);
          lsSet("gloups.snd", x.id); draw();
        } },
          h("span", { class: "snd-ico" + (on ? " on" : "") }, on ? h("span", { class: "eq", "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i")) : icon(x.kind === "berceuse" ? "music" : "noise", 20)),
          h("span", { class: "txt" }, h("b", { text: x.name }), h("span", { class: "small muted", text: on ? sndLeftText() : x.voice === "fr" ? "chantée en français, en boucle" : x.voice === "en" ? "chantée en anglais, en boucle" : x.kind === "berceuse" ? "boîte à musique, en boucle" : "continu" })),
          h("span", { class: "snd-act", text: on ? "Pause" : SND.id === x.id ? "Reprendre" : "Écouter" }));
      }));
      var mins = sndMinutes();
      var tseg = h("div", { class: "seg" }, [["15", "15 min"], ["30", "30 min"], ["45", "45 min"], ["inf", "Jamais"]].map(function (o) {
        return h("button", { "aria-pressed": mins === o[0] ? "true" : "false", onclick: function () {
          lsSet("gloups.sndT", o[0]); if (SND.id) SND.until = o[0] === "inf" ? null : Date.now() + (+o[0]) * 60000; draw(); sndRender();
        }, text: o[1] });
      }));
      var vol = IOS ? h("span", { class: "small muted", text: "Volume : utilisez les boutons du téléphone." })
        : h("label", { class: "row", vars: { gap: "10px" } }, h("span", { class: "small muted", text: "Volume" }), h("input", { type: "range", min: "0", max: "100", value: String(Math.round(SND.vol * 100)), "aria-label": "Volume", vars: { flex: "1" }, oninput: function (e) { SND.vol = e.target.value / 100; lsSet("gloups.sndVol", String(SND.vol)); if (SND.audio) SND.audio.volume = SND.vol; } }));
      fill(body, seg, list,
        h("div", { class: "field" }, h("span", { text: "S'arrête après" }), tseg),
        h("span", { class: "small muted", text: "Le volume baisse doucement la dernière minute." }), vol,
        SND.id ? h("button", { class: "btn ghost full", onclick: function () { sndStop(); draw(); }, text: "Arrêter le son" }) : "",
        h("span", { class: "small muted", text: "Berceuses créées pour Gloups sur des airs libres de droits." }));
    }
    draw();
    openSheet("Sons apaisants", body);
  }
  /* ---------- Feuilles de saisie ---------- */
  // Heure de la saisie : règle horizontale à faire glisser, à la minute près, jusqu'à 24 h en arrière (v0.12.2)
  function timeChooser(initial) {
    // v0.20.1 (Axel, 17/12) : la règle suit le doigt au pixel près (la valeur, elle, reste à la minute) et l'élan d'un lancer
    // porte loin, comme une liste iPhone : quelques heures d'un geste, sans lâcher et reprendre
    var PX = 6, MAXM = 24 * 60, CENTER = 0, off = 0, pos = 0, x0 = 0, pos0 = 0, drag = false, raf = 0, samples = [], lastHr = null;
    var t0 = new Date(); t0.setSeconds(0, 0);
    var track = h("div", { class: "ts-track" });
    // Graduations calées sur l'horloge : toutes les 5 min, plus marquées à la demi-heure et à l'heure
    for (var m = t0.getMinutes() % 5; m <= MAXM; m += 5) {
      var d = new Date(t0.getTime() - m * 60000), hour = d.getMinutes() === 0, half = d.getMinutes() === 30;
      track.append(h("i", { class: hour ? "h" : half ? "m" : "", vars: { left: (-m * PX) + "px" } }));
      if (hour || half) track.append(h("span", { vars: { left: (-m * PX - 24) + "px" }, text: d.getHours() + " h" + (half ? " 30" : "") }));
    }
    var big = h("b", { class: "ts-big" }), rel = h("span", { class: "ts-rel" });
    var now = h("button", { type: "button", class: "ts-now", onclick: function () { stop(); set(0, true); } }, "Maintenant");
    var ruler = h("div", { class: "ts-ruler", "data-nodrag": "", role: "slider", tabindex: "0", "aria-label": "Heure de la saisie", "aria-valuemin": "0", "aria-valuemax": String(MAXM) },
      track, h("div", { class: "ts-mark", "aria-hidden": "true" }), h("div", { class: "ts-fade", "aria-hidden": "true" }));
    function when() { return off === 0 ? new Date() : new Date(t0.getTime() - off * 60000); }
    // v : position en minutes (décimale pendant le geste) ; la valeur affichée et enregistrée est arrondie à la minute
    function set(v, anim) {
      pos = Math.max(0, Math.min(MAXM, v));
      if (anim) pos = Math.round(pos);
      var r = Math.round(pos), changed = r !== off; off = r;
      if (!CENTER) CENTER = ruler.clientWidth / 2 || 175;
      track.classList.toggle("anim", !!anim);
      track.style.transform = "translate3d(" + (CENTER + pos * PX).toFixed(1) + "px,0,0)";
      if (!changed && !anim && big.textContent) return;
      var d = when();
      big.textContent = pad(d.getHours()) + " h " + pad(d.getMinutes());
      rel.textContent = off === 0 ? "Maintenant" : off < 60 ? "Il y a " + off + " min" : "Il y a " + Math.floor(off / 60) + " h " + pad(off % 60);
      now.hidden = off === 0;
      ruler.setAttribute("aria-valuenow", String(off)); ruler.setAttribute("aria-valuetext", big.textContent + ", " + rel.textContent.toLowerCase());
      var hr = d.getHours(); if (changed && hr !== lastHr && lastHr != null) vib(6); lastHr = hr;
    }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
    function fling(v) {
      // Élan après un lancer (v en px/ms) : décélération à la façon d'iOS, puis pose sur la minute la plus proche
      var last = 0;
      var step = function (ts) {
        var dt = last ? Math.min(32, ts - last) : 16; last = ts;
        v *= Math.pow(0.9975, dt);
        var next = pos + v * dt / PX;
        if (Math.abs(v) < 0.03 || next <= 0 || next >= MAXM) { raf = 0; set(next, true); return; }
        set(next); raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }
    ruler.addEventListener("pointerdown", function (e) {
      stop(); drag = true; x0 = e.clientX; pos0 = pos; samples = [[performance.now(), e.clientX]];
      track.classList.remove("anim");
      ruler.classList.add("drag"); try { ruler.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } e.preventDefault();
    });
    ruler.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var t = performance.now(); samples.push([t, e.clientX]);
      while (samples.length > 2 && t - samples[0][0] > 100) samples.shift();
      set(pos0 + (e.clientX - x0) / PX);
    });
    ["pointerup", "pointercancel"].forEach(function (ty) { ruler.addEventListener(ty, function (e) {
      if (!drag) return; drag = false; ruler.classList.remove("drag");
      // Vitesse sur les 100 dernières ms du geste : un doigt qui s'est arrêté avant de se lever ne lance rien
      var t = performance.now(), a = samples[0], b = samples[samples.length - 1];
      var v = ty === "pointerup" && t - b[0] < 60 && b[0] - a[0] > 10 ? (b[1] - a[1]) / (b[0] - a[0]) : 0;
      if (Math.abs(v) > 0.3) fling(v); else set(pos, true);
    }); });
    ruler.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false });
    ruler.addEventListener("keydown", function (e) {
      var k = { ArrowLeft: 1, ArrowRight: -1, ArrowDown: 1, ArrowUp: -1, PageDown: 15, PageUp: -15, Home: -MAXM }[e.key];
      if (k) { e.preventDefault(); stop(); set(off + k, true); }
    });
    var el = h("div", { class: "ts" },
      h("div", { class: "ts-head" }, h("span", { class: "ts-lbl", text: "Heure" }), big, rel, now), ruler);
    requestAnimationFrame(function () { CENTER = 0; set(off); });
    set(initial ? (t0.getTime() - initial.getTime()) / 60000 : 0);
    return { el: el, value: when };
  }
  function selectField(lbl, map, empty, init) {
    var s = h("select", { class: "input" }, h("option", { value: "", text: empty || "Non précisé" }), Object.keys(map).map(function (k) { return h("option", { value: k, text: map[k] }); }));
    if (init != null) s.value = String(init);
    return { el: h("label", { class: "field" }, h("span", { text: lbl }), s), value: function () { return s.value || null; } };
  }

  function sheetFeed() {
    // Le sein suggéré (l'autre que celui qui a fini la dernière tétée) est mis en avant
    var sug = suggestedSide();
    var sideBtn = function (side, txt) {
      return h("button", { class: "bigbtn repas" + (sug === side ? " is-sug" : ""), "aria-label": txt + (sug === side ? ", suggéré" : ""), onclick: function () { closeSheet(); dockBreast(side); } },
        h("span", { text: txt }), sug === side ? h("small", { class: "sug-tag", text: "suggéré" }) : null);
    };
    openSheet("Repas", h("div", { class: "stack" }, entryPicker(),
      h("div", { class: "big3" },
        sideBtn("left", "Sein gauche"),
        sideBtn("right", "Sein droit"),
        h("button", { class: "bigbtn repas", onclick: function () { logEvent("feed.breast", { side: "both" }, { running: true }); }, text: "Les deux" })),
      h("div", { class: "big2" },
        h("button", { class: "bigbtn neutral", onclick: sheetBottle, text: "Biberon" }),
        h("button", { class: "bigbtn neutral", onclick: sheetPump, text: "Tire-lait" })),
      h("button", { class: "btn full", onclick: sheetPastBreast, text: "Noter une tétée passée" })));
  }
  async function dockBreast(side) {
    var cur = running().find(function (e) { return e.type === "feed.breast"; });
    if (cur) await stopEvent(cur);
    logEvent("feed.breast", { side: side }, { running: true });
  }
  function sheetPastBreast() {
    var side = suggestedSide() || "left", mins = 15;
    var sideSeg = h("div", { class: "seg" });
    function drawSide() { fill(sideSeg, [["left", "Gauche"], ["right", "Droit"], ["both", "Les deux"]].map(function (o) { return h("button", { type: "button", "aria-pressed": side === o[0] ? "true" : "false", onclick: function () { side = o[0]; drawSide(); }, text: o[1] }); })); }
    drawSide();
    var durChips = h("div", { class: "chips" });
    function drawDur() { fill(durChips, [5, 10, 15, 20, 30, 45].map(function (m) { return h("button", { type: "button", class: "chip", "aria-pressed": mins === m ? "true" : "false", onclick: function () { mins = m; drawDur(); }, text: m + NB + "min" }); })); }
    drawDur();
    var t = timeChooser();
    openSheet("Tétée passée", h("div", { class: "stack" }, entryPicker(), sideSeg, h("div", { class: "field" }, h("span", { text: "Durée" }), durChips), t.el,
      h("button", { class: "btn primary full", onclick: function () { var st = t.value(); logEvent("feed.breast", { side: side }, { started: st, ended: new Date(st.getTime() + mins * 60000) }); }, text: "Enregistrer" })));
  }
  // Quantité du biberon : biberon gradué, curseur à faire glisser de 5 en 5 ml (v0.12.3 : zone sur toute la largeur)
  function bottleDial(start, onchange) {
    var MAX = 260, ml = -1, drag = false, y0 = 0, ml0 = 0;
    var milk = h("div", { class: "bd-milk" }, h("div", { class: "bd-wave", "aria-hidden": "true" }));
    var body = h("div", { class: "bd-body" }, milk, [50, 100, 150, 200, 250].map(function (v) {
      return h("span", { class: "bd-tick", "aria-hidden": "true", vars: { bottom: (v / MAX * 100) + "%" } }, h("i"), String(v));
    }));
    var knob = h("div", { class: "bd-knob", "aria-hidden": "true" }, h("i"), h("span", null, icon("up", 14), icon("down", 14)));
    var num = h("b", { class: "bd-num" });
    var zone = h("div", { class: "bd-zone", "data-nodrag": "", role: "slider", tabindex: "0", "aria-label": "Quantité du biberon", "aria-valuemin": "0", "aria-valuemax": String(MAX) },
      h("span", { class: "bd-teat", "aria-hidden": "true" }), h("span", { class: "bd-ring", "aria-hidden": "true" }),
      h("div", { class: "bd-bottle" }, body, h("div", { class: "bd-rail" }, knob)));
    function set(v) {
      v = Math.max(0, Math.min(MAX, Math.round(v / 5) * 5));
      if (v === ml) return;
      ml = v;
      var pct = ml / MAX * 100;
      milk.style.height = pct + "%"; knob.style.bottom = pct + "%";
      fill(num, String(ml), h("small", { text: NB + "ml" }));
      num.classList.remove("pop"); void num.offsetWidth; num.classList.add("pop");
      zone.setAttribute("aria-valuenow", String(ml)); zone.setAttribute("aria-valuetext", ml + " ml");
      if (onchange) onchange(ml);
    }
    // Glissé relatif : poser le doigt n'importe où dans la largeur ne change rien, c'est le déplacement qui compte
    // (toute la hauteur du biberon = toute l'échelle)
    zone.addEventListener("pointerdown", function (e) {
      if (e.target.closest && e.target.closest("button")) return;
      drag = true; y0 = e.clientY; ml0 = ml; zone.classList.add("drag");
      try { zone.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } e.preventDefault();
    });
    zone.addEventListener("pointermove", function (e) {
      if (!drag) return;
      set(ml0 + (y0 - e.clientY) / Math.max(1, body.getBoundingClientRect().height - 6) * MAX);
    });
    zone.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (t) { zone.addEventListener(t, function () { drag = false; zone.classList.remove("drag"); }); });
    zone.addEventListener("keydown", function (e) {
      var d = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 25, PageDown: -25 }[e.key];
      if (d) { e.preventDefault(); set(ml + d); }
    });
    set(start);
    return { el: h("div", { class: "bd" }, num, zone), zone: zone, value: function () { return ml; }, set: set };
  }
  function sheetBottle() {
    // Départ = quantité du dernier biberon de l'enfant (7 derniers jours en mémoire, sinon on le cherche en base)
    var last = (S.events || []).find(function (e) { return e.type === "feed.bottle" && e.data && e.data.ml != null; }) || null;
    // Choix du lait inchangé (Axel, 21/12 : « Je ne veux pas changer les options sur la partie biberons »)
    var milkV = null;
    var milkSeg = h("div", { class: "seg bd-milkseg", role: "group", "aria-label": "Lait" });
    function drawMilk() {
      fill(milkSeg, [["breastmilk", "Lait maternel"], ["formula", "Lait infantile"]].map(function (o) {
        return h("button", { type: "button", "aria-pressed": milkV === o[0] ? "true" : "false", onclick: function () { milkV = milkV === o[0] ? null : o[0]; drawMilk(); }, text: o[1] });
      }));
    }
    function useLast(e) { last = e; if (e.data.milk === "breastmilk" || e.data.milk === "formula") milkV = e.data.milk; drawMilk(); }
    var same = h("button", { type: "button", class: "bd-same", hidden: true, onclick: function () { if (last) dial.set(last.data.ml); } });
    function drawSame(v) {
      same.hidden = !last || v === last.data.ml;
      if (last) fill(same, "Comme le dernier", h("b", { text: last.data.ml + NB + "ml" }));
    }
    var save = h("button", { class: "btn primary full", onclick: function () { var d = { ml: dial.value() }; if (milkV) d.milk = milkV; logEvent("feed.bottle", d, { started: t.value() }); } });
    var dial = bottleDial(last ? last.data.ml : 90, function (v) { save.textContent = "Enregistrer · " + v + NB + "ml"; drawSame(v); });
    dial.zone.append(same);
    var t = timeChooser();
    if (last) useLast(last); else drawMilk();
    drawSame(dial.value());
    openSheet("Biberon", h("div", { class: "stack bd-sheet" }, entryPicker(), dial.el, milkSeg, t.el, save));
    if (!last && S.child) {
      sb.from("events").select("started_at,data").eq("child_id", S.child.id).eq("type", "feed.bottle").is("deleted_at", null)
        .order("started_at", { ascending: false }).limit(1).then(function (r) {
          var e = r.data && r.data[0];
          if (e && e.data && e.data.ml != null) { useLast(e); dial.set(e.data.ml); drawSame(dial.value()); }
        }, function () {});
    }
  }
  function sheetPump() {
    var ml = selectField("Quantité", { 20: "20 ml", 40: "40 ml", 60: "60 ml", 80: "80 ml", 100: "100 ml", 120: "120 ml", 150: "150 ml" });
    var side = selectField("Côté", { left: "Gauche", right: "Droit", both: "Les deux" });
    var t = timeChooser();
    openSheet("Tire-lait", h("div", { class: "stack" }, entryPicker(), ml.el, side.el, t.el,
      h("button", { class: "btn primary full", onclick: function () { var d = {}; if (ml.value()) d.ml = parseInt(ml.value(), 10); if (side.value()) d.side = side.value(); logEvent("feed.pump", d, { started: t.value() }); }, text: "Enregistrer" })));
  }
  // Couleurs affichées en vrai, pour choisir d'un coup d'oeil
  var COLOR_SWATCH = { yellow: "#E9C440", mustard: "#C99A2E", green: "#6E8B3D", brown: "#7A5230", black: "#2A2522", white: "#EFE8D6", red: "#B03A2E" };
  function pickChips(map, swatches, init) {
    var val = init || null, box = h("div", { class: swatches ? "swatches" : "chips", role: "group" });
    function draw() {
      fill(box, Object.keys(map).map(function (k) {
        return h("button", { type: "button", class: swatches ? "swatch" : "chip", "aria-pressed": val === k ? "true" : "false", onclick: function () { val = val === k ? null : k; draw(); if (box.onpick) box.onpick(val); } },
          swatches ? h("span", { class: "sw", vars: { background: swatches[k] } }) : null, map[k]);
      }));
    }
    draw();
    return { el: box, value: function () { return val; } };
  }
  // Photo des selles (v0.18.0, demandée par Axel) : prendre ou importer, réduite sur le téléphone, rangée à part (event_photos),
  // jamais montrée dans le journal : on la consulte en touchant la couche
  var POO_PHOTO = {};
  // Compression sur le téléphone avant l'envoi : 1 024 px au plus (plein écran net sur iPhone), qualité JPEG baissée
  // par paliers jusqu'à environ 100 Ko ; une photo d'appareil de plusieurs Mo devient environ 30 à 50 fois plus légère
  var PHOTO_MAX_PX = 1024, PHOTO_TARGET = 140000;   // longueur de la data URL (base64), soit environ 100 Ko
  var PHOTO_DAYS = 30;                               // conservée 1 mois, puis supprimée automatiquement (tâche planifiée en base)
  function shrinkPhoto(src, done) {
    var img = new Image();
    img.onerror = function () { toast("Ce format de photo n'est pas lu par ce téléphone", { error: true }); };
    img.onload = function () {
      var url = null;
      [PHOTO_MAX_PX, 820].some(function (max) {
        var k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var cv = h("canvas", { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) });
        var cx = cv.getContext("2d"); cx.imageSmoothingQuality = "high"; cx.drawImage(img, 0, 0, cv.width, cv.height);
        return [0.82, 0.74, 0.66, 0.58, 0.5].some(function (q) { url = cv.toDataURL("image/jpeg", q); return url.length <= PHOTO_TARGET; });
      });
      done(url);
    };
    img.src = src;
  }
  function photoExpired(e) { return Date.now() - new Date(e.started_at).getTime() > PHOTO_DAYS * 86400000; }
  function photoPicker() {
    var photo = null;
    var box = h("div", { class: "pp" });
    function pick(camera) {
      var inp = h("input", { type: "file", accept: "image/*", hidden: true });
      if (camera) inp.setAttribute("capture", "environment");
      inp.addEventListener("change", function () {
        var f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
        var rd = new FileReader();
        rd.onload = function () { shrinkPhoto(rd.result, function (u) { photo = u; draw(); }); };
        rd.readAsDataURL(f);
      });
      document.body.append(inp); inp.click();
    }
    function draw() {
      // replaceChildren écrit « null » en texte : on ne lui passe que de vrais éléments
      fill(box, [
        photo ? h("span", { class: "pp-thumb" }, h("img", { src: photo, alt: "Photo ajoutée" }),
          h("button", { type: "button", class: "pp-x", "aria-label": "Retirer la photo", onclick: function () { photo = null; draw(); }, text: "×" })) : null,
        h("button", { type: "button", class: "pp-btn", onclick: function () { pick(true); } }, icon("camera", 20), h("span", { text: "Prendre une photo" })),
        h("button", { type: "button", class: "pp-btn", onclick: function () { pick(false); } }, icon("image", 20), h("span", { text: "Importer" }))].filter(Boolean));
    }
    draw();
    return { el: h("div", { class: "field" }, h("span", { text: "Photo (facultatif)" }), box), value: function () { return photo; } };
  }
  async function savePooPhoto(ev, photo) {
    var rows = (ev._rows || [ev]).map(function (x) { return { event_id: x.id, family_id: x.family_id, photo: photo }; });
    var r = await sb.from("event_photos").insert(rows);
    if (r.error) {
      toast("La photo n'a pas pu être enregistrée", { error: true });
      for (var i = 0; i < rows.length; i++) {
        var x = (ev._rows || [ev])[i], d = Object.assign({}, x.data); delete d.photo;
        var u = await sb.from("events").update({ data: d }).eq("id", x.id).select().single();
        if (!u.error) replaceEvent(u.data);
      }
      route(); return;
    }
    rows.forEach(function (x) { POO_PHOTO[x.event_id] = photo; });
    track("action", "photo_selles");
  }
  function sheetPoo(pee, started) {
    var color = pickChips(COLORS, COLOR_SWATCH), texture = pickChips(TEXTURES), pic = photoPicker();
    var warn = h("div", { class: "card alert small", hidden: true, text: "Selles blanches, noires ou avec du sang : demandez un avis médical sans attendre." });
    // Les premiers jours, les selles noires ou vert foncé (méconium) sont normales
    var bd = S.child && S.child.birth_date ? new Date(S.child.birth_date + "T00:00:00") : null;
    var newborn = bd && (Date.now() - bd.getTime()) < 4 * 86400000;
    color.el.onpick = function (v) {
      if (v === "black" && newborn) { warn.className = "card small"; warn.textContent = "Les premières selles (méconium) sont noires ou vert foncé : c'est normal les premiers jours."; warn.hidden = false; return; }
      warn.className = "card alert small"; warn.textContent = "Selles blanches, noires ou avec du sang : demandez un avis médical sans attendre.";
      warn.hidden = ["white", "black", "red"].indexOf(v) < 0;
    };
    var save = function (details) { return async function () {
      var d = { pee: pee, poo: true }, photo = details ? pic.value() : null;
      if (details && color.value()) d.color = color.value();
      if (details && texture.value()) d.texture = texture.value();
      if (photo) d.photo = true;
      var ev = await logEvent("diaper", d, { started: started || new Date() });
      if (ev && photo) savePooPhoto(ev, photo);
    }; };
    openSheet(pee ? "Pipi et selles" : "Selles", h("div", { class: "stack poo-sheet" }, entryPicker(),
      h("div", { class: "field" }, h("span", { text: "Couleur" }), color.el),
      h("div", { class: "field" }, h("span", { text: "Aspect" }), texture.el),
      pic.el,
      h("p", { class: "small muted pp-note" }, h("span", { class: "pp-why", text: "Pratique pour montrer la couleur au pédiatre. " }), "Visible seulement par votre famille, gardée 1 mois."),
      warn,
      h("div", { class: "poo-acts" },
        h("button", { class: "btn primary", onclick: save(true), text: "Enregistrer" }),
        h("button", { class: "btn ghost", onclick: save(false), text: "Sans préciser" }))));
  }
  function sheetDiaper() {
    var t = timeChooser();
    openSheet("Couche", h("div", { class: "stack" }, entryPicker(),
      h("div", { class: "big3" },
        h("button", { class: "bigbtn couche", onclick: function () { logEvent("diaper", { pee: true, poo: false }, { started: t.value() }); }, text: "Pipi" }),
        h("button", { class: "bigbtn couche", onclick: function () { sheetPoo(false, t.value()); }, text: "Selles" }),
        h("button", { class: "bigbtn couche", onclick: function () { sheetPoo(true, t.value()); }, text: "Les deux" })),
      t.el));
  }
  function sheetSleep() {
    var cur = running().find(function (e) { return e.type === "sleep"; });
    var place = selectField("Lieu", PLACES);
    if (cur) {
      // Sieste déjà lancée (par exemple avec le bouton +) : on peut encore lancer ou changer le son
      var cS = SND.id && SND.linked === cur.id ? SND.id : (lsGet("gloups.sndSleep") && lsGet("gloups.sndSleep") !== "none" ? lsGet("gloups.sndSleep") : "clair"), cT = sndMinutes();
      var cBox = h("div", { class: "stack", vars: { gap: "8px" } });
      var drawCur = function () {
        var playing = SND.id && SND.linked === cur.id && !SND.paused;
        var ids = ["clair", "blanc", "pluie", "coeur"]; if (ids.indexOf(cS) < 0) ids.unshift(cS);
        fill(cBox, 
          h("div", { class: "row between" }, h("span", { class: "small muted", vars: { "font-weight": "700" }, text: "Son pour la sieste" }), h("button", { class: "linkbtn", onclick: function () { sheetSounds(); }, text: "Tous les sons" })),
          h("div", { class: "chips" }, ids.map(function (id) {
            return h("button", { class: "chip", "aria-pressed": cS === id ? "true" : "false", onclick: function () { cS = id; if (playing) { sndPlay(cS, cT, cur.id); lsSet("gloups.sndSleep", cS); } drawCur(); }, text: sndInfo(id).name });
          })),
          h("div", { class: "field" }, h("span", { text: "S'arrête après" }), h("div", { class: "seg" }, [["15", "15 min"], ["30", "30 min"], ["45", "45 min"], ["inf", "Jamais"]].map(function (o) {
            return h("button", { "aria-pressed": cT === o[0] ? "true" : "false", onclick: function () { cT = o[0]; lsSet("gloups.sndT", cT); if (playing) SND.until = cT === "inf" ? null : Date.now() + (+cT) * 60000; sndRender(); drawCur(); }, text: o[1] });
          }))),
          playing ? h("button", { class: "btn full", onclick: function () { sndStop(); drawCur(); }, text: "Arrêter le son" })
            : h("button", { class: "bigbtn sommeil", onclick: function () { lsSet("gloups.sndSleep", cS); lsSet("gloups.sndT", cT); sndPlay(cS, cT, cur.id); closeSheet(); }, text: "Lancer " + sndInfo(cS).name.toLowerCase() }));
      };
      drawCur();
      openSheet("Sommeil", h("div", { class: "stack" }, h("p", { text: "Endormi depuis " + hhmm(cur.started_at) + " (" + ago(cur.started_at) + ")." }),
        cBox,
        h("button", { class: "btn primary full", onclick: function () { closeSheet(); stopEvent(cur); }, text: "Il se réveille" })));
      return;
    }
    // Après coup : l'arc, sans saisir d'heure
    var pastBtn = h("button", { class: "btn full" });
    var past = arcDial("sleep", { start: Date.now() - 95 * 60000, end: Date.now() - 15 * 60000, onChange: function (v) {
      pastBtn.disabled = v.busy;
      pastBtn.textContent = v.live ? "Il dort encore, lancer le minuteur" : "Enregistrer, " + hhmm(v.start) + " à " + hhmm(v.end);
    } });
    pastBtn.onclick = function () {
      var v = past.get(); if (v.busy) return;
      var d = {}; if (place.value()) d.place = place.value();
      if (v.live) logEvent("sleep", d, { running: true, started: v.start }); else logEvent("sleep", d, { started: v.start, ended: v.end });
    };
    // Pour l'endormir : un son lancé en même temps que la sieste, retenu pour la prochaine fois
    var pickS = lsGet("gloups.sndSleep") || "none", pickT = sndMinutes();
    var sndBox = h("div", { class: "stack", vars: { gap: "8px" } });
    var go = h("button", { class: "bigbtn sommeil", onclick: async function () {
      var d = {}; if (place.value()) d.place = place.value();
      lsSet("gloups.sndSleep", pickS); lsSet("gloups.sndT", pickT);
      var ev = await logEvent("sleep", d, { running: true });
      if (ev && pickS !== "none") sndPlay(pickS, pickT, ev.id);
    } });
    function drawSnd() {
      var ids = ["none", "clair", "blanc", "pluie"]; var last = lsGet("gloups.snd"); if (last && ids.indexOf(last) < 0) ids.splice(1, 0, last);
      var chips = h("div", { class: "chips" }, ids.map(function (id) {
        return h("button", { class: "chip", "aria-pressed": pickS === id ? "true" : "false", onclick: function () { pickS = id; drawSnd(); }, text: id === "none" ? "Aucun son" : sndInfo(id).name });
      }));
      var tseg = h("div", { class: "seg" }, [["15", "15 min"], ["30", "30 min"], ["45", "45 min"], ["inf", "Jamais"]].map(function (o) {
        return h("button", { "aria-pressed": pickT === o[0] ? "true" : "false", onclick: function () { pickT = o[0]; drawSnd(); }, text: o[1] });
      }));
      fill(sndBox, 
        h("div", { class: "row between" }, h("span", { class: "small muted", vars: { "font-weight": "700" }, text: "Pour l'endormir" }), h("button", { class: "linkbtn", onclick: function () { sheetSounds(); }, text: "Tous les sons" })),
        chips,
        pickS !== "none" ? h("div", { class: "field" }, h("span", { text: "S'arrête après" }), tseg) : "");
      go.textContent = pickS === "none" ? "Il s'endort maintenant" : "Il s'endort, lancer " + sndInfo(pickS).name.toLowerCase();
    }
    drawSnd();
    openSheet("Sommeil", h("div", { class: "stack" }, entryPicker(),
      place.el, sndBox,
      go,
      h("div", { class: "card stack" }, h("b", { text: "Ou noter après coup" }), past.el, pastBtn)));
  }
  /* ---------- Noter après coup : l'arc en demi-cercle ----------
     La journée se pose sous le pouce : début à gauche, maintenant à droite. Deux poignées (début, fin)
     ou une seule (couche). Fin collée à « maintenant » = encore en cours. Pas de 5 min. */
  var ARC_K = { sleep: { c: "#4A4190", bg: "#CFC8EC" }, cry: { c: "#B04A3A", bg: "#EBC9C0" }, "feed.breast": { c: "#A8661A", bg: "#EBD3B4" }, diaper: { c: "#2B7262", bg: "#BFDCD3" } };
  function arcDial(type, o) {
    // v0.18.2 (Axel) : amplitude réduite (4 h par défaut, fenêtre calée sur la saisie en modification)
    var M = 60000, STEP = 5 * M, now = (o.edit ? Math.ceil : Math.floor)(Date.now() / STEP) * STEP;
    var point = !!o.point, span = o.span || 4 * 60 * M, we = Math.min(now, o.we || now), start = o.start, end = point ? null : o.end, drag = null, grab = 0, lastE = null, raf = 0, edge = 0, edgeHeld = 0, lastH = null, vis = { s: null, e: null };
    var K = ARC_K[type] || ARC_K.sleep, cx = 180, cy = 206, R = 146;
    var same = S.events.filter(function (e) { return e.type === type && !e.deleted_at && (!o.skip || e.id !== o.skip) && (!o.child || e.child_id === o.child); });
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "-18 0 396 248");
    var bgG = document.createElementNS("http://www.w3.org/2000/svg", "g"), handles = {};
    svg.appendChild(bgG);
    var rt = h("div", { class: "t" }), rd = h("div", { class: "d", vars: { color: K.c } });
    var el = h("div", { class: "arc" }, svg, h("div", { class: "arc-read" }, rt, rd));
    function ws() { return we - span; }
    function ang(t) { return Math.PI * (1 - (t - ws()) / span); }
    function pt(a, r) { return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; }
    function arcP(t1, t2, r) { var a = pt(ang(t1), r), b = pt(ang(t2), r); return "M" + a[0].toFixed(1) + " " + a[1].toFixed(1) + "A" + r + " " + r + " 0 0 1 " + b[0].toFixed(1) + " " + b[1].toFixed(1); }
    function busy() {
      if (point) return false;
      return same.some(function (e) { var a = new Date(e.started_at).getTime(), b = e.ended_at ? new Date(e.ended_at).getTime() : Date.now(); return start < b && end > a; });
    }
    function draw() {
      var live = !point && end >= now;
      var s = '<path d="' + arcP(ws(), we, R) + '" stroke="#EFE8DA" stroke-width="38" fill="none" stroke-linecap="round"/>';
      var hStep = span > 12 * 60 * M ? 3 : span > 8 * 60 * M ? 2 : 1, small = span <= 5 * 60 * M;
      // Graduations : chaque heure (texte), plus un repère tous les quarts d'heure quand l'amplitude est petite
      for (var t = Math.ceil(ws() / (15 * M)) * 15 * M; t <= we; t += 15 * M) {
        var full = t % 3600000 === 0; if (!full && !small) continue;
        var a = ang(t), p1 = pt(a, R + 21), p2 = pt(a, R + (full ? 26 : 24)), l = pt(a, R + 38), hr = new Date(t).getHours();
        s += '<line x1="' + p1[0] + '" y1="' + p1[1] + '" x2="' + p2[0] + '" y2="' + p2[1] + '" stroke="' + (full ? "#C9C0AE" : "#DDD5C5") + '" stroke-width="2" stroke-linecap="round"/>';
        if (full && hr % hStep === 0) s += '<text x="' + l[0] + '" y="' + (l[1] + 4) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#5B655D">' + hr + ' h</text>';
      }
      same.forEach(function (e) {
        var a = new Date(e.started_at).getTime(), b = e.ended_at ? new Date(e.ended_at).getTime() : Date.now();
        if (b > ws() && a < we && !point) s += '<path d="' + arcP(Math.max(a, ws()), Math.min(b, we), R) + '" stroke="' + K.bg + '" stroke-width="38" fill="none"/>';
      });
      S.events.forEach(function (e) {
        var t2 = new Date(e.started_at).getTime(); if (t2 <= ws() || t2 > we || e.type === type) return;
        var p = pt(ang(t2), R - 30), c = CAT[e.type];
        if (c === "repas") s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="5" fill="' + CAT_COLOR.repas + '"/>';
        else if (c === "couche") s += '<rect x="' + (p[0] - 4.5) + '" y="' + (p[1] - 4.5) + '" width="9" height="9" rx="2.5" fill="' + CAT_COLOR.couche + '"/>';
        else if (c === "sommeil") s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="none" stroke="' + CAT_COLOR.sommeil + '" stroke-width="2"/>';
      });
      var vS = vis.s != null ? vis.s : start, vE = vis.e != null ? vis.e : end;
      if (!point) s += '<path d="' + arcP(vS, vE, R) + '" stroke="' + (busy() ? "#B0423A" : K.c) + '" stroke-width="38" fill="none" stroke-linecap="round"/>';
      s += '<text x="376" y="' + (cy + 38) + '" text-anchor="end" font-size="12" font-weight="700" fill="' + (live ? K.c : "#5B655D") + '">' + (we >= now ? "maintenant" : hhmm(new Date(we))) + '</text>';
      bgG.innerHTML = s;
      // Les poignées restent les mêmes éléments d'un dessin à l'autre : le doigt posé dessus ne perd jamais sa cible
      var hs = point ? [["start", vS]] : [["start", vS], ["end", vE]];
      hs.forEach(function (x) {
        var hd = handles[x[0]], p = pt(ang(x[1]), R), on = drag === x[0], c = x[0] === "start" ? K.c : "#A8661A";
        if (!hd) {
          var ic = type !== "sleep" ? '<circle r="5" fill="' + c + '"/>' : x[0] === "start" ? '<path d="M4 -6a7 7 0 1 0 6 10a6 6 0 0 1 -6 -10z" fill="' + c + '"/>'
            : '<path d="M0 -4a4 4 0 1 1 0 8a4 4 0 1 1 0 -8M0 -9v2M0 7v2M-9 0h2M7 0h2M-6.4 -6.4l1.4 1.4M5 5l1.4 1.4M-6.4 6.4l1.4 -1.4M5 -5l1.4 -1.4" fill="none" stroke="' + c + '" stroke-width="2" stroke-linecap="round"/>';
          hd = handles[x[0]] = document.createElementNS("http://www.w3.org/2000/svg", "g");
          hd.innerHTML = '<circle r="22" fill="#FFFDF8" stroke="' + c + '" stroke-width="3" class="arc-h"/>' + ic;
          svg.appendChild(hd);
        }
        hd.setAttribute("transform", "translate(" + p[0].toFixed(1) + " " + p[1].toFixed(1) + ")");
        hd.firstChild.setAttribute("r", on ? 25 : 22);
      });
      if (point) { rt.textContent = hhmm(new Date(start)); rd.textContent = "il y a " + dur((now - start) / M); }
      else {
        rt.textContent = hhmm(new Date(start)) + " → " + (live ? "…" : hhmm(new Date(end)));
        rd.textContent = busy() ? "Chevauche une saisie déjà notée" : live ? "encore en cours, depuis " + dur((now - start) / M) : dur((end - start) / M);
      }
      svg.setAttribute("aria-label", rt.textContent);
      if (o.onChange) o.onChange(api.get());
    }
    // v0.20.1 (Axel, 17/12) : la poignée reste sous le doigt (suivi 1:1, sans plafond d'amplitude) et glisse en continu ;
    // la valeur s'accroche aux 5 min et la poignée s'y pose en douceur au relâché. Doigt au bord gauche (ou plus bas) :
    // la fenêtre recule en continu, de plus en plus vite, sans lâcher. Dessin limité à une fois par image.
    function fingerA(e) {
      var b = svg.getBoundingClientRect(), k = 396 / b.width, x = (e.clientX - b.left) * k - 18, y = (e.clientY - b.top) * k;
      var a = Math.atan2(cy - y, x - cx); if (a < 0) a = x < cx ? Math.PI : 0;   // sous l'arc : collé au bout le plus proche
      return { a: a, x: x, y: y, r: Math.sqrt((x - cx) * (x - cx) + (cy - y) * (cy - y)) };
    }
    function tAt(a) { return ws() + (1 - a / Math.PI) * span; }
    function snap(t) { return Math.round(t / STEP) * STEP; }
    function stopEdge() { edge = 0; }
    function frame(ts) {
      raf = 0; if (!drag || !lastE) return;
      var dt = edge ? Math.min(50, ts - edge) : 0, f = fingerA(lastE), a = Math.max(0, Math.min(Math.PI, f.a + grab)), tc = tAt(a);
      if (drag === "start") {
        // Bord gauche tenu : on remonte dans le temps (1 h en 0,6 s, puis plus vite), jusqu'à 24 h
        if (a >= Math.PI - 0.03 && span < 24 * 60 * M) {
          if (edge) { edgeHeld += dt; span = Math.min(24 * 60 * M, span + dt * (60 * M / 600) * Math.min(3, 1 + edgeHeld / 1500)); }
          edge = ts; tc = ws();
        } else { edge = 0; edgeHeld = 0; }
        var hi = point ? we : end - 10 * M;
        vis.s = Math.max(ws(), Math.min(hi, tc));
        start = Math.max(Math.ceil(ws() / STEP) * STEP, Math.min(hi, snap(vis.s)));
      } else {
        // Fenêtre qui s'arrête avant maintenant (modification) : bord droit tenu, elle avance jusqu'à maintenant
        if (a <= 0.03 && we < now) {
          if (edge) { var d = Math.min(now - we, dt * (30 * M / 600)); we += d; span += d; }
          edge = ts; tc = we;
        } else edge = 0;
        vis.e = Math.min(we, Math.max(start + 10 * M, tc));
        end = Math.min(we, Math.max(start + 10 * M, snap(vis.e)));
        if (we >= now && now - vis.e <= STEP / 2) end = vis.e = now;   // collée à « maintenant » : encore en cours
      }
      var hh = Math.floor((drag === "start" ? start : end) / 3600000);
      if (hh !== lastH) { if (lastH != null) vib(6); lastH = hh; }
      draw();
      if (edge) raf = requestAnimationFrame(frame);
    }
    function settle() {
      // La poignée glisse jusqu'à la valeur retenue (5 min), en 140 ms
      var from = { s: vis.s, e: vis.e }, t0 = 0;
      var step = function (ts) {
        if (drag) return;
        if (!t0) t0 = ts;
        var k = Math.min(1, (ts - t0) / 140), q = 1 - (1 - k) * (1 - k);
        vis.s = from.s == null ? null : from.s + (start - from.s) * q;
        vis.e = from.e == null ? null : from.e + (end - from.e) * q;
        if (k >= 1) vis.s = vis.e = null;
        draw();
        if (k < 1) raf = requestAnimationFrame(step); else raf = 0;
      };
      raf = requestAnimationFrame(step);
    }
    svg.addEventListener("pointerdown", function (e) {
      var f = fingerA(e);
      if (f.r < R - 48 || f.r > R + 48 || f.y > cy + 30) return;
      // La poignée la plus proche du doigt (à l'écran) ; à égalité, celle vers laquelle on part se décide au premier mouvement
      var ps = pt(ang(start), R), dS = Math.hypot(f.x - ps[0], f.y - ps[1]), dE = Infinity;
      if (!point) { var pe = pt(ang(end), R); dE = Math.hypot(f.x - pe[0], f.y - pe[1]); }
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      vis.s = vis.e = null;
      drag = dS <= dE ? "start" : "end"; lastE = e; edge = 0; edgeHeld = 0; lastH = null;
      grab = ang(drag === "start" ? start : end) - f.a;   // décalage gardé : la poignée ne saute pas sous le doigt
      if (Math.abs(grab) > 0.6) grab = 0;                  // toucher l'arc loin d'une poignée : elle vient sous le doigt
      try { svg.setPointerCapture(e.pointerId); } catch (x) { /* rien */ }
      e.preventDefault();
    });
    svg.addEventListener("pointermove", function (e) {
      if (!drag) return;
      lastE = e; if (!raf) raf = requestAnimationFrame(frame);
    });
    var up = function () {
      if (!drag) return;
      drag = null; lastE = null; stopEdge();
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      settle();
    };
    svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
    // Le geste reste dans l'arc : ni fermeture de la feuille, ni défilement
    ["touchstart", "touchmove"].forEach(function (n) { svg.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
    // Position de départ libre : on recule avant ce qui est déjà noté (pas en modification : on garde la saisie telle quelle)
    for (var i = 0; i < 6 && !o.edit && busy(); i++) {
      var hit = same.map(function (e) { return new Date(e.started_at).getTime(); }).filter(function (a) { return a < end; }).sort(function (a, b) { return b - a; })[0];
      if (hit == null) break;
      var len = end - start; end = Math.floor(hit / STEP) * STEP - STEP; start = end - len;
      if (start < ws()) { start = ws(); if (end <= start + 10 * M) break; }
    }
    var api = { el: el, get: function () { return { start: new Date(start), end: point || end >= now ? null : new Date(end), live: !point && end >= now, busy: busy() }; } };
    draw();
    return api;
  }
  // Feuille « après coup » ouverte par un appui long sur une bulle du +
  var AFTER = {
    sommeil: { t: "Sommeil, après coup", type: "sleep", data: {} },
    g: { t: "Sein gauche, après coup", type: "feed.breast", data: { side: "left" }, len: 15 }, d: { t: "Sein droit, après coup", type: "feed.breast", data: { side: "right" }, len: 15 },
    pipi: { t: "Pipi, après coup", type: "diaper", point: true, data: { pee: true, poo: false } },
    selles: { t: "Selles, après coup", type: "diaper", point: true, poo: false }, deux: { t: "Pipi et selles, après coup", type: "diaper", point: true, poo: true }
  };
  function sheetAfter(id) {
    var a = AFTER[id], M = 60000, now = Date.now();
    var save = h("button", { class: "btn primary full" });
    var dial = arcDial(a.type, { point: a.point, start: now - (a.point ? 40 : a.len ? 40 : 95) * M, end: now - (a.len ? 25 : 15) * M, onChange: function (v) {
      save.disabled = v.busy;
      save.textContent = a.point ? "Noter à " + hhmm(v.start) : v.live ? "Encore en cours, lancer le minuteur" : "Enregistrer, " + hhmm(v.start) + " à " + hhmm(v.end);
    } });
    save.onclick = function () {
      var v = dial.get(); if (v.busy) return;
      if (id === "selles" || id === "deux") { sheetPoo(a.poo, v.start); return; }
      if (a.point) logEvent(a.type, a.data, { started: v.start });
      else if (v.live) logEvent(a.type, a.data, { running: true, started: v.start });
      else logEvent(a.type, a.data, { started: v.start, ended: v.end });
    };
    dial.get(); save.textContent = save.textContent || "Enregistrer";
    openSheet(a.t, h("div", { class: "stack" }, entryPicker(), dial.el,
      h("p", { class: "small muted arc-hint", text: a.point ? "Glissez le point à l'heure du change." : "Glissez le début et la fin. Fin sur « maintenant » : encore en cours. Tenez le début au bord gauche pour remonter plus loin." }),
      save));
    var v0 = dial.get(); save.disabled = v0.busy;
    save.textContent = a.point ? "Noter à " + hhmm(v0.start) : v0.live ? "Encore en cours, lancer le minuteur" : "Enregistrer, " + hhmm(v0.start) + " à " + hhmm(v0.end);
  }
  function timeToday(v) { var p = v.split(":"), d = new Date(); d.setHours(+p[0], +p[1], 0, 0); if (d > new Date()) d = new Date(d.getTime() - 86400000); return d; }

  function sheetPlus() {
    openSheet("Plus", h("div", { class: "stack" }, entryPicker(),
      h("div", { class: "big3" },
        h("button", { class: "bigbtn couche", onclick: function () { logEvent("bath", {}, {}); }, text: "Bain" }),
        h("button", { class: "bigbtn neutral", onclick: sheetNote, text: "Note" })),
      h("div", { class: "big3" },
        h("button", { class: "bigbtn sante", onclick: sheetTemp, text: "Température" }),
        h("button", { class: "bigbtn sante", onclick: function () { sheetGrowth(); }, text: "Poids, taille" }),
        h("button", { class: "bigbtn repas", onclick: sheetPump, text: "Tire-lait" }))));
  }
  // Modifier une saisie déjà notée (appui long sur la ligne) : mêmes réglages que la saisie, déjà remplis
  var EDIT_TITLE = { "feed.bottle": "Modifier le biberon", "feed.pump": "Modifier le tire-lait", "feed.breast": "Modifier la tétée", diaper: "Modifier la couche",
    sleep: "Modifier le sommeil", cry: "Modifier les pleurs", note: "Modifier la note", bath: "Modifier le bain" };
  function sheetEdit(e) {
    var M = 60000, d0 = e.data || {}, timed = e.type === "sleep" || e.type === "cry" || e.type === "feed.breast";
    var st0 = new Date(e.started_at).getTime(), age = Date.now() - st0;
    var parts = [], getData = function () { return {}; }, getTime = null, check = function () { return null; };
    var save = h("button", { class: "btn primary", text: "Enregistrer" });
    // Heure : arc (début et fin) pour ce qui dure, règle pour le reste ; au-delà de 24 h, l'heure reste celle notée
    if (timed && age < 23 * 60 * M) {
      // Début et fin inchangés : on garde la saisie telle quelle, même si elle chevauchait déjà une autre
      var moved = function (v) { return v.start.getTime() !== st0 || (v.live ? !!e.ended_at : !e.ended_at || v.end.getTime() !== new Date(e.ended_at).getTime()); };
      var en0 = e.ended_at ? new Date(e.ended_at).getTime() : Date.now() + 5 * M;
      var we0 = Math.ceil(Math.min(Date.now(), en0 + 45 * M) / (15 * M)) * 15 * M;   // un peu après la fin, jamais après maintenant
      var dial = arcDial(e.type, { edit: true, skip: e.id, child: e.child_id, start: st0, end: en0, we: we0,
        span: Math.min(24 * 60 * M, Math.max(3 * 60 * M, Math.ceil((we0 - st0 + 45 * M) / (15 * M)) * 15 * M)),
        onChange: function (v) { save.disabled = v.busy && moved(v); } });
      parts.push(dial.el);
      getTime = function () { var v = dial.get(); if (!moved(v)) return { started_at: e.started_at, ended_at: e.ended_at }; return v.busy ? null : { started_at: v.start.toISOString(), ended_at: v.live ? null : v.end.toISOString() }; };
    } else if (!timed && age < 24 * 60 * M) {
      var t = timeChooser(new Date(st0));
      parts.push(t.el);
      // Heure non touchée : on garde l'heure exacte notée (la règle arrondit à la minute)
      getTime = function () { var w = t.value(); return Math.abs(w.getTime() - st0) < 60000 ? { started_at: e.started_at, ended_at: e.ended_at } : { started_at: w.toISOString(), ended_at: w.toISOString() }; };
    } else {
      parts.push(h("p", { class: "small muted", text: "Noté " + dayLabel(e.started_at).toLowerCase() + " à " + hhmm(e.started_at) + (e.ended_at && timed ? " jusqu'à " + hhmm(e.ended_at) : "") + ". L'heure se modifie jusqu'à 24 h après la saisie." }));
    }
    if (e.type === "feed.bottle") {
      var milkV = d0.milk || null, milkSeg = h("div", { class: "seg bd-milkseg", role: "group", "aria-label": "Lait" });
      var drawMilk = function () { fill(milkSeg, [["breastmilk", "Lait maternel"], ["formula", "Lait infantile"]].map(function (o) {
        return h("button", { type: "button", "aria-pressed": milkV === o[0] ? "true" : "false", onclick: function () { milkV = milkV === o[0] ? null : o[0]; drawMilk(); }, text: o[1] }); })); };
      drawMilk();
      var bd = bottleDial(d0.ml != null ? d0.ml : 90);
      parts.unshift(bd.el, milkSeg);
      getData = function () { var d = { ml: bd.value(), brand: d0.brand, teat: d0.teat }; if (milkV) d.milk = milkV; else d.milk = undefined; return d; };
    } else if (e.type === "feed.pump") {
      var pml = selectField("Quantité", { 20: "20 ml", 40: "40 ml", 60: "60 ml", 80: "80 ml", 100: "100 ml", 120: "120 ml", 150: "150 ml" }, null, d0.ml);
      var pside = selectField("Côté", { left: "Gauche", right: "Droit", both: "Les deux" }, null, d0.side);
      parts.unshift(pml.el, pside.el);
      getData = function () { return { ml: pml.value() ? parseInt(pml.value(), 10) : undefined, side: pside.value() || undefined }; };
    } else if (e.type === "feed.breast") {
      var side = d0.side || "left", sideSeg = h("div", { class: "seg" });
      var drawSide = function () { fill(sideSeg, [["left", "Gauche"], ["right", "Droit"], ["both", "Les deux"]].map(function (o) { return h("button", { type: "button", "aria-pressed": side === o[0] ? "true" : "false", onclick: function () { side = o[0]; drawSide(); }, text: o[1] }); })); };
      drawSide(); parts.unshift(sideSeg);
      getData = function () { return { side: side }; };
    } else if (e.type === "diaper") {
      var kind = d0.pee && d0.poo ? "deux" : d0.poo ? "selles" : "pipi";
      var color = pickChips(COLORS, COLOR_SWATCH, d0.color), texture = pickChips(TEXTURES, null, d0.texture);
      var det = h("div", { class: "stack" }, h("div", { class: "field" }, h("span", { text: "Couleur" }), color.el), h("div", { class: "field" }, h("span", { text: "Aspect" }), texture.el));
      var kSeg = h("div", { class: "seg" });
      var drawKind = function () { det.hidden = kind === "pipi"; fill(kSeg, [["pipi", "Pipi"], ["selles", "Selles"], ["deux", "Les deux"]].map(function (o) { return h("button", { type: "button", "aria-pressed": kind === o[0] ? "true" : "false", onclick: function () { kind = o[0]; drawKind(); }, text: o[1] }); })); };
      drawKind(); parts.unshift(kSeg, det);
      getData = function () { var poo = kind !== "pipi"; return { pee: kind !== "selles", poo: poo, color: poo && color.value() || undefined, texture: poo && texture.value() || undefined }; };
    } else if (e.type === "sleep") {
      var place = selectField("Lieu", PLACES, null, d0.place);
      parts.unshift(place.el);
      getData = function () { return { place: place.value() || undefined }; };
    } else if (e.type === "obs") {
      var osg = d0.sign, olv = d0.level || 2, oSeg = h("div", { class: "chips obs-chips" }), lSeg = h("div", { class: "seg" });
      var ota = h("textarea", { class: "input", maxlength: 400, placeholder: "Précisions (facultatif)" }); ota.value = d0.note || "";
      var drawO = function () {
        fill(oSeg, Object.keys(SIGNS).concat(d0.sign === "none" || d0.sign === "autre" ? [d0.sign] : []).map(function (k) { return h("button", { type: "button", class: "chip obs-chip", "aria-pressed": osg === k ? "true" : "false", onclick: function () { osg = k; drawO(); } }, SIGNS[k] ? signIcon(k, 28) : null, h("span", { text: SIGNS[k] ? SIGNS[k][0] : signName(d0) })); }));
        lSeg.hidden = osg === "none" || d0.night;
        fill(lSeg, [1, 2, 3].map(function (v) { return h("button", { type: "button", "aria-pressed": olv === v ? "true" : "false", onclick: function () { olv = v; drawO(); }, text: LEVELS3[v] }); }));
      };
      drawO(); parts.unshift(oSeg, lSeg, ota);
      getData = function () { var nd = Object.assign({}, d0, { sign: osg, level: osg === "none" ? undefined : d0.night ? d0.level : olv, note: ota.value.trim() || undefined }); return { sign: nd.sign, level: nd.level, note: nd.note, text: obsText(nd, nd.note) }; };
    } else if (e.type === "feed.solid") {
      var sp = solidEditParts(d0);
      parts.unshift.apply(parts, sp.els);
      getData = sp.data;
    } else if (e.type === "note") {
      var ta = h("textarea", { class: "input", maxlength: 500 }); ta.value = d0.text || "";
      parts.unshift(ta);
      getData = function () { return { text: ta.value.trim() }; };
      check = function () { return ta.value.trim() ? null : "La note est vide."; };
    }
    var twin = d0.twin_group && S.children.length > 1 ? h("p", { class: "small muted", text: "Seule la saisie de " + ((S.children.find(function (c) { return c.id === e.child_id; }) || {}).first_name || "cet enfant") + " est modifiée." }) : null;
    save.onclick = async function () {
      var err = check(); if (err) { toast(err, { error: true }); return; }
      var patch = {}, tm = getTime ? getTime() : {};
      if (tm === null) return;
      Object.assign(patch, tm);
      var d = Object.assign({}, d0), nd = getData();
      Object.keys(nd).forEach(function (k) { if (nd[k] === undefined) delete d[k]; else d[k] = nd[k]; });
      patch.data = d;
      save.disabled = true;
      var old = { started_at: e.started_at, ended_at: e.ended_at, data: e.data };
      var r = await sb.from("events").update(patch).eq("id", e.id).select().single();
      save.disabled = false;
      if (r.error) { toast(errMsg(r.error), { error: true }); return; }
      var resort = function () { S.events.sort(function (a, b) { return new Date(b.started_at) - new Date(a.started_at); }); };
      replaceEvent(r.data); resort();
      S.fresh = { id: r.data.id, cat: CAT[r.data.type], t: Date.now() };
      track("edit", e.type);
      closeSheet(); route();
      toast("Modifié : " + label(r.data) + " · " + hhmm(r.data.started_at), { action: { label: "Annuler", fn: async function () {
        var u = await sb.from("events").update(old).eq("id", e.id).select().single();
        if (!u.error) { replaceEvent(u.data); resort(); route(); }
      } } });
    };
    openSheet(EDIT_TITLE[e.type] || "Modifier la saisie", h("div", { class: "stack edit-sheet" }, parts, twin,
      h("div", { class: "edit-acts" },
        h("button", { class: "btn ghost edit-del", "aria-label": "Supprimer cette saisie", onclick: function () { closeSheet(); removeEvent(e); } }, icon("trash", 18), h("span", { text: "Supprimer" })),
        save)));
  }
  function sheetPooRead(e) {
    var d = e.data || {}, who = S.profiles[e.created_by];
    var frame = h("button", { type: "button", class: "pr-frame", "aria-label": "Voir la photo en grand" }, h("span", { class: "pr-load", text: "Chargement de la photo…" }));
    var share = h("button", { class: "btn", hidden: true, text: "Partager" });
    var drop = h("button", { class: "btn ghost small pr-drop", hidden: true, text: "Retirer la photo" });
    var url = POO_PHOTO[e.id] || null;
    function show() {
      if (!url) { fill(frame, h("span", { class: "pr-load", text: photoExpired(e) ? "Photo supprimée automatiquement après 1 mois" : "Photo introuvable" })); return; }
      fill(frame, h("img", { src: url, alt: "Photo des selles" }));
      frame.onclick = function () { photoViewer(url); };
      try {
        var file = dataUrlFile(url, "selles-" + hhmm(e.started_at).replace(":", "h") + ".jpg");
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          share.hidden = false;
          share.onclick = function () { navigator.share({ files: [file], title: "Selles · " + hhmm(e.started_at) }).catch(function () { /* annulé */ }); track("action", "photo_selles_partagee"); };
        }
      } catch (x) { /* partage indisponible */ }
      drop.hidden = !fab.canWrite;
    }
    drop.onclick = async function () {
      var r = await sb.from("event_photos").delete().eq("event_id", e.id);
      if (r.error) { toast(errMsg(r.error), { error: true }); return; }
      var nd = Object.assign({}, d); delete nd.photo;
      var u = await sb.from("events").update({ data: nd }).eq("id", e.id).select().single();
      if (!u.error) replaceEvent(u.data);
      delete POO_PHOTO[e.id]; closeSheet(); route(); toast("Photo retirée");
    };
    var tags = [d.color ? COLORS[d.color] : null, d.texture ? TEXTURES[d.texture] : null].filter(Boolean);
    openSheet((d.pee ? "Pipi et selles" : "Selles") + " · " + hhmm(e.started_at), h("div", { class: "stack pr-sheet" },
      frame,
      tags.length ? h("div", { class: "pr-tags" }, tags.map(function (t) { return h("span", { text: t }); })) : null,
      h("p", { class: "small muted", text: fmtDayLong(e.started_at) + " à " + hhmm(e.started_at) + (who ? " · notée par " + who : "") }),
      h("div", { class: "big2" }, share, fab.canWrite ? h("button", { class: "btn primary", onclick: function () { sheetEdit(e); }, text: "Modifier" }) : null),
      drop));
    if (url) show();
    else sb.from("event_photos").select("photo").eq("event_id", e.id).maybeSingle().then(function (r) {
      if (r.data && r.data.photo) { url = POO_PHOTO[e.id] = r.data.photo; }
      show();
    });
  }
  function dataUrlFile(url, name) {
    var b = atob(url.split(",")[1]), a = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return new File([a], name, { type: "image/jpeg" });
  }
  // Photo en grand : pincer pour zoomer, glisser pour déplacer, toucher deux fois pour revenir
  function photoViewer(url) {
    var z = 1, x = 0, y = 0, pts = {}, st = null, lastTap = 0;
    var img = h("img", { src: url, alt: "Photo des selles", class: "pv-img" });
    function apply() { img.style.transform = "translate(" + x + "px," + y + "px) scale(" + z + ")"; }
    var stage = h("div", { class: "pv-stage" }, img);
    stage.addEventListener("pointerdown", function (ev) {
      stage.setPointerCapture(ev.pointerId); pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY }; st = null;
      var now = Date.now(); if (now - lastTap < 300) { z = z > 1 ? 1 : 2.5; x = y = 0; apply(); } lastTap = now;
    });
    stage.addEventListener("pointermove", function (ev) {
      if (!pts[ev.pointerId]) return;
      var ids = Object.keys(pts);
      if (ids.length === 1 && z > 1) { x += ev.clientX - pts[ev.pointerId].x; y += ev.clientY - pts[ev.pointerId].y; }
      pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      if (ids.length === 2) {
        var a = pts[ids[0]], b = pts[ids[1]], dd = Math.hypot(a.x - b.x, a.y - b.y);
        if (!st) st = { d: dd, z: z }; else z = Math.min(5, Math.max(1, st.z * dd / st.d));
        if (z === 1) { x = y = 0; }
      }
      apply();
    });
    ["pointerup", "pointercancel"].forEach(function (t) { stage.addEventListener(t, function (ev) { delete pts[ev.pointerId]; st = null; }); });
    stage.addEventListener("touchmove", function (ev) { ev.preventDefault(); }, { passive: false });
    var root = h("div", { class: "pv", role: "dialog", "aria-modal": "true", "aria-label": "Photo en grand", "data-nodrag": "" },
      h("div", { class: "crop-bar" }, h("span"), h("button", { type: "button", class: "crop-btn ok", onclick: function () { root.remove(); }, text: "Fermer" })),
      stage, h("p", { class: "crop-hint", text: "Pincez pour zoomer, touchez deux fois pour revenir." }));
    document.body.append(root);
  }
  function sheetNoteRead(e) {
    var who = S.profiles[e.created_by];
    openSheet("Note", h("div", { class: "stack" },
      h("p", { class: "note-read", text: (e.data && e.data.text) || "" }),
      h("span", { class: "small muted", text: [dayLabel(e.started_at) + " à " + hhmm(e.started_at), who ? "par " + who : null].filter(Boolean).join(" · ") })));
  }
  function sheetNote() {
    var ta = h("textarea", { class: "input", maxlength: 500, placeholder: "Ce qui s'est passé, une question pour le pédiatre..." });
    openSheet("Note", h("div", { class: "stack" }, entryPicker(), ta, h("button", { class: "btn primary full", onclick: function () { if (ta.value.trim()) logEvent("note", { text: ta.value.trim() }); }, text: "Enregistrer la note" })));
  }
  // list : [[type, valeur], …] envoyées ensemble ; at : moment de la mesure (maintenant si absent)
  async function saveMeasure(list, method, at) {
    var done = sendLock("mesure:" + S.child.id + ":" + JSON.stringify(list)), ok = false;
    if (!done) return false;
    try { ok = await sendMeasure(list, method, at); } finally { done(ok); }
    return ok;
  }
  function measSort(l) { return l.sort(function (a, b) { return new Date(b.measured_at) - new Date(a.measured_at); }); }
  async function sendMeasure(list, method, at) {
    var iso = (at || new Date()).toISOString();
    var r = await health.from("measurements").insert(list.map(function (x) {
      var row = { family_id: S.family.id, child_id: S.child.id, kind: x[0], value: x[1], measured_at: iso };
      if (method) row.method = method;
      return row;
    })).select("id, kind, value, method, measured_at, created_by");
    if (r.error) { toast(errMsg(r.error), { error: true }); return false; }
    if (r.data && MEAS) MEAS = measSort(r.data.concat(MEAS)); else MEAS = null;
    closeSheet(); route(); return true;
  }
  function sheetTemp() {
    var inp = h("input", { class: "input", type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "37,2" });
    var method = selectField("Prise", { rectal: "Rectale", axillary: "Sous le bras", ear: "Auriculaire", forehead: "Frontale" });
    openSheet("Température", h("div", { class: "stack" }, h("label", { class: "field" }, h("span", { text: "Température en °C" }), inp), method.el,
      h("button", { class: "btn primary full", onclick: async function () {
        var v = parseFloat(String(inp.value).replace(",", "."));
        if (!(v >= 30 && v <= 44)) { toast("Température invalide.", { error: true }); return; }
        if (await saveMeasure([["temp_dc", Math.round(v * 10)]], method.value())) {
          var young = S.child.birth_date && (Date.now() - new Date(S.child.birth_date)) < 91 * 86400000;
          if (v >= 38 && young) toast("38 °C ou plus avant 3 mois : consultez un médecin rapidement. Urgence : 15 ou 112.", { error: true });
          else toast("Température notée : " + String(v).replace(".", ",") + NB + "°C");
        }
      }, text: "Enregistrer" })));
  }
  // Jour d'une mesure : aujourd'hui par défaut, ou un jour passé (carnet de santé, visite d'hier). Rend null si la date ne va pas.
  function dayField(initial) {
    var first = initial ? isoDate(initial) : isoDate(new Date()), born = S.child.birth_date;
    var inp = h("input", { class: "input", type: "date", value: first, max: isoDate(new Date()), min: born || null });
    return { el: h("label", { class: "field" }, h("span", { text: "Date de la mesure" }), inp), value: function () {
      var v = inp.value, today = isoDate(new Date());
      if (!v) { toast("Choisissez la date de la mesure.", { error: true }); return null; }
      if (v > today) { toast("Cette date n'est pas encore passée.", { error: true }); return null; }
      if (born && v < born) { toast("Cette date est avant la naissance.", { error: true }); return null; }
      if (initial && v === first) return new Date(initial);
      return v === today ? new Date() : atLocal(v, "12:00");
    } };
  }
  function growthNum(inp) { return parseFloat(String(inp.value).trim().replace(",", ".")); }
  function growthBad(kind, v) {
    if (kind === "weight_g" ? v >= 0.3 && v <= 40 : v >= 20 && v <= 150) return false;
    toast(kind === "weight_g" ? "Poids invalide : notez-le en kilos, par exemple 3,42." : "Taille invalide : notez-la en centimètres, par exemple 52,5.", { error: true });
    return true;
  }
  // Poids et taille se notent ensemble ou l'un sans l'autre, comme à la visite
  function sheetGrowth() {
    var kg = h("input", { class: "input", type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "3,42" });
    var cm = h("input", { class: "input", type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "52,5" });
    var day = dayField();
    openSheet("Poids et taille", h("div", { class: "stack growth-sheet" },
      h("div", { class: "kid-2col" }, h("label", { class: "field" }, h("span", { text: "Poids en kg" }), kg), h("label", { class: "field" }, h("span", { text: "Taille en cm" }), cm)),
      h("div", { class: "kid-2col one" }, day.el),
      h("button", { class: "btn primary full", onclick: async function () {
        var list = [];
        if (!kg.value.trim() && !cm.value.trim()) { toast("Notez un poids, une taille ou les deux.", { error: true }); kg.focus(); return; }
        if (kg.value.trim()) { var w = growthNum(kg); if (growthBad("weight_g", w)) return; list.push(["weight_g", Math.round(w * 1000)]); }
        if (cm.value.trim()) { var l = growthNum(cm); if (growthBad("length_mm", l)) return; list.push(["length_mm", Math.round(l * 10)]); }
        var at = day.value(); if (!at) return;
        if (await saveMeasure(list, "home", at)) toast(list.map(function (x) { return measName({ kind: x[0] }) + " " + measVal({ kind: x[0], value: x[1] }); }).join(", ") + " : c'est noté");
      }, text: "Enregistrer" })));
  }

  /* ---------- Graphiques et frises (vides tant qu'il n'y a pas de données) ---------- */
  var DAY_MS = 86400000;
  var DAYS_SHORT = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
  function isFeed(e) { return e.type === "feed.breast" || e.type === "feed.bottle"; }
  function evEnd(e) { return e.ended_at ? new Date(e.ended_at).getTime() : Date.now(); }
  // Morceaux d'événements dans une journée donnée, en heures (0 à 24)
  function inDay(dayStart, pred) {
    var a0 = dayStart, b0 = dayStart + DAY_MS;
    return S.events.filter(pred).map(function (e) {
      var a = new Date(e.started_at).getTime(), b = Math.max(a, evEnd(e));
      if (b < a0 || a >= b0) return null;
      return { e: e, a: (Math.max(a, a0) - a0) / 3600000, b: (Math.min(b, b0) - a0) / 3600000, min: (Math.min(b, b0) - Math.max(a, a0)) / 60000 };
    }).filter(Boolean);
  }
  function startsIn(dayStart, pred) {
    return S.events.filter(function (e) { var t = new Date(e.started_at).getTime(); return pred(e) && t >= dayStart && t < dayStart + DAY_MS; });
  }
  function last7() { var t = startOfDay(new Date()).getTime(), out = []; for (var i = 6; i >= 0; i--) out.push(t - i * DAY_MS); return out; }
  function pct(x) { return (Math.max(0, Math.min(24, x)) / 24 * 100).toFixed(2) + "%"; }
  function hourAxis() { return h("div", { class: "axis" }, ["0 h", "6 h", "12 h", "18 h", "24 h"].map(function (t) { return h("span", { text: t }); })); }
  function legend(items) { return h("div", { class: "legend" }, items.map(function (it) { return h("span", null, h("i", { class: it[0] }), it[1]); })); }

  // Frise horizontale d'une journée : sommeils en blocs, repas en points, couches en carrés
  function dayStrip(dayStart, opts) {
    opts = opts || {};
    var track = h("div", { class: "strip" + (opts.compact ? " compact" : "") + (ENTER ? " draw" : ""), role: "img", "aria-label": opts.label || "Frise des 24 heures" }, h("div", { class: "bar" }));
    var n = 0, mark = function (e, cls) { var a = freshAge(e.id); return a != null ? { cls: cls + " pop", age: -a + "ms" } : { cls: cls, age: null }; };
    inDay(dayStart, function (e) { return e.type === "sleep"; }).forEach(function (s) {
      var m = mark(s.e, "seg-sleep" + (s.e.ended_at ? "" : " on"));
      track.append(h("div", { class: m.cls, vars: { left: pct(s.a), width: "max(3px, " + pct(s.b - s.a) + ")", "--i": n++, "--age": m.age } }));
    });
    startsIn(dayStart, isFeed).forEach(function (e) { var m = mark(e, "dot-feed"); track.append(h("div", { class: m.cls, vars: { left: pct((new Date(e.started_at) - dayStart) / 3600000), "--i": n++, "--age": m.age } })); });
    if (!opts.compact) startsIn(dayStart, function (e) { return e.type === "diaper"; }).forEach(function (e) { var m = mark(e, "dot-diaper"); track.append(h("div", { class: m.cls, vars: { left: pct((new Date(e.started_at) - dayStart) / 3600000), "--i": n++, "--age": m.age } })); });
    if (dayStart === startOfDay(new Date()).getTime()) track.append(h("div", { class: "now", vars: { left: pct((Date.now() - dayStart) / 3600000) } }));
    return track;
  }

  /* Prédiction du prochain endormissement : quantiles conditionnels à noyau.
     Chaque éveil passé pèse selon (1) la proximité de l'heure du réveil (écart type 40 min),
     (2) sa récence (demi-vie 7 jours, 21 jours max), (3) la ressemblance de la durée du sommeil
     qui l'a précédé (écart type 0,7 en log). Au démarrage, des éveils de bébés du même âge
     (±15 jours, carnets publics, js/sleep-prior.js) pèsent l'équivalent de 2 jours d'observations,
     puis s'effacent devant les données de l'enfant. Fourchette = quantiles 5 % et 95 %
     (environ 80 % de couverture mesurée). Recalculé en continu : seuls les éveils plus longs que
     l'éveil en cours comptent, et un repas noté pendant l'éveil ancre une seconde estimation
     (délai repas -> endormissement), moyennée avec la première. Voir claude/algorithme-sommeil.md. */
  var NAP_K = { tod: 40, half: 7, days: 21, ld: 0.7, prior: 2, ageWin: 15 };
  function sleepEpisodes() {
    var seen = {}, eps = [];
    function add(e) { if (!e.ended_at || seen[e.id] || (e.type && e.type !== "sleep")) return; seen[e.id] = 1; var a = new Date(e.started_at).getTime(), b = new Date(e.ended_at).getTime(); if (b > a) eps.push([a, b]); }
    S.events.forEach(function (e) { if (e.type === "sleep") add(e); });
    if (sleepHist.child === (S.child && S.child.id)) sleepHist.rows.forEach(add);
    eps.sort(function (x, y) { return x[0] - y[0]; });
    var out = [];
    eps.forEach(function (e) { var l = out[out.length - 1]; if (l && e[0] - l[1] <= 10 * 60000) l[1] = Math.max(l[1], e[1]); else out.push(e.slice()); });
    return out;
  }
  function feedTimes() {
    var seen = {}, out = [];
    function add(e) { if (!isFeed(e) || seen[e.id]) return; seen[e.id] = 1; out.push(new Date(e.started_at).getTime()); }
    S.events.forEach(add);
    if (sleepHist.child === (S.child && S.child.id)) sleepHist.rows.forEach(add);
    return out.sort(function (a, b) { return a - b; });
  }
  function todMin(ms) { var d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); }
  function wq(rows, ps) {
    rows.sort(function (x, y) { return x[0] - y[0]; });
    var tot = rows.reduce(function (s, r) { return s + r[1]; }, 0), out = [];
    ps.forEach(function (p) { var c = 0; for (var i = 0; i < rows.length; i++) { c += rows[i][1]; if (c / tot >= p) { out.push(rows[i][0]); return; } } out.push(rows[rows.length - 1][0]); });
    return out;
  }
  function nextNap() {
    var eps = sleepEpisodes();
    if (!eps.length) return null;
    var last = eps[eps.length - 1], t = last[1], tod = todMin(t), ld = Math.log(Math.max(1, (last[1] - last[0]) / 60000));
    function kw(wTod, wLd) { var d = ((wTod - tod) % 1440 + 2160) % 1440 - 720, l = wLd - ld; return Math.exp(-0.5 * (d / NAP_K.tod) * (d / NAP_K.tod)) * Math.exp(-0.5 * (l / NAP_K.ld) * (l / NAP_K.ld)); }
    var rows = [], own = 0, ownW = 0, days = {};
    for (var i = 0; i < eps.length - 1; i++) {
      var w0 = eps[i][1];
      if (t - w0 > NAP_K.days * 86400000) continue;
      var g = (eps[i + 1][0] - w0) / 60000;
      if (g < 1 || g > 480) continue;
      var w = kw(todMin(w0), Math.log(Math.max(1, (eps[i][1] - eps[i][0]) / 60000))) * Math.pow(0.5, (t - w0) / (NAP_K.half * 86400000));
      rows.push([g, w]); own++; ownW += w; days[new Date(w0).toDateString()] = 1;
    }
    var prior = 0, P = window.GLOUPS_PRIOR, bd = S.child && S.child.birth_date ? new Date(S.child.birth_date + "T00:00:00").getTime() : null;
    if (P && bd != null) {
      var age = (t - bd) / 86400000, sel = [];
      for (var j = 0; j < P.length; j += 4) if (Math.abs(P[j] - age) <= NAP_K.ageWin) sel.push(j);
      if (sel.length) {
        var each = NAP_K.prior * 12 / sel.length;
        sel.forEach(function (j) { var w = each * kw(P[j + 1] * 5, P[j + 2] / 10); if (w > 0) { rows.push([P[j + 3], w]); prior += w; } });
      }
    }
    var tot = ownW + prior;
    if (tot < 1e-6) {
      if (own < 3) return null;
      rows.forEach(function (r) { r[1] = 1; }); tot = ownW = rows.length; // aucun éveil comparable : moyenne simple
    }
    // Encore éveillé maintenant : on ne garde que les éveils plus longs que l'éveil en cours
    var now = Date.now(), el = Math.max(0, (now - t) / 60000), over = false, Q = [0.05, 0.5, 0.95], q;
    var cond = el > 0 ? rows.filter(function (r) { return r[0] > el; }) : rows;
    if (cond.length && cond.reduce(function (s, r) { return s + r[1]; }, 0) > 1e-9) q = wq(cond, Q);
    else { q = [el, el, el + 10]; over = true; }
    // Ancrage sur le dernier repas de l'éveil : délais repas -> endormissement des 3 dernières semaines
    var fts = feedTimes(), lastF = null;
    for (var a = fts.length - 1; a >= 0; a--) { if (fts[a] <= now && fts[a] >= t) { lastF = fts[a]; break; } if (fts[a] < t) break; }
    if (lastF != null && !over) {
      var fr = [], fTod = todMin(lastF), sinceF = (now - lastF) / 60000, k = 0;
      fts.forEach(function (fp) {
        if (fp >= t || t - fp > NAP_K.days * 86400000) return;
        while (k < eps.length && eps[k][0] <= fp) k++;
        if (k >= eps.length || k === 0 || eps[k - 1][1] > fp) return;
        var dl = (eps[k][0] - fp) / 60000; if (dl < 0 || dl > 480 || dl <= sinceF) return;
        var dd = ((todMin(fp) - fTod) % 1440 + 2160) % 1440 - 720;
        var w = Math.pow(0.5, (t - fp) / (NAP_K.half * 86400000)) * Math.exp(-0.5 * (dd / NAP_K.tod) * (dd / NAP_K.tod));
        if (w > 0) fr.push([dl, w]);
      });
      if (fr.length >= 3) {
        var qf = wq(fr, Q), off = (lastF - t) / 60000;
        q = q.map(function (x, n) { return (x + qf[n] + off) / 2; });
        q[0] = Math.max(q[0], el);
      }
    }
    var lo = Math.min(q[0], q[1] - 10), hi = Math.max(q[2], q[1] + 10);
    var from = new Date(t);
    return { from: from, at: new Date(t + q[1] * 60000), lo: new Date(t + lo * 60000), hi: new Date(t + hi * 60000),
      width: over ? 999 : hi - lo, ownShare: tot ? ownW / tot : 0, days: Object.keys(days).length, n: own, fed: lastF != null };
  }
  function sheetNapHelp() {
    track("action", "aide_prediction");
    var li = function (b, t) { return h("li", null, h("b", { text: b }), " " + t); };
    openSheet("Comment c'est calculé", h("div", { class: "stack nap-help-body" },
      h("p", { text: "Fondé sur la recherche sur le sommeil du nourrisson et vérifié sur de vrais carnets de bébés." }),
      h("ul", null,
        li("Méthode :", "quantiles conditionnels, retenue face au modèle de référence à deux processus (Borbély)."),
        li("Données :", "ses éveils à la même heure, la durée du dernier sommeil, le dernier repas."),
        li("Vérifié :", "plus de 8 000 sommeils, 25 min d'écart moyen, deux fois moins que la méthode simple ; 8 fois sur 10 dans la fourchette."),
        li("Son âge :", "l'horloge jour/nuit s'installe entre 6 et 18 semaines ; au début, Gloups s'appuie aussi sur des bébés du même âge.")),
      h("p", { class: "small", text: "Indicatif, ne remplace pas un avis médical. Sources : Borbély 1982, Galland 2012, Joseph 2015, Mindell 2016." })));
  }
  function napCard(canWrite) {
    var n = nextNap();
    var p = n ? Math.max(0, Math.min(1, (Date.now() - n.from) / Math.max(1, n.at - n.from))) : 0;
    var due = n && Date.now() >= n.at.getTime() - 5 * 60000;
    var ring = document.createElementNS(SVGNS, "svg");
    ring.setAttribute("viewBox", "0 0 72 72"); ring.setAttribute("class", "nap-ring" + (ENTER ? " draw" : "")); ring.setAttribute("aria-hidden", "true");
    [["nap-track", 0], ["nap-prog", 1]].forEach(function (c) {
      var ci = document.createElementNS(SVGNS, "circle");
      ci.setAttribute("cx", "36"); ci.setAttribute("cy", "36"); ci.setAttribute("r", "32"); ci.setAttribute("pathLength", "100"); ci.setAttribute("class", c[0]);
      if (c[1]) ci.style.setProperty("--off", (100 - p * 100).toFixed(1));
      ring.appendChild(ci);
    });
    var moon = canWrite ? h("button", { class: "nap-btn", "aria-label": "Il s'endort maintenant", onclick: sheetSleep }, icon("moon", 24)) : h("span", { class: "nap-btn", "aria-hidden": "true" }, icon("moon", 24));
    var hr = n ? new Date(Math.max(Date.now(), n.at.getTime())).getHours() : 12, night = hr >= 19 || hr < 6;
    var conf = n ? (n.width <= 40 ? "Fiable" : n.width <= 90 ? "Assez fiable" : "Indicatif") : "";
    var why = !n ? (S.child && S.child.birth_date ? "Estimée dès le premier sommeil noté" : "Estimée dès 3 sommeils notés")
      : conf + " · " + (n.ownShare < 0.5 ? "bébés de son âge" : n.days >= 21 ? "sur 3 semaines" : n.days > 1 ? "sur " + n.days + " jours" : "sur 1 jour");
    return h("section", { class: "nap" + (due ? " due" : ""), "aria-label": night ? "Prochain endormissement" : "Prochaine sieste" },
      h("div", { class: "stack", vars: { gap: "4px", "min-width": "0" } },
        h("span", { class: "k", text: night ? "Endormissement estimé" : "Prochaine sieste estimée" }),
        h("span", { class: "v", text: n ? (Date.now() >= n.at.getTime() ? "maintenant" : "vers " + hhmm(n.at)) : "à venir" }),
        n ? h("span", { class: "s nap-range" }, "Entre " + hhmm(n.lo) + " et " + hhmm(n.hi),
          h("button", { class: "nap-help", "aria-label": "Comment cette estimation est calculée", onclick: sheetNapHelp, text: "?" })) : null,
        h("span", { class: "s", text: why })),
      h("div", { class: "nap-dial" }, ring, moon));
  }

  // Histogramme sur 7 jours avec bande de repère ; chaque jour et le total s'ouvrent au toucher (v0.19.0)
  function barChart(o) {
    var max = o.max, chart = h("div", { class: "bars" + (ENTER ? " rise" : "") });
    if (o.band) chart.append(h("div", { class: "band " + o.cls, vars: { bottom: (o.band[0] / max * 100) + "%", height: ((o.band[1] - o.band[0]) / max * 100) + "%" } }),
      h("span", { class: "band-l " + o.cls, vars: { bottom: (o.band[1] / max * 100) + "%" }, text: o.bandLabel }));
    var dayName = function (i) { return i === 6 ? "aujourd'hui" : fmtDayLong(o.days[i]); };
    o.values.forEach(function (v, i) {
      var segs = o.stack ? o.stack[i] : [[v, o.cls + (o.low && v != null && v > 0 && v < o.band[0] ? " low" : "")]];
      chart.append(h("button", { type: "button", class: "col", "aria-label": dayName(i) + " : " + (v ? o.fmtDay ? o.fmtDay(v) : o.fmt(v) : "aucune donnée") + ", voir le détail", onclick: function () { o.onDay(i); } },
        h("div", { class: "stk", vars: { height: v ? Math.min(100, v / max * 100) + "%" : "0", "--i": i } },
          segs.filter(function (s) { return s[0] > 0; }).map(function (s) { return h("div", { class: "fill " + s[1], vars: { flex: s[0] + " 0 0" } }); }))));
    });
    var days = o.days.map(function (d, i) { return h("span", { "aria-hidden": "true", onclick: function () { o.onDay(i); }, text: i === 6 ? "auj." : DAYS_SHORT[new Date(d).getDay()] }); });
    var has = o.values.some(function (v) { return v > 0; });
    return h("section", { class: "card chart" },
      h("div", { class: "row between" }, h("h2", { class: "title-m", text: o.title }),
        h("button", { type: "button", class: "avg tap " + o.cls, "aria-label": "Détail des 7 jours", onclick: o.onAll, text: (has ? "moy. " + o.fmt(o.avg) : "aucune donnée") + " ›" })),
      o.head || null, chart, h("div", { class: "bars-x" }, days), o.extra || null);
  }
  function mean(vals) { var v = vals.filter(function (x) { return x > 0; }); return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : 0; }
  function dec(x) { return (Math.round(x * 10) / 10).toString().replace(".", ","); }

  /* ---------- Mesures : poids, taille et température (table health.measurements) ---------- */
  var MEAS = null, measWait = false, trendsWait = false, trendsEnter = false, trendsPrev = null;
  var METHOD = { rectal: "rectale", axillary: "sous le bras", ear: "auriculaire", forehead: "frontale", home: "à la maison", doctor: "chez le médecin" };
  function measNum(m) { return m.kind === "temp_dc" ? (m.value / 10).toFixed(1).replace(".", ",") : m.kind === "length_mm" ? String(Math.round(m.value) / 10).replace(".", ",") : String(Math.round(m.value) / 1000).replace(".", ","); }
  function measUnit(m) { return m.kind === "temp_dc" ? "°C" : m.kind === "length_mm" ? "cm" : "kg"; }
  function measVal(m) { return measNum(m) + NB + measUnit(m); }
  function measName(m) { return m.kind === "temp_dc" ? "Température" : m.kind === "length_mm" ? "Taille" : "Poids"; }
  function shortDate(t) { return new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); }
  function measHot(m) { return m.kind === "temp_dc" && m.value >= 380; }
  function measIn(a, b, kind) { return (MEAS || []).filter(function (m) { var t = new Date(m.measured_at).getTime(); return t >= a && t < b && (!kind || m.kind === kind); }); }
  function afterMeas() {
    if (location.hash === "#/tendances") { ENTER = trendsEnter; trendsEnter = false; screenTrends(); if (ENTER) afterEnter("tendances", trendsPrev); ENTER = false; return; }
    trendsEnter = false;
    // Journal : on ne redessine que si la période affichée contient une mesure
    if (location.hash === "#/journal" && !sheetRoot.firstChild && J.day != null) {
      var a = J.view === "jour" ? addDays(J.day, -1) : J.view === "semaine" ? weekStart(J.day) : weekStart(monthStart(J.day));
      if (measIn(a, a + 42 * DAY_MS).length) screenJournal();
    }
  }
  async function loadMeasures(quiet) {
    if (!S.child || measWait) return;
    measWait = true;
    var cid = S.child.id;
    var r = await health.from("measurements").select("id, kind, value, method, measured_at, created_by").eq("child_id", cid).in("kind", ["weight_g", "length_mm", "temp_dc"])
      .is("deleted_at", null).order("measured_at", { ascending: false }).limit(500);
    measWait = false; trendsWait = false;
    if (!S.child || S.child.id !== cid) return;
    if (r.error) { if (MEAS === null) MEAS = []; } else MEAS = r.data || [];
    if (!quiet) afterMeas();
  }
  // Ligne d'une mesure dans les listes des Tendances : la valeur à droite, en rouge à 38 °C ou plus
  function measRow(m) {
    var who = S.profiles[m.created_by];
    return h("button", { type: "button", class: "item meas", "data-kind": m.kind, "aria-label": measName(m) + " " + measVal(m) + ", " + hhmm(m.measured_at) + ", ouvrir", onclick: function () { sheetMeas(m); } },
      h("span", { class: "when", text: hhmm(m.measured_at) }),
      h("span", { class: "badge", vars: { background: CAT_COLOR.sante } }),
      h("span", { class: "what" }, h("b", { text: measName(m) }), h("span", { text: [METHOD[m.method], who ? "par " + who : null].filter(Boolean).join(" · ") || " " })),
      h("span", { class: "mval" + (measHot(m) ? " hot" : ""), text: measVal(m) }));
  }
  // Lire, corriger ou supprimer une mesure
  function sheetMeas(m) {
    var canWrite = S.role === "parent" || S.role === "proche", temp = m.kind === "temp_dc", fem = m.kind !== "weight_g", who = S.profiles[m.created_by];
    var when = fmtDayLong(m.measured_at) + (temp ? " à " + hhmm(m.measured_at) : "") + (who ? " · not" + (fem ? "ée" : "é") + " par " + who : "");
    if (!canWrite) {
      openSheet(measName(m), h("div", { class: "stack" }, h("p", { class: "meas-big" + (measHot(m) ? " hot" : ""), text: measVal(m) }),
        m.method ? h("p", { class: "small muted", text: "Prise " + METHOD[m.method] }) : null, h("p", { class: "small muted", text: when })));
      return;
    }
    var age = Date.now() - new Date(m.measured_at).getTime();
    var inp = h("input", { class: "input", type: "text", inputmode: "decimal", autocomplete: "off" }); inp.value = measNum(m);
    var method = temp ? selectField("Prise", { rectal: "Rectale", axillary: "Sous le bras", ear: "Auriculaire", forehead: "Frontale" }, null, m.method)
      : selectField("Où", { home: "À la maison", doctor: "Chez le médecin" }, null, m.method);
    // Température : l'heure compte, elle se règle pendant 24 h. Poids et taille : c'est le jour qui compte, il se corrige toujours.
    var t = temp ? (age < 24 * 3600000 ? timeChooser(new Date(m.measured_at)) : null) : dayField(m.measured_at);
    var save = h("button", { class: "btn primary", text: "Enregistrer" });
    save.onclick = async function () {
      var v = parseFloat(String(inp.value).replace(",", "."));
      if (temp) { if (!(v >= 30 && v <= 44)) { toast("Température invalide.", { error: true }); return; } } else if (growthBad(m.kind, v)) return;
      var patch = { value: Math.round(v * (m.kind === "weight_g" ? 1000 : 10)), method: method.value() };
      if (t) { var w = t.value(); if (!w) return; if (Math.abs(w.getTime() - new Date(m.measured_at).getTime()) >= 60000) patch.measured_at = w.toISOString(); }
      save.disabled = true;
      var r = await health.from("measurements").update(patch).eq("id", m.id).select("id, kind, value, method, measured_at, created_by").single();
      save.disabled = false;
      if (r.error) { toast(errMsg(r.error), { error: true }); return; }
      MEAS = measSort((MEAS || []).map(function (x) { return x.id === m.id ? r.data : x; }));
      track("edit", m.kind); closeSheet(); route();
      toast("Modifié : " + measName(r.data).toLowerCase() + " " + measVal(r.data));
    };
    var del = h("button", { class: "btn ghost edit-del", "aria-label": "Supprimer cette mesure" }, icon("trash", 18), h("span", { text: "Supprimer" }));
    del.onclick = async function () {
      var r = await health.from("measurements").update({ deleted_at: new Date().toISOString() }).eq("id", m.id);
      if (r.error) { toast(errMsg(r.error), { error: true }); return; }
      MEAS = (MEAS || []).filter(function (x) { return x.id !== m.id; });
      track("delete", m.kind); closeSheet(); route();
      toast(measName(m) + " supprimé" + (fem ? "e" : ""), { action: { label: "Annuler", fn: async function () {
        var u = await health.from("measurements").update({ deleted_at: null }).eq("id", m.id);
        if (!u.error) { MEAS = null; await loadMeasures(true); route(); }
      } } });
    };
    openSheet(measName(m) + " · " + (temp ? hhmm(m.measured_at) : shortDate(m.measured_at)), h("div", { class: "stack edit-sheet" },
      h("label", { class: "field" }, h("span", { text: temp ? "Température en °C" : m.kind === "length_mm" ? "Taille en cm" : "Poids en kg" }), inp), method.el,
      t ? (temp ? t.el : h("div", { class: "kid-2col one" }, t.el)) : h("p", { class: "small muted", text: "Notée " + dayLabel(m.measured_at).toLowerCase() + " à " + hhmm(m.measured_at) + ". L'heure se modifie jusqu'à 24 h après la saisie." }),
      h("div", { class: "edit-acts" }, del, save)));
  }

  /* ---------- Détails des tendances : listes touchables ---------- */
  function detRow(e) {
    var d = evDuration(e), who = S.profiles[e.created_by], canWrite = S.role === "parent" || S.role === "proche";
    var open = e.type === "diaper" && e.data && e.data.photo && !photoExpired(e) ? function () { sheetPooRead(e); }
      : canWrite ? function () { track("edit_open", e.type); sheetEdit(e); } : e.type === "note" ? function () { sheetNoteRead(e); } : null;
    return h(open ? "button" : "div", { type: open ? "button" : null, class: "item det", onclick: open, "aria-label": open ? label(e) + ", " + hhmm(e.started_at) + ", ouvrir" : null },
      h("span", { class: "when", text: hhmm(e.started_at) }),
      h("span", { class: "badge", vars: { background: e.type === "diaper" ? DIAPER_COLOR[diaperKind(e)] : CAT_COLOR[CAT[e.type]] || "#888" } }),
      h("span", { class: "what" }, h("b", { text: label(e) }), h("span", { text: [e.ended_at && e.ended_at !== e.started_at ? d : e.type === "sleep" || e.type === "cry" || e.type === "feed.breast" ? "en cours" : null, who ? "par " + who : null].filter(Boolean).join(" · ") || " " })),
      open ? h("span", { class: "chev", "aria-hidden": "true", text: "›" }) : null);
  }
  var DIAPER_COLOR = { pipi: "#2B7262", deux: "#6E8F5E", selles: "#9A7524" };
  function diaperKind(e) { var d = e.data || {}; return d.pee && d.poo ? "deux" : d.poo ? "selles" : "pipi"; }
  var DIAPER_MODE = { wet: ["Mouillées", function (e) { return e.data && e.data.pee; }], poo: ["Selles", function (e) { return e.data && e.data.poo; }], all: ["Toutes", function () { return true; }] };
  function diapersIn(a, b, mode) { return S.events.filter(function (e) { var t = new Date(e.started_at).getTime(); return e.type === "diaper" && t >= a && t < b && DIAPER_MODE[mode][1](e); }); }
  function segPick(opts, cur, onPick, cls) {
    return h("div", { class: "seg" + (cls ? " " + cls : ""), role: "group" }, opts.map(function (o) {
      return h("button", { type: "button", "aria-pressed": cur === o[0] ? "true" : "false", onclick: function () { if (cur !== o[0]) onPick(o[0]); }, text: o[1] });
    }));
  }
  function avgGap(list) {
    var t = list.map(function (e) { return new Date(e.started_at || e.measured_at).getTime(); }).sort(function (a, b) { return a - b; }), g = [];
    for (var i = 1; i < t.length; i++) { var m = (t[i] - t[i - 1]) / 60000; if (m > 0 && m < 720) g.push(m); }
    return g.length ? g.reduce(function (a, b) { return a + b; }, 0) / g.length : 0;
  }
  // Fiche : un jour (d) ou les 7 jours (d = null), lignes groupées par jour, plus récentes d'abord
  function sheetDetail(o) {
    var days = o.day != null ? [o.day] : last7().slice().reverse();
    var groups = days.map(function (d) {
      var rows = o.rows(d, d + DAY_MS);
      return { d: d, rows: rows };
    });
    var total = groups.reduce(function (s, g) { return s + g.rows.length; }, 0);
    var body = h("div", { class: "stack det-sheet" },
      o.sub ? h("p", { class: "small muted det-sub", text: o.sub(total, groups) }) : null,
      o.top || null,
      o.stats ? h("div", { class: "stats det-stats" }, o.stats(groups).map(function (s) { return h("div", null, h("b", { text: s[0] }), h("span", { text: s[1] })); })) : null,
      groups.map(function (g) {
        if (o.day == null && !g.rows.length) return null;
        return h("div", { class: "det-g" },
          o.day == null ? h("div", { class: "det-gh" }, h("span", { text: dayLabel(g.d) }), h("span", { text: o.count ? o.count(g.rows) : String(g.rows.length) })) : null,
          h("div", { class: "list" }, g.rows.length ? g.rows.map(o.row || detRow) : h("span", { class: "empty", text: o.empty || "Rien de noté ce jour." })));
      }),
      o.day == null && !total ? h("span", { class: "empty", text: o.empty7 || "Rien de noté sur 7 jours." }) : null,
      o.note ? h("p", { class: "small muted", text: o.note }) : null);
    openSheet(o.title + " · " + (o.day != null ? (o.day === startOfDay(new Date()).getTime() ? "aujourd'hui" : fmtDayLong(o.day)) : "7 jours"), body);
  }
  function byStart(a, b) { return new Date(b.started_at) - new Date(a.started_at); }
  // Sommeil, repas : les saisies qui touchent la journée (un sommeil commencé la veille compte)
  function evTouching(pred) { return function (a, b) { return S.events.filter(function (e) { var s = new Date(e.started_at).getTime(); return pred(e) && s < b && Math.max(s, evEnd(e)) >= a; }).sort(byStart); }; }
  function minutesIn(list, a, b) { return list.reduce(function (s, e) { var x = Math.max(a, new Date(e.started_at).getTime()), y = Math.min(b, Math.max(x, evEnd(e))); return s + Math.max(0, y - x) / 60000; }, 0); }
  var isSleep = function (e) { return e.type === "sleep"; };
  function sheetSleepDetail(day) {
    var rows = evTouching(isSleep);
    sheetDetail({ title: "Sommeil", day: day, rows: rows,
      sub: function (n, gs) { var m = gs.reduce(function (s, g) { return s + minutesIn(g.rows, g.d, g.d + DAY_MS); }, 0); return day != null ? n + " sommeil" + (n > 1 ? "s" : "") + " · " + dur(m) + " au total" : "Repère 14 à 17 h par 24 h (0 à 3 mois)"; },
      stats: day != null ? null : function (gs) {
        var per = gs.filter(function (g) { return g.rows.length; }).map(function (g) { return minutesIn(g.rows, g.d, g.d + DAY_MS); });
        var longest = 0; gs.forEach(function (g) { g.rows.forEach(function (e) { longest = Math.max(longest, (evEnd(e) - new Date(e.started_at)) / 60000); }); });
        return [[per.length ? dur(mean(per)) : "-", "par 24 h"], [longest ? dur(longest) : "-", "plus long sommeil"], [per.length ? dec(gs.reduce(function (s, g) { return s + g.rows.length; }, 0) / per.length) : "-", "sommeils / jour"]];
      },
      count: function (r) { return String(r.length); } });
  }
  function sheetFeedDetail(day) {
    sheetDetail({ title: "Repas", day: day, rows: evTouching(isFeed),
      sub: function (n, gs) {
        if (day == null) return "Repère 8 à 12 repas par 24 h (premier mois)";
        var br = gs[0].rows.filter(function (e) { return e.type === "feed.breast" && e.ended_at; }), ml = gs[0].rows.reduce(function (s, e) { return s + (e.type === "feed.bottle" && e.data && e.data.ml || 0); }, 0);
        return n + " repas" + (br.length ? " · " + dur(minutesIn(br, -Infinity, Infinity)) + " au sein" : "") + (ml ? " · " + ml + NB + "ml au biberon" : "");
      },
      stats: day != null ? null : function (gs) {
        var all = []; gs.forEach(function (g) { all = all.concat(g.rows); });
        var per = gs.filter(function (g) { return g.rows.length; }).map(function (g) { return g.rows.length; });
        return [[per.length ? dec(mean(per)) : "-", "repas / jour"], [all.length > 1 ? dur(avgGap(all)) : "-", "écart moyen"], [String(all.length), "sur 7 jours"]];
      } });
  }
  var TR = { diaper: lsGet("gloups.trDiaper") || "wet" };
  function sheetDiaperDetail(day, mode) {
    mode = mode || TR.diaper;
    var all7 = function () { var l = []; last7().forEach(function (d) { l = l.concat(diapersIn(d, d + DAY_MS, mode)); }); return l; };
    sheetDetail({ title: { wet: "Couches mouillées", poo: "Selles", all: "Couches" }[mode], day: day,
      top: segPick([["wet", "Mouillées"], ["poo", "Selles"], ["all", "Toutes"]], mode, function (m) { sheetDiaperDetail(day, m); }, "det-seg"),
      rows: function (a, b) { return diapersIn(a, b, mode).sort(byStart); },
      sub: function (n) {
        if (day != null) { var l = diapersIn(day, day + DAY_MS, "all"), wet = l.filter(DIAPER_MODE.wet[1]).length, poo = l.filter(DIAPER_MODE.poo[1]).length; return l.length + " couche" + (l.length > 1 ? "s" : "") + " : " + wet + " mouillée" + (wet > 1 ? "s" : "") + ", " + poo + " avec selles"; }
        return n + " au total" + (mode === "wet" ? " · repère 6 à 8 mouillées par jour" : "");
      },
      stats: day != null ? null : function (gs) {
        var per = gs.map(function (g) { return g.rows.length; }), seen = gs.map(function (g, i) { return [g.rows.length, g.d]; }).filter(function (x) { return x[0] > 0; });
        var hi = seen.length ? seen.reduce(function (a, b) { return b[0] > a[0] ? b : a; }) : null, lo = seen.length ? seen.reduce(function (a, b) { return b[0] < a[0] ? b : a; }) : null;
        var nm = function (d) { return d === startOfDay(new Date()).getTime() ? "auj." : DAYS[new Date(d).getDay()]; };
        return [[hi ? String(hi[0]) : "-", hi ? "max (" + nm(hi[1]) + ")" : "max"], [lo ? String(lo[0]) : "-", lo ? "min (" + nm(lo[1]) + ")" : "min"], [all7().length > 1 ? dur(avgGap(all7())) : "-", "écart moyen"]];
      },
      note: mode === "wet" ? "Mouillées : toute couche avec pipi, y compris pipi et selles." : null,
      empty: "Aucune couche de ce type ce jour.", empty7: "Aucune couche de ce type sur 7 jours." });
  }
  function sheetMeasList(kind) {
    var list = (MEAS || []).filter(function (m) { return m.kind === kind; });
    var temp = kind === "temp_dc", hot = list.filter(measHot).length;
    openSheet(temp ? "Températures" : kind === "length_mm" ? "Tailles" : "Poids", h("div", { class: "stack det-sheet" },
      h("p", { class: "small muted det-sub", text: list.length ? list.length + " mesure" + (list.length > 1 ? "s" : "") + (temp && hot ? " · " + hot + " à 38 °C ou plus" : "") : "Aucune mesure notée." }),
      list.length ? h("div", { class: "list" }, list.slice(0, 60).map(function (m) {
        var r = measRow(m), t = new Date(m.measured_at);
        r.classList.add("dated"); r.querySelector(".when").textContent = temp && t >= startOfDay(new Date()) ? hhmm(t) : t.getDate() + " " + MONTHS[t.getMonth()];
        r.querySelector(".what span").textContent = [temp ? hhmm(m.measured_at) : null, METHOD[m.method]].filter(Boolean).join(" · ");
        return r;
      })) : null,
      temp ? h("p", { class: "small muted", text: "38 °C ou plus avant 3 mois : consultez un médecin rapidement. Urgence : 15 ou 112." }) : null));
  }

  /* ---------- Rythme, sommeil et repas des 7 derniers jours (maquettes 94, 85 et 91) ----------
     Un jour se touche : le bas de la carte montre ce jour-là, sans quitter l'écran. WK retient ce choix quand l'écran se redessine. */
  var WK = { child: null, sleep: null, feed: null, rhythm: null, t0: null, sea: 0, live: 0 };   // live : dernier moment où la vague a été touchée ou est arrivée à l'écran
  var WK_MILK = [["w", "Lait maternel", "#EDBE7E"], ["k", "Lait infantile", "#B87527"], ["u", "Lait non précisé", "#CDBB98"]];
  function sum(l) { return l.reduce(function (a, b) { return a + b; }, 0); }
  function median(l) { l = l.slice().sort(function (a, b) { return a - b; }); return l.length ? l[l.length >> 1] : 0; }
  function clockMin(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; return Math.floor(m / 60) + ":" + pad(m % 60); }
  function clockOf(t) { return clockMin(todMin(t)); }
  function shortDur(m) { m = Math.round(m); return Math.floor(m / 60) + "h" + pad(m % 60); }
  function dayWord(d, today) { return today ? "Aujourd'hui" : new Date(d).toLocaleDateString("fr-FR", { weekday: "long" }).replace(/^./, function (c) { return c.toUpperCase(); }); }
  function dayTab(d, i) { return i === 6 ? "auj." : DAYS_SHORT[new Date(d).getDay()]; }
  function plural(n, w) { return n + " " + w + (n > 1 && !/s$/.test(w) ? "s" : ""); }
  function canEdit() { return S.role === "parent" || S.role === "proche"; }
  // Sommeils entiers (sans les couper à minuit), du plus ancien au plus récent. Avant les saisies chargées, l'historique de 3 semaines.
  function weekSleeps() {
    var out = [], known = {};
    var add = function (e) { if (known[e.id]) return; known[e.id] = 1; var a = new Date(e.started_at).getTime(), b = evEnd(e); if (b - a >= 60000) out.push({ a: a, b: b, e: e }); };
    S.events.filter(isSleep).forEach(add);
    if (sleepHist.child === (S.child && S.child.id) && S.evFrom != null) sleepHist.rows.forEach(function (e) { if (e.type === "sleep" && e.ended_at && new Date(e.started_at).getTime() < S.evFrom) add(e); });
    return out.sort(function (x, y) { return x.a - y.a; });
  }
  // Repas de la semaine : deux prises à moins de 45 min comptent pour un seul repas
  function weekMeals(from) {
    var out = [];
    S.events.filter(isFeed).map(function (e) { return { t: new Date(e.started_at).getTime(), e: e }; }).sort(function (a, b) { return a.t - b.t; }).forEach(function (x) {
      var l = out[out.length - 1], d = x.e.data || {};
      if (!l || x.t - l.last >= 45 * 60000) { l = { a: x.t, w: 0, k: 0, u: 0, breast: 0, nb: 0, evs: [] }; out.push(l); }
      l.last = x.t; l.evs.push(x.e);
      if (x.e.type === "feed.breast") { l.nb++; if (x.e.ended_at) l.breast += Math.max(0, (new Date(x.e.ended_at) - x.t) / 60000); }
      else l[d.milk === "breastmilk" ? "w" : d.milk === "formula" || d.brand ? "k" : "u"] += Math.max(0, Number(d.ml) || 0);
    });
    out.forEach(function (m) { m.ml = m.w + m.k + m.u; });
    return out.filter(function (m) { return m.a >= from; });
  }
  // Minutes de nuit (20 h à 8 h) dans un sommeil
  function nightMin(a, b) {
    var n = 0;
    for (var d = new Date(startOfDay(a)); ; ) {
      var x = new Date(d); x.setDate(x.getDate() - 1); x.setHours(20);
      if (x.getTime() >= b) break;
      var y = new Date(d); y.setHours(8);
      n += Math.max(0, Math.min(b, y.getTime()) - Math.max(a, x.getTime()));
      d.setDate(d.getDate() + 1);
    }
    return n / 60000;
  }
  // Les jours complets où quelque chose est noté ; à défaut, aujourd'hui
  function fullDays(l, has) { var f = l.slice(0, 6).filter(has); return f.length ? f : l.slice(6).filter(has); }
  function wkTile(v, l, c) { return h("div", { class: c || null }, h("b", { text: v }), h("span", { text: l })); }

  function weekCard(o) {
    var low = h("div", { class: "tw-low" }), names = [], cols = [], sel = null, now = o.days[6];
    var head = h("button", { type: "button", class: "avg tap " + o.cls, onclick: function () { if (sel == null) o.onAll(); else pick(null); } });
    function pick(i) {
      sel = i; WK[o.kind] = i == null ? null : o.days[i];
      cols.concat(names).forEach(function (c, n) { c.classList.toggle("off", i != null && n % 7 !== i); c.classList.toggle("on", i == null ? n % 7 === 6 : n % 7 === i); });
      cols.forEach(function (c, n) { c.setAttribute("aria-pressed", n === i ? "true" : "false"); });
      head.textContent = i == null ? (o.avg || "aucune donnée") + " ›" : "‹ La semaine";
      head.setAttribute("aria-label", i == null ? "Détail des 7 jours" : "Revenir à la semaine");
      fill(low, i == null ? o.week() : [h("div", { class: "row between tw-dh" }, h("b", { text: dayWord(o.days[i], i === 6) }), h("span", { class: "small muted", text: o.sub(i) })), o.day(i)]);
      low.classList.remove("tw-in");
    }
    function touch(i) { track("action", o.kind + "_jour"); pick(sel === i ? null : i); void low.offsetWidth; low.classList.add("tw-in"); }
    var bars = h("div", { class: "tw-bars" + (o.dots ? " dots" : "") + (ENTER ? " rise" : "") }, o.band || null);
    o.days.forEach(function (d, i) {
      var c = o.col(i), p = c.h;
      cols.push(h("button", { type: "button", class: "col", "aria-label": (i === 6 ? "Aujourd'hui" : fmtDayLong(d)) + " : " + c.aria + ", voir le détail", onclick: function () { touch(i); } },
        c.label ? h("b", { text: c.label, vars: { "margin-bottom": (c.lift || 4) + "px" } }) : null,
        h("div", { class: "stk", vars: { height: p.toFixed(2) + "%", "--i": i } }, c.segs.filter(function (s) { return s[0] > 0; }).map(function (s) { return h("i", { vars: { flex: s[0] + " 0 0", background: s[1] } }); })),
        o.dots && c.n !== "" ? h("span", { class: "dot", vars: { bottom: (c.dot * 100).toFixed(2) + "%" }, text: c.n }) : null));
      names.push(h("span", { "aria-hidden": "true", onclick: function () { touch(i); }, text: dayTab(d, i) }));
    });
    bars.append.apply(bars, cols);
    if (o.dots) bars.append(o.dots);
    var at = WK[o.kind] == null ? -1 : o.days.indexOf(WK[o.kind]);
    pick(at < 0 ? null : at);
    return h("section", { class: "card chart tw tw-" + o.kind }, h("div", { class: "row between" }, h("h2", { class: "title-m", text: o.title }), head),
      h("div", { class: "tw-lg" }, o.legend.map(function (l) { return h("span", null, h("i", { class: l[2] || null, vars: { background: l[0] } }), l[1]); })), bars, h("div", { class: "tw-x" + (o.dots ? " dots" : "") }, names), low);
  }
  // Une ligne du détail d'un jour : heure, barre, valeur ; toucher ouvre la saisie
  function wkRow(when, parts, val, open) {
    return h(open ? "button" : "div", { type: open ? "button" : null, class: "tw-row", onclick: open || null, "aria-label": open ? when + ", " + val + ", ouvrir" : null },
      h("span", { class: "t", text: when }), h("span", { class: "z", "aria-hidden": "true" }, parts.filter(function (p) { return p[0] > 0; }).map(function (p) { return h("i", { vars: { width: Math.min(100, p[0] * 100).toFixed(1) + "%", background: p[1] } }); })), h("span", { class: "v", text: val }));
  }

  function sleepCard(days) {
    var NIGHT = "#6A5FB4", DAY = "#B8AFE6", all = weekSleeps(), now = Date.now();
    var stat = function (d) {
      var e = Math.min(d + DAY_MS, now), l = all.filter(function (z) { return z.b > d && z.a < d + DAY_MS; }), T = 0, N = 0;
      l.forEach(function (z) { var a = Math.max(z.a, d), b = Math.min(z.b, e); if (b > a) { T += (b - a) / 60000; N += nightMin(a, b); } });
      return { T: T, N: N, J: Math.max(0, T - N), n: l.filter(function (z) { return z.a >= d; }).length, l: l };
    };
    var D = days.map(stat), P = days.map(function (d) { return stat(addDays(d, -7)); }).filter(function (x) { return x.T > 0; });
    var full = fullDays(D, function (x) { return x.T > 0; }), av = function (l, k) { return l.length ? sum(l.map(function (x) { return x[k]; })) / l.length : 0; };
    var T = av(full, "T"), max = Math.max(17.5 * 60, Math.max.apply(null, D.map(function (x) { return x.T; })) * 1.1);
    var week = all.filter(function (z) { return z.b > days[0]; }), gaps = [], long = null;
    week.forEach(function (z, i) { if (i) { var g = (z.a - week[i - 1].b) / 60000; if (g > 5 && g < 480) gaps.push(g); } if (!long || z.b - z.a > long.b - long.a) long = z; });
    var diff = full.length >= 3 && P.length >= 4 ? Math.round((T - av(P, "T")) / 5) * 5 : null;
    var isNight = function (z) { return nightMin(z.a, z.b) > (z.b - z.a) / 120000; };
    var longDay = long ? long.b >= days[6] ? isNight(long) ? "cette nuit" : "aujourd'hui" : DAYS[new Date(long.b).getDay()] : "";
    return weekCard({ kind: "sleep", title: "Sommeil / 24 h", cls: "sommeil", days: days, avg: T ? "moy. " + dur(T) : null, onAll: function () { sheetSleepDetail(null); },
      legend: [[NIGHT, "Nuit, 20 h à 8 h"], [DAY, "Journée"], ["#DEDAF0", "Repère 14 à 17 h", "sq"]],
      band: h("div", { class: "band", vars: { bottom: (840 / max * 100).toFixed(2) + "%", height: (180 / max * 100).toFixed(2) + "%" } }),
      col: function (i) { var x = D[i]; return { h: x.T / max * 100, label: x.T ? shortDur(x.T) : "", aria: x.T ? dur(x.T) : "aucune donnée", segs: [[x.N, NIGHT], [x.J, DAY]] }; },
      week: function () {
        return !T ? h("p", { class: "small muted", text: "Le détail arrive avec le premier sommeil noté." }) : [h("div", { class: "tw-tiles" },
          wkTile(dur(av(full, "N")), "la nuit"), wkTile(dur(av(full, "J")), "la journée"),
          wkTile(diff == null ? "-" : diff ? (diff > 0 ? "+" : "−") + NB + dur(Math.abs(diff)) : "Pareil", "vs la semaine d'avant"),
          wkTile(long ? dur((long.b - long.a) / 60000) : "-", "son plus long, " + longDay), wkTile(dec(av(full, "n")), "sommeils par jour"), wkTile(gaps.length ? dur(median(gaps)) : "-", "éveillé entre deux")),
          h("p", { class: "small muted", text: (full[0] === D[6] ? "Aujourd'hui seulement, pour l'instant." : full.length === 1 ? "Sur 1 jour complet." : "Moyennes sur " + full.length + " jours complets.") + " Touchez un jour pour le détail." })];
      },
      sub: function (i) { return D[i].T ? "nuit " + dur(D[i].N) + " · journée " + dur(D[i].J) : ""; },
      day: function (i) {
        var l = D[i].l, mx = Math.max.apply(null, l.map(function (z) { return z.b - z.a; }));
        return l.length ? h("div", { class: "tw-rows" }, l.map(function (z) {
          return wkRow(clockOf(z.a) + (z.e.ended_at ? " à " + clockOf(z.b) : ", en cours"), [[(z.b - z.a) / mx, isNight(z) ? NIGHT : DAY]], dur((z.b - z.a) / 60000), canEdit() && z.e.data ? function () { track("edit_open", "sleep"); sheetEdit(z.e); } : null);
        })) : h("p", { class: "small muted", text: "Aucun sommeil noté ce jour." });
      } });
  }

  // Repas : les quantités par lait, et le nombre de repas sur l'échelle de droite. Sans aucun biberon chiffré : null (la carte en nombre de repas reste)
  function feedCard(days, sides) {
    var M = weekMeals(days[0]), BREAST = "#E3D3B4";
    if (!M.some(function (m) { return m.ml > 0; })) return null;
    var D = days.map(function (d) { var l = M.filter(function (m) { return m.a >= d && m.a < d + DAY_MS; }), s = function (k) { return sum(l.map(function (m) { return m[k]; })); }; return { l: l, n: l.length, w: s("w"), k: s("k"), u: s("u"), ml: s("ml"), breast: s("breast") }; });
    var full = fullDays(D, function (x) { return x.n > 0; }), av = function (k) { return sum(full.map(function (x) { return x[k]; })) / full.length; };
    var kinds = WK_MILK.filter(function (k) { return D.some(function (x) { return x[k[0]] > 0; }); });
    var H = 164, max = Math.max.apply(null, D.map(function (x) { return x.ml; })) * 1.13, top = Math.max(12, Math.ceil(Math.max.apply(null, D.map(function (x) { return x.n; })) / 4) * 4);
    var tot = av("ml"), bottles = M.filter(function (m) { return m.ml > 0; }), gaps = [];
    M.forEach(function (m, i) { if (i) { var g = (m.a - M[i - 1].a) / 60000; if (g < 720) gaps.push(g); } });
    var svg = document.createElementNS(SVGNS, "svg"), line = document.createElementNS(SVGNS, "path"), ticks = [];
    svg.setAttribute("viewBox", "0 0 7 100"); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true");
    line.setAttribute("d", "M" + D.map(function (x, i) { return x.n || i === 6 && D.some(function (y) { return y.n; }) ? (i + 0.5) + " " + (100 - x.n / top * 100).toFixed(2) : null; }).filter(Boolean).join("L")); line.setAttribute("vector-effect", "non-scaling-stroke"); svg.append(line);
    for (var t = 0; t <= top; t += 4) ticks.push(h("span", { class: "tick", "aria-hidden": "true", vars: { bottom: (t / top * 100).toFixed(2) + "%" }, text: String(t) }));
    return weekCard({ kind: "feed", title: "Repas / 24 h", cls: "repas", days: days, avg: tot ? "moy. " + Math.round(tot / 5) * 5 + NB + "ml" : null, onAll: function () { sheetFeedDetail(null); },
      legend: kinds.map(function (k) { return [k[2], k[1] + ", ml"]; }).concat([["#FFFDF8", "Nombre de repas, échelle de droite", "ring"]]),
      dots: h("div", { class: "tw-n", "aria-hidden": "true" }, svg, ticks),
      col: function (i) {
        var x = D[i], b = x.ml / max * H, c = x.n / top * H, hit = c + 13 > b && c - 13 < b + 20;   // le total passe au-dessus du nombre de repas s'ils se touchent
        return { h: x.ml / max * 100, label: x.ml ? String(x.ml) : "", lift: hit ? c + 16 - b : 4, dot: x.n / top, n: x.n || i === 6 ? String(x.n) : "", aria: x.n ? x.ml + " ml, " + x.n + " repas" : "aucune donnée", segs: kinds.map(function (k) { return [x[k[0]], k[2]]; }) };
      },
      week: function () {
        var row = function (c, n, v, p) { return h("div", { class: "tw-ty" }, h("i", { vars: { background: c } }), h("span", { text: n }), h("b", { text: v }), h("em", { text: p || "" })); };
        var some = kinds.filter(function (k) { return av(k[0]) > 0; });
        return [some.map(function (k) { return row(k[2], k[1], Math.round(av(k[0])) + NB + "ml par jour", some.length > 1 ? Math.round(av(k[0]) / tot * 100) + NB + "%" : ""); }),
          av("breast") > 0 ? row(BREAST, "Au sein", dur(av("breast")) + " par jour") : null, sides ? row(BREAST, "Sein gauche / droit", sides) : null,
          h("div", { class: "tw-tiles" }, wkTile(Math.round(sum(bottles.map(function (m) { return m.ml; })) / bottles.length) + NB + "ml", bottles.length === M.length ? "bus par repas, en moyenne" : "bus par biberon, en moyenne"),
            wkTile(gaps.length ? dur(median(gaps)) : "-", "entre deux repas, en général"), wkTile(gaps.length ? dur(Math.max.apply(null, gaps)) : "-", "le plus long sans manger")),
          h("p", { class: "small muted", text: "Deux prises à moins de 45 min comptent pour un repas. Touchez un jour pour le détail." })];
      },
      sub: function (i) { var x = D[i]; return kinds.filter(function (k) { return x[k[0]] > 0; }).map(function (k) { return k[1].replace("Lait ", "") + " " + x[k[0]] + NB + "ml"; }).join(" · "); },
      day: function (i) {
        var l = D[i].l, mx = Math.max(150, Math.max.apply(null, M.map(function (m) { return m.ml; })));
        return l.length ? h("div", { class: "tw-rows feed" }, l.map(function (m) {
          var parts = m.ml ? WK_MILK.map(function (k) { return [m[k[0]] / mx, k[2]]; }) : [[Math.max(0.06, m.breast / 40), BREAST]];
          var val = [m.ml ? m.ml + NB + "ml" : m.nb ? null : "biberon", m.nb ? m.ml ? "sein" : "sein " + dur(m.breast) : null].filter(Boolean).join(" + ");
          return wkRow(clockOf(m.a), parts, val, m.evs.length > 1 ? function () { sheetFeedDetail(days[i]); } : canEdit() ? function () { track("edit_open", m.evs[0].type); sheetEdit(m.evs[0]); } : null);
        })) : h("p", { class: "small muted", text: "Aucun repas noté ce jour." });
      } });
  }

  /* Rythme : la vague. Une couche par jour ; sa hauteur, à chaque heure, est la part des jours où l'enfant dort.
     Les biberons (ou tétées) flottent aux heures habituelles des repas. Un jour touché devient sa propre vague. */
  var RH_COL = ["#54489C", "#6A5FB4", "#7F74C6", "#958BD6", "#ABA2E3", "#C4BDF0", "#FFFDF8"];
  function rhythmData(days) {
    var MIN = 60000, now = (Date.now() - days[6]) / MIN, all = weekSleeps(), meals = weekMeals(days[0]);
    var som = days.map(function (d) { return all.filter(function (z) { return z.b > d && z.a < d + DAY_MS; }).map(function (z) { return { s: (z.a - d) / MIN, e: (z.b - d) / MIN, l: shortDur((z.b - z.a) / MIN) }; }); });
    var noted = som.map(function (l) { return l.length > 0; }), rep = days.map(function (d) { return meals.filter(function (m) { return m.a >= d && m.a < d + DAY_MS; }).map(function (m) { return { t: (m.a - d) / MIN, l: clockOf(m.a), br: m.nb > 0 && !m.ml && m.nb === m.evs.length }; }); });
    var asleep = function (d, m) { return som[d].some(function (z) { return z.s <= m && m < z.e; }); };
    var on = som.map(function (_, d) { var r = []; for (var t = 0; t < 1440; t += 5) r.push(d === 6 && t > now ? null : asleep(d, t) ? 1 : 0); return r; });
    var smooth = function (c, sg, loop) {
      return c.map(function (_, i) { var a = 0, b = 0; for (var k = -18; k <= 18; k++) { var v = c[loop ? (i + k + 288) % 288 : i + k]; if (v == null) continue; var w = Math.exp(-(k * 5) * (k * 5) / (2 * sg * sg)); a += w * v; b += w; } return b ? a / b : 0; });
    };
    var W = on.map(function (c, d) { var s = smooth(c, 38); return d < 6 ? s : s.map(function (v, i) { var x = (i * 5 - now) / 20; return x > 0 ? v * Math.exp(-x * x) : v; }); });
    var past = function (m) { return [0, 1, 2, 3, 4, 5, 6].filter(function (d) { return noted[d] && !(d === 6 && m > now); }); };
    var share = []; for (var i = 0; i < 288; i++) { var p = past(i * 5); share.push(p.length ? p.filter(function (d) { return on[d][i]; }).length / p.length : null); }
    var A = smooth(share, 22, true), tops = [];
    A.map(function (v, i) { return [v, i * 5]; }).filter(function (x, i) { return x[0] >= 0.6 && x[0] >= A[(i + 287) % 288] && x[0] > A[(i + 1) % 288]; }).sort(function (a, b) { return b[0] - a[0]; }).forEach(function (x) {
      if (tops.length < 2 && !tops.some(function (y) { var g = Math.abs(y - x[1]); return Math.min(g, 1440 - g) < 150; })) { if (past(x[1]).length > 1) tops.push(x[1]); }
    });
    // Heures habituelles : là où au moins un jour sur deux a un repas à une heure près
    var nd = rep.filter(function (l) { return l.length; }).length, T = [], hab = [];
    rep.forEach(function (l) { l.forEach(function (q) { T.push(q); }); });
    var gap = function (a, b) { var d = a - b; return d > 720 ? d - 1440 : d < -720 ? d + 1440 : d; };
    var den = function (t) { return sum(T.map(function (q) { var d = gap(q.t, t); return Math.exp(-d * d / (2 * 34 * 34)); })); };
    if (nd >= 3) for (var t = 0; t < 1440; t += 5) {
      var v = den(t); if (v < nd * 0.243 || v < den((t + 1435) % 1440) || v <= den((t + 5) % 1440)) continue;
      var near = T.filter(function (q) { return Math.abs(gap(q.t, t)) < 65; });
      if (near.length < Math.ceil(nd * 0.55)) continue;
      var m = (Math.round((t + median(near.map(function (q) { return gap(q.t, t); }))) / 15) * 15 + 1440) % 1440;
      hab.push({ t: m, l: clockMin(m), br: near.filter(function (q) { return q.br; }).length > near.length / 2 });
    }
    hab.sort(function (a, b) { return a.t - b.t; }).forEach(function (q, i) { q.at = 2.9 + i * 0.16; });
    var min = som.map(function (l, d) { return sum(l.map(function (z) { return Math.max(0, Math.min(1440, z.e) - Math.max(0, z.s)); })); }), full = fullDays(min, function (x) { return x > 0; });
    var len = function (l) { return l.length ? dur(Math.max.apply(null, l)) : "-"; }, gaps = function (l) { var g = []; l.forEach(function (x, i) { if (i && x - l[i - 1] < 720) g.push(x - l[i - 1]); }); return g.length ? dur(median(g)) : "-"; };
    return { days: days, now: now, som: som, noted: noted, rep: rep, W: W, hab: hab, tops: tops, past: past, asleep: asleep, any: noted.some(Boolean),
      all: [full.length ? dur(sum(full) / full.length) : "-", gaps(meals.map(function (m) { return m.a / MIN; })), len(all.filter(function (z) { return z.b > days[0]; }).map(function (z) { return (z.b - z.a) / MIN; }))],
      one: days.map(function (_, d) { return [min[d] ? dur(min[d]) : "-", gaps(rep[d].map(function (q) { return q.t; })), len(som[d].map(function (z) { return z.e - z.s; }))]; }) };
  }
  var RH_PIC = null;
  // Biberon ou tétée du journal, sans le disque : hauteur en points, inclinaison
  function rhPic(br, x, y, size, a, o) {
    if (!RH_PIC) RH_PIC = [bottlePic(null)[1], ROW_SVG.drop[1]];
    return '<g transform="translate(' + x.toFixed(1) + " " + y.toFixed(1) + ") rotate(" + (br ? a : a - 12).toFixed(1) + ") scale(" + (size / (br ? 36 : 41)).toFixed(3) + ') translate(-24 -23.5)" opacity="' + o.toFixed(2) + '">' + RH_PIC[br ? 1 : 0] + "</g>";
  }
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function easeIO(k) { k = clamp01(k); return k * k * (3 - 2 * k); }
  function springIn(u) { return u <= 0 ? 0 : 1 - Math.exp(-5.5 * u) * (Math.cos(7 * u) + 0.78 * Math.sin(7 * u)); }
  // Dessin complet à l'instant s.t. D ne contient que des nombres et des heures : innerHTML sans risque
  function rhWave(D, s, WD) {
    var B = 240, HT = 186, N = 289, f = function (n) { return n.toFixed(1); }, X = function (i) { return i / (N - 1) * WD; }, y = [], top = [], out = "", over = "", i, d;
    var tx = function (v, x, yy, size, w, c, o, an) { return '<text x="' + f(x) + '" y="' + f(yy) + '" text-anchor="' + (an || "middle") + '" font-size="' + size + '" font-weight="' + w + '" fill="' + c + '" opacity="' + (o == null ? 1 : clamp01(o)).toFixed(2) + '">' + v + "</text>"; };
    var past = D.noted.slice(0, 6).filter(Boolean).length, obs = function (i) { return Math.max(1, past + (D.noted[6] ? 1 / (1 + Math.exp((i * 5 - D.now) / 18)) : 0)); };
    var hump = function (L, m) { return L.reduce(function (a, z) { var E = (z.e - z.s) / 2 + 16, q = (m - (z.s + z.e) / 2) / E; return Math.abs(q) < 1 ? Math.max(a, (10 + Math.min(300, z.e - z.s) / 300 * 42) * Math.pow(Math.cos(q * Math.PI / 2), 0.95)) : a; }, 0); };
    var ripple = function (i) { return s.k > 0.01 ? 0 : D.hab.reduce(function (a, q) { var u = s.t - q.at - 0.42; if (u < 0 || u > 2.2) return a; var dx = Math.abs(X(i) - X(q.t / 5)); return a + 9 * Math.exp(-u * 2.6) * Math.exp(-dx * dx / 900) * Math.cos(u * 11 - dx / 6); }, 0); };
    var rip = [], ob = []; for (i = 0; i < N; i++) { y.push(0); rip.push(ripple(i)); ob.push(obs(i)); }
    var line = function (a, i, d) { return B - a[i] - (a[i] > 0.5 ? (Math.sin(i / 21 - s.sea * 1.5 + d * 0.5) * 1.7 + Math.sin(i / 9 + s.sea * 0.9) * 0.7 + rip[i]) * Math.min(1, a[i] / 14) : 0); };
    for (d = 0; d < 7; d++) {
      var lo = y.slice(), any = D.noted[d] && s.on[d] > 0;
      if (any) for (i = 0; i < N; i++) y[i] += D.W[d][Math.min(i, 287)] * HT / ob[i] * s.on[d] * (1 - s.k) + (d === s.day && s.k ? hump(D.som[d], i * 5) * 3.1 * s.k : 0);
      if (any) { var p = []; for (i = 0; i < N; i += 2) p.push(f(X(i)) + " " + f(line(y, i, d))); for (i = N - 1; i >= 0; i -= 2) p.push(f(X(i)) + " " + f(Math.max(line(lo, i, d), 0) + 0.6)); out += '<path d="M' + p.join("L") + 'Z" fill="' + RH_COL[d] + '"/>'; }
    }
    for (i = 0; i < N; i++) top.push(line(y, i, 6));
    var Y = function (m, r) { var a = 999, c = Math.round(m / 5); r = r || 0; for (var i = Math.max(0, c - r); i <= Math.min(N - 1, c + r); i++) a = Math.min(a, top[i]); return a; };
    out += '<rect x="0" y="' + B + '" width="' + WD + '" height="2" fill="#3B6A58"/>';
    [0, 6, 12, 18, 24].forEach(function (h) { out += tx(h + " h", h === 0 ? 16 : h === 24 ? WD - 16 : h / 24 * WD, B + 20, 12.5, 400, "#B9C9BF", 1, h === 0 ? "start" : h === 24 ? "end" : "middle"); });
    // Repas : à moitié dans l'eau (dessinés derrière la vague), penchés selon la pente ; l'heure évite la vague et les voisins
    var under = "", float = function (L, o) {
      var G = L.map(function (q) {
        var x = Math.max(18, Math.min(WD - 18, X(q.t / 5))), m = x / WD * 1440, slope = (Y(Math.min(1440, m + 20)) - Y(Math.max(0, m - 20))) / 9.8, k = q.at == null || s.k > 0.01 && !q.at ? 1 : Math.pow(easeIO((s.t - q.at) / 0.42), 1.5);
        var g = { x: x, l: q.l, k: k, o: o * (q.at == null ? 1 : clamp01((s.t - q.at) * 8)), yy: Math.min(Y(m, 3) - 6, B - 13) };
        g.ly = Math.min(g.yy - 17, Y(m, 13) - 6);
        under += rhPic(q.br, x, g.yy - (1 - k) * 45, 27, Math.max(-20, Math.min(20, slope * 16)) + Math.sin(s.sea * 1.7 + q.t) * 2.5, g.o);
        return g;
      });
      G.forEach(function (q, i) {
        G.forEach(function (z) { if (z !== q && Math.abs(z.x - q.x) < 29) q.ly = Math.min(q.ly, z.yy - 19); });
        for (var j = i - 1; j >= 0; j--) if (q.x - G[j].x < 36 && Math.abs(q.ly - G[j].ly) < 14) { q.ly = G[j].ly - 14; j = i; }
        if (q.k > 0.98) over += tx(q.l, q.x, q.ly, 12.5, 700, "#F3D6A8", q.o * (1 - s.ld));
      });
    };
    if (s.k > 0.6 && s.day >= 0) D.som[s.day].forEach(function (z) { var a = Math.max(0, z.s), b = Math.min(1440, z.e); if ((b - a) / 1440 * WD > 30) over += tx(z.l, (a + b) / 2880 * WD, B - 14, 12.5, 750, "#1F4A3A", easeIO(s.k * 2.5 - 1.5)); });
    if (s.k < 1) float(D.hab.filter(function (q) { return s.t > q.at; }), 1 - easeIO(s.k * 2));
    if (s.k > 0.5 && s.day >= 0) float(D.rep[s.day], easeIO(s.k * 2 - 1));
    if (s.ld > 0) { var fx = X(s.at / 5); over += '<g opacity="' + s.ld.toFixed(2) + '"><rect x="' + f(fx - 1.25) + '" y="6" width="2.5" height="' + (B - 6) + '" rx="1.2" fill="#FFFDF8"/><circle cx="' + f(fx) + '" cy="' + f(Y(s.at)) + '" r="7" fill="#FFFDF8" stroke="#1F4A3A" stroke-width="3"/></g>'; }
    return under + out + over;
  }
  function rhythmCard(days) {
    var D = rhythmData(days), svg = document.createElementNS(SVGNS, "svg"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var title = h("h2"), sub = h("p"), wave = h("div", { class: "rh-wave", "data-nodrag": "", role: "img" }, svg), W = Math.max(240, Math.min(window.innerWidth, 520) - 36);
    var nn = D.noted.filter(Boolean).length, who = "Quand " + S.child.first_name + " dort";
    svg.setAttribute("aria-hidden", "true");
    wave.setAttribute("aria-label", D.any ? who + (D.tops.length ? ", le plus souvent vers " + D.tops.map(clockMin).join(" et vers ") : "") + (D.hab.length ? ". Repas vers " + D.hab.map(function (q) { return q.l; }).join(", ") : "") : "Aucun sommeil noté");
    var key1 = document.createElementNS(SVGNS, "svg"), key2 = document.createElementNS(SVGNS, "svg"), hi = h("span"), me = h("span"), l2 = h("div", null, key2, me);
    key1.setAttribute("viewBox", "0 0 26 16"); key1.innerHTML = '<path d="M0 16C6 16 7 1 13 1S20 16 26 16z" fill="#ABA2E3"/>'; key2.setAttribute("viewBox", "-13 -13 26 26");
    var tiles = h("div", { class: "rh-tiles" }), chips = days.map(function (d, i) { return h("button", { type: "button", "aria-label": (i === 6 ? "Aujourd'hui" : fmtDayLong(d)) + ", voir sa vague", onclick: function () { touch(i); } }, h("i", { vars: { background: RH_COL[i] } }), dayTab(d, i)); });
    var card = h("section", { class: "card rh" }, h("div", { class: "rh-top" }, h("div", null, h("span", { class: "eyebrow", text: "Rythme" }), title, sub), h("span", { class: "rh-moon", "aria-hidden": "true" })), wave,
      D.any ? h("div", { class: "rh-key" }, h("div", null, key1, hi), l2) : null, D.any ? h("div", { class: "rh-days", role: "group", "aria-label": "Un jour à la fois" }, chips) : null, D.any ? tiles : null);
    card.querySelector(".rh-moon").innerHTML = '<svg viewBox="0 0 48 48"><path d="M20 6A19 19 0 1 0 42 29 16 16 0 0 1 20 6z" fill="#E9B97A"/></svg>';
    var day = WK.rhythm == null ? -1 : days.indexOf(WK.rhythm), want = day >= 0 ? 1 : 0, k = want, ld = 0, ldw = 0, at = 0, last = 0, raf = 0, seen = false, gone = false, shown = null, io = null;
    // Arrivée sur l'écran : la vague se réveille. Simple rafraîchissement (chaque minute, saisie de l'autre parent) : son repos continue.
    if (!appEl.querySelector(".rh")) WK.live = performance.now();
    if (ENTER && D.any && !calm) WK.t0 = performance.now() + 250; else if (WK.t0 == null || calm) WK.t0 = performance.now() - 60000;
    if (!D.any) {
      title.textContent = "Sa vague"; sub.textContent = "Dès le premier sommeil noté.";
      svg.innerHTML = '<path d="M0 60C40 20 80 20 120 60S200 100 240 60 320 20 360 60 440 100 520 60V120H0Z" fill="#54489C"/><path d="M0 84C50 54 90 54 140 84S230 110 280 84 370 54 420 84 480 100 520 84V120H0Z" fill="#7F74C6"/>';
      svg.setAttribute("viewBox", "0 0 520 120"); svg.setAttribute("preserveAspectRatio", "xMidYMax slice"); wave.classList.add("empty");
      return card;
    }
    // Textes et chiffres : écrits seulement quand le jour affiché change
    function words(one) {
      if (shown === one) return;
      shown = one;
      var meals = one < 0 ? D.hab : D.rep[one], br = meals.some(function (q) { return q.br; }), bo = meals.some(function (q) { return !q.br; });
      hi.textContent = one < 0 ? "Vague haute : dort souvent à cette heure" : "Vague haute : sommeil plus long";
      l2.hidden = !meals.length; key2.innerHTML = br && bo ? rhPic(false, -6, 0, 22, 0, 1) + rhPic(true, 6, 0, 20, 0, 1) : rhPic(br, 0, 0, 25, 0, 1);
      me.textContent = (br && bo ? "Biberon, tétée" : br ? "Tétée" : "Biberon") + (one < 0 ? " : heure habituelle de repas" : " : un repas");
      var v = one < 0 ? D.all : D.one[one];
      fill(tiles, wkTile(v[0], one < 0 ? "de sommeil par jour" : "de sommeil ce jour-là", "s"), wkTile(v[1], "entre deux repas", "f"), wkTile(v[2], "son plus long sommeil"));
    }
    function chipsOn() { chips.forEach(function (c, i) { c.setAttribute("aria-pressed", want && i === day ? "true" : "false"); }); }
    function draw(now) {
      var t = calm ? 60 : Math.max(0, (now - WK.t0) / 1000), e = easeIO(k), one = e > 0.5 ? day : -1, mix = k > 0 && k < 1 ? Math.min(1, Math.abs(e - 0.5) * 2.6) : 1, a, b, o = mix;
      words(one);
      if (ld > 0.4) {
        a = "À " + clockMin(Math.min(1435, Math.round(at / 15) * 15));
        if (one >= 0) b = one === 6 && at > D.now ? "pas encore arrivé" : D.asleep(one, at) ? "endormi" : "éveillé";
        else { var q = D.past(at); b = q.length ? "dort " + plural(q.filter(function (d) { return D.asleep(d, at); }).length, "jour") + " sur " + q.length : "pas encore arrivé"; }
      } else if (one >= 0) { a = dayWord(days[one], one === 6); b = plural(D.som[one].length, "sommeil") + ", " + plural(D.rep[one].length, "repas"); }
      else if (t < 3.6) { a = (nn > 1 ? "Ses " + nn + " derniers jours" : "Sa première vague"); b = t < 0.3 ? NB : t < 2.6 ? dayWord(days[Math.min(6, Math.floor((t - 0.3) / 0.3))], t >= 2.1) : D.hab.length ? "et ses repas habituels" : NB; }
      else { a = who; b = nn > 6 ? "sur ses 7 derniers jours" : "sur " + plural(nn, "jour") + " noté" + (nn > 1 ? "s" : ""); o *= easeIO((t - 3.6) / 0.5); }
      if (title.textContent !== a) title.textContent = a;
      if (sub.textContent !== b) sub.textContent = b;
      title.style.opacity = sub.style.opacity = o.toFixed(2); tiles.style.opacity = mix.toFixed(2);
      chips.forEach(function (c, i) { c.style.opacity = t > 4 ? "" : (0.25 + 0.75 * clamp01(springIn((t - 0.3 - i * 0.3) * 1.1))).toFixed(2); });
      svg.innerHTML = rhWave(D, { t: t, sea: calm ? 60 : WK.sea, on: days.map(function (_, i) { return t > 8 ? 1 : springIn((t - 0.3 - i * 0.3) * 1.1); }), day: day, k: e, ld: ld, at: at }, W);
    }
    // La vague vit tant que la carte est à l'écran : 60 images par seconde quand elle répond, 30 ensuite, aucune hors de l'écran.
    // Sans toucher pendant 20 s, elle ralentit puis s'arrête (batterie) ; elle repart au toucher ou en revenant à l'écran.
    var REST = 20000, SLOW = 3000;
    function tick(now) {
      raf = 0;
      if (!card.isConnected) { if (io) io.disconnect(); return; }
      if (!seen) return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016, busy = k !== want || ld !== ldw || ldw || (now - WK.t0) < 7000;
      var idle = now - WK.live - REST;
      if (busy) idle = Math.min(idle, 0);
      if (!busy && !calm && now - last < 30) { raf = requestAnimationFrame(tick); return; }
      last = now; WK.sea += dt * (1 - easeIO(idle / SLOW));
      if (calm) { k = want; ld = ldw; } else { k += Math.sign(want - k) * Math.min(Math.abs(want - k), dt / 0.7); ld += (ldw - ld) * Math.min(1, dt * 14); if (Math.abs(ldw - ld) < 0.01) ld = ldw; }
      draw(now);
      if (!calm && idle < SLOW) raf = requestAnimationFrame(tick);
    }
    function wake() { WK.live = performance.now(); run(); }
    function run() { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } }
    function touch(i) {
      track("action", "rythme_jour");
      if (want && day === i) want = 0; else { if (want && k > 0.5) { k = 0.5; shown = null; } day = i; want = 1; }
      if (performance.now() - WK.t0 < 6000) WK.t0 = performance.now() - 6000;
      WK.rhythm = want ? days[day] : null; chipsOn(); wake();
    }
    // Glisser le doigt : lire une heure. Un défilement vertical de la page reste un défilement.
    var x0 = 0, y0 = 0, down = null, hold = 0;
    var read = function (e) { var r = wave.getBoundingClientRect(); at = Math.max(0, Math.min(1439, (e.clientX - r.left) / r.width * 1440)); }, start = function () { clearTimeout(hold); if (down != null) { ldw = 1; wake(); } };
    var stop = function () { clearTimeout(hold); down = null; if (ldw) { ldw = 0; wake(); } };
    wave.addEventListener("pointerdown", function (e) { if (e.button || down != null) return; down = e.pointerId; x0 = e.clientX; y0 = e.clientY; read(e); try { wave.setPointerCapture(e.pointerId); } catch (er) { /* pointeur déjà levé */ } if (e.pointerType === "mouse") start(); else hold = setTimeout(start, 130); });
    wave.addEventListener("pointermove", function (e) { if (e.pointerId !== down) return; read(e); if (!ldw && Math.abs(e.clientX - x0) > 6 && Math.abs(e.clientX - x0) > Math.abs(e.clientY - y0)) start(); else if (ldw) wake(); });
    wave.addEventListener("pointerup", stop); wave.addEventListener("pointercancel", stop);
    var size = function (w) { W = w; svg.setAttribute("viewBox", "0 0 " + w + " 270"); };
    size(W); chipsOn(); draw(performance.now());
    if (window.ResizeObserver) new ResizeObserver(function () { var w = wave.clientWidth; if (w && Math.abs(w - W) > 0.5) { size(w); draw(performance.now()); } }).observe(wave);
    if (window.IntersectionObserver) { io = new IntersectionObserver(function (l) { seen = l[l.length - 1].isIntersecting; if (!seen) gone = true; else if (gone) wake(); else run(); }); io.observe(wave); } else { seen = true; wake(); }
    return card;
  }

  /* ---------- Poids et taille : une ligne de temps depuis la naissance, et les percentiles de l'OMS en pointillés (maquette 84) ---------- */
  var OMS_URL = "https://www.who.int/tools/child-growth-standards/standards";
  // Les cinq percentiles à un âge donné (en jours), dans l'unité de la base ; null hors des tables (0 à 5 ans)
  function omsAt(kind, sex, day) {
    var T = window.GLOUPS_OMS, V = T && T[kind] && T[kind][sex], A = T && T.ages;
    if (!V || !(day >= 0) || day > A[A.length - 1]) return null;
    var i = 0; while (i < A.length - 2 && A[i + 1] <= day) i++;
    var k = (day - A[i]) / (A[i + 1] - A[i]);
    return T.pct.map(function (_, j) { return V[i * 5 + j] + (V[(i + 1) * 5 + j] - V[i * 5 + j]) * k; });
  }
  function growthCard(kind, canWrite) {
    var tall = kind === "length_mm", unit = tall ? 10 : 1000, sex = S.child.sex, born = S.child.birth_date;
    var list = (MEAS || []).filter(function (m) { return m.kind === kind; }), last = list[0];
    // Les tables de l'OMS s'arrêtent à 5 ans
    var young = born && window.GLOUPS_OMS && (Date.now() - atLocal(born, "00:00").getTime()) / DAY_MS < window.GLOUPS_OMS.ages[window.GLOUPS_OMS.ages.length - 1];
    var oms = !!(young && sex);
    var ask = !tall && young && !sex && S.role === "parent";
    var card = h("section", { class: "card chart growth", "data-kind": kind },
      h("div", { class: "row between" }, h("h2", { class: "title-m", text: tall ? "Taille" : "Poids" }),
        h("button", { type: "button", class: "avg tap sante", onclick: function () { sheetMeasList(kind); }, text: (last ? measVal(last) + " le " + shortDate(last.measured_at) : "aucune donnée") + " ›" })),
      growthChart(list, kind, unit, oms ? sex : null, canWrite),
      oms ? h("p", { class: "small muted oms" }, "Pointillés : ", h("a", { href: OMS_URL, target: "_blank", rel: "noopener", "aria-label": "percentiles selon l'OMS, ouvrir la page de l'OMS" }, "percentiles selon l'OMS"), sex === "f" ? ", pour les filles." : ", pour les garçons.") : null,
      ask ? h("div", { class: "oms-ask" }, h("span", { class: "small muted", text: "Fille ou garçon ? Pour les courbes de l'OMS." }), segPick([["f", "Fille"], ["m", "Garçon"]], null, setSex)) : null);
    return card;
  }
  var sexWait = false;
  async function setSex(v) {
    if (sexWait) return;
    sexWait = true;
    var r = await sb.from("children").update({ sex: v }).eq("id", S.child.id).select().single();
    sexWait = false;
    if (r.error) { toast(errMsg(r.error), { error: true }); return; }
    applyChild(r.data); track("action", "sexe_enfant");
    if (location.hash === "#/tendances") screenTrends();
  }
  function growthChart(list, kind, unit, sex, canWrite) {
    var tall = kind === "length_mm", name = tall ? "taille" : "poids", H = 237, Y0 = 8, Y1 = 210, HALO = sex ? "#EDF2F8" : "#FFFDF8";
    var dayNo = function (t) { return Math.round(startOfDay(new Date(t)).getTime() / DAY_MS - ref / DAY_MS); };
    var pts = list.slice().reverse();
    var ref = S.child.birth_date ? atLocal(S.child.birth_date, "00:00").getTime() : pts.length ? startOfDay(new Date(pts[0].measured_at)).getTime() : startOfDay(new Date()).getTime();
    // De la naissance à aujourd'hui : l'écart entre deux points est le temps passé entre deux mesures
    var N = Math.max(4, dayNo(Date.now()));
    var P = pts.map(function (m) { return { d: Math.max(0, Math.min(N, dayNo(m.measured_at))), v: m.value / unit, m: m }; });
    var NO = N;   // dernier jour des percentiles : aujourd'hui
    var at = function (d) { return omsAt(kind, sex, d).map(function (v) { return v / unit; }); };
    var vals = P.map(function (p) { return p.v; });
    if (sex) vals = vals.concat(at(0), at(NO));
    if (!vals.length) vals = tall ? [48, 54] : [3, 4.5];
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad2 = Math.max((hi - lo) * 0.06, tall ? 0.8 : 0.12); lo -= pad2; hi += pad2;
    var step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].filter(function (x) { return (hi - lo) / x <= 4.6; })[0] || 50;
    var wrap = h("div", { class: "gchart" + (ENTER ? " rise" : ""), role: "group", "aria-label": "Courbe de " + name + (P.length ? "" : " vide") + " depuis la naissance" });
    var fix = function (n) { return n.toFixed(1); };
    var short = function (m) { return (Math.round(m.value * (tall ? 1 : 0.1)) / (tall ? 10 : 100)).toFixed(tall ? 1 : 2).replace(".", ","); };

    function draw(W) {
      var x0 = 26, xe = W - (sex ? 30 : 8), X = function (d) { return x0 + 8 + d / N * (xe - x0 - 8); }, Y = function (v) { return Y1 - (v - lo) / (hi - lo) * (Y1 - Y0); };
      var svg = document.createElementNS(SVGNS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "wsvg"); svg.setAttribute("aria-hidden", "true");
      var add = function (tag, at2, txt) { var e = document.createElementNS(SVGNS, tag); Object.keys(at2).forEach(function (k) { e.setAttribute(k, at2[k]); }); if (txt != null) e.textContent = txt; svg.appendChild(e); return e; };
      var boxes = [], curves = [];
      if (sex) {
        var days = [], ds = Math.max(1, Math.ceil(NO / 120)); for (var d = 0; d < NO; d += ds) days.push(d); days.push(NO);
        var Q = days.map(at), line = function (j) { return days.map(function (d2, i) { return fix(X(d2)) + " " + fix(Y(Q[i][j])); }); };
        add("path", { d: "M" + line(4).join("L") + "L" + line(0).reverse().join("L") + "Z", fill: "#EDF2F8" });
      }
      for (var g = Math.ceil(lo / step) * step; g <= hi; g += step) {
        if (Y(g) > Y1 - 8) continue;
        add("path", { d: "M" + x0 + " " + fix(Y(g)) + "H" + fix(xe + 5), stroke: "#E9E2D4" });
        add("text", { x: x0 - 6, y: fix(Y(g) + 4), "text-anchor": "end", fill: "#5B655D" }, String(Math.round(g * 10) / 10).replace(".", ","));
      }
      if (sex) window.GLOUPS_OMS.pct.forEach(function (n, j) {
        var big = j === 0 || j === 4, y = Y(at(NO)[j]);
        add("path", { d: "M" + line(j).join("L"), fill: "none", stroke: big ? "#54749C" : "#8FA5C0", "stroke-width": big ? 2.4 : 1.5, "stroke-dasharray": big ? "0.1 6.5" : "0.1 4", "stroke-linecap": "round", class: "g-pct" });
        var t = add("text", { x: fix(X(NO) + 11), y: fix(y + 4), "font-weight": 600, fill: big ? "#3F5F87" : "#5F7795" }, String(n));
        var e = document.createElementNS(SVGNS, "tspan"); e.setAttribute("font-size", 8); e.setAttribute("dy", -3.5); e.textContent = "e"; t.appendChild(e);
        boxes.push([X(NO) + 10, y - 6, X(NO) + 30, y + 6]);
        if (big) curves.push(days.map(function (d2, i) { return [X(d2), Y(Q[i][j])]; }));
      });
      // Ligne de temps : quatre ou cinq dates régulières, et un petit repère par jour, par semaine ou par mois
      add("path", { d: "M" + x0 + " " + Y1 + "H" + fix(xe + 5), stroke: "#D9D0BE", "stroke-width": 1.5 });
      var small = N <= 45 ? 1 : N <= 200 ? 7 : 30.4375, big5 = [], cuts = Math.min(4, Math.floor((xe - x0) / (N > 330 ? 84 : 60)));
      for (var f = 0; f <= cuts; f++) { var bd = Math.round(N * f / cuts); if (big5.indexOf(bd) < 0) big5.push(bd); }
      for (var s = 0; s <= N; s += small) if (N / small <= 70) add("path", { d: "M" + fix(X(s)) + " " + Y1 + "v4", stroke: "#CFC6B4", "stroke-width": 1.5, "stroke-linecap": "round" });
      big5.forEach(function (b, i) {
        var t2 = new Date(ref); t2.setDate(t2.getDate() + b);
        add("path", { d: "M" + fix(X(b)) + " " + Y1 + "v7", stroke: "#8B948C", "stroke-width": 1.5, "stroke-linecap": "round" });
        add("text", { x: fix(i === 0 ? X(b) - 10 : i === big5.length - 1 ? (sex ? X(b) + 14 : X(b) + 6) : X(b)), y: Y1 + 22, "text-anchor": i === 0 ? "start" : i === big5.length - 1 ? "end" : "middle", fill: "#4C564F" }, N > 330 ? t2.toLocaleDateString("fr-FR", { month: "short", year: "numeric" }) : shortDate(t2));
      });
      var xy = P.map(function (p) { return [X(p.d), Y(p.v)]; });
      add("path", { d: "M" + xy.map(function (q) { return fix(q[0]) + " " + fix(q[1]); }).join("L"), fill: "none", stroke: "#2E5D94", "stroke-width": 3, "stroke-linejoin": "round", "stroke-linecap": "round", class: "g-line" });
      if (!P.length) svg.lastChild.remove();
      // Chaque valeur choisit sa place : au-dessus, en dessous ou à côté du point, sans couvrir un point, la courbe ni une autre valeur.
      // La plus récente d'abord, puis la première, puis en remontant le temps. Sans place libre, le toucher donne la valeur.
      var hits = function (b, line2) {
        for (var i = 0; i < line2.length; i++) {
          var a = line2[i], c = line2[i + 1] || a, n = Math.max(1, Math.ceil(Math.max(Math.abs(c[0] - a[0]), Math.abs(c[1] - a[1])) / 2));
          for (var k = 0; k <= n; k++) { var px = a[0] + (c[0] - a[0]) * k / n, py = a[1] + (c[1] - a[1]) * k / n; if (px > b[0] && px < b[2] && py > b[1] && py < b[3]) return true; }
        }
        return false;
      };
      var over = function (b, c) { return b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]; };
      var many = P.length > 1 && P.length > (xe - x0) / 11;
      var order = P.map(function (_, i) { return i; }).reverse(); if (order.length > 2) order.splice(1, 0, order.pop());
      order.forEach(function (i) {
        var txt = short(P[i].m), w = txt.length * 6.1 + 1, q = xy[i], rd = i === P.length - 1 ? 8 : 6.5, found = null;
        var spots = []; [0, w * 0.3, -w * 0.3, w * 0.5, -w * 0.5].forEach(function (dx) { [-1, 1].forEach(function (side) { spots.push([dx, side]); }); }); spots.push([-rd - w / 2 - 2, 0], [rd + w / 2 + 2, 0]);
        for (var pass = 0; pass < 2 && !found; pass++) for (var k = 0; k < spots.length && !found; k++) {
          var cx = Math.max(x0 + w / 2 + 1, Math.min(W - w / 2, q[0] + spots[k][0])), top = spots[k][1] < 0 ? q[1] - rd - 11.5 : spots[k][1] ? q[1] + rd + 2 : q[1] - 9, b = [cx - w / 2, top, cx + w / 2, top + 9.5];
          if (b[1] < 0 || b[3] > Y1 - 3) continue;
          if (boxes.some(function (c) { return over(b, c); }) || hits([b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1], xy)) continue;
          if (xy.some(function (z, n) { return over(b, [z[0] - 5, z[1] - 5, z[0] + 5, z[1] + 5]); })) continue;
          if (!pass && curves.some(function (c) { return hits([b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1], c); })) continue;
          found = [cx, b];
        }
        if (!found) return;
        boxes.push([found[1][0] - 2, found[1][1] - 1, found[1][2] + 2, found[1][3] + 1]);
        add("text", { x: fix(found[0]), y: fix(found[1][3] - 0.5), "text-anchor": "middle", "font-weight": 700, fill: "#264F80", stroke: HALO, "stroke-width": 3, "stroke-linejoin": "round", "paint-order": "stroke", class: "g-val" }, txt);
      });
      fill(wrap, svg, P.map(function (p, i) {
        return h("button", { type: "button", class: "wdot" + (i === P.length - 1 ? " last" : many ? " many" : ""), "aria-label": measName(p.m) + " " + measVal(p.m) + " le " + fmtDayLong(p.m.measured_at), vars: { left: fix(xy[i][0]) + "px", top: fix(xy[i][1]) + "px" }, onclick: function () { sheetMeas(p.m); } });
      }), P.length ? null : h("div", { class: "wempty" }, h("span", { text: canWrite ? "Notez " + (tall ? "une taille" : "un poids") + " avec Plus" : tall ? "Aucune taille notée" : "Aucun poids noté" })));
    }
    // Les écritures gardent leur taille sur tous les écrans : le dessin suit la largeur de la carte
    var W0 = Math.max(240, Math.min(window.innerWidth, 560) - 68); draw(W0); var seen = false;
    var fit = function () { var w = wrap.clientWidth; if (w && Math.abs(w - W0) > 0.5) { W0 = w; if (wrap.isConnected && seen) wrap.classList.remove("rise"); draw(w); } seen = true; };
    if (window.ResizeObserver) new ResizeObserver(fit).observe(wrap); else requestAnimationFrame(fit);
    return wrap;
  }

  /* ---------- Écran : tendances ---------- */
  function screenTrends() {
    var canWrite = S.role === "parent" || S.role === "proche";
    if (!S.child) { screenHome(); return; }
    if (MEAS === null) {
      var first = !trendsWait;
      if (first) { trendsWait = true; loadMeasures(); setTimeout(function () { if (MEAS === null && location.hash === "#/tendances") { MEAS = []; trendsWait = false; afterMeas(); } }, 1500); }
      if (ENTER && first && appEl.firstChild) { trendsEnter = true; return; }
    }
    var days = last7();
    if (ENTER || WK.child !== S.child.id) { WK.child = S.child.id; WK.sleep = WK.feed = WK.rhythm = null; }
    var feeds = days.map(function (d) { return startsIn(d, isFeed).length; });
    var breastMin = days.map(function (d) { return inDay(d, function (e) { return e.type === "feed.breast" && e.ended_at; }).reduce(function (s, x) { return s + x.min; }, 0); });
    var allFeeds = S.events.filter(isFeed).slice().sort(function (a, b) { return new Date(a.started_at) - new Date(b.started_at); });
    var gaps = []; for (var i = 1; i < allFeeds.length; i++) { var g = (new Date(allFeeds[i].started_at) - new Date(allFeeds[i - 1].started_at)) / 60000; if (g > 0 && g < 480) gaps.push(g); }
    var left = 0, right = 0;
    S.events.forEach(function (e) { if (e.type === "feed.breast" && e.ended_at) { var m = (new Date(e.ended_at) - new Date(e.started_at)) / 60000; if (e.data.side === "left") left += m; else if (e.data.side === "right") right += m; else { left += m / 2; right += m / 2; } } });
    var sides = left + right ? Math.round(left / (left + right) * 100) + " / " + Math.round(right / (left + right) * 100) + NB + "%" : "";
    var stat = function (v, l) { return h("div", null, h("b", { text: v }), h("span", { text: l })); };

    // Couches : mouillées, selles ou toutes, au choix
    function diaperCard() {
      var mode = TR.diaper, vals = days.map(function (d) { return diapersIn(d, d + DAY_MS, mode).length; });
      var stack = mode === "all" ? days.map(function (d) {
        var l = diapersIn(d, d + DAY_MS, "all"), n = { pipi: 0, deux: 0, selles: 0 };
        l.forEach(function (e) { n[diaperKind(e)]++; });
        return [[n.pipi, "couche"], [n.deux, "deux"], [n.selles, "selles"]];
      }) : null;
      var wet = mode === "wet";
      var card = barChart({ title: "Couches", cls: mode === "poo" ? "selles" : "couche", days: days, values: vals, stack: stack, max: wet ? Math.max(10, Math.max.apply(null, vals)) : Math.max(mode === "all" ? 8 : 5, Math.max.apply(null, vals) + 1),
        band: wet ? [6, 8] : null, bandLabel: "repère 6 à 8", low: wet, avg: mean(vals),
        fmt: function (x) { return dec(x) + (wet ? " mouillées" : mode === "poo" ? " selles" : " / jour"); }, fmtDay: function (x) { return x + (wet ? " mouillées" : mode === "poo" ? " avec selles" : " couches"); },
        head: segPick([["wet", "Mouillées"], ["poo", "Selles"], ["all", "Toutes"]], mode, function (m) { TR.diaper = m; lsSet("gloups.trDiaper", m); track("action", "couches_" + m); card.replaceWith(diaperCard()); }, "tr-seg"),
        onDay: function (i) { sheetDiaperDetail(days[i]); }, onAll: function () { sheetDiaperDetail(null); },
        extra: mode === "all" ? legend([["l-pee", "Pipi"], ["l-both", "Pipi et selles"], ["l-poo", "Selles"]]) : wet ? h("p", { class: "small muted", text: "Mouillées : toute couche avec pipi, y compris pipi et selles." }) : null });
      return card;
    }

    // Courbe de température : points touchables
    function curve(list, o) {
      var svg = document.createElementNS(SVGNS, "svg");
      svg.setAttribute("viewBox", "0 0 320 130"); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("class", "wsvg"); svg.setAttribute("aria-hidden", "true");
      var line = function (y, col, dash) { var l = document.createElementNS(SVGNS, "line"); [["x1", 0], ["y1", y], ["x2", 320], ["y2", y], ["stroke", col], ["vector-effect", "non-scaling-stroke"]].concat(dash ? [["stroke-dasharray", "4 4"]] : []).forEach(function (p) { l.setAttribute(p[0], p[1]); }); svg.appendChild(l); };
      line(112, "#E4DCCB");
      var wrap = h("div", { class: "wchart" + (o.cls ? " " + o.cls : "") + (ENTER ? " rise" : ""), role: "img", "aria-label": o.aria });
      wrap.append(svg);
      if (!list.length) { wrap.append(h("span", { class: "wempty", text: o.empty })); return wrap; }
      var P = list.map(function (m) { return { t: new Date(m.measured_at).getTime(), v: o.val(m), m: m }; }).sort(function (a, b) { return a.t - b.t; });
      var t0 = o.t0 != null ? o.t0 : P[0].t, t1 = o.t1 != null ? o.t1 : Math.max(P[P.length - 1].t, t0 + DAY_MS);
      var lo = Math.min.apply(null, P.map(function (p) { return p.v; })), hi = Math.max.apply(null, P.map(function (p) { return p.v; }));
      if (o.lo != null) lo = Math.min(lo, o.lo); if (o.hi != null) hi = Math.max(hi, o.hi);
      var pad2 = Math.max(o.pad, (hi - lo) * 0.25); lo -= pad2; hi += pad2;
      var X = function (t) { return 16 + (t - t0) / (t1 - t0) * 288; }, Y = function (v) { return 100 - (v - lo) / (hi - lo) * 80; };
      if (o.alert != null) {
        var ya = Y(o.alert);
        var zone = document.createElementNS(SVGNS, "rect"); [["x", 0], ["y", 0], ["width", 320], ["height", Math.max(0, ya)], ["fill", "rgba(176,74,58,.09)"]].forEach(function (p) { zone.setAttribute(p[0], p[1]); }); svg.appendChild(zone);
        line(ya, "#B04A3A", true);
        wrap.append(h("span", { class: "walert", vars: { top: (ya / 130 * 100) + "%" }, text: o.alertLabel }));
      }
      var pl = document.createElementNS(SVGNS, "polyline");
      pl.setAttribute("points", P.map(function (p) { return X(p.t).toFixed(1) + "," + Y(p.v).toFixed(1); }).join(" "));
      [["fill", "none"], ["stroke", "#2E5D94"], ["stroke-width", "2.5"], ["stroke-linejoin", "round"], ["vector-effect", "non-scaling-stroke"]].forEach(function (p) { pl.setAttribute(p[0], p[1]); });
      svg.appendChild(pl);
      P.forEach(function (p) {
        wrap.append(h("button", { type: "button", class: "wdot" + (measHot(p.m) ? " hot" : ""), "aria-label": measName(p.m) + " " + measVal(p.m) + " le " + fmtDayLong(p.t) + " à " + hhmm(p.t), vars: { left: (X(p.t) / 320 * 100) + "%", top: (Y(p.v) / 130 * 100) + "%" }, onclick: function () { sheetMeas(p.m); } }));
      });
      // Valeur écrite à côté de chaque point, sans chevauchement
      if (o.lbl) {
        // Fièvres d'abord, puis du plus récent au plus ancien : au-dessus du point, sinon en dessous si la place est libre
        // (ni autre valeur ni autre point). En dernier recours seulement, le point reste sans étiquette (le toucher l'affiche).
        var order = P.slice().reverse(), boxes = [];
        order = order.filter(function (p) { return measHot(p.m); }).concat(order.filter(function (p) { return !measHot(p.m); }));
        var dots = P.map(function (p) { return { x: X(p.t) / 320 * 100, y: Y(p.v) / 130 * 100 }; });
        var free = function (x, y, self) {
          return !boxes.some(function (b) { return Math.abs(b.x - x) < 13 && Math.abs(b.y - y) < 11; }) &&
            !dots.some(function (d) { return d !== self && Math.abs(d.x - x) < 8.5 && Math.abs(d.y - y) < 9; }) && y > 3 && y < 97;
        };
        order.forEach(function (p) {
          var i = P.indexOf(p), px = dots[i].x, py = dots[i].y, up = py - 11.5, dn = py + 12.3;
          var side = free(px, up, dots[i]) ? "above" : free(px, dn, dots[i]) ? "below" : null;
          if (!side) return;
          boxes.push({ x: px, y: side === "above" ? up : dn });
          wrap.append(h("span", { class: "wlbl" + (side === "below" ? " below" : "") + (measHot(p.m) ? " hot" : ""), "aria-hidden": "true", vars: { left: Math.min(94, Math.max(6, px)) + "%", top: py + "%" }, text: o.lbl(p.m) }));
        });
      }
      if (o.axis) wrap.append(h("div", { class: "wax" }, h("span", { text: o.axis[0] }), h("span", { text: o.axis[1] })));
      return wrap;
    }
    var tempAll = (MEAS || []).filter(function (m) { return m.kind === "temp_dc"; });
    var temp7 = tempAll.filter(function (m) { return new Date(m.measured_at).getTime() >= days[0]; });
    var lastT = tempAll[0];
    var headBtn = function (cls, txt, fn) { return h("button", { type: "button", class: "avg tap " + cls, onclick: fn, text: txt + " ›" }); };
    var hot7 = temp7.filter(measHot).length;

    mount(h("main", { class: "screen" },
      h("span", { class: "eyebrow", text: S.child.first_name + " · 7 derniers jours" }),
      h("h1", { class: "title-l", text: "Tendances" }), tourHint("tendances"),
      rhythmCard(days),
      sleepCard(days),
      feedCard(days, sides) || barChart({ title: "Repas / 24 h", cls: "repas", days: days, values: feeds, max: 15, band: [8, 12], bandLabel: "repère 8 à 12", avg: mean(feeds), fmt: dec, fmtDay: function (x) { return x + " repas"; },
        onDay: function (i) { sheetFeedDetail(days[i]); }, onAll: function () { sheetFeedDetail(null); },
        extra: h("div", { class: "stats" },
          stat(mean(breastMin) ? dur(mean(breastMin)) : "-", "au sein / jour"),
          stat(gaps.length ? dur(gaps.reduce(function (a, b) { return a + b; }, 0) / gaps.length) : "-", "écart moyen"),
          stat(sides ? sides.replace(NB + "%", "") : "-", "% gauche / droit")) }),
      diaperCard(),
      h("section", { class: "card chart" },
        h("div", { class: "row between" }, h("h2", { class: "title-m", text: "Température" }), headBtn("sante", lastT ? measVal(lastT) + " le " + shortDate(lastT.measured_at) : "aucune donnée", function () { sheetMeasList("temp_dc"); })),
        curve(temp7, { cls: "temp", aria: "Courbe de température sur 7 jours", empty: temp7.length || !tempAll.length ? (canWrite ? "Notez une température avec Plus, puis Température" : "Aucune température notée") : "Aucune température sur 7 jours",
          val: function (m) { return m.value / 10; }, lbl: function (m) { return measNum(m) + "°"; }, pad: 0.3, lo: 36.5, hi: 37.8, alert: 38, alertLabel: "38 °C", t0: days[0], t1: days[0] + 7 * DAY_MS, axis: [shortDate(days[0]), "auj."] }),
        temp7.length ? h("p", { class: "small muted", text: temp7.length + " relevé" + (temp7.length > 1 ? "s" : "") + " sur 7 jours" + (hot7 ? ", " + hot7 + " à 38 °C ou plus" : "") + ". Touchez un point pour le détail." }) : null),
      growthCard("weight_g", canWrite),
      growthCard("length_mm", canWrite),
      signsCard(canWrite),
      foodBookCard(),
      notesCard(canWrite),
      h("p", { class: "small muted", text: "Repères indicatifs, à discuter avec la sage-femme ou le pédiatre. Sommeil : National Sleep Foundation (0 à 3 mois). Repas : AFPA, premier mois. Couches : Manuel MSD." })));
    appEl.append(dock("tendances", canWrite));
  }

  /* ---------- Diversification : repas solides dès 4 mois (v0.21, bêta) ----------
     Les repas solides sont des notes « augmentées » (data.kind = "solid") : la version 0.20 et l'app iPhone
     les lisent comme des notes (« Note · Repas solide · Carotte »), sans rien changer à la base. */
  var VTYPE = { solid: "feed.solid", obs: "obs" };
  function evIn(e) { if (e && e.type === "note" && e.data && VTYPE[e.data.kind]) e.type = VTYPE[e.data.kind]; return e; }
  function evsIn(list) { (list || []).forEach(evIn); return list || []; }
  function dbType(t) { return t === "feed.solid" || t === "obs" ? "note" : t; }
  CAT["feed.solid"] = "repas";
  EDIT_TITLE["feed.solid"] = "Repas solide";

  var FAMILIES = [["legumes", "Légumes"], ["fruits", "Fruits"], ["feculents", "Féculents"], ["proteines", "Protéines"], ["laitiers", "Laitages"]];
  var FAM_COLOR = { legumes: "#4E8A55", fruits: "#C2543F", feculents: "#A8661A", proteines: "#B75A4A", laitiers: "#5A50A0" };
  // 9 allergènes majeurs proposés dès le début de la diversification (repères PNNS / SFP)
  var ALLERGENS = [["lait", "Lait", "yaourt"], ["gluten", "Gluten (blé)", "ble"], ["oeuf", "Œuf", "oeuf"], ["poisson", "Poisson", "saumon"], ["arachide", "Arachide", "arachide"],
    ["coque", "Fruits à coque", "noix"], ["soja", "Soja", null], ["sesame", "Sésame", null], ["crustaces", "Crustacés", "crevette"]];
  // id, nom, famille, allergène, ordre de proposition (les plus courants d'abord)
  var FOODS = [
    ["carotte", "Carotte", "legumes"], ["courgette", "Courgette", "legumes"], ["patate", "Patate douce", "legumes"], ["haricots", "Haricots verts", "legumes"],
    ["potiron", "Potiron", "legumes"], ["pois", "Petits pois", "legumes"], ["epinards", "Épinards", "legumes"], ["brocoli", "Brocoli", "legumes"],
    ["panais", "Panais", "legumes"], ["poireau", "Poireau", "legumes"], ["betterave", "Betterave", "legumes"], ["chou_fleur", "Chou-fleur", "legumes"], ["tomate", "Tomate", "legumes"],
    ["pomme", "Pomme", "fruits"], ["poire", "Poire", "fruits"], ["banane", "Banane", "fruits"], ["peche", "Pêche", "fruits"], ["abricot", "Abricot", "fruits"],
    ["mangue", "Mangue", "fruits"], ["prune", "Prune", "fruits"], ["avocat", "Avocat", "fruits"], ["fraise", "Fraise", "fruits"], ["kiwi", "Kiwi", "fruits"],
    ["pdt", "Pomme de terre", "feculents"], ["riz", "Riz", "feculents"], ["ble", "Pâtes (blé)", "feculents", "gluten"], ["semoule", "Semoule", "feculents", "gluten"],
    ["pain", "Pain", "feculents", "gluten"], ["avoine", "Flocons d'avoine", "feculents", "gluten"], ["quinoa", "Quinoa", "feculents"], ["polenta", "Polenta", "feculents"],
    ["lentilles", "Lentilles corail", "proteines"], ["poulet", "Poulet", "proteines"], ["oeuf", "Œuf", "proteines", "oeuf"], ["saumon", "Saumon", "proteines", "poisson"],
    ["cabillaud", "Cabillaud", "proteines", "poisson"], ["boeuf", "Bœuf", "proteines"], ["jambon", "Jambon blanc", "proteines"], ["tofu", "Tofu", "proteines", "soja"],
    ["arachide", "Beurre de cacahuète", "proteines", "arachide"], ["noix", "Poudre d'amande", "proteines", "coque"], ["sesame", "Purée de sésame", "proteines", "sesame"],
    ["crevette", "Crevette", "proteines", "crustaces"],
    ["yaourt", "Yaourt nature", "laitiers", "lait"], ["fromage_blanc", "Fromage blanc", "laitiers", "lait"], ["fromage", "Fromage", "laitiers", "lait"], ["beurre", "Beurre", "laitiers", "lait"]
  ].map(function (f, i) { return { id: f[0], name: f[1], fam: f[2], allergen: f[3] || null, rank: i }; });
  var FOOD = {}; FOODS.forEach(function (f) { FOOD[f.id] = f; });
  var FOOD_SVG = {"carotte":["#E07A3A","#4E8A55","","<path class=\"m\" d=\"M28 13c5 0 9 4 8 9L15 39c-1.6 1.3-3.6-.6-2.3-2.3L22 17c1.2-2.5 3.4-4 6-4z\"/> <path class=\"a\" d=\"M30 14c-1.5-4-.5-8 2.5-10 2 3 1.5 7-.5 10z\"/><path class=\"a\" d=\"M33 16.5c3-2.5 7-3.2 10-1.2-2 3-6 4-10 2.2z\"/> <path class=\"d\" d=\"M27 21l-3-1.5M22 28l-3-1.5\"/>"],"courgette":["#3F7A4A","#9BB65E","","<path class=\"m\" d=\"M10 36c-2-2-1-5 2-7L31 12c3-2 6-2 7 0 1 2 0 5-3 7L16 37c-2 1.6-4.5 1-6-1z\"/> <path class=\"a\" d=\"M36.5 11.5l3.5-3.5 2.5 2.5-3.5 3.5z\"/> <path class=\"d\" d=\"M15 31l14-12\"/>"],"patate":["#B75A4A","#E9925A","","<path class=\"m\" d=\"M7 26c0-7 7-12 17-12s17 4 17 10-7 12-17 12S7 32 7 26z\"/> <path class=\"d\" d=\"M15 21h2.5M30 31h2.5M33 20h2\"/>"],"epinards":["#3D7A4E","#2B5E3C","","<path class=\"a\" d=\"M22 39h4v6h-4z\"/> <path class=\"m\" d=\"M24 5c10 4 15 13 13 22-2 8-8 12-13 12S13 35 11 27C9 18 14 9 24 5z\"/> <path class=\"d\" d=\"M24 12v25M24 20l-6-4M24 20l6-4M24 28l-8-5M24 28l8-5\"/>"],"pois":["#8DB860","#4E8A55","","<path class=\"m\" d=\"M5 27c9-9 29-13 38-8-6 11-28 17-38 8z\"/> <circle class=\"a\" cx=\"15\" cy=\"25\" r=\"4\"/><circle class=\"a\" cx=\"24\" cy=\"22.5\" r=\"4\"/><circle class=\"a\" cx=\"33\" cy=\"21\" r=\"3.6\"/> <path class=\"d\" d=\"M43 19c1-3 3-4 4-4\"/>"],"pomme":["#C2543F","#4E8A55","","<path class=\"m\" d=\"M24 15c-4-3-12-3-14 4-2 8 3 21 9 21 2 0 3-1 5-1s3 1 5 1c6 0 11-13 9-21-2-7-10-7-14-4z\"/> <path class=\"a\" d=\"M25 13c1-5 5-8 10-7-1 5-5 8-10 7z\"/> <path class=\"d\" d=\"M24 15c0-3-.6-6-2-8\"/>"],"poire":["#B9B04A","#4E8A55","","<path class=\"m\" d=\"M24 12c-3 0-5 3-5 7 0 3-7 6-7 13 0 6 5 10 12 10s12-4 12-10c0-7-7-10-7-13 0-4-2-7-5-7z\"/> <path class=\"a\" d=\"M25 10c2-4 6-5 9-4-2 4-5 5-9 4z\"/> <path class=\"d\" d=\"M24 12c0-2 0-4-1-6\"/>"],"banane":["#E2B23C","#8A5212","","<path class=\"m\" d=\"M10 16c1 13 10 22 23 21 4 0 7-2 8-4-1-1-3 0-5 0-11 1-18-6-20-17-1-4-6-4-6 0z\"/> <path class=\"a\" d=\"M9 16l1-5 5 1-1 4z\"/><path class=\"a\" d=\"M39 33l3 1.5-1 2.5-3-1z\"/> <path class=\"d\" d=\"M15 21c3 7 9 11 17 12\"/>"],"riz":["#A8661A","#FFFDF8","#F5E4C8","<path class=\"a\" d=\"M10 24c0-6 6-10 14-10s14 4 14 10z\"/> <path class=\"m\" d=\"M6 24h36c0 9-8 16-18 16S6 33 6 24z\"/> <path class=\"d\" d=\"M18 19l2 1M25 17h2M30 20l2 1M22 21.5l1.5.5\"/>"],"lentilles":["#D9743C","#B85A2A","","<ellipse class=\"m\" cx=\"17\" cy=\"20\" rx=\"6\" ry=\"4.5\"/><ellipse class=\"m\" cx=\"31\" cy=\"18\" rx=\"6\" ry=\"4.5\"/> <ellipse class=\"m\" cx=\"24\" cy=\"30\" rx=\"7\" ry=\"5.2\"/><ellipse class=\"a\" cx=\"12\" cy=\"33\" rx=\"5\" ry=\"3.8\"/><ellipse class=\"a\" cx=\"36\" cy=\"31\" rx=\"5\" ry=\"3.8\"/>"],"poulet":["#C68A4A","#FFFDF8","#F5E4C8","<path class=\"a\" d=\"M20 24l4 4-7.5 7.5a3.2 3.2 0 1 1-4.5 4.5 3.2 3.2 0 1 1-4.5-4.5 3.2 3.2 0 1 1 4.5-4.5z\"/> <path class=\"m\" d=\"M21 27c-4-6-1-16 7-18 8-2 14 5 12 12-2 7-11 10-19 6z\"/> <path class=\"d\" d=\"M30 13c3 0 6 3 6 6\"/>"],"oeuf":["#FFFDF8","#E8A93A","#F5E4C8","<path class=\"m\" d=\"M24 5c7 0 13 12 13 21s-6 16-13 16-13-7-13-16S17 5 24 5z\"/> <circle class=\"a\" cx=\"24\" cy=\"30\" r=\"6.5\"/>"],"saumon":["#E58A6B","#C9604A","","<path class=\"a\" d=\"M36 20l7-6v20l-7-6z\"/> <path class=\"m\" d=\"M5 24c6-9 21-12 32-4v8c-11 8-26 5-32-4z\"/> <path class=\"d\" d=\"M18 17c2 4 2 10 0 14M24 19v10M29 20v8\"/><circle class=\"e\" cx=\"11.5\" cy=\"22.5\" r=\"1.6\"/>"],"yaourt":["#FFFDF8","#5A50A0","#E6E2F5","<path class=\"m\" d=\"M12 14h24l-3 26c0 1-1 2-2 2H17c-1 0-2-1-2-2z\"/> <path class=\"a\" d=\"M9.5 9.5h29v5h-29z\"/> <path class=\"d\" d=\"M14 23h20\"/>"],"ble":["#D4A24A","#A8661A","","<path class=\"d\" d=\"M24 44V10\"/> <path class=\"m\" d=\"M23.5 16c-4-2-5.5-6-4.5-9.5 4 1 5.5 5 4.5 9.5zM24.5 16c4-2 5.5-6 4.5-9.5-4 1-5.5 5-4.5 9.5z\"/> <path class=\"m\" d=\"M23.5 25c-4-2-5.5-6-4.5-9.5 4 1 5.5 5 4.5 9.5zM24.5 25c4-2 5.5-6 4.5-9.5-4 1-5.5 5-4.5 9.5z\"/> <path class=\"m\" d=\"M23.5 34c-4-2-5.5-6-4.5-9.5 4 1 5.5 5 4.5 9.5zM24.5 34c4-2 5.5-6 4.5-9.5-4 1-5.5 5-4.5 9.5z\"/>"],"arachide":["#C99A62","#8A5212","","<path class=\"m\" d=\"M24 5c6 0 9 4 9 9 0 3-2.5 5-2.5 9s2.5 6 2.5 9c0 6-3 10-9 10s-9-4-9-10c0-3 2.5-5 2.5-9S15 17 15 14c0-5 3-9 9-9z\"/> <path class=\"d\" d=\"M20 26h8M19 34h10M21 31h6\"/>"],"noix":["#B98552","#8A5212","","<path class=\"m\" d=\"M24 8c9 0 16 7 16 16s-7 16-16 16S8 33 8 24 15 8 24 8z\"/> <path class=\"d\" d=\"M24 9v30M15 17c3 2 3 5 0 7M33 17c-3 2-3 5 0 7M16 30c2-1 4 0 5 2M32 30c-2-1-4 0-5 2\"/>"],"crevette":["#E57B5A","#C9604A","","<path class=\"a\" d=\"M17 36l-7 6h10z\"/> <path class=\"m\" d=\"M35 12c-11-2-23 4-24 16-.7 7 4 11 9 9.5 3-1 3-5 0-6-3 0-4-3-3-6 2-6 9-9 16-7.5z\"/> <path class=\"d\" d=\"M22 15.5l2 4M16 20l3.5 2.5M13 27h4M35 12c4-1 7 1 9 4M33 12.5c2-3 5-5 9-5\"/><circle class=\"e\" cx=\"31\" cy=\"14.5\" r=\"1.4\"/>"]};
  function foodOf(x) { return FOOD[x.id] || { id: x.id, name: x.name, fam: x.fam || "legumes", allergen: x.allergen || null, custom: true }; }
  // Pictogramme « pastille » (piste B choisie par Axel le 21/12) ; aliment sans dessin : cuillère aux couleurs de sa famille
  function foodIcon(f, size) {
    size = size || 28;
    var d = FOOD_SVG[f.id], el = document.createElement("span");
    el.className = "fi" + (d && d[0] === "#FFFDF8" ? " w" : "");
    el.setAttribute("aria-hidden", "true");
    el.style.width = el.style.height = size + "px";
    if (d) { el.style.setProperty("--c", d[0]); el.style.setProperty("--k", d[1]); if (d[2]) el.style.setProperty("--bg", d[2]); }
    else { var c = FAM_COLOR[f.fam] || "#A8661A"; el.style.setProperty("--c", c); el.style.setProperty("--k", c); }
    var inner = Math.round(size * 0.74);
    // Dessins constants du code (aucune donnée saisie) : innerHTML sans risque
    el.innerHTML = '<svg width="' + inner + '" height="' + inner + '" viewBox="0 0 48 48">' + (d ? d[3] : '<circle class="m" cx="24" cy="15" r="8.5"/><path class="m" d="M21.5 22h5l-1 20c0 1.5-3 1.5-3 0z"/>') + "</svg>";
    return el;
  }

  // Réglages par enfant, dans families.settings (déjà synchronisé entre parents) : diversif[enfant] = auto | on | off
  function famSet(key, childId, val) {
    var st = Object.assign({}, S.family.settings || {}), m = Object.assign({}, st[key] || {});
    if (val === undefined) delete m[childId]; else m[childId] = val;
    st[key] = m;
    return sb.from("families").update({ settings: st }).eq("id", S.family.id).then(function (r) { if (!r.error) S.family.settings = st; return r; });
  }
  function famGet(key, childId) { var m = S.family && S.family.settings && S.family.settings[key]; return m ? m[childId] : undefined; }
  function divMode(c) { return famGet("diversif", c.id) || "auto"; }
  function fourMonths(c) {
    if (!c || !c.birth_date) return null;
    var b = new Date(c.birth_date + "T00:00:00"); return new Date(b.getFullYear(), b.getMonth() + 4, b.getDate());
  }
  function divOn(c) {
    if (!c) return false;
    var m = divMode(c); if (m === "on") return true; if (m === "off") return false;
    var f = fourMonths(c); return !!f && Date.now() >= f.getTime();
  }
  // Jours avant les 4 mois, pendant les 2 dernières semaines seulement (bulle en pointillés, carte d'accueil)
  function divSoon(c) {
    if (!c || divMode(c) !== "auto" || divOn(c)) return null;
    var f = fourMonths(c); if (!f) return null;
    var d = Math.ceil((f - startOfDay(new Date())) / DAY_MS);
    return d >= 1 && d <= 14 ? d : null;
  }
  function fourLabel(c) { var f = fourMonths(c); return f ? f.getDate() + (f.getDate() === 1 ? "er" : "") + " " + MONTHS_LONG[f.getMonth()] : "à 4 mois"; }
  var MONTHS_LONG = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  async function setDivMode(c, m, quiet) {
    var r = await famSet("diversif", c.id, m === "auto" ? undefined : m);
    if (r.error) { toast(errMsg(r.error), { error: true }); return false; }
    track("action", "diversif_" + m);
    if (!quiet) toast(m === "on" ? "Repas solides activés pour " + c.first_name : m === "off" ? "Repas solides désactivés" : "Repas solides : automatiques dès 4 mois");
    return true;
  }

  // Historique complet des repas solides de l'enfant (le carnet remonte au-delà des 7 jours chargés)
  var SOLIDS = { child: null, rows: null, at: 0 };
  async function loadSolids(force) {
    if (!S.child) return [];
    if (!force && SOLIDS.child === S.child.id && SOLIDS.rows && Date.now() - SOLIDS.at < 5 * 60000) return SOLIDS.rows;
    var r = await sb.from("events").select("*").eq("child_id", S.child.id).eq("type", "note").eq("data->>kind", "solid").is("deleted_at", null)
      .order("started_at", { ascending: true }).limit(3000);
    if (r.error) return SOLIDS.rows || [];
    SOLIDS = { child: S.child.id, rows: evsIn(r.data || []), at: Date.now() };
    return SOLIDS.rows;
  }
  // Repas solides connus : historique + saisies récentes (dédoublonnés)
  function solidRows() {
    var seen = {}, out = [];
    (SOLIDS.child === (S.child && S.child.id) ? SOLIDS.rows || [] : []).concat(S.events.filter(function (e) { return e.type === "feed.solid"; })).forEach(function (e) {
      if (seen[e.id]) return; seen[e.id] = 1; out.push(e);
    });
    var live = {}; S.events.forEach(function (e) { live[e.id] = e; });
    return out.map(function (e) { return live[e.id] || e; }).sort(function (a, b) { return new Date(a.started_at) - new Date(b.started_at); });
  }
  // Carnet : un aliment = première fois, nombre de fois, goût, réaction
  function foodBook() {
    var book = {};
    solidRows().forEach(function (e) {
      var d = e.data || {};
      (d.foods || []).forEach(function (x) {
        var b = book[x.id] || (book[x.id] = { food: foodOf(x), first: e.started_at, firstEv: e, n: 0, likes: [], refused: 0, reaction: null });
        b.n++; if (d.liked) b.likes.push(d.liked);
        b.refused = d.liked === 1 ? b.refused + 1 : d.liked === 3 ? 0 : b.refused;
        if (d.reaction && d.reaction !== "none" && x.first) b.reaction = { code: d.reaction, at: e.started_at };
      });
    });
    return book;
  }
  var REACTIONS = { none: "Rien à signaler", skin: "Plaques ou boutons", vomit: "Vomissements", other: "Autre" };
  var QTY = { taste: "Goûté", some: "Quelques cuillères", all: "Tout mangé" };
  function solidText(d) {
    var names = (d.foods || []).map(function (x) { return x.name + (x.first ? " (1re fois)" : ""); }).join(", ");
    return ("Repas solide · " + names + (d.qty ? " · " + QTY[d.qty].toLowerCase() : "")).slice(0, 500);
  }
  function likedFace(v, size) {
    var s = size || 20, mouth = v === 3 ? "M8.5 14c1.8 2 5.2 2 7 0" : v === 1 ? "M8.5 16c1.8-2 5.2-2 7 0" : "M9 15h6";
    var svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("width", s); svg.setAttribute("height", s); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor"); svg.setAttribute("stroke-width", "1.8"); svg.setAttribute("stroke-linecap", "round"); svg.setAttribute("aria-hidden", "true");
    ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M9 9.5v.5M15 9.5v.5", mouth].forEach(function (p) { var e = document.createElementNS(SVGNS, "path"); e.setAttribute("d", p); svg.appendChild(e); });
    return svg;
  }
  var LIKED = { 1: "Pas aimé", 2: "Bof", 3: "Aimé" };

  /* Saisie d'un repas solide */
  async function sheetSolid() {
    var picked = {}, qty = null, liked = null, q = "";
    var book = foodBook(), tried = Object.keys(book).map(function (k) { return book[k]; }).sort(function (a, b) { return b.n - a.n; });
    var search = h("input", { class: "input", type: "search", placeholder: "Chercher un aliment", "aria-label": "Chercher un aliment", autocomplete: "off" });
    var lists = h("div", { class: "stack sd-lists" });
    var info = h("p", { class: "sd-info", hidden: true, text: "Première fois : demain, Gloups vous demandera s'il y a eu une réaction." });
    var save = h("button", { class: "btn primary full", disabled: true });
    function chip(f, first) {
      var on = !!picked[f.id];
      return h("button", { type: "button", class: "chip food-chip" + (first ? " new" : ""), "aria-pressed": on ? "true" : "false", onclick: function () {
        if (picked[f.id]) delete picked[f.id]; else picked[f.id] = { id: f.id, name: f.name, fam: f.fam, allergen: f.allergen || undefined, first: !book[f.id] || undefined };
        draw();
      } }, foodIcon(f, 26), h("span", { text: f.name }), f.allergen ? h("span", { class: "alg", text: "allergène" }) : null);
    }
    function draw() {
      var n = norm(q), match = function (f) { return !n || norm(f.name).indexOf(n) >= 0; };
      var tr = tried.filter(function (b) { return match(b.food); }).map(function (b) { return chip(b.food, false); });
      var nw = FOODS.filter(function (f) { return !book[f.id] && match(f); });
      if (!n) nw = nw.slice(0, tried.length ? 5 : 8);
      // Aliment déjà coché mais masqué par la recherche ou la liste courte : il reste visible
      Object.keys(picked).forEach(function (id) { var f = foodOf(picked[id]); if (!book[id] && nw.indexOf(f) < 0 && (!FOOD[id] || !match(f) || n === "")) { if (FOOD[id] && nw.indexOf(FOOD[id]) < 0) nw.unshift(FOOD[id]); else if (!FOOD[id]) nw.unshift(f); } });
      var nwEls = nw.map(function (f) { return chip(f, true); });
      var exact = n && FOODS.concat(tried.map(function (b) { return b.food; })).some(function (f) { return norm(f.name) === n; });
      if (n && !exact) nwEls.push(h("button", { type: "button", class: "chip food-chip add", onclick: function () {
        var nm = q.trim().slice(0, 40); nm = nm.charAt(0).toUpperCase() + nm.slice(1);
        var id = "x_" + norm(nm).replace(/[^a-z0-9]+/g, "_");
        picked[id] = { id: id, name: nm, fam: "legumes", first: !book[id] || undefined };
        search.value = ""; q = ""; draw();
      } }, icon("plus", 16), h("span", { text: "Ajouter « " + q.trim().slice(0, 40) + " »" })));
      fill(lists, 
        tr.length ? h("div", { class: "field" }, h("span", { text: "Déjà goûtés" }), h("div", { class: "chips" }, tr)) : null,
        h("div", { class: "field" }, h("span", { text: tried.length ? "À découvrir" : "Premiers aliments" }), nwEls.length ? h("div", { class: "chips" }, nwEls) : h("span", { class: "small muted", text: "Aucun aliment trouvé." })));
      var ids = Object.keys(picked), firsts = ids.filter(function (id) { return picked[id].first; });
      info.hidden = !firsts.length;
      save.disabled = !ids.length;
      save.textContent = ids.length ? "Enregistrer " + ids.length + " aliment" + (ids.length > 1 ? "s" : "") : "Choisissez un aliment";
    }
    search.addEventListener("input", function () { q = search.value; draw(); });
    var qSeg = h("div", { class: "seg", role: "group", "aria-label": "Quantité" });
    function drawQ() { fill(qSeg, Object.keys(QTY).map(function (k) { return h("button", { type: "button", "aria-pressed": qty === k ? "true" : "false", onclick: function () { qty = qty === k ? null : k; drawQ(); }, text: QTY[k] }); })); }
    var faces = h("div", { class: "faces", role: "group", "aria-label": "Il a aimé ?" });
    function drawL() { fill(faces, [1, 2, 3].map(function (v) { return h("button", { type: "button", class: "face f" + v, "aria-pressed": liked === v ? "true" : "false", "aria-label": LIKED[v], onclick: function () { liked = liked === v ? null : v; drawL(); } }, likedFace(v, 24)); })); }
    var t = timeChooser();
    save.onclick = async function () {
      var foods = Object.keys(picked).map(function (id) { var x = Object.assign({}, picked[id]); Object.keys(x).forEach(function (k) { if (x[k] === undefined) delete x[k]; }); return x; });
      if (!foods.length) return;
      var d = { kind: "solid", foods: foods };
      if (qty) d.qty = qty; if (liked) d.liked = liked;
      d.text = solidText(d);
      var ev = await logEvent("feed.solid", d, { started: t.value() });
      if (ev) SOLIDS.at = 0;
    };
    drawQ(); drawL(); draw();
    openSheet("Repas solide", h("div", { class: "stack sd-sheet" }, entryPicker(), search, lists,
      h("div", { class: "field" }, h("span", null, "Quantité ", h("span", { class: "muted", text: "(facultatif)" })), qSeg),
      h("div", { class: "row between sd-liked" }, h("span", { class: "small", text: "Il a aimé ?" }), faces),
      info, t.el, save));
    if (SOLIDS.child !== S.child.id || !SOLIDS.rows) { await loadSolids(); book = foodBook(); tried = Object.keys(book).map(function (k) { return book[k]; }).sort(function (a, b) { return b.n - a.n; }); Object.keys(picked).forEach(function (id) { if (book[id]) delete picked[id].first; }); draw(); }
  }
  function norm(s) { return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").trim(); }

  /* Avant 4 mois : explication, puis activation si le médecin l'a conseillé */
  function sheetDivEarly(c) {
    c = c || S.child;
    openSheet("Diversification", h("div", { class: "stack div-early" },
      h("span", { class: "div-ic", "aria-hidden": "true" }, icon("spoon", 26)),
      h("h3", { class: "title-l", text: "Commencer la diversification plus tôt ?" }),
      h("p", { text: "On conseille de ne pas commencer avant 4 mois. Si votre médecin vous l'a proposé (par exemple pour un bébé né prématuré), vous pouvez activer les repas solides dès maintenant." }),
      h("p", { class: "small muted div-note", text: "Vous pourrez changer d'avis dans la fiche de " + c.first_name + ", rubrique Diversification." }),
      h("button", { class: "btn primary full", onclick: async function () { if (await setDivMode(c, "on")) { closeSheet(); route(); } }, text: "Activer maintenant" }),
      h("button", { class: "btn full", onclick: async function () { await famSet("divcard", c.id, true); closeSheet(); route(); }, text: "Attendre 4 mois" })));
  }
  // Carte d'accueil, une seule fois, dans les 2 semaines avant les 4 mois
  function divSoonCard(canWrite) {
    var c = S.child, d = divSoon(c);
    if (!d || !canWrite || S.role !== "parent" || famGet("divcard", c.id)) return null;
    var hide = function () { famSet("divcard", c.id, true).then(function () { route(); }); };
    return h("section", { class: "card div-card" },
      h("div", { class: "div-head" }, h("span", { class: "div-ic", "aria-hidden": "true" }, icon("spoon", 22)),
        h("span", { class: "grow" }, h("span", { class: "k", text: "Diversification · " + (d >= 7 ? "dans " + Math.round(d / 7) + " semaine" + (d >= 11 ? "s" : "") : "dans " + d + " jour" + (d > 1 ? "s" : "")) }), h("b", { text: "Bientôt les premières cuillères" })),
        h("button", { class: "x", "aria-label": "Masquer", onclick: hide }, icon("x", 18))),
      h("p", { class: "small", text: "Gloups ajoutera les repas solides à 4 mois. Votre médecin vous a conseillé de commencer plus tôt ?" }),
      h("div", { class: "big2" },
        h("button", { class: "btn primary", onclick: async function () { if (await setDivMode(c, "on")) route(); }, text: "Activer maintenant" }),
        h("button", { class: "btn", onclick: hide, text: "J'attends 4 mois" })));
  }
  // Le lendemain d'une première fois : « Une réaction depuis ? »
  function reactionCard(canWrite) {
    if (!canWrite) return null;
    var today = startOfDay(new Date()).getTime();
    var e = S.events.filter(function (x) {
      if (x.type !== "feed.solid" || !x.data || x.data.reaction) return false;
      var t = new Date(x.started_at).getTime();
      return t < today && t >= today - 3 * DAY_MS && (x.data.foods || []).some(function (f) { return f.first; });
    }).sort(function (a, b) { return new Date(b.started_at) - new Date(a.started_at); })[0];
    if (!e) return null;
    var firsts = e.data.foods.filter(function (f) { return f.first; }), fn = firsts.map(function (f) { return f.name.toLowerCase(); }).join(", ");
    return h("section", { class: "card react-card" },
      h("div", { class: "div-head" }, firsts.length === 1 ? foodIcon(foodOf(firsts[0]), 40) : h("span", { class: "div-ic", "aria-hidden": "true" }, icon("spoon", 22)),
        h("span", { class: "grow" }, h("span", { class: "k", text: dayLabel(e.started_at) + " à " + hhmm(e.started_at) + " · " + (firsts.length === 1 ? "première fois : " : "premières fois : ") + fn }), h("b", { text: "Une réaction depuis ?" }))),
      h("div", { class: "react-grid" }, Object.keys(REACTIONS).map(function (k) {
        return h("button", { type: "button", class: "btn" + (k === "none" ? "" : " soft"), onclick: function () { setReaction(e, k); }, text: REACTIONS[k] });
      })));
  }
  async function setReaction(e, k) {
    var d = Object.assign({}, e.data, { reaction: k });
    var r = await sb.from("events").update({ data: d }).eq("id", e.id).select().single();
    if (r.error) { toast(errMsg(r.error), { error: true }); return; }
    replaceEvent(r.data); SOLIDS.at = 0; track("action", "reaction_" + k);
    route();
    if (k === "none") { toast("C'est noté : rien à signaler"); return; }
    var names = e.data.foods.filter(function (f) { return f.first; }).map(function (f) { return f.name; }).join(", ");
    openSheet("Réaction notée", h("div", { class: "stack" },
      h("p", { class: "react-warn", text: names + " marqué « à surveiller ». Parlez-en au médecin avant de le reproposer." }),
      h("p", { class: "react-15" }, icon("phone", 18), h("span", { text: "Gêne pour respirer, gonflement du visage ou des lèvres : appelez le 15." })),
      h("button", { class: "btn primary full", onclick: closeSheet, text: "Compris" })));
  }

  /* Carnet d'aliments (Tendances) */
  function foodBookCard() {
    var c = S.child, rows = solidRows();
    if (!divOn(c) && !rows.length) return null;
    if (SOLIDS.child !== c.id || !SOLIDS.rows) loadSolids().then(function () { if (location.hash === "#/tendances") route(); });
    var book = foodBook(), n = Object.keys(book).length, alg = algDone(book);
    var since = rows.length ? Math.max(1, Math.round((Date.now() - new Date(rows[0].started_at)) / (7 * DAY_MS))) : 0;
    return h("section", { class: "card chart fb-card" },
      h("div", { class: "row between" }, h("h2", { class: "title-m", text: "Carnet d'aliments" }), h("button", { type: "button", class: "avg tap repas", onclick: function () { track("action", "carnet"); sheetFoodBook(); }, text: "Ouvrir ›" })),
      h("button", { type: "button", class: "fb-hero", onclick: function () { sheetFoodBook(); } },
        h("span", { class: "fb-n" }, h("b", { text: String(n) }), h("span", { text: n ? "aliment" + (n > 1 ? "s" : "") + " découvert" + (n > 1 ? "s" : "") + (since ? " en " + since + " semaine" + (since > 1 ? "s" : "") : "") : "Pas encore de repas solide" })),
        h("span", { class: "fb-alg" }, h("b", { text: alg + " / 9" }), h("span", { text: "allergènes" }))),
      n ? null : h("p", { class: "small muted", text: "Pour noter un repas : bouton +, Repas, puis Solide." }));
  }
  function algDone(book) { return ALLERGENS.filter(function (a) { return Object.keys(book).some(function (k) { return book[k].food.allergen === a[0]; }); }).length; }
  async function sheetFoodBook() {
    await loadSolids();
    var fam = "all", body = h("div", { class: "stack" });
    function draw() {
      var book = foodBook(), list = Object.keys(book).map(function (k) { return book[k]; }).sort(function (a, b) { return new Date(a.first) - new Date(b.first); });
      var shown = list.filter(function (b) { return fam === "all" || b.food.fam === fam; });
      var tabs = h("div", { class: "chips fb-tabs" }, [["all", "Tous"]].concat(FAMILIES).map(function (f) {
        return h("button", { type: "button", class: "chip", "aria-pressed": fam === f[0] ? "true" : "false", onclick: function () { fam = f[0]; draw(); }, text: f[1] });
      }));
      fill(body, 
        h("button", { type: "button", class: "fb-hero", onclick: sheetAllergens },
          h("span", { class: "fb-n" }, h("b", { text: String(list.length) }), h("span", { text: "aliment" + (list.length > 1 ? "s" : "") + " découvert" + (list.length > 1 ? "s" : "") })),
          h("span", { class: "fb-alg" }, h("b", { text: algDone(book) + " / 9" }), h("span", { text: "allergènes ›" }))),
        tabs,
        shown.length ? h("div", { class: "list fb-list" }, shown.map(function (b) {
          var avg = b.likes.length ? Math.round(b.likes.reduce(function (s, v) { return s + v; }, 0) / b.likes.length) : null, t = new Date(b.first);
          return h("div", { class: "item fb-row" }, foodIcon(b.food, 36),
            h("span", { class: "what" }, h("b", { text: b.food.name }),
              h("span", { text: "1re fois le " + t.getDate() + NB + MONTHS[t.getMonth()] + " · " + b.n + " fois" }),
              b.reaction ? h("span", { class: "tag warn", text: REACTIONS[b.reaction.code] + " · à surveiller" }) : b.refused >= 3 ? h("span", { class: "tag", text: "Refusé " + b.refused + " fois · à reproposer" }) : null),
            avg ? h("span", { class: "face f" + avg, "aria-label": LIKED[avg] }, likedFace(avg, 22)) : null);
        })) : h("p", { class: "small muted", text: list.length ? "Aucun aliment de cette famille pour l'instant." : "Les aliments apparaîtront ici après le premier repas solide." }),
        h("p", { class: "small muted", text: "Un aliment refusé peut demander 8 à 10 essais avant d'être accepté : n'hésitez pas à le reproposer." }));
    }
    draw();
    openSheet("Carnet d'aliments", body);
  }
  function sheetAllergens() {
    var book = foodBook(), c = S.child, done = algDone(book);
    var allergies = (famGet("allergies", c.id) || []).slice();
    var box = h("div", { class: "stack" });
    function draw() {
      fill(box, 
        h("p", { class: "small muted", text: "Ils peuvent être proposés dès le début de la diversification, entre 4 et 6 mois, un nouveau à la fois." }),
        h("div", { class: "alg-bar", role: "img", "aria-label": done + " sur 9" }, h("span", { vars: { width: (done / 9 * 100).toFixed(1) + "%" } }), h("b", { text: done + " sur 9" })),
        h("div", { class: "list alg-list" }, ALLERGENS.map(function (a) {
          var hits = Object.keys(book).map(function (k) { return book[k]; }).filter(function (b) { return b.food.allergen === a[0]; }).sort(function (x, y) { return new Date(x.first) - new Date(y.first); });
          var warn = hits.filter(function (b) { return b.reaction; })[0], first = hits[0];
          var st = warn ? "warn" : first ? "ok" : "todo";
          return h("div", { class: "item alg-row " + st },
            h("span", { class: "alg-st", "aria-hidden": "true" }, st === "ok" ? icon("check", 16) : st === "warn" ? icon("alert", 16) : null),
            h("span", { class: "what" }, h("b", { text: a[1] }),
              h("span", { text: warn ? "le " + new Date(warn.reaction.at).getDate() + NB + MONTHS[new Date(warn.reaction.at).getMonth()] + " · " + REACTIONS[warn.reaction.code].toLowerCase() + ", à surveiller" : first ? "introduit le " + new Date(first.first).getDate() + NB + MONTHS[new Date(first.first).getMonth()] + " (" + first.food.name.toLowerCase() + ")" : "pas encore proposé" })));
        })),
        h("section", { class: "card alg-known" },
          h("div", { class: "row between" }, h("span", { class: "stack", vars: { gap: "0" } }, h("b", { text: "Allergies connues" }), h("span", { class: "small muted", text: allergies.length ? allergies.join(", ") : "aucune pour l'instant" })),
            S.role === "parent" ? h("button", { class: "btn small", onclick: addAllergy, text: "Ajouter" }) : null),
          allergies.length && S.role === "parent" ? h("div", { class: "chips" }, allergies.map(function (x) {
            return h("button", { type: "button", class: "chip", "aria-label": "Retirer " + x, onclick: function () { allergies = allergies.filter(function (y) { return y !== x; }); saveAll(); } }, x, " ×");
          })) : null),
        h("p", { class: "small muted", text: "Allergies dans la famille : demandez conseil au médecin avant de commencer." }));
    }
    function addAllergy() {
      var inp = h("input", { class: "input", maxlength: 40, placeholder: "Ex. protéines de lait de vache", "aria-label": "Allergie" });
      box.append(h("div", { class: "row", vars: { gap: "8px" } }, inp, h("button", { class: "btn primary", onclick: function () { var v = inp.value.trim(); if (!v) return; allergies.push(v); saveAll(); }, text: "OK" })));
      inp.focus();
    }
    function saveAll() { famSet("allergies", c.id, allergies.length ? allergies : undefined).then(function (r) { if (r.error) toast(errMsg(r.error), { error: true }); draw(); }); }
    draw();
    openSheet("Allergènes majeurs", box);
  }

  // Fiche de l'enfant : Automatique dès 4 mois / Activée / Désactivée
  function divSetting(c) {
    var mode = divMode(c), seg = h("div", { class: "seg div-seg", role: "group", "aria-label": "Diversification" }), note = h("p", { class: "small muted" });
    function draw() {
      fill(seg, [["auto", "Auto", "dès 4 mois"], ["on", "Activée"], ["off", "Désactivée"]].map(function (o) {
        return h("button", { type: "button", "aria-pressed": mode === o[0] ? "true" : "false", onclick: async function () {
          var was = mode; mode = o[0]; draw();
          if (!(await setDivMode(c, mode, true))) { mode = was; draw(); }
        } }, o[1], o[2] ? h("small", { text: o[2] }) : null);
      }));
      var f = fourMonths(c), before = f && Date.now() < f.getTime();
      note.textContent = mode === "off" ? "La bulle « Solide » n'apparaît pas. Les repas déjà notés restent dans le carnet."
        : mode === "on" ? (before ? "Activée avant 4 mois : à faire seulement sur conseil du médecin." : "Les repas solides sont disponibles dans le bouton +, Repas.")
        : before ? "Les repas solides apparaîtront le " + fourLabel(c) + ", aux 4 mois de " + c.first_name + "." : "Les repas solides sont disponibles depuis les 4 mois de " + c.first_name + ".";
    }
    draw();
    return h("section", { class: "card div-set" },
      h("div", { class: "div-head" }, h("span", { class: "div-ic", "aria-hidden": "true" }, icon("spoon", 22)),
        h("span", { class: "grow" }, h("b", { text: "Diversification" }), h("span", { class: "small muted", text: "Repas solides, carnet d'aliments, allergènes" }))),
      seg, note);
  }
  // Modifier un repas solide : quantité, goût (les aliments se corrigent en supprimant puis en notant de nouveau)
  function solidEditParts(d0) {
    var qty = d0.qty || null, liked = d0.liked || null;
    var qSeg = h("div", { class: "seg", role: "group", "aria-label": "Quantité" }), faces = h("div", { class: "faces" });
    function draw() {
      fill(qSeg, Object.keys(QTY).map(function (k) { return h("button", { type: "button", "aria-pressed": qty === k ? "true" : "false", onclick: function () { qty = qty === k ? null : k; draw(); }, text: QTY[k] }); }));
      fill(faces, [1, 2, 3].map(function (v) { return h("button", { type: "button", class: "face f" + v, "aria-pressed": liked === v ? "true" : "false", "aria-label": LIKED[v], onclick: function () { liked = liked === v ? null : v; draw(); } }, likedFace(v, 24)); }));
    }
    draw();
    return { els: [h("div", { class: "chips" }, (d0.foods || []).map(function (x) { return h("span", { class: "chip food-chip ro" }, foodIcon(foodOf(x), 26), h("span", { text: x.name })); })), qSeg, h("div", { class: "row between sd-liked" }, h("span", { class: "small", text: "Il a aimé ?" }), faces)],
      data: function () { var d = { qty: qty || undefined, liked: liked || undefined }; d.text = solidText(Object.assign({}, d0, { qty: qty })); return d; } };
  }

  /* ---------- Signes observés (reflux…) corrélés aux repas et au sommeil (v0.21, bêta) ----------
     Un signe est une note « augmentée » (data.kind = "obs") : lisible comme une note par la 0.20 et l'app iPhone. */
  CAT.obs = "obs"; CAT_COLOR.obs = "#8F3B66";
  EDIT_TITLE.obs = "Modifier le signe";
  // id : nom, icône, moment de la question de suivi (meal = après chaque repas, evening = le soir, day = une fois par jour)
  var SIGNS = {
    reflux: ["Reflux", "up", "meal"], regurg: ["Régurgitation", "drop", "meal"], rot: ["Rot difficile", "bubble2", "meal"],
    gaz: ["Ventre dur, gaz", "swirl", "evening"], hoquet: ["Hoquet", "wave", "meal"], toux: ["Toux", "cough", "day"],
    peau: ["Rougeurs", "spots", "day"], selles: ["Selles inhabituelles", "diaper", "day"]
  };
  // Pictogrammes en pastille (même style que les aliments, piste B) : [couleur, accent, fond, dessin 48 × 48]
  var SIGN_SVG = {
    reflux: ["#EBB3C2", "#8F3B66", "#F4DEE9", '<circle class="m" cx="24" cy="29" r="13"/><path class="w" d="M11.5 31c4-2.5 8 1.5 12.5 0s8.5-2.5 12.5 0a12.5 12.5 0 0 1-25 0z"/><path class="ar" d="M24 30V6M17.5 12.5L24 6l6.5 6.5"/>'],
    regurg: ["#FFFDF8", "#8F3B66", "#F4DEE9", '<path class="m s" d="M24 7c5 8 12 15 12 22a12 12 0 0 1-24 0c0-7 7-14 12-22z"/><path class="d" d="M19 30a5 5 0 0 0 5 5"/><circle class="a" cx="38" cy="12" r="2.6"/><circle class="a" cx="10" cy="16" r="2"/>'],
    rot: ["#FFFDF8", "#8F3B66", "#F4DEE9", '<circle class="m s" cx="19" cy="29" r="10"/><circle class="m s" cx="33" cy="17" r="6.5"/><circle class="m s" cx="36" cy="33" r="4"/><path class="d" d="M14 25a6 6 0 0 1 4-3"/>'],
    gaz: ["#E9B44C", "#8F3B66", "#F4DEE9", '<circle class="m" cx="24" cy="24" r="15"/><path class="sw2" d="M24 24c0-2.4 3.4-2.4 3.4 0 0 4-6.8 4-6.8 0 0-6.4 10.6-6.4 10.6 0 0 8.6-14.4 8.6-14.4 0 0-10.6 18.4-11 18.4-1"/>'],
    hoquet: ["#FFFDF8", "#8F3B66", "#F4DEE9", '<path class="m s" d="M7 15c0-4 3-7 7-7h20c4 0 7 3 7 7v10c0 4-3 7-7 7H22l-8 7v-7c-4 0-7-3-7-7z"/><path class="ar" d="M12 20h5l3-5 4 10 3-5h9"/>'],
    toux: ["#A9C1E0", "#8F3B66", "#F4DEE9", '<path class="m" d="M12 34c-4 0-6-3-6-6s2-6 6-6c0-6 5-10 11-10 5 0 9 3 10 8h1c4 0 7 3 7 7s-3 7-7 7z"/><path class="ar" d="M15 27h10M20 21.5h7"/>'],
    peau: ["#F2C9A8", "#D2543F", "#F4DEE9", '<path class="m" d="M10 14c4-4 24-4 28 0 4 6 4 14 0 20-4 4-24 4-28 0-4-6-4-14 0-20z"/><circle class="a" cx="18" cy="19" r="2.6"/><circle class="a" cx="29" cy="17" r="2"/><circle class="a" cx="24" cy="27" r="2.8"/><circle class="a" cx="33" cy="28" r="2.2"/><circle class="a" cx="15" cy="30" r="1.8"/>'],
    selles: ["#FFFDF8", "#A8661A", "#F4DEE9", '<path class="m s" d="M7 14h34v6c0 11-8 19-17 19S7 31 7 20z"/><path class="d" d="M7 20c6 0 9 4 9 9M41 20c-6 0-9 4-9 9"/><circle class="a" cx="24" cy="24" r="4.5"/>'],
    autre: ["#FFFDF8", "#8F3B66", "#F4DEE9", '<path class="ar" d="M24 12v24M12 24h24"/>'],
    note: ["#FFFDF8", "#5E6B63", "#ECE6DA", '<path class="m s" d="M13 7h17l7 7v25c0 1.5-1 2.5-2.5 2.5h-21C12 41.5 11 40.5 11 39V9.5C11 8 12 7 13 7z"/><path class="d" d="M17 20h14M17 27h14M17 34h9"/>']
  };
  function signIcon(k, size) {
    size = size || 26;
    var d = SIGN_SVG[k] || SIGN_SVG.autre, el = document.createElement("span"), inner = Math.round(size * 0.78);
    el.className = "fi si"; el.setAttribute("aria-hidden", "true"); el.style.width = el.style.height = size + "px";
    el.style.setProperty("--c", d[0]); el.style.setProperty("--k", d[1]); el.style.setProperty("--bg", d[2]);
    // Dessins constants du code (aucune donnée saisie) : innerHTML sans risque
    el.innerHTML = '<svg width="' + inner + '" height="' + inner + '" viewBox="0 0 48 48">' + d[3] + "</svg>";
    return el;
  }
  var LEVELS3 = { 1: "léger", 2: "moyen", 3: "fort" };
  var SIGN_Q = { gaz: "du ventre dur ou des gaz", toux: "de la toux", peau: "des rougeurs", selles: "des selles inhabituelles" };
  function signName(d) { return d.sign === "autre" ? (d.label || "Autre signe") : d.sign === "none" ? "Rien à signaler" : (SIGNS[d.sign] || [d.sign])[0]; }
  function obsLabel(d) {
    if (d.sign === "none") return "Rien à signaler" + (d.of && SIGNS[d.of] ? " (" + SIGNS[d.of][0].toLowerCase() + ")" : "");
    return signName(d) + (d.night ? " · cette nuit" : "") + (d.level ? " · " + (d.night ? (d.level >= 3 ? "plusieurs" : "1 ou 2") : LEVELS3[d.level]) : "");
  }
  function obsText(d, extra) {
    var t = obsLabel(d) + (d.meal ? " · " + d.meal.gap + NB + "min après " + d.meal.what : "") + (extra ? " · " + extra : "");
    return t.slice(0, 500);
  }
  // Repas : tétée terminée, biberon, repas solide ; heure de référence = fin du repas
  function isMeal(e) { return e.type === "feed.breast" || e.type === "feed.bottle" || e.type === "feed.solid"; }
  function mealEnd(e) { return new Date(e.ended_at || e.started_at).getTime(); }
  function mealWhat(e) { var d = e.data || {}; return e.type === "feed.bottle" ? "le biberon de " + hhmm(e.started_at) : e.type === "feed.solid" ? "le repas solide de " + hhmm(e.started_at) : "la tétée de " + hhmm(e.started_at); }
  // Le signe se rattache seul au repas qui précède (jusqu'à 2 h avant)
  function mealBefore(t, kid) {
    var best = null;
    S.events.forEach(function (e) {
      if (!isMeal(e) || (kid && e.child_id !== kid) || !e.ended_at && e.type === "feed.breast") return;
      var m = mealEnd(e); if (m <= t && t - m <= 2 * 3600000 && (!best || m > mealEnd(best))) best = e;
    });
    return best;
  }
  function mealRef(e, t) { return { id: e.id, type: e.type, what: mealWhat(e), gap: Math.max(0, Math.round((t - mealEnd(e)) / 60000)) }; }
  function obsRows(from) { return S.events.filter(function (e) { return e.type === "obs" && (!from || new Date(e.started_at).getTime() >= from); }); }

  /* Plus > Note ou signe */
  function sheetObs(preset) {
    var sign = preset || null, level = 2, label = "";
    var chips = h("div", { class: "chips obs-chips" }), lvl = h("div", { class: "seg", role: "group", "aria-label": "Intensité" });
    var lvlBox = h("div", { class: "field" }, h("span", { text: "Intensité" }), lvl);
    var other = h("input", { class: "input", maxlength: 40, placeholder: "Quel signe ?", "aria-label": "Autre signe", hidden: true });
    var ta = h("textarea", { class: "input obs-ta", rows: 2, maxlength: 400, placeholder: "Sans signe choisi : une simple note..." });
    var t = timeChooser(), when = h("div", { class: "obs-when" }), save = h("button", { class: "btn primary full" });
    // Heure et précisions repliées : la fiche tient sur un petit écran (iPhone SE) ; un toucher les déplie
    // Heure toujours réglable, affichée d'emblée comme sur le biberon (Axel, 21/12)
    var tBox = h("div", { class: "obs-fold" }, t.el);
    var taOpen = false, taBtn = h("button", { type: "button", class: "obs-foldbtn", onclick: function () { taOpen = true; draw(); ta.focus(); }, text: "+ Ajouter une précision" });
    function linked() { var w = t.value().getTime(); var m = mealBefore(w, S.child && S.child.id); return m ? mealRef(m, w) : null; }
    function draw() {
      fill(chips, Object.keys(SIGNS).concat(["autre"]).map(function (k) {
        return h("button", { type: "button", class: "chip obs-chip" + (k === "autre" ? " add" : ""), "aria-pressed": sign === k ? "true" : "false", onclick: function () { sign = sign === k ? null : k; draw(); if (sign === "autre") other.focus(); } },
          signIcon(k, 28), h("span", { text: k === "autre" ? "Autre" : SIGNS[k][0] }));
      }));
      fill(lvl, [1, 2, 3].map(function (v) { return h("button", { type: "button", "aria-pressed": level === v ? "true" : "false", onclick: function () { level = v; draw(); }, text: LEVELS3[v].charAt(0).toUpperCase() + LEVELS3[v].slice(1) }); }));
      lvlBox.hidden = !sign; other.hidden = sign !== "autre";
      var showTa = !sign || taOpen || ta.value.trim(); ta.hidden = !showTa; taBtn.hidden = !!showTa;
      var m = sign ? linked() : null;
      // replaceChildren(null) écrirait « null » (vu sur iPhone, 21/12)
      if (m) fill(when, h("span", { class: "obs-meal" }, icon("bottle", 16), h("span", null, h("b", { text: m.gap + NB + "min après " + m.what.replace(/ de \d\d:\d\d$/, "") })))); else when.replaceChildren();
      save.textContent = sign ? "Enregistrer · " + (sign === "autre" ? (other.value.trim() || "autre signe") : SIGNS[sign][0]) + " " + LEVELS3[level] : "Enregistrer la note";
    }
    other.addEventListener("input", draw);
    t.el.addEventListener("pointerup", function () { setTimeout(draw, 350); });
    t.el.addEventListener("keyup", draw);
    save.onclick = function () {
      var txt = ta.value.trim();
      if (!sign) { if (txt) logEvent("note", { text: txt }); else toast("Choisissez un signe ou écrivez une note.", { error: true }); return; }
      if (sign === "autre" && !other.value.trim()) { other.focus(); return; }
      var w = t.value(), d = { kind: "obs", sign: sign, level: level };
      if (sign === "autre") d.label = other.value.trim().slice(0, 40);
      var m = linked(); if (m) d.meal = m;
      if (txt) d.note = txt;
      d.text = obsText(d, txt);
      logEvent("obs", d, { started: w });
    };
    draw();
    openSheet("Note ou signe", h("div", { class: "stack obs-sheet" }, entryPicker(),
      h("div", { class: "field" }, h("span", { text: "Qu'avez-vous remarqué ?" }), chips), other, lvlBox, ta, h("div", { class: "obs-wrow" }, when, taBtn, tBox), save));
  }
  // Réponse rapide depuis une carte de l'accueil
  async function quickObs(d, at) {
    d = Object.assign({ kind: "obs" }, d); d.text = obsText(d);
    return logEvent("obs", d, at ? { started: at } : {});
  }

  /* Suivi d'un signe : families.settings.suivi[enfant][signe] = { from, days (0 = sans fin), stop7 } */
  function suivi(c) { return famGet("suivi", (c || S.child).id) || {}; }
  function tracked(kind) { var s = suivi(); return Object.keys(s).filter(function (k) { return !kind || (SIGNS[k] && SIGNS[k][2] === kind); }); }
  function setSuivi(sign, conf) {
    var s = Object.assign({}, suivi()); if (conf) s[sign] = conf; else delete s[sign];
    return famSet("suivi", S.child.id, Object.keys(s).length ? s : undefined).then(function (r) { if (r.error) toast(errMsg(r.error), { error: true }); return r; });
  }
  function suiviDay(conf) { return Math.floor((startOfDay(new Date()) - startOfDay(new Date(conf.from))) / DAY_MS) + 1; }
  function isNight(t) { var hr = new Date(t).getHours(); return hr >= 22 || hr < 7; }
  function todayObs(pred) { var t0 = startOfDay(new Date()).getTime(); return obsRows(t0).some(function (e) { return pred(e.data || {}); }); }

  // Une seule carte de suivi à la fois, la plus utile maintenant
  function suiviCard(canWrite) {
    if (!canWrite || !S.child) return null;
    var now = Date.now(), hr = new Date().getHours(), meal = tracked("meal"), s = suivi();
    var card = function (title, right, q, answers, foot) {
      return h("section", { class: "card obs-card" },
        h("div", { class: "row between" }, h("span", { class: "k", text: title }), right ? h("span", { class: "small obs-r", text: right }) : null),
        h("b", { class: "obs-q", text: q }),
        h("div", { class: "chips obs-ans" }, answers.map(function (a) { return h("button", { type: "button", class: "chip", onclick: a[1] }, a[2] ? icon(a[2], 16) : null, a[0]); })),
        foot ? h("p", { class: "small obs-foot", text: foot }) : null);
    };
    var dayTxt = function (k) { var c = s[k]; return c.days ? "jour " + Math.min(suiviDay(c), c.days) + " sur " + c.days : "jour " + suiviDay(c); };
    // 1. Après un repas : de 30 min à 2 h après, sauf la nuit, avant le repas suivant et l'endormissement
    if (meal.length) {
      var last = S.events.filter(function (e) { return isMeal(e) && e.child_id === S.child.id && (e.ended_at || e.type !== "feed.breast"); }).sort(function (a, b) { return mealEnd(b) - mealEnd(a); })[0];
      if (last) {
        var end = mealEnd(last), age = now - end;
        var slept = S.events.some(function (e) { return e.type === "sleep" && new Date(e.started_at).getTime() >= end; });
        var answered = obsRows(end - 60000).some(function (e) { return e.data && e.data.meal && e.data.meal.id === last.id; });
        if (age >= 30 * 60000 && age <= 120 * 60000 && !isNight(end) && !slept && !answered) {
          var ref = mealRef(last, now), main = meal.indexOf("reflux") >= 0 ? "reflux" : meal[0];
          var opts = [["Rien à signaler", function () { quickObs({ sign: "none", of: main, q: "meal", meal: ref }); }, "check"]];
          ["reflux", "regurg"].concat(meal).filter(function (k, i, a) { return a.indexOf(k) === i; }).forEach(function (k) {
            opts.push([SIGNS[k][0], function () { quickObs({ sign: k, level: 2, q: "meal", meal: ref }); }, SIGNS[k][1]]);
          });
          opts.push(["Autre...", function () { sheetObs(); }]);
          return card("Suivi " + (main === "reflux" ? "du reflux" : "· " + SIGNS[main][0].toLowerCase()), "un tap suffit",
            "Depuis " + mealWhat(last) + ", comment ça se passe ?", opts, "Noter aussi « rien », c'est ce qui permet de comparer.");
        }
      }
      // 2. Le matin : une seule question pour la nuit
      if (hr >= 7 && hr < 12 && !todayObs(function (d) { return d.night; })) {
        var mk = meal[0];
        var night = function (lv) { return function () { quickObs(lv ? { sign: mk, level: lv, night: true, q: "night" } : { sign: "none", of: mk, night: true, q: "night" }); }; };
        return card("Suivi " + (mk === "reflux" ? "du reflux" : "· " + SIGNS[mk][0].toLowerCase()), dayTxt(mk), "Cette nuit, des " + (mk === "reflux" ? "reflux" : SIGNS[mk][0].toLowerCase()) + " ?",
          [["Aucun", night(0)], ["1 ou 2", night(1)], ["Plusieurs", night(3)]]);
      }
    }
    // 3. Le soir (ventre dur, gaz) ; 4. une fois par jour en fin de journée (toux, rougeurs, selles)
    var daily = tracked("evening").concat(tracked("day"));
    for (var i = 0; i < daily.length; i++) {
      var k = daily[i];
      if (hr < 18) continue;
      if (todayObs(function (d) { return d.q === "daily" && (d.sign === k || d.of === k); })) continue;
      var ans = function (lv) { return function () { quickObs(lv ? { sign: k, level: lv, q: "daily" } : { sign: "none", of: k, q: "daily" }); }; };
      return card("Suivi · " + SIGNS[k][0].toLowerCase(), dayTxt(k), "Aujourd'hui, " + SIGN_Q[k] + " ?", [["Non", ans(0)], ["Un peu", ans(1)], [k === "gaz" ? "Souvent" : "Beaucoup", ans(3)]]);
    }
    // 5. Fin du suivi : durée atteinte, ou aucun signe depuis 7 jours
    var keys = Object.keys(s);
    for (var j = 0; j < keys.length; j++) {
      var kk = keys[j], c = s[kk], dd = suiviDay(c);
      var quiet = c.stop7 !== false && dd > 7 && !obsRows(now - 7 * DAY_MS).some(function (e) { return e.data && e.data.sign === kk; });
      if ((c.days && dd > c.days) || quiet) {
        return h("section", { class: "card obs-end" },
          h("span", { class: "k ok", text: "Suivi " + (kk === "reflux" ? "du reflux" : "· " + SIGNS[kk][0].toLowerCase()) + " · terminé" }),
          h("b", { class: "obs-q", text: quiet ? "Aucun signe depuis 7 jours. On arrête les questions ?" : "Assez de données pour comparer. On arrête les questions ?" }),
          h("p", { class: "small muted", text: "L'analyse reste dans Tendances. Vous pourrez relancer le suivi, par exemple après un changement de lait." }),
          h("div", { class: "big2" },
            h("button", { class: "btn primary", onclick: function () { setSuivi(kk, null).then(function () { toast("Suivi arrêté"); route(); }); }, text: "Arrêter" }),
            h("button", { class: "btn", onclick: function () { setSuivi(kk, Object.assign({}, c, { days: dd + 6, stop7: quiet ? false : c.stop7 })).then(function () { route(); }); }, text: "Encore 7 jours" })));
      }
    }
    // 6. Proposition : 3 signes identiques en une semaine, sans suivi en cours
    var cnt = {};
    obsRows(now - 7 * DAY_MS).forEach(function (e) { var sg = e.data && e.data.sign; if (SIGNS[sg] && !s[sg]) cnt[sg] = (cnt[sg] || 0) + 1; });
    var prop = Object.keys(cnt).filter(function (k2) { return cnt[k2] >= 3 && !famGet("suiviNo", S.child.id + ":" + k2); })[0];
    if (prop && S.role === "parent") {
      return h("section", { class: "card obs-card" },
        h("span", { class: "k", text: cnt[prop] + " × " + SIGNS[prop][0].toLowerCase() + " cette semaine" }),
        h("b", { class: "obs-q", text: "Suivre " + (prop === "reflux" ? "le reflux" : SIGNS[prop][0].toLowerCase()) + " pendant 14 jours ?" }),
        h("p", { class: "small", text: "Gloups posera une question au bon moment pour voir ce qui change avec les repas et le sommeil." }),
        h("div", { class: "big2" },
          h("button", { class: "btn primary", onclick: function () { startSuivi(prop); }, text: "Suivre" }),
          h("button", { class: "btn", onclick: function () { famSet("suiviNo", S.child.id + ":" + prop, true).then(function () { route(); }); }, text: "Non merci" })));
    }
    return null;
  }
  function startSuivi(k, later) { return setSuivi(k, { from: new Date().toISOString(), days: 14, stop7: true }).then(function (r) { if (!r.error) { track("action", "suivi_" + k); toast("Questions sur " + SIGNS[k][0].toLowerCase() + " : 14 jours"); if (!later) route(); } return r; }); }
  // Interrupteur instantané : il bascule (et s'anime) au toucher, l'enregistrement suit ; retour en arrière si l'envoi échoue
  function toggleSuivi(sw, k, on) {
    sw.setAttribute("aria-checked", on ? "false" : "true");
    var row = sw.closest(".obs-trk"); if (row) row.classList.toggle("on", !on);
    var t0 = Date.now();
    (on ? setSuivi(k, null) : startSuivi(k, true)).then(function (r) {
      if (r && r.error) { sw.setAttribute("aria-checked", on ? "true" : "false"); if (row) row.classList.toggle("on", on); return; }
      setTimeout(route, Math.max(0, 320 - (Date.now() - t0))); // on laisse l'animation finir avant de redessiner
    });
  }

  // Réglage d'un suivi : moments et durée
  function sheetSuivi(k) {
    var c = suivi()[k];
    if (!c) { startSuivi(k); return; }
    var dd = suiviDay(c), from = new Date(c.from).getTime();
    var meals = S.events.filter(function (e) { return isMeal(e) && e.child_id === S.child.id && mealEnd(e) >= from && !isNight(mealEnd(e)); });
    var ids = {}; obsRows(from).forEach(function (e) { if (e.data && e.data.meal) ids[e.data.meal.id] = 1; });
    var done = meals.filter(function (e) { return ids[e.id]; }).length;
    var end = c.days ? new Date(startOfDay(new Date(c.from)).getTime() + (c.days - 1) * DAY_MS) : null;
    var dSeg = h("div", { class: "seg", role: "group", "aria-label": "Durée des questions" });
    function drawD() { fill(dSeg, [[7, "7 jours"], [14, "14 jours"], [30, "30 jours"], [0, "Sans fin"]].map(function (o) {
      return h("button", { type: "button", "aria-pressed": c.days === o[0] ? "true" : "false", onclick: function () { c = Object.assign({}, c, { days: o[0] }); setSuivi(k, c); drawD(); }, text: o[1] }); })); }
    drawD();
    var rule = function (ic, t1, t2) { return h("div", { class: "obs-rule" }, h("span", { class: "obs-ic" }, icon(ic, 18)), h("span", null, h("b", { text: t1 }), h("span", { class: "small muted", text: t2 }))); };
    var kind = SIGNS[k][2];
    openSheet("Suivi " + (k === "reflux" ? "du reflux" : "· " + SIGNS[k][0].toLowerCase()), h("div", { class: "stack" },
      h("section", { class: "card" },
        h("div", { class: "row between" }, h("b", { text: c.days ? "Jour " + Math.min(dd, c.days) + " sur " + c.days : "Jour " + dd }), end ? h("span", { class: "small muted", text: "jusqu'au " + end.getDate() + NB + MONTHS[end.getMonth()] }) : null),
        c.days ? h("div", { class: "alg-bar obs-bar" }, h("span", { vars: { width: Math.min(100, dd / c.days * 100).toFixed(0) + "%" } })) : null,
        kind === "meal" ? h("p", { class: "small muted", text: done + " repas renseigné" + (done > 1 ? "s" : "") + " · " + (meals.length - done) + " sans réponse." }) : null),
      h("section", { class: "card" },
        kind === "meal" ? [rule("bottle", "30 min après chaque repas", "La question reste jusqu'à 2 h après, au repas suivant ou à l'endormissement."),
          rule("moon", "Rien la nuit", "Une seule question le matin : « Cette nuit, des " + SIGNS[k][0].toLowerCase() + " ? »")]
          : rule("moon", kind === "evening" ? "Une question le soir" : "Une question par jour, en fin de journée", "À partir de 18 h, sur l'accueil."),
        rule("check", "Sans réponse, rien n'est compté", "Seul « Rien à signaler » compte comme un repas sans " + SIGNS[k][0].toLowerCase() + ".")),
      h("div", { class: "field" }, h("span", { text: "Durée des questions" }), dSeg),
      switchBtn(c.stop7 !== false, "Arrêter si aucun signe pendant 7 jours", null, function (v) { c = Object.assign({}, c, { stop7: v }); setSuivi(k, c); }),
      h("button", { class: "btn full", onclick: function () { setSuivi(k, null).then(function () { closeSheet(); toast("Suivi arrêté"); route(); }); }, text: "Arrêter les questions maintenant" }),
      h("p", { class: "small muted center", text: "Les signes déjà notés sont conservés. Vous pouvez toujours en noter avec Plus, puis Note ou signe." })));
  }

  /* Tendances : signes observés sur 7 jours, suivre un signe */
  function signsCard(canWrite) {
    var days = last7(), rows = obsRows(days[0]);
    var used = Object.keys(SIGNS).filter(function (k) { return rows.some(function (e) { return e.data && e.data.sign === k; }); });
    var s = suivi();
    Object.keys(s).forEach(function (k) { if (used.indexOf(k) < 0) used.push(k); });
    var grid = used.length ? h("div", { class: "obs-grid", vars: { "--rows": used.length } },
      h("span"), days.map(function (d, i) { return h("span", { class: "obs-dh", text: i === 6 ? "auj." : DAYS[new Date(d).getDay()].replace(".", "") }); }),
      used.map(function (k) {
        return [h("span", { class: "obs-rh", text: SIGNS[k][0].split(",")[0] })].concat(days.map(function (d) {
          var n = rows.filter(function (e) { var t = new Date(e.started_at).getTime(); return e.data.sign === k && t >= d && t < d + DAY_MS; }).reduce(function (a, e) { return a + (e.data.night ? (e.data.level >= 3 ? 3 : 1) : 1); }, 0);
          return h("span", { class: "obs-cell", vars: { "--a": Math.min(1, n / 5).toFixed(2) }, text: n ? String(n) : "" });
        }));
      })) : h("p", { class: "small muted", text: canWrite ? "Aucun signe noté ces 7 derniers jours. Pour en noter un : Plus, puis Note ou signe." : "Aucun signe noté ces 7 derniers jours." });
    var ins = used.length ? insights(used.indexOf("reflux") >= 0 ? "reflux" : used[0], 14)[0] : null;
    return [h("section", { class: "card chart obs-tr" },
      h("div", { class: "row between" }, h("h2", { class: "title-m", text: "Signes observés" }), used.length ? h("button", { type: "button", class: "avg tap obs", onclick: function () { track("action", "analyse"); sheetAnalyse(used.indexOf("reflux") >= 0 ? "reflux" : used[0]); }, text: "Analyser ›" }) : null),
      grid, ins ? h("p", { class: "obs-pill" }, icon(ins[0], 16), h("span", { text: "Piste : " + ins[1] })) : null),
      canWrite ? h("section", { class: "card obs-follow" },
        h("h2", { class: "title-m", text: "Questions de suivi" }),
        h("p", { class: "small muted", text: "Activez un signe : pendant 14 jours, Gloups vous demande sur l'accueil s'il est revenu. Cela permet de le relier aux repas et au sommeil." }),
        ["reflux", "regurg", "gaz", "toux", "peau", "selles"].map(function (k) {
          var on = !!s[k];
          var when = { meal: "Question après les repas", evening: "Question le soir", day: "Question une fois par jour" }[SIGNS[k][2]];
          var sw = h("button", { type: "button", class: "switch-mini", role: "switch", "aria-checked": on ? "true" : "false", "aria-label": "Questions sur : " + SIGNS[k][0], onclick: function () { toggleSuivi(sw, k, on); } }, h("span", { class: "switch", "aria-hidden": "true" }));
          return h("div", { class: "obs-trk" + (on ? " on" : "") }, signIcon(k, 30),
            // Toucher la ligne : réglages du suivi s'il est actif, sinon l'active (cible plus grande que l'interrupteur)
            h("button", { type: "button", class: "grow obs-trk-t", onclick: function () { if (on) sheetSuivi(k); else toggleSuivi(sw, k, on); } },
              h("b", { text: SIGNS[k][0] }), h("span", { class: "small muted", text: on ? (s[k].days ? "Jour " + Math.min(suiviDay(s[k]), s[k].days) + " sur " + s[k].days + " · réglages ›" : "Jour " + suiviDay(s[k]) + " · réglages ›") : when })),
            sw);
        }),
        h("p", { class: "small muted", text: "Gloups vous le proposera de lui-même si le même signe est noté 3 fois en une semaine." })) : null];
  }

  /* Analyse : avant (le repas), combien de temps après, après (le sommeil), derniers épisodes */
  function mealGroup(e) {
    var d = e.data || {};
    if (e.type === "feed.breast") return "Tétée";
    if (e.type === "feed.solid") return "Repas solide";
    if (d.brand) return d.brand;
    return d.milk === "breastmilk" ? "Lait maternel" : d.milk === "formula" ? "Lait infantile" : "Biberon";
  }
  function analyse(k, nDays) {
    var from = startOfDay(new Date()).getTime() - (nDays - 1) * DAY_MS, now = Date.now();
    var obs = obsRows(from), meals = S.events.filter(function (e) { return isMeal(e) && mealEnd(e) >= from && (e.ended_at || e.type !== "feed.breast"); }).sort(function (a, b) { return mealEnd(a) - mealEnd(b); });
    var sleeps = S.events.filter(function (e) { return e.type === "sleep"; }).sort(function (a, b) { return new Date(a.started_at) - new Date(b.started_at); });
    var hits = obs.filter(function (e) { return e.data.sign === k && !e.data.night; });
    // Résultat de chaque repas : signe (rattaché ou dans les 2 h), « rien », ou sans réponse
    var res = meals.map(function (m, i) {
      var end = mealEnd(m), next = meals[i + 1] ? mealEnd(meals[i + 1]) : Infinity, lim = Math.min(end + 2 * 3600000, next);
      var hit = hits.filter(function (e) { var t = new Date(e.started_at).getTime(); return (e.data.meal && e.data.meal.id === m.id) || (!e.data.meal && t >= end && t <= lim); })[0];
      var none = !hit && obs.some(function (e) { return e.data.sign === "none" && e.data.meal && e.data.meal.id === m.id; });
      var sl = sleeps.filter(function (s) { var t = new Date(s.started_at).getTime(); return t >= end && t < end + 3 * 3600000; })[0];
      var lying = sl ? (new Date(sl.started_at).getTime() - end) / 60000 <= 20 : false;
      return { m: m, hit: hit, none: none, ans: !!hit || none, group: mealGroup(m), ml: m.type === "feed.bottle" && m.data && m.data.ml != null ? m.data.ml : null, lying: lying, nap: sl && sl.ended_at ? (new Date(sl.ended_at) - new Date(sl.started_at)) / 60000 : null };
    });
    var ans = res.filter(function (r) { return r.ans; });
    var rate = function (list) { return list.length ? list.filter(function (r) { return r.hit; }).length / list.length : 0; };
    var groups = {};
    ans.forEach(function (r) { (groups[r.group] = groups[r.group] || []).push(r); });
    var gaps = hits.map(function (e) { var m = e.data.meal ? e.data.meal.gap : null; if (m == null) { var mm = mealBefore(new Date(e.started_at).getTime()); m = mm ? (new Date(e.started_at).getTime() - mealEnd(mm)) / 60000 : null; } return m; }).filter(function (x) { return x != null; });
    // Nuits : réveils (endormissements après le premier, entre 21 h et 7 h), avec ou sans signe le soir (après 18 h)
    var nights = [];
    for (var d = from; d < now - DAY_MS / 2; d += DAY_MS) {
      var a = d + 21 * 3600000, b = d + 31 * 3600000; if (b > now) continue;
      var ss = sleeps.filter(function (s) { var t = new Date(s.started_at).getTime(); return t >= a && t < b; });
      if (!ss.length) continue;
      var ev = obs.some(function (e) { var t = new Date(e.started_at).getTime(); return e.data.sign === k && t >= d + 18 * 3600000 && t < b; });
      nights.push({ wakes: ss.length - 1, sign: ev });
    }
    return { res: res, ans: ans, hits: hits, none: obs.filter(function (e) { return e.data.sign === "none"; }).length, groups: groups, rate: rate, gaps: gaps, nights: nights, from: from, meals: meals, sleeps: sleeps };
  }
  function avgOf(l) { return l.length ? l.reduce(function (a, b) { return a + b; }, 0) / l.length : null; }
  function wakes(nS, nN, nm) {
    var a = avgOf(nS.map(function (n) { return n.wakes; })), b = avgOf(nN.map(function (n) { return n.wakes; })), mx = Math.max(a, b, 1);
    return h("div", { class: "obs-bars" }, [["Nuits avec " + nm + " le soir", a, nS.length], ["Nuits sans", b, nN.length]].map(function (r) {
      return h("div", { class: "obs-brow sl" }, h("span", { class: "l" }, r[0], h("small", { text: " " + r[2] })), h("span", { class: "b" }, h("span", { vars: { width: (r[1] / mx * 100).toFixed(0) + "%" } })), h("b", { text: dec(r[1]) }));
    }), h("p", { class: "small muted", text: "Nombre moyen de réveils par nuit." }));
  }
  function pc100(x) { return Math.round(x * 100) + NB + "%"; }
  function insights(k, nDays) {
    var A = analyse(k, nDays), out = [], nm = SIGNS[k] ? SIGNS[k][0].toLowerCase() : k;
    var g = Object.keys(A.groups).filter(function (x) { return A.groups[x].length >= 4; }).map(function (x) { return [x, A.rate(A.groups[x]), A.groups[x]]; }).sort(function (a, b) { return b[1] - a[1]; });
    if (g.length >= 2 && g[0][1] >= 1.5 * g[g.length - 1][1] && g[0][1] > 0) {
      var hi = g[0], lo = g[g.length - 1], cnt = function (x) { return x[2].filter(function (r) { return r.hit; }).length + " sur " + x[2].length; };
      out.push(["bottle", "plus de " + nm + " après " + (hi[0] === "Tétée" ? "une tétée" : hi[0] === "Repas solide" ? "un repas solide" : "un biberon de " + hi[0].toLowerCase()) + " (" + cnt(hi) + ") qu'après " + (lo[0] === "Tétée" ? "une tétée" : lo[0] === "Repas solide" ? "un repas solide" : "un biberon de " + lo[0].toLowerCase()) + " (" + cnt(lo) + ")."]);
    }
    var ly = A.ans.filter(function (r) { return r.lying; }), up = A.ans.filter(function (r) { return !r.lying; });
    if (ly.length >= 4 && up.length >= 4 && A.rate(ly) >= 1.5 * A.rate(up) && A.rate(ly) > 0)
      out.push(["moon", "quand il s'endort moins de 20 min après le repas, le " + nm + " est " + (A.rate(up) ? (A.rate(ly) / A.rate(up) >= 1.9 ? "deux fois" : "nettement") : "nettement") + " plus fréquent."]);
    var big = A.ans.filter(function (r) { return r.ml != null && r.ml > 130; }), small = A.ans.filter(function (r) { return r.ml != null && r.ml <= 130; });
    if (big.length >= 4 && small.length >= 4 && A.rate(big) >= 1.5 * A.rate(small) && A.rate(big) > 0)
      out.push(["bottle", "plus de " + nm + " après les biberons de plus de 130 ml (" + pc100(A.rate(big)) + " contre " + pc100(A.rate(small)) + ")."]);
    return out;
  }
  function bars(rows) {
    return h("div", { class: "obs-bars" }, rows.map(function (r) {
      return h("div", { class: "obs-brow" }, h("span", { class: "l" }, r[0], h("small", { text: " " + r[2] })), h("span", { class: "b" }, h("span", { vars: { width: (r[1] * 100).toFixed(0) + "%" } })), h("b", { text: pc100(r[1]) }));
    }));
  }
  async function sheetAnalyse(k) {
    await ensureEvents(startOfDay(new Date()).getTime() - 13 * DAY_MS);
    var sel = k, box = h("div", { class: "stack obs-an" });
    function draw() {
      var A = analyse(sel, 14), nm = SIGNS[sel][0].toLowerCase(), ins = insights(sel, 14);
      var avail = Object.keys(SIGNS).filter(function (x) { return obsRows(A.from).some(function (e) { return e.data.sign === x; }); });
      if (avail.indexOf(sel) < 0) avail.unshift(sel);
      var grp = Object.keys(A.groups).sort(function (a, b) { return A.rate(A.groups[b]) - A.rate(A.groups[a]); }).map(function (x) { return [x, A.rate(A.groups[x]), A.groups[x].length]; });
      var big = A.ans.filter(function (r) { return r.ml != null && r.ml > 130; }), small = A.ans.filter(function (r) { return r.ml != null && r.ml <= 130; });
      var ly = A.ans.filter(function (r) { return r.lying; }), up = A.ans.filter(function (r) { return !r.lying; });
      var B = [[0, 15, "0-15 min"], [15, 30, "15-30"], [30, 60, "30-60"], [60, 120, "1-2 h"], [120, 1e9, "+2 h"]].map(function (b) { return [b[2], A.gaps.filter(function (g) { return g >= b[0] && g < b[1]; }).length]; });
      var bmax = Math.max.apply(null, B.map(function (b) { return b[1]; }).concat([1]));
      var napHit = avgOf(A.ans.filter(function (r) { return r.hit && r.nap; }).map(function (r) { return r.nap; })), napNo = avgOf(A.ans.filter(function (r) { return !r.hit && r.nap; }).map(function (r) { return r.nap; }));
      var nS = A.nights.filter(function (n) { return n.sign; }), nN = A.nights.filter(function (n) { return !n.sign; });
      var enough = A.ans.length >= 20;
      var last = A.hits.slice().sort(function (a, b) { return new Date(b.started_at) - new Date(a.started_at); }).slice(0, 6);
      fill(box, 
        avail.length > 1 ? h("div", { class: "chips fb-tabs" }, avail.map(function (x) { return h("button", { type: "button", class: "chip", "aria-pressed": sel === x ? "true" : "false", onclick: function () { sel = x; draw(); }, text: SIGNS[x][0] }); })) : null,
        h("div", { class: "chips obs-sum" }, h("span", { class: "chip ro hl", text: A.hits.length + " " + nm }), h("span", { class: "chip ro", text: A.ans.length + " repas suivis" }), h("span", { class: "chip ro", text: A.none + " « rien à signaler »" })),
        h("section", { class: "card" }, h("h3", { class: "title-m", text: "Ce qu'on remarque" }),
          ins.length ? ins.map(function (x) { return h("p", { class: "obs-pill" }, icon(x[0], 16), h("span", { text: x[1].charAt(0).toUpperCase() + x[1].slice(1) })); })
            : h("p", { class: "small muted", text: A.ans.length < 12 ? "Pas encore assez de repas renseignés pour comparer (" + A.ans.length + " sur 12 au moins). Répondez aussi « Rien à signaler » : c'est ce qui permet de comparer." : "Aucune différence nette pour l'instant entre les repas." }),
          h("p", { class: "small muted", text: "Des pistes à vérifier avec le pédiatre, pas un diagnostic." })),
        h("section", { class: "card" }, h("h3", { class: "title-m", text: "Avant : le repas" }), h("p", { class: "small muted", text: "Part des repas suivis d'un " + nm + " dans les 2 h" }),
          grp.length ? [h("b", { class: "small", text: "Type de repas" }), bars(grp)] : h("p", { class: "small muted", text: "Aucun repas renseigné." }),
          big.length && small.length ? [h("b", { class: "small", text: "Quantité au biberon" }), bars([["Plus de 130 ml", A.rate(big), big.length], ["130 ml ou moins", A.rate(small), small.length]])] : null,
          ly.length && up.length ? [h("b", { class: "small", text: "Couché après le repas" }), bars([["Dans les 20 min", A.rate(ly), ly.length], ["Plus tard", A.rate(up), up.length]])] : null,
          h("div", { class: "row between" }, h("span", { class: "small muted", text: "Le chiffre gris : nombre de repas comparés." }), h("span", { class: "obs-tag" + (enough ? " ok" : ""), text: enough ? "assez de données" : "à confirmer" }))),
        A.gaps.length ? h("section", { class: "card" }, h("h3", { class: "title-m", text: "Combien de temps après ?" }),
          h("div", { class: "obs-hist" }, B.map(function (b) { return h("div", { class: "c" }, h("span", { class: "bar", vars: { height: (b[1] / bmax * 100).toFixed(0) + "%" } }), h("span", { class: "x", text: b[0] })); }))) : null,
        napHit != null && napNo != null || A.nights.length ? h("section", { class: "card" }, h("h3", { class: "title-m", text: "Après : le sommeil" }),
          napHit != null && napNo != null ? h("div", { class: "obs-naps" },
            h("div", { class: "a" }, h("span", { text: "Après un " + nm }), h("b", { text: dur(napHit) }), h("small", { text: "sieste suivante" })),
            h("div", null, h("span", { text: "Sans " + nm }), h("b", { text: dur(napNo) }), h("small", { text: "sieste suivante" }))) : null,
          nS.length && nN.length ? wakes(nS, nN, nm) : null,
          A.nights.length ? h("p", { class: "small muted", text: "Sur " + A.nights.length + " nuit" + (A.nights.length > 1 ? "s" : "") + " seulement." }) : null) : null,
        last.length ? h("section", { class: "card" }, h("h3", { class: "title-m", text: "Les derniers " + nm }),
          h("p", { class: "small muted", text: "Chaque ligne recale un " + nm + " à 0, avec ce qui s'est passé 3 h avant et 3 h après." }),
          h("div", { class: "obs-lines" }, last.map(function (e) { return epLine(e, A); }), h("div", { class: "obs-lx" }, h("span", { text: "−3 h" }), h("span", { text: nm }), h("span", { text: "+3 h" })))) : null,
        h("button", { class: "btn primary full", onclick: function () { pediatre(sel, A, ins); } }, icon("share", 18), " Préparer une fiche pour le pédiatre"),
        h("p", { class: "small muted center", text: "Résumé à partager : chiffres, épisodes, notes des parents." }));
    }
    draw();
    openSheet(SIGNS[k][0] + " · 14 jours", box);
  }
  function epLine(e, A) {
    var t = new Date(e.started_at).getTime(), a = t - 3 * 3600000, span = 6 * 3600000, pos = function (x) { return Math.max(0, Math.min(100, (x - a) / span * 100)).toFixed(1) + "%"; };
    var line = h("div", { class: "obs-track" });
    A.sleeps.forEach(function (s) { var s0 = new Date(s.started_at).getTime(), s1 = s.ended_at ? new Date(s.ended_at).getTime() : Date.now(); if (s1 > a && s0 < a + span) line.append(h("span", { class: "sl", vars: { left: pos(s0), width: ((Math.min(s1, a + span) - Math.max(s0, a)) / span * 100).toFixed(1) + "%" } })); });
    A.meals.forEach(function (m) { var x = mealEnd(m); if (x > a && x < a + span) line.append(h("span", { class: "ml", vars: { left: pos(x) } })); });
    line.append(h("span", { class: "ob", vars: { left: "50%" } }));
    var d = new Date(t), day = startOfDay(d).getTime() === startOfDay(new Date()).getTime() ? "auj." : startOfDay(d).getTime() === startOfDay(new Date()).getTime() - DAY_MS ? "hier" : DAYS[d.getDay()];
    return h("div", { class: "obs-line" }, h("span", { class: "w", text: day + " " + hhmm(d) }), line);
  }
  function pediatre(k, A, ins) {
    var c = S.child, nm = SIGNS[k][0].toLowerCase(), notes = A.hits.filter(function (e) { return e.data.note; }).slice(-5);
    var lines = ["Gloups · " + c.first_name + (ageLabel(c) ? " (" + ageLabel(c) + ")" : "") + " · " + SIGNS[k][0] + " sur 14 jours", "",
      A.hits.length + " " + nm + " notés, " + A.ans.length + " repas renseignés, " + A.none + " « rien à signaler »."];
    Object.keys(A.groups).forEach(function (g) { var l = A.groups[g]; lines.push("- " + g + " : " + pc100(A.rate(l)) + " des repas suivis d'un " + nm + " (" + l.length + " repas)"); });
    if (A.gaps.length) lines.push("Délai après le repas : médiane " + Math.round(A.gaps.slice().sort(function (a, b) { return a - b; })[Math.floor(A.gaps.length / 2)]) + " min.");
    if (ins.length) { lines.push("", "Pistes :"); ins.forEach(function (x) { lines.push("- " + x[1]); }); }
    lines.push("", "Derniers épisodes :");
    A.hits.slice(-8).reverse().forEach(function (e) { lines.push("- " + fmtDayLong(e.started_at) + " " + hhmm(e.started_at) + " : " + obsLabel(e.data) + (e.data.meal ? ", " + e.data.meal.gap + " min après " + e.data.meal.what : "")); });
    if (notes.length) { lines.push("", "Notes des parents :"); notes.forEach(function (e) { lines.push("- " + e.data.note); }); }
    lines.push("", "Des pistes notées par les parents, pas un diagnostic.");
    var txt = lines.join("\n");
    track("action", "fiche_pediatre");
    if (navigator.share) navigator.share({ title: "Gloups · " + SIGNS[k][0], text: txt }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast("Fiche copiée : collez-la dans un message ou un e-mail."); });
    else toast("Partage impossible sur cet appareil.", { error: true });
  }

  /* Biberon : laits et biberons ajoutés par les parents (comparés dans l'analyse) */
  function famList(key) { return (S.family && S.family.settings && S.family.settings[key]) || []; }
  function addFamList(key, v) {
    var st = Object.assign({}, S.family.settings || {}), l = (st[key] || []).slice();
    if (l.indexOf(v) < 0) l.push(v); st[key] = l;
    return sb.from("families").update({ settings: st }).eq("id", S.family.id).then(function (r) { if (!r.error) S.family.settings = st; return r; });
  }
  // Puces du lait : maternel, infantile, et les laits ajoutés (enregistrés « lait infantile » + leur nom)


  /* ---------- Notes : les retrouver ---------- */
  function noteRow(e, canWrite, sameDay) {
    var who = S.profiles[e.created_by], t = new Date(e.started_at);
    return h("button", { type: "button", class: "item note-row", "data-type": "note", "aria-label": "Lire la note du " + fmtDayLong(t) + " à " + hhmm(t), onclick: function () { if (canWrite) { track("edit_open", "note"); sheetEdit(e); } else sheetNoteRead(e); } },
      h("span", { class: "when", text: sameDay ? hhmm(t) : t >= startOfDay(new Date()) ? "auj." : t >= startOfDay(new Date()).getTime() - DAY_MS ? "hier" : t.getDate() + NB + MONTHS[t.getMonth()] }),
      h("span", { class: "badge", vars: { background: CAT_COLOR.neutre || "#8A8F87" } }),
      h("span", { class: "what" }, h("b", { class: "note-txt", text: (e.data && e.data.text) || "" }), h("span", { text: [sameDay ? null : hhmm(t), who ? "par " + who : null].filter(Boolean).join(" · ") || " " })));
  }
  function notesCard(canWrite) {
    var list = S.events.filter(function (e) { return e.type === "note"; }).sort(function (a, b) { return new Date(b.started_at) - new Date(a.started_at); });
    return h("section", { class: "card chart notes-card" },
      h("div", { class: "row between" }, h("h2", { class: "title-m", text: "Notes" }), h("button", { type: "button", class: "avg tap neutre", onclick: function () { track("action", "notes_all"); sheetNotes(canWrite); }, text: "Toutes les notes ›" })),
      list.length ? h("div", { class: "list" }, list.slice(0, 3).map(function (e) { return noteRow(e, canWrite); }))
        : h("p", { class: "small muted", text: canWrite ? "Aucune note ces 7 derniers jours. Pour en écrire une : Plus, puis Note." : "Aucune note ces 7 derniers jours." }));
  }
  async function sheetNotes(canWrite) {
    var q = h("input", { class: "input", type: "search", placeholder: "Chercher dans les notes", "aria-label": "Chercher dans les notes" });
    var body = h("div", { class: "notes-all" }, h("p", { class: "small muted", text: "Chargement..." }));
    var all = [];
    function draw() {
      var w = q.value.trim().toLowerCase();
      var list = all.filter(function (e) { return !w || ((e.data && e.data.text) || "").toLowerCase().indexOf(w) >= 0; });
      if (!list.length) { fill(body, h("p", { class: "small muted", text: all.length ? "Aucune note ne contient ce mot." : "Aucune note pour l'instant." })); return; }
      var out = [], cur = null, grp = null;
      list.forEach(function (e) {
        var d = new Date(e.started_at), key = d.getFullYear() + "-" + d.getMonth();
        if (key !== cur) { cur = key; grp = h("div", { class: "list" }); out.push(h("h3", { class: "notes-month", text: (function (m) { return m.charAt(0).toUpperCase() + m.slice(1); })(d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })) }), grp); }
        grp.append(noteRow(e, canWrite));
      });
      fill(body, out);
    }
    q.addEventListener("input", draw);
    openSheet("Notes de " + S.child.first_name, h("div", { class: "stack det-sheet" }, q, body));
    var r = await sb.from("events").select("id, type, started_at, ended_at, created_by, data, child_id, family_id").eq("child_id", S.child.id).eq("type", "note").is("deleted_at", null).order("started_at", { ascending: false }).limit(1000);
    all = (r.error ? S.events.filter(function (e) { return e.type === "note"; }) : evsIn(r.data || []).filter(function (e) { return e.type === "note"; })).slice().sort(function (a, b) { return new Date(b.started_at) - new Date(a.started_at); });
    draw();
  }

  /* ---------- Rendez-vous ---------- */
  var KINDS = [["pediatre", "Pédiatre", "Péd."], ["sage_femme", "Sage-femme", "Sage-f."], ["vaccin", "Vaccin", "Vaccin"], ["pmi", "PMI", "PMI"], ["examen", "Examen", "Examen"], ["autre", "Autre", "Rdv"]];
  var KIND_LBL = {}, KIND_SHORT = {};
  KINDS.forEach(function (k) { KIND_LBL[k[0]] = k[1]; KIND_SHORT[k[0]] = k[2]; });
  var REMINDERS = [["veille", "La veille à 18:00"], ["1h", "1 h avant"], ["15min", "15 min avant"]];
  async function loadAppts() {
    if (!S.family) { S.appts = []; return; }
    var r = await health.from("appointments").select("*").eq("family_id", S.family.id).is("deleted_at", null)
      .gte("starts_at", new Date(Date.now() - 200 * DAY_MS).toISOString()).order("starts_at").limit(500);
    S.appts = r.error ? [] : (r.data || []);
  }
  function myAppts() { return (S.appts || []).filter(function (a) { return !a.child_id || !S.child || a.child_id === S.child.id; }); }
  function apptsIn(a0, b0) { return myAppts().filter(function (a) { var t = new Date(a.starts_at).getTime(); return t >= a0 && t < b0; }); }
  function apptEnd(a) { return a.ends_at ? new Date(a.ends_at) : new Date(new Date(a.starts_at).getTime() + 30 * 60000); }
  function childOf(a) { var c = S.children.find(function (x) { return x.id === a.child_id; }); return c ? c.first_name : ""; }
  function fmtDayLong(d) { return new Date(d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); }
  function isoDate(d) { d = new Date(d); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function atLocal(dateStr, timeStr) { var p = dateStr.split("-"), q = timeStr.split(":"); return new Date(+p[0], +p[1] - 1, +p[2], +q[0], +q[1], 0, 0); }
  function apptWhen(a) {
    var s = new Date(a.starts_at), t = startOfDay(s).getTime(), today = startOfDay(new Date()).getTime();
    var day = t === today ? "Aujourd'hui" : t === today + DAY_MS ? "Demain" : DAYS[s.getDay()] + " " + s.getDate() + " " + MONTHS[s.getMonth()];
    return day + " · " + hhmm(s) + (a.ends_at ? " à " + hhmm(a.ends_at) : "");
  }
  function switchBtn(on, label, sub, onchange) {
    var b = h("button", { type: "button", class: "switch-row", role: "switch", "aria-checked": on ? "true" : "false" },
      h("span", { class: "grow" }, h("b", { text: label }), sub ? h("span", { class: "small muted", text: sub }) : null), h("span", { class: "switch", "aria-hidden": "true" }));
    b.addEventListener("click", function () { on = !on; b.setAttribute("aria-checked", on ? "true" : "false"); onchange(on); });
    return b;
  }
  function sheetAppt(a, preset) {
    var edit = !!(a && a.id);
    var kind = edit ? a.kind : "pediatre", touched = edit;
    var base = preset && preset.date != null ? new Date(preset.date) : new Date();
    var start = edit ? new Date(a.starts_at) : (function () {
      var d = new Date(base), now = new Date();
      if (startOfDay(d).getTime() === startOfDay(now).getTime()) { d = new Date(now.getTime() + 3600000); d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0); }
      else d.setHours(10, 0, 0, 0);
      return d;
    })();
    var end = edit ? apptEnd(a) : new Date(start.getTime() + 30 * 60000);
    var reminders = edit ? (a.reminders || []).slice() : ["veille", "1h"];
    var title = h("input", { class: "input", maxlength: 120, value: edit ? a.title : KIND_LBL[kind] });
    title.addEventListener("input", function () { touched = true; });
    var kinds = h("div", { class: "chips" });
    function drawKinds() {
      fill(kinds, KINDS.map(function (k) {
        return h("button", { type: "button", class: "chip kind", "aria-pressed": kind === k[0] ? "true" : "false", onclick: function () { kind = k[0]; if (!touched) title.value = k[0] === "autre" ? "Rendez-vous" : k[1]; drawKinds(); }, text: k[1] });
      }));
    }
    drawKinds();
    var date = h("input", { class: "input", type: "date", value: isoDate(start) });
    var t1 = h("input", { class: "input", type: "time", value: hhmm(start) });
    var t2 = h("input", { class: "input", type: "time", value: hhmm(end) });
    var span = end - start;
    t1.addEventListener("change", function () { if (!t1.value) return; var s2 = atLocal(date.value || isoDate(start), t1.value); t2.value = hhmm(new Date(s2.getTime() + Math.max(15 * 60000, span))); });
    t2.addEventListener("change", function () { if (t1.value && t2.value) span = atLocal("2000-01-01", t2.value) - atLocal("2000-01-01", t1.value); });
    var loc = h("input", { class: "input", maxlength: 200, placeholder: "Cabinet, PMI, maternité...", value: edit && a.location ? a.location : "" });
    var notes = h("textarea", { class: "input", maxlength: 1000, placeholder: "Questions à poser, documents à apporter..." });
    if (edit && a.notes) notes.value = a.notes;
    var rem = h("div", { class: "chips" });
    function drawRem() {
      fill(rem, REMINDERS.map(function (r) {
        var on = reminders.indexOf(r[0]) >= 0;
        return h("button", { type: "button", class: "chip rem", "aria-pressed": on ? "true" : "false", onclick: function () { reminders = on ? reminders.filter(function (x) { return x !== r[0]; }) : reminders.concat([r[0]]); drawRem(); }, text: (on ? "✓ " : "") + r[1] });
      }));
    }
    drawRem();
    var saveBtn = h("button", { class: "btn primary full", text: edit ? "Enregistrer les modifications" : "Enregistrer le rendez-vous" });
    saveBtn.addEventListener("click", async function () {
      var t = title.value.trim();
      if (!t) { toast("Donnez un titre au rendez-vous.", { error: true }); return; }
      if (!date.value || !t1.value) { toast("Choisissez la date et l'heure.", { error: true }); return; }
      var s2 = atLocal(date.value, t1.value), e2 = t2.value ? atLocal(date.value, t2.value) : new Date(s2.getTime() + 30 * 60000);
      if (e2 <= s2) e2 = new Date(e2.getTime() + DAY_MS);
      var row = { title: t, kind: kind, starts_at: s2.toISOString(), ends_at: e2.toISOString(), location: loc.value.trim() || null, notes: notes.value.trim() || null, reminders: reminders };
      saveBtn.disabled = true;
      var r = edit
        ? await health.from("appointments").update(row).eq("id", a.id).select().single()
        : await health.from("appointments").insert(Object.assign({ family_id: S.family.id, child_id: S.child ? S.child.id : null }, row)).select().single();
      saveBtn.disabled = false;
      if (r.error) { toast(errMsg(r.error), { error: true }); return; }
      S.appts = (S.appts || []).filter(function (x) { return x.id !== r.data.id; }).concat([r.data]).sort(function (x, y) { return new Date(x.starts_at) - new Date(y.starts_at); });
      closeSheet(); route();
      toast(edit ? "Rendez-vous modifié" : "Rendez-vous enregistré · " + apptWhen(r.data));
      gcalPush(r.data.id, edit ? "Modifié aussi dans Google Agenda" : "Ajouté aussi à Google Agenda");
    });
    openSheet(edit ? "Modifier le rendez-vous" : "Nouveau rendez-vous", h("div", { class: "stack" },
      h("div", { class: "field" }, h("span", { text: "Type" }), kinds),
      h("label", { class: "field" }, h("span", { text: "Titre" }), title),
      h("div", { class: "dt3" },
        h("label", { class: "field" }, h("span", { text: "Date" }), date),
        h("label", { class: "field" }, h("span", { text: "Début" }), t1),
        h("label", { class: "field" }, h("span", { text: "Fin" }), t2)),
      h("label", { class: "field" }, h("span", { text: "Lieu (facultatif)" }), loc),
      h("label", { class: "field" }, h("span", { text: "Notes (facultatif)" }), notes),
      h("div", { class: "field" }, h("span", { text: "Rappels dans votre agenda" }), rem),
      saveBtn));
  }
  function sheetApptDetail(a, opts) {
    opts = opts || {};
    var canWrite = S.role === "parent" || S.role === "proche";
    var who = childOf(a);
    openSheet(KIND_LBL[a.kind] || "Rendez-vous", h("div", { class: "stack" },
      h("div", { class: "appt-detail" },
        h("span", { class: "k", text: fmtDayLong(a.starts_at) }),
        h("b", { class: "t", text: hhmm(a.starts_at) + " à " + hhmm(apptEnd(a)) }),
        h("span", { class: "n", text: a.title + (who ? " · " + who : "") }),
        a.location ? h("span", { class: "small", text: a.location }) : null,
        a.notes ? h("p", { class: "small", text: a.notes }) : null),
      gcalCount() ? h("div", { class: "gc-sync" }, icon("cal", 20), h("span", null, h("b", { text: gcalWhere() }), ". Une modification ou une suppression ici y est reportée tout de suite.")) : null,
      canWrite ? h("div", { class: "big2" },
        h("button", { class: "btn", onclick: function () { sheetAppt(a); }, text: "Modifier" }),
        h("button", { class: "btn", vars: { color: "var(--alert)" }, onclick: function () { removeAppt(a); }, text: "Supprimer" })) : null,
      !gcalMe() || !gcalMe().connected ? h("a", { class: "btn ghost full", href: "#/google-agenda", onclick: function () { closeSheet(); } }, icon("cal", 18), "Connecter Google Agenda") : null));
  }
  async function removeAppt(a) {
    var r = await health.from("appointments").update({ deleted_at: new Date().toISOString() }).eq("id", a.id);
    if (r.error) { toast(errMsg(r.error), { error: true }); return; }
    S.appts = (S.appts || []).filter(function (x) { return x.id !== a.id; });
    closeSheet(); route(); gcalPush(a.id, null);
    toast("Rendez-vous supprimé", { action: { label: "Rétablir", fn: async function () {
      var u = await health.from("appointments").update({ deleted_at: null }).eq("id", a.id).select().single();
      if (!u.error) { S.appts = S.appts.concat([u.data]).sort(function (x, y) { return new Date(x.starts_at) - new Date(y.starts_at); }); route(); gcalPush(u.data.id, null); }
    } } });
  }
  function apptRow(a) {
    return h("button", { class: "appt-row", onclick: function () { sheetApptDetail(a); } },
      h("span", { class: "when", text: hhmm(a.starts_at) }),
      h("span", { class: "what" }, h("b", { text: a.title }), h("span", { text: [KIND_LBL[a.kind], a.location].filter(Boolean).join(" · ") })));
  }

  /* ---------- Écran : journal (vues Jour, Semaine, Mois) ---------- */
  var J = { day: null, view: "jour", list: false, dir: 0 };
  (function () { var v = lsGet("gloups.jview"); if (v === "liste") J.list = true; else if (v === "semaine" || v === "mois") J.view = v; })();
  function addDays(t, n) { var d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); }
  function weekStart(t) { var d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7).getTime(); }
  function monthStart(t) { var d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); }
  function addMonths(t, n) { var d = new Date(t); return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime(); }
  function journalSave() { lsSet("gloups.jview", J.view === "jour" ? (J.list ? "liste" : "jour") : J.view); }
  function journalShift(n) {
    var d = J.day;
    if (J.view === "jour") d = addDays(d, n);
    else if (J.view === "semaine") d = addDays(d, 7 * n);
    else { var m = addMonths(d, n), today = startOfDay(new Date()).getTime(); d = monthStart(today) === m ? today : m; }
    J.dir = n; J.day = d; screenJournal(); J.dir = 0;
  }
  function journalGo(d, view) { if (view) { J.view = view; journalSave(); } J.dir = d > J.day ? 1 : d < J.day ? -1 : 0; J.day = d; screenJournal(); J.dir = 0; }
  // Charge les saisies plus anciennes quand on remonte dans le temps
  var evLoading = false;
  async function ensureEvents(from) {
    if (!S.child || evLoading || (S.evFrom != null && S.evFrom <= from)) return;
    evLoading = true;
    var to = new Date(S.evFrom != null ? S.evFrom : Date.now()).toISOString();
    var r = await sb.from("events").select("*").eq("child_id", S.child.id).is("deleted_at", null)
      .gte("started_at", new Date(from).toISOString()).lt("started_at", to).order("started_at", { ascending: false }).limit(4000);
    evLoading = false;
    if (r.error) return;
    var ids = {}; S.events.forEach(function (e) { ids[e.id] = 1; });
    S.events = S.events.concat(evsIn(r.data || []).filter(function (e) { return !ids[e.id]; })).sort(function (a, b) { return new Date(b.started_at) - new Date(a.started_at); });
    S.evFrom = from;
    if (location.hash === "#/journal") screenJournal();
  }
  function daySummary(d) {
    var evs = startsIn(d, function () { return true; });
    if (!evs.length) return "Aucune saisie ce jour";
    var feeds = evs.filter(isFeed).length, diapers = evs.filter(function (e) { return e.type === "diaper"; }).length;
    var sleepM = inDay(d, function (e) { return e.type === "sleep"; }).reduce(function (s, x) { return s + x.min; }, 0);
    return feeds + " repas · " + diapers + " couche" + (diapers > 1 ? "s" : "") + " · " + dur(sleepM) + " de sommeil";
  }

  /* ---------- Journal : frises du jour et de la semaine (maquettes 89 et 90, retenues par Axel le 31/12) ---------- */
  var FZ = { f: "tout" };   // ce que la semaine isole : tout, sommeil, repas ou couche
  function hm(min) { min = Math.round(min); return min < 60 ? min + " min" : Math.floor(min / 60) + " h" + (min % 60 ? " " + pad(min % 60) : ""); }
  function hmt(min) { min = Math.round(min); return min < 60 ? min + "'" : Math.floor(min / 60) + "h" + pad(min % 60); }
  function fzTap(el, fn, name) {
    if (!fn) return el;
    el.setAttribute("role", "button"); el.setAttribute("tabindex", "0"); el.setAttribute("aria-label", name); el.classList.add("tap");
    el.addEventListener("click", fn);
    el.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); fn(); } });
    return el;
  }
  // Le détail d'une saisie, ouvert d'un toucher dans les frises : ce qu'on a noté, quand, par qui ; « Modifier » mène à la fiche habituelle
  function sheetEvent(e) {
    if (e.type === "diaper" && e.data && e.data.photo && !photoExpired(e)) return sheetPooRead(e);
    var r = rowText(e), note = e.type === "note", live = !e.ended_at, sleep = e.type === "sleep", who = S.profiles[e.created_by], st = new Date(e.started_at);
    var lasts = r.time || live, big = r.qty ? r.qty.join(NB) : r.time || null, more = r.more.concat(r.under, r.qty && r.time && !live ? [r.time] : []).filter(function (x) { return x && !(live && x === "en cours"); }).join(", ");
    var when = live ? dayLabel(e.started_at) + ", depuis " + hhmm(st) : lasts ? dayLabel(e.started_at) + ", de " + hhmm(st) + " à " + hhmm(e.ended_at) : dayLabel(e.started_at) + " à " + hhmm(st);
    var canWrite = S.role === "parent" || S.role === "proche";
    track("action", "frise_detail");
    openSheet(note ? "Note" : live ? r.name + " en cours" : r.name, h("div", { class: "stack" },
      note ? h("p", { class: "note-read", text: r.name }) : null,
      h("div", { class: "ev-d" }, r.pic ? rowPic(r.pic) : signIcon(e.data.sign, 48),
        h("div", null, big && !note ? h("b", { class: sleep ? "s" : isFeed(e) ? "f" : "", text: big }) : null, more ? h("span", { class: "m", text: more.replace(/^./, function (c) { return c.toUpperCase(); }) }) : null, h("span", { text: when }), who ? h("span", { text: "par " + who }) : null)),
      canWrite ? h("button", { class: "btn full", onclick: function () { track("edit_open", e.type); sheetEdit(e); }, text: "Modifier" }) : null));
  }
  // Un sommeil prend toute la largeur ; ce qui est arrivé entre deux sommeils se pose dans les éveils, à son heure
  function dayFrise(d0, isToday, meas, appts) {
    var PX = 26, now = Date.now(), d1 = addDays(d0, 1), H = 30, hr = function (t) { return (t - d0) / 3600000; }, last = 24;
    if (isToday) last = Math.min(24, Math.max(Math.ceil(hr(now) + 1), Math.ceil(Math.max.apply(null, [0].concat(appts.map(function (a) { return Math.max(hr(apptEnd(a)), hr(new Date(a.starts_at)) + 1.2); }))))));
    var name = function (e) { return label(e) + ", " + hhmm(e.started_at); }, others = [];
    S.events.forEach(function (e) {
      var t = new Date(e.started_at).getTime();
      if (t < d0 || t >= d1 || e.type === "sleep") return;
      var r = rowText(e), meal = isFeed(e) || e.type === "feed.solid", c = meal ? 1 : e.type === "diaper" ? 2 : 3, live = !e.ended_at;
      others.push({ t: t, c: c, live: live, pic: r.pic ? rowPic(r.pic) : signIcon(e.data.sign, 26), fn: function () { sheetEvent(e); }, nm: name(e),
        v: c === 2 ? "" : live ? r.time || "en cours" : r.qty ? r.qty[0] : e.type === "note" ? "Note" : e.type === "obs" ? r.name : r.time || r.name, u: !live && r.qty ? r.qty[1] : "" });
    });
    meas.forEach(function (e) { var r = rowText(e); others.push({ t: new Date(e.started_at).getTime(), c: 3, hot: measHot(e.data), pic: rowPic(r.pic), fn: function () { sheetMeas(e.data); }, nm: r.name + " " + r.qty.join(" ") + ", " + hhmm(e.started_at), v: r.qty[0], u: e.data.kind === "temp_dc" ? "°" : r.qty[1] }); });
    // Rendez-vous : un bloc plein s'il est à venir (rien dessous) ; passé, il se range parmi les autres saisies
    var ahead = appts.filter(function (a) { return new Date(a.starts_at).getTime() >= now; });
    appts.forEach(function (a) { if (ahead.indexOf(a) < 0) others.push({ t: Math.max(d0, new Date(a.starts_at).getTime()), c: 3, pic: rowPic(ROW_SVG.appt), fn: function () { sheetApptDetail(a); }, nm: a.title + ", " + hhmm(a.starts_at), v: KIND_SHORT[a.kind] || "Rdv", u: "" }); });
    // La journée est une suite d'éveils et de sommeils. Chacun a la hauteur de sa durée, ou un peu plus s'il faut de la place pour ce qu'il contient :
    // aucun pictogramme n'est à cheval sur un sommeil, et les heures à gauche suivent
    var segs = [], p = 0, nowH = isToday ? hr(now) : 24;
    inDay(d0, function (e) { return e.type === "sleep"; }).sort(function (a, b) { return a.a - b.a; }).forEach(function (x) {
      if (x.a > p + .001) segs.push({ a: p, b: x.a }); // Un sommeil noté pendant un autre (saisi deux fois) reste visible, à part
      if (x.b > p + .001) segs.push({ a: Math.max(p, x.a), b: x.b, x: x });
      else others.push({ t: d0 + x.a * 3600000, c: 3, pic: rowPic(ROW_SVG.sleep), fn: function () { sheetEvent(x.e); }, nm: name(x.e), v: hm(x.min), u: "" });
      p = Math.max(p, x.b);
    });
    if (p < nowH) { segs.push({ a: p, b: nowH }); p = nowH; } if (p < last) segs.push({ a: p, b: last, next: true });
    others.sort(function (a, b) { return a.t - b.t; }).forEach(function (o) { var t = hr(o.t); o.s = segs.find(function (g) { return t < g.b; }) || segs[segs.length - 1]; });
    var top = 0;
    segs.forEach(function (g) {
      var mine = others.filter(function (o) { return o.s === g; }), n = Math.max.apply(null, [1, 2, 3].map(function (c) { return mine.filter(function (o) { return o.c === c; }).length; }));
      g.low = g.x && mine.some(function (o) { return o.c < 3; }) ? 28 : 0;
      g.y = top; g.h = Math.max((g.b - g.a) * PX, g.next && !mine.length ? 0 : g.x ? Math.max(32, g.low + n * H + 4) : g.b - g.a < .05 && !mine.length ? 0 : n * H + 4); top += g.h;
      [1, 2, 3].forEach(function (c) {
        var o = mine.filter(function (x) { return x.c === c; }), k, lo = g.y + (c < 3 ? g.low : 0) + 17, hi = g.y + g.h - 17;
        o.forEach(function (x, i) { x.y = Math.max(g.y + (hr(x.t) - g.a) / (g.b - g.a) * g.h, i ? o[i - 1].y + H : lo); });
        for (k = o.length - 1; k >= 0; k--) o[k].y = Math.min(o[k].y, k === o.length - 1 ? hi : o[k + 1].y - H);
      });
    });
    var y = function (t) { var v = hr(t), g = segs.find(function (q) { return v <= q.b; }) || segs[segs.length - 1]; return g.y + (v - g.a) / (g.b - g.a) * g.h; };
    var grid = h("div", { class: "fz", vars: { height: top + "px" } });
    for (var i = 0; i <= last; i += 2) { var hy = y(d0 + i * 3600000); if (!isToday || Math.abs(hy - y(now)) > 19) grid.append(h("div", { class: "fz-h", vars: { top: hy + "px" } }, h("span", { text: pad(i % 24) + ":00" }))); }
    segs.forEach(function (g, i) {
      if (!g.x) {
        // Éveil : sa durée, dans la colonne de la lune
        if (!g.next && i > 0 && g.h >= 30 && ((segs[i + 1] || {}).x || isToday)) if ((g.b - g.a) * 3600000 <= AWAKE_MAX) grid.append(h("span", { class: "fz-w", vars: { top: g.y + g.h / 2 + "px" } }, h("small", { text: "Éveil" }), h("b", { text: hm((g.b - g.a) * 60) })));
        return;
      }
      var x = g.x, t0 = new Date(x.e.started_at).getTime(), live = !x.e.ended_at, full = ((live ? now : new Date(x.e.ended_at).getTime()) - t0) / 60000;
      grid.append(fzTap(h("div", { class: "fz-s" + (live ? " on" : "") + (t0 < d0 ? " cut" : "") + (new Date(x.e.ended_at || now) > d1 ? " cutb" : ""), vars: { top: g.y + 1 + "px", height: g.h - 2 + "px" } }, rowPic(ROW_SVG.sleep),
        h("span", { class: "fz-t" }, h("b", { text: hm(full) }), h("span", { text: live ? "depuis " + hhmm(x.e.started_at) : hhmm(x.e.started_at) + " à " + hhmm(x.e.ended_at) }))), function () { sheetEvent(x.e); }, name(x.e)));
    });
    others.forEach(function (x) { grid.append(fzTap(h("div", { class: "fz-e c" + x.c + (x.s.x ? " in" : "") + (x.hot ? " hot" : "") + (x.live ? " going" : "") + (/^\d/.test(x.v) ? "" : " txt"), vars: { top: x.y + "px" } }, x.pic, x.v ? h("b", null, x.v, x.u ? h("small", { text: (x.u === "°" ? "" : NB) + x.u }) : null) : null), x.fn, x.nm)); });
    ahead.forEach(function (ap) {
      grid.append(h("button", { class: "tl-appt fz-rdv", vars: { top: y(new Date(ap.starts_at).getTime()) + "px", height: Math.max(30, y(apptEnd(ap)) - y(new Date(ap.starts_at).getTime()) - 2) + "px" }, onclick: function () { sheetApptDetail(ap); } }, h("b", { text: hhmm(ap.starts_at) + " · " + ap.title }), ap.location ? h("span", { text: ap.location }) : null));
    });
    if (isToday) grid.append(h("div", { class: "fz-now", vars: { top: y(now) + "px" } }, h("span", { text: hhmm(new Date()) })));
    return { grid: grid, empty: !segs.some(function (g) { return g.x; }) && !others.length && !appts.length };
  }
  var DROP = '<svg viewBox="0 0 14 17"><path d="M7 .8c2.9 4 6.2 6.700 6.200 10A6.200 6.200 0 0 1 .8 10.800C.8 7.500 4.100 4.800 7 .8z" fill="#D9993F"/></svg>';
  function weekFrise(w0) {
    var PX = 18, days = [], today = startOfDay(new Date()).getTime(), now = Date.now();
    for (var i = 0; i < 7; i++) days.push(addDays(w0, i));
    var card = h("section", { class: "card wz", "data-f": FZ.f, "aria-label": "Semaine" });
    var seg = h("div", { class: "wz-f" }, [["tout", "Tout"], ["sommeil", "Sommeil"], ["repas", "Repas"], ["couche", "Couches"]].map(function (o) {
      return h("button", { "data-k": o[0], "aria-pressed": FZ.f === o[0] ? "true" : "false", onclick: function () { FZ.f = o[0]; card.setAttribute("data-f", o[0]); Array.prototype.forEach.call(seg.children, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-k") === o[0] ? "true" : "false"); }); } }, h("i"), o[1]);
    }));
    var head = h("div", { class: "wz-row wz-head" }, h("span"), days.map(function (d) {
      return h("button", { class: d === today ? "today" : d > today ? "next" : "", "aria-label": "Voir le " + fmtDayLong(d), onclick: function () { journalGo(d, "jour"); } }, h("span", { text: DAYS_SHORT[new Date(d).getDay()] }), h("b", { text: new Date(d).getDate() }));
    }));
    var grid = h("div", { class: "wz-g", vars: { height: 24 * PX + "px" } });
    for (var q = 0; q <= 24; q += 6) grid.append(h("div", { class: "wz-h", vars: { top: q * PX + "px" } }, h("span", { text: q + NB + "h" })));
    var tot = [[], [], []];
    days.forEach(function (d, n) {
      var col = h("div", { class: "wz-c" + (d === today ? " today" : d > today ? " next" : ""), vars: { left: "calc(26px + (100% - 26px) * " + n + " / 7)" } }), at = function (e) { return (new Date(e.started_at) - d) / 3600000 * PX; }, hits = [];
      var put = function (k, e, el) { hits.push({ k: k, e: e, el: el }); col.append(el); };
      var sl = inDay(d, function (e) { return e.type === "sleep"; }), feeds = startsIn(d, function (e) { return isFeed(e) || e.type === "feed.solid"; }), dia = startsIn(d, function (e) { return e.type === "diaper"; });
      sl.forEach(function (x) {
        var hg = Math.max(4, (x.b - x.a) * PX - 1.5);
        put("sommeil", x.e, h("div", { class: "wz-s" + (x.a <= 0 ? " t0" : "") + (x.b >= 24 ? " b0" : "") + (x.e.ended_at ? "" : " on"), vars: { top: x.a * PX + "px", height: hg + "px" } }, hg > 13 ? h("b", { text: hmt(x.min) }) : null));
      });
      var notes = startsIn(d, function (e) { return e.type === "note"; });
      // Comme dans la frise du jour, un rendez-vous passé ne recouvre plus rien : il devient un repère
      var rdv = apptsIn(d, addDays(d, 1)), past = rdv.filter(function (a) { return new Date(a.starts_at) < now; }).map(function (a) { return { type: "appt", started_at: a.starts_at, ended_at: a.starts_at, appt: a }; });
      // Repas et couches partagent une voie, à côté du sommeil : ils se suivent sans jamais se toucher
      var lane = feeds.concat(dia, notes, past).map(function (e) { return { e: e, y: Math.max(12, at(e)) }; }).sort(function (a, b) { return a.y - b.y; }), end = (d === today ? Math.max(20, at({ started_at: now })) : 24 * PX - 4) - 8, k;
      // S'il y en a trop au même moment, ils se resserrent plutôt que de s'éloigner de leur heure
      [13.5, 11, 9, 7, 5, 3].some(function (gap) {
        lane.forEach(function (x) { x.y = Math.max(12, at(x.e)); });
        for (k = 1; k < lane.length; k++) lane[k].y = Math.max(lane[k].y, lane[k - 1].y + gap);
        for (k = lane.length - 1; k >= 0; k--) lane[k].y = Math.min(lane[k].y, k === lane.length - 1 ? end : lane[k + 1].y - gap);
        return lane.every(function (x) { return Math.abs(x.y - at(x.e)) < 22; });
      });
      lane.filter(function (x) { return isFeed(x.e) || x.e.type === "feed.solid"; }).forEach(function (x) {
        var dd = x.e.data || {}, el = h("div", { class: "wz-m", vars: { top: x.y + "px" } }), g = h("span"); g.innerHTML = DROP;
        el.append(g, h("b", { text: dd.ml != null ? dd.ml : x.e.type === "feed.solid" ? "Sol." : ({ left: "G", right: "D", both: "G+D" }[dd.side] || "Sein") })); put("repas", x.e, el);
      });
      lane.filter(function (x) { return x.e.type === "diaper"; }).forEach(function (x) { var dd = x.e.data || {}, el = h("div", { class: "wz-d" + (dd.poo ? " poo" : ""), vars: { top: x.y + "px" } }, h("i"), rowPic(dd.pee && dd.poo ? ROW_SVG.both : dd.poo ? ROW_SVG.poo : ROW_SVG.pee)); put("couche", x.e, el); });
      // La note reste un bouton, pour le clavier et VoiceOver ; au doigt, la colonne choisit la saisie la plus proche
      lane.filter(function (x) { return x.e.type === "note"; }).forEach(function (x) {
        put("note", x.e, h("button", { type: "button", class: "wz-n", vars: { top: x.y + "px" }, "aria-label": "Note de " + hhmm(x.e.started_at) + " : " + ((x.e.data && x.e.data.text) || ""), onclick: function (ev) { if (!ev.detail) { ev.stopPropagation(); sheetEvent(x.e); } } }));
      });
      lane.filter(function (x) { return x.e.appt; }).forEach(function (x) {
        put("note", x.e, h("button", { type: "button", class: "wz-n rdv", vars: { top: x.y + "px" }, "aria-label": x.e.appt.title + ", " + hhmm(x.e.started_at), onclick: function (ev) { if (!ev.detail) { ev.stopPropagation(); sheetApptDetail(x.e.appt); } } }));
      });
      rdv.forEach(function (ap) { if (new Date(ap.starts_at) >= now) col.append(h("button", { class: "wk-appt", vars: { top: Math.min(24 * PX - 30, Math.max(0, new Date(ap.starts_at) - d) / 3600000 * PX) + "px", height: "30px" }, "aria-label": ap.title, onclick: function () { sheetApptDetail(ap); } }, h("b", { text: hhmm(ap.starts_at) }), h("span", { text: KIND_SHORT[ap.kind] || "Rdv" }))); });
      if (d === today) col.append(h("div", { class: "wz-now", vars: { top: (now - d) / 3600000 * PX + "px" } }));
      // Un repère fait 11 points de large, le doigt bien plus : on ouvre la saisie la plus proche du toucher, parmi celles qu'on voit
      col.addEventListener("click", function (ev) {
        if (ev.target.closest(".wk-appt")) return;
        var f = FZ.f, best = null, near = 22;
        hits.forEach(function (x) {
          if (f !== "tout" && x.k !== f) return;
          var q = x.el.getBoundingClientRect(), dx = Math.max(q.left - ev.clientX, 0, ev.clientX - q.right), dy = Math.max(q.top - ev.clientY, 0, ev.clientY - q.bottom), mid = Math.abs((q.top + q.bottom) / 2 - ev.clientY) / 1000, dist = Math.sqrt(dx * dx + dy * dy) + mid;
          if (dist < near) { near = dist; best = x; }
        });
        if (best) best.e.appt ? sheetApptDetail(best.e.appt) : sheetEvent(best.e);
      });
      grid.append(col);
      var ml = feeds.reduce(function (s, e) { return s + ((e.data || {}).ml || 0); }, 0), mn = sl.reduce(function (s, x) { return s + x.min; }, 0);
      tot[0].push(mn ? [hmt(mn)] : null); tot[1].push(feeds.length ? [feeds.length, ml ? ml + NB + "ml" : ""] : null); tot[2].push(dia.length ? [dia.length] : null);
    });
    var foot = h("div", { class: "wz-foot" }, [["sommeil", ROW_SVG.sleep], ["repas", bottlePic(110)], ["couche", ROW_SVG.pee]].map(function (o, k) {
      return h("div", { class: "wz-row", "data-k": o[0] }, rowPic(o[1]), tot[k].map(function (v) { return h("span", null, v ? h("b", { text: v[0] }) : h("em", { text: "·" }), v && v[1] ? h("small", { text: v[1] }) : null); }));
    }));
    card.append(seg, head, grid, foot);
    return card;
  }

  function dayView(d0, isToday, canWrite) {
    var dayEvs = S.events.filter(function (e) { var t = new Date(e.started_at).getTime(); return t >= d0 && t < d0 + DAY_MS; });
    var appts = apptsIn(d0, d0 + DAY_MS);
    if (MEAS === null) loadMeasures();
    var dayMeas = measIn(d0, d0 + DAY_MS);
    var mini = h("div", { class: "seg mini" }, [[false, "Frise"], [true, "Liste"]].map(function (o) {
      return h("button", { "aria-pressed": J.list === o[0] ? "true" : "false", onclick: function () { J.list = o[0]; journalSave(); screenJournal(); }, text: o[1] });
    }));
    var body;
    if (J.list) {
      // Le même journal que sur l'accueil, pour un jour : ses saisies et ses mesures, et les nuits à cheval sur minuit, entières dans les deux jours.
      // Notés ensemble, le poids vient avant la taille
      var d1 = addDays(d0, 1), meas = rowsIn(d0, d1, (MEAS || []).map(measEvent)).sort(function (a, b) { return (b.data.kind === "weight_g") - (a.data.kind === "weight_g"); });
      var rows = rowsIn(d0, d1).concat(meas.filter(function (m) { return !m.dayOnly; })), noHour = meas.filter(function (m) { return m.dayOnly && startOfDay(m.started_at).getTime() === d0; });
      // Au-dessus, ce qui n'a pas sa place parmi les heures : les rendez-vous, le plus tardif d'abord comme le reste, et les mesures dont on ne sait que le jour
      var top = appts.slice().sort(function (a, b) { return new Date(b.starts_at) - new Date(a.starts_at); }).map(apptBand).concat(noHour.map(function (m) { return journalRow(m, false); }));
      body = h("section", { class: "card" }, h("div", { class: "row between" }, h("b", { class: "title-m", text: dayLabel(d0) }), mini),
        top.length ? h("div", { class: "list jl jl-top" }, top) : null,
        rows.length ? journalList(rows, canWrite, d0) : noHour.length ? null : h("div", { class: "list" }, h("span", { class: "empty", text: "Aucune saisie ce jour." })));
    } else {
      // Mesures dont on ne sait que le jour : au-dessus, comme dans la liste
      var all = dayMeas.map(measEvent), noHr = all.filter(function (m) { return m.dayOnly; }), fr = dayFrise(d0, isToday, all.filter(function (m) { return !m.dayOnly; }), appts);
      body = h("section", { class: "card fzc", "aria-label": "Frise de la journée" },
        h("div", { class: "row between" }, h("b", { class: "title-m", text: dayLabel(d0) }), mini),
        noHr.length ? h("div", { class: "list jl jl-top" }, noHr.map(function (m) { return journalRow(m, false); })) : null,
        fr.empty ? h("span", { class: "empty", text: isToday ? "Rien de noté aujourd'hui. Chaque saisie apparaîtra ici à son heure." : "Aucune saisie ce jour." }) : null,
        h("div", { class: "fz-head" }, ["Sommeil", "Repas", "Couches", "Autres"].map(function (t) { return h("span", { text: t }); })), fr.grid);
    }
    var feedsN = dayEvs.filter(isFeed).length;
    var breast = inDay(d0, function (e) { return e.type === "feed.breast" && e.ended_at; }).reduce(function (s2, x) { return s2 + x.min; }, 0);
    var wetN = dayEvs.filter(function (e) { return e.type === "diaper" && e.data && e.data.pee; }).length;
    var pooN = dayEvs.filter(function (e) { return e.type === "diaper" && e.data && e.data.poo; }).length;
    var sleepM = inDay(d0, function (e) { return e.type === "sleep"; }).reduce(function (s2, x) { return s2 + x.min; }, 0);
    var cries = inDay(d0, function (e) { return e.type === "cry"; });
    var cryM = cries.reduce(function (s2, x) { return s2 + x.min; }, 0);
    var sum = function (v, n) { return h("div", null, h("b", { text: v }), h("span", { text: n })); };
    var summary = h("section", { class: "card green sum" },
      h("span", { class: "eyebrow", text: isToday ? "Depuis minuit" : dayLabel(d0) }),
      h("div", { class: "sum-grid" },
        sum(feedsN + " repas", breast ? dur(breast) + " au sein" : "aucune tétée chronométrée"),
        sum(wetN + " + " + pooN, "couches mouillées + selles"),
        sum(dur(sleepM), "de sommeil"),
        // Les pleurs ne se notent plus (bêta 19) : la ligne ne reste que pour les jours où il y en avait
        !cries.length ? null : sum(cryM >= 1 ? dur(cryM) : "0 min", "de pleurs, " + cries.length + " épisode" + (cries.length > 1 ? "s" : ""))));
    var dayNotes = J.list ? [] : dayEvs.filter(function (e) { return e.type === "note"; }).sort(function (a, b) { return new Date(a.started_at) - new Date(b.started_at); });
    var notesBox = dayNotes.length ? h("section", { class: "card day-notes" }, h("h2", { class: "title-m", text: dayNotes.length > 1 ? "Notes du jour" : "Note du jour" }),
      h("div", { class: "list" }, dayNotes.map(function (e) { return noteRow(e, canWrite, true); }))) : null;
    return { body: body, extra: notesBox ? h("div", { class: "stack" }, notesBox, summary) : summary };
  }

  function monthView(m0) {
    var start = weekStart(m0), mEnd = addMonths(m0, 1), today = startOfDay(new Date()).getTime();
    var marks = {};
    S.events.forEach(function (e) {
      var k = startOfDay(new Date(e.started_at)).getTime();
      if (k < start || k >= addDays(mEnd, 7)) return;
      var m = marks[k] || (marks[k] = {});
      if (e.type === "sleep") m.s = 1; else if (isFeed(e) || e.type === "feed.solid") m.f = 1; else if (e.type === "diaper") m.c = 1; else if (e.type === "note") m.n = 1;
    });
    var cells = [];
    for (var d = start, n = 0; d < mEnd || n % 7 !== 0; d = addDays(d, 1), n++) {
      (function (d) {
        var x = new Date(d), m = marks[d] || {}, ap = apptsIn(d, addDays(d, 1));
        var dots = h("span", { class: "mo-dots" }, m.s ? h("i", { class: "s" }) : null, m.f ? h("i", { class: "f" }) : null, m.c ? h("i", { class: "c" }) : null, m.n ? h("i", { class: "n" }) : null);
        cells.push(h("button", { class: "mo-c" + (d < m0 || d >= mEnd ? " out" : "") + (d === today ? " today" : "") + (d === J.day ? " sel" : ""), "aria-label": fmtDayLong(d) + (ap.length ? ", " + ap.length + " rendez-vous" : ""), onclick: function () { J.day = d; screenJournal(); } },
          h("b", { text: x.getDate() }), dots,
          ap.slice(0, 2).map(function (a) { return h("span", { class: "mo-appt", text: KIND_SHORT[a.kind] || "Rdv" }); }),
          ap.length > 2 ? h("span", { class: "mo-more", text: "+" + (ap.length - 2) }) : null));
      })(d);
    }
    var sel = J.day, selAppts = apptsIn(sel, addDays(sel, 1));
    var selNotes = startsIn(sel, function (e) { return e.type === "note"; }).sort(function (a, b) { return new Date(a.started_at) - new Date(b.started_at); });
    var canWrite = S.role === "parent" || S.role === "proche";
    return {
      body: h("section", { class: "card mo", "aria-label": "Mois" },
        h("div", { class: "mo-head" }, ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map(function (t) { return h("span", { text: t }); })),
        h("div", { class: "mo-grid" }, cells)),
      extra: h("section", { class: "card" },
        h("div", { class: "row between" }, h("b", { class: "title-m", text: fmtDayLong(sel).replace(/^./, function (c) { return c.toUpperCase(); }) }),
          h("button", { class: "btn ghost small", onclick: function () { journalGo(sel, "jour"); }, text: "Voir le jour" })),
        selAppts.length ? h("div", { class: "list" }, selAppts.map(apptRow)) : null,
        selNotes.length ? h("div", { class: "list" }, selNotes.map(function (e) { return noteRow(e, canWrite, true); })) : null,
        h("span", { class: "small muted", text: daySummary(sel) }))
    };
  }

  function screenJournal() {
    var canWrite = S.role === "parent" || S.role === "proche";
    var today = startOfDay(new Date()).getTime();
    if (J.day == null) J.day = today;
    var d0 = J.day, isToday = d0 === today, dayDir = J.dir;
    var label, rangeStart, isNow;
    if (J.view === "semaine") {
      var w0 = weekStart(d0), w1 = addDays(w0, 6), a0 = new Date(w0), a1 = new Date(w1);
      label = a0.getMonth() === a1.getMonth() ? a0.getDate() + " au " + a1.getDate() + " " + a1.toLocaleDateString("fr-FR", { month: "long" }) : a0.getDate() + " " + MONTHS[a0.getMonth()] + " au " + a1.getDate() + " " + MONTHS[a1.getMonth()];
      rangeStart = w0; isNow = today >= w0 && today <= w1;
    } else if (J.view === "mois") {
      var m0 = monthStart(d0);
      label = new Date(m0).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }).replace(/^./, function (c) { return c.toUpperCase(); });
      rangeStart = weekStart(m0); isNow = monthStart(today) === m0;
    } else {
      label = fmtDayLong(d0); rangeStart = addDays(d0, -1); isNow = isToday;   // la veille, pour la nuit à cheval sur minuit
    }
    if (S.evFrom != null && rangeStart < S.evFrom && rangeStart <= today) ensureEvents(rangeStart);

    var seg = h("div", { class: "seg" }, [["jour", "Jour"], ["semaine", "Semaine"], ["mois", "Mois"]].map(function (o) {
      return h("button", { "aria-pressed": J.view === o[0] ? "true" : "false", onclick: function () { if (J.view === o[0]) return; J.view = o[0]; journalSave(); screenJournal(); }, text: o[1] });
    }));
    var nav = h("div", { class: "jnav" },
      h("button", { class: "icon-btn", "aria-label": "Période précédente", onclick: function () { journalShift(-1); } }, icon("back", 20)),
      h("div", { class: "jnav-l" }, h("b", { text: label }), !isNow ? h("button", { class: "chip", onclick: function () { journalGo(today); }, text: "Aujourd'hui" }) : null),
      h("button", { class: "icon-btn flip", "aria-label": "Période suivante", onclick: function () { journalShift(1); } }, icon("back", 20)));

    var view = J.view === "semaine" ? { body: weekFrise(weekStart(d0)), extra: null } : J.view === "mois" ? monthView(monthStart(d0)) : dayView(d0, isToday, canWrite);
    var body = view.body;
    body.classList.add("jbody");
    if (dayDir) body.classList.add(dayDir > 0 ? "enter-r" : "enter-l");

    mount(h("main", { class: "screen" },
      h("div", { class: "row between", vars: { "align-items": "flex-end" } },
        h("div", { class: "stack", vars: { gap: "2px" } }, h("span", { class: "eyebrow", text: S.child ? S.child.first_name + (ageLabel(S.child) ? " · " + ageLabel(S.child) : "") : "" }), h("h1", { class: "title-l", text: "Journal" })),
        canWrite && S.family ? h("button", { class: "btn primary small add-rdv", onclick: function () { sheetAppt(null, { date: J.view === "jour" || J.view === "mois" ? d0 : Date.now() }); } }, icon("plus", 18), "Rendez-vous") : null),
      tourHint("journal"), seg, nav, body, view.extra));
    appEl.append(dock("journal", canWrite));
    // Aujourd'hui : la frise défile jusqu'à l'heure actuelle
    if (J.view === "jour" && isToday && !J.list && (ENTER || dayDir) && !appEl.querySelector(".tour-hint")) {
      setTimeout(function () {
        var now = appEl.querySelector(".fz-now"); if (!now) return;
        var y = now.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.45;
        if (y > 0) window.scrollTo({ top: y, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }, dayDir ? 120 : 420);
    }
  }

  /* ---------- Famille : abonnement agenda ---------- */
  function agendaSection() {
    var isParent = S.role === "parent";
    var box = h("div", { class: "stack" }), feed = null, opts = { summary: false, events: false };
    var feedUrl = function (tok) { return CFG.supabaseUrl + "/functions/v1/ical/" + tok + ".ics"; };
    var confirmBtn = function (txt, confirmTxt, fn) {
      var armed = false, b = h("button", { class: "btn ghost full danger", text: txt });
      b.addEventListener("click", function () {
        if (!armed) { armed = true; b.textContent = confirmTxt; setTimeout(function () { armed = false; b.textContent = txt; }, 4000); return; }
        fn();
      });
      return b;
    };
    async function create() {
      var r = await sb.rpc("api_v1_create_calendar_feed", { p_family: S.family.id });
      if (r.error) { toast(errMsg(r.error), { error: true }); return; }
      lsSet("gloups.feed." + S.family.id, r.data);
      feed = { created_at: new Date().toISOString(), revoked_at: null, options: feed && feed.options };
      draw();
    }
    async function revoke() {
      var r = await sb.rpc("api_v1_revoke_calendar_feed", { p_family: S.family.id });
      if (r.error) { toast(errMsg(r.error), { error: true }); return; }
      lsSet("gloups.feed." + S.family.id, null);
      if (feed) feed.revoked_at = new Date().toISOString();
      toast("Lien coupé : les agendas abonnés ne reçoivent plus rien.");
      draw();
    }
    async function setOpt(k, v) {
      opts[k] = v;
      var r = await sb.rpc("api_v1_set_calendar_feed_options", { p_family: S.family.id, p_summary: opts.summary, p_events: opts.events });
      if (r.error) toast(errMsg(r.error), { error: true });
    }
    function draw() {
      var name = S.child ? S.child.first_name : "votre enfant";
      if (!isParent) {
        fill(box, h("p", { class: "small", text: "Un parent peut créer ce lien. Pour Google Agenda, utilisez la connexion directe dans Famille." }));
        return;
      }
      var active = feed && !feed.revoked_at, tok = lsGet("gloups.feed." + S.family.id);
      if (feed && feed.options) { opts.summary = !!feed.options.summary; opts.events = !!feed.options.events; }
      if (!active) {
        fill(box, 
          h("p", { class: "small", text: "Un lien privé à ajouter une seule fois dans l'agenda de l'iPhone ou dans Outlook. Les rendez-vous s'y ajoutent ensuite automatiquement." }),
          h("button", { class: "btn primary full", onclick: create, text: "Créer le lien d'abonnement" }));
        return;
      }
      var parts = [];
      if (tok) {
        var https = feedUrl(tok), webcal = https.replace(/^https:/, "webcal:");
        parts.push(
          h("div", { class: "big2" },
            h("a", { class: "btn primary", href: webcal }, "Agenda iPhone"),
            h("button", { class: "btn", onclick: function () { navigator.clipboard.writeText(https).then(function () { toast("Lien copié. Gardez-le privé."); }); }, text: "Copier le lien" })));
      } else {
        parts.push(h("p", { class: "small", text: "Abonnement actif depuis le " + new Date(feed.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) + ". Le lien complet ne s'affiche que sur l'appareil qui l'a créé." }),
          confirmBtn("Créer un nouveau lien ici", "Confirmer : l'ancien lien cessera de fonctionner", create));
      }
      parts.push(
        h("span", { class: "eyebrow", text: "Ce qui apparaît dans votre agenda" }),
        h("div", { class: "switch-row static" }, h("span", { class: "grow" }, h("b", { text: "Rendez-vous" }), h("span", { class: "small muted", text: "pédiatre, sage-femme, vaccins, PMI, examens" })), h("span", { class: "small", text: "Toujours" })),
        switchBtn(opts.summary, "Résumé de la journée", "un événement par jour : repas, couches, sommeil", function (v) { setOpt("summary", v); }),
        switchBtn(opts.events, "Toutes les saisies", "chaque tétée, couche et sieste (très chargé)", function (v) { setOpt("events", v); }),
        h("div", { class: "card soft small", text: "Ces agendas relisent le lien à leur rythme : un changement peut mettre quelques heures à apparaître." }),
        confirmBtn("Couper le lien", "Confirmer : couper le lien pour tous les agendas", revoke));
      fill(box, parts);
    }
    if (isParent) {
      sb.from("calendar_feeds").select("created_at, revoked_at, options").eq("family_id", S.family.id).maybeSingle().then(function (r) { feed = r.data || null; draw(); });
      box.append(h("span", { class: "small muted", text: "Chargement..." }));
    } else draw();
    return h("section", { class: "card" }, h("b", { class: "title-m", text: "Autre agenda (iPhone, Outlook)" }), box);
  }

  /* ---------- Google Agenda (v0.12.0) : rendez-vous synchronisés dans un agenda « Gloups » de chaque membre ---------- */
  var GCAL_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
  var GCAL_REDIRECT = "https://gloups.info/";
  var GCAL = { busy: false };
  var GCAL_ERR = {
    retry: "Encore une étape : appuyez à nouveau sur « Connecter mon Google Agenda ».",
    not_configured: "La synchronisation Google Agenda n'est pas encore activée sur le serveur.",
    scope: "Cochez l'accès à Google Agenda sur l'écran Google pour continuer.",
    forbidden: "Vous ne faites plus partie de cette famille."
  };
  async function loadGcal() {
    if (!S.family) { S.gcal = null; return; }
    var r = await sb.rpc("api_v1_gcal_status", { p_family: S.family.id });
    S.gcal = r.error ? null : r.data;
    if (location.hash === "#/google-agenda" || location.hash === "#/famille") route();
  }
  function gcalMembers() { return S.gcal && S.gcal.members ? S.gcal.members : []; }
  function gcalMe() { return gcalMembers().find(function (m) { return m.user_id === S.user.id; }) || null; }
  function gcalLive() { return gcalMembers().filter(function (m) { return m.connected && !m.error; }); }
  function gcalCount() { return gcalLive().length; }
  // « Dans votre Google Agenda et celui de Capucine »
  function gcalWhere() {
    var mine = gcalLive().some(function (m) { return m.user_id === S.user.id; });
    var others = gcalNames().filter(function (n) { return n !== "vous"; });
    var join = function (a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " et " + a[a.length - 1]; };
    if (mine && others.length) return "Dans votre Google Agenda et celui de " + join(others);
    if (mine) return "Dans votre Google Agenda";
    return "Dans le Google Agenda de " + join(others);
  }
  function gcalNames() { return gcalLive().map(function (m) { return m.user_id === S.user.id ? "vous" : S.profiles[m.user_id] || "un membre"; }); }
  async function gcalCall(body) {
    try {
      var r = await sb.functions.invoke("gcal", { body: Object.assign({ family_id: S.family.id }, body) });
      if (r.error) {
        var detail = null;
        try { detail = r.error.context && await r.error.context.json(); } catch (e) { detail = null; }
        return { error: (detail && detail.error) || "network" };
      }
      return r.data || {};
    } catch (e) { return { error: "network" }; }
  }
  // Envoie un rendez-vous (créé, modifié, supprimé ou rétabli) aux agendas Google connectés de la famille
  function gcalPush(id, label) {
    if (!S.family || !gcalCount()) return;
    gcalCall({ action: "sync", appointment_id: id }).then(function (res) {
      if (res.error || res.errors) { toast("Google Agenda n'a pas pu être mis à jour. Voir Famille, Google Agenda.", { error: true }); loadGcal(); return; }
      if (label && res.members) toast(label);
    });
  }
  async function gcalConnect() {
    if (location.origin + "/" !== GCAL_REDIRECT) { toast("La connexion à Google Agenda se fait depuis gloups.info.", { error: true }); return; }
    try { await loadGsi(); } catch (e) { toast("Google ne répond pas. Réessayez dans un instant.", { error: true }); return; }
    if (!google.accounts.oauth2) { toast("Google ne répond pas. Réessayez dans un instant.", { error: true }); return; }
    var st = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(function (x) { return x.toString(16).padStart(2, "0"); }).join("");
    lsSet("gloups.gcal.state", st + "|" + S.family.id);
    track("action", "gcal_connexion");
    google.accounts.oauth2.initCodeClient({ client_id: GOOGLE_CLIENT_ID, scope: GCAL_SCOPE, ux_mode: "redirect", redirect_uri: GCAL_REDIRECT, state: st, login_hint: S.user.email || undefined }).requestCode();
  }
  // Retour de Google : la fonction serveur échange le code, crée l'agenda et y ajoute les rendez-vous
  async function gcalFinishConnect() {
    var err = lsGet("gloups.gcal.err");
    if (err) { lsSet("gloups.gcal.err", null); toast(err === "access_denied" ? "Connexion annulée : Google Agenda n'est pas relié." : "Google a refusé la connexion. Réessayez.", { error: true }); }
    var c = lsGet("gloups.gcal.code");
    if (!c || !S.family) return;
    lsSet("gloups.gcal.code", null);
    var parts = c.split("|");
    if (parts[1] && parts[1] !== S.family.id) return;
    GCAL.busy = true; route();
    var res = await gcalCall({ action: "connect", code: parts[0], redirect_uri: GCAL_REDIRECT });
    GCAL.busy = false;
    if (res.error) toast(GCAL_ERR[res.error] || "La connexion à Google Agenda a échoué. Réessayez.", { error: true });
    else { track("action", "gcal_connecte"); toast("Google Agenda connecté" + (res.synced ? " · " + res.synced + " rendez-vous ajouté" + (res.synced > 1 ? "s" : "") : "")); }
    await loadGcal();
  }
  function armBtn(txt, confirmTxt, fn, cls) {
    var armed = false, b = h("button", { class: cls || "btn ghost full danger", text: txt });
    b.addEventListener("click", function () {
      if (!armed) { armed = true; b.textContent = confirmTxt; setTimeout(function () { armed = false; b.textContent = txt; }, 4000); return; }
      fn(b);
    });
    return b;
  }

  /* ---------- Écran : famille (v0.12.0 : l'essentiel, le reste dans Réglages et aide) ---------- */
  var ROLE_LBL = { parent: "Parent", proche: "Proche", lecture: "Lecture" };
  function chev() { return h("span", { class: "chev", "aria-hidden": "true" }, icon("chev", 18)); }
  function whoText() {
    var groups = { parent: [], proche: [], lecture: [] };
    S.members.forEach(function (m) { (groups[m.role] || groups.lecture).push(S.profiles[m.user_id] + (m.user_id === S.user.id ? " (vous)" : "")); });
    var label = { parent: ["parent", "parents"], proche: ["proche", "proches"], lecture: ["en lecture", "en lecture"] };
    var join = function (a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " et " + a[a.length - 1]; };
    return ["parent", "proche", "lecture"].filter(function (k) { return groups[k].length; })
      .map(function (k) { return join(groups[k]) + ", " + label[k][groups[k].length > 1 ? 1 : 0]; }).join(" · ");
  }
  // Les parents gèrent l'accès des proches. Un parent ne peut pas en retirer un autre depuis l'app.
  function canManage(m) { return S.role === "parent" && m.user_id !== S.user.id && m.role !== "parent"; }
  function sheetMembers() {
    openSheet("Membres", h("div", { class: "stack" },
      S.members.map(function (m) {
        var me = m.user_id === S.user.id, name = S.profiles[m.user_id];
        var inner = [memberAvatar(m), h("span", { class: "grow" }, h("span", { text: name + (me ? " (vous)" : "") }), h("br"), h("span", { class: "small muted mstate", "data-uid": m.user_id, text: me ? "cet appareil" : S.online[m.user_id] ? "dans l'app" : "" })), h("span", { class: "role", text: ROLE_LBL[m.role] })];
        return canManage(m) ? h("button", { class: "member kid-member", onclick: function () { sheetMember(m); }, "aria-label": "Gérer l'accès de " + name }, inner, chev()) : h("div", { class: "member" }, inner);
      }),
      S.role === "parent" ? h("button", { class: "btn primary full", onclick: function () { closeSheet(); setTimeout(sheetInvite, 260); }, text: "Inviter quelqu'un" }) : null));
  }
  // Droits appliqués par la base (private.can) : en lecture seule ou retirée, la personne ne peut plus rien écrire, même avec une ancienne version de l'app
  async function saveMember(m, change) {
    try {
      var r = await sb.from("family_members").update(change).eq("family_id", S.family.id).eq("user_id", m.user_id).eq("status", "active").select("user_id");
      return r.error ? errMsg(r.error) : r.data && r.data.length ? null : "Cette personne n'a plus accès au carnet.";
    } catch (e) { return errMsg(e); }
  }
  function sheetMember(m) {
    var name = S.profiles[m.user_id], busy = false;
    var seg = h("div", { class: "seg", role: "group", "aria-label": "Accès de " + name }), txt = h("p", { class: "small" });
    var remove = armBtn("Retirer l'accès", "Touchez encore pour retirer " + name, async function (b) {
      if (busy) return;
      busy = true; b.disabled = true;
      var err = await saveMember(m, { status: "removed" });
      busy = false;
      if (err) { b.disabled = false; toast(err, { error: true }); return; }
      track("action", "membre_retire");
      S.members = S.members.filter(function (x) { return x.user_id !== m.user_id; });
      closeSheet(); if (location.hash === "#/famille") route();
      toast(name + " n'a plus accès au carnet.");
    });
    function draw() {
      fill(seg, ["proche", "lecture"].map(function (r) { return h("button", { type: "button", "aria-pressed": m.role === r ? "true" : "false", onclick: function () { pick(r); }, text: r === "proche" ? "Proche" : "Lecture seule" }); }));
      txt.textContent = m.role === "proche" ? "Voit le carnet et ajoute des saisies." : "Voit tout le carnet, sans pouvoir ajouter ni modifier.";
    }
    // Le choix s'affiche tout de suite ; il revient en arrière si l'enregistrement échoue
    async function pick(role) {
      if (busy || role === m.role) return;
      var before = m.role;
      busy = true; m.role = role; draw();
      var err = await saveMember(m, { role: role });
      busy = false;
      if (err) { m.role = before; draw(); toast(err, { error: true }); return; }
      track("action", "membre_role");
      if (location.hash === "#/famille") route();
      txt.append(h("b", { text: " Enregistré." }));   // pas de bandeau : il masquerait le choix
    }
    draw();
    openSheet("Accès de " + name, h("div", { class: "stack" }, seg, txt, remove,
      h("p", { class: "small muted", text: "Si vous retirez l'accès, ses saisies restent dans le carnet. Pour revenir, il faudra une nouvelle invitation." })));
  }
  // Accès modifié par un parent pendant que l'app était en arrière-plan : on se remet à jour au retour
  async function checkAccess() {
    if (!S.user || !S.family || S.loading) return;
    var fid = S.family.id, uid = S.user.id, r;
    try { r = await sb.from("family_members").select("role").eq("family_id", fid).eq("user_id", uid).eq("status", "active"); } catch (e) { return; }
    if (r.error || !r.data || !S.user || S.user.id !== uid || !S.family || S.family.id !== fid) return;
    var role = r.data[0] ? r.data[0].role : null;
    if (role === S.role) return;
    closeSheet();
    if (!role) { S.child = null; S.events = null; if (NATIVE.isNative) { if (NATIVE.widget) NATIVE.widget(null); if (NATIVE.widgetAuth) NATIVE.widgetAuth(null); } }
    await boot(true);
    toast(role ? "Votre accès a changé : " + ROLE_LBL[role].toLowerCase() + "." : "Vous n'avez plus accès à ce carnet.");
  }
  // Lien d'invitation : toujours l'adresse publique. Dans l'app iPhone, location vaut capacitor://localhost,
  // et la bêta (/beta/) est fermée aux personnes invitées.
  var SITE_URL = "https://gloups.info/";
  function inviteMessage(family, code) {
    var name = family.trim(), who = /^(?:(?:les|la|le)\s|l['’])/i.test(name) ? name : "la famille " + name.replace(/^famille\s+/i, "");
    return "Rejoins " + who + " sur Gloups, le carnet de bébé partagé. Ouvre ce lien et connecte-toi :\n" +
      SITE_URL + "?invite=" + encodeURIComponent(code) + "\n\nLien valable 7 jours, pour une personne.";
  }
  function sheetInvite(role) {
    var invite = h("div", { class: "stack" }), invRole = role === "parent" ? "parent" : "proche";
    function drawInvite() {
      fill(invite, 
        h("div", { class: "seg" }, ["parent", "proche", "lecture"].map(function (r) { return h("button", { "aria-pressed": invRole === r ? "true" : "false", onclick: function () { invRole = r; drawInvite(); }, text: ROLE_LBL[r] }); })),
        h("p", { class: "small", text: { parent: "Parent : voit et saisit tout, gère la famille et les invitations.", proche: "Proche : voit et saisit repas, sommeils, couches et soins. Idéal pour grands-parents et nounou.", lecture: "Lecture : peut tout consulter, sans rien modifier." }[invRole] }),
        h("button", { class: "btn primary full", onclick: createInvite, text: "Créer une invitation" }));
    }
    async function createInvite() {
      var r = await sb.rpc("api_v1_create_invitation", { p_family: S.family.id, p_role: invRole });
      if (r.error) { toast(errMsg(r.error), { error: true }); return; }
      var code = r.data, msg = inviteMessage(S.family.name, code);
      fill(invite, 
        h("p", { class: "small", text: "Envoyez le lien : votre proche l'ouvre, se connecte et rejoint la famille, sans code à recopier. Valable 7 jours, pour une personne." }),
        h("div", { class: "row between" }, h("span", { class: "codebox", text: code }),
          h("button", { class: "btn small", onclick: function () { copyText(code, "Code copié"); }, text: "Copier le code" })),
        h("div", { class: "big2" },
          navigator.share ? h("button", { class: "btn primary", onclick: function () { navigator.share({ title: "Gloups", text: msg }).catch(function () {}); } }, icon("share", 18), "Partager") : null,
          h("button", { class: "btn", onclick: function () { copyText(msg, "Message copié"); }, text: "Copier le message" })),
        h("button", { class: "btn ghost", onclick: drawInvite, text: "Nouvelle invitation" }));
    }
    drawInvite();
    openSheet("Inviter quelqu'un", invite);
  }
  function screenFamily() {
    var isParent = S.role === "parent";
    if (S.gcal === undefined) { S.gcal = null; loadGcal(); }
    var me = gcalMe(), gOk = me && me.connected && !me.error;
    var gTxt = me && me.connected ? (me.error ? "À reconnecter" : "Connecté : vos rendez-vous y sont ajoutés automatiquement") : "Vos rendez-vous dans votre agenda, automatiquement";
    var kidsTitle = S.children.length > 1 ? "les enfants" : S.children.length ? S.children[0].first_name : "bébé";
    mount(h("main", { class: "screen" },
      h("span", { class: "eyebrow", text: "Famille" }),
      h("h1", { class: "title-l", text: S.family.name }),
      h("section", { class: "card" },
        h("div", { class: "row between" }, h("b", { class: "title-m", text: S.children.length > 1 ? "Enfants" : "Enfant" }),
          isParent ? h("button", { class: "chip-btn", onclick: function () { openSheet("Ajouter un enfant", familyForm(addChild, { childOnly: true })); }, text: "+ Ajouter" }) : null),
        S.children.map(function (c) {
          var inner = [childAvatar(c, 40), h("span", { class: "grow" }, h("b", { text: c.first_name }), h("br"), h("span", { class: "small muted", text: ageLabel(c) || (isParent ? "Ajouter la date de naissance" : "") }))];
          return isParent ? h("button", { class: "member kid-member", onclick: function () { sheetChild(c); }, "aria-label": "Fiche de " + c.first_name }, inner, chev()) : h("div", { class: "member" }, inner);
        })),
      h("section", { class: "card" },
        h("b", { class: "title-m", text: "Qui suit " + kidsTitle }),
        h("button", { class: "fam-who", onclick: sheetMembers, "aria-label": "Voir les membres" },
          h("span", { class: "mstack" }, S.members.slice(0, 5).map(function (m) { return memberAvatar(m); })),
          h("span", { class: "grow small", text: whoText() }), chev()),
        S.members.length < 2 ? h("span", { class: "small muted", text: "Invitez l'autre parent : chaque saisie s'affichera chez lui en direct." }) : null,
        isParent ? h("button", { class: "btn primary full", onclick: sheetInvite, text: "Inviter quelqu'un" }) : null),
      h("a", { href: "#/google-agenda", class: "card fam-row" },
        h("span", { class: "fam-ic", "aria-hidden": "true" }, icon("cal", 22)),
        h("span", { class: "grow" }, h("b", { text: "Google Agenda" }), h("span", { class: "small " + (gOk ? "gc-ok" : "muted") }, gOk ? h("i", { class: "gc-dot" }) : null, gTxt)),
        chev()),
      h("nav", { class: "card fam-nav", "aria-label": "Autres réglages" },
        h("a", { href: "#/reglages" }, h("span", { text: "Réglages et aide" }), chev()),
        S.isAdmin ? h("a", { href: "#/admin" }, h("span", null, "Tableau de bord ", h("span", { class: "small muted", text: "· visible par vous seul" })), chev()) : null)));
    appEl.append(dock("famille", S.role !== "lecture"));
  }

  /* ---------- Écran : réglages et aide ---------- */
  /* ---------- Avis des utilisateurs ----------
     Invitation une fois par personne, à la première saisie d'une ouverture de l'app, après le bandeau
     « Annuler » (5,5 s), jamais pendant une fiche ou la visite. Compte de plus d'un jour.
     « Plus tard » : reproposé après 7 jours, 2 fois au plus. Avis envoyé ou « Ne plus me demander » : fini. */
  var AVIS = { st: null, shown: false, timer: null };
  var AVIS_TOPICS = [["sommeil", "Sommeil"], ["repas", "Repas"], ["couches", "Couches"], ["agenda", "Agenda"], ["famille", "Famille et partage"], ["saisie", "Saisie plus rapide"], ["autre", "Autre"]];
  function loadAvis() {
    sb.rpc("api_v1_feedback_state").then(function (r) { if (!r.error && r.data) AVIS.st = r.data; }, function () {});
  }
  function avisEligible() {
    var st = AVIS.st; if (!st || AVIS.shown) return false;
    var pr = st.prompt || {};
    if (st.sent > 0 || pr.state === "done" || pr.state === "never") return false;
    if ((st.account_days || 0) < 1) return false;
    var n = pr.later_n || 0;
    if (n >= 3) return false;
    if (n > 0 && pr.later_at && Date.now() - new Date(pr.later_at).getTime() < 7 * 864e5) return false;
    return true;
  }
  function avisAfterLog() {
    if (!avisEligible() || AVIS.timer) return;
    AVIS.timer = setTimeout(function () {
      AVIS.timer = null;
      if (!avisEligible() || sheetRoot.firstChild || TOUR.on || document.hidden) return;
      showAvisInvite();
    }, 5500);
  }
  function avisPrompt(action) {
    var st = AVIS.st || (AVIS.st = { prompt: {} }), pr = st.prompt || (st.prompt = {});
    if (action === "never") pr.state = "never"; else { pr.later_n = (pr.later_n || 0) + 1; pr.later_at = new Date().toISOString(); }
    sb.rpc("api_v1_feedback_prompt", { p_action: action }).then(function () {}, function () {});
  }
  function showAvisInvite() {
    AVIS.shown = true; track("action", "avis_invitation");
    clearTimeout(toastTimer); toastRoot.replaceChildren();
    var later = function () { track("action", "avis_plus_tard"); avisPrompt("later"); closeSheet(); };
    var card = h("section", { class: "avis-card", role: "dialog", "aria-modal": "true", "aria-labelledby": "avis-t" },
      h("div", { class: "avis-head" },
        h("span", { class: "avis-ic", "aria-hidden": "true" }, icon("bubble", 28)),
        h("div", { class: "stack", vars: { gap: "2px" } }, h("b", { id: "avis-t", class: "avis-title", text: "Votre avis compte" }), h("span", { class: "small muted", text: "1 minute, 3 questions" }))),
      h("p", { class: "avis-txt", text: "Gloups se construit avec les parents. Dites-nous ce qui vous aide, ce qui vous gêne et ce que vous aimeriez voir en plus." }),
      h("button", { class: "btn primary full", onclick: function () { track("action", "avis_ouvert"); closeSheet(); setTimeout(function () { sheetAvis("invitation"); }, 260); }, text: "Donner mon avis" }),
      h("div", { class: "row between" },
        h("button", { class: "btn ghost", onclick: later, text: "Plus tard" }),
        h("button", { class: "avis-never", onclick: function () { track("action", "avis_jamais"); avisPrompt("never"); closeSheet(); toast("C'est noté. Votre avis reste possible dans Réglages et aide."); }, text: "Ne plus me demander" })));
    var bd = h("div", { class: "backdrop avis-bd", onclick: function (e) { if (e.target === bd) later(); } }, card);
    fill(sheetRoot, bd);
    document.documentElement.classList.add("sheet-open");
  }
  function sheetAvis(origin) {
    var st = { rating: null, topics: {}, msg: "" }, send, err = h("span", { class: "small avis-err", role: "alert" });
    var scale = h("div", { class: "avis-scale" }), chips = h("div", { class: "avis-chips" });
    var LBL = ["Pas vraiment utile", "Peu utile", "Utile", "Très utile", "Indispensable"];
    function sync() {
      Array.prototype.forEach.call(scale.children, function (b, i) { b.setAttribute("aria-pressed", st.rating === i + 1 ? "true" : "false"); });
      Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute("aria-pressed", st.topics[b.dataset.k] ? "true" : "false"); });
      send.disabled = !(st.rating || Object.keys(st.topics).some(function (k) { return st.topics[k]; }) || st.msg.trim());
    }
    [1, 2, 3, 4, 5].forEach(function (n) { scale.append(h("button", { type: "button", "aria-label": n + " sur 5, " + LBL[n - 1], onclick: function () { st.rating = st.rating === n ? null : n; sync(); }, text: String(n) })); });
    AVIS_TOPICS.forEach(function (t) { chips.append(h("button", { type: "button", "data-k": t[0], onclick: function () { st.topics[t[0]] = !st.topics[t[0]]; sync(); }, text: t[1] })); });
    var ta = h("textarea", { id: "avis-msg", rows: "4", maxlength: "2000", placeholder: "Une idée, un souci, une envie...", oninput: function () { st.msg = ta.value; sync(); } });
    send = h("button", { class: "btn primary full", onclick: async function () {
      send.disabled = true; send.textContent = "Envoi..."; err.textContent = "";
      var topics = Object.keys(st.topics).filter(function (k) { return st.topics[k]; });
      var r = await sb.rpc("api_v1_send_feedback", { p_rating: st.rating, p_topics: topics, p_message: st.msg.trim() || null, p_family: S.family ? S.family.id : null, p_version: CFG.version, p_origin: origin });
      if (r.error) { send.disabled = false; send.textContent = "Envoyer mon avis"; err.textContent = "L'envoi a échoué. Vérifiez la connexion et réessayez."; return; }
      track("action", "avis_envoye");
      if (AVIS.st) { AVIS.st.sent = (AVIS.st.sent || 0) + 1; (AVIS.st.prompt || (AVIS.st.prompt = {})).state = "done"; }
      openSheet("Merci !", h("div", { class: "stack avis-merci" },
        h("span", { class: "avis-ok", "aria-hidden": "true" }, icon("check", 34)),
        h("p", { text: "Votre avis est bien arrivé. Chaque message est lu et nous aide à décider des prochaines améliorations." }),
        h("p", { class: "small muted", text: "Une autre idée plus tard ? Famille › Réglages et aide › Donner mon avis." }),
        h("button", { class: "btn primary full", onclick: closeSheet, text: "Fermer" })));
    }, text: "Envoyer mon avis" });
    openSheet("Votre avis", h("div", { class: "stack avis-form" },
      h("fieldset", null, h("legend", { text: "1. Gloups vous est-il utile au quotidien ?" }), scale,
        h("div", { class: "row between small muted" }, h("span", { text: "Pas vraiment" }), h("span", { text: "Indispensable" }))),
      h("fieldset", null, h("legend", null, "2. À améliorer en priorité ", h("span", { class: "muted", text: "(plusieurs choix)" })), chips),
      h("div", { class: "stack", vars: { gap: "8px" } }, h("label", { for: "avis-msg", class: "avis-q", text: "3. Ce que vous aimeriez voir de différent ou en plus" }), ta),
      err, send,
      h("span", { class: "small muted center", text: "Tout est facultatif. Lu uniquement par l'équipe Gloups." })));
    sync();
  }
  function screenSettings() {
    var isParent = S.role === "parent";
    mount(h("main", { class: "screen" },
      h("a", { href: "#/famille", class: "small", text: "‹ Famille" }),
      h("h1", { class: "title-l", text: "Réglages et aide" }),
      S.memberships.length > 1 ? h("section", { class: "card" }, h("b", { class: "title-m", text: "Mes familles" }), S.memberships.map(function (m) {
        return h("button", { class: "btn full" + (m.family_id === S.family.id ? " primary" : ""), onclick: async function () { lsSet("gloups.family", m.family_id); lsSet("gloups.child", null); S.gcal = undefined; await boot(true); }, text: m.families.name });
      })) : null,
      isParent && S.children.length > 1 ? h("section", { class: "card" }, switchBtn(twinMode(), S.children.length === 2 ? "Mode jumeaux" : "Mode multiples", "Choisir à chaque saisie : un enfant ou " + allLabel().toLowerCase() + " d'un coup", async function (v) {
        var st = Object.assign({}, S.family.settings || {}, { twins: v });
        var u = await sb.from("families").update({ settings: st }).eq("id", S.family.id);
        if (u.error) { toast(errMsg(u.error), { error: true }); return; }
        S.family.settings = st; track("action", v ? "jumeaux_on" : "jumeaux_off");
      })) : null,
      h("section", { class: "card" }, h("b", { class: "title-m", text: "Cet appareil" }),
        h("a", { href: "#/installer", class: "btn full", text: isStandalone() ? "App installée ✓" : "Installer sur l'écran d'accueil" }),
        h("button", { class: "btn full", onclick: function () { location.hash = "#/"; setTimeout(function () { startTour(true); }, 700); }, text: "Revoir la visite" }),
        NATIVE.isNative && NATIVE.widget ? switchBtn(lsGet("gloups.daycard") === "1", "Carte sur l'écran verrouillé", "Dernier repas et boutons Repas, Couche, Dodo, sans déverrouiller", function (v) {
          lsSet("gloups.daycard", v ? "1" : null); track("action", v ? "carte_jour_on" : "carte_jour_off"); nativeSync();
        }) : null,
        carteOk() && S.role !== "lecture" ? carteSwitch() : null,
        ALARM && S.role !== "lecture" ? ALARM.settings() : null),
      agendaSection(),
      h("section", { class: "card" }, h("b", { class: "title-m", text: "Aide" }),
        h("button", { class: "btn full", onclick: function () { sheetAvis("reglages"); }, text: "Donner mon avis" }),
        h("a", { href: "confidentialite.html", class: "btn full", text: "Confidentialité" }),
        h("a", { href: "conditions.html", class: "btn full", text: "Conditions d'utilisation" })),
      armBtn("Se déconnecter", "Touchez encore pour vous déconnecter", signOut, "btn full"),
      h("button", { class: "btn ghost full danger", onclick: sheetDeleteAccount, text: "Supprimer mon compte" }),
      BETA ? h("a", { href: "/", class: "btn full", text: "Revenir à la version stable" }) : null,
      h("span", { class: "small muted center", text: "Gloups " + CFG.version + (BETA ? " · bêta" : "") + " · données hébergées dans l'UE" })));
    appEl.append(dock("famille", S.role !== "lecture"));
  }

  /* ---------- Version bêta : accès réservé ---------- */
  function screenBetaGate() {
    mount(h("main", { class: "screen plain" }, logo("s"),
      h("h1", { class: "title-l", text: "Version bêta" }),
      h("p", { class: "muted", text: S.user ? "Cette version d'essai est réservée à la famille de l'équipe Gloups." : "Connectez-vous d'abord sur gloups.info, puis revenez sur cette page." }),
      h("a", { href: "/", class: "btn primary", text: "Ouvrir Gloups" })));
  }

  /* ---------- Écran : Google Agenda ---------- */
  function screenGcal() {
    if (S.gcal === undefined) { S.gcal = null; loadGcal(); }
    var me = gcalMe(), on = me && me.connected, broken = on && !!me.error;
    var others = S.members.filter(function (m) { return m.user_id !== S.user.id; }).map(function (m) { return S.profiles[m.user_id]; });
    var step = function (n, html) { return h("div", { class: "gc-step" }, h("span", { class: "n", text: String(n) }), h("span", null, html)); };
    var body;
    if (GCAL.busy) body = h("section", { class: "card" }, h("b", { text: "Connexion à Google Agenda..." }), h("span", { class: "small muted", text: "Gloups crée votre agenda et y ajoute les rendez-vous." }));
    else if (!S.gcal) body = h("section", { class: "card" }, h("span", { class: "small muted", text: "Chargement..." }));
    else if (!on || broken) body = h("section", { class: "card gc-intro" },
      h("span", { class: "gc-ic", "aria-hidden": "true" }, icon("cal", 28)),
      h("h2", { class: "title-m", text: broken ? "Google Agenda est à reconnecter" : "Vos rendez-vous dans Google Agenda" }),
      h("p", { class: "small muted", text: broken ? "L'accès a été retiré côté Google. Reconnectez-le pour reprendre la synchronisation." : "Pédiatre, vaccins, sage-femme : notés une fois dans Gloups, ils s'ajoutent automatiquement à votre agenda." }),
      step(1, ["Gloups crée un agenda ", h("b", { text: "« Gloups · " + S.family.name + " »" }), " dans votre compte Google."]),
      step(2, ["Chaque rendez-vous ajouté, déplacé ou annulé, par vous ou " + (others.length ? others.join(", ") : "un autre membre") + ", y est reporté ", h("b", { text: "immédiatement" }), "."]),
      step(3, ["Gloups n'a accès qu'à cet agenda : ", h("b", { text: "vos autres agendas restent privés" }), "."]),
      h("button", { class: "btn primary full", onclick: gcalConnect, text: broken ? "Reconnecter mon Google Agenda" : "Connecter mon Google Agenda" }),
      h("p", { class: "small muted center" }, "Chaque membre connecte son propre agenda. iPhone ou Outlook ? ", h("a", { href: "#/reglages", text: "Utiliser un lien d'abonnement" })));
    else {
      var upcoming = (S.appts || []).filter(function (a) { return new Date(a.starts_at) > Date.now(); }).length;
      body = [
        h("section", { class: "card" },
          h("b", { class: "gc-ok" }, h("i", { class: "gc-dot" }), "Connecté"),
          h("span", null, "Agenda ", h("b", { text: "« Gloups · " + S.family.name + " »" }), " dans votre compte Google."),
          h("div", { class: "kpis" },
            h("div", { class: "kpi" }, h("b", { text: String(upcoming) }), h("span", { text: "rendez-vous à venir" })),
            h("div", { class: "kpi" }, h("b", { text: me.last_sync_at ? agoSeen(me.last_sync_at).replace("il y a ", "") : "-" }), h("span", { text: "dernière mise à jour" }))),
          h("a", { class: "btn full", href: "https://calendar.google.com/calendar/r", target: "_blank", rel: "noopener", text: "Ouvrir Google Agenda" }),
          h("button", { class: "btn ghost full", onclick: async function (ev) {
            var b = ev.currentTarget; b.disabled = true; b.textContent = "Synchronisation...";
            var res = await gcalCall({ action: "resync" });
            b.disabled = false; b.textContent = "Tout resynchroniser";
            toast(res.error ? "La synchronisation a échoué. Réessayez." : "Google Agenda est à jour", { error: !!res.error });
            loadGcal();
          }, text: "Tout resynchroniser" })),
        h("section", { class: "card" }, h("b", { class: "title-m", text: "Dans la famille" }),
          S.members.map(function (m) {
            var g = gcalMembers().find(function (x) { return x.user_id === m.user_id; }) || {};
            var st = g.connected ? (g.error ? "À reconnecter" : "Connecté") : "Pas encore connecté";
            return h("div", { class: "member" }, memberAvatar(m), h("span", { class: "grow", text: S.profiles[m.user_id] + (m.user_id === S.user.id ? " (vous)" : "") }), h("span", { class: "small " + (g.connected && !g.error ? "gc-ok" : "muted"), text: st }));
          }),
          h("span", { class: "small muted", text: "Chacun connecte son agenda depuis son téléphone, dans Famille." })),
        armBtn("Déconnecter Google Agenda", "Confirmer : ne plus synchroniser", async function (b) {
          b.disabled = true;
          var res = await gcalCall({ action: "disconnect" });
          b.disabled = false;
          if (res.error) { toast("La déconnexion a échoué. Réessayez.", { error: true }); return; }
          toast("Google Agenda déconnecté. L'agenda « Gloups » reste dans votre compte, vous pouvez le supprimer depuis Google.");
          loadGcal();
        })];
    }
    mount(h("main", { class: "screen" },
      h("a", { href: "#/famille", class: "small", text: "‹ Famille" }),
      h("h1", { class: "title-l", text: "Google Agenda" }), body));
    appEl.append(dock("famille", S.role !== "lecture"));
  }
  async function addChild(vals) {
    var r = await sb.from("children").insert({ family_id: S.family.id, first_name: vals.child, birth_date: vals.born ? vals.date : null, due_date: vals.born ? null : vals.date, color: vals.color }).select().single();
    if (r.error) { toast(errMsg(r.error), { error: true }); return; }
    closeSheet(); lsSet("gloups.child", r.data.id); await boot(true);
  }

  /* ---------- Écran : installation ---------- */
  function detectBrowser() {
    var ua = navigator.userAgent;
    var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (ios) return /CriOS/.test(ua) ? "chrome" : /FxiOS|EdgiOS/.test(ua) ? "other" : "safari";
    if (/Android/.test(ua)) return "android";
    return "desktop";
  }
  // Ouverture de l'app : jour, appareil, app installée (une fois par ouverture, au plus toutes les 30 min)
  var lastPing = 0;
  function ping() {
    lastPing = Date.now();
    var ua = navigator.userAgent, plat = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "ios" : /Android/.test(ua) ? "android" : "ordinateur";
    sb.rpc("api_v1_ping", { p_platform: plat, p_standalone: isStandalone(), p_version: ((window.GLOUPS_CONFIG && GLOUPS_CONFIG.version) || "") + (NATIVE.isNative ? "-app" : "") }).then(function () {}, function () {});
  }
  // Compteurs d'usage (écrans vus, boutons utilisés) : jamais de contenu ; détail par compte
  var USE = {};
  function track(kind, name) { var k = kind + ":" + name; USE[k] = (USE[k] || 0) + 1; }
  function flushUsage() {
    var keys = Object.keys(USE); if (!keys.length || !S.user) return;
    var batch = USE; USE = {};
    sb.rpc("api_v1_track", { p_counts: batch }).then(function (r) { if (r.error) Object.keys(batch).forEach(function (k) { USE[k] = (USE[k] || 0) + batch[k]; }); }, function () {});
  }
  setInterval(flushUsage, 60000);

  /* ---------- Écran : tableau de bord administrateur (v0.11.0 : inscrits, cibles, usage, global) ---------- */
  var ADM = { data: null, people: null, at: 0, loading: false, err: null, tab: "inscrits", filter: "tous" };
  var TYPE_NAME = { "feed.breast": "Tétées", "feed.bottle": "Biberons", "feed.pump": "Tire-lait", sleep: "Sommeils", diaper: "Couches", cry: "Pleurs", bath: "Bains", note: "Notes" };
  var SRC_NAME = { ig: "Instagram", instagram: "Instagram", flyer: "Flyer", qr: "QR code", sms: "SMS", fb: "Facebook", invitation: "Invitation" };
  var STAGE_NAME = { a_naitre: "à naître", m0_1: "0 à 1 mois", m1_3: "1 à 3 mois", m3_6: "3 à 6 mois", m6_plus: "6 mois et plus" };
  var ROLE_NAME = { parent: "Parent", proche: "Proche", lecture: "Lecture seule" };
  var FEATS = [
    ["Bouton + et minuteur", function (f) { return f.some(function (x) { return /^(fab|log):/.test(x) && !/^fab:apres_/.test(x); }); }],
    ["Noter après coup", function (f) { return f.some(function (x) { return /^fab:apres_/.test(x); }); }],
    ["Tendances", function (f) { return f.indexOf("screen:tendances") >= 0; }],
    ["Journal semaine ou mois", function (f) { return f.indexOf("screen:journal_semaine") >= 0 || f.indexOf("screen:journal_mois") >= 0; }],
    ["Sons et berceuses", function (f) { return f.some(function (x) { return /^action:son_/.test(x); }); }],
    ["Visite guidée finie", function (f) { return f.indexOf("action:visite_terminee") >= 0; }],
    ["Saisie pour tous (jumeaux)", function (f) { return f.indexOf("action:pour_tous") >= 0; }],
    ["Invitation envoyée", function (f, p) { return p.invitations > 0; }]
  ];
  async function loadAdmin() {
    ADM.loading = true; ADM.err = null;
    var rs = await Promise.all([sb.rpc("api_admin_stats"), sb.rpc("api_admin_people")]);
    ADM.loading = false;
    if (rs[0].error || rs[1].error) ADM.err = errMsg(rs[0].error || rs[1].error);
    else { ADM.data = rs[0].data; ADM.people = rs[1].data; ADM.at = Date.now(); }
    if (location.hash === "#/admin") screenAdmin();
  }
  function personName(p) { return (p.first_name || "Sans prénom") + (p.initial ? " " + p.initial + "." : ""); }
  function personStatus(p) {
    var since = p.last_at ? (Date.now() - new Date(p.last_at)) / 864e5 : null;
    if ((Date.now() - new Date(p.created_at)) / 864e5 < 3) return { k: "nouveaux", t: "Nouveau", c: "#4A4190" };
    if (since == null || since >= 7) return { k: "relancer", t: "À relancer", c: "#A3341F" };
    if (since >= 3) return { k: "ralentit", t: "Ralentit", c: "#8A5212" };
    return { k: "actifs", t: "Actif", c: "#1F5C4F" };
  }
  function agoSeen(d) {
    if (!d) return "jamais ouvert";
    var m = Math.round((Date.now() - new Date(d)) / 60000);
    if (m < 60) return "il y a " + Math.max(1, m) + " min";
    if (m < 1440) return "il y a " + Math.round(m / 60) + " h";
    var j = Math.round(m / 1440); return j === 1 ? "hier" : "il y a " + j + " j";
  }
  function dShort(d) { return d ? new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "-"; }
  function srcName(p) { return p.source ? (SRC_NAME[p.source] || p.source) : "source inconnue"; }
  function devName(p) { return ({ ios: "iPhone", android: "Android", ordinateur: "ordinateur" })[p.platform] || "appareil inconnu"; }
  function hbarRows(rows, color) {
    var mx = Math.max(1, Math.max.apply(null, rows.map(function (r) { return r[1]; })));
    return rows.map(function (r) {
      return h("div", { class: "hbar w" }, h("span", { class: "l", text: r[0] }), h("span", { class: "t" }, h("span", { vars: { width: (r[1] / mx * 100) + "%", background: r[2] || color } })), h("b", { text: String(r[1]) }));
    });
  }
  function tally(list, fn) { var o = {}; list.forEach(function (p) { var k = fn(p); if (k != null) o[k] = (o[k] || 0) + 1; }); return o; }
  function adminPeople(P) {
    var count = function (k) { return k === "tous" ? P.length : P.filter(function (p) { return personStatus(p).k === k; }).length; };
    var chips = h("div", { class: "adm-chips" }, [["tous", "Tous"], ["actifs", "Actifs"], ["ralentit", "Ralentissent"], ["relancer", "À relancer"], ["nouveaux", "Nouveaux"]].map(function (c) {
      return h("button", { type: "button", "aria-pressed": ADM.filter === c[0] ? "true" : "false", onclick: function () { ADM.filter = c[0]; screenAdmin(); }, text: c[1] + " · " + count(c[0]) });
    }));
    var list = P.filter(function (p) { return ADM.filter === "tous" || personStatus(p).k === ADM.filter; });
    return [chips].concat(list.length ? list.map(function (p) {
      var st = personStatus(p), mx = Math.max(1, Math.max.apply(null, p.opens14 || [0]));
      var role = p.role ? ROLE_NAME[p.role] + (p.founder ? " · a créé la famille" : p.invited_by ? " · invité par " + p.invited_by : "") : "Sans famille";
      var meta = "Inscrit le " + dShort(p.created_at) + " · " + srcName(p) + " · " + devName(p) + (p.installed ? ", installée" : "") + (p.stage ? " · bébé " + STAGE_NAME[p.stage] : "");
      return h("button", { type: "button", class: "adm-person", onclick: function () { sheetPerson(p); } },
        h("span", { class: "adm-av", text: ((p.first_name || "?")[0] + (p.initial || "")).toUpperCase() }),
        h("span", { class: "adm-pt" },
          h("span", { class: "row between" }, h("b", { text: personName(p) + (p.me ? " (vous)" : "") }), h("span", { class: "adm-st", vars: { color: st.c }, text: st.t })),
          h("span", { class: "small", text: role }),
          h("span", { class: "small muted", text: meta }),
          h("span", { class: "row between" },
            h("span", { class: "adm-mini", "aria-hidden": "true" }, (p.opens14 || []).map(function (v) { return h("i", { vars: { height: (v ? 4 + v / mx * 14 : 2) + "px", background: v ? "#2B7262" : "var(--line)" } }); })),
            h("span", { class: "small muted", text: agoSeen(p.last_at) }))));
    }) : [h("p", { class: "small muted", text: "Personne dans ce filtre." })]);
  }
  function adminTargets(P) {
    var card = function (t, s) { return h("section", { class: "card" }, h("div", null, h("b", { text: t }), h("div", { class: "small muted", text: s })), Array.prototype.slice.call(arguments, 2)); };
    var src = tally(P, function (p) { return p.source ? srcName(p) : "Inconnue"; });
    var who = tally(P, function (p) { return !p.role ? "Sans famille" : p.role === "parent" ? (p.founder ? "Parent fondateur" : "Parent invité") : ROLE_NAME[p.role]; });
    var fams = {}; P.forEach(function (p) { if (p.family_no && p.stage) fams[p.family_no] = p.stage; });
    var stage = tally(Object.keys(fams), function (k) { return STAGE_NAME[fams[k]]; });
    var dev = tally(P.filter(function (p) { return p.platform; }), function (p) { return ({ ios: "iPhone", android: "Android", ordinateur: "Ordinateur" })[p.platform]; });
    var rows = function (o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).map(function (k) { return [k, o[k]]; }); };
    var n = P.length, fam = P.filter(function (p) { return p.role; }).length, first = P.filter(function (p) { return p.events_total > 0; }).length,
      act3 = P.filter(function (p) { return p.days30 >= 3; }).length, inst = P.filter(function (p) { return p.installed; }).length;
    var funnel = [["Inscrits", n], ["Famille créée ou rejointe", fam], ["Première saisie", first], ["Actifs 3 jours ou plus", act3], ["App installée", inst]];
    return [
      card("D'où viennent-ils", "Source à l'inscription", hbarRows(rows(src), "#E9A35B"),
        h("span", { class: "small muted", text: "Liens à utiliser : gloups.info/?src=ig (Instagram), ?src=flyer, ?src=sms." })),
      card("Qui sont-ils", "Rôle dans la famille", hbarRows(rows(who), "#2B7262")),
      card("Âge du bébé", "À la création de la famille", hbarRows(rows(stage), "#8E84D6")),
      card("Appareil", "Dernière ouverture · " + inst + " app installée" + (inst > 1 ? "s" : ""), hbarRows(rows(dev), "#5B655D")),
      card("Du lien à l'usage", "Où les inscrits décrochent", h("div", { class: "adm-funnel" }, funnel.map(function (f) {
        return h("div", null, h("span", { class: "f", vars: { width: (n ? f[1] / n * 100 : 0) + "%" } }), h("span", { class: "row between" }, h("span", { text: f[0] }), h("b", { text: String(f[1]) })));
      })))
    ];
  }
  // Effet de la pop-up « Gloups est arrivé sur l'App Store », personne par personne (30 derniers jours)
  function adminPopup(P) {
    var did = function (p, re) { return (p.features || []).some(function (x) { return re.test(x); }); };
    var seen = P.filter(function (p) { return did(p, /^action:appstore_popup_vue$/); });
    var steps = [
      { k: "Connecté dans l'app", c: "#1F5C4F", t: function (p) { return did(p, /^action:connexion_(google|apple)_app$/); } },
      { k: "App Store touché", c: "#4A4190", t: function (p) { return did(p, /^action:appstore_popup$/); } },
      { k: "Plus tard", c: "#8A5212", t: function (p) { return did(p, /^action:appstore_popup_plus_tard$/); } },
      { k: "Vue, sans réponse", c: "#5B655D", t: function () { return true; } }
    ];
    var last = function (p) { return steps.filter(function (s) { return s.t(p); })[0]; };
    var n = function (i) { return seen.filter(steps[i].t).length; };
    return h("section", { class: "card adm-popup" },
      h("div", null, h("b", { text: "Pop-up App Store" }), h("div", { class: "small muted", text: "Utilisateurs du site sur iPhone, 30 derniers jours" })),
      seen.length ? [
        hbarRows([["Pop-up vue", seen.length, "#5B655D"], ["App Store touché", n(1), "#4A4190"], ["Connecté dans l'app", n(0), "#1F5C4F"], ["Plus tard", n(2), "#E9A35B"]]),
        h("div", { class: "stack", vars: { gap: "0" } }, seen.map(function (p) {
          var s = last(p);
          return h("button", { type: "button", class: "adm-poprow", onclick: function () { sheetPerson(p); } }, h("b", { text: personName(p) }), h("span", { class: "adm-st", vars: { color: s.c }, text: s.k }));
        }))
      ] : h("span", { class: "small muted", text: "Personne n'a encore vu la pop-up." }),
      h("span", { class: "small muted", text: "Apple ne dit pas qui télécharge : la première connexion dans l'app sert de preuve." }));
  }
  function adminUsage(P, d, hours) {
    var tracked = P.filter(function (p) { return p.tracked && p.days30 > 0; });
    var feats = FEATS.map(function (f) { var k = tracked.filter(function (p) { return f[1](p.features || [], p); }).length; return [f[0], k]; });
    var bt = { repas: 0, couches: 0, sommeil: 0, pleurs: 0, autres: 0 }; P.forEach(function (p) { Object.keys(bt).forEach(function (k) { bt[k] += (p.by_type || {})[k] || 0; }); });
    var mxh = Math.max(1, Math.max.apply(null, hours || [0]));
    return [
      adminPopup(P),
      h("section", { class: "card" }, h("div", null, h("b", { text: "Fonctions utilisées" }), h("div", { class: "small muted", text: "Comptes suivis actifs sur 30 jours : " + tracked.length })),
        tracked.length ? feats.map(function (f) {
          var pc = Math.round(f[1] / tracked.length * 100);
          return h("div", { class: "hbar w" }, h("span", { class: "l", text: f[0] }), h("span", { class: "t" }, h("span", { vars: { width: pc + "%", background: "#4A4190" } })), h("b", { text: pc + " %" }));
        }) : h("span", { class: "small muted", text: "Aucun compte actif sur 30 jours." })),
      h("section", { class: "card" }, h("div", null, h("b", { text: "Saisies par type" }), h("div", { class: "small muted", text: "30 derniers jours, toutes familles" })),
        hbarRows([["Repas", bt.repas, "#E9A35B"], ["Couches", bt.couches, "#5FA88F"], ["Sommeil", bt.sommeil, "#8E84D6"], ["Pleurs", bt.pleurs, "#C98585"], ["Autres", bt.autres, "#5B655D"]])),
      h("section", { class: "card" }, h("div", null, h("b", { text: "Heures de saisie" }), h("div", { class: "small muted", text: "7 derniers jours, toutes familles" })),
        h("div", { class: "adm-hours", "aria-hidden": "true" }, (hours || []).map(function (v) { return h("i", { vars: { height: Math.max(2, v / mxh * 64) + "px" } }); })),
        h("div", { class: "row between small muted" }, h("span", { text: "0 h" }), h("span", { text: "6 h" }), h("span", { text: "12 h" }), h("span", { text: "18 h" }), h("span", { text: "24 h" })))
    ];
  }
  function sheetPerson(p) {
    var st = personStatus(p);
    var fact = function (k, v) { return h("div", { class: "adm-fact" }, h("span", { class: "muted", text: k }), h("b", { text: v })); };
    var col = ["var(--line)", "#CFE5DB", "#7FBFA8", "#2B7262"];
    var days = p.days || [], mx = Math.max(1, Math.max.apply(null, days.concat([0])));
    var bt = p.by_type || {}, f = p.features;
    var steps = [["Inscription" + (p.source ? " via " + srcName(p) : ""), p.created_at], [p.founder ? "Famille créée" : "Famille rejointe", p.role ? p.joined_at : null], ["Première saisie", p.first_event_at], ["App installée", p.installed_day]].filter(function (s) { return s[1]; });
    openSheet(personName(p), h("div", { class: "stack" },
      h("div", { class: "row" }, h("span", { class: "adm-av l", text: ((p.first_name || "?")[0] + (p.initial || "")).toUpperCase() }),
        h("div", { class: "grow" }, h("span", { class: "small muted", text: (p.role ? ROLE_NAME[p.role] + (p.founder ? " · a créé la famille" : "") + " · famille n° " + p.family_no : "Sans famille") })),
        h("span", { class: "adm-st", vars: { color: st.c }, text: st.t })),
      h("section", { class: "card" },
        fact("Inscription", dShort(p.created_at)), fact("Source", p.source ? srcName(p) : "Inconnue"),
        fact("Arrivée", p.founder ? "a créé la famille" : p.invited_by ? "invité par " + p.invited_by : "-"),
        fact("Famille", p.role ? p.family_size + " membre" + (p.family_size > 1 ? "s" : "") + ", " + p.children + " enfant" + (p.children > 1 ? "s" : "") : "-"),
        fact("Âge du bébé", p.stage ? STAGE_NAME[p.stage] : "-"),
        fact("Appareil", devName(p) + (p.installed ? ", app installée" : "")),
        fact("Dernière ouverture", agoSeen(p.last_at))),
      h("section", { class: "card" }, h("div", { class: "row between" }, h("b", { text: "Activité, 30 jours" }), h("span", { class: "small muted", text: p.days30 + " jour" + (p.days30 > 1 ? "s" : "") + " actif" + (p.days30 > 1 ? "s" : "") })),
        h("div", { class: "adm-cal", "aria-hidden": "true" }, days.map(function (v) { return h("i", { vars: { background: col[v ? Math.min(3, 1 + Math.floor(v / mx * 2.99)) : 0] } }); })),
        h("div", { class: "kpis" }, h("div", { class: "kpi" }, h("b", { text: String(p.opens30) }), h("span", { text: "ouvertures" })),
          h("div", { class: "kpi" }, h("b", { text: String(p.events30) }), h("span", { text: "saisies" })),
          h("div", { class: "kpi" }, h("b", { text: p.peak_hour != null ? p.peak_hour + " h" : "-" }), h("span", { text: "heure la plus active" })))),
      h("section", { class: "card" }, h("b", { text: "Ses saisies, 30 jours" }),
        hbarRows([["Repas", bt.repas || 0, "#E9A35B"], ["Couches", bt.couches || 0, "#5FA88F"], ["Sommeil", bt.sommeil || 0, "#8E84D6"], ["Pleurs", bt.pleurs || 0, "#C98585"], ["Autres", bt.autres || 0, "#5B655D"]]),
        h("span", { class: "small muted", text: "Nombre de saisies seulement, jamais leur contenu." })),
      h("section", { class: "card" }, h("b", { text: "Fonctions utilisées" }),
        f ? h("div", { class: "adm-chips feats" }, FEATS.map(function (x) { var u = x[1](f, p); return h("span", { class: u ? "on" : null, text: (u ? "✓ " : "· ") + x[0] }); }))
          : h("span", { class: "small muted", text: "Pas encore de données d'usage pour ce compte." })),
      steps.length ? h("section", { class: "card" }, h("b", { text: "Parcours" }), steps.map(function (s) { return h("div", { class: "row between small" }, h("span", { text: s[0] }), h("span", { class: "muted", text: dShort(s[1]) })); })) : null,
      h("p", { class: "small muted", text: "Non visibles : adresse e-mail, nom complet, prénom et date de naissance des enfants, contenu des saisies, santé." })));
  }
  function adminAvis() {
    if (!ADM.avis && !ADM.avisLoading) {
      ADM.avisLoading = true;
      sb.rpc("api_admin_feedback").then(function (r) { ADM.avisLoading = false; ADM.avis = r.error ? { err: errMsg(r.error) } : r.data; if (location.hash === "#/admin" && ADM.tab === "avis") screenAdmin(); });
    }
    var A = ADM.avis;
    if (!A) return [h("section", { class: "card" }, h("span", { class: "muted", text: "Chargement…" }))];
    if (A.err) return [h("section", { class: "card" }, h("span", { class: "muted", text: A.err }))];
    var it = A.items || [], rated = it.filter(function (x) { return x.rating; });
    var avg = rated.length ? rated.reduce(function (s, x) { return s + x.rating; }, 0) / rated.length : null;
    var tp = {}; it.forEach(function (x) { (x.topics || []).forEach(function (t) { tp[t] = (tp[t] || 0) + 1; }); });
    var TN = {}; AVIS_TOPICS.forEach(function (t) { TN[t[0]] = t[1]; });
    var pr = A.prompts || {};
    return [
      h("section", { class: "card" }, h("div", { class: "kpis" },
        h("div", { class: "kpi" }, h("b", { text: String(it.length) }), h("span", { text: it.length > 1 ? "avis reçus" : "avis reçu" })),
        h("div", { class: "kpi" }, h("b", { text: avg != null ? dec(avg) + " / 5" : "-" }), h("span", { text: "utilité moyenne" }), h("span", { class: "sub", text: rated.length + " notes" })),
        h("div", { class: "kpi" }, h("b", { text: String(pr.later || 0) }), h("span", { text: "« plus tard »" }), h("span", { class: "sub", text: (pr.never || 0) + " « ne plus demander »" })))),
      Object.keys(tp).length ? h("section", { class: "card" }, h("b", { text: "À améliorer en priorité" }),
        hbarRows(Object.keys(tp).sort(function (a, b) { return tp[b] - tp[a]; }).map(function (k) { return [TN[k] || k, tp[k]]; }), "#1F4A3A")) : null
    ].concat(it.length ? it.map(function (x) {
      return h("section", { class: "card avis-item" },
        h("div", { class: "row between" }, h("b", { text: personName(x) + (x.role ? " · " + ROLE_NAME[x.role] : "") }), h("span", { class: "small muted", text: dShort(x.created_at) + " · v" + (x.app_version || "?") })),
        x.rating ? h("span", { class: "small", text: "Utilité : " + x.rating + " / 5" }) : null,
        (x.topics || []).length ? h("div", { class: "adm-chips" }, x.topics.map(function (t) { return h("span", { class: "on", text: TN[t] || t }); })) : null,
        x.message ? h("p", { class: "avis-msg", text: x.message }) : null,
        x.origin === "reglages" ? h("span", { class: "small muted", text: "Envoyé depuis Réglages et aide" }) : null);
    }) : [h("section", { class: "card" }, h("span", { class: "muted", text: "Aucun avis pour l'instant." }))]);
  }
  function screenAdmin() {
    if ((!ADM.data && !ADM.loading && !ADM.err) || (Date.now() - ADM.at > 60000 && !ADM.loading)) loadAdmin();
    var d = ADM.data, pp = ADM.people, P = pp ? pp.people || [] : [];
    var tabs = h("div", { class: "seg adm-tabs", role: "tablist" }, [["inscrits", "Inscrits"], ["cibles", "Cibles"], ["usage", "Usage"], ["avis", "Avis"], ["global", "Global"]].map(function (t) {
      return h("button", { role: "tab", "aria-pressed": ADM.tab === t[0] ? "true" : "false", "aria-selected": ADM.tab === t[0] ? "true" : "false", onclick: function () { ADM.tab = t[0]; screenAdmin(); }, text: t[1] });
    }));
    var body;
    if (!d || !pp) body = h("section", { class: "card" }, h("span", { class: "muted", text: ADM.err || "Chargement…" }));
    else {
      var wk = P.filter(function (p) { return Date.now() - new Date(p.created_at) < 7 * 864e5; }).length;
      var a7 = P.filter(function (p) { return p.last_at && Date.now() - new Date(p.last_at) < 7 * 864e5; }).length;
      var head = h("div", { class: "kpis" },
        h("div", { class: "kpi" }, h("b", { text: String(P.length) }), h("span", { text: "inscrits" }), h("span", { class: "sub", text: "+" + wk + " en 7 j" })),
        h("div", { class: "kpi" }, h("b", { text: String(a7) }), h("span", { text: "actifs 7 j" }), h("span", { class: "sub", text: P.length ? Math.round(a7 / P.length * 100) + " %" : "-" })),
        h("div", { class: "kpi" }, h("b", { text: String(d.families || 0) }), h("span", { text: "familles" }), h("span", { class: "sub", text: d.families ? dec(P.filter(function (p) { return p.role; }).length / d.families) + " pers. / fam." : "-" })));
      var content = ADM.tab === "cibles" ? adminTargets(P) : ADM.tab === "usage" ? adminUsage(P, d, pp.event_hours_7d) : ADM.tab === "avis" ? adminAvis() : ADM.tab === "global" ? adminGlobal(d) : adminPeople(P);
      body = [head, tabs].concat(content, [h("p", { class: "small muted", text: "Jamais affichés : adresse e-mail, nom complet, prénom des enfants, contenu des saisies, données de santé. Mis à jour " + new Date(d.generated_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + "." })]);
    }
    mount(h("main", { class: "screen" },
      h("a", { href: "#/famille", class: "small", text: "‹ Famille" }),
      h("span", { class: "eyebrow", text: "Administration" }),
      h("div", { class: "row between" }, h("h1", { class: "title-l", text: "Tableau de bord" }), h("button", { class: "btn ghost", onclick: function () { ADM.at = 0; ADM.avis = null; loadAdmin(); }, text: "Actualiser" })),
      body));
    appEl.append(dock("famille", S.role === "parent" || S.role === "proche"));
  }
  function adminGlobal(d) {
    var n = function (x) { return (x || 0).toLocaleString("fr-FR"); };
    var kpi = function (v, l, sub) { return h("div", { class: "kpi" }, h("b", { text: v }), h("span", { text: l }), sub ? h("span", { class: "sub", text: sub }) : null); };
      var roles = d.members_by_role || {}, daily = d.daily || [];
      var spark = function (key, color, title) {
        var max = Math.max(1, Math.max.apply(null, daily.map(function (x) { return x[key]; })));
        return h("section", { class: "card" },
          h("div", { class: "row between" }, h("b", { text: title }), h("span", { class: "small muted", text: "30 jours" })),
          h("div", { class: "spark", role: "img", "aria-label": title + " sur 30 jours" }, daily.map(function (x) {
            return h("span", { title: x.day + " : " + x[key], vars: { height: Math.max(2, x[key] / max * 100) + "%", background: x[key] ? color : "var(--line)" } });
          })),
          h("div", { class: "row between small muted" }, h("span", { text: "il y a 30 j" }), h("span", { text: "max " + max }), h("span", { text: "auj." })));
      };
      var hbars = function (obj, names, color) {
        var ks = Object.keys(obj || {}).sort(function (x, y) { return obj[y] - obj[x]; });
        if (!ks.length) return h("span", { class: "small muted", text: "Pas encore de données." });
        var mx = obj[ks[0]] || 1;
        return ks.map(function (k) {
          return h("div", { class: "hbar" }, h("span", { class: "l", text: (names && names[k]) || k.replace(/_/g, " ") }),
            h("span", { class: "t" }, h("span", { vars: { width: (obj[k] / mx * 100) + "%", background: typeof color === "function" ? color(k) : color } })), h("b", { text: n(obj[k]) }));
        });
      };
      var card = function (title, sub) { return h("section", { class: "card" }, h("div", { class: "row between" }, h("b", { text: title }), sub ? h("span", { class: "small muted", text: sub }) : null), Array.prototype.slice.call(arguments, 2)); };
      var pc = d.per_child_day_7d || {}, ret = d.retention_7d || {}, ev = d.events || {}, use = d.usage_30d || {}, inv = d.invitations_30d || {}, hl = d.health_30d || {};
      var AGE = { a_naitre: "à naître", m0_1: "0-1 mois", m1_3: "1-3 mois", m3_6: "3-6 mois", m6_12: "6-12 mois", plus_1an: "1 an et +" };
      var SCREEN = { accueil: "Aujourd'hui", journal_jour: "Journal jour", journal_semaine: "Journal semaine", journal_mois: "Journal mois", tendances: "Tendances", famille: "Famille", bienvenue: "Bienvenue d'un proche", installer: "Installation", admin: "Tableau de bord" };
      var FAB = { repas: "Repas", sommeil: "Sommeil", couche: "Couche", pleurs: "Pleurs", plus: "Plus", g: "Sein gauche", d: "Sein droit", biberon: "Biberon", tirelait: "Tire-lait", pipi: "Pipi", selles: "Selles", deux: "Pipi + selles", bain: "Bain", temp: "Température", poids: "Poids, taille", note: "Note" };
      var fbc = {}; Object.keys(d.families_by_children || {}).forEach(function (k) { fbc[k] = d.families_by_children[k]; });
      var body = [
        card("Inscrits", null, h("div", { class: "kpis" },
            kpi(n(d.families), d.families > 1 ? "familles" : "famille", n(d.families_multi_parent) + " à deux parents"),
            kpi(n(d.children), d.children > 1 ? "enfants" : "enfant", n(d.children_unborn) + " à naître"),
            kpi(n(d.users), d.users > 1 ? "comptes" : "compte", n(roles.parent) + " parents, " + n((roles.proche || 0) + (roles.lecture || 0)) + " proches"))),
        card("Utilisation", null, h("div", { class: "kpis" },
            kpi(n(d.active.d1), "actifs auj.", n(d.opens.d1) + " ouvertures"),
            kpi(n(d.active.d7), "actifs 7 j", n(d.opens.d7) + " ouvertures"),
            kpi(n(d.active.d30), "actifs 30 j", n(d.opens.d30) + " ouvertures")),
          h("div", { class: "kpis" },
            kpi(ret.prev ? Math.round(ret.kept / ret.prev * 100) + " %" : "-", "reviennent", "d'une semaine à l'autre"),
            kpi(n(d.installed), "installées", "sur l'écran d'accueil"),
            kpi(n(ev.d1), "saisies auj.", n(ev.d7) + " sur 7 j"))),
        spark("active", "#1F4A3A", "Personnes actives par jour"),
        spark("opens", "#2B6A8A", "Ouvertures de l'app par jour"),
        spark("events", "#A8661A", "Saisies par jour"),
        spark("new_users", "#5A50A0", "Nouveaux comptes par jour"),
        card("Rythme moyen d'un enfant", "par jour, 7 derniers jours", h("div", { class: "kpis" },
            kpi(pc.feeds != null ? dec(pc.feeds) : "-", "repas"),
            kpi(pc.diapers != null ? dec(pc.diapers) : "-", "couches"),
            kpi(pc.sleep_h != null ? dec(pc.sleep_h) + " h" : "-", "de sommeil noté")),
          h("span", { class: "small muted", text: "Moyenne sur " + n(pc.children) + " enfant(s) ayant au moins une saisie." })),
        card("Saisies par type", "30 jours · " + n(ev.total) + " au total", hbars(d.events_by_type_30d, TYPE_NAME, function (t) { return CAT_COLOR[CAT[t]] || "#5B655D"; }),
          h("span", { class: "small muted", text: n(ev.twin_30d) + " notées pour plusieurs enfants d'un coup, " + n(ev.by_shortcut_30d) + " par raccourci, " + n(ev.deleted_30d) + " supprimées." })),
        card("Familles", null, h("span", { class: "small muted", text: "Nombre d'enfants par famille" }), hbars(fbc, { "1": "1 enfant", "2": "2 enfants", "3": "3 enfants" }, "#2B7262"),
          h("span", { class: "small muted", text: n(d.families_twins_mode) + " en mode jumeaux ou multiples." }),
          h("span", { class: "small muted", text: "Âge des enfants" }), hbars(d.children_age, AGE, "#A8661A")),
        card("Écrans consultés", "30 jours", hbars(use.screen, SCREEN, "#1F4A3A")),
        card("Bouton +", "30 jours", hbars(use.fab, FAB, "#A8661A")),
        card("Actions", "30 jours", hbars(use.action, null, "#5A50A0")),
        card("Appareils", "30 derniers jours", hbars(d.platforms, { ios: "iPhone", android: "Android", ordinateur: "Ordinateur" }, "#2B6A8A"),
          h("span", { class: "small muted", text: "Versions utilisées" }), hbars(d.versions, null, "#5B655D")),
        card("Autres", null, h("div", { class: "kpis" },
            kpi(n(inv.created), "invitations", n(inv.used) + " utilisées, 30 j"),
            kpi(n(hl.appointments_upcoming), "rendez-vous", "à venir"),
            kpi(n(d.calendar_feeds), "agendas", "synchronisés")),
          h("div", { class: "kpis" }, kpi(n(hl.measurements), "mesures", "poids, taille, temp., 30 j"))),
        h("p", { class: "small muted", text: "Uniquement des comptes agrégés : aucun prénom, aucune saisie, aucune donnée de santé n'est lisible ici. Mis à jour " + new Date(d.generated_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + "." })
      ];
    return body.slice(0, -1);
  }

  function screenInstall(choice) {
    var b = choice || detectBrowser();
    var ia = !isStandalone() && inApp();
    var names = { safari: "iPhone · Safari", chrome: "iPhone · Chrome", other: "iPhone · autre navigateur", android: "Android", desktop: "Ordinateur" };
    var steps = {
      safari: [["Touchez ••• en bas à droite, puis Partager", "iOS 18 ou avant : l'icône Partager, en bas."], ["Choisissez « Sur l'écran d'accueil »", "Faites défiler la liste si besoin."], ["Laissez l'option app web activée, puis Ajouter", "L'icône Gloups apparaît avec vos apps."]],
      chrome: [["Touchez Partager, en haut à droite", "Barre masquée ? Faites glisser la page vers le bas."], ["Choisissez « Sur l'écran d'accueil »", "Faites défiler la liste si besoin."], ["Touchez Ajouter", "L'icône Gloups apparaît avec vos apps."]],
      other: [["Ouvrez cette page dans Safari", "Copiez l'adresse, puis collez-la dans Safari."], ["Suivez le guide Safari", "Partager, puis « Sur l'écran d'accueil »."]],
      desktop: [["Ouvrez Gloups sur votre téléphone", "Adresse : " + location.origin + location.pathname], ["Connectez-vous avec le même compte Google", "Votre famille s'affiche directement."]]
    };
    var seg = h("div", { class: "seg" }, [["safari", "Safari"], ["chrome", "Chrome"], ["android", "Android"]].map(function (o) {
      return h("button", { "aria-pressed": b === o[0] ? "true" : "false", onclick: function () { screenInstall(o[0]); }, text: o[1] });
    }));
    var content;
    if (ia) content = h("div", { class: "stack" },
      h("div", { class: "card" },
        h("b", { text: (INAPP_NAMES[ia] || "Cette app") + " ne permet pas d'installer Gloups." }),
        h("span", { class: "small", text: "Ouvrez cette page dans votre navigateur, puis reconnectez-vous avec le même compte : vous retrouvez votre famille et l'installation prend 30 secondes." })),
      inAppArrowIf(), inAppGuide(ia));
    else if (isStandalone()) content = h("div", { class: "card ok" }, h("b", { text: "Gloups est installé sur cet appareil." }), h("span", { class: "small", text: "Vous l'utilisez déjà depuis l'icône." }));
    else if (b === "android") content = h("div", { class: "card" },
      h("p", { text: "Sur Android, Chrome propose l'installation directement." }),
      h("button", { class: "btn primary full", onclick: async function () {
        if (!S.deferredInstall) { toast("Menu ⋮ puis « Ajouter à l'écran d'accueil »."); return; }
        S.deferredInstall.prompt(); await S.deferredInstall.userChoice; S.deferredInstall = null;
      }, text: "Installer Gloups" }),
      h("span", { class: "small muted", text: "Si rien ne s'affiche : menu ⋮ puis « Ajouter à l'écran d'accueil »." }));
    else if (b === "safari") content = safariGuide();
    var asCard = !isStandalone() && wantsAppStore() && b !== "android" ? h("div", { class: "card as-card" },
      h("b", { text: b === "desktop" ? "Sur iPhone : l'app Gloups" : "Le plus simple : l'app iPhone" }),
      h("span", { class: "small", text: "Gratuite sur l'App Store, avec le même compte et la même famille." }),
      appStoreBadge("installer")) : null;
    if (asCard && ia && isIOS()) content = null;
    else content = h("ol", { class: "steps" }, steps[b].map(function (s, i) { return h("li", null, h("span", { class: "n", text: i + 1 }), h("span", { class: "t" }, h("b", { text: s[0] }), h("span", { text: s[1] }))); }));
    mount(h("main", { class: "screen plain" },
      h("a", { href: "#/", class: "row small", vars: { "text-decoration": "none", "font-weight": "650" } }, icon("back", 18), "Retour"),
      h("div", { class: "row" }, logo(), h("h1", { class: "title-l", text: "Mettez Gloups sur l'écran d'accueil" })),
      h("p", { class: "muted", text: "Une seule fois, 30 secondes. Ensuite Gloups s'ouvre en plein écran, déjà connecté." }),
      asCard, asCard && content ? h("span", { class: "eyebrow", text: "Ou en version web" }) : null,
      h("span", { class: "small muted", text: "Détecté : " + (ia ? "navigateur intégré à " + (INAPP_NAMES[ia] || "une app") : names[b]) }), ia ? null : seg, content,
      S.family ? h("div", { class: "card ok small", text: "Votre famille est déjà enregistrée : depuis l'icône, vous retrouvez tout." }) : null,
      h("button", { class: "btn ghost", onclick: function () { lsSet("gloups.installHidden", "1"); location.hash = "#/"; }, text: "Plus tard, continuer dans le navigateur" })));
  }
  // Guide Safari en images : chaque étape montre le bouton exact à toucher
  function safariGuide() {
    var step = function (n, title, help, mock) { return h("li", { class: "gstep" }, h("span", { class: "n", text: n }), h("div", { class: "gt" }, h("b", { text: title }), help ? h("span", { class: "small muted", text: help }) : null, mock)); };
    var bar = h("div", { class: "mock-bar" }, h("span", { class: "mock-url", text: location.host }), h("span", { class: "mock-dots", "aria-label": "bouton •••" }, icon("dots", 20)));
    var menu = h("div", { class: "mock-menu" }, h("span", { class: "mock-row hl" }, icon("share", 18), "Partager"));
    var sheet = h("div", { class: "mock-menu" }, h("span", { class: "mock-row" }, icon("note", 18), "Ajouter un signet"), h("span", { class: "mock-row hl" }, icon("addsq", 18), "Sur l'écran d'accueil"));
    var add = h("div", { class: "mock-add" },
      h("div", { class: "mock-addtop" }, h("span", { class: "muted", text: "Annuler" }), h("b", { text: "Ajouter", class: "mock-pulse" })),
      h("div", { class: "mock-row" }, h("span", { text: "Ouvrir comme app web" }), h("span", { class: "mock-switch" })));
    return h("div", { class: "stack safari-guide" },
      h("ol", { class: "steps guide" },
        step(1, "Touchez le bouton ••• de la barre d'adresse", "En bas de l'écran, à droite de l'adresse.", bar),
        step(2, "Touchez Partager", null, menu),
        step(3, "Descendez et touchez « Sur l'écran d'accueil »", "Faites défiler la liste si besoin.", sheet),
        step(4, "Laissez « Ouvrir comme app web » activé, puis Ajouter", "L'icône Gloups apparaît avec vos apps.", add)),
      h("span", { class: "small muted", text: "Sur un iPhone plus ancien (iOS 18 ou avant) : touchez directement l'icône Partager en bas de l'écran, puis reprenez à l'étape 3." }),
      h("div", { class: "point-down", "aria-hidden": "true" }, h("span", { text: "Le bouton ••• est en bas" }), icon("back", 20)));
  }
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); S.deferredInstall = e; });

  /* ---------- Navigation ---------- */
  /* ---------- Web app sur iPhone : inviter vers l'app de l'App Store (v0.21.2) ----------
     Pour les parents déjà connectés sur gloups.info (icône installée ou Safari). Jamais dans l'app, sur Android ou en bêta.
     Le site ne propose que Google : le compte à reprendre dans l'app est donc toujours le compte Google. */
  var ASI = { shown: false, KEY: "gloups.asInvite", DAYS: 7, MAX: 3 };
  function asInviteState() { try { return JSON.parse(lsGet(ASI.KEY)) || {}; } catch (e) { return {}; } }
  function asInviteEligible() {
    if (ASI.shown || NATIVE.isNative || BETA || inApp()) return false;
    // iPhone sous iOS 17 ou plus : en dessous, le widget et ses boutons n'existent pas
    var m = /iPhone OS (\d+)_/.exec(navigator.userAgent);
    if (!m || +m[1] < 17) return false;
    if (!S.user || !S.family || !S.events.length) return false;
    var st = asInviteState();
    return !st.done && (st.n || 0) < ASI.MAX && !(st.at && Date.now() - st.at < ASI.DAYS * 864e5);
  }
  function asInviteSoon() {
    if (!asInviteEligible()) return;
    setTimeout(function () {
      // Jamais par-dessus un geste, une fiche ou la visite guidée : ce sera pour la prochaine ouverture
      if (!asInviteEligible() || document.hidden || TOUR.on || !lsGet(tourKey()) || sheetRoot.firstChild || fab.level || location.hash.replace(/^#\/?/, "")) return;
      showAsInvite();
    }, 1600 + openingLeft());
  }
  function showAsInvite() {
    ASI.shown = true;
    var st = asInviteState();
    lsSet(ASI.KEY, JSON.stringify({ n: (st.n || 0) + 1, at: Date.now() }));
    track("action", "appstore_popup_vue");
    var badge = appStoreBadge("popup", true);
    badge.addEventListener("click", function () { lsSet(ASI.KEY, JSON.stringify({ done: true })); setTimeout(closeSheet, 400); });
    var later = function () { track("action", "appstore_popup_plus_tard"); closeSheet(); };
    clearTimeout(toastTimer); toastRoot.replaceChildren();
    var card = h("section", { class: "asi", role: "dialog", "aria-modal": "true", "aria-labelledby": "asi-t" },
      h("div", { class: "asi-hero" }, h("img", { class: "asi-icon", src: "icons/icon.svg", alt: "", width: 92, height: 92, draggable: "false" })),
      h("div", { class: "asi-body" },
        h("h2", { id: "asi-t", class: "asi-title", text: "Gloups est arrivé sur l'App\u00a0Store" }),
        h("p", { class: "asi-lead", text: "Pour profiter des nouveautés et de la meilleure expérience, nous vous invitons à télécharger l'application." }),
        h("div", { class: "asi-keep" },
          h("p", null, "Connectez-vous avec ", h("b", { text: "le même compte Google" }), " qu'ici."),
          h("p", { text: "Vous y retrouverez toutes vos saisies." })),
        badge,
        h("p", { class: "asi-note", text: "Se connecter avec Apple peut créer un nouveau compte, vide." }),
        h("button", { class: "btn ghost full", type: "button", onclick: later, text: "Plus tard" })));
    var bd = h("div", { class: "backdrop asi-bd", onclick: function (e) { if (e.target === bd) later(); } }, card);
    fill(sheetRoot, bd);
    document.documentElement.classList.add("sheet-open");
  }

  /* ---------- Visite de bienvenue (v2) ----------
     On apprend en faisant : la première saisie est vraie, avec les vrais boutons. Quatre parcours :
     « premier » (carnet vide), « connait » (proche invité, ou visite revue depuis les réglages), « naissance » (bébé à naître), « lecture ».
     Elle ne s'ouvre seule que pour un compte créé après TOUR_SINCE, une seule fois, sur un seul appareil (voir tourAuto). */
  var TOUR_SINCE = "2027-01-02T00:00:00Z";   // à régler sur la date de mise en ligne
  var TOUR = { on: false, i: 0, steps: [], root: null, timer: null };
  function tourKey() { return "gloups.tour." + (S.user ? S.user.id : ""); }
  function tourNew() { return !!S.user && new Date(S.user.created_at || 0).getTime() >= new Date(TOUR_SINCE).getTime(); }
  // Comptes d'avant, visite déjà vue ici ou sur un autre appareil, ou compte qui a déjà noté quelque chose : jamais
  function tourAuto() {
    if (lsGet(tourKey())) return false;
    var seen = (S.user.user_metadata || {}).tour_seen, wrote = S.events.some(function (e) { return e.created_by === S.user.id; });
    if (tourNew() && !seen && !wrote) return true;
    lsSet(tourKey(), "1");
    return false;
  }
  // Notée dès l'ouverture, sur l'appareil et sur le compte : quitter l'app au milieu ne la fait pas revenir
  function tourMark() {
    lsSet(tourKey(), "1");
    if ((S.user.user_metadata || {}).tour_seen) return;
    sb.auth.updateUser({ data: { tour_seen: new Date().toISOString() } }).then(function (r) { if (r.data && r.data.user) S.user = r.data.user; }, function () {});
  }
  function tourEl(sel) { return sel ? (typeof sel === "function" ? sel() : document.querySelector(sel)) : null; }
  function tourMine() { return S.events.filter(function (e) { return e.type !== "obs" && !TOUR.base[e.id]; })[0] || null; }
  // « de Léo », « d'Auguste », « d'Yves »
  function tourDe(n) { return /^([aeiouàâäéèêëîïôöùûü]|y[^aeiouàâäéèêëîïôöùûü])/i.test(n) ? "d'" + n : "de " + n; }
  function tourSteps(mode) {
    var c = S.child ? S.child.first_name : "bébé", names = S.children.length > 1 ? S.children.map(function (x) { return x.first_name; }).join(", ").replace(/, ([^,]*)$/, " et $1") : c, parent = S.role === "parent", alone = S.members.filter(function (m) { return m.role === "parent"; }).length < 2;
    var corriger = { id: "corriger", sel: function () { var e = tourMine(); return (e && !e.ended_at && document.querySelector('.pill[data-id="' + e.id + '"]')) || document.querySelector(".jl .swipe"); },
      say: function () {
        var e = tourMine(), live = e && !e.ended_at, sleep = live && e.type === "sleep";
        if (live) return { title: "C'est parti, le temps tourne", body: "Vous pouvez fermer Gloups, il continue de compter. Touchez «\u00a0" + (sleep ? "Réveil" : "Terminer") + "\u00a0» quand " + (sleep ? c + " se réveille." : "la tétée est finie."), next: "Compris" };
        return { title: e ? "C'est noté" : "Une erreur ?", body: e ? "Une erreur ? Elle se corrige d'un geste." : "Elle se corrige d'un geste.", demo: tourGestures(), next: "Compris" };
      } };
    // Les menus, un par un : le vrai onglet en lumière, et un petit dessin de ce qu'on y trouve
    var tab = function (id, title, body, art, go) { return { id: id, sel: '.dock [data-tab="' + id + '"]', go: go || null, say: function () { return { title: title, body: body, demo: art(), next: go ? "Plus tard" : "Suivant" }; } }; };
    var reste = { id: "reste", menu: "plus", say: function () { return { title: "Tout le reste est dans Plus", body: "Touchez +, puis Plus. «\u00a0Note ou signe\u00a0» sert aussi à suivre un reflux, des gaz ou une toux.", next: "Suivant" }; } };
    var accueil = tab("home", "Aujourd'hui", "L'essentiel d'un coup d'œil : le dernier repas, les couches, et la prochaine sieste. Plus vous notez, plus elle est juste.", tourSieste);
    var journal = tab("journal", "Journal", "Chaque journée, heure par heure. Remontez les jours, ou passez à la semaine et au mois. Vos rendez-vous y sont aussi.", tourJournal);
    var tendances = tab("tendances", "Tendances", "Le rythme " + tourDe(c) + ", son sommeil, ses repas, ses couches et sa croissance, en courbes et jour par jour.", tourTendances);
    var famille = parent && alone
      ? tab("famille", "Famille", "Invitez l'autre parent : ce que l'un note, l'autre le voit aussitôt. Ici aussi\u00a0: Google Agenda et les réglages.", tourPartage, ["Inviter l'autre parent", function () { sheetInvite("parent"); }])
      : tab("famille", "Famille", "Qui suit " + names + ", Google Agenda et les réglages. Vous pourrez y revoir cette visite.", tourPartage);
    var carte = { id: "carte", title: "La nuit, sans ouvrir l'app", body: "Le dernier repas s'affiche sur l'écran verrouillé, avec trois boutons pour noter.", art: tourCarte, go: ["Activer la carte", function () { lsSet("gloups.daycard", "1"); track("action", "carte_jour_on"); nativeSync(); tourNext(); }], next: "Plus tard" };
    var phone = NATIVE.isNative && NATIVE.widget && lsGet("gloups.daycard") !== "1";
    if (mode === "lecture") return [
      { id: "accueil", title: "Bienvenue", body: "Vous suivez " + names + " en direct : chaque repas, sommeil et couche s'affiche ici dès qu'il est noté.", art: tourLogo, go: ["Voir le carnet", tourNext], next: null },
      accueil, journal, tendances, famille];
    if (mode === "naissance") return [
      { id: "accueil", title: "En attendant " + names, body: "Préparons le carnet maintenant. Le jour J, vous n'aurez plus qu'à toucher +.", art: tourLogo, go: ["C'est parti", tourNext], next: "Plus tard", quit: true },
      famille,
      tab("journal", "Journal", "Notez-y les rendez-vous d'avant la naissance. Ensuite, chaque journée s'y lira heure par heure.", tourRdv, ["Noter un rendez-vous", function () { sheetAppt(null); }]),
      tendances,
      phone ? carte : null].filter(Boolean);
    if (mode === "connait") return [
      { id: "accueil", title: "Le carnet " + tourDe(names), body: "Comment noter, puis ce que contient chaque menu. Moins d'une minute.", art: tourLogo, go: ["Montrez-moi", tourNext], next: "Plus tard", quit: true },
      { id: "plus", sel: ".fab", round: true, say: function () { return { title: "Tout se note avec +", body: "Une bulle pour un repas, un sommeil ou une couche. C'était plus tôt ? Restez appuyé sur la bulle pour choisir l'heure.", next: "Suivant" }; } },
      document.querySelector(".jl .swipe") ? corriger : null, reste, accueil, journal, tendances, famille, phone ? carte : null].filter(Boolean);
    return [
      { id: "accueil", title: "Bienvenue dans le carnet " + tourDe(names), body: "Le plus simple pour commencer : noter la dernière chose que " + c + " a faite. Dix secondes, et c'est une vraie saisie.", art: tourLogo, go: ["Noter ensemble", tourNext], next: "Plus tard", quit: true },
      { id: "saisie", live: true }, corriger, reste, accueil, journal, tendances, famille, phone ? carte : null].filter(Boolean);
  }
  function startTour(force) {
    if (TOUR.on || !S.family || !S.child) return;
    if (document.querySelector(".backdrop") || (fab && fab.level)) return;
    if (!force && !tourAuto()) return;
    var born = S.child.birth_date && new Date(S.child.birth_date + "T00:00:00") <= new Date();
    var mode = S.role === "lecture" ? "lecture" : !born ? "naissance" : force || S.events.length ? "connait" : "premier";
    TOUR.base = {}; S.events.forEach(function (e) { TOUR.base[e.id] = 1; });
    TOUR.steps = tourSteps(mode); TOUR.i = 0; TOUR.on = true; TOUR.phase = null;
    TOUR.root = h("div", { class: "tour", role: "dialog", "aria-label": "Visite de Gloups" }, h("div", { class: "tour-spot off" }));
    document.body.appendChild(TOUR.root);
    document.documentElement.classList.add("tour-open");
    tourMark(); tourShow();
    TOUR.timer = setInterval(tourTick, 120);
    window.addEventListener("resize", tourPlace);
    track("action", force ? "visite_relancee" : "visite_debut"); track("action", "visite_parcours_" + mode);
  }
  function endTour(done) {
    if (!TOUR.on) return;
    clearInterval(TOUR.timer); window.removeEventListener("resize", tourPlace);
    if (TOUR.steps[TOUR.i].menu) fabLevel(null);
    var r = TOUR.root; TOUR.on = false; TOUR.root = null;
    document.documentElement.classList.remove("tour-open");
    if (r) { r.classList.add("out"); setTimeout(function () { r.remove(); }, 250); }
    track("action", done ? "visite_terminee" : "visite_passee");
    if (done) toast("C'est prêt. Pour revoir la visite : Famille, puis Réglages et aide.");
  }
  function tourNext() {
    if (!TOUR.on) return;
    if (TOUR.i >= TOUR.steps.length - 1) { endTour(true); return; }
    if (TOUR.steps[TOUR.i].menu) fabLevel(null);
    if (TOUR.steps[TOUR.i].live) { clearTimeout(toastTimer); toastRoot.replaceChildren(); }   // le bandeau cacherait la saisie qu'on montre
    if (TOUR.steps[TOUR.i].id === "corriger") window.scrollTo({ top: 0, behavior: "smooth" });
    TOUR.i++; TOUR.phase = null;
    track("action", "visite_etape_" + TOUR.steps[TOUR.i].id);
    tourShow();
  }
  // Où l'on en est : une barre par étape, sans compter l'accueil
  function tourBars() {
    return h("div", { class: "tour-bars", role: "img", "aria-label": "Étape " + TOUR.i + " sur " + (TOUR.steps.length - 1) }, TOUR.steps.slice(1).map(function (x, j) { return h("i", { class: j < TOUR.i ? "on" : null }); }));
  }
  function tourSet(el) {
    Array.prototype.forEach.call(TOUR.root.querySelectorAll(".tour-tip, .tour-card"), function (e) { e.remove(); });
    if (el) { el.tabIndex = -1; TOUR.root.appendChild(el); el.focus({ preventScroll: true }); }
  }
  function tourShow() {
    var s = TOUR.steps[TOUR.i], spot = TOUR.root.querySelector(".tour-spot");
    TOUR.root.classList.toggle("free", !!s.live);
    if (s.live) { tourLive(); return; }
    if (s.sel && !tourEl(s.sel)) { tourNext(); return; }
    // Le vrai menu « Plus », ouvert pour être montré : rien n'y répond pendant l'explication
    if (s.menu) {
      TOUR.root.classList.remove("dim"); spot.classList.add("off"); fabLevel(s.menu);
      var m = s.say(), mt = tourTip(m, h("button", { class: "btn primary", type: "button", onclick: tourNext, text: m.next }));
      mt.classList.add("tt-high"); mt.classList.toggle("tt-who", twinMode()); tourSet(mt); return;
    }
    if (!s.sel) {
      spot.classList.add("off"); TOUR.root.classList.add("dim");
      tourSet(h("div", { class: "tour-card" }, TOUR.i ? tourBars() : null, s.art(),
        h("h2", { text: s.title }), h("p", { text: s.body }),
        s.go ? h("button", { class: "btn primary full", type: "button", onclick: s.go[1], text: s.go[0] }) : null,
        s.next ? h("button", { class: s.go ? "btn ghost full" : "btn primary full", type: "button", onclick: s.quit ? function () { endTour(false); } : tourNext, text: s.next }) : null));
      return;
    }
    TOUR.root.classList.remove("dim"); spot.classList.remove("off");
    var t = s.say(), el = tourEl(s.sel), r = el.getBoundingClientRect();
    if (!el.closest(".dock, .fab-root") && (r.top < 60 || r.bottom > innerHeight - 110)) el.scrollIntoView({ block: "center" });
    if (TOUR.i === TOUR.steps.length - 1) t.next = "Terminer";
    tourSet(tourTip(t, h("button", { class: s.go ? "btn ghost" : "btn primary", type: "button", onclick: tourNext, text: t.next }), s.go));
    tourPlace();
  }
  function tourTip(t, next, go) {
    return h("div", { class: "tour-tip", "aria-live": "polite" }, tourBars(), h("b", { text: t.title }), t.body ? h("p", { text: t.body }) : null, t.demo || null,
      go ? h("button", { class: "btn primary full", type: "button", onclick: go[1], text: go[0] }) : null,
      h("div", { class: "tour-foot" }, h("button", { class: "tour-skip", type: "button", onclick: function () { endTour(false); }, text: "Quitter la visite" }), next || null));
  }
  // La première saisie : l'app reste vivante, la consigne suit ce qui est ouvert
  function tourLive() {
    var c = S.child.first_name, l = sheetRoot.firstChild ? "fiche" : fab.level || "repos", spot = TOUR.root.querySelector(".tour-spot");
    var mine = tourMine();
    if (mine) {
      if (l !== "repos") return;                       // la feuille ou le menu finit de se fermer
      if (!TOUR.doneAt) { TOUR.doneAt = Date.now(); tourSet(null); spot.classList.add("off"); TOUR.root.classList.remove("dim"); track("action", "visite_1re_saisie"); }
      if (Date.now() - TOUR.doneAt > 700) { TOUR.doneAt = 0; tourNext(); }
      return;
    }
    if (TOUR.phase === l) return;
    TOUR.phase = l;
    TOUR.root.classList.remove("dim"); spot.classList.toggle("off", l !== "repos");
    if (l === "fiche") { tourSet(null); return; }
    var t = {
      repos: { title: "Touchez le +", body: "Il est toujours là, sous le pouce. C'est par lui que tout se note." },
      root: { title: "Qu'a fait " + (twinMode() ? "bébé" : c) + " en dernier ?", body: "Touchez une bulle. C'était plus tôt ? Restez appuyé dessus pour choisir l'heure." },
      repas: { title: "Quel repas ?", body: "Une tétée lance le minuteur. Pour un biberon, choisissez la quantité." },
      couche: { title: "Quelle couche ?", body: "Un toucher, et c'est noté à l'heure qu'il est. Restez appuyé pour une autre heure." },
      plus: { title: "Tout le reste est ici", body: "Bain, température, poids, note, sons. Le + du bas revient en arrière." }
    }[l];
    var tip = tourTip(t); if (l !== "repos") { tip.classList.add("tt-high"); tip.classList.toggle("tt-who", twinMode()); }
    tourSet(tip); tourPlace();
  }
  function tourTick() {
    if (!TOUR.on) return;
    var s = TOUR.steps[TOUR.i];
    if (s.live) { tourLive(); tourPlace(); return; }
    // Fiche ouverte depuis une carte (invitation, rendez-vous) : la visite attend dessous, puis reprend à l'étape suivante
    if (s.go) { var open = !!sheetRoot.firstChild; TOUR.root.classList.toggle("wait", open); if (open) TOUR.wasOpen = true; else if (TOUR.wasOpen) { TOUR.wasOpen = false; tourNext(); return; } }
    if (s.sel) tourPlace();
  }
  function tourPlace() {
    if (!TOUR.on) return;
    var s = TOUR.steps[TOUR.i], spot = TOUR.root.querySelector(".tour-spot"), tip = TOUR.root.querySelector(".tour-tip");
    if (!tip || tip.classList.contains("tt-high")) return;
    var t = tourEl(s.live ? ".fab" : s.sel); if (!t) return;
    var r = t.getBoundingClientRect(), round = s.live || s.round, pad = 6;
    spot.style.left = r.left - pad + "px"; spot.style.top = r.top - pad + "px"; spot.style.width = r.width + 2 * pad + "px"; spot.style.height = r.height + 2 * pad + "px";
    spot.style.borderRadius = round ? "50%" : "26px"; spot.classList.toggle("round", !!round);
    var th = tip.offsetHeight, below = r.bottom + pad + 14, above = r.top - pad - 14 - th;
    tip.style.top = (above >= 12 ? above : Math.min(innerHeight - th - 12, below)) + "px";
  }
  // Pendant la première saisie, seuls le +, ses bulles, les fiches et la visite répondent
  ["click", "pointerdown"].forEach(function (n) {
    window.addEventListener(n, function (e) {
      if (!TOUR.on || !TOUR.root.classList.contains("free") || !e.target.closest) return;
      if (e.target.closest(".tour, .fab, .bub, .fab-bd, .fab-who, #sheet-root, .crop, .pv")) return;
      e.preventDefault(); e.stopPropagation();
    }, true);
  });
  window.addEventListener("keydown", function (e) { if (TOUR.on && e.key === "Escape" && !sheetRoot.firstChild && !fab.level) endTour(false); });

  // ----- Petits dessins de la visite : composants et couleurs de l'app, données d'exemple -----
  function tourLogo() { return h("div", { class: "tour-baby", "aria-hidden": "true" }, logo()); }
  function tourArt(cls) { return h("div", { class: "tour-art ta-" + cls, "aria-hidden": "true" }, Array.prototype.slice.call(arguments, 1)); }
  function tourLine(pic, a, b, t) { return h("div", { class: "ta-row" }, rowPic(pic), h("span", { class: "grow" }, h("b", { text: a }), h("span", { text: b })), t ? h("span", { class: "ta-t", text: t }) : null); }
  function tourGestures() {
    return h("div", { class: "tour-gest", "aria-hidden": "true" },
      h("div", null, h("div", { class: "tg tg-hold" }, h("i", { class: "tg-row" }), h("i", { class: "tg-dot" })), h("span", null, h("b", { text: "Restez appuyé" }), " pour modifier")),
      h("div", null, h("div", { class: "tg tg-slide" }, h("i", { class: "tg-row" }), h("i", { class: "tg-dot" })), h("span", null, h("b", { text: "Glissez à gauche" }), " pour supprimer")));
  }
  function tourSieste() {
    return tourArt("sieste", h("div", { class: "ta-nap" }, h("span", null, h("span", { text: "Prochaine sieste estimée" }), h("b", { text: "vers 14:20" })), h("i", null, icon("moon", 22))),
      h("div", { class: "ta-tiles" }, [["repas", "Repas", "1 h 35"], ["couche", "Couches", "3"], ["sommeil", "Éveil", "50 min"]].map(function (x) { return h("div", null, h("span", { class: "t-" + x[0], text: x[1] }), h("b", { text: x[2] })); })));
  }
  function tourJournal() {
    var li = function (t, top, el) { return [h("span", { class: "tj-h", vars: { top: top + "px" }, text: t }), el]; };
    return tourArt("journal", h("div", { class: "tj-seg" }, h("b", { text: "Jour" }), h("span", { text: "Semaine" }), h("span", { text: "Mois" })),
      h("div", { class: "tj" },
        li("08:00", 0, h("div", { class: "tj-e", vars: { top: "0px", "--i": 0 } }, rowPic(ROW_SVG.drop), h("b", { text: "120 ml" }))),
        li("10:00", 34, h("div", { class: "tj-s", vars: { top: "32px", "--i": 1 } }, rowPic(ROW_SVG.sleep), h("b", { text: "1 h 30" }))),
        li("12:00", 84, h("div", { class: "tj-e", vars: { top: "84px", "--i": 2 } }, rowPic(ROW_SVG.pee), rowPic(breastPic("left")), h("b", { text: "15 min" })))));
  }
  function tourTendances() {
    var svg = document.createElementNS(SVGNS, "svg"), col = ["#5A50A0", "#7C72C4", "#B9B1E6"];
    svg.setAttribute("viewBox", "0 0 300 84"); svg.setAttribute("preserveAspectRatio", "none");
    [1, .68, .36].forEach(function (k, i) {
      var y = function (v) { return (84 - v * k).toFixed(1); }, p = document.createElementNS(SVGNS, "path");
      p.setAttribute("d", "M0 84C0 " + y(70) + " 20 " + y(74) + " 44 " + y(72) + "S76 " + y(4) + " 96 " + y(4) + "S120 " + y(46) + " 136 " + y(46) + "S160 " + y(4) + " 178 " + y(4) + "S200 " + y(38) + " 214 " + y(38) + "S236 " + y(4) + " 250 " + y(6) + "S276 " + y(72) + " 300 " + y(72) + "V84z");
      p.setAttribute("fill", col[2 - i]); svg.appendChild(p);
    });
    return tourArt("tendances", h("div", { class: "tt-w" }, svg), h("div", { class: "tt-c" }, [["sommeil", "Sommeil"], ["repas", "Repas"], ["couche", "Couches"], ["sante", "Poids, taille"]].map(function (x) { return h("span", { class: "k-" + x[0], text: x[1] }); })));
  }
  function tourPartage() {
    var o = S.members.find(function (m) { return m.user_id !== S.user.id && m.role === "parent"; });
    return tourArt("partage",
      h("div", { class: "ta-who" }, h("span", { class: "avatar", vars: { background: "#1F4A3A" }, text: memberInitials(S.profile.first_name) }), h("i"), h("span", { class: "avatar", vars: { background: "#5A50A0" }, text: o ? memberInitials(S.profiles[o.user_id]) : "?" })),
      tourLine(ROW_SVG.drop, "Biberon 120 ml", "par l'autre parent", "à l'instant"));
  }
  function tourRdv() { return tourArt("rdv", tourLine(ROW_SVG.appt, "Sage-femme", "mardi, 10:30")); }
  function tourCarte() {
    return tourArt("carte",
      h("div", { class: "tc-h", text: "3:12" }),
      h("div", { class: "tc" }, h("div", { class: "tc-a" }, h("i", null, icon("bottle", 20)), h("span", null, h("span", { text: "Dernier repas il y a" }), h("b", { text: "2 h 05" }))),
        h("div", { class: "tc-b" }, h("span", { class: "on", text: "Repas" }), h("span", { text: "Couche" }), h("span", { text: "Dodo" }))));
  }
  // Une astuce à la première ouverture du Journal et des Tendances, pour les nouveaux comptes seulement
  var TIPS = { journal: "Touchez une saisie pour la relire ou la corriger. En haut, passez du jour à la semaine et au mois.", tendances: "Les courbes se remplissent au fil des jours. Touchez un jour pour en voir le détail." };
  function tourHint(id) {
    var k = "gloups.tip." + id + "." + (S.user ? S.user.id : "");
    if (!tourNew() || !S.events.length || lsGet(k) || TOUR.on) return null;
    var el = h("div", { class: "tour-hint" }, h("span", { class: "grow", text: TIPS[id] }), h("button", { type: "button", onclick: function () { lsSet(k, "1"); el.remove(); }, text: "Compris" }));
    return el;
  }
  var routeLater = 0;
  // App iPhone : résumé pour le widget d'écran d'accueil et minuteur sur l'écran verrouillé
  var nativeSyncT = null;
  function nativeSync() {
    if (!NATIVE.isNative) { carteSync(); return; }
    if (!NATIVE.widget) return;
    clearTimeout(nativeSyncT);
    nativeSyncT = setTimeout(function () {
      try {
        if (!S.child || !S.events) { NATIVE.widget(null); return; }
        var t0 = new Date(); t0.setHours(0, 0, 0, 0);
        var mine = S.events.filter(function (e) { return e.child_id === S.child.id; });
        var lastIn = function (pred) { return mine.find(function (e) { return pred(e) && e.ended_at; }) || mine.find(pred) || null; };
        var feed = lastIn(function (e) { return CAT[e.type] === "repas"; });
        var sleep = lastIn(function (e) { return e.type === "sleep"; });
        var diaper = lastIn(function (e) { return e.type === "diaper"; });
        var run = mine.filter(function (e) { return !e.ended_at && (e.type === "sleep" || e.type === "feed.breast" || e.type === "cry"); })[0] || null;
        var runSleep = mine.find(function (e) { return !e.ended_at && e.type === "sleep"; });
        var runBreast = mine.find(function (e) { return !e.ended_at && e.type === "feed.breast"; });
        var runTitle = run ? (run.type === "sleep" ? "Sommeil" : run.type === "cry" ? "Pleurs" : label(run)) : null;
        // Carte « journée en direct » de l'écran verrouillé : frise des 12 dernières heures et des 3 prochaines
        var nowMs = Date.now(), from = nowMs - 12 * 3600000, span = 15 * 60, mn = function (t) { return Math.round((t - from) / 60000); };
        var day = null;
        if (lsGet("gloups.daycard") === "1") {
          var sl = [], fd = [];
          mine.forEach(function (e) {
            var a = new Date(e.started_at).getTime(), b = e.ended_at ? new Date(e.ended_at).getTime() : nowMs;
            if (b < from || a > nowMs) return;
            if (e.type === "sleep") sl.push([Math.max(0, mn(a)), Math.min(720, mn(b))]);
            else if (CAT[e.type] === "repas") fd.push(Math.max(0, mn(a)));
          });
          var nn = null; try { nn = sleep && !sleep.ended_at ? null : nextNap(); } catch (x) { nn = null; }
          var lastBreast = feed && feed.type === "feed.breast" && feed.data ? feed.data.side : null;
          day = { from: new Date(from).toISOString(), span: span, sleeps: sl.slice(0, 24), feeds: fd.slice(0, 30),
            nextAt: nn ? new Date(Math.max(nowMs, nn.at.getTime())).toISOString() : null,
            nextLo: nn ? new Date(Math.max(nowMs, nn.lo.getTime())).toISOString() : null,
            nextHi: nn ? new Date(nn.hi.getTime()).toISOString() : null,
            breast: !!lastBreast, nextSide: lastBreast === "left" ? "d" : "g" };
          if (S.child.birth_date) day.ageDays = Math.max(0, Math.floor((nowMs - new Date(S.child.birth_date + "T12:00:00").getTime()) / 86400000));
          var lastBottle = mine.find(function (e) { return e.type === "feed.bottle" && e.data && e.data.ml != null; });
          if (lastBottle) { day.bottleMl = Math.round(+lastBottle.data.ml) || null; if (lastBottle.data.milk === "breastmilk" || lastBottle.data.milk === "formula") day.milk = lastBottle.data.milk; }
        }
        NATIVE.widget({
          day: day,
          child: S.child.first_name, color: S.child.color || "",
          feedAt: feed ? (feed.ended_at || feed.started_at) : null, feedLabel: feed ? label(feed).replace("Tétée ", "Sein ") : null,
          sleepRunning: !!(sleep && !sleep.ended_at), sleepAt: sleep ? (sleep.ended_at || sleep.started_at) : null,
          diapers: mine.filter(function (e) { return e.type === "diaper" && new Date(e.started_at) >= t0; }).length,
          diaperAt: diaper ? diaper.started_at : null,
          runSleepId: runSleep ? runSleep.id : null, runBreastId: runBreast ? runBreast.id : null,
          runBreastSide: runBreast && runBreast.data ? (runBreast.data.side === "left" || runBreast.data.side === "right" ? runBreast.data.side : "both") : null,
          timer: run ? { id: run.id, kind: run.type, title: runTitle, child: S.child.first_name, startedAt: run.started_at } : null
        });
        // Boutons du widget : session partagée (jeton valable ~1 h) et saisies faites hors ligne à envoyer
        if (NATIVE.widgetAuth && S.family && fab.canWrite) sb.auth.getSession().then(function (r) {
          var se = r.data && r.data.session;
          NATIVE.widgetAuth(se ? { url: CFG.supabaseUrl, key: CFG.supabaseKey, token: se.access_token, exp: se.expires_at || 0,
            family: S.family.id, child: S.child.id, childName: S.child.first_name } : null);
        });
        if (NATIVE.widgetQueue && S.family) NATIVE.widgetQueue().then(flushWidgetQueue);
      } catch (x) { /* le widget ne doit jamais gêner l'app */ }
    }, 400);
  }
  // Android (site installé ou Chrome) : la même carte, en notification. Dessin et boutons dans js/carte.js.
  function carteOk() { return /Android/.test(navigator.userAgent) && "serviceWorker" in navigator && "Notification" in window; }
  function carteOn() { return carteOk() && lsGet("gloups.daycard") === "1" && Notification.permission === "granted"; }
  function carteSend(msg) { return navigator.serviceWorker.ready.then(function (r) { if (r.active) r.active.postMessage(msg); }).catch(function () {}); }
  function carteSwitch() {
    var b = switchBtn(carteOn(), "Carte sur l'écran verrouillé", "Dernier repas et boutons pour noter, sans déverrouiller", async function (v) {
      if (v) {
        var p = "denied"; try { p = await Notification.requestPermission(); } catch (e) { /* refusé */ }
        if (p !== "granted") {
          lsSet("gloups.daycard", null); b.replaceWith(carteSwitch());
          toast("Notifications bloquées. Autorisez-les pour Gloups dans les réglages de Chrome, puis réessayez.", { error: true }); return;
        }
      }
      lsSet("gloups.daycard", v ? "1" : null); track("action", v ? "carte_jour_on" : "carte_jour_off"); carteShown = false; carteSync();
      if (v) toast("Carte affichée. Verrouillez le téléphone pour la voir.");
    });
    return b;
  }
  var carteT = null, carteShown = false;
  function carteSync() {
    if (!carteOk()) return;
    clearTimeout(carteT);
    carteT = setTimeout(async function () {
      try {
        if (!carteOn() || !S.user || !S.family || !S.child || !S.events || !fab.canWrite) {
          if (carteShown !== null && (carteShown || !S.user || !carteOn())) { carteShown = null; carteSend({ carte: null }); }
          return;
        }
        var se = (await sb.auth.getSession()).data.session; if (!se) return;
        var now = Date.now(), from = now - 12 * 3600000, ms = function (t) { return new Date(t).getTime(); };
        var mine = S.events.filter(function (e) { return e.child_id === S.child.id; });
        var isFeed = function (e) { return CAT[e.type] === "repas"; };
        var feed = mine.find(function (e) { return isFeed(e) && e.ended_at; });
        var bottle = mine.find(function (e) { return e.type === "feed.bottle" && e.data && e.data.ml != null; });
        var side = mine.find(function (e) { return e.type === "feed.breast" && e.data && (e.data.side === "left" || e.data.side === "right"); });
        var runB = mine.find(function (e) { return !e.ended_at && e.type === "feed.breast"; }), runS = mine.find(function (e) { return !e.ended_at && e.type === "sleep"; });
        // Sans biberon noté : 2e des quantités proposées sur iPhone selon l'âge
        var age = S.child.birth_date ? (now - ms(S.child.birth_date + "T12:00:00")) / 86400000 : 30;
        var usual = age < 21 ? 60 : age < 45 ? 90 : age < 90 ? 120 : age < 150 ? 150 : 180;
        carteShown = true;
        carteSend({
          acces: { url: CFG.supabaseUrl, key: CFG.supabaseKey, token: se.access_token, exp: se.expires_at || 0 },
          carte: {
            child: S.child.first_name, childId: S.child.id, familyId: S.family.id,
            feedAt: feed ? ms(feed.ended_at) : null, feedLabel: feed ? (feed.type === "feed.bottle" && feed.data && feed.data.ml != null ? "Biberon " + feed.data.ml + NB + "ml" : label(feed).replace("Tétée ", "Sein ")) : null,
            bottleMl: bottle ? Math.max(30, Math.min(330, Math.round(+bottle.data.ml / 10) * 10)) : usual,
            milk: bottle && (bottle.data.milk === "breastmilk" || bottle.data.milk === "formula") ? bottle.data.milk : null,
            nextSide: side && side.data.side === "left" ? "right" : "left",
            breast: runB ? { id: runB.id, side: runB.data && runB.data.side || "both", at: ms(runB.started_at) } : null,
            sleep: runS ? { id: runS.id, at: ms(runS.started_at) } : null,
            feeds: mine.filter(function (e) { return isFeed(e) && ms(e.started_at) > from; }).map(function (e) { return ms(e.started_at); }).slice(0, 30),
            sleeps: mine.filter(function (e) { return e.type === "sleep" && e.ended_at && ms(e.ended_at) > from; }).map(function (e) { return [ms(e.started_at), ms(e.ended_at)]; }).slice(0, 24)
          }
        });
      } catch (x) { /* la carte ne doit jamais gêner l'app */ }
    }, 400);
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", function (e) {
    if (e.data && e.data.gloups === "carte-envoyee" && S.family) refresh();
  });
  async function flushWidgetQueue(ops) {
    if (!ops || !ops.length) return;
    for (var i = 0; i < ops.length; i++) {
      var o = ops[i];
      if (o.op === "start" || o.op === "log") await sb.from("events").upsert([{ id: o.id, family_id: o.family_id, child_id: o.child_id, type: o.type, data: o.data || {}, started_at: o.started_at, ended_at: o.op === "log" ? (o.ended_at || o.started_at) : null, source: "shortcut" }], { onConflict: "id", ignoreDuplicates: true });
      else if (o.op === "stop") await sb.from("events").update({ ended_at: o.ended_at }).eq("id", o.id).is("ended_at", null);
    }
    refresh();
  }
  function route() {
    if (S.loading || S.bootErr) return;
    nativeSync();
    if (ALARM && S.child) ALARM.sync();
    // Un geste est en cours (glisser une ligne, décaler un minuteur) : on redessine juste après, pas sous le doigt
    if (document.querySelector(".swipe.moving, .pill.drag") || (ALARM && ALARM.busy())) { clearTimeout(routeLater); routeLater = setTimeout(route, 350); return; }
    // Menu + ouvert : un rafraîchissement (chaque minute, saisie de l'autre parent, choix de l'enfant) ne doit pas le refermer
    if (fab.el && fab.level) { clearTimeout(routeLater); routeLater = setTimeout(route, 350); return; }
    if (!S.user) { if (BETA) { screenBetaGate(); return; } screenWelcome(); return; }
    // Bêta : le compte admin et les membres de sa famille (Axel, 21/12 : « Capucine aura la même version bêta que moi »)
    if (BETA && S.isAdmin !== true && !(S.family && S.family.settings && S.family.settings.beta === true)) { screenBetaGate(); return; }
    if (!S.profile || !S.profile.first_name) { screenName(); return; }
    var pendingInvite = lsGet("gloups.invite");
    if (pendingInvite) {
      mount(h("main", { class: "screen plain" }, logo("s"), h("h1", { class: "title-l", text: "Rejoindre une famille" }), joinForm(pendingInvite),
        h("button", { class: "btn ghost", onclick: function () { lsSet("gloups.invite", null); route(); }, text: "Ignorer cette invitation" })));
      return;
    }
    if (!S.family) { screenOnboarding(); return; }
    if (SW.active) { SW.pending = true; return; }
    var r = location.hash.replace(/^#\/?/, "");
    var key = (S.child ? S.child.id : "") + "/" + r;
    ENTER = key !== lastKey && !SW.nav;
    SW.nav = false;
    var prevIdx = TAB_IDX[lastKey ? lastKey.split("/")[1] : null];
    if (key !== lastKey) SCROLL_TOP = true;
    if (key !== lastKey) track("screen", r === "journal" && J.view ? "journal_" + J.view : r || "accueil");
    lastKey = key;
    if (r === "journal") screenJournal();
    else if (r === "tendances") screenTrends();
    else if (r === "famille") screenFamily();
    else if (r === "reglages") screenSettings();
    else if (r === "google-agenda") screenGcal();
    else if (r === "installer") screenInstall();
    else if (r === "bienvenue") screenJoined();
    else if (r === "admin" && S.isAdmin) screenAdmin();
    else { screenHome(); if (!TOUR.on) setTimeout(function () { if (!location.hash.replace(/^#\/?/, "")) startTour(false); }, 900 + openingLeft()); }
    if (ENTER) { if (trendsEnter) trendsPrev = prevIdx; else afterEnter(r, prevIdx); }
    ENTER = false;
  }
  // Animations d'entrée : seulement en arrivant sur un écran, pas quand il se redessine (temps réel, minute qui passe)
  var ENTER = false, lastKey = null;
  var TAB_IDX = { "": 0, journal: 1, tendances: 2, famille: 3 };
  function afterEnter(r, prevIdx) {
    var m = appEl.querySelector("main.screen"); if (!m) return;
    var i = TAB_IDX[r];
    if (prevIdx != null && i != null && i !== prevIdx) m.classList.add(i > prevIdx ? "enter-r" : "enter-l");
    else m.classList.add("enter-fade");
  }
  window.addEventListener("hashchange", function () { closeSheet(); route(); });

  // Glisser entre les onglets : l'écran suit le doigt et l'onglet voisin arrive en même temps
  var TABS = ["#/", "#/journal", "#/tendances", "#/famille"];
  var TAB_KEYS = ["home", "journal", "tendances", "famille"];
  var SW = { active: false, pending: false, nav: false };
  function renderPeek(hash) {
    var saved = Array.prototype.slice.call(appEl.childNodes), m = null;
    var sv = { ENTER: ENTER, jdir: J.dir };
    PEEK = true; ENTER = false; J.dir = 0;
    try {
      var r = hash.replace(/^#\/?/, "");
      if (r === "journal") screenJournal(); else if (r === "tendances") screenTrends(); else if (r === "famille") screenFamily(); else screenHome();
      m = appEl.querySelector("main.screen");
    } catch (e) { m = null; }
    PEEK = false; ENTER = sv.ENTER; J.dir = sv.jdir;
    fill(appEl, saved);
    return m;
  }
  (function () {
    var x0 = 0, y0 = 0, lock = null, cur = null, idx = -1, W = 0, scrollY0 = 0;
    var peeks = {}, layer = null, dx = 0, hist = [], ind = null, xs = [];
    function blocked(el) {
      return sheetRoot.firstChild || (fab.el && fab.level) || !appEl.querySelector(".dock") ||
        isField(document.activeElement) ||
        (el.closest && el.closest(".swipe, input, textarea, select, .sheet, .fab-root, .backdrop, [data-nodrag], .pill, .arc"));
    }
    function curIndex() { var hsh = location.hash === "" || location.hash === "#" ? "#/" : location.hash; return TABS.indexOf(hsh); }
    function getPeek(j) {
      if (peeks[j] !== undefined) return peeks[j];
      var m = renderPeek(TABS[j]);
      if (!m) { peeks[j] = null; return null; }
      var box = h("div", { class: "peek", "aria-hidden": "true" }, m);
      layer.append(box);
      peeks[j] = box; return box;
    }
    function tabX(j) { return xs[j] != null ? xs[j] : null; }
    function apply(d) {
      var dir = d < 0 ? 1 : -1, j = idx + dir, has = j >= 0 && j < TABS.length;
      var shown = has ? d : d * 0.28; // résistance au bord
      cur.style.transform = "translate3d(" + shown + "px,0,0)";
      Object.keys(peeks).forEach(function (k) { var p = peeks[k]; if (p) p.style.visibility = (+k === j && has) ? "visible" : "hidden"; });
      if (has) { var p = getPeek(j); if (p) p.style.transform = "translate3d(" + (shown + (dir > 0 ? W : -W)) + "px,0,0)"; }
      if (ind && has && tabX(idx) != null && tabX(j) != null) {
        var t = Math.min(1, Math.abs(shown) / W), x = tabX(idx) + (tabX(j) - tabX(idx)) * t;
        ind.style.transition = "none"; ind.style.translate = x + "px 0"; ind.style.scale = (1 + Math.sin(t * Math.PI) * 1.2) + " 1";
      }
    }
    function cleanup() {
      if (layer) layer.remove();
      layer = null; peeks = {}; SW.active = false;
      if (cur) { cur.style.transition = ""; cur.style.transform = ""; cur.style.willChange = ""; }
      if (SW.pending) { SW.pending = false; route(); }
    }
    document.addEventListener("touchstart", function (e) {
      lock = null;
      if (e.touches.length !== 1 || SW.active || blocked(e.target)) return;
      idx = curIndex(); cur = appEl.querySelector("main.screen");
      if (idx < 0 || !cur) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; hist = [[Date.now(), x0]];
      lock = "?";
    }, { passive: true });
    document.addEventListener("touchmove", function (e) {
      if (!lock || e.touches.length !== 1) return;
      var x = e.touches[0].clientX, y = e.touches[0].clientY;
      if (lock === "?") {
        var ax = Math.abs(x - x0), ay = Math.abs(y - y0);
        if (ax < 8 && ay < 8) return;
        if (ax <= ay * 1.15) { lock = null; return; }
        lock = "h"; SW.active = true; W = window.innerWidth; scrollY0 = window.scrollY;
        x0 = x; // pas de saut au démarrage
        layer = h("div", { class: "peek-layer", "aria-hidden": "true" });
        document.body.append(layer);
        cur.style.willChange = "transform"; cur.style.transition = "none";
        ind = appEl.querySelector(".tab-ind");
        var nav = appEl.querySelector(".dock");
        xs = TAB_KEYS.map(function (k) { var a = nav && nav.querySelector('[data-tab="' + k + '"]'); return a ? a.offsetLeft + a.offsetWidth / 2 - 10 : null; });
      }
      if (lock !== "h") return;
      if (e.cancelable) e.preventDefault();
      dx = x - x0;
      hist.push([Date.now(), x]); if (hist.length > 6) hist.shift();
      apply(dx);
    }, { passive: false });
    function release() {
      if (lock !== "h") { lock = null; return; }
      lock = null;
      var a = hist[0], b = hist[hist.length - 1], v = b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0; // px/ms
      var dir = dx < 0 ? 1 : -1, j = idx + dir, has = j >= 0 && j < TABS.length;
      var go = has && (Math.abs(dx) > W * 0.3 || (Math.abs(v) > 0.35 && Math.sign(v) === Math.sign(dx)));
      var target = go ? (dir > 0 ? -W : W) : 0;
      var remaining = Math.abs(target - (has ? dx : dx * 0.28));
      var ms = Math.max(160, Math.min(340, Math.abs(v) > 0.1 ? remaining / Math.abs(v) * 1.6 : remaining * 0.9));
      var ease = "transform " + ms + "ms cubic-bezier(.2,.8,.25,1)";
      cur.style.transition = ease;
      cur.style.transform = "translate3d(" + target + "px,0,0)";
      var p = has ? peeks[j] : null;
      if (p) { p.style.transition = ease; p.style.transform = "translate3d(" + (target + (dir > 0 ? W : -W)) + "px,0,0)"; }
      if (ind) {
        ind.style.transition = "translate " + ms + "ms cubic-bezier(.2,.8,.25,1), scale " + ms + "ms ease"; ind.style.scale = "";
        var tx = go ? tabX(j) : tabX(idx);
        if (tx != null) ind.style.translate = tx + "px 0";
      }
      setTimeout(function () {
        if (go) {
          tabInd.x = tabX(j);
          SW.active = false; SW.pending = false; SW.nav = true;
          // Le vrai écran remplace l'aperçu au même endroit, sans attendre l'événement de navigation
          try { history.pushState(null, "", TABS[j]); } catch (er) { location.hash = TABS[j]; return; }
          route();
          cleanup();
        } else cleanup();
      }, ms + 20);
    }
    document.addEventListener("touchend", release, { passive: true });
    document.addEventListener("touchcancel", release, { passive: true });
  })();
  // Pas de zoom : pincement (Safari) et double tap
  document.addEventListener("gesturestart", function (e) { e.preventDefault(); });
  document.addEventListener("touchmove", function (e) { if (typeof e.scale === "number" && e.scale !== 1) e.preventDefault(); }, { passive: false });

  function screenName() {
    var input = h("input", { class: "input", maxlength: 60, autocomplete: "given-name", placeholder: "Votre prénom" });
    var btn = h("button", { class: "btn primary full", type: "submit", text: "Continuer" });
    mount(h("main", { class: "screen plain" }, logo("s"),
      h("h1", { class: "title-l", text: "Comment vous appelez-vous ?" }),
      h("p", { class: "muted", text: "Votre prénom apparaît à côté de vos saisies pour le reste de la famille." }),
      h("form", { class: "stack", onsubmit: async function (e) {
        e.preventDefault();
        var v = input.value.trim();
        if (!v) return;
        btn.disabled = true;
        var r = await sb.from("profiles").update({ first_name: v }).eq("id", S.user.id).select().single();
        btn.disabled = false;
        if (r.error) { toast(errMsg(r.error), { error: true }); return; }
        S.profile = r.data; route();
      } }, h("label", { class: "field" }, h("span", { text: "Prénom" }), input), btn),
      h("button", { class: "btn ghost", onclick: signOut, text: "Se déconnecter" })));
    setTimeout(function () { input.focus(); }, 50);
  }

  // Animation d'ouverture (js/ouverture.js) : l'écran est prêt, elle peut se transformer en accueil
  function opened(quick) { if (window.GLOUPS_OUVERTURE) window.GLOUPS_OUVERTURE.ready(quick); }
  function openingLeft() { return window.GLOUPS_OUVERTURE ? window.GLOUPS_OUVERTURE.left() : 0; }

  // Ouverture ratée faute de réseau : on réessaie seul, au retour du réseau, au retour dans l'app, ou toutes les 10 s
  var bootRetry = null;
  function retryBoot() {
    clearTimeout(bootRetry);
    if (S.bootErr && !S.loading && document.visibilityState === "visible") boot();
  }
  async function boot(reload) {
    S.loading = true;
    try {
      if (!reload) {
        var s = await sb.auth.getSession();
        // Jeton à renouveler mais réseau absent : la session est toujours dans le téléphone, ce n'est pas une déconnexion
        if (!s.data.session && s.error && cookieStorage.getItem(sb.auth.storageKey)) throw s.error;
        S.session = s.data.session; S.user = S.session ? S.session.user : null;
      }
      if (S.user) {
        await loadProfile();
        await loadMemberships();
        await loadFamily();
        await loadEvents();
        await loadAppts();
        subscribe();
        ping();
        loadGcal().then(gcalFinishConnect);
        loadAvis();
        if (lsGet("gloups.src")) sb.rpc("api_v1_set_source", { p_src: lsGet("gloups.src") }).then(function (r) { if (!r.error) lsSet("gloups.src", null); }, function () {});
        // Version bêta (gloups.info/beta/) : réservée au compte administrateur, vérifié avant d'afficher quoi que ce soit
        if (BETA) {
          var ra = await sb.rpc("api_admin_is_admin"); S.isAdmin = !ra.error && ra.data === true;
          // L'admin ouvre la bêta à sa famille : les autres parents de la famille y ont accès aussi
          if (S.isAdmin && S.family && S.role === "parent" && !(S.family.settings && S.family.settings.beta === true)) {
            var stb = Object.assign({}, S.family.settings || {}, { beta: true });
            var ub = await sb.from("families").update({ settings: stb }).eq("id", S.family.id);
            if (!ub.error) S.family.settings = stb;
          }
        }
        sb.rpc("api_admin_is_admin").then(function (r) { var was = S.isAdmin; S.isAdmin = !r.error && r.data === true; if (S.isAdmin !== was && (location.hash === "#/famille" || location.hash === "#/admin")) route(); });
      }
    } catch (e) {
      S.loading = false; S.bootErr = true;
      clearTimeout(bootRetry); bootRetry = setTimeout(retryBoot, 10000);
      mount(h("main", { class: "screen plain" }, logo(), h("h1", { class: "title-l", text: "Pas de réseau" }), h("p", { class: "muted", text: "Vous restez connecté à votre compte. Gloups réessaie tout seul dès que le réseau revient." }), h("p", { class: "small muted", text: errMsg(e) }), h("button", { class: "btn primary", onclick: function () { boot(); }, text: "Réessayer" })));
      opened();
      return;
    }
    S.loading = false; S.bootErr = false; clearTimeout(bootRetry);
    route();
    opened(!S.user && !isStandalone());
    asInviteSoon();
  }
  // Suppression définitive du compte (exigence App Store) : export proposé avant
  function sheetDeleteAccount() {
    var alone = S.members && S.members.length <= 1;
    openSheet("Supprimer mon compte", h("div", { class: "stack" },
      h("p", { text: "Votre compte Gloups sera supprimé définitivement. Vous ne pourrez plus vous connecter avec." }),
      h("p", { class: "small muted", text: alone
        ? "Vous êtes le seul membre de « " + S.family.name + " » : la famille, les enfants et toutes les saisies seront effacés."
        : "Les autres membres de « " + S.family.name + " » gardent la famille et les saisies. Les vôtres y restent, sans votre prénom." }),
      armBtn("Supprimer définitivement", "Touchez encore pour confirmer", async function (b) {
        b.disabled = true;
        var r = await sb.rpc("api_v1_delete_account");
        if (r.error) { b.disabled = false; toast(r.error.code === "23503" ? "Votre famille a un achat enregistré : écrivez à contact@gloups.info et nous supprimerons le compte pour vous." : errMsg(r.error), { error: true }); return; }
        closeSheet();
        await signOut();
        toast("Votre compte a été supprimé.");
      })));
  }
  async function signOut() {
    if (NATIVE.isNative) { NATIVE.signOut(); if (NATIVE.widget) NATIVE.widget(null); if (NATIVE.widgetAuth) NATIVE.widgetAuth(null); }
    if (S.channel) sb.removeChannel(S.channel);
    // Cet appareil seulement : se déconnecter ici ne doit pas déconnecter les autres téléphones de la personne
    await sb.auth.signOut({ scope: "local" });
    ["gloups.family", "gloups.child", "gloups.me"].forEach(function (k) { lsSet(k, null); });
    if (carteOk()) { carteShown = null; carteSend({ carte: null, efface: true }); }
    S.user = null; S.family = null; route();
  }

  window.addEventListener("gloups:invite", function () { if (!S.user) route(); });
  // Boutons de la carte de l'écran verrouillé qui ouvrent l'app sur une saisie (gloups://saisie?q=couche)
  window.addEventListener("gloups:saisie", function (ev) {
    var q = ev.detail, go = function () {
      if (!S.child || !S.family || S.role === "lecture") return;
      location.hash = "#/";
      setTimeout(function () { if (q === "couche") sheetDiaper(); else if (q === "repas") sheetFeed(); else if (q === "sommeil") sheetSleep(); }, 350);
    };
    if (S.child) go(); else setTimeout(go, 1500);
  });
  sb.auth.onAuthStateChange(function (event, session) {
    if (event === "SIGNED_IN" && (!S.user || S.user.id !== session.user.id)) { S.session = session; S.user = session.user; boot(true); }
    if (event === "SIGNED_OUT") { S.user = null; }
  });

  // Invitation dans l'adresse (?invite=CODE) : gardée jusqu'après la connexion
  (function () {
    var p = new URLSearchParams(location.search);
    var inv = p.get("invite");
    if (inv && /^[A-Za-z0-9-]{7,9}$/.test(inv)) lsSet("gloups.invite", inv.toUpperCase());
    // Source du lien (?src=ig, flyer, sms...) : enregistrée une seule fois, pour les nouveaux comptes
    var src = p.get("src");
    if (src && /^[A-Za-z0-9_-]{1,24}$/.test(src) && !lsGet("gloups.src")) lsSet("gloups.src", src.toLowerCase());
    // Retour de Google après « Connecter Google Agenda » (?code=...&state=...)
    var gstate = p.get("state"), gwant = lsGet("gloups.gcal.state");
    var gback = gstate && gwant && gstate === gwant.split("|")[0];
    if (gback) {
      lsSet("gloups.gcal.state", null);
      if (p.get("code")) lsSet("gloups.gcal.code", p.get("code") + "|" + gwant.split("|")[1]);
      else lsSet("gloups.gcal.err", p.get("error") || "refus");
    }
    if (!gback && inApp()) {
      if (!lsGet("gloups.src")) lsSet("gloups.src", inApp() === "instagram" ? "ig" : inApp());
      return;
    }
    if (inv || src || gback) history.replaceState(null, "", location.pathname + (gback ? "#/google-agenda" : location.hash));
  })();

  // Minuteurs : mise à jour chaque seconde, sans tout redessiner
  setInterval(function () {
    document.querySelectorAll("[data-start]").forEach(function (el) { el.textContent = clock((Date.now() - new Date(el.getAttribute("data-start"))) / 1000); });
  }, 1000);
  // Les durées « depuis » se rafraîchissent chaque minute
  setInterval(function () { if (!sheetRoot.firstChild && !SW.active && (location.hash === "" || location.hash === "#/")) route(); }, 60000);
  document.addEventListener("visibilitychange", function () {
    var vis = document.visibilityState === "visible";
    if (!vis) flushUsage();
    if (S.channel && S.sync === "ok") { try { vis ? S.channel.track({ at: new Date().toISOString() }) : S.channel.untrack(); } catch (e) { /* rien */ } }
    if (vis && S.bootErr) { retryBoot(); return; }
    if (vis) WK.live = performance.now();   // de retour dans l'app : la vague du rythme, au repos, repart
    if (vis && S.user) { if (S.sync === "off" && S.family) subscribe(); refresh(); checkAccess(); if (Date.now() - lastPing > 30 * 60000) ping(); }
  });
  window.addEventListener("offline", function () { S.sync = "off"; S.online = {}; paintPresence(); });
  window.addEventListener("online", function () { if (S.bootErr) { retryBoot(); return; } if (S.user && S.family) { subscribe(); refresh(); } });

  // iPhone : à la fermeture du clavier, Safari laisse parfois la page décalée ; les éléments fixes
  // (minuteur, barre du bas, bouton +) remontent alors au milieu de l'écran jusqu'au prochain défilement
  function settleViewport() {
    if (isField(document.activeElement)) return;
    var max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    var y = Math.min(window.scrollY, max);
    window.scrollTo(0, y);
    var vv = window.visualViewport;
    if (vv && vv.offsetTop > 0.5) { window.scrollTo(0, y + 1); window.scrollTo(0, y); }
  }
  // Clavier ouvert dans une feuille : la feuille se cale sur la partie visible de l'écran (au-dessus du clavier),
  // Safari n'a plus besoin de faire glisser toute la page pour montrer le champ
  function syncKeyboard() {
    var vv = window.visualViewport; if (!vv) return;
    var kb = isField(document.activeElement) && window.innerHeight - vv.height > 120;
    var root = document.documentElement;
    root.classList.toggle("kb", kb);
    if (kb) { root.style.setProperty("--vv-h", Math.round(vv.height) + "px"); root.style.setProperty("--vv-t", Math.round(vv.offsetTop) + "px"); }
    else { root.style.removeProperty("--vv-h"); root.style.removeProperty("--vv-t"); }
  }
  document.addEventListener("focusin", function () { setTimeout(syncKeyboard, 250); });
  document.addEventListener("focusout", function () { setTimeout(function () { syncKeyboard(); settleViewport(); }, 80); setTimeout(settleViewport, 450); });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", function () { syncKeyboard(); setTimeout(settleViewport, 60); });
    window.visualViewport.addEventListener("scroll", syncKeyboard);
  }

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});

  boot();
})();
