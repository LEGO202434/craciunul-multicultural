/* Game 4 – Drumul lui Kichibei (endless runner) */
'use strict';
(() => {
  const A = E.art, GR = 2400, JV = -880, PX = 96;
  function jump(g) { if (g.ground) { g.vy = JV; g.ground = false; g.duckT = 0; E.sfx.clack(0, 0.4); } }
  function duck(g) { g.duckT = 0.6; if (!g.ground) g.vy = Math.max(g.vy, 900); }
  function over(g) {
    E.sfx.lose(); const dist = Math.floor(g.dist);
    g.end({ score: dist + g.mand * 10, extra: { dist, mand: g.mand }, title: 'Kichibei s-a împiedicat!',
      lines: [`Distanță: <b>${dist} m</b> · Mandarine: <b>${g.mand}</b>`, 'Scor = distanța + mandarine × 10'] });
  }
  E.register({
    id: 'runner', name: 'Drumul lui Kichibei',
    goal: 'Aleargă prin Tokyo-ul anului 1874: sari peste inspectori, apleacă-te sub stelele ninja și adună mandarine!',
    how: { touch: 'Atinge ecranul sau glisează în sus = săritură. Glisează în jos = te apleci. Cocorul de hârtie te face invincibil, sacul roșu dublează mandarinele. Sfat: ține telefonul orizontal!', keys: 'Space / ↑ / W = săritură. ↓ / S = te apleci (ține apăsat). Click = săritură. Cocorul de hârtie te face invincibil, sacul roșu dublează mandarinele.' },
    view: { H: 400, min: 1.0, max: 2.2 },
    lb: { order: 'desc', crit: 'Distanță + mandarine × 10', fmt: (r) => `${r.score} p (${(r.extra && r.extra.dist) || 0} m, ${(r.extra && r.extra.mand) || 0} 🍊)` },
    preview(c, W, H, t) {
      const gy = 170, off = t * 150, ix = 320 - (off % 420), d = ix - 70;
      A.sky(c, W, H, { gy }); A.houses(c, W, gy, off * 0.45, 0.6); A.ground(c, W, H, gy, off);
      A.person(c, ix, gy, 0.55, { head: 'inspector', robe: '#1f2f57', trim: E.C.gold, pose: 'run', flip: true, t });
      const jmp = d > -40 && d < 70, y = jmp ? gy - Math.sin((70 - d) / 110 * Math.PI) * 70 : gy;
      A.person(c, 70, y, 0.6, { head: 'santa', sword: true, pose: jmp ? 'jump' : 'run', t });
      for (let i = 0; i < 3; i++) A.mandarin(c, ((500 - off * 1 + i * 30) % 420) - 40, gy - 20, 8, t);
    },
    init(g) {
      g.gy = g.H - 64; g.py = g.gy; g.vy = 0; g.ground = true; g.duckT = 0; g.duck = false; g.speed = 330; g.off = 0;
      g.dist = 0; g.mand = 0; g.pst = {}; g.land = 0; g.obs = []; g.items = []; g.nextO = 1.4; g.nextI = 0.8; g.inv = 0; g.dbl = 0; g.sw = null;
    },
    update(g, dt) {
      g.speed = Math.min(950, 330 + g.t * 9); const mv = g.speed * dt, gy = g.gy;
      g.off += mv; g.dist += mv / 40; g.duckT -= dt; g.inv -= dt; g.dbl -= dt; g.land = Math.max(0, (g.land || 0) - dt);
      if (!g.ground) { g.vy += GR * dt; g.py += g.vy * dt; if (g.py >= gy) { g.py = gy; g.land = g.vy > 300 ? 0.18 : 0; g.vy = 0; g.ground = true; g.burst(PX, gy, ['#e8d3b0', '#fff'], 6, 120, { gr: 300, size: 0.8 }); } }
      g.duck = g.ground && (E.held(g, 'down') || g.duckT > 0);
      // obstacles never closer than 0.95 s apart, so every jump can be landed in time
      if ((g.nextO -= dt) <= 0) { g.obs.push({ x: g.W + 50, star: g.t > 4 && Math.random() < 0.4, rot: 0 }); g.nextO = Math.max(0.95, E.rand(1.1, 2.0) - g.t / 100); }
      if ((g.nextI -= dt) <= 0) {
        g.nextI = E.rand(1.2, 2.4); const r = Math.random();
        if (r < 0.08) g.items.push({ x: g.W + 40, y: gy - 130, k: 'crane' });
        else if (r < 0.15) g.items.push({ x: g.W + 40, y: gy - 130, k: 'sack' });
        else {
          const n = E.randi(3, 5), high = Math.random() < 0.4;
          for (let i = 0; i < n; i++) g.items.push({ x: g.W + 40 + i * 42, y: high ? gy - 120 - Math.sin(i / (n - 1) * Math.PI) * 30 : gy - 30, k: 'm' });
        }
      }
      const top = g.duck ? g.py - 50 : g.py - 86, bot = g.py;
      for (let i = g.obs.length - 1; i >= 0; i--) {
        const o = g.obs[i]; o.x -= mv * (o.star ? 1.15 : 1); o.rot += dt * 12;
        const hit = Math.abs(o.x - PX) < 30 && (o.star ? gy - 67 > top && gy - 93 < bot : gy - 78 < bot);
        if (hit) {
          if (g.inv > 0) {
            g.obs.splice(i, 1); g.mand += 2; E.sfx.taiko(); g.shake(8, 0.2);
            g.burst(o.x, gy - 50, [E.C.gold2, '#fff'], 18, 300); g.pop(o.x, gy - 120, 'BAM! +2 🍊', E.C.gold2, 28); continue;
          }
          E.sfx.hit(); g.shake(16, 0.45); g.burst(PX, g.py - 50, [E.C.red, '#fff'], 22, 320); return over(g);
        }
        if (o.x < -60) g.obs.splice(i, 1);
      }
      for (let i = g.items.length - 1; i >= 0; i--) {
        const it = g.items[i]; it.x -= mv;
        if (Math.hypot(it.x - PX, it.y - (g.py - 45)) < 40) {
          g.items.splice(i, 1);
          if (it.k === 'm') { const n = g.dbl > 0 ? 2 : 1; g.mand += n; E.sfx.coin(); g.burst(it.x, it.y, [E.C.orange, '#ffd27a'], 8, 160); g.pop(it.x, it.y - 20, `+${n}`, E.C.gold2, 24); }
          else if (it.k === 'crane') { g.inv = 5; E.sfx.power(); g.pop(PX + 60, g.py - 130, 'Invincibil!', '#fff', 30); }
          else { g.dbl = 8; E.sfx.power(); g.pop(PX + 60, g.py - 130, 'Mandarine duble!', E.C.gold2, 30); }
        } else if (it.x < -40) g.items.splice(i, 1);
      }
    },
    key(g, code) { if (E.KEYS.up.includes(code)) jump(g); },
    // jump the instant the finger touches; a swipe down then ducks (and cancels the hop)
    down(g, x, y) { g.sw = { y, done: false }; jump(g); },
    move(g, x, y) { const s = g.sw; if (s && !s.done && g.ptr.down && y - s.y > 30) { s.done = true; duck(g); } },
    up(g) { g.sw = null; },
    draw(g, c) {
      const gy = g.gy;
      A.sky(c, g.W, g.H, { gy }); A.houses(c, g.W, gy, g.off * 0.45, 0.85); A.ground(c, g.W, g.H, gy, g.off);
      for (const it of g.items) {
        if (it.k === 'm') A.mandarin(c, it.x, it.y + Math.sin(g.t * 5 + it.x * 0.03) * 4, 13, g.t * 2);
        else if (it.k === 'crane') { A.circ(c, it.x, it.y, 30, 'rgba(255,240,160,.5)'); A.crane(c, it.x, it.y + Math.sin(g.t * 4) * 6, 32); }
        else { A.circ(c, it.x, it.y, 30, 'rgba(255,240,160,.5)'); A.sack(c, it.x, it.y, 0.8, false); }
      }
      for (const o of g.obs) {
        if (o.star) A.shuriken(c, o.x, gy - 80, 15, o.rot);
        else A.person(c, o.x, gy, 0.8, { head: 'inspector', robe: '#1f2f57', trim: E.C.gold, pose: 'run', flip: true, t: g.t + o.x * 0.01 });
      }
      if (g.inv > 0) { c.globalAlpha = 0.35 + 0.2 * Math.sin(g.t * 20); A.circ(c, PX, g.py - 45, 60, E.C.gold2); c.globalAlpha = 1; }
      // stretch while flying up, squash when landing
      const sq = !g.ground ? E.clamp(1 - g.vy / 6000, 0.9, 1.12) : 1 - Math.sin((g.land / 0.18) * Math.PI) * 0.12;
      c.globalAlpha = 0.25; c.fillStyle = '#000'; c.beginPath(); const shw = 30 * (1 - (gy - g.py) / 400);
      c.ellipse(PX, gy + 2, Math.max(8, shw), Math.max(3, shw * 0.22), 0, 0, E.TAU); c.fill(); c.globalAlpha = 1;
      A.person(c, PX, g.py, 0.92, { head: 'santa', sword: true, pose: g.duck ? 'duck' : g.ground ? 'run' : 'jump', t: g.t, st: g.pst, sq });
      A.hud(c, g.W, `${Math.floor(g.dist)} m`, `🍊 ${g.mand}`, g.dbl > 0 ? `x2 · ${Math.ceil(g.dbl)}s` : g.inv > 0 ? `Invincibil ${Math.ceil(g.inv)}s` : '');
    },
  });
})();
