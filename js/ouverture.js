/* Gloups · animations d'ouverture.
   Pendant le chargement, une scène dessinée joue sur un canvas posé au-dessus de l'app ; quand l'accueil est prêt,
   elle se transforme en accueil. Cinq scènes, une différente à chaque ouverture, dans l'ordre.
   Chaque image est une fonction du temps : t = introduction (s), w = horloge continue (respiration, attente),
   x = secondes depuis que l'accueil est prêt (-1 avant). R = positions des éléments réels de l'accueil. */
(function () {
  "use strict";
  const FORCE = window.GLOUPS_OUV; // banc de test uniquement : "off" ou numéro de la scène
  if (FORCE === "off" || !window.Path2D || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const C = { nuit: "#1F4A3A", creme: "#F4EFE4", lait: "#FFFDF8", miel: "#E9B97A", repas: "#A8661A", couche: "#2B7262", dodo: "#5A50A0" };
  const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
    lerp = (a, b, k) => a + (b - a) * k,
    seg = (t, a, b) => cl((t - a) / (b - a));
  const io = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
    out = (k) => 1 - Math.pow(1 - k, 3),
    out5 = (k) => 1 - Math.pow(1 - k, 5),
    inn = (k) => k * k * k,
    sin = (k) => 0.5 - 0.5 * Math.cos(Math.PI * k);
  // ressort doux, sans secousse : dépasse une fois puis se pose
  const spr = (t, f = 7, d = 6) => (t <= 0 ? 0 : 1 - Math.exp(-d * t) * (Math.cos(f * t) + (d / f) * Math.sin(f * t)));
  const bump = (k) => Math.sin(Math.PI * cl(k));
  const mix = (a, b, k) => {
    const p = (s) => [1, 3, 5].map((i) => parseInt(s.substr(i, 2), 16)),
      A = p(a),
      B = p(b);
    return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k)))})`;
  };
  const MOON = new Path2D("M8 0a10 10 0 1 0 8 15.5a8 8 0 1 1-8-15.5z");
  const TEAT = new Path2D("M5.2 6c0-4 .9-6 1.8-6s1.8 2 1.8 6z"),
    MARKS = new Path2D("M4 15h4M4 19h3");
  // rectangle arrondi (roundRect n'existe pas avant Safari 16)
  const rrect = (p, x, y, w, h, r) => {
    p.moveTo(x + r, y);
    p.arcTo(x + w, y, x + w, y + h, r);
    p.arcTo(x + w, y + h, x, y + h, r);
    p.arcTo(x, y + h, x, y, r);
    p.arcTo(x, y, x + w, y, r);
    p.closePath();
  };
  const BODY = new Path2D(),
    RING = new Path2D();
  rrect(BODY, 1, 9.6, 12, 17, 4);
  rrect(RING, 2.2, 5.6, 9.6, 3.4, 1.5);
  const PIC = {
    repas: new Path2D("M12 3.5c3.2 4 5.6 7 5.6 10.4a5.6 5.6 0 0 1-11.2 0C6.4 10.5 8.8 7.5 12 3.5z"),
    couche: new Path2D("M4 7.2h16c.6 0 1 .5 1 1.1-.2 5.9-3.9 10.2-9 10.2s-8.8-4.3-9-10.2c0-.6.4-1.1 1-1.1z"),
    dodo: new Path2D("M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"),
  };
  const rnd = (() => {
    let s = 7;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  })();
  const SKY = Array.from({ length: 34 }, () => ({ x: rnd(), y: rnd() * 0.86, r: 0.55 + rnd() * 1.1, p: rnd() * 6.3, d: rnd() }));

  function kit(c, W, H, R) {
    const u = H * 0.0020413,
      cx = W / 2,
      cy = H / 2,
      hx = cx - 4 * u,
      hy = cy + 7 * u; // mêmes mesures que l'écran de lancement iOS
    const g = { c, W, H, R, u, cx, cy, hx, hy, X: (x) => cx + (x - 50) * u, Y: (y) => cy + (y - 50) * u, diag: Math.hypot(W, H) };
    g.bg = (col = C.nuit) => {
      c.fillStyle = col;
      c.fillRect(0, 0, W, H);
    };
    g.disc = (x, y, r, col, a = 1) => {
      if (r <= 0 || a <= 0) return;
      c.globalAlpha = a;
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
      c.globalAlpha = 1;
    };
    // ouvre une fenêtre sur l'accueil : le crème de l'app est exactement celui du bébé et du lait
    g.hole = (f) => {
      c.save();
      c.globalCompositeOperation = "destination-out";
      c.fillStyle = "#000";
      c.beginPath();
      f(c);
      c.fill();
      c.restore();
    };
    g.cam = (z, f) => {
      c.save();
      c.translate(cx, cy);
      c.scale(z, z);
      c.translate(-cx, -cy);
      f();
      c.restore();
    };
    g.stars = (a, w) => {
      [
        [20, 20, 1.6, 0.8],
        [30, 11, 1.1, 0.6],
        [86, 40, 1.2, 0.7],
      ].forEach(([x, y, r, o], i) => g.disc(g.X(x), g.Y(y), r * u, C.creme, o * a * (w ? 1 - 0.35 * (0.5 - 0.5 * Math.cos(w * 1.7 + i * 2)) : 1)));
    };
    g.sky = (k, w, a = 1) =>
      SKY.forEach((s) => {
        const x = s.x * W,
          y = s.y * H,
          d = Math.hypot(x - cx, y - cy) / g.diag,
          b = out(seg(k, d * 1.1, d * 1.1 + 0.3));
        if (Math.hypot(x - hx, y - hy) < 36 * u || Math.hypot(x - W * 0.76, y - H * 0.2) < 24 * u || (Math.abs(x - cx) < 32 * u && y > hy && y < hy + 72 * u)) return;
        g.disc(x, y, s.r * u * b, C.creme, a * b * (0.28 + 0.4 * (0.5 + 0.5 * Math.sin(w * 1.5 + s.p))));
      });
    g.moon = (x = g.X(81.2 - 1), y = g.Y(17), s = 1, o = {}) => {
      const { a = 1, rot = 0, full = 0, col = C.miel } = o;
      if (a <= 0) return;
      c.save();
      c.globalAlpha = a;
      c.translate(x, y);
      c.rotate(rot);
      c.scale(u * 0.9 * s, u * 0.9 * s);
      c.translate(-8, -10);
      c.fillStyle = col;
      c.fill(MOON);
      if (full > 0) {
        c.globalAlpha = a * full;
        c.beginPath();
        c.arc(8, 10, 10, 0, 7);
        c.fill();
      }
      c.restore();
    };
    g.bottle = (x = g.X(84.53), y = g.Y(74.84), o = {}) => {
      const { rot = 16, s = 1, a = 0.9, milk = -1, teat = 0 } = o;
      if (a <= 0) return;
      c.save();
      c.globalAlpha = a;
      c.translate(x, y);
      c.rotate((rot * Math.PI) / 180);
      c.scale(0.85 * u * s, 0.85 * u * s);
      c.translate(-7, -13);
      c.strokeStyle = C.creme;
      c.lineWidth = 1.6;
      c.lineJoin = c.lineCap = "round";
      if (milk >= 0) {
        c.save();
        c.fillStyle = C.nuit;
        c.fill(BODY);
        c.clip(BODY);
        c.fillStyle = C.lait;
        c.globalAlpha = a * cl(milk * 8);
        c.fillRect(0, 9, 14, 18.5 * milk);
        c.restore();
      }
      if (teat) {
        c.fillStyle = C.miel;
        c.globalAlpha = a * teat;
        c.fill(TEAT);
        c.globalAlpha = a;
      }
      if (teat < 1) {
        c.globalAlpha = a * (1 - teat);
        c.stroke(TEAT);
        c.globalAlpha = a;
      }
      if (teat) {
        c.fillStyle = C.nuit;
        c.fill(RING);
      }
      c.stroke(RING);
      c.stroke(BODY);
      if (milk < 0.3) c.stroke(MARKS);
      else {
        c.strokeStyle = C.nuit;
        c.globalAlpha = a * 0.55;
        c.stroke(MARKS);
      }
      c.restore();
    };
    // le bébé. eye 0 = dort, 1 = ouvert ; joy = yeux rieurs ; open = bouche ; turn = tourne la tête ; sx/sy = souplesse
    g.baby = (o = {}) => {
      const {
        x = hx,
        y = hy,
        s = 1,
        rot = 0,
        eye = 0,
        joy = 0,
        open = 0,
        turn = 0,
        look = 0,
        sx = 1,
        sy = 1,
        hair = 0,
        blush = 1,
        face = 1,
        skin = 1,
        col = C.creme,
        ink = C.nuit,
        a = 1,
        hairA = 1,
      } = o;
      c.save();
      c.globalAlpha = a;
      c.translate(x, y);
      c.rotate(rot);
      c.scale(u * s * sx, u * s * sy);
      c.lineCap = c.lineJoin = "round";
      if (hairA > 0) {
        c.save();
        c.globalAlpha = a * hairA;
        c.translate(0, -25.5);
        c.rotate(hair);
        c.strokeStyle = col;
        c.lineWidth = 3.6;
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(4, -5.5, 3, -10.5, -1, -13.5);
        c.stroke();
        c.restore();
      }
      if (skin) {
        c.fillStyle = col;
        c.beginPath();
        c.arc(0, 0, 26, 0, 7);
        c.fill();
      }
      if (face > 0) {
        c.globalAlpha = a * face;
        const T = (px, py) => {
          const k = 1 - Math.abs(turn) * 0.16 * (px * turn < 0 ? 0 : 1);
          return [px * k + turn * 9, py + look];
        };
        [-1, 1].forEach((q) => {
          const [mx, my] = T(q * 14, 7.5);
          c.fillStyle = C.miel;
          c.beginPath();
          c.ellipse(mx, my, 3.6 * blush * (q * turn > 0 ? 0.85 : 1), 3.6 * blush, 0, 0, 7);
          c.fill();
          const e = cl(eye) * (1 - joy),
            w = lerp(5, 0.05, e),
            [ex, ey] = T(q * 8, 0);
          c.strokeStyle = ink;
          c.lineWidth = lerp(3.6, 5.4, e);
          c.beginPath();
          const cv = lerp(4.6, -5.6, joy) * (1 - e);
          c.moveTo(ex - w, ey - 1 + joy * 2.5 + e * 1.5);
          c.quadraticCurveTo(ex, ey - 1 + cv + joy * 2.5 + e * 1.5, ex + w, ey - 1 + joy * 2.5 + e * 1.5);
          c.stroke();
        });
        const [bx, by] = T(0, 12),
          bw = lerp(4, 2.5, cl(open)) + joy * 1.2;
        c.strokeStyle = c.fillStyle = ink;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(bx - bw, by);
        const vx = lerp(0.33, 1.05, cl(open)) * bw,
          vd = 1.67 + joy * 1.35,
          vo = open * 4;
        c.bezierCurveTo(bx - vx, by + vd + vo, bx + vx, by + vd + vo, bx + bw, by);
        c.bezierCurveTo(bx + vx, by + vd * (1 - cl(open)) - vo, bx - vx, by + vd * (1 - cl(open)) - vo, bx - bw, by);
        c.fill();
        c.stroke();
      }
      c.restore();
    };
    // le mot, lettre par lettre
    g.word = (y, p, o = {}) => {
      const { a = 1, col = C.creme, size = 17 * u } = o;
      if (a <= 0) return;
      c.font = `700 ${size}px "Google Sans Flex",system-ui,sans-serif`;
      c.textBaseline = "alphabetic";
      const s = "Gloups",
        tw = c.measureText(s).width;
      c.fillStyle = col;
      for (let i = 0; i < 6; i++) {
        const k = p - i * 0.055;
        if (k <= 0) continue;
        c.globalAlpha = a * cl(k * 7);
        c.fillText(s[i], cx - tw / 2 + c.measureText(s.slice(0, i)).width, y + (1 - spr(k, 8, 8)) * size * 0.55);
      }
      c.globalAlpha = 1;
    };
    g.breath = (w) => Math.sin(w * 2.1) * 0.009;
    return g;
  }

  // Arrivée des blocs de l'accueil : renvoie l'opacité, le décalage et la rotation d'un bloc.
  // b.kind = top, bloc, tuile, frise (carte « Aujourd'hui »), barre, plus ; b.i = rang dans la page ; b.n = numéro de tuile.
  const rise = (x, at, i, d = 26) => ({ o: cl((x - at - i * 0.055) * 5), y: (1 - spr(x - at - i * 0.055, 6.5, 8)) * d });
  const RANK = (b) => (b.kind === "barre" ? 2 : b.kind === "plus" ? 3 : Math.min(b.i, 6));
  const DEPTH = (b, d) => (b.kind === "barre" ? 70 : d);
  const settle = (x, at, d) => (b) => rise(x, at, RANK(b), DEPTH(b, d));

  const SCENES = [
    {
      id: "tetee",
      I: 1.95,
      E: 1.0,
      draw(g, t, w, x) {
        const { u, hx, hy, X, Y } = g,
          e = x < 0 ? 0 : x;
        g.bg();
        g.cam(1 + 0.5 * io(seg(t, 0, 0.75)), () => {
          const tn = io(seg(t, 0.05, 0.45)) - io(seg(t, 1.2, 1.55)),
            op = io(seg(t, 0.12, 0.42)) * (1 - io(seg(t, 1.15, 1.35)));
          const g1 = bump((t - 0.52) / 0.3),
            g2 = bump((t - 0.86) / 0.3),
            gl = g1 + g2,
            joy = io(seg(t, 1.25, 1.5)),
            hap = t > 1.3 ? spr(t - 1.3, 8, 6) : 0;
          const f = 1 - seg(e, 0, 0.22);
          g.stars(f, w);
          g.moon(undefined, undefined, 1, { a: f, rot: Math.sin(w * 1.3) * 0.04 * seg(t, 0, 0.5) });
          const br = g.breath(w) * seg(t, 1.5, 1.9),
            grow = io(seg(e, 0.08, 0.8)),
            by = hy - gl * 0.6 * u - bump((t - 1.3) / 0.42) * 3.2 * u;
          const face = {
            x: hx,
            y: by,
            turn: tn,
            open: op * (1 - gl * 0.55),
            joy,
            blush: 1 + 0.18 * gl + 0.14 * joy,
            look: -1.5 * op,
            sx: 1 + gl * 0.022 + br,
            sy: 1 - gl * 0.022 - br,
            hair: -tn * 0.22 + gl * 0.1 + (1 - hap) * 0.0 + Math.sin(w * 2.1) * 0.05 * joy,
            rot: tn * 0.03,
          };
          g.baby(face);
          // le biberon vient à la bouche, en arc, et repart
          const k = io(seg(t, 0, 0.46)),
            b = io(seg(t, 1.18, 1.62)),
            rx = X(84.53),
            ry = Y(74.84),
            q = k - b;
          const mxx = hx + (10 + 13.2) * u,
            myy = hy + 12.5 * u;
          g.bottle(lerp(rx, mxx, q), lerp(ry, myy, q) + bump(q) * 3 * u - 0, {
            rot: lerp(16, -86, q) + gl * 3,
            milk: lerp(1, 0.12, io(seg(t, 0.5, 1.18))) * 1 * cl(seg(t, 0.02, 0.2)),
            teat: cl(q * 3) * (q > 0 ? 1 : 0),
            a: lerp(0.9, 1, q) * f,
          });
          g.word(hy + 50 * u, t - 1.32, { a: 1 - seg(e, 0, 0.2) });
          if (e > 0) {
            const r = lerp(26 * u, g.diag * 0.62, grow);
            g.disc(hx, lerp(by, g.cy, grow), r, C.creme);
            g.baby({ ...face, x: hx, y: lerp(by, g.cy, grow), s: r / (26 * u), skin: 0, face: 1 - seg(e, 0.1, 0.5), hairA: 1 - seg(e, 0.1, 0.35) });
            if (e > 0.4) g.hole((c) => c.arc(hx, lerp(by, g.cy, grow), r + 1, 0, 7));
            if (e > 0.4) {
              g.baby({ ...face, x: hx, y: lerp(by, g.cy, grow), s: r / (26 * u), skin: 0, face: 1 - seg(e, 0.1, 0.5), hairA: 0 });
            }
          }
        });
      },
      home: (x) => ({ block: settle(x, 0.42, 34) }),
    },

    {
      id: "jour",
      fits: (R) => R.av && R.fab,
      I: 1.6,
      E: 1.35,
      draw(g, t, w, x) {
        const { u, W, H, cx, hx, hy, R } = g,
          e = x < 0 ? 0 : x;
        g.bg();
        const hill = (k, y, h, col, ph) => {
          const c = g.c;
          c.fillStyle = col;
          c.beginPath();
          c.moveTo(0, H);
          for (let i = 0; i <= 20; i++) {
            const p = i / 20;
            c.lineTo(p * W, H * (1 - y * k) - Math.sin(p * 3.1 + ph) * h * H * k);
          }
          c.lineTo(W, H);
          c.fill();
        };
        const hk = out(seg(t, 0.05, 1.1));
        hill(hk, 0.1, 0.07, "#1A4134", 0.2);
        hill(hk, 0.05, 0.06, "#163A2E", 1.7);
        g.sky(t * 1.05, w, 1 - seg(e, 0, 0.35));
        g.stars(1 - seg(e, 0, 0.3), w);
        g.bottle(undefined, undefined, { a: 0.9 * (1 - seg(t, 0.1, 0.5)) });
        // étoile filante
        const s = seg(t, 0.75, 1.25);
        if (s > 0 && s < 1) {
          const c = g.c,
            q = out(s),
            x0 = W * 0.1 + q * W * 0.52,
            y0 = H * 0.14 + q * H * 0.1,
            l = W * 0.2 * bump(s),
            gr = c.createLinearGradient(x0 - l, y0 - l * 0.4, x0, y0);
          gr.addColorStop(0, "rgba(244,239,228,0)");
          gr.addColorStop(1, "#F4EFE4");
          c.strokeStyle = gr;
          c.lineWidth = 0.9 * u;
          c.lineCap = "round";
          c.beginPath();
          c.moveTo(x0 - l, y0 - l * 0.4);
          c.lineTo(x0, y0);
          c.stroke();
        }
        const word = 1 - seg(e, 0, 0.2);
        g.word(hy + 56 * u, t - 0.75, { a: word });
        // l'aube : une grande courbe de lumière monte de l'horizon
        const d = io(seg(e, 0.1, 0.92)),
          rr = H * 1.25,
          yy = H + rr - d * (H + rr * 0.32);
        if (e > 0.1) {
          [
            [60, 0.18],
            [34, 0.3],
            [14, 0.75],
          ].forEach(([p, a]) => g.disc(cx, yy, rr + p * u * 0.8 * bump(d * 0.9 + 0.1), C.miel, a));
          g.hole((c) => c.arc(cx, yy, rr, 0, 7));
        }
        // bébé : respire, puis file vers son avatar
        const hv = io(seg(e, 0.22, 0.86)),
          av = R.av || { x: hx, y: hy, r: 10 },
          br = g.breath(w),
          wake = io(seg(e, 0, 0.2));
        const px = lerp(hx, av.x, hv),
          py = lerp(hy + Math.sin(w * 1.4) * 1.2 * u * seg(t, 0, 0.6), av.y, hv) - bump(hv) * H * 0.03,
          sc = lerp(1 + 0.25 * io(seg(t, 0, 1)), av.r / (26 * u), hv);
        g.baby({
          x: px,
          y: py,
          s: sc,
          eye: wake,
          sx: 1 + br,
          sy: 1 - br,
          hair: Math.sin(w * 1.4 + 0.6) * 0.08 * seg(t, 0, 0.6) - bump(hv) * 0.5,
          col: mix(C.creme, R.childColor || C.couche, io(seg(e, 0.33, 0.53))),
          ink: mix(C.nuit, C.creme, io(seg(e, 0.35, 0.5))),
          face: 1 - seg(e, 0.72, 0.86),
          hairA: 1 - seg(e, 0.7, 0.84),
          a: 1 - seg(e, 0.95, 1.05),
        });
        // la lune : monte, se balance, puis descend devenir le bouton +
        const mk = io(seg(t, 0.1, 1.2)),
          mv = io(seg(e, 0.05, 0.85)),
          F = R.fab || { x: cx, y: H, r: 30 },
          m0 = [g.X(80.2), g.Y(17)],
          m1 = [W * 0.76, H * 0.2],
          ax = lerp(m0[0], m1[0], mk),
          ay = lerp(m0[1], m1[1], mk);
        const cxr = W * 1.02,
          cyr = H * 0.62,
          Q = (a, b, c, k) => (1 - k) * (1 - k) * a + 2 * k * (1 - k) * b + k * k * c;
        const mx = Q(ax, cxr, F.x, mv),
          my = Q(ay, cyr, F.y, mv),
          ms = lerp(lerp(1, 2.1, mk), F.r / (9 * u), mv);
        if (e <= 0.1 || mv < 0.6) [2.3, 1.65].forEach((q, i) => g.disc(mx, my, 9 * u * ms * q, C.miel, 0.07 * mk * (1 - seg(e, 0, 0.35))));
        g.moon(mx, my, ms, {
          rot: Math.sin(w * 1.1) * 0.07 * mk * (1 - mv) + mv * 2.6,
          full: io(seg(e, 0.3, 0.7)),
          col: mix(C.miel, C.nuit, io(seg(e, 0.62, 0.9))),
          a: 1 - seg(e, 1.02, 1.1),
        });
        // les étoiles tombent dans la frise du jour
        R.dots.forEach((p, i) => {
          const s0 = 0.3 + (i * 0.36) / Math.max(R.dots.length, 8),
            k = seg(e, s0, s0 + 0.52);
          if (e <= 0 && t < 0.2) return;
          const o = SKY[(i * 4 + 1) % 34],
            sx = o.x * W,
            sy = o.y * H * 0.45;
          if (k <= 0) {
            return;
          }
          const q = inn(k) * 0.6 + sin(k) * 0.4,
            xx = lerp(sx, p.x, out(k)),
            yy = lerp(sy, p.y, q),
            a = 1 - seg(e, 1.12, 1.2);
          g.disc(xx, yy, lerp(1.4 * u, p.r, k) * (1 + 0.5 * bump(seg(e, s0 + 0.45, s0 + 0.75))), mix(C.miel, p.c, seg(k, 0.55, 1)), a * cl(k * 6));
        });
      },
      home: (x) => ({
        block: (b) => (b.kind === "plus" ? { o: seg(x, 1, 1.06), y: 0 } : settle(x, 0.42, 30)(b)),
        avatar: seg(x, 0.92, 1),
        dots: seg(x, 1.08, 1.14),
        plus: { o: seg(x, 0.85, 1.05), rot: (1 - out(seg(x, 0.85, 1.25))) * -90 },
      }),
    },

    {
      id: "bain",
      I: 1.75,
      E: 1.15,
      draw(g, t, w, x) {
        const { u, W, H, X, Y, hx, hy, c } = g,
          e = x < 0 ? 0 : x;
        g.bg();
        const f = 1 - seg(e, 0.1, 0.5);
        g.stars(f, w);
        g.sky(t * 0.8, w, 0.7 * f);
        g.moon(X(80.2), Y(17) - out(seg(t, 0, 1.4)) * 16 * u, 1 + 0.35 * out(seg(t, 0, 1.4)), { a: f, rot: Math.sin(w * 1.2) * 0.06 });
        const up = spr(t - 0.05, 2.6, 2.7),
          am = lerp(15, 6, seg(t, 0.4, 1.7)) * u * seg(t, 0, 0.35),
          ex = io(seg(e, 0, 0.86));
        const lv = lerp(lerp(H + 14 * u, hy + 19 * u, up), -34 * u, ex),
          A = am + bump(ex) * 9 * u;
        const S = (px, ph, k = 1) => Math.sin((px / W) * 4.4 + w * 2.1 + ph) * A * 0.55 * k + Math.sin((px / W) * 7.9 - w * 1.6 + ph * 2) * A * 0.24 * k;
        const wave = (y, ph, k) => {
          c.moveTo(-2, H + 2);
          for (let i = 0; i <= 36; i++) {
            const px = (i / 36) * (W + 4) - 2;
            c.lineTo(px, y + S(px, ph, k));
          }
          c.lineTo(W + 2, H + 2);
          c.closePath();
        };
        const back = (y, ph, k, col) => {
          c.fillStyle = col;
          c.beginPath();
          wave(y, ph, k);
          c.fill();
        };
        back(lv - 9 * u - bump(ex) * 8 * u, 2.1, 1.1, "#3F6353");
        back(lv - 4.5 * u - bump(ex) * 4 * u, 1.1, 1, "#CDBE9C");
        // le biberon flotte derrière
        const bx = X(86),
          byy = lv + S(X(86), 1.1) - 6 * u,
          fl = io(seg(t, 0.3, 0.95));
        g.bottle(lerp(X(84.53), bx, fl), lerp(Y(74.84), Math.min(byy, H), fl), { rot: lerp(16, 38 + Math.sin(w * 1.9) * 9, fl), milk: fl * 0.55, a: 1 - 0.0 * ex });
        // bébé suit la surface
        const on = io(seg(t, 0.35, 1)),
          sf = lv + S(hx, 0),
          sl = (S(hx + 12 * u, 0) - S(hx - 12 * u, 0)) / (24 * u),
          dive = io(seg(e, 0.05, 0.6));
        g.baby({
          x: hx,
          y: lerp(hy, sf - 22 * u, on) + dive * 44 * u,
          s: 1 + 0.3 * on,
          rot: sl * 0.55 * on,
          joy: io(seg(t, 1.05, 1.35)) * (1 - seg(e, 0, 0.2)),
          open: bump(seg(e, 0.0, 0.5)),
          hair: -sl * 0.7 * on + Math.sin(w * 2) * 0.05,
          blush: 1.1,
        });
        // la vague de devant est une fenêtre sur la page
        if (x < 0) back(lv, 0, 1, C.creme);
        else g.hole(() => wave(lv, 0, 1));
        g.word(lv + 33 * u, t - 1.0, { a: 1 - seg(e, 0, 0.22), col: C.nuit });
        // reflet et bulles
        c.strokeStyle = "rgba(255,253,248,.95)";
        c.lineWidth = 0.9 * u;
        c.lineCap = "round";
        c.beginPath();
        for (let i = 3; i <= 11; i++) {
          const px = (i / 36) * W;
          i === 3 ? c.moveTo(px, lv + 3.2 * u + S(px, 0)) : c.lineTo(px, lv + 3.2 * u + S(px, 0));
        }
        c.stroke();
        if (e > 0)
          for (let i = 0; i < 9; i++) {
            const k = seg(e, 0.1 + i * 0.03, 0.68 + i * 0.015);
            if (k <= 0 || k >= 1) continue;
            const px = hx + (SKY[i].x - 0.5) * 46 * u + Math.sin(k * 6 + i) * 3 * u,
              py = lerp(hy + 14 * u, H * 0.06 + SKY[i + 9].y * H * 0.2, sin(k)),
              r = (1.6 + SKY[i].d * 3) * u * out(cl(k * 3));
            if (py < lv + 6 * u) continue;
            c.globalAlpha = 1 - seg(k, 0.7, 1);
            c.fillStyle = C.lait;
            c.strokeStyle = "#D9CDB2";
            c.lineWidth = 0.5 * u;
            c.beginPath();
            c.arc(px, py, r, 0, 7);
            c.fill();
            c.stroke();
            c.globalAlpha = 1;
          }
      },
      home: (x) => ({
        block: (b) => {
          if (b.kind === "barre") return rise(x, 0.4, 2, 70);
          const q = x - 0.4 - RANK(b) * 0.045,
            k = 1 - spr(q, 5.2, 5.4);
          return { o: cl(q * 4), y: k * 84, rot: b.kind === "plus" ? 0 : k * (b.kind === "tuile" ? (b.n - 1) * 4 || 2 : b.i % 2 ? 1.5 : -1.5) };
        },
      }),
    },

    {
      id: "bulles",
      fits: (R) => R.fab && R.tiles.length === 3 && R.tiles.every((p) => p.y > 0 && p.y + p.h < R.H - 70),
      I: 1.75,
      E: 1.15,
      draw(g, t, w, x) {
        const { u, W, H, cx, cy, hx, hy, R, c } = g,
          e = x < 0 ? 0 : x;
        const F = R.fab || { x: cx, y: H, r: 30 },
          k = io(seg(e, 0.12, 0.92)),
          r = e > 0 ? lerp(g.diag * 0.56, F.r, k) : 0,
          gx = lerp(cx, F.x, k),
          gy = lerp(cy, F.y, k);
        const P = [0.28, 0.62, 0.96],
          down = out(seg(t, 0, 0.7)) * 15 * u;
        if (k < 1) {
          c.save();
          if (e > 0) {
            c.beginPath();
            c.arc(gx, gy, r, 0, 7);
            c.clip();
          }
          g.bg();
          const f = 1 - seg(e, 0, 0.35);
          g.stars(f, w);
          g.sky(t * 0.6, w, 0.6 * f);
          g.moon(undefined, undefined, 1, { a: 1 - seg(t, 0.15, 0.5) });
          g.bottle(undefined, undefined, { a: 0.9 * (1 - seg(t, 0.15, 0.5)) });
          const puff = P.reduce((s, p) => s + bump((t - p + 0.16) / 0.34), 0),
            last = t - 1.25;
          const bs = lerp(1, 0.12, k);
          g.baby({
            x: lerp(hx, F.x, k),
            y: lerp(hy + down, F.y, k),
            s: bs * (1 + 0.35 * io(seg(t, 0, 0.7))),
            open: cl(puff) * 1.05,
            look: -1.8 * cl(puff) - 1.2 * seg(t, 0.1, 0.3) * (1 - seg(t, 1.2, 1.4)),
            eye: io(seg(t, 0.12, 0.3)) * (1 - io(seg(t, 1.2, 1.35))),
            joy: io(seg(t, 1.25, 1.5)),
            blush: 1 + 0.2 * cl(puff),
            sx: 1 + puff * 0.025 + g.breath(w),
            sy: 1 - puff * 0.03 - g.breath(w),
            hair: puff * 0.18 + Math.sin(w * 2) * 0.05,
            a: 1 - seg(e, 0.55, 0.75),
          });
          g.word(hy + down + 58 * u, t - 1.15, { a: 1 - seg(e, 0, 0.2) });
          c.restore();
        }
        // bulles puis tuiles
        const D = [
            ["repas", "#F5E4C8", C.repas],
            ["couche", "#D6ECE4", C.couche],
            ["dodo", "#E6E2F5", C.dodo],
          ],
          Z = [
            [0.19, -54, 20],
            [0.5, -78, 22],
            [0.81, -54, 20],
          ];
        D.forEach(([n, bgc, ink], i) => {
          const T = R.tiles[i] || { x: 0, y: 0, w: 0, h: 0 },
            q = t - P[i];
          if (q <= 0) return;
          const go = io(seg(e, 0.02 + i * 0.06, 0.62 + i * 0.06)),
            z = Z[i];
          const rise = spr(q, 3.4, 3.6),
            px0 = lerp(hx, W * z[0], rise) + Math.sin(w * 1.3 + i * 2) * 1.4 * u,
            py0 = lerp(hy + down + 12 * u, hy + down + z[1] * u, io(cl(q / 0.7))) + Math.sin(w * 1.7 + i * 1.5) * 1.8 * u,
            r0 = z[2] * u * spr(q, 8, 8);
          const wob = Math.sin(q * 13) * 0.09 * Math.exp(-3 * q),
            px = lerp(px0, T.x + T.w / 2, go),
            py = lerp(py0, T.y + T.h / 2, go) - bump(go) * 10 * u,
            ww = lerp(r0 * 2 * (1 + wob), T.w, go),
            hh = lerp(r0 * 2 * (1 - wob), T.h, go),
            rad = lerp(Math.min(ww, hh) / 2, 18, seg(go, 0.35, 1)),
            a = 1 - seg(e, 0.66 + i * 0.06, 0.84 + i * 0.06);
          if (a <= 0) return;
          c.globalAlpha = a;
          c.fillStyle = mix(bgc, "#FFFDF8", seg(go, 0.45, 1));
          c.beginPath();
          rrect(c, px - ww / 2, py - hh / 2, ww, hh, Math.max(0, Math.min(rad, ww / 2, hh / 2)));
          c.fill();
          const s0 = 1 - seg(go, 0, 0.3);
          if (s0 > 0) {
            c.globalAlpha = a * s0 * 0.9;
            c.strokeStyle = "#FFFDF8";
            c.lineCap = "round";
            c.lineWidth = 1.3 * u;
            c.beginPath();
            c.arc(px, py, r0 * 0.76, 3.5, 4.3);
            c.stroke();
          }
          const s = ((r0 * 2 * 0.5) / 24) * lerp(1, 0.8, go);
          c.globalAlpha = a * (1 - seg(go, 0.5, 0.9));
          c.save();
          c.translate(px, py);
          c.scale(s, s);
          c.translate(-12, -12);
          c.fillStyle = ink;
          c.strokeStyle = ink;
          c.lineWidth = 1.6;
          c.lineJoin = "round";
          c.fill(PIC[n]);
          c.stroke(PIC[n]);
          if (n === "couche") {
            c.strokeStyle = bgc;
            c.lineWidth = 1.5;
            c.lineCap = "round";
            c.beginPath();
            c.moveTo(3.4, 11.6);
            c.quadraticCurveTo(8.2, 12.2, 8.8, 17.4);
            c.moveTo(20.6, 11.6);
            c.quadraticCurveTo(15.8, 12.2, 15.2, 17.4);
            c.stroke();
          }
          c.restore();
          c.globalAlpha = 1;
        });
      },
      home: (x) => ({
        block: (b) =>
          b.kind === "tuile" ? { o: seg(x, 0.62 + b.n * 0.06, 0.74 + b.n * 0.06), y: 0 } : b.kind === "plus" ? { o: seg(x, 0.88, 0.91), y: 0 } : settle(x, 0.4, 30)(b),
        plus: { o: seg(x, 0.88, 1.02), rot: (1 - out(seg(x, 0.88, 1.25))) * -90 },
      }),
    },

    {
      id: "trait",
      fits: (R) => R.strip && R.strip.y + R.strip.h < R.H - 90,
      I: 1.8,
      E: 1.3,
      draw(g, t, w, x) {
        const { u, W, H, cx, hx, hy, R, c } = g,
          e = x < 0 ? 0 : x;
        g.bg();
        const f0 = 1 - seg(t, 0.02, 0.3);
        if (f0 > 0) {
          g.stars(f0);
          g.moon(undefined, undefined, 1, { a: f0 });
          g.bottle(undefined, undefined, { a: 0.9 * f0 });
          g.baby({ a: f0, s: 1 - 0.12 * io(seg(t, 0, 0.3)) });
        }
        g.sky(seg(t, 0.2, 1.4) * 1.3, w, 0.75 * (1 - seg(e, 0, 0.4)));
        const B = R.strip || { x: 0, y: H / 2, w: W, h: 20 },
          un = io(seg(e, 0, 0.62)),
          rad = 26 * 1.3 * u,
          Rr = rad * (1 - un),
          x0 = cx,
          y0 = lerp(hy + rad * 0.8, B.y + B.h / 2, io(seg(e, 0.05, 0.72))),
          fl = 1 - io(seg(e, 0, 0.5));
        const lx = lerp(-14 * u, B.x + B.h / 2, io(seg(e, 0.3, 0.8))),
          rx = lerp(W + 14 * u, B.x + B.w - B.h / 2, io(seg(e, 0.3, 0.8)));
        // la paupière s'ouvre à partir de la ligne
        const op = io(seg(e, 0.42, 1.12));
        if (op > 0) {
          const h = op * H * 2.3,
            ww = W * lerp(0.62, 1.9, op);
          const lens = (k) => {
            c.moveTo(cx - ww, y0);
            c.quadraticCurveTo(cx, y0 - h - k, cx + ww, y0);
            c.quadraticCurveTo(cx, y0 + h + k, cx - ww, y0);
          };
          c.fillStyle = C.miel;
          c.globalAlpha = 0.55 * (1 - op);
          c.beginPath();
          lens(26 * u);
          c.fill();
          c.globalAlpha = 1;
          g.hole(() => lens(0));
        }
        // le trait : vague, boucle autour du visage, vague
        const pts = [],
          N = 46,
          wv = (p, s) => Math.sin(p * 5.2 + s) * 7 * u * fl * Math.sin(Math.PI * cl(p)) + Math.sin(w * 1.5 + p * 4 + s) * 1 * u * fl * Math.sin(Math.PI * cl(p));
        for (let i = 0; i < N; i++) {
          const p = i / N;
          pts.push([lerp(lx, x0, p), y0 + wv(p, 0.3) * (1 - p * p)]);
        }
        if (Rr > 0.4)
          for (let i = 0; i <= 72; i++) {
            const a = Math.PI / 2 - (i / 72) * Math.PI * 2;
            pts.push([x0 + Math.cos(a) * Rr, y0 - Rr + Math.sin(a) * Rr]);
          }
        for (let i = 1; i <= N; i++) {
          const p = i / N;
          pts.push([lerp(x0, rx, p), y0 + wv(p, 2.4) * (1 - (1 - p) * (1 - p))]);
        }
        let L = [0];
        for (let i = 1; i < pts.length; i++) L[i] = L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        const tot = L[L.length - 1],
          len = tot * sin(seg(t, 0.2, 1.3)),
          lw = lerp(3.2 * u, B.h, io(seg(e, 0.4, 0.85)));
        const loop0 = L[N] / tot,
          fillK = out(seg(t, 0.95, 1.35)) * (1 - 0 * un),
          yc = y0 - Rr;
        if (fillK > 0 && Rr > 1) g.disc(x0, yc, Rr * fillK, C.creme);
        if (len > 0) {
          c.strokeStyle = mix("#F4EFE4", "#EFEADF", io(seg(e, 0.45, 0.9)));
          c.lineWidth = lw;
          c.lineCap = c.lineJoin = "round";
          c.globalAlpha = 1 - seg(e, 1.02, 1.12);
          c.beginPath();
          c.moveTo(...pts[0]);
          let i = 1;
          for (; i < pts.length && L[i] <= len; i++) c.lineTo(...pts[i]);
          let tip = pts[Math.min(i, pts.length) - 1];
          if (i < pts.length) {
            const k = (len - L[i - 1]) / (L[i] - L[i - 1]);
            tip = [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)];
            c.lineTo(...tip);
          }
          c.stroke();
          c.globalAlpha = 1;
          if (len < tot) {
            g.disc(tip[0], tip[1], 3.2 * u, C.miel);
            g.disc(tip[0], tip[1], 6.5 * u, C.miel, 0.22);
          }
        }
        // le visage se pose, puis glisse jusqu'à l'heure qu'il est
        const h1 = spr(t - 0.85, 7, 7);
        if (e < 0.6 && t > 0.85) {
          const c2 = c;
          c2.save();
          c2.strokeStyle = C.creme;
          c2.lineWidth = 3.6 * u * 1.3 * (1 - un);
          c2.lineCap = "round";
          c2.translate(x0, yc - Rr);
          c2.rotate(Math.sin(w * 2) * 0.05);
          const s = u * 1.3 * h1 * (1 - un);
          if (s > 0) {
            c2.beginPath();
            c2.moveTo(0, 0);
            c2.bezierCurveTo(4 * s, -5.5 * s, 3 * s, -10.5 * s, -s, -13.5 * s);
            c2.stroke();
          }
          c2.restore();
          g.baby({
            x: x0,
            y: yc,
            s: Math.max(0.001, Rr / (26 * u)),
            skin: 0,
            hairA: 0,
            face: seg(t, 1.0, 1.25) * (1 - seg(e, 0.3, 0.5)),
            blush: spr(t - 1.12, 7, 6),
            joy: io(seg(e, 0, 0.2)),
          });
        }
        const nk = io(seg(e, 0.5, 0.95));
        if (e > 0.45 && e < 1.12) {
          g.disc(lerp(x0, R.nowX, nk), y0, lerp(3.4 * u, 2, nk) * cl((e - 0.45) * 12), C.nuit, 1 - seg(e, 1, 1.1));
        }
        g.word(hy + rad * 0.8 + 22 * u, t - 1.15, { a: 1 - seg(e, 0, 0.2) });
      },
      home: (x, R) => ({
        block: (b) => {
          if (b.kind === "frise") return { o: seg(x, 0.72, 0.95), y: 0 };
          if (b.kind === "barre" || b.kind === "plus") return rise(x, 0.62, 1.6, DEPTH(b, 26));
          const d = b.i - R.stripRank;
          return rise(x, 0.62, Math.min(Math.abs(d), 5) * 0.8, d < 0 ? -26 : 26);
        },
        strip: x - 0.86,
      }),
    },
  ];
  SCENES.unshift(...SCENES.splice(1, 1)); // le lever du jour en premier

  // Autre écran que l'accueil, ou accueil sans les éléments attendus : une ouverture ronde part du visage
  const IRIS = {
    E: 0.8,
    draw(g, x) {
      const k = io(seg(x, 0, 0.72));
      g.disc(g.hx, g.hy, 26 * g.u + k * g.diag, C.miel, 0.5 * (1 - k));
      g.hole((c) => c.arc(g.hx, g.hy, k * g.diag, 0, 7));
    },
  };

  // ---------- Lecture ----------
  let last = 0;
  try {
    last = parseInt(localStorage.getItem("gloups.ouverture"), 10);
  } catch (e) {
    /* stockage indisponible */
  }
  const index = FORCE != null ? Number(FORCE) : ((isNaN(last) ? -1 : last) + 1) % SCENES.length;
  try {
    localStorage.setItem("gloups.ouverture", String(index));
  } catch (e) {
    /* rien */
  }
  const scene = SCENES[index] || SCENES[0];

  const app = document.getElementById("app"),
    theme = document.querySelector('meta[name="theme-color"]'),
    themeWas = theme && theme.content;
  const cv = document.createElement("canvas"),
    ctx = cv.getContext("2d");
  if (!ctx) return;
  cv.id = "ouverture";
  cv.setAttribute("aria-hidden", "true");
  document.body.appendChild(cv);
  if (theme) theme.content = C.nuit;

  let W = 0,
    H = 0,
    G = null,
    R = { dots: [], tiles: [] };
  let T = 0,
    X = -1,
    before = 0,
    raf = 0,
    ready = false,
    quick = false,
    dark = true,
    fast = false,
    live = true,
    fits = false,
    main = null,
    parts = null;

  let finest = 3,
    slow = 0; // finesse du dessin, réduite si le téléphone ne suit pas
  function size() {
    const d = Math.min(finest, Math.max(1, window.devicePixelRatio || 1));
    W = cv.clientWidth;
    H = cv.clientHeight;
    cv.width = Math.round(W * d);
    cv.height = Math.round(H * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    G = kit(ctx, W, H, R);
  }
  // Les animations d'entrée propres à l'app sont déjà jouées par la scène : on les retire tout de suite
  function skipEntrances() {
    if (!document.getAnimations) return;
    document.getAnimations().forEach(function (a) {
      try {
        const n = a.effect.getComputedTiming();
        if (n.iterations !== Infinity && n.duration > 0) a.cancel();
      } catch (e) {
        /* animation sans fin */
      }
    });
  }
  function set(el, s) {
    if (!el) return;
    el.style.opacity = s ? String(s.o) : "";
    el.style.transform = s && (s.y || s.rot) ? "translate3d(0," + (s.y || 0).toFixed(2) + "px,0) rotate(" + (s.rot || 0).toFixed(2) + "deg)" : "";
  }
  function release() {
    if (!parts) return;
    parts.blocks.forEach((b) => {
      set(b.el);
      b.el.style.transition = "";
    });
    [parts.avatar, parts.plus].forEach((el) => set(el));
    if (parts.plus) parts.plus.style.transition = "";
    parts.dots.concat(parts.segs, parts.now ? [parts.now] : []).forEach((el) => {
      el.style.opacity = el.style.transform = el.style.transformOrigin = el.style.scale = el.style.visibility = "";
    });
    parts = null;
  }
  // Repère les éléments de l'accueil affiché et mesure leur place définitive
  function collect() {
    release();
    main = app.querySelector("main");
    const q = (s) => app.querySelector(s),
      all = (s) => Array.prototype.slice.call(app.querySelectorAll(s));
    const strip = main && main.querySelector(".tiles") ? main.querySelector(".card .strip") : null;
    if (!strip) {
      fits = false;
      return;
    }
    skipEntrances();
    const o = cv.getBoundingClientRect();
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
    };
    const mid = (el) => {
      const r = box(el);
      return { x: r.x + r.w / 2, y: r.y + r.h / 2, r: r.w / 2 };
    };
    const blocks = [];
    let i = 0;
    const add = (el, kind, n) => blocks.push({ el: el, kind: kind, n: n || 0, i: i });
    Array.prototype.forEach.call(main.children, function (el) {
      if (el.hidden || !el.offsetHeight) return;
      if (el.querySelector(".tiles")) {
        Array.prototype.forEach.call(el.children, function (k) {
          if (k.classList.contains("tiles")) Array.prototype.forEach.call(k.children, (t, n) => add(t, "tuile", n));
          else add(k, "bloc");
        });
      } else add(el, el.contains(strip) ? "frise" : "bloc");
      i++;
    });
    const dock = q(".dock-wrap"),
      fab = document.querySelector(".fab-root.shown.can-write .fab"),
      avatar = q(".top .cav");
    if (dock) add(dock, "barre");
    // minuteurs en cours et message en bas de l'écran : ils arrivent avec la barre
    [document.querySelector(".pills"), document.getElementById("toast-root")].forEach((el) => {
      if (el) add(el, "barre");
    });
    if (fab) add(fab, "plus");
    parts = {
      blocks: blocks,
      avatar: avatar,
      plus: fab && fab.querySelector(".rot"),
      dots: all(".card .strip [class^='dot-']"),
      segs: all(".card .strip .seg-sleep"),
      now: strip.querySelector(".now"),
    };
    [fab, parts.plus].forEach((el) => {
      if (el) el.style.transition = "none";
    });
    const bar = strip.querySelector(".bar"),
      hex = (el) => {
        const m = getComputedStyle(el).backgroundColor.match(/\d+/g);
        return m && m.length === 3 ? "#" + m.map((v) => ("0" + Number(v).toString(16)).slice(-2)).join("") : C.repas;
      };
    const child = getComputedStyle(q(".child-btn") || main)
      .getPropertyValue("--child")
      .trim();
    Object.assign(R, {
      H: H,
      av: avatar && mid(avatar),
      fab: fab && mid(fab),
      childColor: /^#[0-9a-f]{6}$/i.test(child) ? child : null,
      tiles: blocks.filter((b) => b.kind === "tuile").map((b) => box(b.el)),
      strip: bar && box(bar),
      stripRank: (blocks.find((b) => b.kind === "frise") || { i: 0 }).i,
      nowX: parts.now ? mid(parts.now).x : W / 2,
      dots: parts.dots.map((el) => Object.assign(mid(el), { c: hex(el) })),
    });
    fits = !scene.fits || !!scene.fits(R);
    if (!fits) release();
  }
  function paintHome(x) {
    if (!parts) return;
    const h = scene.home(x, R);
    parts.blocks.forEach((b) => set(b.el, h.block(b)));
    if (h.avatar != null) set(parts.avatar, { o: h.avatar });
    if (h.plus) set(parts.plus, h.plus);
    if (h.dots != null)
      parts.dots.forEach((el) => {
        el.style.opacity = h.dots;
      });
    if (h.strip != null) {
      // la frise se remplit : sommeils, puis repas et couches, puis l'heure
      parts.dots.forEach((el, i) => {
        const k = Math.max(0, spr(h.strip - 0.08 - (i * 0.24) / Math.max(parts.dots.length, 8), 8, 7));
        el.style.opacity = k ? 1 : 0;
        el.style.scale = k;
      });
      parts.segs.forEach((el, i) => {
        el.style.transformOrigin = "left";
        el.style.transform = "scaleX(" + out(cl((h.strip - Math.min(i, 5) * 0.07) * 3)) + ")";
      });
      if (parts.now) parts.now.style.visibility = h.strip > 0.12 ? "" : "hidden"; // son opacité est déjà animée par l'app
    }
  }
  function stop() {
    if (!live) return;
    live = false;
    cancelAnimationFrame(raf);
    try {
      release();
    } finally {
      cv.remove();
      lighten();
      window.removeEventListener("resize", resize);
      document.removeEventListener("pointerdown", hurry, true);
    }
  }
  function frame(now) {
    try {
      // après un blocage (lecture des scripts, page en arrière-plan), l'animation reprend où elle en était
      const gap = before ? (now - before) / 1000 : 0;
      const dt = held() ? 0 : Math.min(0.05, gap) * (fast ? 2.5 : 1);
      before = now;
      if (T > 0.4 && gap > 0.028 && gap < 0.2 && ++slow === 10 && finest > 1.5) {
        finest = 1.5;
        size();
      }
      T += dt;
      if (X >= 0) X += dt;
      else if (ready && T >= (quick ? 0.5 : scene.I)) {
        X = 0;
        collect();
        cv.style.pointerEvents = "none";
      }
      if (X >= 0 && app.querySelector("main") !== main) collect(); // l'accueil a été redessiné entre-temps
      const end = fits ? scene.E : IRIS.E;
      if (X > end + (fits ? 0.35 : 0)) {
        stop();
        return;
      }
      ctx.clearRect(0, 0, W, H);
      if (X >= 0 && !fits) {
        scene.draw(G, Math.min(T, scene.I), T, -1);
        IRIS.draw(G, X);
      } else {
        if (X >= 0) paintHome(X);
        if (X < end) scene.draw(G, Math.min(T, scene.I), T, X);
      }
      if (dark && X > 0.45) lighten();
      raf = requestAnimationFrame(frame);
    } catch (e) {
      stop();
      if (window.console) console.error("ouverture", e);
    } // jamais d'écran bloqué
  }
  function resize() {
    size();
    if (X < 0) scene.draw(G, Math.min(T, scene.I), T, -1);
    if (X >= 0) collect();
  }
  // Barre d'état : claire sur le vert de l'animation, puis rendue à l'app (js/native.js écoute l'événement)
  function lighten() {
    if (!dark) return;
    dark = false;
    if (theme) theme.content = themeWas;
    window.dispatchEvent(new Event("gloups:ouverture"));
  }
  // App iPhone : l'animation attend que l'écran de lancement d'iOS soit retiré (1,5 s au plus)
  const born = performance.now(),
    C_ = window.Capacitor;
  let waiting = !!(C_ && C_.isNativePlatform && C_.isNativePlatform());
  function held() {
    return waiting && performance.now() - born < 1500;
  }
  // Saisie demandée depuis l'écran verrouillé : on va droit à l'accueil
  window.addEventListener("gloups:saisie", function () {
    if (live) quick = fast = true;
  });
  function hurry() {
    fast = true;
  } // toucher l'écran accélère l'ouverture
  window.addEventListener("resize", resize);
  document.addEventListener("pointerdown", hurry, true);
  size();
  scene.draw(G, 0, 0, -1); // première image tout de suite : l'app n'apparaît jamais avant l'animation
  raf = requestAnimationFrame(frame);

  window.GLOUPS_OUVERTURE = {
    // l'écran de l'app est affiché sous l'animation : elle peut se transformer
    // (sansAttendre : visiteur pas encore connecté dans un navigateur, on n'attend pas la fin de la scène)
    ready: function (sansAttendre) {
      ready = true;
      if (sansAttendre) quick = true;
    },
    // l'écran de lancement d'iOS est retiré
    start: function () {
      waiting = false;
    },
    dark: function () {
      return dark;
    },
    // temps restant (ms), pour que la visite guidée ou une question n'arrive pas pendant l'animation
    left: function () {
      return live ? Math.max(0, Math.round(((X < 0 ? Math.max(0, scene.I - T) + scene.E : scene.E - X) + 0.35) * 1000)) : 0;
    },
  };
})();
