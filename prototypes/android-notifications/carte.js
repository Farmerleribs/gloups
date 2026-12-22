/* Gloups · carte de l'écran verrouillé Android (web app) : logique pure, sans navigateur ni réseau.
   Chrome Android n'accepte que 2 boutons par notification : chaque étape en propose donc deux,
   et un toucher enregistre tout de suite. La correction se fait après coup, sur la confirmation.
   Chargé par le service worker (importScripts) et par les tests (node). */
(function (root) {
  "use strict";
  var SIDE = { left: "Sein gauche", right: "Sein droit" };
  function hm(t) { var d = new Date(t); return d.getHours() + " h " + String(d.getMinutes()).padStart(2, "0"); }
  function other(side) { return side === "left" ? "right" : "left"; }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }

  // Ce que la notification affiche. Heures fixes seulement : Android ne laisse pas une web app faire défiler un chrono.
  function view(s) {
    if (s.step === "repas") return {
      title: "Nouveau repas", body: "Dernier : " + s.feedLabel.toLowerCase() + ", à " + hm(s.feedAt), timestamp: s.feedAt,
      actions: [{ action: "biberon", title: "Biberon " + s.bottleMl + " ml" }, { action: "sein", title: SIDE[s.nextSide] }]
    };
    if (s.step === "autre") return {
      title: "Couche ou dodo ?", body: s.child, timestamp: s.feedAt,
      actions: [{ action: "couche", title: "Couche" }, { action: "dodo", title: "Dodo" }]
    };
    if (s.step === "couche") return {
      title: "Couche", body: "Qu'y avait-il ?", timestamp: s.feedAt,
      actions: [{ action: "pipi", title: "Pipi" }, { action: "selles", title: "Selles" }]
    };
    if (s.step === "biberon-ok") return {
      title: "Biberon noté : " + s.bottleMl + " ml", body: "À " + hm(s.feedAt) + ". Corriger la quantité :", timestamp: s.feedAt,
      actions: [{ action: "moins", title: "− 30 ml" }, { action: "plus", title: "+ 30 ml" }]
    };
    if (s.step === "couche-ok") return {
      title: "Couche notée : " + (s.diaper.pee && s.diaper.poo ? "pipi et selles" : s.diaper.poo ? "selles" : "pipi"),
      body: "À " + hm(s.diaper.at), timestamp: s.diaper.at,
      actions: (s.diaper.pee && s.diaper.poo ? [] : [{ action: "deux", title: s.diaper.pee ? "+ Selles" : "+ Pipi" }]).concat([{ action: "retour", title: "Fermer" }])
    };
    if (s.run && s.run.type === "sleep") return {
      title: s.child + " dort depuis " + hm(s.run.at), body: "Dernier repas à " + hm(s.feedAt) + " · " + s.feedLabel, timestamp: s.run.at,
      actions: [{ action: "stop", title: "Réveil" }, { action: "repas", title: "Repas" }]
    };
    if (s.run) return {
      title: SIDE[s.run.side] + " depuis " + hm(s.run.at), body: s.child + " · tétée en cours", timestamp: s.run.at,
      actions: [{ action: "stop", title: "Arrêter" }, { action: "changer", title: "Changer de sein" }]
    };
    return {
      title: "Dernier repas à " + hm(s.feedAt), body: s.feedLabel + " · " + s.child, timestamp: s.feedAt,
      actions: [{ action: "repas", title: "Repas" }, { action: "autre", title: "Couche / Dodo" }]
    };
  }

  // Un toucher : nouvel état et écritures à envoyer (mêmes types d'événements que l'app et le widget iPhone).
  function reduce(state, action, now, newId) {
    var s = copy(state), ops = [];
    function log(type, data) { var id = newId(); ops.push({ op: "log", id: id, type: type, data: data, started_at: now, ended_at: now }); return id; }
    function start(type, data) { var id = newId(); ops.push({ op: "start", id: id, type: type, data: data, started_at: now }); return id; }
    function stop() {
      if (!s.run) return;
      ops.push({ op: "stop", id: s.run.id, ended_at: now });
      if (s.run.type === "feed.breast") { s.feedAt = now; s.feedLabel = SIDE[s.run.side]; s.nextSide = other(s.run.side); }
      s.run = null;
    }
    function breast(side) { s.run = { id: start("feed.breast", { side: side }), type: "feed.breast", side: side, at: now }; }
    switch (action) {
      case "repas": case "autre": case "couche": s.step = action; break;
      case "retour": s.step = ""; break;
      case "biberon":
        stop(); s.bottleId = log("feed.bottle", s.milk ? { ml: s.bottleMl, milk: s.milk } : { ml: s.bottleMl });
        s.feedAt = now; s.feedLabel = "Biberon " + s.bottleMl + " ml"; s.step = "biberon-ok"; break;
      case "moins": case "plus":
        if (s.step !== "biberon-ok") break;
        s.bottleMl = Math.max(30, Math.min(330, s.bottleMl + (action === "plus" ? 30 : -30)));
        s.feedLabel = "Biberon " + s.bottleMl + " ml";
        ops.push({ op: "patch", id: s.bottleId, data: s.milk ? { ml: s.bottleMl, milk: s.milk } : { ml: s.bottleMl } }); break;
      case "sein": stop(); breast(s.nextSide); s.step = ""; break;
      case "changer": if (s.run && s.run.side) { var n = other(s.run.side); stop(); breast(n); } s.step = ""; break;
      case "dodo": stop(); s.run = { id: start("sleep", {}), type: "sleep", at: now }; s.step = ""; break;
      case "stop": stop(); s.step = ""; break;
      case "pipi": case "selles":
        s.diaper = { pee: action === "pipi", poo: action === "selles", at: now };
        s.diaper.id = log("diaper", { pee: s.diaper.pee, poo: s.diaper.poo }); s.step = "couche-ok"; break;
      case "deux":
        if (s.step !== "couche-ok") break;
        s.diaper.pee = s.diaper.poo = true; ops.push({ op: "patch", id: s.diaper.id, data: { pee: true, poo: true } }); break;
    }
    return { state: s, ops: ops };
  }

  root.GloupsCarte = { view: view, reduce: reduce, hm: hm };
  if (typeof module !== "undefined") module.exports = root.GloupsCarte;
})(typeof self !== "undefined" ? self : globalThis);
