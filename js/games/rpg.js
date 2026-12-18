/* Game 7 – Lupta din scenetă (turn-based RPG) */
'use strict';
(() => {
  const A = E.art;
  const FOES = [
    { n: 'Ninja', hp: 40, a: [5, 9], head: 'ninja', robe: '#2a2d3e', trim: '#555', sword: true },
    { n: 'Inspectorul', hp: 55, a: [6, 11], head: 'inspector', robe: '#1f2f57', trim: E.C.gold },
    { n: 'Unchiul', hp: 70, a: [7, 12], head: 'uncle', robe: '#7a4a2a', trim: '#e9d6ab' },
    { n: 'Ninja-șef', hp: 95, a: [8, 13], head: 'ninja', robe: '#5a0f14', trim: '#222', band: E.C.gold2, sword: true, big: 1.15 },
  ];
  const pos = (g) => {
    const s = E.clamp(g.W / 330, 1, 1.6), gy = g.H * 0.74;
    return { s, gy, mx: g.W * 0.27 + Math.sin(g.me.lunge * Math.PI) * g.W * 0.22, fx: g.W * 0.73 - Math.sin(g.foe.lunge * Math.PI) * g.W * 0.22 };
  };
  const say = (g, msg, hint = '') => { g.msg = msg; g.hint = hint; };
  function setBtns(g, off) {
    g.buttons([
      { act: 'sword', label: '⚔️ Sabie', off },
      { act: 'mand', label: `🍊 Mandarină (${g.mand})`, off: off || g.mand <= 0 },
      { act: 'shield', label: '🛡️ Scut origami', off: off || g.lastShield },
    ]);
  }
  function startBattle(g) {
    const f = FOES[g.idx];
    g.foe = { ...f, hp: f.hp, max: f.hp, lunge: 0, flash: 0, charged: false, dead: 0 };
    g.mand = 3; g.shield = false; g.lastShield = false; g.phase = 'busy';
    say(g, `Lupta ${g.idx + 1}/4: ${f.n} te provoacă!`); E.sfx.taiko(); setBtns(g, true);
    g.after(1.1, () => playerTurn(g));
  }
  function playerTurn(g) {
    g.phase = 'player';
    if (g.foe.charged) say(g, `${g.foe.n} își adună puterea!`, 'Folosește scutul origami!');
    else say(g, 'Alege o acțiune!');
    setBtns(g, false);
  }
  function hurt(g, who, d, crit) {
    const p = pos(g), x = who === g.me ? p.mx : p.fx, y = p.gy - 60 * p.s;
    who.hp = Math.max(0, who.hp - d); who.flash = 0.3; g.shake(crit ? 16 : 9, 0.3); E.sfx.hit();
    g.burst(x, y, [E.C.red, '#fff', E.C.gold2], crit ? 24 : 14, 280);
    g.pop(x, y - 80 * p.s, crit ? `CRITIC! -${d}` : `-${d}`, crit ? E.C.gold2 : '#fff', crit ? 36 : 30);
  }
  function heal(g, n) { const p = pos(g); g.me.hp = Math.min(g.me.max, g.me.hp + n); g.pop(p.mx, p.gy - 150 * p.s, `+${n} ♥`, '#7be07f', 28); }
  function afterPlayer(g) { if (g.foe.hp <= 0) foeDown(g); else enemyTurn(g); }
  function enemyTurn(g) {
    const f = g.foe;
    if (!f.charged && Math.random() < 0.28) {
      f.charged = true; E.sfx.taiko(0, 0.6); say(g, `${f.n} își adună puterea!`, 'Folosește scutul origami!');
      return g.after(0.9, () => playerTurn(g));
    }
    f.lunge = 1; E.sfx.swoosh();
    g.after(0.25, () => {
      let d = E.randi(f.a[0], f.a[1]); const big = f.charged; f.charged = false;
      if (big) d = Math.round(d * 1.8);
      if (g.shield) { d = Math.round(d * 0.2); g.shield = false; E.sfx.clack(); say(g, 'Scutul a oprit lovitura!'); }
      else say(g, big ? `${f.n} lovește puternic!` : `${f.n} te lovește!`);
      hurt(g, g.me, d, big);
      g.after(0.8, () => (g.me.hp <= 0 ? lose(g) : playerTurn(g)));
    });
  }
  function foeDown(g) {
    g.foe.dying = true; g.wins++; E.sfx.win(); say(g, `Victorie! L-ai învins pe ${g.foe.n}!`);
    g.after(1.9, () => {
      g.idx++;
      if (g.idx >= FOES.length) return finish(g, true);
      g.me.hp = g.me.max; startBattle(g);
    });
  }
  function lose(g) { g.me.dying = true; E.sfx.lose(); say(g, `${g.foe.n} te-a învins…`); g.after(1.3, () => finish(g, false)); }
  function finish(g, win) {
    const sec = Math.round(g.t), mm = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    g.end({ score: g.wins * 10000 + Math.max(0, 9999 - sec), extra: { wins: g.wins, sec }, delay: 0.2,
      title: win ? 'Ai câștigat toate luptele! 🏆' : 'Lupta s-a terminat',
      lines: [`Lupte câștigate: <b>${g.wins} / 4</b>`, `Timp total: <b>${mm}</b>`] });
  }
  const fmtT = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  E.register({
    id: 'rpg', name: 'Lupta din scenetă',
    goal: 'Kichibei luptă pe rând cu Ninja, Inspectorul, Unchiul și Ninja-șef. Alege bine: sabie, mandarină sau scut!',
    how: { touch: 'Atinge butoanele de jos: ⚔️ Sabie (lovitură), 🍊 Mandarină (lovește și te vindecă, de 3 ori pe luptă), 🛡️ Scut origami (oprește aproape toată următoarea lovitură). Când dușmanul își adună puterea, folosește scutul!', keys: 'Click pe butoanele de jos sau tastele 1 = Sabie, 2 = Mandarină (lovește și te vindecă, de 3 ori pe luptă), 3 = Scut origami (oprește aproape toată următoarea lovitură). Când dușmanul își adună puterea, folosește scutul!' },
    view: { H: 600, min: 0.56, max: 1.8 },
    lb: { order: 'desc', crit: 'Lupte câștigate, apoi timpul cel mai scurt', fmt: (r) => `${Math.floor(r.score / 10000)} victorii · ${fmtT(9999 - (r.score % 10000))}` },
    preview(c, W, H, t) {
      const gy = 175, ph = t % 2;
      A.sky(c, W, H, { gy }); A.rect(c, 0, gy, W, H - gy, '#b07a45'); A.stripes(c, 0, 0, W, 18, 20);
      A.person(c, 90 + (ph < 0.5 ? Math.sin(ph * 2 * Math.PI) * 60 : 0), gy, 0.75, { head: 'santa', sword: true, pose: ph < 0.5 ? 'attack' : 'stand', t });
      A.person(c, 235 - (ph > 1 && ph < 1.5 ? Math.sin((ph - 1) * 2 * Math.PI) * 60 : 0), gy, 0.75, { head: 'ninja', robe: '#2a2d3e', trim: '#555', sword: true, flip: true, pose: ph > 1 && ph < 1.5 ? 'attack' : 'stand', t });
      A.bar(c, 50, 35, 80, 9, 0.8 - (ph > 1.25 ? 0.2 : 0), '#4caf50'); A.bar(c, 195, 35, 80, 9, 1 - (ph > 0.25 ? 0.3 : 0), E.C.red2);
    },
    init(g) {
      g.me = { hp: 70, max: 70, lunge: 0, flash: 0 }; g.idx = 0; g.wins = 0; g.proj = null; g.msg = ''; g.hint = '';
      const f = FOES[0]; g.foe = { ...f, hp: f.hp, max: f.hp, lunge: 0, flash: 0, charged: false }; g.mand = 3;
    },
    begin(g) { startBattle(g); },
    act(g, a) {
      if (g.phase !== 'player') return;
      g.phase = 'busy'; setBtns(g, true);
      if (a === 'sword') {
        g.me.lunge = 1; E.sfx.swoosh();
        g.after(0.25, () => {
          if (Math.random() < 0.08) { say(g, 'Ai ratat lovitura!'); E.sfx.bad(); }
          else { const crit = Math.random() < 0.15; let d = E.randi(9, 15); if (crit) d = Math.round(d * 1.6); E.sfx.slice(); hurt(g, g.foe, d, crit); say(g, crit ? 'Lovitură critică cu sabia!' : 'Lovitură cu sabia!'); }
          g.lastShield = false; g.after(0.7, () => afterPlayer(g));
        });
      } else if (a === 'mand') {
        g.mand--; g.proj = { t: 0 }; E.sfx.swoosh();
        g.after(0.4, () => { hurt(g, g.foe, E.randi(6, 9)); heal(g, 10); say(g, 'Mandarina l-a nimerit, iar tu te-ai vindecat!'); g.lastShield = false; g.after(0.7, () => afterPlayer(g)); });
      } else {
        g.shield = true; g.lastShield = true; heal(g, 4); E.sfx.power(); say(g, 'Cocorii de hârtie te protejează!');
        g.after(0.8, () => afterPlayer(g));
      }
    },
    key(g, code) { const m = { Digit1: 'sword', Numpad1: 'sword', Digit2: 'mand', Numpad2: 'mand', Digit3: 'shield', Numpad3: 'shield' }[code]; if (m) this.act(g, m); },
    update(g, dt) {
      for (const w of [g.me, g.foe]) { w.lunge = Math.max(0, w.lunge - dt * 2.2); w.flash -= dt; if (w.dying) w.dead = Math.min(1, (w.dead || 0) + dt * 1.6); }
      if (g.proj && (g.proj.t += dt) > 0.4) g.proj = null;
    },
    draw(g, c) {
      const W = g.W, H = g.H, { s, gy, mx, fx } = pos(g), f = g.foe;
      A.cache(c, 'rpg', W, H, (c) => {
        A.sky(c, W, H, { gy });
        A.rect(c, 0, gy, W, H - gy, '#b07a45');
        c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2;
        for (let y = gy + 18; y < H; y += 18) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
        c.strokeStyle = E.C.ink; c.lineWidth = 4; c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
        A.stripes(c, 0, 0, W, 30, 30);
      });
      A.lantern(c, W * 0.08, 30, 24, g.t); A.lantern(c, W * 0.92, 30, 24, g.t + 1);
      if (f.charged) { c.globalAlpha = 0.3 + 0.2 * Math.sin(g.t * 12); A.circ(c, fx, gy - 55 * s, 70 * s, E.C.red2); c.globalAlpha = 1; }
      if (!(g.me.flash > 0 && Math.floor(g.t * 30) % 2)) A.person(c, mx, gy, s, { head: 'santa', sword: true, pose: g.me.lunge > 0 ? 'attack' : 'stand', rot: -(g.me.dead || 0) * 1.3, t: g.t, st: g.me.st || (g.me.st = {}) });
      if (!(f.flash > 0 && Math.floor(g.t * 30) % 2)) A.person(c, fx, gy, s * (f.big || 1), { head: f.head, robe: f.robe, trim: f.trim, band: f.band, sword: f.sword, flip: true, pose: f.lunge > 0 ? 'attack' : 'stand', rot: (f.dead || 0) * 1.3, alpha: 1 - (f.dead || 0) * 0.7, t: g.t, st: f.st || (f.st = {}) });
      if (g.shield) for (let k = 0; k < 3; k++) { const a = g.t * 2.5 + k * 2.09; A.crane(c, mx + Math.cos(a) * 60 * s, gy - 55 * s + Math.sin(a) * 25 * s, 22 * s); }
      if (g.proj) { const u = g.proj.t / 0.4; A.mandarin(c, mx + 20 + (fx - mx - 40) * u, gy - 70 * s - Math.sin(u * Math.PI) * 90, 12, u * 10); }
      const bw = Math.min(130, W * 0.36), by = gy - 140 * s;
      A.fit(c, `Kichibei ${g.me.hp}/${g.me.max}`, mx, by - 16, bw + 30, 18, '#fff'); A.bar(c, mx - bw / 2, by, bw, 13, g.me.hp / g.me.max, '#4caf50');
      A.fit(c, `${f.n} ${f.hp}/${f.max}`, fx, by - 16, bw + 30, 18, '#fff'); A.bar(c, fx - bw / 2, by, bw, 13, f.hp / f.max, E.C.red2);
      A.txt(c, `Lupta ${Math.min(g.idx + 1, 4)}/4`, 14, 52, 20, E.C.gold2, 'left');
      A.txt(c, `⏱ ${fmtT(Math.floor(g.t))}`, W - 14, 52, 20, '#fff', 'right');
      if (g.msg) A.fit(c, g.msg, W / 2, 92, W - 24, Math.min(26, W / 16), '#fff');
      if (g.hint) A.fit(c, g.hint, W / 2, 124, W - 24, Math.min(24, W / 17), E.C.gold2);
    },
  });
})();
