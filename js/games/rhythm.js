/* Game 6 – Ritm kabuki: an original pentatonic melody generated in code, arrows to hit on time. */
'use strict';
(() => {
  const A = E.art, COLS = ['#d93a2b', '#e0a91a', '#3f6fd0', '#2f9a52'];
  const KEYMAP = { ArrowLeft: 0, KeyA: 0, ArrowDown: 1, KeyS: 1, ArrowUp: 2, KeyW: 2, ArrowRight: 3, KeyD: 3 };
  const BPM = 104, E8 = 30 / BPM, LEAD = 1.6, FALL = 1.5;
  let SONG = null;
  const pnow = () => performance.now() / 1000; // song clock; audio is scheduled relative to it

  function makeSong() {
    let s = 1874; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const SC = [62, 64, 67, 69, 71, 74, 76, 79]; // Japanese "yo" pentatonic scale on D
    const RH = [[2, 2, 2, 2], [2, 1, 1, 2, 2], [1, 1, 2, 2, 2], [3, 1, 2, 2], [2, 2, 4], [2, 2, 1, 1, 2], [4, 2, 2]];
    let idx = 2;
    const phrase = (end) => {
      const bars = [];
      for (let b = 0; b < 4; b++) {
        const r = RH[Math.floor(rnd() * RH.length)], bar = []; let p = 0;
        r.forEach((d, k) => {
          idx = Math.max(0, Math.min(7, idx + [-2, -1, -1, 0, 1, 1, 2][Math.floor(rnd() * 7)]));
          if (b === 3 && k === r.length - 1) idx = end;
          bar.push({ p, d, i: idx }); p += d;
        });
        bars.push(bar);
      }
      return bars;
    };
    const P1 = phrase(0), P2 = phrase(5), P3 = phrase(0);
    const form = [...P1, ...P3, ...P2, ...P1, ...P2, ...P3], INTRO = 1, ROOT = [50, 55, 57, 50];
    const ev = [], notes = [], total = INTRO + form.length;
    for (let b = 0; b < total; b++) {
      const t0 = b * 8 * E8;
      for (let k = 0; k < 4; k++) {
        const t = t0 + k * 2 * E8;
        ev.push({ t, f: k === 0 ? (at) => E.sfx.taiko(at, 1) : k === 2 ? (at) => E.sfx.taiko(at, 0.55) : (at) => E.sfx.clack(at, 0.5) });
        if (b >= INTRO + 8) ev.push({ t: t + E8, f: (at) => E.sfx.bell(at, 0.6) });
      }
      if (b < INTRO) continue;
      const r = ROOT[b % 4]; ev.push({ t: t0, f: (at) => E.sfx.pluck(r, at, 0.7) });
      for (const n of form[b - INTRO]) {
        const t = t0 + n.p * E8, m = SC[n.i];
        ev.push({ t, f: (at) => E.sfx.pluck(m, at, 1) });
        if (n.p % 2 === 0 || n.d >= 2) notes.push({ t, lane: n.i % 4 });
      }
    }
    ev.sort((a, b) => a.t - b.t);
    return { ev, notes, end: total * 8 * E8 };
  }
  const laneW = (g) => Math.min(110, (g.W - 20) / 4);
  const x0 = (g) => (g.W - laneW(g) * 4) / 2;
  const laneX = (g, l) => x0(g) + laneW(g) * (l + 0.5);
  const hitY = (g) => g.H - 100;
  const songT = (g) => (g.start == null ? -LEAD : pnow() - g.start);

  function hit(g, l) {
    if (g.start == null) return;
    g.press[l] = 0.12; const st = songT(g); let best = null, bd = 0.16;
    for (let i = g.ni; i < g.notes.length; i++) {
      const n = g.notes[i]; if (n.t - st > 0.2) break;
      if (n.done || n.lane !== l) continue;
      const d = Math.abs(n.t - st); if (d < bd) { bd = d; best = n; }
    }
    if (!best) return;
    best.done = true; const perfect = bd <= 0.07;
    g.combo++; g.maxc = Math.max(g.maxc, g.combo); g.cnt[perfect ? 'p' : 'b']++;
    g.score += (perfect ? 100 : 50) + Math.min(g.combo, 50) * 2;
    g.judge = perfect ? 'Perfect!' : 'Bine!'; g.jcol = perfect ? E.C.gold2 : '#fff'; g.jt = 0.5;
    g.burst(laneX(g, l), hitY(g), [COLS[l], '#fff', E.C.gold2], perfect ? 16 : 8, perfect ? 260 : 160, { gr: 300 });
    if (g.combo % 10 === 0) { g.pop(g.W / 2, g.H * 0.32, `COMBO x${g.combo}!`, E.C.gold2, 36); }
  }
  E.register({
    id: 'rhythm', name: 'Ritm kabuki',
    goal: 'Apasă săgețile exact când ajung la linie, în ritmul tobelor taiko. Fă combo-uri!',
    how: { touch: 'Atinge coloana săgeții exact când săgeata ajunge la conturul de jos. Poți folosi mai multe degete.', keys: 'Apasă săgețile ← ↓ ↑ → (sau A S W D) exact când săgeata ajunge la conturul de jos.' },
    view: { H: 640, min: 0.5, max: 1.4 },
    lb: { order: 'desc', crit: 'Cele mai multe puncte (precizia e afișată)', fmt: (r) => `${r.score} p` + (r.extra && r.extra.acc != null ? ` · ${r.extra.acc}%` : '') },
    preview(c, W, H, t) {
      c.fillStyle = '#1c1530'; c.fillRect(0, 0, W, H); A.stripes(c, 0, 0, 60, H, 20); A.stripes(c, 260, 0, 60, H, 20);
      for (let l = 0; l < 4; l++) A.arrow(c, 85 + l * 50, 170, 34, l, null, 2.5, '#fff');
      for (let k = 0; k < 6; k++) { const l = (k * 3) % 4, y = ((t * 80 + k * 45) % 230) - 30; A.arrow(c, 85 + l * 50, y, 32, l, COLS[l], 2.5); }
    },
    init(g) {
      SONG = SONG || makeSong(); g.song = SONG; g.notes = SONG.notes.map((n) => ({ ...n, done: false }));
      g.ei = 0; g.ni = 0; g.score = 0; g.combo = 0; g.maxc = 0; g.cnt = { p: 0, b: 0, m: 0 }; g.press = [0, 0, 0, 0]; g.jt = 0; g.start = null;
    },
    begin(g) { E.audio(); g.start = pnow() + LEAD; },
    update(g, dt) {
      const st = songT(g), ev = g.song.ev;
      while (g.ei < ev.length && ev[g.ei].t < st + 0.3) { const e = ev[g.ei++]; e.f(Math.max(0, g.start + e.t - pnow())); }
      for (let i = g.ni; i < g.notes.length; i++) {
        const n = g.notes[i]; if (n.t > st) break;
        if (!n.done && st - n.t > 0.16) { n.done = true; g.combo = 0; g.cnt.m++; g.judge = 'Ratat'; g.jcol = E.C.red2; g.jt = 0.5; }
      }
      while (g.ni < g.notes.length && g.notes[g.ni].done) g.ni++;
      for (let l = 0; l < 4; l++) g.press[l] -= dt;
      g.jt -= dt;
      if (st > g.song.end + 1) {
        const tot = g.notes.length, acc = tot ? Math.round((g.cnt.p + 0.5 * g.cnt.b) / tot * 100) : 0;
        E.sfx.win();
        g.end({ score: g.score, extra: { acc }, title: 'Spectacol încheiat! 🎭', lines: [`Precizie: <b>${acc}%</b> · Combo maxim: <b>${g.maxc}</b>`, `Perfect: ${g.cnt.p} · Bine: ${g.cnt.b} · Ratat: ${g.cnt.m}`] });
      }
    },
    down(g, x) { hit(g, E.clamp(Math.floor((x - x0(g)) / laneW(g)), 0, 3)); },
    key(g, code) { if (code in KEYMAP) hit(g, KEYMAP[code]); },
    draw(g, c) {
      const W = g.W, H = g.H, lw = laneW(g), xs = x0(g), hy = hitY(g), st = songT(g);
      c.fillStyle = '#1c1530'; c.fillRect(0, 0, W, H);
      A.stripes(c, 0, 0, xs - 6, H); A.stripes(c, xs + lw * 4 + 6, 0, W - (xs + lw * 4 + 6), H);
      for (let l = 0; l < 4; l++) {
        c.fillStyle = g.press[l] > 0 ? 'rgba(255,220,120,.3)' : l % 2 ? 'rgba(246,234,208,.08)' : 'rgba(246,234,208,.14)';
        c.fillRect(xs + l * lw, 0, lw, H);
      }
      c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(xs, hy - lw * 0.4, lw * 4, lw * 0.8);
      for (let l = 0; l < 4; l++) A.arrow(c, laneX(g, l), hy, lw * 0.75 * (g.press[l] > 0 ? 1.12 : 1), l, g.press[l] > 0 ? COLS[l] : null, 3, '#fff');
      const spd = (hy + 60) / FALL;
      for (let i = g.ni; i < g.notes.length; i++) {
        const n = g.notes[i], y = hy - (n.t - st) * spd; if (y < -60) break;
        if (!n.done) A.arrow(c, laneX(g, n.lane), y, lw * 0.72, n.lane, COLS[n.lane], 3);
      }
      if (g.jt > 0) A.txt(c, g.judge, W / 2, hy - 150, Math.min(44, W / 9), g.jcol);
      if (g.combo > 1) A.txt(c, `${g.combo} combo`, W / 2, hy - 105, Math.min(26, W / 15), '#fff');
      if (st < 0 && g.start != null) A.txt(c, String(Math.ceil(-st)), W / 2, H * 0.4, 80, E.C.gold2);
      A.hud(c, W, `${g.score} p`, '');
      A.bar(c, 14, 50, W - 28, 8, E.clamp(st / g.song.end, 0, 1), E.C.gold2);
    },
  });
})();
