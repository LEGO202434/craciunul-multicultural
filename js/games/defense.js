/* Game 5 – Apără petrecerea (simple tower defense) */
'use strict';
(() => {
  const A = E.art, MAXW = 10;
  const ty = (g) => g.H * 0.6;
  const lanPos = (g, k) => { const a = -Math.PI / 2 + (k - 2.5) * 0.9; return { x: g.W / 2 + Math.cos(a) * 95, y: ty(g) - 80 + Math.sin(a) * 55 }; };
  const head = (f) => ({ x: f.x, y: f.y - 50 * f.s });

  function startWave(g, n) {
    g.wave = n; g.phase = 'fight'; const boss = n === MAXW;
    g.toSpawn = boss ? 10 : 3 + n * 2; g.spawnInt = Math.max(0.45, 1.35 - n * 0.09); g.spawnT = 0.6;
    g.banner = boss ? 'Atenție! Vine Inspectorul!' : `Valul ${n}`; g.bannerT = 1.8; E.sfx.taiko(); E.sfx.taiko(0.25, 0.7);
    if (boss) g.after(1.5, () => spawn(g, 'boss'));
  }
  function spawn(g, kind) {
    const side = E.randi(0, 3), W = g.W, H = g.H;
    const [x, y] = side === 0 ? [E.rand(0, W), -10] : side === 1 ? [W + 20, E.rand(40, H * 0.95)] : side === 2 ? [-20, E.rand(40, H * 0.95)] : [E.rand(0, W), H + 40];
    const boss = kind === 'boss', fast = kind === 'fast', hp = boss ? 40 : fast ? 1 : 1 + Math.floor((g.wave - 1) / 3);
    g.foes.push({ x, y, hp, max: hp, boss, fast, sp: boss ? 26 : (42 + g.wave * 6) * (fast ? 1.6 : 1) * E.rand(0.9, 1.1), s: boss ? 1.15 : 0.62, flash: 0, dir: false });
  }
  function damage(g, f, d) {
    f.hp -= d; f.flash = 0.15;
    if (f.hp > 0) { if (!f.boss) { const dx = f.x - g.W / 2, dy = f.y - ty(g), l = Math.hypot(dx, dy) || 1; f.x += dx / l * 14; f.y += dy / l * 14; } return; }
    g.foes.splice(g.foes.indexOf(f), 1);
    const m = f.boss ? 10 : f.fast ? 2 : 1; g.mand += m; g.score += f.boss ? 1000 : 10 * g.wave * (f.fast ? 2 : 1);
    E.sfx.coin(); const h = head(f);
    g.burst(h.x, h.y, ['#2a2d3e', '#fff', E.C.red], f.boss ? 30 : 12, f.boss ? 360 : 220);
    g.pop(h.x, h.y - 20, `+${m} 🍊`, E.C.gold2, f.boss ? 40 : 26);
    if (f.boss) g.shake(18, 0.5);
  }
  function over(g, win) {
    (win ? E.sfx.win : E.sfx.lose)();
    const pts = Math.min(g.score, 99999);
    g.end({ score: g.cleared * 100000 + pts, extra: { waves: g.cleared, pts }, title: win ? 'Ai apărat petrecerea! 🎄' : 'Ninja au ajuns la brad!',
      lines: [`Valuri supraviețuite: <b>${g.cleared} / ${MAXW}</b>`, `Puncte: <b>${pts}</b>`] });
  }
  function shop(g) {
    const cd = 6 * g.dmg, cl = 8 + g.lan.length * 7, ch = 4;
    const b = (act, label, cost, ok) => `<button class="btn alt" data-act="${act}"${ok && g.mand >= cost ? '' : ' disabled'}>${label} — 🍊 ${cost}</button>`;
    g.panel(`<h2>Valul ${g.wave} terminat!</h2><p>Ai <b>🍊 ${g.mand}</b> mandarine · Brad: <b>♥ ${g.hp}/${g.maxHp}</b></p>
      <p>Cumpără îmbunătățiri:</p><div class="shop">
      ${b('dmg', `⚔️ Sabie mai ascuțită (nivel ${g.dmg + 1})`, cd, true)}
      ${b('lan', `🏮 Felinar magic care lovește singur (${g.lan.length}/6)`, cl, g.lan.length < 6)}
      ${b('heal', '🌲 Repară bradul (+3 ♥)', ch, g.hp < g.maxHp)}</div>
      <button class="btn big" data-act="go" data-primary>${g.wave + 1 === MAXW ? 'Lupta finală ▶' : 'Valul următor ▶'}</button>`, (a) => {
      if (a === 'go') { startWave(g, g.wave + 1); return true; }
      if (a === 'dmg') { g.mand -= cd; g.dmg++; }
      if (a === 'lan') { g.mand -= cl; g.lan.push({ cd: 0.5, zap: 0 }); }
      if (a === 'heal') { g.mand -= ch; g.hp = Math.min(g.maxHp, g.hp + 3); }
      E.sfx.power(); shop(g);
    });
  }
  E.register({
    id: 'defense', name: 'Apără petrecerea',
    goal: 'Ninja vor să strice bradul de Crăciun! Oprește-i, cumpără îmbunătățiri cu mandarine și învinge-l pe Inspector în valul 10.',
    how: { touch: 'Atinge ninja ca să-i lovești. Ninja mai puternici au nevoie de mai multe atingeri. Între valuri cumperi îmbunătățiri.', keys: 'Dă click pe ninja ca să-i lovești. Ninja mai puternici au nevoie de mai multe click-uri. Între valuri cumperi îmbunătățiri.' },
    view: { H: 640, min: 0.56, max: 1.6 },
    lb: { order: 'desc', crit: 'Valuri supraviețuite, apoi puncte', fmt: (r) => `${Math.floor(r.score / 100000)} valuri · ${r.score % 100000} p` },
    preview(c, W, H, t) {
      c.fillStyle = '#efe6d2'; c.fillRect(0, 0, W, H); A.snow(c, W, H, t, 20);
      A.tree(c, 160, 160, 0.7, t);
      const u = (t % 3) / 3;
      for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.6, r = 170 - u * 105; A.person(c, 160 + Math.cos(a) * r, 140 + Math.sin(a) * r * 0.6, 0.4, { head: 'ninja', robe: '#2a2d3e', trim: '#555', pose: 'run', flip: Math.cos(a) > 0, t }); }
      if (u > 0.5) { c.strokeStyle = '#fff'; c.lineWidth = 3; A.circ(c, 160 + Math.cos(0.6) * (170 - u * 105), 120, 10 + (u - 0.5) * 40, null, 3, '#fff'); }
    },
    init(g) {
      g.foes = []; g.lan = []; g.mand = 0; g.score = 0; g.dmg = 1; g.hp = 10; g.maxHp = 10; g.wave = 0; g.cleared = 0;
      g.toSpawn = 0; g.phase = 'wait'; g.banner = ''; g.bannerT = 0;
    },
    begin(g) { startWave(g, 1); },
    update(g, dt) {
      g.bannerT -= dt;
      if (g.phase !== 'fight') return;
      if (g.toSpawn > 0 && (g.spawnT -= dt) <= 0) { g.toSpawn--; g.spawnT = g.spawnInt * E.rand(0.7, 1.3); spawn(g, g.wave >= 3 && Math.random() < 0.25 ? 'fast' : 'n'); }
      const tx = g.W / 2, tyy = ty(g);
      for (let i = g.foes.length - 1; i >= 0; i--) {
        const f = g.foes[i]; f.flash -= dt;
        const dx = tx - f.x, dy = tyy - f.y, d = Math.hypot(dx, dy);
        if (d < (f.boss ? 66 : 46)) {
          g.foes.splice(i, 1); const dmg = f.boss ? 5 : 1; g.hp -= dmg;
          g.shake(f.boss ? 20 : 10, 0.35); E.sfx.hit();
          g.burst(tx, tyy - 60, [E.C.green, E.C.gold2, '#fff'], 16, 260); g.pop(tx, tyy - 120, `-${dmg} ♥`, E.C.red2, 32);
          if (g.hp <= 0) { g.hp = 0; return over(g, false); }
          continue;
        }
        f.x += dx / d * f.sp * dt; f.y += dy / d * f.sp * dt; f.dir = dx < 0;
      }
      g.lan.forEach((l, k) => {
        l.cd -= dt; l.zap -= dt; if (l.cd > 0) return;
        const p = lanPos(g, k); let best = null, bd = 260;
        for (const f of g.foes) { const h = head(f), dd = Math.hypot(h.x - p.x, h.y - p.y); if (dd < bd) { bd = dd; best = f; } }
        if (best) { const h = head(best); l.cd = 1.5; l.zap = 0.15; l.tx = h.x; l.ty = h.y; E.sfx.clack(0, 0.4); damage(g, best, 1); }
      });
      if (g.toSpawn === 0 && g.foes.length === 0 && (g.wave < MAXW || g.bossDone)) {
        g.phase = 'clear'; g.cleared = g.wave; g.mand += 3;
        if (g.wave === MAXW) return over(g, true);
        E.sfx.win(); g.banner = 'Val respins! +3 🍊'; g.bannerT = 1.2; g.after(1.1, () => shop(g));
      }
      if (g.wave === MAXW && g.foes.some((f) => f.boss)) g.bossSeen = true;
      if (g.bossSeen && !g.foes.some((f) => f.boss)) g.bossDone = true;
    },
    down(g, x, y) {
      let best = null, bd = 1e9;
      for (const f of g.foes) { const h = head(f), d = Math.hypot(x - h.x, y - (h.y + 15 * f.s)); if (d < (f.boss ? 75 : 44) && d < bd) { bd = d; best = f; } }
      if (best) { E.sfx.clack(); g.burst(x, y, '#fff', 6, 150); damage(g, best, g.dmg); } else g.burst(x, y, '#bbb', 4, 80);
    },
    draw(g, c) {
      const W = g.W, H = g.H, tx = W / 2, tyy = ty(g);
      A.cache(c, 'defense', W, H, (c) => {
        c.fillStyle = '#efe6d2'; c.fillRect(0, 0, W, H);
        c.strokeStyle = 'rgba(160,130,80,.25)'; c.lineWidth = 2;
        for (let r = 120; r < Math.max(W, H); r += 70) { c.beginPath(); c.ellipse(tx, tyy, r, r * 0.6, 0, 0, E.TAU); c.stroke(); }
      });
      A.snow(c, W, H, g.t, 30);
      const fd = (f) => {
        if (f.flash > 0 && Math.floor(g.t * 40) % 2) return;
        if (f.boss) A.person(c, f.x, f.y, f.s, { head: 'inspector', robe: '#1f2f57', trim: E.C.gold, pose: 'run', flip: f.dir, t: g.t });
        else A.person(c, f.x, f.y, f.s, { head: 'ninja', robe: f.fast ? '#5a0f14' : '#2a2d3e', trim: '#555', band: f.fast ? E.C.gold2 : E.C.red, pose: 'run', flip: f.dir, t: g.t });
        if (f.max > 1) A.bar(c, f.x - 22 * f.s / 0.62, f.y - 115 * f.s, 44 * f.s / 0.62, 7, f.hp / f.max, E.C.red2);
      };
      const sorted = g.foes.slice().sort((a, b) => a.y - b.y);
      sorted.filter((f) => f.y < tyy).forEach(fd);
      A.tree(c, tx, tyy, 1, g.t);
      sorted.filter((f) => f.y >= tyy).forEach(fd);
      g.lan.forEach((l, k) => {
        const p = lanPos(g, k); A.lantern(c, p.x, p.y - 20, 26, g.t + k);
        if (l.zap > 0) { c.strokeStyle = E.C.gold2; c.lineWidth = 4; c.beginPath(); c.moveTo(p.x, p.y + 12); c.lineTo(l.tx, l.ty); c.stroke(); }
      });
      A.bar(c, tx - 60, tyy + 14, 120, 14, g.hp / g.maxHp, '#4caf50');
      A.hud(c, W, `🍊 ${g.mand}`, `♥ ${g.hp}`, `Valul ${Math.max(1, g.wave)}/${MAXW}`);
      if (g.bannerT > 0) A.fit(c, g.banner, W / 2, H * 0.2, W - 30, Math.min(52, W / 10), E.C.gold2);
    },
  });
})();
