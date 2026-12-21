/* Game 4 – Drumul lui Kichibei (endless runner) */
'use strict';
(() => {
  const A = E.art, C = E.C, GU = 2700, GD = 4000, JV = -910, PX = 96, R = 27;
  // jump: works on the first frame of the tap; a tap a moment before landing is remembered (buffer),
  // and a tap just after running off the ground still counts (coyote time)
  function jump(g) {
    if (g.ground || g.coy > 0) {
      g.vy = JV; g.ground = false; g.coy = 0; g.buf = 0; g.duckT = 0; E.sfx.clack(0, 0.4);
      g.burst(PX, g.gy, ['#f3e2c2', '#fff'], 7, 140, { gr: -60, size: 0.9 });
    } else g.buf = 0.15;
  }
  function duck(g) { g.duckT = 0.6; g.buf = 0; if (!g.ground) g.vy = Math.max(g.vy, 1000); }
  function over(g) {
    E.sfx.lose(); const dist = Math.floor(g.dist);
    g.deadAt = performance.now(); g.deadPy = g.py;
    g.end({ delay: 1.2, score: dist + g.mand * 10, extra: { dist, mand: g.mand }, title: 'Kichibei s-a împiedicat!',
      lines: [`Distanță: <b>${dist} m</b> · Mandarine: <b>${g.mand}</b>`, 'Scor = distanța + mandarine × 10'] });
  }
  const groundY = (H) => H - 64 - Math.max(0, (H - 400) * 0.42);
  // Kichibei rolled up into a ball (when ducking)
  function ball(c, x, y, k, rot) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k);
    c.save(); c.beginPath(); c.arc(0, 0, R, 0, E.TAU); c.fillStyle = C.red; c.fill(); c.clip();
    c.fillStyle = '#fff'; c.fillRect(-R, -5, 2 * R, 10); c.fillStyle = C.gold; c.fillRect(-R, 7, 2 * R, 5);
    A.circ(c, R * 0.42, -R * 0.42, 9, C.skin); A.circ(c, R * 0.55, -R * 0.1, 10, '#fff');
    c.restore();
    A.circ(c, 0, 0, R, null, 3, C.ink);
    A.circ(c, R * 0.5, -R * 0.52, 1.8, C.ink); A.circ(c, -R * 0.62, -R * 0.62, 6, '#fff', 2);
    c.restore();
  }
  function cloud(c, x, y, s) {
    c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath();
    for (const [dx, dy, r] of [[0, 0, 22], [24, -8, 26], [50, 2, 20], [24, 8, 22]]) { c.moveTo(x + dx * s + r * s, y + dy * s); c.arc(x + dx * s, y + dy * s, r * s, 0, E.TAU); }
    c.fill();
  }
  E.register({
    id: 'runner', name: 'Drumul lui Kichibei',
    goal: 'Aleargă prin Tokyo-ul anului 1874: sari peste inspectori, apleacă-te sub stelele ninja și adună mandarine!',
    how: { touch: 'Atinge ecranul sau glisează în sus = săritură. Glisează în jos = te apleci. Cocorul de hârtie te face invincibil, sacul roșu dublează mandarinele. Merge și cu telefonul ținut drept.', keys: 'Space / ↑ / W = săritură. ↓ / S = te apleci (ține apăsat). Click = săritură. Cocorul de hârtie te face invincibil, sacul roșu dublează mandarinele.' },
    view: { H: 400, min: 1.0, max: 2.2, tall: true },
    lb: { order: 'desc', crit: 'Distanță + mandarine × 10', fmt: (r) => `${r.score} p (${(r.extra && r.extra.dist) || 0} m, ${(r.extra && r.extra.mand) || 0} 🍊)` },
    preview(c, W, H, t) {
      const gy = 170, off = t * 150, ix = 320 - (off % 420), d = ix - 70;
      A.sky(c, W, H, { gy }); A.houses(c, W, gy, off * 0.45, 0.6); A.ground(c, W, H, gy, off);
      A.person(c, ix, gy, 0.55, { head: 'inspector', robe: '#1f2f57', trim: E.C.gold, pose: 'read', flip: true, t });
      const jmp = d > -40 && d < 70, y = jmp ? gy - Math.sin((70 - d) / 110 * Math.PI) * 70 : gy;
      A.person(c, 70, y, 0.6, { head: 'santa', sword: true, pose: jmp ? 'jump' : 'run', t });
      for (let i = 0; i < 3; i++) A.mandarin(c, ((500 - off * 1 + i * 30) % 420) - 40, gy - 20, 8, t);
    },
    init(g) {
      g.gy = groundY(g.H); g.py = g.gy; g.vy = 0; g.ground = true; g.duckT = 0; g.duck = false; g.speed = 330; g.off = 0;
      g.dist = 0; g.mand = 0; g.obs = []; g.items = []; g.nextO = 1.4; g.nextI = 0.8; g.inv = 0; g.dbl = 0; g.sw = null;
      g.pst = {}; g.land = 0; g.buf = 0; g.coy = 0; g.roll = 0; g.dustT = 0; g.fly = []; g.deadAt = 0;
    },
    resize(g) {
      const dy = groundY(g.H) - g.gy; if (!dy) return;
      g.gy += dy; g.py += dy; for (const it of g.items) it.y += dy;
    },
    update(g, dt) {
      g.speed = Math.min(950, 330 + g.t * 9); const mv = g.speed * dt, gy = g.gy;
      g.off += mv; g.dist += mv / 40; g.duckT -= dt; g.inv -= dt; g.dbl -= dt; g.buf -= dt;
      g.land = Math.max(0, g.land - dt);
      if (!g.ground) {
        g.coy -= dt; g.vy += (g.vy < 0 ? GU : GD) * dt; g.py += g.vy * dt;
        if (g.py >= gy) {
          const hard = g.vy > 300; g.py = gy; g.vy = 0; g.ground = true; g.land = hard ? 0.16 : 0;
          if (hard) g.burst(PX, gy, ['#e8d3b0', '#fff'], 8, 150, { gr: -40, size: 0.9 });
          if (g.buf > 0) jump(g);
        }
      } else g.coy = 0.09;
      g.duck = g.ground && (E.held(g, 'down') || g.duckT > 0);
      if (g.duck) g.roll += mv / R;
      // running dust
      if (g.ground && (g.dustT -= dt) <= 0) { g.dustT = g.duck ? 0.05 : 0.13; g.burst(PX - 14, gy - 2, g.duck ? ['#fff', '#f3e2c2'] : ['#efdcb8', '#e2c99a'], g.duck ? 2 : 1, 50, { gr: -30, size: 0.9, up: 20 }); }
      if (g.inv > 0 && Math.random() < dt * 25) g.burst(PX + E.rand(-25, 25), g.py - E.rand(20, 90), [C.gold2, '#fff'], 1, 40, { gr: -20 });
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
      const top = g.duck ? g.py - 2 * R : g.py - 86, bot = g.py;
      for (let i = g.obs.length - 1; i >= 0; i--) {
        const o = g.obs[i]; o.x -= mv * (o.star ? 1.15 : 1); o.rot += dt * 12;
        const hit = Math.abs(o.x - PX) < 30 && (o.star ? gy - 67 > top && gy - 93 < bot : gy - 78 < bot);
        if (hit) {
          if (g.inv > 0) {
            g.obs.splice(i, 1); g.mand += 2; E.sfx.taiko(); g.shake(8, 0.2);
            g.burst(o.x, gy - 50, [C.gold2, '#fff'], 18, 300); g.pop(o.x, gy - 120, 'BAM! +2 🍊', C.gold2, 28); continue;
          }
          E.sfx.hit(); g.shake(16, 0.45); g.burst(PX, g.py - 50, [C.red, '#fff', C.gold2], 26, 360); return over(g);
        }
        if (o.x < -60) g.obs.splice(i, 1);
      }
      for (let i = g.items.length - 1; i >= 0; i--) {
        const it = g.items[i]; it.x -= mv;
        if (Math.hypot(it.x - PX, it.y - (g.py - 45)) < 40) {
          g.items.splice(i, 1);
          if (it.k === 'm') {
            const n = g.dbl > 0 ? 2 : 1; g.mand += n; E.sfx.coin();
            g.burst(it.x, it.y, [C.orange, '#ffd27a', '#fff'], 9, 170); g.pop(it.x, it.y - 20, `+${n}`, C.gold2, 24);
            g.fly.push({ x: it.x, y: it.y, t0: performance.now() });
          } else if (it.k === 'crane') { g.inv = 5; E.sfx.power(); g.shake(6, 0.2); g.burst(it.x, it.y, ['#fff', C.gold2], 20, 260); g.pop(PX + 60, g.py - 130, 'Invincibil!', '#fff', 30); }
          else { g.dbl = 8; E.sfx.power(); g.shake(6, 0.2); g.burst(it.x, it.y, [C.red, C.gold2], 20, 260); g.pop(PX + 60, g.py - 130, 'Mandarine duble!', C.gold2, 30); }
        } else if (it.x < -40) g.items.splice(i, 1);
      }
    },
    key(g, code) { if (E.KEYS.up.includes(code)) jump(g); },
    // jump the instant the finger touches; a swipe down then ducks (and cancels the hop)
    down(g, x, y) { g.sw = { y, done: false }; jump(g); },
    move(g, x, y) { const s = g.sw; if (s && !s.done && g.ptr.down && y - s.y > 30) { s.done = true; duck(g); } },
    up(g) { g.sw = null; },
    draw(g, c) {
      const gy = g.gy, W = g.W, H = g.H, t = g.t;
      A.sky(c, W, H, { gy });
      for (let k = 0; k < 4; k++) { const P = W + 260, x = ((k * 190 - g.off * 0.06 - t * 8) % P + P) % P - 130; cloud(c, x, gy * (0.12 + ((k * 37) % 30) / 100), 0.7 + (k % 2) * 0.35); }
      c.globalAlpha = 0.45; A.houses(c, W, gy - 22, g.off * 0.2, 0.55); c.globalAlpha = 1;
      A.houses(c, W, gy, g.off * 0.45, 0.85); A.ground(c, W, H, gy, g.off);
      // more road below when the phone is held upright (rows move faster closer to you)
      for (let y = gy + 60, r = 1; y < H; y += 34 + r * 6, r++) {
        const sp = 1 + r * 0.18, L = 30 + r * 6, P = L * 2.2; c.fillStyle = `rgba(150,110,60,${Math.max(0.12, 0.45 - r * 0.05)})`;
        for (let x = -((g.off * sp) % P); x < W; x += P) c.fillRect(x, y, L, 4 + r);
      }
      // speed lines when it gets fast
      if (g.speed > 520) {
        c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineCap = 'round'; c.lineWidth = 3; const a = Math.min(1, (g.speed - 520) / 300);
        for (let k = 0; k < 6; k++) { const L = 40 + (k * 29) % 50, x = W - ((g.off * 1.8 + k * 157) % (W + 200)) + 100, y = gy - 30 - (k * 53) % 150; c.globalAlpha = a * 0.7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + L, y); c.stroke(); }
        c.globalAlpha = 1;
      }
      for (const it of g.items) {
        if (it.k === 'm') { const y = it.y + Math.sin(t * 5 + it.x * 0.03) * 4; c.globalAlpha = 0.25 + 0.15 * Math.sin(t * 8 + it.x); A.circ(c, it.x, y, 19, '#fff3c4'); c.globalAlpha = 1; A.mandarin(c, it.x, y, 13, Math.sin(t * 3 + it.x) * 0.4); }
        else if (it.k === 'crane') { A.circ(c, it.x, it.y, 30 + Math.sin(t * 6) * 3, 'rgba(255,240,160,.5)'); A.crane(c, it.x, it.y + Math.sin(t * 4) * 6, 32); }
        else { A.circ(c, it.x, it.y, 30 + Math.sin(t * 6) * 3, 'rgba(255,240,160,.5)'); A.sack(c, it.x, it.y + Math.sin(t * 4) * 4, 0.8, false); }
      }
      for (const o of g.obs) {
        if (o.star) { c.globalAlpha = 0.25; A.shuriken(c, o.x + 18, gy - 80, 13, o.rot - 0.6); c.globalAlpha = 1; A.shuriken(c, o.x, gy - 80, 15, o.rot); }
        else {
          c.globalAlpha = 0.22; c.fillStyle = '#000'; c.beginPath(); c.ellipse(o.x, gy + 2, 24, 5, 0, 0, E.TAU); c.fill(); c.globalAlpha = 1;
          A.person(c, o.x, gy, 0.8, { head: 'inspector', robe: '#1f2f57', trim: C.gold, pose: 'read', flip: true, t: t + o.x * 0.01 });
        }
      }
      // shadow
      const hgt = gy - g.py, shw = 28 * Math.max(0.35, 1 - hgt / 260);
      c.globalAlpha = 0.25 * Math.max(0.3, 1 - hgt / 300); c.fillStyle = '#000'; c.beginPath(); c.ellipse(PX, gy + 2, shw, shw * 0.22, 0, 0, E.TAU); c.fill(); c.globalAlpha = 1;
      if (g.deadAt) {
        // knocked back, spinning
        const a = (performance.now() - g.deadAt) / 1000, y = Math.min(gy, g.deadPy - (520 * a - 1500 * a * a)), dx = PX - 35 * (1 - Math.exp(-a * 4));
        const rot = Math.min(a * 7, Math.PI / 2 - 0.08), y2 = y - 6 * Math.sin(rot);
        A.person(c, dx, y2, 0.92, { head: 'santa', sword: true, pose: 'hit', t, rot });
        const hx = dx + Math.sin(rot) * 76, hy = y2 - Math.cos(rot) * 76 - 22;
        for (let k = 0; k < 3; k++) { const q = performance.now() / 300 + k * 2.1; A.star5(c, hx + Math.cos(q) * 22, hy + Math.sin(q) * 7, 7, C.gold2); }
      } else {
        if (g.inv > 0) { c.globalAlpha = 0.3 + 0.2 * Math.sin(t * 20); A.circ(c, PX, g.py - 45, 62, C.gold2); c.globalAlpha = 1; }
        const bk = E.glide(g, 'bk', g.duck ? 1 : 0, 30);
        if (bk > 0.5) {
          // rolled into a ball, with motion blur
          for (let k = 3; k >= 1; k--) { c.globalAlpha = 0.12 * (4 - k); ball(c, PX - k * 9, g.py - R * bk, bk, g.roll - k * 0.3); }
          c.globalAlpha = 1; ball(c, PX, g.py - R * bk, bk, g.roll);
        } else {
          const sq = (!g.ground ? E.clamp(1 - g.vy / 5000, 0.88, 1.14) : 1 - Math.sin((g.land / 0.16) * Math.PI) * 0.14) * (1 - bk * 0.5);
          A.person(c, PX, g.py, 0.92, { head: 'santa', sword: true, pose: g.ground ? 'run' : 'jump', t, st: g.pst, sq });
        }
      }
      // mandarins flying to the counter
      const nowF = performance.now(); g.fly = g.fly.filter((f) => (f.t = (nowF - f.t0) / 420) < 1);
      for (const f of g.fly) {
        const e = 1 - Math.pow(1 - f.t, 3), tx = W - 70, ty = 28;
        A.mandarin(c, f.x + (tx - f.x) * e, f.y + (ty - f.y) * e - Math.sin(f.t * Math.PI) * 60, 13 * (1 - f.t * 0.4), f.t * 8);
      }
      A.hud(c, W, `${Math.floor(g.dist)} m`, `🍊 ${g.mand}`, g.dbl > 0 ? `x2 · ${Math.ceil(g.dbl)}s` : g.inv > 0 ? `Invincibil ${Math.ceil(g.inv)}s` : '');
    },
  });
})();
