/* Game 1 – Prinde mandarinele */
'use strict';
(() => {
  const A = E.art, S = 1.5;
  E.register({
    id: 'catch', name: 'Prinde mandarinele',
    goal: 'Prinde cât mai multe mandarine în sacul lui Kichibei în 30 de secunde și ferește-te de stelele ninja!',
    how: { touch: 'Trage cu degetul la stânga și la dreapta (sau atinge locul unde vrei să meargă Moșul).', keys: 'Săgețile ← → sau tastele A / D. Poți muta Moșul și cu mouse-ul.' },
    view: { H: 720, min: 0.5, max: 1.25 },
    lb: { order: 'desc', crit: 'Cele mai multe mandarine prinse', fmt: (r) => r.score + ' 🍊' },
    preview(c, W, H, t) {
      A.sky(c, W, H, { gy: 188 }); A.ground(c, W, H, 188, 0);
      for (let i = 0; i < 3; i++) { const p = (t * 0.7 + i / 3) % 1; A.mandarin(c, 160 + Math.sin(i * 2.1) * 50 * (1 - p), p * 100, 10, t * 2 + i); }
      A.shuriken(c, ((t * 90) % 420) - 50, 40, 10, t * 8);
      A.person(c, 160, 192, 0.6, { head: 'santa', pose: 'up', sack: true, t });
    },
    init(g) { g.px = g.W / 2; g.tx = null; g.items = []; g.score = 0; g.time = 30; g.spawn = 0.3; g.stun = 0; g.combo = 0; },
    update(g, dt) {
      g.time -= dt;
      if (g.time <= 0) { g.time = 0; E.sfx.win(); return g.end({ score: g.score, title: 'Timpul a expirat!', lines: [`Ai prins <b>${g.score}</b> mandarine.`] }); }
      const oy = g.H - 30 - 118 * S, el = 30 - g.time;
      if (g.stun > 0) g.stun -= dt;
      else {
        const dir = (E.held(g, 'right') ? 1 : 0) - (E.held(g, 'left') ? 1 : 0);
        if (dir) { g.tx = null; g.px += dir * 640 * dt; }
        else if (g.tx != null) g.px += (g.tx - g.px) * Math.min(1, dt * 22);
      }
      g.px = E.clamp(g.px, 45, g.W - 45);
      if ((g.spawn -= dt) <= 0) {
        g.spawn = Math.max(0.28, 0.62 - el * 0.012);
        const star = Math.random() < 0.16 + el * 0.006;
        g.items.push({ x: E.rand(30, g.W - 30), y: -30, vy: E.rand(230, 300) + el * 9, star, r: star ? 18 : 17, rot: E.rand(0, 6), vr: E.rand(-3, 3) });
      }
      for (let i = g.items.length - 1; i >= 0; i--) {
        const it = g.items[i], py = it.y; it.y += it.vy * dt; it.rot += (it.star ? 10 : it.vr) * dt;
        const dx = Math.abs(it.x - g.px);
        if (!it.star && py < oy && it.y >= oy && dx < 44) {
          g.items.splice(i, 1); g.score++; g.combo++; E.sfx.coin();
          g.burst(it.x, oy, [E.C.orange, '#ffc260', '#fff'], 10, 200, { up: 150 });
          g.pop(it.x, oy - 30, '+1', E.C.gold2, 28);
          if (g.combo % 5 === 0) { g.pop(g.px, oy - 85, `COMBO x${g.combo}!`, '#fff', 34); E.sfx.taiko(); }
        } else if (it.star && it.y > oy - 10 && it.y < g.H - 30 && dx < 40) {
          g.items.splice(i, 1); g.stun = 0.7; g.combo = 0;
          const lost = Math.min(2, g.score); g.score -= lost;
          E.sfx.hit(); g.shake(14, 0.35);
          g.burst(it.x, it.y, ['#8a94a6', '#fff', E.C.red], 16, 300);
          g.pop(g.px, oy - 40, lost ? `-${lost} 🍊` : 'Au!', E.C.red2, 30);
        } else if (it.y > g.H + 40) { if (!it.star) g.combo = 0; g.items.splice(i, 1); }
      }
    },
    down(g, x) { g.tx = x; },
    move(g, x) { if (g.ptr.down || !E.isTouch) g.tx = x; },
    draw(g, c) {
      const gy = g.H - 30;
      A.cache(c, 'catch', g.W, g.H, (x) => { A.sky(x, g.W, g.H, { gy }); A.houses(x, g.W, gy, 0, 0.9); A.ground(x, g.W, g.H, gy, 0); });
      A.snow(c, g.W, g.H, g.t, 30);
      for (const it of g.items) it.star ? A.shuriken(c, it.x, it.y, it.r, it.rot) : A.mandarin(c, it.x, it.y, it.r, it.rot);
      if (!(g.stun > 0 && Math.floor(g.t * 20) % 2)) A.person(c, g.px, gy, S, { head: 'santa', pose: 'up', sack: true, sword: true, t: g.t, rot: E.glide(g, 'lean', E.clamp((g.px - (g.lpx ?? g.px)) * 0.02, -0.22, 0.22), 12) });
      g.lpx = g.px;
      A.hud(c, g.W, `🍊 ${g.score}`, `⏱ ${Math.ceil(g.time)}`);
      A.bar(c, 14, 50, g.W - 28, 10, g.time / 30, E.C.gold2);
    },
  });
})();
