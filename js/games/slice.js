/* Game 2 – Taie mandarina */
'use strict';
(() => {
  const A = E.art, GR = 900;
  function launch(g, star) {
    const x = E.rand(g.W * 0.15, g.W * 0.85), h = E.rand(0.45, 0.85) * g.H, vy = -Math.sqrt(2 * GR * h), ta = -vy / GR;
    g.objs.push({ x, y: g.H + 30, vx: (g.W / 2 - x) / (ta * 2) * E.rand(0.3, 1), vy, r: star ? 22 : 30, star, rot: 0, vr: E.rand(-4, 4) });
  }
  function lifeLost(g) {
    g.lives--;
    if (g.lives <= 0) { E.sfx.lose(); g.end({ score: g.score, title: 'Ai rămas fără vieți!', lines: [`Ai făcut <b>${g.score}</b> puncte.`] }); }
  }
  function cut(g, o, i, ang) {
    g.objs.splice(i, 1);
    if (o.star) {
      E.sfx.hit(); g.shake(16, 0.4); g.burst(o.x, o.y, ['#8a94a6', '#ddd', E.C.red], 18, 320);
      g.pop(o.x, o.y, '-1 ♥', E.C.red2, 32); lifeLost(g); return;
    }
    g.score += 10; E.sfx.slice();
    g.burst(o.x, o.y, [E.C.orange, '#ffd27a', '#ffb347'], 16, 280);
    g.pop(o.x, o.y - 20, '+10', E.C.gold2, 28);
    const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
    for (const s of [1, -1]) g.halves.push({ x: o.x, y: o.y, vx: o.vx + nx * 140 * s, vy: o.vy * 0.4 + ny * 140 * s - 100, rot: ang + (s < 0 ? Math.PI : 0), vr: 3 * s, r: o.r });
    g.swipeHits++; g.swipeT = 0.25;
  }
  E.register({
    id: 'slice', name: 'Taie mandarina',
    goal: 'Taie mandarinele care zboară, dar nu tăia stelele ninja! Ai 3 vieți.',
    how: { touch: 'Glisează cu degetul peste mandarine ca să le tai. Nu lăsa mandarinele să cadă și nu atinge stelele ninja!', keys: 'Ține apăsat butonul mouse-ului și trage peste mandarine. Nu lăsa mandarinele să cadă și nu tăia stelele ninja!' },
    view: { H: 640, min: 0.55, max: 1.7 },
    lb: { order: 'desc', crit: 'Cele mai multe puncte', fmt: (r) => r.score + ' puncte' },
    preview(c, W, H, t) {
      A.sky(c, W, H, { gy: H }); A.snow(c, W, H, t, 20);
      const p = (t % 2) / 2, x = 150, y = 160 - Math.sin(p * Math.PI) * 120;
      if (p < 0.5) A.mandarin(c, x, y, 22, t * 3);
      else {
        const d = (p - 0.5) * 120; A.half(c, x - d, y + d * 0.5, 22, -0.4); A.half(c, x + d, y + d * 0.5, 22, Math.PI + 0.4);
        if (p < 0.65) { c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 60, y + 40); c.lineTo(x + 60, y - 40); c.stroke(); }
      }
      A.shuriken(c, 250, 80 + Math.sin(t * 2) * 30, 16, t * 6);
    },
    init(g) { g.objs = []; g.halves = []; g.trail = []; g.score = 0; g.lives = 3; g.wait = 0.8; g.swipeHits = 0; g.swipeT = 0; },
    update(g, dt) {
      const el = g.t;
      if ((g.wait -= dt) <= 0) {
        g.wait = Math.max(0.55, 1.25 - el * 0.012);
        const n = E.randi(1, Math.min(4, 1 + Math.floor(el / 12)));
        for (let i = 0; i < n; i++) launch(g, Math.random() < Math.min(0.32, 0.12 + el * 0.004));
      }
      for (let i = g.objs.length - 1; i >= 0; i--) {
        const o = g.objs[i]; o.vy += GR * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.vr * dt;
        if (o.y > g.H + 60 && o.vy > 0) {
          g.objs.splice(i, 1);
          if (!o.star) { E.sfx.bad(); g.pop(E.clamp(o.x, 70, g.W - 70), g.H - 50, 'Ratat! -1 ♥', E.C.red2, 26); lifeLost(g); if (g.over) return; }
        }
      }
      for (let i = g.halves.length - 1; i >= 0; i--) {
        const h = g.halves[i]; h.vy += GR * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt;
        if (h.y > g.H + 60) g.halves.splice(i, 1);
      }
      g.trail = g.trail.filter((p) => g.t - p.t < 0.12);
      if (g.swipeT > 0 && (g.swipeT -= dt) <= 0) {
        if (g.swipeHits >= 3) { const b = g.swipeHits * 5; g.score += b; g.pop(g.W / 2, g.H * 0.3, `COMBO x${g.swipeHits}! +${b}`, E.C.gold2, 38); E.sfx.taiko(); }
        g.swipeHits = 0;
      }
    },
    down(g, x, y) { g.trail = [{ x, y, t: g.t }]; },
    move(g, x, y) {
      if (!g.ptr.down) return;
      const p = g.trail[g.trail.length - 1] || { x, y };
      g.trail.push({ x, y, t: g.t });
      for (let i = g.objs.length - 1; i >= 0; i--) {
        const o = g.objs[i];
        if (E.segDist(p.x, p.y, x, y, o.x, o.y) < o.r) { cut(g, o, i, Math.atan2(y - p.y, x - p.x)); if (g.over) return; }
      }
    },
    up(g) { g.trail = []; },
    draw(g, c) {
      A.sky(c, g.W, g.H, { gy: g.H }); A.snow(c, g.W, g.H, g.t, 30);
      for (const h of g.halves) A.half(c, h.x, h.y, h.r, h.rot);
      for (const o of g.objs) o.star ? A.shuriken(c, o.x, o.y, o.r, o.rot) : A.mandarin(c, o.x, o.y, o.r, o.rot);
      if (g.trail.length > 1) {
        // smooth, tapering blade: curves through the midpoints, thin at the tail, thick at the tip
        const T = g.trail, n = T.length; c.lineCap = 'round'; c.lineJoin = 'round';
        for (const [w, col] of [[18, 'rgba(255,240,200,.35)'], [7, '#fff']]) {
          c.strokeStyle = col;
          for (let i = 1; i < n; i++) {
            const a = T[i - 1], b = T[i], p0 = i > 1 ? { x: (T[i - 2].x + a.x) / 2, y: (T[i - 2].y + a.y) / 2 } : a, m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            const k = i / (n - 1), fade = Math.max(0, 1 - (g.t - b.t) / 0.12);
            c.lineWidth = w * (0.25 + 0.75 * k) * (0.4 + 0.6 * fade); c.globalAlpha = 0.3 + 0.7 * k;
            c.beginPath(); c.moveTo(p0.x, p0.y); c.quadraticCurveTo(a.x, a.y, i === n - 1 ? b.x : m.x, i === n - 1 ? b.y : m.y); c.stroke();
          }
        }
        c.globalAlpha = 1;
      }
      A.hud(c, g.W, `${g.score} p`, '♥'.repeat(Math.max(0, g.lives)) + '♡'.repeat(3 - Math.max(0, g.lives)));
    },
  });
})();
