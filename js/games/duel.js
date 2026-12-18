/* Game 3 – Duelul cu Ninja (reaction time) */
'use strict';
(() => {
  const A = E.art, NINJA = [400, 350, 300];
  function next(g) {
    if (g.pw >= 2 || g.nw >= 2 || g.round >= 3) return finish(g);
    g.round++; g.state = 'ready'; g.msg = `Runda ${g.round}`; g.sub = 'Pregătește-te…'; g.res = null; E.sfx.taiko();
    g.after(1.3, () => { g.state = 'wait'; g.msg = 'Așteaptă…'; g.sub = 'Nu apăsa încă!'; g.go = E.rand(1.5, 4.2); g.drum = 0; });
  }
  function result(g, win, msg, sub) {
    g.state = 'res'; g.res = { win }; g.hist.push(win ? 'w' : 'l'); win ? g.pw++ : g.nw++;
    g.msg = msg; g.sub = sub; g.slash = 0.4; g.shake(12, 0.35);
    if (win) { E.sfx.slice(); E.sfx.taiko(); g.burst(g.W * 0.72, g.H * 0.6, [E.C.red, '#fff', E.C.gold2], 20, 300); }
    else { E.sfx.hit(); g.burst(g.W * 0.28, g.H * 0.6, [E.C.red, '#fff'], 20, 300); }
    g.after(2.3, () => next(g));
  }
  function press(g) {
    if (g.state === 'wait') { E.sfx.bad(); return result(g, false, 'Prea devreme!', 'Descalificat în această rundă.'); }
    if (g.state !== 'now') return;
    const rt = Math.round(performance.now() - g.t0);
    if (rt < 100) { E.sfx.bad(); return result(g, false, 'Prea devreme!', 'Descalificat în această rundă.'); }
    if (g.best == null || rt < g.best) g.best = rt;
    const win = rt < g.nin;
    result(g, win, win ? 'Ai câștigat runda!' : 'Ninja a fost mai rapid!', `Tu: ${rt} ms · Ninja: ${Math.round(g.nin)} ms`);
  }
  function finish(g) {
    const win = g.pw > g.nw, title = win ? 'Ai câștigat duelul! ⚔️' : 'Ninja a câștigat duelul';
    (win ? E.sfx.win : E.sfx.lose)();
    const lines = [`Runde: <b>${g.pw} – ${g.nw}</b>`];
    if (g.best != null) g.end({ score: g.best, title, lines: lines.concat(`Cel mai bun timp de reacție: <b>${g.best} ms</b>`) });
    else g.end({ score: 0, canSave: false, big: '—', title, lines: lines.concat('Nu ai niciun timp valid. Mai încearcă!') });
  }
  E.register({
    id: 'duel', name: 'Duelul cu Ninja',
    goal: 'Așteaptă semnalul „ACUM!” și lovește mai repede decât ninja. Câștigă 2 runde din 3!',
    how: { touch: 'Atinge ecranul imediat ce apare „ACUM!”. Dacă atingi prea devreme, ești descalificat în acea rundă.', keys: 'Apasă Space (sau click) imediat ce apare „ACUM!”. Dacă apeși prea devreme, ești descalificat în acea rundă.' },
    view: { H: 600, min: 0.56, max: 1.8 },
    lb: { order: 'asc', crit: 'Cel mai rapid timp de reacție (mai mic = mai bine)', fmt: (r) => r.score + ' ms' },
    preview(c, W, H, t) {
      const gy = 175, now = t % 2.5 > 1.6;
      A.sky(c, W, H, { gy, night: true }); A.ground(c, W, H, gy, 0);
      A.person(c, 90 + (now ? 40 : 0), gy, 0.8, { head: 'santa', sword: true, pose: now ? 'attack' : 'stand', t });
      A.person(c, 240, gy, 0.8, { head: 'ninja', robe: '#2a2d3e', trim: '#555', sword: true, flip: true, pose: now ? 'hit' : 'stand', rot: now ? 0.4 : 0, t });
      A.txt(c, now ? 'ACUM!' : '…', 160, 45, now ? 40 : 30, now ? E.C.red2 : '#fff');
    },
    init(g) { g.round = 0; g.pw = 0; g.nw = 0; g.best = null; g.hist = []; g.state = 'intro'; g.msg = ''; g.sub = ''; g.res = null; g.slash = 0; },
    begin(g) { next(g); },
    update(g, dt) {
      if (g.slash > 0) g.slash -= dt;
      if (g.state === 'wait') {
        g.go -= dt; g.drum -= dt;
        if (g.drum <= 0) { g.drum = 0.7; E.sfx.taiko(0, 0.35); }
        if (g.go <= 0) { g.state = 'now'; g.msg = 'ACUM!'; g.sub = ''; g.t0 = performance.now(); g.nin = NINJA[g.round - 1] + E.rand(-40, 40); E.sfx.clack(); E.sfx.clack(0.08); }
      } else if (g.state === 'now' && performance.now() - g.t0 > 1500) {
        result(g, false, 'Prea încet!', 'Ninja a lovit primul.');
      }
    },
    down(g) { press(g); },
    key(g, code) { if (code === 'Space' || code === 'Enter') press(g); },
    draw(g, c) {
      const W = g.W, H = g.H, gy = H * 0.78, s = Math.min(1.9, W / 330);
      A.cache(c, 'duel', W, H, (c) => { A.sky(c, W, H, { gy, night: true }); A.ground(c, W, H, gy, 0); }); A.snow(c, W, H, g.t, 40);
      if (g.state === 'now') { c.fillStyle = `rgba(255,235,190,${0.25 + 0.15 * Math.sin(g.t * 40)})`; c.fillRect(0, 0, W, H); }
      let pp = 'stand', np = 'stand', pr = 0, nr = 0;
      if (g.state === 'res' && g.res) { if (g.res.win) { pp = 'attack'; np = 'hit'; nr = 0.5; } else { np = 'attack'; pp = 'hit'; pr = -0.5; } }
      const an = g.an || (g.an = { ps: {}, ns: {} });
      const po = E.glide(an, 'po', pp === 'attack' ? W * 0.12 : 0, 26), no = E.glide(an, 'no', np === 'attack' ? W * 0.12 : 0, 26);
      pr = E.glide(an, 'pr', pr, 10); nr = E.glide(an, 'nr', nr, 10);
      A.person(c, W * 0.27 + po, gy, s, { head: 'santa', sword: true, pose: pp, rot: pr, t: g.t, st: an.ps });
      A.person(c, W * 0.73 - no, gy, s, { head: 'ninja', robe: '#2a2d3e', trim: '#555', sword: true, pose: np, rot: nr, flip: true, t: g.t, st: an.ns });
      if (g.slash > 0 && g.res) {
        const x = g.res.win ? W * 0.73 : W * 0.27;
        c.globalAlpha = g.slash / 0.4; c.strokeStyle = '#fff'; c.lineWidth = 8; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x - 70, gy - 140 * s * 0.8); c.lineTo(x + 70, gy - 20); c.stroke(); c.globalAlpha = 1;
      }
      for (let i = 0; i < 3; i++) E.art.circ(c, W / 2 + (i - 1) * 40, 30, 12, g.hist[i] === 'w' ? E.C.gold2 : g.hist[i] === 'l' ? E.C.red : E.C.paper, 3);
      if (g.state === 'now') A.txt(c, 'ACUM!', W / 2, H * 0.3, Math.min(130, W / 4.5) * (1 + 0.05 * Math.sin(g.t * 30)), E.C.red2);
      else if (g.msg) { A.fit(c, g.msg, W / 2, H * 0.24, W - 30, Math.min(58, W / 9), '#fff'); if (g.sub) A.fit(c, g.sub, W / 2, H * 0.24 + 52, W - 30, Math.min(26, W / 16), E.C.gold2); }
      A.txt(c, `Cel mai bun: ${g.best != null ? g.best + ' ms' : '—'}`, 14, H - 22, Math.min(22, W / 20), '#fff', 'left');
    },
  });
})();
