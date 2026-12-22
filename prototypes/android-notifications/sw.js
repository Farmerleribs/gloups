/* Prototype : service worker qui affiche la carte. Aucune donnée ne quitte le téléphone. */
importScripts("carte.js");
var TAG = "gloups-carte", CACHE = "gloups-carte-proto", GREEN = "#1F4A3A", CREAM = "#F4EFE4", AMBER = "#E9B97A", NIGHT = "#8F89D6";
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });

function load() { return caches.open(CACHE).then(function (c) { return c.match("etat"); }).then(function (r) { return r ? r.json() : null; }); }
function save(s) { return caches.open(CACHE).then(function (c) { return c.put("etat", new Response(JSON.stringify(s))); }); }

// Image de la carte, aux couleurs de Gloups : la frise des 12 dernières heures (redessinée à chaque saisie)
var fontReady = null;
function font() {
  if (!fontReady) {
    var f = new FontFace("Google Sans Flex", "url(../../fonts/google-sans-flex.woff2)", { weight: "100 900" });
    fontReady = f.load().then(function () { self.fonts.add(f); }).catch(function () {});
  }
  return fontReady;
}
function drop(c, x, y, r, color) {
  c.fillStyle = color; c.beginPath(); c.moveTo(x, y - r * 1.75);
  c.bezierCurveTo(x - r * .2, y - r * 1.2, x - r, y - r * .6, x - r, y);
  c.arc(x, y, r, Math.PI, 0, true); c.bezierCurveTo(x + r, y - r * .6, x + r * .2, y - r * 1.2, x, y - r * 1.75); c.fill();
}
async function picture(s, now) {
  await font();
  var W = 1344, H = 672, cv = new OffscreenCanvas(W, H), c = cv.getContext("2d"), H12 = 12 * 3600000, from = now - H12;
  var F = "'Google Sans Flex', sans-serif", X = function (t) { return 84 + (W - 168) * (t - from) / H12; };
  c.fillStyle = GREEN; c.fillRect(0, 0, W, H);
  c.fillStyle = "rgba(255,255,255,.12)"; c.beginPath(); c.arc(164, 170, 80, 0, 7); c.fill();
  drop(c, 164, 186, 32, AMBER);
  c.textBaseline = "alphabetic"; c.fillStyle = CREAM; c.font = "600 68px " + F; c.fillText(s.feedLabel, 284, 160);
  c.globalAlpha = .7; c.font = "400 48px " + F; c.fillText("Dernier repas à " + GloupsCarte.hm(s.feedAt), 284, 228); c.globalAlpha = 1;
  var y = 420, h = 84;
  c.fillStyle = "rgba(255,255,255,.12)"; c.beginPath(); c.roundRect(84, y, W - 168, h, 42); c.fill();
  c.save(); c.beginPath(); c.roundRect(84, y, W - 168, h, 42); c.clip();
  c.fillStyle = NIGHT; (s.sleeps || []).forEach(function (z) { c.fillRect(X(z[0]), y, X(z[1] || now) - X(z[0]), h); });
  c.restore();
  (s.feeds || []).concat([s.feedAt]).forEach(function (t) { if (t >= from) drop(c, X(t), y - 26, 17, AMBER); });
  c.fillStyle = CREAM; c.globalAlpha = .7; c.font = "500 40px " + F; c.textAlign = "center";
  var d = new Date(from); d.setMinutes(0, 0, 0);
  for (var t = d.getTime() + 3600000; t < now; t += 3600000) { var hr = new Date(t).getHours(); if (hr % 3 === 0 && X(t) < W - 120) c.fillText(hr + " h", X(t), y + h + 62); }
  var buf = new Uint8Array(await (await cv.convertToBlob({ type: "image/png" })).arrayBuffer()), bin = "";
  for (var i = 0; i < buf.length; i += 8192) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
  return "data:image/png;base64," + btoa(bin);
}

async function show(s) {
  var v = GloupsCarte.view(s), o = { body: v.body, actions: v.actions, timestamp: v.timestamp, tag: TAG, silent: true, lang: "fr",
    icon: "icone.png", badge: "badge.png", data: { url: "./" } };
  if (s.illustree && !s.step) o.image = await picture(s, Date.now());
  await self.registration.showNotification(v.title, o);
}
self.addEventListener("message", function (e) {
  if (!e.data || !e.data.etat) return;
  e.waitUntil(save(e.data.etat).then(function () { return show(e.data.etat); }).then(function () { if (e.ports[0]) e.ports[0].postMessage("ok"); },
    function (x) { if (e.ports[0]) e.ports[0].postMessage("erreur : " + x); }));
});
self.addEventListener("notificationclick", function (e) {
  if (!e.action) { e.waitUntil(self.clients.openWindow("./")); return; }
  e.waitUntil(load().then(async function (s) {
    if (!s) return;
    var r = GloupsCarte.reduce(s, e.action, Date.now(), function () { return crypto.randomUUID(); });
    r.state.journal = (r.state.journal || []).concat(r.ops);
    await save(r.state); await show(r.state);
  }));
});
