/* Gloups · carte de l'écran verrouillé sur Android (web app).
   Une notification permanente avec le dernier repas et des boutons qui enregistrent sans ouvrir l'app.
   Chrome Android n'accepte que 2 boutons par notification : chaque étape en propose deux, un toucher
   enregistre tout de suite, et la correction se fait après coup.
   Chargé par sw.js (importScripts) et par les tests (node). La page (app.js) lui envoie l'état par message. */
(function (root) {
  "use strict";
  var SIDE = { left: "Sein gauche", right: "Sein droit" }, NB = "\u00a0";
  var MENU_MS = 2 * 60000;   // au-delà, une mise à jour de l'app ramène la carte au repos
  var REST_MS = 20000;       // retour au repos sans toucher
  function hm(t) { var d = new Date(t); return d.getHours() + NB + "h" + NB + String(d.getMinutes()).padStart(2, "0"); }
  function other(side) { return side === "left" ? "right" : "left"; }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function breastName(s) { return SIDE[s.breast.side] || "Tétée"; }
  function bottleName(ml) { return "Biberon " + ml + NB + "ml"; }

  // Ce que la notification affiche. Heures fixes seulement : une web app ne peut pas faire défiler un chrono.
  function view(s) {
    var last = s.feedAt ? "Dernier repas à " + hm(s.feedAt) : "Aucun repas noté", v;
    if (s.step === "repas") v = {
      title: "Nouveau repas", body: s.feedAt ? "Dernier : " + s.feedLabel + ", à " + hm(s.feedAt) : s.child, timestamp: s.feedAt,
      actions: (s.bottleMl ? [{ action: "biberon", title: bottleName(s.bottleMl) }] : []).concat([{ action: "sein", title: SIDE[s.nextSide] }])
    };
    else if (s.step === "autre") v = {
      title: "Couche ou dodo ?", body: s.child, timestamp: s.feedAt,
      actions: [{ action: "couche", title: "Couche" }, { action: "dodo", title: "Dodo" }]
    };
    else if (s.step === "couche") v = {
      title: "Couche", body: "Qu'y avait-il ?", timestamp: s.feedAt,
      actions: [{ action: "pipi", title: "Pipi" }, { action: "selles", title: "Selles" }]
    };
    else if (s.step === "biberon-ok") v = {
      title: "Biberon noté : " + s.bottle.ml + NB + "ml", body: "À " + hm(s.bottle.at) + ". Corriger la quantité :", timestamp: s.bottle.at,
      actions: [{ action: "moins", title: "− 30 ml" }, { action: "plus", title: "+ 30 ml" }]
    };
    else if (s.step === "couche-ok") v = {
      title: "Couche notée : " + (s.diaper.pee && s.diaper.poo ? "pipi et selles" : s.diaper.poo ? "selles" : "pipi"),
      body: "À " + hm(s.diaper.at), timestamp: s.diaper.at,
      actions: (s.diaper.pee && s.diaper.poo ? [] : [{ action: "deux", title: s.diaper.pee ? "+ Selles" : "+ Pipi" }]).concat([{ action: "retour", title: "Fermer" }])
    };
    else if (s.breast) v = {
      title: breastName(s) + " depuis " + hm(s.breast.at), body: s.child + " · tétée en cours", timestamp: s.breast.at,
      actions: [{ action: "stop-sein", title: "Arrêter" }].concat(SIDE[s.breast.side] ? [{ action: "changer", title: "Changer de sein" }] : [])
    };
    else if (s.sleep) v = {
      title: s.child + " dort depuis " + hm(s.sleep.at), body: last + (s.feedAt ? " · " + s.feedLabel : ""), timestamp: s.sleep.at,
      actions: [{ action: "stop-dodo", title: "Réveil" }, { action: "repas", title: "Repas" }]
    };
    else v = {
      title: last, body: (s.feedAt ? s.feedLabel + " · " : "") + s.child, timestamp: s.feedAt, picture: !!s.feedAt,
      actions: [{ action: "repas", title: "Repas" }, { action: "autre", title: "Couche / Dodo" }]
    };
    // Saisie gardée sur le téléphone (hors ligne, ou session expirée) : on le dit
    if (s.waiting) v.body = "Gardé sur ce téléphone, envoyé quand vous ouvrirez Gloups.";
    return v;
  }

  // Un toucher : nouvel état et écritures à envoyer (mêmes événements que l'app et le widget iPhone).
  function reduce(state, action, now, newId) {
    var s = copy(state), ops = [], iso = new Date(now).toISOString();
    function event(op, type, data) { var id = newId(); ops.push({ op: op, id: id, type: type, data: data, started_at: iso, ended_at: op === "log" ? iso : null, family_id: s.familyId, child_id: s.childId }); return id; }
    function stop(k) { if (!s[k]) return false; ops.push({ op: "stop", id: s[k].id, ended_at: iso }); s[k] = null; return true; }
    function stopBreast() { var side = s.breast && s.breast.side; if (!stop("breast")) return; s.feedAt = now; s.feedLabel = SIDE[side] || "Tétée"; if (SIDE[side]) s.nextSide = other(side); }
    function breast(side) { s.breast = { id: event("start", "feed.breast", { side: side }), side: side, at: now }; }
    function bottleData(ml) { return s.milk ? { ml: ml, milk: s.milk } : { ml: ml }; }
    s.touchedAt = now;
    switch (action) {
      case "repas": case "autre": case "couche": s.step = action; break;
      case "retour": s.step = ""; break;
      case "biberon":
        if (s.step !== "repas" || !s.bottleMl) break;
        s.bottle = { id: event("log", "feed.bottle", bottleData(s.bottleMl)), ml: s.bottleMl, at: now, max: 330 };
        s.feedAt = now; s.feedLabel = bottleName(s.bottleMl); s.step = "biberon-ok"; break;
      case "moins": case "plus":
        if (s.step !== "biberon-ok" || !s.bottle) break;
        var ml = Math.max(30, Math.min(330, s.bottle.ml + (action === "plus" ? 30 : -30)));
        if (ml === s.bottle.ml) break;
        s.bottle.ml = s.bottleMl = ml; s.feedLabel = bottleName(ml);
        ops.push({ op: "patch", id: s.bottle.id, data: bottleData(ml) }); break;
      case "sein": if (s.step !== "repas") break; stopBreast(); breast(s.nextSide); s.step = ""; break;
      case "changer": if (!s.breast || !SIDE[s.breast.side]) break; var n = other(s.breast.side); stopBreast(); breast(n); s.step = ""; break;
      case "dodo": if (s.step !== "autre") break; if (!s.sleep) s.sleep = { id: event("start", "sleep", {}), at: now }; s.step = ""; break;
      case "stop-sein": stopBreast(); s.step = ""; break;
      case "stop-dodo": if (s.sleep) (s.sleeps = s.sleeps || []).push([s.sleep.at, now]); stop("sleep"); s.step = ""; break;
      case "pipi": case "selles":
        if (s.step !== "couche") break;
        s.diaper = { pee: action === "pipi", poo: action === "selles", at: now };
        s.diaper.id = event("log", "diaper", { pee: s.diaper.pee, poo: s.diaper.poo }); s.step = "couche-ok"; break;
      case "deux":
        if (s.step !== "couche-ok" || !s.diaper || (s.diaper.pee && s.diaper.poo)) break;
        s.diaper.pee = s.diaper.poo = true; ops.push({ op: "patch", id: s.diaper.id, data: { pee: true, poo: true } }); break;
    }
    return { state: s, ops: ops };
  }

  // État reçu de l'app. Renvoie null si rien n'a changé : une carte balayée ne revient qu'à la saisie suivante.
  var FIELDS = ["child", "childId", "familyId", "feedAt", "feedLabel", "bottleMl", "milk", "nextSide", "breast", "sleep"];
  function key(s) { return s ? JSON.stringify(FIELDS.map(function (k) { return s[k] == null ? null : s[k]; })) : ""; }
  function merge(old, fresh, now) {
    if (old && old.appKey === key(fresh)) return null;
    var s = Object.assign({ step: "" }, fresh, { appKey: key(fresh) });
    if (old && old.childId === s.childId && old.step && now - (old.touchedAt || 0) < MENU_MS) ["step", "touchedAt", "bottle", "diaper"].forEach(function (k) { s[k] = old[k]; });
    return s;
  }

  // Écritures en attente : une correction se fond dans la saisie encore non envoyée
  function enqueue(queue, op) {
    var q = queue.slice(), i = q.findIndex(function (o) { return o.id === op.id && (o.op === "log" || o.op === "start"); });
    if (i >= 0 && op.op === "patch") q[i] = Object.assign({}, q[i], { data: op.data });
    else if (i >= 0 && op.op === "stop") q[i] = Object.assign({}, q[i], { op: "log", ended_at: op.ended_at });
    else q.push(op);
    return q;
  }
  function request(op, auth) {
    var base = auth.url + "/rest/v1/events", head = { apikey: auth.key, Authorization: "Bearer " + auth.token, "Content-Type": "application/json", Prefer: "return=minimal" };
    if (op.op === "log" || op.op === "start") {
      var row = { id: op.id, family_id: op.family_id, child_id: op.child_id, type: op.type, data: op.data, started_at: op.started_at, source: "shortcut" };
      if (op.ended_at) row.ended_at = op.ended_at;
      return { url: base, method: "POST", headers: head, body: JSON.stringify([row]) };
    }
    return op.op === "stop"
      ? { url: base + "?id=eq." + op.id + "&ended_at=is.null", method: "PATCH", headers: head, body: JSON.stringify({ ended_at: op.ended_at }) }
      : { url: base + "?id=eq." + op.id, method: "PATCH", headers: head, body: JSON.stringify({ data: op.data }) };
  }
  // « ok » : écrit (ou déjà présent). « garde » : à réessayer. « perdu » : refusé pour de bon par la base.
  function outcome(status) { return (status >= 200 && status < 300) || status === 409 ? "ok" : status === 401 || status === 408 || status === 429 || status >= 500 || !status ? "garde" : "perdu"; }

  var API = { view: view, reduce: reduce, merge: merge, key: key, enqueue: enqueue, request: request, outcome: outcome, hm: hm };
  root.GloupsCarte = API;
  if (typeof module !== "undefined") { module.exports = API; return; }
  if (typeof ServiceWorkerGlobalScope === "undefined" || !(root instanceof ServiceWorkerGlobalScope)) return;

  /* ---------- Service worker ---------- */
  var TAG = "gloups-carte", GREEN = "#1F4A3A", CREAM = "#F4EFE4", AMBER = "#E9B97A", NIGHT = "#8F89D6";
  // Mémoire propre à cette version du site (/ et /beta/ partagent le même domaine)
  function db() {
    return new Promise(function (ok, no) {
      var r = indexedDB.open("gloups-carte:" + root.registration.scope, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("kv"); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
    });
  }
  function kv(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var t = d.transaction("kv", mode), q = fn(t.objectStore("kv"));
        t.oncomplete = function () { d.close(); ok(q && q.result); }; t.onerror = t.onabort = function () { d.close(); no(t.error); };
      });
    });
  }
  function get(k) { return kv("readonly", function (o) { return o.get(k); }); }
  function put(k, v) { return kv("readwrite", function (o) { return v == null ? o.delete(k) : o.put(v, k); }); }

  // Un traitement à la fois : deux touchers rapides ne se marchent pas dessus
  var chain = Promise.resolve();
  function serial(fn) { var p = chain.then(fn); chain = p.catch(function () {}); return p; }

  async function send(op, auth) {
    if (!auth || Date.now() / 1000 > auth.exp - 20) return "garde";
    var r = request(op, auth), stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, 8000);
    try { return outcome((await fetch(r.url, { method: r.method, headers: r.headers, body: r.body, signal: stop.signal })).status); }
    catch (e) { return "garde"; } finally { clearTimeout(t); }
  }
  // Vide la file dans l'ordre ; s'arrête à la première écriture qui ne passe pas
  async function flush() {
    var queue = (await get("file")) || [], auth = await get("acces"), sent = 0;
    while (queue.length) {
      if (await send(queue[0], auth) === "garde") break;
      queue.shift(); sent++; await put("file", queue.length ? queue : null);
    }
    if (sent) (await root.clients.matchAll({ type: "window" })).forEach(function (c) { c.postMessage({ gloups: "carte-envoyee" }); });
    return { sent: sent, left: queue.length };
  }

  var fontReady = null;
  function font() {
    if (!fontReady) {
      var f = new FontFace("Google Sans Flex", "url(" + new URL("fonts/google-sans-flex.woff2", root.registration.scope) + ")", { weight: "100 900" });
      fontReady = f.load().then(function () { root.fonts.add(f); }).catch(function () { fontReady = null; });
    }
    return fontReady;
  }
  function drop(c, x, y, r) {
    c.fillStyle = AMBER; c.beginPath(); c.moveTo(x, y - r * 1.75);
    c.bezierCurveTo(x - r * .2, y - r * 1.2, x - r, y - r * .6, x - r, y);
    c.arc(x, y, r, Math.PI, 0, true); c.bezierCurveTo(x + r, y - r * .6, x + r * .2, y - r * 1.2, x, y - r * 1.75); c.fill();
  }
  // Frise des 12 dernières heures, aux couleurs de Gloups, redessinée à chaque saisie
  async function picture(s, now) {
    await font();
    var W = 1344, H = 672, L = 84, R = W - 84, H12 = 12 * 3600000, from = now - H12, cv = new OffscreenCanvas(W, H), c = cv.getContext("2d");
    var F = "'Google Sans Flex', sans-serif", X = function (t) { return L + (R - L) * (Math.max(from, Math.min(now, t)) - from) / H12; };
    c.fillStyle = GREEN; c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(255,255,255,.12)"; c.beginPath(); c.arc(164, 170, 80, 0, 7); c.fill(); drop(c, 164, 186, 32);
    c.fillStyle = CREAM; c.font = "600 68px " + F; c.fillText(s.feedLabel, 284, 160, R - 284);
    c.globalAlpha = .7; c.font = "400 48px " + F; c.fillText("Dernier repas à " + hm(s.feedAt), 284, 228); c.globalAlpha = 1;
    var y = 420, h = 84;
    c.save(); c.beginPath(); c.roundRect(L, y, R - L, h, 42); c.clip();
    c.fillStyle = "rgba(255,255,255,.12)"; c.fillRect(L, y, R - L, h); c.fillStyle = NIGHT;
    (s.sleeps || []).concat(s.sleep ? [[s.sleep.at, now]] : []).forEach(function (z) { if (z[1] > from) c.fillRect(X(z[0]), y, X(z[1]) - X(z[0]), h); });
    c.restore();
    (s.feeds || []).concat([s.feedAt]).forEach(function (t) { if (t >= from) drop(c, Math.max(L + 17, Math.min(R - 17, X(t))), y - 26, 17); });
    c.fillStyle = CREAM; c.globalAlpha = .7; c.font = "500 40px " + F; c.textAlign = "center";
    var d = new Date(from); d.setMinutes(0, 0, 0);
    for (var t = d.getTime() + 3600000; t < now; t += 3600000) if (new Date(t).getHours() % 3 === 0 && X(t) > L + 30 && X(t) < R - 30) c.fillText(new Date(t).getHours() + " h", X(t), y + h + 62);
    var buf = new Uint8Array(await (await cv.convertToBlob({ type: "image/png" })).arrayBuffer()), bin = "";
    for (var i = 0; i < buf.length; i += 8192) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
    return "data:image/png;base64," + btoa(bin);
  }
  async function show(s) {
    if (Notification.permission !== "granted") return;
    var v = view(s), at = function (p) { return new URL(p, root.registration.scope).href; };
    var o = { body: v.body, actions: v.actions, tag: TAG, silent: true, lang: "fr", icon: at("icons/icon-192.png"), badge: at("icons/badge-96.png") };
    if (v.timestamp) o.timestamp = v.timestamp;
    if (v.picture) try { o.image = await picture(s, Date.now()); } catch (e) { /* la carte marche aussi sans image */ }
    await root.registration.showNotification(v.title, o);
  }
  async function hide() { (await root.registration.getNotifications({ tag: TAG })).forEach(function (n) { n.close(); }); }

  root.addEventListener("message", function (e) {
    if (!e.data || !("carte" in e.data)) return;
    var fresh = e.data.carte, auth = e.data.acces;
    e.waitUntil(serial(async function () {
      if (!fresh) { await put("etat", null); await put("acces", null); if (e.data.efface) await put("file", null); await hide(); return; }
      await put("acces", auth || null);
      // Des saisies attendaient : l'état de l'app ne les connaît pas encore, elle va se recharger et renvoyer le bon
      var f = await flush(); if (f.sent || f.left) return;
      var s = merge(await get("etat"), fresh, Date.now()); if (!s) return;
      await put("etat", s); await show(s);
    }).then(function () { if (e.ports[0]) e.ports[0].postMessage("ok"); }, function (x) { if (e.ports[0]) e.ports[0].postMessage("erreur : " + x); }));
  });
  // Sans autre toucher, une confirmation ou un menu revient au repos (sur iPhone aussi, la carte se referme seule)
  function restLater(touchedAt) {
    return new Promise(function (ok) { setTimeout(ok, REST_MS); }).then(function () {
      return serial(async function () {
        var s = await get("etat"); if (!s || !s.step || s.touchedAt !== touchedAt) return;
        s.step = ""; await put("etat", s);
        if ((await root.registration.getNotifications({ tag: TAG })).length) await show(s);
      });
    });
  }
  root.addEventListener("notificationclick", function (e) {
    if (e.notification.tag !== TAG) return;
    if (!e.action) {
      e.waitUntil(root.clients.matchAll({ type: "window" }).then(function (l) { return l.length ? l[0].focus() : root.clients.openWindow(root.registration.scope); }));
      return;
    }
    e.waitUntil(serial(async function () {
      var s = await get("etat"); if (!s) { e.notification.close(); return; }
      var r = reduce(s, e.action, Date.now(), function () { return crypto.randomUUID(); }), queue = (await get("file")) || [];
      r.ops.forEach(function (op) { queue = enqueue(queue, op); });
      r.state.waiting = false;
      // D'abord mettre à l'abri et répondre au doigt, ensuite envoyer
      await put("file", queue.length ? queue : null); await put("etat", r.state); await show(r.state);
      if (r.ops.length && (await flush()).left) { r.state.waiting = true; await put("etat", r.state); await show(r.state); }
      return r.state;
    }).then(function (s) { return s && s.step ? restLater(s.touchedAt) : null; }));
  });
})(typeof self !== "undefined" ? self : globalThis);
