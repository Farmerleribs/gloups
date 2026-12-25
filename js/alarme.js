/* Gloups · alarme du prochain repas (bêta).
   Au lancement d'un sommeil de nuit, le minuteur se déplie : le délai après le dernier repas, l'heure de sonnerie, la lune à glisser sur l'arc.
   Une fois mise, l'alarme suit les repas de la nuit ; son heure s'affiche dans le minuteur, et la petite lune rouvre le réglage.
   Réglages et état gardés sur l'appareil (localStorage gloups.alarme) : c'est cet appareil qui sonne.
   Sur le web, l'alarme ne sonne que si l'app est ouverte à l'écran : c'est dit à chaque activation et dans l'écran Sonnerie.
   Le tiroir est créé une fois puis passe d'une pastille à la suivante : un rafraîchissement ne coupe ni le geste ni l'animation. */
(function () {
  "use strict";
  const KEY = "gloups.alarme", MIN = 60000, LATE = 10 * MIN, LO = 120, HI = 300, NB = "\u00a0";
  const C = { nuit: "#1F4A3A", creme: "#F4EFE4", miel: "#E9B97A" }, FONT = '"Google Sans Flex", system-ui, sans-serif';
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, out = (k) => 1 - Math.pow(1 - k, 3);
  const rgb = (s) => (s[0] === "#" ? [1, 3, 5].map((i) => parseInt(s.substr(i, 2), 16)) : s.match(/\d+/g).map(Number));
  const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], cl(k))))})`; };
  const MOON = window.Path2D && new Path2D("M8 0a10 10 0 1 0 8 15.5a8 8 0 1 1-8-15.5z");
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const SKY = Array.from({ length: 34 }, () => ({ x: rnd(), y: rnd() * 0.9, r: 0.55 + rnd() * 1.1, p: rnd() * 6.3 }));
  const TONES = ["Boîte à musique", "Carillon", "Harpe", "Bip classique"], VOL = ["Très doux", "Doux", "Moyen", "Fort", "Très fort"], BARS = 30;
  const ROW = 64, OPEN = 206, ARC_X = 34, ARC_Y = 168, ARC_H = 20;

  window.GLOUPS_ALARME = function (app) {
    const h = app.h;
    /* ---------- Réglages et calcul de l'heure ---------- */
    const st = { opt: true, on: false, m: 210, from: "fin", tone: 0, vol: 3, ramp: true, child: null, name: "", at: null, snz: null, done: null, meal: null, one: null, cons: null, w0: 22 * 60, w1: 9 * 60 };
    try {
      const o = JSON.parse(app.lsGet(KEY) || "{}");
      Object.keys(st).forEach((k) => { if (o && k in o && (st[k] === null || typeof o[k] === typeof st[k])) st[k] = o[k]; });
      st.m = cl(Math.round(st.m / 5) * 5 || 210, LO, HI); st.vol = cl(Math.round(st.vol) || 3, 1, 5); st.tone = TONES[st.tone] ? st.tone : 0;
    } catch (e) { /* réglages illisibles : valeurs de départ */ }
    const save = () => { app.lsSet(KEY, JSON.stringify(st)); push(); };
    // Dernier repas de l'enfant affiché : { key, start, end, run } ou null
    const meal = () => { const e = app.lastMeal(); return e ? { id: e.id, key: e.id + "|" + e.started_at + "|" + (e.ended_at || ""), start: +new Date(e.started_at), end: +new Date(e.ended_at || e.started_at), run: !e.ended_at } : null; };
    const mine = () => st.on && st.child === app.childId();
    const target = (o) => (o && !o.run ? (st.from === "fin" ? o.end : o.start) + st.m * MIN : null);
    // Plage horaire de la nuit, en minutes depuis minuit ; deux heures égales : toute la journée
    const night = (t) => { const d = new Date(t), x = d.getHours() * 60 + d.getMinutes(); return st.w0 === st.w1 || (st.w0 < st.w1 ? x >= st.w0 && x < st.w1 : x >= st.w0 || x < st.w1); };
    // Recalcule l'heure de sonnerie. Rappelé à chaque rendu : un repas noté, corrigé ou supprimé, ici ou par l'autre parent, décale l'alarme.
    function compute() {
      if (!mine()) return false;
      const o = meal(), key = o && o.key, was = st.at;
      if (key !== st.meal) { if (st.one === "next" && o) st.one = o.id; st.meal = key; st.snz = null; st.done = null; }
      const at = st.snz || target(o);
      // L'alarme suit les repas de la nuit et s'arrête avec elle : sauf celle qu'on a réglée soi-même, elle ne sonne jamais en journée
      if (at && !st.snz && o.id !== st.one && !night(at)) { st.on = false; st.at = null; save(); return false; }
      // Déjà passée au moment du calcul : elle attend le prochain repas (sauf si elle vient de tomber et doit sonner)
      if (at && !st.snz && st.done !== key && at < Date.now() - LATE) st.done = key;
      st.at = st.done && st.done === key && !st.snz ? null : at;
      save();
      return !!was && !!st.at && was !== st.at;
    }
    const waiting = () => mine() && !st.at;

    /* ---------- App iPhone : c'est l'iPhone qui sonne, l'app lui confie l'heure ---------- */
    let able = !app.native, sent = "", pushT = 0;
    const file = () => `repas-${st.tone}-${st.vol}-${st.ramp ? 1 : 0}.caf`;
    const refused = (e) => (e && e.code === "denied" ? app.toast("Gloups n'a pas le droit de régler des alarmes. Autorisez-le dans les Réglages de l'iPhone.", { error: true, action: { label: "Réglages", fn: () => app.native.settings() } }) : app.toast("L'iPhone n'a pas pu programmer l'alarme. Réessayez.", { error: true }));
    // Regroupe les changements rapprochés (lune qui glisse) ; n'envoie que ce qui a changé
    function push() {
      if (!app.native || !able) return; clearTimeout(pushT);
      pushT = setTimeout(() => {
        const p = { on: st.opt && st.on, at: st.opt && st.on && st.at > Date.now() ? st.at : null, minutes: st.m, w0: st.w0, w1: st.w1, fromEnd: st.from === "fin", child: st.child || "", title: "C'est l'heure du repas" + (st.name ? " · " + st.name : ""), sound: file() }, key = JSON.stringify(p);
        if (key === sent) return; sent = key;
        app.native.set(p).catch((e) => { if (sent === key) sent = ""; if (!p.on) return; st.on = false; st.at = null; save(); on.to(0); labels(); refused(e); });
      }, 350);
    }
    if (app.native) {
      app.native.supported().then((ok) => { able = ok; if (ok) { push(); app.redraw(); } });
      app.native.onOpen((id) => { let n = 0; const go = () => { if (app.ready()) { finish(); if (full) closeNow(); app.track("action", "alarme_noter"); app.openFeed(id || st.child); } else if (n++ < 40) setTimeout(go, 250); }; go(); });
    }

    /* ---------- Ressorts : une seule horloge pour toutes les animations ---------- */
    const springs = [];
    const sp = (v, f = 9, z = 1) => {
      const s = { v, t: v, s: 0, f, z };
      s.to = (t, f2, z2) => { s.t = t; if (f2) s.f = f2; if (z2) s.z = z2; if (calm) { s.v = t; s.s = 0; } wake(); };
      s.set = (x) => { s.v = s.t = x; s.s = 0; };
      springs.push(s); return s;
    };
    let raf = 0, last = 0, T = 0, rip = [];
    const on = sp(mine() ? 1 : 0, 7), pos = sp((st.m - LO) / (HI - LO), 14, 0.72), grab = sp(0, 16, 0.6), amp = sp(0, 11, 0.55),
      snd = sp(0, 8, 0.88), rg = sp(0, 7, 0.9), fade = sp(1, 12), op = sp(0, 9.5, 0.8), fly = sp(0, 7.5, 0.84), tick = sp(0, 3.4), eye = sp(0, 8), yawn = sp(0, 7);
    const TG = [10, 6, 10], digits = (m) => [Math.floor(m / 60), Math.floor((m % 60) / 10), m % 10];
    const col = digits(st.m).map((v) => sp(v, 12, 0.76));
    function roll() { digits(st.m).forEach((d, i) => { const s = col[i], n = TG[i]; let e = (((d - Math.round(s.t)) % n) + n) % n; if (e > n / 2) e -= n; s.to(s.t + e); }); }
    const ripple = (o) => { if (!calm) { rip.push(Object.assign({ t: T }, o)); wake(); } };
    function wake() { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } }
    function loop(now) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now; T += dt;
      const n = Math.max(1, Math.ceil(dt / 0.004)), q = dt / n; let busy = false;
      for (const s of springs) {
        for (let i = 0; i < n && (s.v !== s.t || s.s); i++) { s.s += (-2 * s.z * s.f * s.s - s.f * s.f * (s.v - s.t)) * q; s.v += s.s * q; if (Math.abs(s.v - s.t) < 2e-4 && Math.abs(s.s) < 2e-3) { s.v = s.t; s.s = 0; } }
        if (s.v !== s.t || s.s) busy = true;
      }
      rip = rip.filter((r) => T - r.t < 1.3);
      paint();
      // Replié, le tiroir ne dessine que lorsqu'il bouge ; déplié, ou en grand écran, le ciel respire en continu
      raf = busy || rip.length || full || op.t ? requestAnimationFrame(loop) : 0;
    }

    /* ---------- Dessin ---------- */
    const arcY = (p) => ARC_Y - ARC_H * Math.pow(Math.sin(Math.PI * cl(p)), 0.72);
    const disc = (c, x, y, r, color, a = 1) => { if (r <= 0 || a <= 0) return; c.globalAlpha = a; c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.globalAlpha = 1; };
    const moon = (c, x, y, s, rot, color, a = 1) => { c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(rot); c.scale(s * 0.9, s * 0.9); c.translate(-8, -10); c.fillStyle = color; c.fill(MOON); c.restore(); };
    function rings(c, x, y, r0, grow) { for (const r of rip) { const e = (T - r.t) / 1.3; c.globalAlpha = (1 - e) * (r.v ? 0.2 + 0.08 * r.v : 0.5); c.strokeStyle = C.miel; c.lineWidth = (r.v ? 1 + r.v * 0.55 : 2.5) * (1 - e) + 0.3; c.beginPath(); c.arc(x, y, (r.v ? r0 : 8) + out(e) * grow(r), 0, 7); c.stroke(); c.globalAlpha = 1; } }
    // Le tiroir : la pastille du minuteur (64 px) se déplie vers le haut, la lune quitte sa place et rejoint l'arc
    function drawer(c, W, H) {
      const o = op.v, k_ = cl(o), on1 = cl(on.v), f = fly.v, ff = cl(f), a = cl(o * 2.2 - 1.1), gr = c.createLinearGradient(0, 0, 0, H), lit = k_ * 0.75, dy = (1 - k_) * 30;
      gr.addColorStop(0, mix(C.nuit, "#0E2720", lit)); gr.addColorStop(0.55, mix(C.nuit, "#1B4233", lit)); gr.addColorStop(1, mix(C.nuit, "#22503E", lit)); c.fillStyle = gr; c.fillRect(0, 0, W, H);
      const x0 = ARC_X, x1 = W - ARC_X, P = (p) => [x0 + (x1 - x0) * p, arcY(p) + dy], mp = cl(pos.v, -0.02, 1.02), [mx, my] = P(mp);
      if (a > 0.01) {
        const turn = (pos.v - 0.5) * 0.12; SKY.forEach((s, i) => { const y = 66 + s.y * 140, b = cl(tick.v * 2.2 - (i / 34) * 1.1); if (y < 200) disc(c, s.x * W - turn * (y - 260), y + turn * (s.x - 0.5) * W * 0.4, s.r * lerp(0.2, 1, b), C.creme, a * b * (0.22 + 0.42 * (0.5 + 0.5 * Math.sin(T * 1.4 + s.p)))); });
        // Le délai en grand, l'heure de sonnerie en face : ils apparaissent quand la lune est passée
        const t = a * cl(f * 3.4 - 2.3); if (t > 0.01) {
          const S = 36, y = 106 + dy, l = 20; c.textBaseline = "alphabetic"; c.textAlign = "center"; c.font = `600 ${S}px ${FONT}`;
          const dw = c.measureText("0").width * 0.98, gap = (c.font = `600 19px ${FONT}`, c.measureText("h").width + 11), xs = [0, 1, 2].map((i) => l + dw * (i + 0.5) + (i ? gap : 0)), end = l + dw * 3 + gap;
          c.save(); c.beginPath(); c.rect(l - 4, y - S * 0.84, end - l + 8, S); c.clip(); c.fillStyle = C.creme; c.font = `600 ${S}px ${FONT}`;
          col.forEach((s, i) => { const n = TG[i], g = Math.floor(s.v), q = s.v - g; for (const j of [0, 1]) { const e = j - q; if (Math.abs(e) >= 0.999) continue; c.globalAlpha = t * (1 - Math.pow(Math.abs(e), 1.5)); c.fillText((((g + j) % n) + n) % n, xs[i], y + e * S * 0.86); } });
          c.restore(); c.globalAlpha = t; c.fillStyle = C.creme; c.font = `600 19px ${FONT}`; c.fillText("h", xs[0] + dw / 2 + gap / 2, y);
          const [w1] = second(); c.textAlign = "end"; c.font = `650 15px ${FONT}`; c.fillStyle = C.miel; c.fillText(w1, W - 20, y); const room = W - 20 - c.measureText(w1).width - 10 - end - 7;
          c.textAlign = "start"; c.font = `500 14px ${FONT}`; c.fillStyle = "#CFDDD4"; const word = ["après le repas", "après"].find((x) => c.measureText(x).width < room); if (word) c.fillText(word, end + 7, y); c.globalAlpha = 1;
        }
        // L'arc : 2 h à 5 h, un point toutes les 5 minutes, la zone 3 h à 4 h en miel
        if (on1 > 0.01) { c.globalAlpha = a * on1; c.strokeStyle = C.miel; c.lineWidth = 3; c.lineCap = "round"; c.beginPath(); for (let i = 0; i <= 40; i++) { const [X, Y] = P((mp * on1 * i) / 40); i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.stroke(); c.globalAlpha = 1; }
        for (let i = 0; i <= 36; i++) { const p = i / 36, ok = i >= 12 && i <= 24, [X, Y] = P(p), d = (p - mp) * (x1 - x0), near = Math.exp((-d * d) / 900), b = cl(tick.v * 2.4 - p * 1.3); disc(c, X, Y - near * 7 * (1 + 0.5 * grab.v) + (1 - out(b)) * 10, (i % 12 ? (i % 6 ? 1.5 : 2.1) : 3) * (1 + near * 0.35) * out(b), ok ? C.miel : C.creme, a * b * (ok ? 0.95 : 0.5)); }
        c.font = `600 13px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle"; [2, 3, 4, 5].forEach((n, i) => { const [X0, Y] = P(i / 3), ok = i === 1 || i === 2, X = X0 + (i === 1 ? 7 : i === 2 ? -7 : 0); c.globalAlpha = a * cl(tick.v * 2.4 - i * 0.43 - 0.3) * (ok ? 1 : 0.8) * cl((Math.abs(X - mx) - 24) / 10); c.fillStyle = ok ? C.miel : C.creme; c.fillText(n + " h", X, Y + 17); }); c.textAlign = "start"; c.globalAlpha = 1;
        disc(c, 20, 32, 4.5 + 0.7 * Math.sin(T * 3.9), "#B9E3C6", cl(ff * 2 - 1) * k_);
      }
      const hx = 26, hy = 32, px = lerp(hx, mx, f), py = lerp(hy, my - 4 * grab.v, f) - Math.sin(Math.PI * ff) * 26, ms = lerp(0.92, 1.5 * (1 + 0.16 * grab.v), f), mr = 9 * ms, glow = Math.max(on1, ff);
      rings(c, px, py, mr, () => (ff > 0.5 ? 30 : 22));
      if (ff > 0.02) { disc(c, px, py, mr * 1.6, C.miel, 0.1 * ff); disc(c, px, py, mr * 1.45, mix(C.nuit, "#17392D", k_), 0.96 * ff); }
      moon(c, px, py, ms, cl(pos.s * 0.35, -0.5, 0.5) * ff + cl(fly.s * 0.12, -0.7, 0.7), mix("#CFDDD4", C.miel, glow), lerp(0.55, 1, glow));
    }
    // Le grand écran : le ciel, la lune haut-parleur, le bébé
    function scene(c, W, H) {
      const u = H * 0.0020413, sn = cl(snd.v), r_ = cl(rg.v), small = H < 700, gr = c.createLinearGradient(0, 0, 0, H), rise = (1 - snd.v) * 60;
      gr.addColorStop(0, "#0E2720"); gr.addColorStop(0.55, "#1B4233"); gr.addColorStop(1, "#22503E"); c.fillStyle = gr; c.fillRect(0, 0, W, H);
      SKY.forEach((s) => disc(c, s.x * W, s.y * H * 0.62, s.r * 1.5, C.creme, sn * (0.22 + 0.4 * (0.5 + 0.5 * Math.sin(T * 1.4 + s.p)))));
      const hill = (y, hh, color, ph) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, H + 80); for (let i = 0; i <= 24; i++) { const p = i / 24; c.lineTo(p * W, y - Math.sin(p * 3.1 + ph) * hh); } c.lineTo(W, H + 80); c.fill(); };
      hill(H * lerp(0.37, 0.62, r_) + rise, H * 0.05, "#1A4134", 0.3);
      const ms = u * (small ? 2 : 2.5) * (1 + 0.09 * amp.v) * lerp(0.7, 1, sn), mr = 9 * ms, px = W / 2, py = H * lerp(small ? 0.13 : 0.165, small ? 0.36 : 0.35, r_) + rise * 1.6;
      rings(c, px, py, mr * 1.3, (r) => (r.v ? H * (0.03 + 0.028 * r.v) : 30));
      disc(c, px, py, mr * 2.15, C.miel, 0.1); disc(c, px, py, mr * 1.45, "#17392D", 0.96); moon(c, px, py, ms, amp.v * 0.09, C.miel);
      baby(c, W / 2, H * lerp(small ? 0.275 : 0.335, 0.56, r_) + rise + Math.sin(T * 1.4) * 1.2, u * (small ? lerp(0.82, 1.1, r_) : lerp(1.08, 1.45, r_)));
      hill(H * lerp(0.41, 0.7, r_) + rise, H * 0.045, "#143529", 1.6);
    }
    function baby(c, x, y, s) {
      const b = Math.sin(T * 2.1) * 0.012, e = cl(eye.v), o = cl(yawn.v), I = C.nuit; c.save(); c.translate(x, y); c.scale(s * (1 + b), s * (1 - b)); c.lineCap = c.lineJoin = "round";
      c.save(); c.translate(0, -25.5); c.rotate(Math.sin(T * 1.4) * 0.07 + amp.v * 0.06); c.strokeStyle = C.creme; c.lineWidth = 3.6; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(4, -5.5, 3, -10.5, -1, -13.5); c.stroke(); c.restore();
      c.fillStyle = C.creme; c.beginPath(); c.arc(0, 0, 26, 0, 7); c.fill();
      [-1, 1].forEach((q) => { c.fillStyle = C.miel; c.beginPath(); c.arc(q * 14, 7.5, 3.6, 0, 7); c.fill(); const w = lerp(5, 0.05, e), ey = -1 + e * 1.5; c.strokeStyle = I; c.lineWidth = lerp(3.6, 5.4, e); c.beginPath(); c.moveTo(q * 8 - w, ey); c.quadraticCurveTo(q * 8, ey + 4.6 * (1 - e), q * 8 + w, ey); c.stroke(); });
      const bw = lerp(4, 2.5, o), vx = lerp(0.33, 1.05, o) * bw; c.strokeStyle = c.fillStyle = I; c.lineWidth = 3; c.beginPath(); c.moveTo(-bw, 12); c.bezierCurveTo(-vx, 13.7 + o * 4, vx, 13.7 + o * 4, bw, 12); c.bezierCurveTo(vx, 13.7 * (1 - o) + 8 * o, -vx, 13.7 * (1 - o) + 8 * o, -bw, 12); c.fill(); c.stroke(); c.restore();
    }
    // Quand elle sonnera : [en clair, pour le minuteur replié]
    const hhmm = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
    function second() {
      const o = meal(); if (o && o.run && !st.snz) return ["Après la tétée", "Alarme après la tétée"];
      const t = mine() ? st.at : target(o); return t && t > Date.now() ? ["Sonne à " + hhmm(t), "Alarme à " + hhmm(t)] : ["Au prochain repas", "Alarme au prochain repas"];
    }
    function canvas(cv, W, H) { const d = Math.min(3, Math.max(2, window.devicePixelRatio || 1)); if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); } const c = cv.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); return c; }

    /* ---------- Le tiroir du minuteur de sommeil ---------- */
    let pill = null, dock = null, cv, range, lune, close_, spk, line, full = null, drag = null, fold = 0, told = false;
    const svg = (d, s = 21) => { const e = document.createElementNS("http://www.w3.org/2000/svg", "svg"); Object.entries({ width: s, height: s, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }).forEach(([a, b]) => e.setAttribute(a, b)); const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); e.append(p); return e; };
    const toggle = (label, fn, on_) => h("button", { type: "button", class: "al-sw", role: "switch", "aria-label": label, "aria-checked": on_ ? "true" : "false", onclick: fn }, h("i"));
    const live = () => !!(pill && pill.isConnected && !pill.classList.contains("out"));
    const later = (ms, fn) => { clearTimeout(fold); fold = setTimeout(fn, ms); };
    function build() {
      cv = h("canvas", { "aria-hidden": "true" });
      range = h("input", { type: "range", min: LO, max: HI, step: 5, "aria-label": "Délai de l'alarme après le repas", oninput: () => { setM(+range.value); if (!mine()) arm(true); later(4000, () => shutDock()); } });
      const zone = h("div", { class: "al-zone" });
      dock = h("div", { class: "al-dock", "data-nodrag": true }, cv, range, zone);
      lune = h("button", { type: "button", class: "al-lune", onclick: () => { app.vib(8); app.track("action", "alarme_lune"); openDock(false); } });
      spk = h("button", { type: "button", class: "al-spk", "aria-label": "Sonnerie et volume", onclick: openSound }, svg("M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.300a8 8 0 0 1 0 11.400"));
      close_ = h("button", { type: "button", class: "al-spk al-no", onclick: () => { if (mine()) arm(false); app.track("action", "alarme_non"); app.vib(8); shutDock(); } }, svg("M6 6l12 12M18 6L6 18", 19));
      line = h("span", { class: "al-line2", "aria-hidden": "true" });
      const width = () => dock.clientWidth - 2 * ARC_X, at = (e) => (e.clientX - dock.getBoundingClientRect().left - ARC_X) / width(), onMoon = (e) => Math.abs(at(e) - pos.v) * width() < 46;
      // Un pouce ne va jamais tout droit : le geste commencé ici est à la lune jusqu'au bout, le téléphone ne peut pas le prendre pour un défilement
      ["touchstart", "touchmove"].forEach((t) => zone.addEventListener(t, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }));
      const move = (e) => { const p = cl(at(e) + drag.o); pos.to(p, 34, 0.9); setM(LO + p * (HI - LO), true); };
      zone.addEventListener("pointerdown", (e) => { if (e.button || drag || !op.t) return; clearTimeout(fold); drag = { id: e.pointerId, o: onMoon(e) ? pos.v - at(e) : 0 }; grab.to(1); app.vib(6); try { zone.setPointerCapture(e.pointerId); } catch (er) { /* rien */ } move(e); });
      zone.addEventListener("pointermove", (e) => { if (drag && e.pointerId === drag.id) move(e); });
      const end = (e) => {
        if (!drag || e.pointerId !== drag.id) return; drag = null; grab.to(0); pos.to((st.m - LO) / (HI - LO), 14, 0.6); app.track("action", "alarme_delai");
        if (mine()) { compute(); ripple({}); labels(); } else arm(true);
        later(1150, () => shutDock());
      };
      zone.addEventListener("pointerup", end); zone.addEventListener("pointercancel", end);
      // Toucher ailleurs replie le tiroir, sans rien changer
      document.addEventListener("pointerdown", (e) => { if (op.t && !drag && !full && live() && !pill.contains(e.target)) shutDock(); }, { capture: true, passive: true });
      if (document.fonts && document.fonts.load) document.fonts.load('600 36px "Google Sans Flex"').then(() => paint(), () => {});
    }
    function openDock(first) {
      if (!live() || op.t) return;
      // Prématuré : pas de délai proposé, on demande d'abord celui donné par l'équipe médicale (une fois par enfant)
      if (app.prem && app.prem() && st.cons !== app.childId()) { app.askDelay((m) => { st.cons = app.childId(); setM(m); save(); setTimeout(() => openDock(false), 400); }); return; }
      unlock(); compute(); pos.set((st.m - LO) / (HI - LO)); op.to(1, 9.5, 0.8); fly.to(1, 7.5, 0.84); tick.set(0); tick.to(1);
      if (first && !calm) { col.forEach((c) => c.set(0)); setTimeout(() => { if (op.t) digits(st.m).forEach((d, i) => col[i].to(d)); }, 300); }
      labels(); later(first ? 9000 : 7000, () => shutDock());
    }
    function shutDock() {
      clearTimeout(fold); if (!op.t || drag) return; op.to(0, 8.6, 0.86); fly.to(0, 7.6, 0.84); tick.to(0, 9); labels();
      if (!mine()) return; setTimeout(() => ripple({}), 560);
      if (!told && !app.native) { told = true; setTimeout(() => app.toast("Alarme mise. Laissez Gloups ouvert à l'écran : fermé, il ne peut pas sonner."), 700); }
    }
    function paint() {
      if (pill && pill.isConnected && dock && dock.parentNode === pill) {
        const w = pill.clientWidth, H = lerp(ROW, OPEN, Math.max(0, op.v)), v = H.toFixed(2) + "px"; if (pill.style.height !== v) pill.style.height = v;
        if (w) drawer(canvas(cv, w, OPEN + 16), w, H);
      }
      if (full) paintFull();
    }
    function labels() {
      if (!dock || !pill) return; const [a, b] = second(), set = mine(), open = !!op.t;
      pill.classList.toggle("al-set", set && !open); pill.classList.toggle("al-on", open);
      if (line.textContent !== b) line.textContent = b; range.value = st.m; range.disabled = !open; range.setAttribute("aria-valuetext", app.dur(st.m) + " après le repas. " + a);
      lune.setAttribute("aria-label", set ? b + ". Modifier" : "Mettre une alarme pour le prochain repas"); lune.disabled = open;
      close_.setAttribute("aria-label", set ? "Enlever l'alarme" : "Refermer sans alarme");
    }
    function setM(m, dragging) {
      m = cl(Math.round(m / 5) * 5, LO, HI); if (!dragging) pos.to((m - LO) / (HI - LO), 14, 0.72); if (m === st.m) return;
      st.m = m; st.snz = null; if (st.done) { const t = target(meal()); if (t && t > Date.now()) st.done = null; }
      roll(); compute(); save(); app.vib(m % 30 ? 3 : 10); if (m % 30 === 0) ripple({}); labels();
    }
    function arm(v) {
      unlock(); app.vib(10); st.on = v; st.child = v ? app.childId() : null; st.name = v ? app.childName() : ""; st.snz = st.done = st.at = st.meal = st.one = null; told = told && v;
      if (v) { const o = meal(), t = target(o), old = !o || (t && t <= Date.now()); st.one = old ? "next" : o.id; st.meal = o && o.key; if (old) st.done = st.meal; compute(); }
      save(); on.to(v ? 1 : 0); if (v) setTimeout(() => ripple({}), 260); labels(); app.track("action", v ? "alarme_on" : "alarme_off");
    }
    function option(v) { st.opt = v; if (!v) { st.on = false; st.at = null; on.to(0); op.to(0); fly.to(0); } save(); app.track("action", v ? "alarme_option_on" : "alarme_option_off"); }

    /* ---------- Son : dessiné par le navigateur, aucun fichier à charger ---------- */
    const NOTES = [[523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 783.99], [392, 523.25, 493.88, 392, 329.63, 392], [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5, 0, 0, 0], [880, 880, 880, 0]], GAP = [430, 900, 170, 240], GAIN = [0.035, 0.07, 0.13, 0.22, 0.36], LEN = [1.7, 2.6, 1.3, 0.13], PART = [[[1, 1], [2.01, 0.25], [3.02, 0.1]], [[1, 1], [2.76, 0.3], [5.4, 0.1]], [[1, 1], [2, 0.25]], [[1, 1]]];
    let ac = null, playing = null;
    // iPhone et Chrome n'autorisent le son qu'après un toucher : on le prépare au premier contact
    function unlock() {
      try {
        if (navigator.audioSession) navigator.audioSession.type = playing ? "playback" : "auto"; // en « playback », le son passe même si l'iPhone est en silencieux
        if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); }
        if (ac.state !== "running") { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); }
      } catch (e) { ac = null; }
    }
    document.addEventListener("pointerdown", () => { if (st.on && (!ac || ac.state !== "running")) unlock(); }, { capture: true, passive: true });
    function mute() { if (playing) { clearTimeout(playing.i); playing = null; try { if (navigator.audioSession) navigator.audioSession.type = "auto"; } catch (e) { /* rien */ } } }
    function play(sec, onend) {
      mute(); const me = (playing = { i: 0, n: 0 }), tone = st.tone, seq = NOTES[tone], t0 = Date.now(); unlock();
      const hit = () => {
        if (playing !== me) return; if (Date.now() - t0 > sec * 1000) { mute(); if (snd.t && !rg.t) eye.to(0); if (onend) onend(); return; }
        const f = seq[me.n % seq.length], up = st.ramp ? Math.min(1, 0.3 + (me.n * GAP[tone]) / 8000) : 1; me.n++;
        if (f) {
          amp.s = 5 + st.vol * 2.2 * up; ripple({ v: st.vol * up }); wake(); if (st.vol > 3 && snd.t) eye.to(rg.t ? 1 : 0.9);
          if (ac && ac.state === "running") for (const [m, a] of PART[tone]) {
            const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), v = GAIN[st.vol - 1] * up * a, len = LEN[tone]; if (tone === 2) o.type = "triangle"; o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008);
            if (tone === 3) { g.gain.setValueAtTime(v, t + len - 0.02); g.gain.linearRampToValueAtTime(0, t + len); } else g.gain.exponentialRampToValueAtTime(0.0001, t + len / Math.sqrt(m));
            o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.05);
          }
        }
        me.i = setTimeout(hit, GAP[tone]);
      };
      hit();
    }

    /* ---------- Grand écran : sonnerie et volume, puis l'alarme qui sonne ---------- */
    let ui = null, back = null;
    function openFull(mode) {
      if (full) closeNow(); back = document.activeElement; const c2 = h("canvas", { "aria-hidden": "true" });
      full = h("div", { class: "al-full", role: "dialog", "aria-modal": "true", tabindex: "-1" }, c2); ui = { mode, cv: c2, layer: null }; full.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); if (ui.mode === "son") shut(); } if (e.key === "Tab") { const b = [...full.querySelectorAll("button, input")].filter((x) => !x.closest("[inert]")), i = b.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === b.length - 1) { e.preventDefault(); b[e.shiftKey ? b.length - 1 : 0].focus(); } } });
      layer(mode); document.body.append(full); document.documentElement.classList.add("al-open");
      snd.set(0); fade.set(0); fade.to(1, 14); snd.to(1, 8, 0.86); rg.set(mode === "ring" ? 1 : 0); wake(); full.focus({ preventScroll: true });
    }
    function layer(mode) { ui.mode = mode; const l = mode === "ring" ? ringLayer() : soundLayer(); if (ui.layer) ui.layer.remove(); ui.layer = l; full.append(l); full.setAttribute("aria-label", mode === "ring" ? "Alarme : c'est l'heure du repas" : "Sonnerie et volume"); }
    function closeNow() { if (!full) return; full.remove(); full = ui = null; snd.set(0); rg.set(0); eye.set(0); yawn.set(0); fade.set(1); document.documentElement.classList.remove("al-open"); if (back && back.isConnected && back.focus) back.focus({ preventScroll: true }); back = null; paint(); }
    function shut() { if (!full || ui.closing) return; mute(); ui.closing = true; ui.layer.inert = true; full.classList.add("closing"); eye.to(0); fade.to(0, 14, 1); snd.to(0, 9, 0.96); if (op.t) later(5000, () => shutDock()); if (calm) closeNow(); }
    function paintFull() {
      const a = app.root.getBoundingClientRect(), H = innerHeight, W = a.width;
      if (ui.closing && fade.v < 0.02) { closeNow(); return; }
      full.style.left = a.left + "px"; full.style.width = W + "px"; full.style.opacity = cl(fade.v);
      scene(canvas(ui.cv, W, H), W, H);
      const s = cl(snd.v); ui.layer.style.opacity = cl(s * 2.2 - 1.1); ui.low.style.transform = `translateY(${((1 - cl(snd.v, 0, 1.1)) * 70).toFixed(1)}px)`;
      if (ui.eq) { const b = ui.eq[st.tone]; ui.eq.forEach((g, j) => g.forEach((e, i) => { e.style.transform = `scaleY(${(0.25 + (g === b ? cl(Math.abs(amp.v) * [0.7, 1, 0.55, 0.85][i]) * 0.75 : 0)).toFixed(2)})`; })); }
      if (ui.clock) { const t = new Date(), x = String(t.getHours()).padStart(2, "0") + ":" + String(t.getMinutes()).padStart(2, "0"); if (ui.clock.textContent !== x) ui.clock.textContent = x; }
    }
    function openSound() { unlock(); app.vib(8); app.track("action", "alarme_sonnerie"); clearTimeout(fold); openFull("son"); }
    function soundLayer() {
      const tones = h("div", { class: "al-tones", role: "radiogroup", "aria-label": "Sonnerie" }, TONES.map((t, i) => h("button", { type: "button", role: "radio", onclick: () => { st.tone = i; save(); sync(); app.vib(8); play(5); } }, h("span", { class: "al-eq", "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i")), t)));
      const name = h("b"), bars = h("div", { class: "al-bars", "data-nodrag": true }, Array.from({ length: BARS }, (_, i) => h("i", { vars: { height: 6 + Math.round(34 * Math.pow((i + 1) / BARS, 1.25) * (0.8 + 0.2 * Math.sin(i * 1.9))) + "px" } })));
      const input = h("input", { type: "range", min: 1, max: 5, step: 1, "aria-label": "Volume", oninput: () => vol(+input.value) }); let down = false;
      const vol = (v) => { v = cl(Math.round(v), 1, 5); if (v === st.vol) return; st.vol = v; save(); sync(); app.vib(8); amp.s = 6 + v * 2; play(3); };
      const pick = (e) => { const r = bars.getBoundingClientRect(); vol(Math.ceil(cl((e.clientX - r.left) / r.width, 0.01, 1) * 5)); };
      bars.addEventListener("pointerdown", (e) => { down = true; try { bars.setPointerCapture(e.pointerId); } catch (er) { /* rien */ } pick(e); }); bars.addEventListener("pointermove", (e) => { if (down) pick(e); }); ["pointerup", "pointercancel"].forEach((t) => bars.addEventListener(t, () => { down = false; }));
      const ramp = toggle("Commence doucement", () => { st.ramp = !st.ramp; save(); sync(); app.vib(8); play(6); }, st.ramp);
      const sync = () => { [...tones.children].forEach((b, i) => b.setAttribute("aria-checked", i === st.tone ? "true" : "false")); name.textContent = VOL[st.vol - 1]; input.value = st.vol; input.setAttribute("aria-valuetext", VOL[st.vol - 1]); [...bars.children].forEach((b, i) => b.classList.toggle("on", i < (BARS * st.vol) / 5)); ramp.setAttribute("aria-checked", st.ramp ? "true" : "false"); };
      ui.low = h("div", { class: "al-low" }, tones,
        h("div", { class: "al-vol" }, h("div", { class: "al-row" }, h("span", { text: "Volume" }), name), bars, input, h("small", { text: app.native ? "Dépend aussi du volume des sonneries, dans les Réglages de l'iPhone." : "Dépend aussi du volume du téléphone. L'alarme ne sonne que si Gloups reste ouvert à l'écran, qui s'assombrit tout seul." })),
        h("div", { class: "al-row al-line" }, h("span", { text: "Commence doucement" }), ramp),
        h("button", { type: "button", class: "al-big", onclick: () => (app.native ? tryNative() : ring(true)) }, app.native ? "Essayer dans 10 secondes" : "Faire sonner pour essayer"),
        h("button", { type: "button", class: "al-quiet", onclick: () => { const was = mine(); option(false); shut(); app.redraw(); app.toast("Alarme du repas désactivée. Pour la retrouver : Famille, puis Réglages et aide.", { action: { label: "Annuler", fn: () => { option(true); app.redraw(); if (was) arm(true); } } }); } }, "Désactiver l'alarme du repas"));
      ui.eq = [...tones.children].map((b) => [...b.querySelectorAll(".al-eq i")]); ui.clock = null; sync();
      return h("div", { class: "al-layer" }, h("div", { class: "al-head" }, h("h2", { text: "Sonnerie" }), h("button", { type: "button", class: "al-x", "aria-label": "Fermer", onclick: shut }, svg("M6 6l12 12M18 6L6 18", 20))), ui.low);
    }
    function ringLayer() {
      ui.eq = null; ui.clock = h("div", { class: "al-clock" }); const test = ui.test, close = () => { if (test) { mute(); eye.to(0); yawn.to(0); rg.to(0, 7, 0.95); layer("son"); } else shut(); };
      ui.low = h("div", { class: "al-low" },
        h("button", { type: "button", class: "al-big", onclick: () => { if (test) return close(); finish(); shut(); app.track("action", "alarme_noter"); app.openFeed(st.child); } }, test ? "Le volume me convient" : "Noter le repas"),
        test ? null : h("button", { type: "button", class: "al-soft", onclick: () => { st.snz = Date.now() + 15 * MIN; st.done = null; compute(); labels(); app.track("action", "alarme_15min"); shut(); app.toast("L'alarme sonnera de nouveau dans 15 minutes."); } }, "Sonner de nouveau dans 15 min"),
        h("button", { type: "button", class: "al-quiet", onclick: () => { if (test) return close(); finish(); shut(); app.toast("Alarme arrêtée. Elle se remettra au prochain repas noté dans la nuit."); } }, test ? "Revenir aux réglages" : "Arrêter"));
      return h("div", { class: "al-layer al-ring" }, h("div", { class: "al-top" }, ui.clock, h("h2", { text: test ? "Essai de l'alarme" : "C'est l'heure du repas" }), h("p", { text: test ? "Réglez aussi le volume du téléphone." : (st.name || app.childName()) + " · " + app.dur(st.m) + " après le dernier" })), ui.low);
    }
    // Le vrai essai : la même alarme système, avec le vrai volume. Il faut verrouiller l'iPhone pour la voir comme la nuit.
    function tryNative() { mute(); app.vib(12); app.track("action", "alarme_essai"); app.native.test(file()).then(() => app.toast("Verrouillez l'iPhone maintenant : l'alarme d'essai sonne dans 10 secondes."), refused); }
    function finish() { st.snz = null; st.done = st.meal; st.at = null; save(); labels(); paint(); }
    function ring(test) {
      if (test && full) { ui.test = true; layer("ring"); rg.to(1, 6, 0.9); } else { const v = document.activeElement; if (v && v.blur) v.blur(); openFull("ring"); }
      yawn.to(1, 6); setTimeout(() => { if (full) { yawn.to(0); eye.to(1); } }, 900); play(test ? 60 : 300); app.vib(20);
    }
    /* ---------- Veille : tant que l'alarme est mise, l'écran ne se verrouille pas ; après une minute sans toucher, il devient noir ---------- */
    let lock = null, asking = false, veil = null, idle = Date.now();
    const HOLD = "wakeLock" in navigator && !app.native, IDLE = 60000;
    const armed = () => st.opt && st.on && !!st.at && st.at > Date.now() - LATE;
    // Batterie faible ou navigateur ancien : l'écran peut se verrouiller, donc l'alarme peut ne pas sonner. On le dit une fois par activation.
    let warned = false;
    function unsure() { if (warned || app.native || !armed() || document.visibilityState !== "visible") return; warned = true; app.toast("Votre téléphone peut verrouiller l'écran : l'alarme risque de ne pas sonner. Gardez aussi une alarme du téléphone.", { error: true }); }
    function hold() {
      if (!armed()) warned = false; else if (!HOLD) unsure();
      const want = HOLD && document.visibilityState === "visible" && (armed() || (full && ui.mode === "ring"));
      if (want && !lock && !asking) { asking = true; navigator.wakeLock.request("screen").then((l) => { asking = false; lock = l; l.addEventListener("release", () => { if (lock === l) lock = null; }); }, () => { asking = false; unsure(); }); }
      if (!want && lock) { const l = lock; lock = null; l.release().catch(() => {}); }
      if (veil && (!armed() || full)) unveil();
      if (!veil && lock && armed() && !full && Date.now() - idle > IDLE && !app.typing()) {
        veil = h("div", { class: "al-veil", role: "button", tabindex: "-1", "aria-label": "Alarme mise. Toucher pour revenir à Gloups" }, h("div", null, h("b"), h("span")));
        veil.addEventListener("click", (e) => { e.stopPropagation(); unveil(); }); document.body.append(veil); dim();
      }
    }
    function dim() {
      if (!veil) return; const p = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }, box = veil.firstChild;
      box.firstChild.textContent = p(Date.now()); box.lastChild.textContent = "Alarme à " + p(st.at);
      box.style.translate = "0 " + ((Math.floor(Date.now() / MIN) % 9) - 4) * 9 + "px"; // l'heure se déplace un peu chaque minute, pour ménager les écrans OLED
    }
    function unveil() { idle = Date.now(); if (!veil) return; const v = veil; veil = null; v.classList.add("out"); setTimeout(() => v.remove(), calm ? 0 : 300); }
    ["pointerdown", "keydown", "wheel"].forEach((t) => document.addEventListener(t, () => { idle = Date.now(); }, { capture: true, passive: true }));

    // Chaque seconde : est-ce l'heure ? Au retour dans l'app, on attend que les saisies de l'autre parent soient arrivées.
    let seen = Date.now(), minute = 0;
    document.addEventListener("visibilitychange", () => { seen = idle = Date.now(); if (document.visibilityState === "visible") { minute = 0; paint(); } });
    setInterval(() => {
      hold(); dim();
      const now = Date.now(), m = Math.floor(now / MIN); if (m !== minute) { minute = m; if (!drag) { labels(); wake(); } }
      if (!st.opt || !st.on || !st.at || now < st.at || now - seen < 4000 || drag || (full && ui.mode === "ring" && !ui.test) || !app.ready()) return;
      if (app.native && now < st.at + 5000) return; // laisse l'iPhone sonner avant de tourner la page
      if (app.native) { st.done = st.meal; st.snz = null; st.at = null; save(); labels(); wake(); app.track("action", "alarme_sonne"); return; }
      if (now - st.at > LATE) { st.done = st.meal; st.snz = null; st.at = null; save(); labels(); wake(); app.toast("L'alarme n'a pas sonné : Gloups était fermé. Elle se remettra au prochain repas noté.", { error: true }); app.track("action", "alarme_manquee"); return; }
      app.track("action", "alarme_sonne"); st.done = st.meal; st.snz = null; st.at = null; save(); if (full) closeNow(); ring(false);
    }, 1000);

    return {
      // Rappelé à chaque rendu de l'app, quel que soit l'écran
      sync() { if (!st.opt || !able || drag) return; const moved = compute(); on.to(mine() ? 1 : 0); if (!live() && op.t) { clearTimeout(fold); op.set(0); fly.set(0); } labels(); if (moved && live()) ripple({}); wake(); },
      // Minuteur de sommeil lancé sur cet appareil : la nuit, il se déplie une fois pour proposer l'alarme
      asks: () => !(app.prem && app.prem() && st.cons !== app.childId()) && st.opt && able && !!MOON && night(Date.now()) && !(mine() && st.at),
      propose() { const o = meal(); if (!this.asks() || !o || (!o.run && (st.from === "fin" ? o.end : o.start) + HI * MIN <= Date.now())) return; setTimeout(() => { if (live() && !full && this.asks()) { app.track("action", "alarme_proposee"); openDock(true); } }, 720); },
      // La pastille du sommeil en cours reçoit le tiroir, la petite lune et l'heure de l'alarme
      pill(el) {
        if (!st.opt || !able || !MOON) return; if (!dock) build(); pill = el; el.classList.add("al-pill"); el.prepend(dock); el.append(lune);
        el.querySelector(".txt").append(line); const acts = el.querySelector(".acts"); acts.prepend(spk, close_); el.style.height = lerp(ROW, OPEN, Math.max(0, op.v)) + "px"; labels(); Promise.resolve().then(paint);
      },
      busy: () => !!drag,
      state: st,
      settings() {
        if (!able) return null;
        const seg = h("div", { class: "seg", role: "group", "aria-label": "Compter le délai depuis" });
        [["début", "Début du repas"], ["fin", "Fin du repas"]].forEach(([v, t]) => seg.append(h("button", { type: "button", "aria-pressed": st.from === v ? "true" : "false", onclick: () => { st.from = v; st.done = null; compute(); save(); [...seg.children].forEach((b, i) => b.setAttribute("aria-pressed", (i ? "fin" : "début") === v ? "true" : "false")); }, text: t })));
        const p2 = (n) => String(n).padStart(2, "0"), txt = (m) => p2(Math.floor(m / 60)) + ":" + p2(m % 60), hint = h("p", { class: "small muted" });
        const say = () => { hint.textContent = st.w0 === st.w1 ? "Proposée à toute heure." : `Un sommeil lancé entre ${txt(st.w0)} et ${txt(st.w1)} propose l'alarme. Elle suit ensuite les repas, et s'arrête en dehors de ces heures.`; };
        const time = (key, label) => h("label", { class: "field" }, h("span", { text: label }), h("input", { class: "input", type: "time", value: txt(st[key]), "aria-label": "Proposer l'alarme " + label.toLowerCase(), onchange: (e) => { const m = /^(\d\d):(\d\d)/.exec(e.target.value); if (!m) { e.target.value = txt(st[key]); return; } st[key] = +m[1] * 60 + +m[2]; compute(); save(); say(); app.track("action", "alarme_heures"); } })); say();
        const more = h("div", { class: "al-prefs", hidden: !st.opt }, h("div", { class: "al-hours" }, time("w0", "À partir de"), time("w1", "Jusqu'à")), hint, h("div", { class: "field" }, h("span", { text: "Compter le délai depuis" }), seg),
          h("button", { type: "button", class: "btn full", onclick: openSound, text: "Sonnerie et volume" }));
        return [app.switchBtn(st.opt, "Alarme du prochain repas", "Proposée quand vous lancez un sommeil la nuit", (v) => { option(v); more.hidden = !v; }), more];
      }
    };
  };
})();
