/* Crăciunul Multicultural – shared mini-game engine:
   canvas scaling, input, Web Audio sounds, particles, floating texts, screen shake, art helpers. */
'use strict';
const E = (() => {
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const randi = (a, b) => Math.floor(rand(a, b + 1));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const segDist = (ax, ay, bx, by, px, py) => {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    const u = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
    return Math.hypot(px - ax - u * dx, py - ay - u * dy);
  };
  const isTouch = matchMedia('(pointer: coarse)').matches;
  const C = {
    red: '#b81d24', red2: '#e0402f', gold: '#d9a520', gold2: '#f2c94c', ink: '#1b1b2a', paper: '#f6ead0',
    indigo: '#24345c', orange: '#f28c1b', green: '#2f6b3a', skin: '#f3c9a0', white: '#fffaf0',
  };

  /* ---------------- Sound: everything synthesized with Web Audio ---------------- */
  let ac = null, master = null, noiseBuf = null;
  // volume 0..1 (0 = no sound), remembered on this device
  let vol = (() => { const v = parseFloat(localStorage.getItem('cm_vol')); return isFinite(v) ? Math.min(1, Math.max(0, v)) : localStorage.getItem('cm_mute') === '1' ? 0 : 0.8; })();
  let muted = vol === 0, lastVol = vol || 0.8;
  function audio() {
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain(); master.gain.value = 0.7 * vol; master.connect(ac.destination);
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { ac = null; }
    }
    if (ac && ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(freq, dur, o = {}) {
    const a = audio(); if (!a || muted) return;
    const t = a.currentTime + (o.at || 0), vol = o.vol || 0.3;
    const osc = a.createOscillator(), gn = a.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * o.slide), t + dur);
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(vol, t + (o.attack || 0.005));
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gn); gn.connect(o.out || master); osc.start(t); osc.stop(t + dur + 0.05);
  }
  function noise(dur, o = {}) {
    const a = audio(); if (!a || muted) return;
    const t = a.currentTime + (o.at || 0);
    const src = a.createBufferSource(), f = a.createBiquadFilter(), gn = a.createGain();
    src.buffer = noiseBuf; f.type = o.filter || 'bandpass'; f.frequency.value = o.freq || 1000; f.Q.value = o.q || 1;
    gn.gain.setValueAtTime(o.vol || 0.3, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(gn); gn.connect(o.out || master); src.start(t); src.stop(t + dur + 0.05);
  }
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // Plucked string (Karplus-Strong): sounds like a koto / shamisen instead of an electronic beep.
  const ksCache = {};
  function koto(freq, at = 0, vol = 0.5, out) {
    const a = audio(); if (!a || muted) return;
    const key = Math.round(freq * 10);
    let buf = ksCache[key];
    if (!buf) {
      const sr = a.sampleRate, n = Math.floor(sr * 2), p = Math.max(2, Math.round(sr / freq));
      buf = ksCache[key] = a.createBuffer(1, n, sr); const d = buf.getChannelData(0);
      for (let i = 0; i < p; i++) d[i] = Math.random() * 2 - 1;
      for (let i = 1; i < p; i++) d[i] = (d[i] + d[i - 1]) * 0.5; // softer attack
      for (let i = p; i < n; i++) d[i] = (d[i - p] + d[i - p + 1]) * 0.4975;
    }
    const src = a.createBufferSource(), gn = a.createGain(), t = a.currentTime + at;
    src.buffer = buf; gn.gain.value = vol; src.connect(gn); gn.connect(out || master); src.start(t);
  }
  const sfx = {
    taiko: (at = 0, v = 1) => { tone(95, 0.45, { vol: 0.9 * v, slide: 0.5, at }); noise(0.1, { vol: 0.35 * v, freq: 180, at }); },
    clack: (at = 0, v = 1) => { noise(0.05, { vol: 0.7 * v, freq: 2600, q: 6, at }); tone(1900, 0.04, { type: 'square', vol: 0.06 * v, at }); },
    pluck: (m, at = 0, v = 1) => koto(midi(m), at, 0.55 * v),
    bell: (at = 0, v = 1) => noise(0.06, { vol: 0.18 * v, freq: 7000, q: 2, filter: 'highpass', at }),
    slice: () => noise(0.14, { vol: 0.4, freq: 3000, filter: 'highpass' }),
    swoosh: () => noise(0.22, { vol: 0.3, freq: 1200, q: 0.7 }),
    coin: () => { tone(988, 0.08, { type: 'triangle', vol: 0.25 }); tone(1319, 0.14, { type: 'triangle', vol: 0.25, at: 0.06 }); },
    hit: () => { tone(150, 0.3, { type: 'sawtooth', vol: 0.25, slide: 0.4 }); noise(0.18, { vol: 0.45, freq: 500 }); },
    bad: () => tone(200, 0.28, { type: 'square', vol: 0.12, slide: 0.6 }),
    power: () => [0, 4, 7, 12].forEach((n, i) => tone(midi(72 + n), 0.15, { type: 'triangle', vol: 0.2, at: i * 0.06 })),
    win: () => [0, 4, 7, 12].forEach((n, i) => tone(midi(67 + n), 0.3, { type: 'triangle', vol: 0.25, at: i * 0.13 })),
    lose: () => [7, 3, 0].forEach((n, i) => tone(midi(60 + n), 0.35, { type: 'triangle', vol: 0.22, at: i * 0.2 })),
  };
  function setVol(v) {
    vol = Math.min(1, Math.max(0, v)); muted = vol === 0; if (vol > 0) lastVol = vol;
    localStorage.setItem('cm_vol', String(vol));
    if (master) master.gain.setTargetAtTime(0.7 * vol, ac.currentTime, 0.03);
    music.vol(vol);
    document.querySelectorAll('.mute').forEach((b) => {
      b.textContent = vol === 0 ? '🔇' : vol < 0.45 ? '🔉' : '🔊';
      b.setAttribute('aria-label', 'Volum');
    });
  }
  const setMute = (m) => setVol(m ? 0 : lastVol);
  const now = () => (ac ? ac.currentTime : performance.now() / 1000);

  /* Background music: "Silent Night" in Japanese by Pawpaw Charlie (YouTube), used with the author's permission. */
  const music = (() => {
    let want = false, el = null, mg = null;
    let playing = false;
    const MV = 0.55;
    const setV = () => {
      if (!el) return;
      if (mg) mg.gain.setTargetAtTime(MV * vol, ac.currentTime, 0.03); else el.volume = MV * vol;
    };
    const start = () => {
      playing = true;
      if (!want || document.hidden) return;
      if (!el) {
        el = new Audio('assets/music/silent-night.mp3?v=2'); el.loop = true; el.setAttribute('playsinline', '');
        // through Web Audio, so the volume bar also works on iPhone (where audio.volume is ignored)
        const a = audio();
        if (a) { try { const src = a.createMediaElementSource(el); mg = a.createGain(); src.connect(mg); mg.connect(a.destination); el.volume = 1; } catch (e) { mg = null; } }
        setV();
      }
      if (ac && ac.state !== 'running') ac.resume().catch(() => {});
      el.play().catch(() => {}); // play() may be refused until the first tap
    };
    const stop = () => { playing = false; if (el) el.pause(); };
    // iPhone/Android: când ieși din aplicație, blochezi ecranul sau schimbi tab-ul, muzica și sunetele se opresc
    const away = () => { if (el) el.pause(); if (ac && ac.state === 'running') ac.suspend().catch(() => {}); };
    const back = () => {
      if (document.hidden) return;
      if (ac && ac.state !== 'running') ac.resume().catch(() => {});
      if (playing && want && el) { el.muted = muted; el.play().catch(() => {}); }
    };
    document.addEventListener('visibilitychange', () => (document.hidden ? away() : back()));
    addEventListener('pagehide', away);
    addEventListener('freeze', away);
    addEventListener('pageshow', back);
    addEventListener('blur', () => setTimeout(() => { if (document.hidden || !document.hasFocus()) away(); }, 250));
    addEventListener('focus', back);
    // safety net: if the page is hidden but something is still playing, stop it
    setInterval(() => { if (document.hidden && ((el && !el.paused) || (ac && ac.state === 'running'))) away(); }, 1000);
    return { enable() { want = true; if (!cur || !cur.noMusic) start(); }, start, stop, vol: setV };
  })();

  /* ---------------- Art helpers (woodblock style, all drawn in code) ---------------- */
  function circ(c, x, y, r, fill, lw, st = C.ink) {
    c.beginPath(); c.arc(x, y, r, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (lw) { c.lineWidth = lw; c.strokeStyle = st; c.stroke(); }
  }
  function poly(c, p, fill, lw, st = C.ink) {
    c.beginPath(); c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (lw) { c.lineWidth = lw; c.strokeStyle = st; c.lineJoin = 'round'; c.stroke(); }
  }
  function rect(c, x, y, w, h, fill, lw, st = C.ink) {
    c.beginPath(); c.rect(x, y, w, h);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (lw) { c.lineWidth = lw; c.strokeStyle = st; c.stroke(); }
  }
  function rrect(c, x, y, w, h, r, fill, lw, st = C.ink) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (lw) { c.lineWidth = lw; c.strokeStyle = st; c.stroke(); }
  }
  const FONT = '"Trebuchet MS","Segoe UI",system-ui,sans-serif';
  function txt(c, s, x, y, size, col = '#fff', align = 'center', stroke = true) {
    c.font = `800 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle';
    if (stroke) { c.lineWidth = Math.max(2, size * 0.16); c.strokeStyle = C.ink; c.lineJoin = 'round'; c.strokeText(s, x, y); }
    c.fillStyle = col; c.fillText(s, x, y);
  }
  function fit(c, s, x, y, maxW, size, col) {
    c.font = `800 ${size}px ${FONT}`;
    const w = c.measureText(s).width;
    txt(c, s, x, y, w > maxW ? Math.max(10, size * maxW / w) : size, col);
  }
  const sp = (a, s) => a.map((v) => v * s);

  const A = { circ, poly, rect, rrect, txt, fit };
  A.mandarin = (c, x, y, r, rot = 0) => {
    c.save(); c.translate(x, y); c.rotate(rot);
    circ(c, 0, 0, r, C.orange, Math.max(1.5, r * 0.13));
    c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(-r * 0.38, -r * 0.35, r * 0.26, r * 0.15, -0.7, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(r * 0.3, -r * 0.98, r * 0.42, r * 0.17, -0.5, 0, TAU);
    c.fillStyle = C.green; c.fill(); c.lineWidth = Math.max(1, r * 0.08); c.strokeStyle = C.ink; c.stroke();
    c.restore();
  };
  A.half = (c, x, y, r, rot) => {
    c.save(); c.translate(x, y); c.rotate(rot);
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI); c.closePath(); c.fillStyle = C.orange; c.fill();
    c.lineWidth = r * 0.12; c.strokeStyle = C.ink; c.stroke();
    c.beginPath(); c.arc(0, 0, r * 0.78, 0, Math.PI); c.closePath(); c.fillStyle = '#ffd27a'; c.fill();
    c.strokeStyle = '#f0a030'; c.lineWidth = r * 0.06;
    for (let k = 1; k < 5; k++) { const a = k * Math.PI / 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78); c.stroke(); }
    c.restore();
  };
  A.shuriken = (c, x, y, r, rot = 0) => {
    c.save(); c.translate(x, y); c.rotate(rot);
    const p = [];
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.3 : r; p.push(Math.cos(a) * rr, Math.sin(a) * rr); }
    poly(c, p, '#8a94a6', Math.max(1.5, r * 0.12));
    circ(c, 0, 0, r * 0.18, C.paper, Math.max(1, r * 0.08));
    c.restore();
  };
  A.lantern = (c, x, y, s, t = 0) => {
    c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.7) * 0.1);
    c.strokeStyle = C.ink; c.lineWidth = s * 0.06; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, s * 0.25); c.stroke();
    c.fillStyle = 'rgba(255,190,80,.22)'; c.beginPath(); c.arc(0, s * 0.75, s * 0.7, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(0, s * 0.75, s * 0.36, s * 0.48, 0, 0, TAU); c.fillStyle = C.red; c.fill();
    c.lineWidth = s * 0.06; c.stroke();
    c.strokeStyle = '#7a0f14'; c.lineWidth = s * 0.035;
    for (const k of [-0.3, 0, 0.3]) {
      const hw = 0.36 * Math.sqrt(Math.max(0, 1 - (k / 0.48) ** 2));
      c.beginPath(); c.ellipse(0, s * (0.75 + k), s * hw, s * 0.05, 0, 0, TAU); c.stroke();
    }
    rect(c, -s * 0.2, s * 0.22, s * 0.4, s * 0.1, C.ink);
    rect(c, -s * 0.2, s * 1.18, s * 0.4, s * 0.1, C.ink);
    c.restore();
  };
  A.crane = (c, x, y, s, rot = 0, col = '#fff', wing = '#f6c9c2') => {
    c.save(); c.translate(x, y); c.rotate(rot);
    const lw = Math.max(1.2, s * 0.05);
    poly(c, sp([-0.35, 0.02, -0.78, -0.42, -0.28, 0.1], s), col, lw);
    poly(c, sp([0.3, 0.02, 0.62, -0.45, 0.74, -0.4, 0.66, -0.37, 0.42, 0.06], s), col, lw);
    poly(c, sp([-0.5, 0.05, 0, -0.12, 0.45, 0.05, 0, 0.24], s), col, lw);
    poly(c, sp([-0.18, -0.02, 0.06, -0.8, 0.22, -0.02], s), wing, lw);
    c.restore();
  };
  A.sack = (c, x, y, s, open) => {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-24, -6); c.quadraticCurveTo(-36, 24, 0, 26); c.quadraticCurveTo(36, 24, 24, -6); c.closePath();
    c.fillStyle = C.red; c.fill(); c.lineWidth = 2.5; c.strokeStyle = C.ink; c.stroke();
    if (open) { c.beginPath(); c.ellipse(0, -6, 26, 8, 0, 0, TAU); c.fillStyle = '#4a0c10'; c.fill(); c.stroke(); }
    else { poly(c, [-10, -6, 0, -18, 10, -6], C.red, 2.5); rect(c, -10, -9, 20, 5, C.gold, 2); }
    circ(c, 0, 10, 5, C.gold2, 1.5);
    c.restore();
  };
  A.star5 = (c, x, y, r, col) => {
    const p = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; p.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    poly(c, p, col, 2.5);
  };
  A.tree = (c, x, y, s, t = 0) => {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round';
    rect(c, -9, -22, 18, 22, '#6b3f22', 3);
    [[70, -20, -85], [56, -62, -125], [40, -100, -160]].forEach(([w, b, tp]) => poly(c, [-w, b, w, b, 0, tp], C.green, 3));
    c.strokeStyle = C.gold2; c.lineWidth = 3;
    [[-48, -32, 30, -52], [-40, -74, 24, -94], [-28, -108, 16, -128]].forEach(([a, b, d, e]) => {
      c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo((a + d) / 2, (b + e) / 2 + 12, d, e); c.stroke();
    });
    [[-40, -28], [30, -40], [-5, -48], [-30, -72], [25, -78], [-15, -108], [14, -118], [0, -140]].forEach(([ox, oy], i) =>
      circ(c, ox, oy, 5.5, i % 2 ? C.orange : (Math.sin(t * 4 + i) > 0 ? C.red2 : '#ffd27a'), 1.8));
    A.star5(c, 0, -165, 14, C.gold2);
    c.restore();
  };

  const HEADS = {
    santa(c) {
      circ(c, 0, 0, 12, C.skin, 2.5);
      c.beginPath(); c.moveTo(-12, -2); c.quadraticCurveTo(-14, 18, 0, 25); c.quadraticCurveTo(14, 18, 12, -2);
      c.quadraticCurveTo(6, 6, 0, 5); c.quadraticCurveTo(-6, 6, -12, -2);
      c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = C.ink; c.stroke();
      circ(c, -4.5, -3, 1.9, C.ink); circ(c, 4.5, -3, 1.9, C.ink); circ(c, 0, 1.5, 2.6, '#e8907a');
      poly(c, [-13, -8, 13, -8, 3, -28, -16, -22], C.red, 2.5);
      circ(c, -17, -22, 4.5, '#fff', 2);
      rrect(c, -15, -12, 30, 7, 3, '#fff', 2.5);
      circ(c, 0, -8.5, 2.6, C.gold2, 1.5);
    },
    ninja(c, t, o) {
      c.strokeStyle = o.band || C.red; c.lineWidth = 3; c.beginPath();
      c.moveTo(-11, -7); c.quadraticCurveTo(-20, -6 + Math.sin(t * 9) * 3, -26, -2 + Math.sin(t * 9 + 1) * 4);
      c.moveTo(-11, -7); c.quadraticCurveTo(-19, -1, -24, 5 + Math.sin(t * 9 + 2) * 3); c.stroke();
      circ(c, 0, 0, 12.5, o.robe || '#2a2d3e', 2.5);
      rrect(c, -10, -5, 20, 8, 3, C.skin, 1.5);
      circ(c, -4, -1, 2.2, '#fff'); circ(c, 4, -1, 2.2, '#fff'); circ(c, -3.5, -1, 1.1, C.ink); circ(c, 4.5, -1, 1.1, C.ink);
      c.strokeStyle = C.ink; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-7, -5); c.lineTo(-2, -3.5); c.moveTo(7, -5); c.lineTo(2, -3.5); c.stroke();
      rect(c, -12.5, -10, 25, 4, o.band || C.red, 1.5);
    },
    inspector(c) {
      circ(c, 0, 0, 12, C.skin, 2.5);
      circ(c, -4.5, -2, 1.8, C.ink); circ(c, 4.5, -2, 1.8, C.ink);
      c.strokeStyle = C.ink; c.lineWidth = 3; c.beginPath(); c.moveTo(-8, 5); c.quadraticCurveTo(-3, 2, 0, 5); c.quadraticCurveTo(3, 2, 8, 5); c.stroke();
      rect(c, -11, -22, 22, 13, '#1f2f57', 2.5);
      poly(c, [-13, -9, 15, -9, 18, -5, -13, -6], C.ink, 1.5);
      circ(c, 0, -16, 3, C.gold2, 1.2);
    },
    uncle(c) {
      circ(c, 0, 0, 12.5, C.skin, 2.5);
      rect(c, -3, -20, 6, 9, C.ink, 1.5);
      c.fillStyle = '#666'; c.fillRect(-12.5, -3, 3, 8); c.fillRect(9.5, -3, 3, 8);
      c.strokeStyle = C.ink; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-8, -7); c.lineTo(-2, -4); c.moveTo(8, -7); c.lineTo(2, -4); c.stroke();
      circ(c, -4.5, -1, 1.8, C.ink); circ(c, 4.5, -1, 1.8, C.ink);
      c.beginPath(); c.arc(0, 9, 4, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    },
  };
  /* A character standing on (x,y) = feet; about 100*s px tall.
     o: head(santa|ninja|inspector|uncle), robe, trim, belt, legs, band, pose(stand|run|jump|duck|attack|hit|up), sword, sack, flip, rot, alpha, t */
  A.person = (c, x, y, s, o = {}) => {
    const t = o.t || 0, pose = o.pose || 'stand', robe = o.robe || C.red;
    const sw = pose === 'run' ? Math.sin(t * 16) * 0.75 : 0;
    const up = pose === 'up';
    // target angles for this pose
    const T = {
      l1: pose === 'jump' ? 0.9 : sw, l2: pose === 'jump' ? 0.35 : -sw,
      ba: up ? 2.75 : pose === 'read' ? -0.55 : pose === 'run' ? sw * 0.8 : pose === 'jump' ? 2.3 : 0.35,
      fa: up ? -2.75 : pose === 'read' ? -0.65 : pose === 'attack' ? -1.75 : pose === 'run' ? -sw * 0.8 : pose === 'jump' ? -2.3 : pose === 'hit' ? -2.6 : -0.3,
      dk: pose === 'duck' ? 1 : 0, ln: pose === 'run' ? 0.09 : pose === 'jump' ? 0.05 : 0,
    };
    // o.st = a small object kept by the game: limbs glide to the new pose instead of snapping
    let P = T;
    if (o.st) {
      const st = o.st, now = performance.now(), dt = st.lt ? Math.min(0.1, (now - st.lt) / 1000) : 1; st.lt = now;
      if (!st.p || st.pose !== pose || dt >= 1) { if (!st.p || dt >= 1) st.p = { ...T }; st.pose = pose; }
      const k = 1 - Math.exp(-dt * 32), kr = pose === 'run' ? 1 - Math.exp(-dt * 40) : k;
      for (const n in T) st.p[n] += (T[n] - st.p[n]) * (n === 'l1' || n === 'l2' || n === 'ba' || n === 'fa' ? kr : k);
      P = st.p;
    }
    c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot);
    c.scale(o.flip ? -s : s, s);
    const dk = P.dk; if (dk > 0.001) c.scale(1 + 0.15 * dk, 1 - 0.4 * dk);
    if (o.sq) c.scale(1 / o.sq, o.sq); // squash (<1) / stretch (>1), feet stay on the ground
    if (P.ln) c.rotate(P.ln);
    if (pose === 'run') c.translate(0, -Math.abs(Math.cos(t * 16)) * 3.5); // bounce while running
    c.lineJoin = 'round'; c.lineCap = 'round'; if (o.alpha != null) c.globalAlpha = o.alpha;
    const leg = (lx, a) => { c.save(); c.translate(lx, -30); c.rotate(a); rect(c, -5, 0, 10, 26, o.legs || '#2b2b3a', 2.5); rect(c, -6, 24, 14, 6, C.ink); c.restore(); };
    leg(-7, P.l1); leg(7, P.l2);
    if (pose === 'stand' || pose === 'up' || pose === 'read') c.translate(0, Math.sin(t * 3 + x * 0.01) * 1.6); // idle breathing
    const arm = (side, a, withSword) => {
      c.save(); c.translate(side * 13, -60); c.rotate(a);
      rect(c, -5, 0, 10, 24, robe, 2.5);
      if (withSword) { c.save(); c.translate(0, 27); rect(c, -2, 5, 4, 52, '#dfe6ee', 1.5); rect(c, -6, 1, 12, 3.5, C.gold, 1.2); rect(c, -2.5, -11, 5, 12, C.ink); c.restore(); }
      circ(c, 0, 27, 5, C.skin, 2); c.restore();
    };
    const backA = P.ba, frontA = P.fa;
    if (o.sword && pose !== 'attack') {
      c.save(); c.translate(0, -48); c.rotate(0.6);
      rect(c, -2, -34, 4, 58, '#dfe6ee', 1.5); rect(c, -6, -38, 12, 3.5, C.gold, 1.2); rect(c, -2.5, -52, 5, 14, C.ink);
      c.restore();
    }
    arm(-1, backA);
    poly(c, [-15, -64, 15, -64, 20, -27, -20, -27], robe, 2.5);
    rect(c, -20, -32, 40, 5, o.trim || '#fff');
    poly(c, [-8, -64, 0, -50, 8, -64], o.trim || '#fff', 2);
    rect(c, -17, -47, 34, 6, o.belt || C.gold, 2);
    c.save(); c.translate(0, -76); if (pose === 'read') c.rotate(0.22); (HEADS[o.head] || HEADS.santa)(c, t, o);
    if ((t + x * 0.037) % 3.4 < 0.13) { // blink
      const ey = { santa: -3, inspector: -2, uncle: -1, ninja: -1 }[o.head] ?? -3;
      for (const ex of [-4.5, 4.5]) { circ(c, ex, ey, 2.6, C.skin); c.strokeStyle = C.ink; c.lineWidth = 1.6; c.beginPath(); c.moveTo(ex - 2.2, ey); c.lineTo(ex + 2.2, ey); c.stroke(); }
    }
    c.restore();
    arm(1, frontA, o.sword && pose === 'attack');
    if (pose === 'read') {
      // little notebook held in both hands, with a line being written
      c.save(); c.translate(17, -42); c.rotate(-0.45);
      rect(c, -12, -8, 24, 16, '#fffaf0', 2); c.fillStyle = C.red; c.fillRect(-12, -8, 3.5, 16);
      c.strokeStyle = '#8a94b3'; c.lineWidth = 1.3;
      const w = (t * 0.7 + x * 0.003) % 1;
      for (let i = 0; i < 3; i++) { const L = i < 2 ? 15 : 15 * w; c.beginPath(); c.moveTo(-6, -3.5 + i * 4.2); c.lineTo(-6 + L, -3.5 + i * 4.2); c.stroke(); }
      circ(c, -12, 4, 4.5, C.skin, 2); circ(c, 12, 4, 4.5, C.skin, 2);
      c.restore();
    }
    if (o.sack) A.sack(c, 0, -112, 1, true);
    c.restore();
  };

  A.sky = (c, W, H, o = {}) => {
    const gy = o.gy ?? H * 0.8;
    const gr = c.createLinearGradient(0, 0, 0, gy);
    gr.addColorStop(0, o.night ? '#18223f' : '#f1c27d'); gr.addColorStop(1, o.night ? '#3c4b7c' : '#fbeed3');
    c.fillStyle = gr; c.fillRect(0, 0, W, gy + 2);
    const m = Math.min(W, gy);
    circ(c, W * 0.8, gy * 0.25, m * 0.13, o.night ? '#f6ead0' : C.red);
    [[0.08, 0.2, 0.28], [0.55, 0.42, 0.3], [0.2, 0.5, 0.18]].forEach(([x, y, w]) =>
      rrect(c, W * x, gy * y, W * w, Math.max(6, gy * 0.035), 99, o.night ? 'rgba(200,210,240,.35)' : 'rgba(242,201,76,.85)'));
    const ph = Math.min(gy * 0.42, W * 0.32), f = (a, b) => [W * a, gy - ph * b];
    poly(c, [...f(0.02, 0), ...f(0.38, 1), ...f(0.5, 1), ...f(0.88, 0)], o.night ? '#2b3a66' : '#5d7bb5', 3);
    poly(c, [...f(0.31, 0.806), ...f(0.38, 1), ...f(0.5, 1), ...f(0.574, 0.806), ...f(0.53, 0.75), ...f(0.49, 0.83),
      ...f(0.44, 0.75), ...f(0.40, 0.83), ...f(0.35, 0.75)], '#fff', 3);
  };
  A.houses = (c, W, gy, off = 0, s = 1) => {
    const P = 170 * s, w = 150 * s;
    for (let k = Math.floor(off / P) - 1, x = k * P - off; x < W + P; k++, x += P) {
      const hh = 92 * s * (((k % 3) + 3) % 3 === 1 ? 1.15 : 1);
      rect(c, x, gy - hh, w, hh, k % 2 ? '#6b4430' : '#7a5236', 3);
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2;
      for (let j = 1; j < 6; j++) { c.beginPath(); c.moveTo(x + j * w / 6, gy - hh * 0.62); c.lineTo(x + j * w / 6, gy); c.stroke(); }
      poly(c, [x - 14 * s, gy - hh, x + w + 14 * s, gy - hh, x + w - 10 * s, gy - hh - 30 * s, x + 10 * s, gy - hh - 30 * s], '#3b4256', 3);
      rect(c, x + w * 0.35, gy - hh * 0.62, w * 0.3, hh * 0.22, C.indigo, 2);
      A.lantern(c, x + w * 0.15, gy - hh, 20 * s, k);
    }
  };
  A.ground = (c, W, H, gy, off = 0) => {
    rect(c, -5, gy, W + 10, H - gy + 5, '#d8b77a');
    c.fillStyle = '#b8955a';
    for (let x = -(off % 48); x < W; x += 48) c.fillRect(x, gy + 14, 26, 5);
    for (let x = -((off + 24) % 48); x < W; x += 48) c.fillRect(x, gy + 34, 20, 4);
    c.strokeStyle = C.ink; c.lineWidth = 4; c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
  };
  A.snow = (c, W, H, t, n = 30) => {
    c.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < n; i++) {
      const v = 25 + (i % 5) * 12, y = ((i * 89.3 + t * v) % (H + 20)) - 10;
      const x = (((i * 137.7) % W) + Math.sin(t * 0.8 + i) * 18 + W) % W;
      c.beginPath(); c.arc(x, y, 1.5 + (i % 3) * 0.9, 0, TAU); c.fill();
    }
  };
  A.arrow = (c, x, y, s, dir, fill, lw = 3, st = C.ink) => {
    c.save(); c.translate(x, y); c.rotate([Math.PI, Math.PI / 2, -Math.PI / 2, 0][dir]);
    poly(c, sp([-0.5, -0.22, 0.02, -0.22, 0.02, -0.5, 0.5, 0, 0.02, 0.5, 0.02, 0.22, -0.5, 0.22], s), fill, lw, st);
    c.restore();
  };
  A.stripes = (c, x, y, w, h, sw = 26) => {
    const cols = ['#1b1b2a', '#c8642a', '#2f6b3a'];
    for (let i = 0, xx = x; xx < x + w; i++, xx += sw) { c.fillStyle = cols[i % 3]; c.fillRect(xx, y, Math.min(sw, x + w - xx) + 0.5, h); }
  };
  A.bar = (c, x, y, w, h, f, col) => {
    rrect(c, x, y, w, h, h / 2, 'rgba(0,0,0,.45)');
    if (f > 0) rrect(c, x, y, Math.max(h, w * Math.min(1, f)), h, h / 2, col);
    rrect(c, x, y, w, h, h / 2, null, 2.5);
  };
  // Static backgrounds are drawn once into an off-screen canvas and reused every frame (much faster on phones).
  const bgCache = {};
  A.cache = (c, key, W, H, fn) => {
    const id = `${W}x${H}@${view.k}`; let e = bgCache[key];
    if (!e || e.id !== id) {
      const cv2 = document.createElement('canvas'); cv2.width = Math.ceil(W * view.k); cv2.height = Math.ceil(H * view.k);
      const x = cv2.getContext('2d'); x.scale(view.k, view.k); fn(x); e = bgCache[key] = { id, cv: cv2 };
    }
    c.drawImage(e.cv, 0, 0, W, H);
  };
  A.hud = (c, W, l, r, mid) => {
    const s = Math.min(30, Math.max(19, W / 18));
    if (l) txt(c, l, 14, 28, s, '#fff', 'left');
    if (r) txt(c, r, W - 14, 28, s, '#fff', 'right');
    if (mid) txt(c, mid, W / 2, 28, s, C.gold2);
  };

  // glide o[k] smoothly toward v (frame-rate independent); used for lunges, leans, etc.
  const glide = (o, k, v, sp = 14) => {
    const now = performance.now(), tk = '_t' + k, dt = o[tk] ? Math.min(0.1, (now - o[tk]) / 1000) : 1; o[tk] = now;
    if (o[k] == null || dt >= 1 || !isFinite(o[k])) o[k] = v; else o[k] += (v - o[k]) * (1 - Math.exp(-dt * sp));
    return o[k];
  };

  /* ---------------- Runtime ---------------- */
  const games = [], byId = {};
  const register = (d) => { games.push(d); byId[d.id] = d; };
  let cv, ctx, stageEl, panelEl, ctrlEl, domEl, cur = null, g = null, raf = 0, last = 0, onEnd = null, panelFn = null;
  const view = { W: 800, H: 600, k: 1 };

  function fitView() {
    if (!cur || cur.dom) return;
    const r = stageEl.getBoundingClientRect(); if (!r.width || !r.height) return;
    const v = cur.view, ar = r.width / r.height; let H = v.H, W;
    // tall: on a phone held upright, fill the whole screen (taller world) instead of leaving bars
    if (v.tall && ar < v.min) { W = Math.round(H * v.min); H = Math.round(W / ar); } else W = Math.round(H * clamp(ar, v.min, v.max));
    // 1.5x pixel density is sharp enough and much faster on phones than 3x
    const sc = Math.min(r.width / W, r.height / H), dpr = Math.min(1.5, window.devicePixelRatio || 1);
    cv.style.width = Math.floor(W * sc) + 'px'; cv.style.height = Math.floor(H * sc) + 'px';
    cv.width = Math.floor(W * sc * dpr); cv.height = Math.floor(H * sc * dpr);
    view.W = W; view.H = H; view.k = cv.width / W;
    if (g) { g.W = W; g.H = H; if (cur.resize) cur.resize(g); }
  }

  function newG() {
    return {
      W: view.W, H: view.H, t: 0, running: false, paused: false, over: false, ending: 0,
      parts: [], texts: [], tm: [], keys: {}, ptr: { x: 0, y: 0, down: false }, shakeT: 0, shakeD: 1, shakeM: 0,
      pop(x, y, s, col = '#fff', size = 30) { this.texts.push({ x, y, s, col, size, life: 1 }); },
      burst(x, y, col, n = 14, spd = 260, o = {}) {
        for (let i = 0; i < n; i++) {
          const a = rand(0, TAU), v = rand(0.3, 1) * spd;
          this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), life: rand(0.35, 0.9),
            col: Array.isArray(col) ? pick(col) : col, r: rand(2, 5) * (o.size || 1), gr: o.gr ?? 700, star: i % 4 === 0, rot: rand(0, 6) });
        }
        if (n >= 8) this.rings.push({ x, y, r: 6, max: spd * 0.35, col: Array.isArray(col) ? col[0] : col, life: 1 });
      },
      rings: [], flashT: 0, flashCol: '#fff',
      shake(m = 10, t = 0.3) { this.shakeM = m; this.shakeT = t; this.shakeD = t; if (m >= 12) { this.flashT = 0.15; this.flashCol = m >= 15 ? 'rgba(255,60,40,' : 'rgba(255,255,255,'; } },
      after(t, fn) { this.tm.push({ t, fn }); },
      end(res) { if (this.over) return; this.over = true; this.ending = res.delay ?? 0.9; this.result = res; },
      panel(html, fn) { showPanel(html, fn, this); },
      buttons(list) { setButtons(list); },
    };
  }

  function step(dt) {
    if (g.running && !g.paused && !g.over) {
      g.t += dt;
      for (let i = g.tm.length - 1; i >= 0; i--) { const x = g.tm[i]; if ((x.t -= dt) <= 0) { g.tm.splice(i, 1); x.fn(); } }
      if (!g.over && !g.paused) cur.update(g, dt);
    }
    if (g.paused) return;
    for (let i = g.parts.length - 1; i >= 0; i--) {
      const p = g.parts[i], dr = Math.exp(-dt * 2.2); p.vx *= dr; p.vy *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gr * dt;
      if ((p.life -= dt) <= 0) g.parts.splice(i, 1);
    }
    for (let i = g.texts.length - 1; i >= 0; i--) { const t = g.texts[i]; t.y -= (25 + 90 * t.life * t.life) * dt; if ((t.life -= dt * 0.8) <= 0) g.texts.splice(i, 1); }
    for (let i = g.rings.length - 1; i >= 0; i--) { const r = g.rings[i]; r.r += (r.max - r.r) * Math.min(1, dt * 10); if ((r.life -= dt * 2.5) <= 0) g.rings.splice(i, 1); }
    if (g.shakeT > 0) g.shakeT -= dt;
    if (g.flashT > 0) g.flashT -= dt;
    if (g.over && g.running) {
      g.ending -= dt;
      if (g.ending <= 0) { g.running = false; setButtons([]); if (onEnd) onEnd(g.result); }
    }
  }
  function draw() {
    ctx.setTransform(view.k, 0, 0, view.k, 0, 0); ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, g.W, g.H);
    ctx.save();
    if (g.shakeT > 0) { // smooth wobble that fades out, instead of random jumps
      const k = g.shakeT / g.shakeD, m = g.shakeM * k * k, q = performance.now() / 16;
      ctx.translate(m * (Math.sin(q * 1.9) * 0.6 + Math.sin(q * 3.7) * 0.4), m * (Math.sin(q * 2.3 + 1) * 0.6 + Math.sin(q * 4.1) * 0.4));
    }
    cur.draw(g, ctx);
    for (const r of g.rings) { ctx.globalAlpha = r.life * 0.8; circ(ctx, r.x, r.y, r.r, null, 4 * r.life + 1, r.col); }
    for (const p of g.parts) {
      const k0 = clamp(p.life / 0.5, 0, 1), k = k0 * k0 * (3 - 2 * k0); ctx.globalAlpha = k;
      if (p.star) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + p.life * 6); const s = p.r * 1.8 * (0.5 + k / 2); poly(ctx, [0, -s, s * 0.25, -s * 0.25, s, 0, s * 0.25, s * 0.25, 0, s, -s * 0.25, s * 0.25, -s, 0, -s * 0.25, -s * 0.25], p.col); ctx.restore(); }
      else circ(ctx, p.x, p.y, p.r * (0.4 + k * 0.6), p.col);
    }
    if (g.flashT > 0) { ctx.globalAlpha = 1; ctx.fillStyle = g.flashCol + (g.flashT / 0.15 * 0.35) + ')'; ctx.fillRect(-50, -50, g.W + 100, g.H + 100); }
    for (const t of g.texts) {
      ctx.globalAlpha = clamp(t.life * 2.5, 0, 1);
      // pop in with a little overshoot, then settle
      const a = clamp((1 - t.life) / 0.2, 0, 1), sc = a < 1 ? 0.5 + 0.5 * (1 + 2.7 * Math.pow(a - 1, 3) + 1.7 * Math.pow(a - 1, 2)) : 1;
      txt(ctx, t.s, t.x, t.y, t.size * sc, t.col);
    }
    ctx.globalAlpha = 1; ctx.restore();
  }
  const dts = [];
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    let dt = Math.min(0.05, Math.max(0, (ts - last) / 1000)); last = ts;
    // phones deliver frames a bit unevenly; use the screen's steady frame time when the frame is close to it
    if (dt > 0) { dts.push(dt); if (dts.length > 15) dts.shift(); }
    if (dts.length >= 5) { const m = [...dts].sort((a, b) => a - b)[dts.length >> 1]; if (Math.abs(dt - m) < m * 0.35) dt = m; }
    if (!cur || !g) return;
    if (cur.dom) { if (g.over && g.running) { g.running = false; if (onEnd) onEnd(g.result); } return; }
    step(dt); draw();
  }

  function showPanel(html, fn, gg) {
    panelEl.innerHTML = `<div class="pbox">${html}</div>`;
    panelEl.classList.remove('hidden'); panelEl.scrollTop = 0; panelFn = fn;
    if (gg) gg.paused = true;
    if (!isTouch) setTimeout(() => { const f = panelEl.querySelector('[data-primary]'); if (f) f.focus(); }, 30);
  }
  function hidePanel() {
    if (!panelEl) return;
    panelEl.classList.add('hidden'); panelEl.innerHTML = ''; panelFn = null;
    if (g) g.paused = false;
  }
  function setButtons(list) {
    ctrlEl.innerHTML = list.map((b) => `<button class="btn ${b.cls || ''}" data-b="${b.act}"${b.off ? ' disabled' : ''}>${b.label}</button>`).join('');
  }
  const live = () => cur && g && g.running && !g.paused && !g.over;
  function pos(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * g.W, y: (e.clientY - r.top) / r.height * g.H }; }

  function mount(o) {
    cv = o.canvas; ctx = cv.getContext('2d'); stageEl = o.stage; panelEl = o.panel; ctrlEl = o.controls; domEl = o.dom;
    if (window.ResizeObserver) new ResizeObserver(fitView).observe(stageEl); else addEventListener('resize', fitView);
    cv.addEventListener('pointerdown', (e) => {
      if (!live()) return; e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      const p = pos(e); g.ptr = { x: p.x, y: p.y, down: true };
      if (cur.down) cur.down(g, p.x, p.y, e);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!live()) return;
      // all touch points since the last frame, so fast swipes are not missed
      const list = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
      for (const ev of list.length ? list : [e]) { const p = pos(ev); g.ptr.x = p.x; g.ptr.y = p.y; if (cur.move) cur.move(g, p.x, p.y, e); if (!live()) return; }
    });
    const up = (e) => { if (!g) return; g.ptr.down = false; if (live() && cur.up) { const p = pos(e); cur.up(g, p.x, p.y, e); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => {
      if (!cur || !g || cur.dom || !panelEl.classList.contains('hidden')) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      g.keys[e.code] = true;
      if (!e.repeat && live() && cur.key) cur.key(g, e.code);
    });
    addEventListener('keyup', (e) => { if (g) g.keys[e.code] = false; });
    addEventListener('blur', () => { if (g) g.keys = {}; });
    panelEl.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]'); if (!b || b.disabled || !panelFn) return;
      const fn = panelFn; const r = await fn(b.dataset.act, b, panelEl);
      if (r === true && panelFn === fn) hidePanel();
    });
    ctrlEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-b]');
      if (b && !b.disabled && live() && cur.act) cur.act(g, b.dataset.b);
    });
  }

  function run(def, endCb) {
    stop(); cur = def; onEnd = endCb; if (def.noMusic) music.stop();
    cv.classList.toggle('hidden', !!def.dom); domEl.classList.toggle('hidden', !def.dom); domEl.innerHTML = '';
    fitView(); g = newG(); if (!def.dom) def.init(g);
    last = performance.now(); raf = requestAnimationFrame(frame);
  }
  function begin() {
    audio(); hidePanel(); setButtons([]);
    if (isTouch && document.fullscreenEnabled && !document.fullscreenElement) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    fitView(); g = newG();
    if (cur.dom) { domEl.innerHTML = ''; cur.mount(domEl, g); } else cur.init(g);
    g.running = true;
    if (cur.begin) cur.begin(g);
  }
  function stop() {
    cancelAnimationFrame(raf); raf = 0; cur = null; g = null; hidePanel(); music.start();
    if (ctrlEl) ctrlEl.innerHTML = '';
    if (domEl) domEl.innerHTML = '';
  }

  const KEYS = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW', 'Space'], down: ['ArrowDown', 'KeyS'] };
  const held = (gg, k) => KEYS[k].some((c) => gg.keys[c]);

  return {
    TAU, rand, randi, clamp, pick, segDist, isTouch, C, art: A, txt, glide,
    sfx, tone, noise, audio, now, midi, music, setMute, isMuted: () => muted, setVol, getVol: () => vol,
    games, byId, register, mount, run, begin, stop, KEYS, held,
    panel: (html, fn) => showPanel(html, fn, g), hidePanel,
  };
})();
