/* Navigation, games carousel with animated previews, leaderboard screen, start / game-over screens. */
'use strict';
(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const A = E.art;

  E.mount({ canvas: $('#game'), stage: $('#stage'), panel: $('#panel'), controls: $('#controls'), dom: $('#quiz') });
  E.setVol(E.getVol());
  // welcome window: once per visit (after scanning the QR code)
  const wl = document.getElementById('welcome');
  if (wl && !sessionStorage.getItem('cm_wl')) {
    wl.classList.remove('hidden');
    wl.querySelector('[data-wl]').addEventListener('click', () => { sessionStorage.setItem('cm_wl', '1'); wl.classList.add('hidden'); });
  }
  // volume bar: tap the speaker button to open it
  const pop = document.createElement('div'); pop.className = 'volpop hidden';
  pop.innerHTML = '<button class="btn icon vmute" aria-label="Fără sunet">🔇</button><input type="range" min="0" max="100" step="1" aria-label="Volum"><b class="vval"></b>';
  document.body.appendChild(pop);
  const range = pop.querySelector('input'), vval = pop.querySelector('.vval'), vbtn = pop.querySelector('.vmute');
  const syncPop = () => { const v = Math.round(E.getVol() * 100); range.value = v; vval.textContent = v + '%'; vbtn.textContent = v ? '🔇' : '🔊'; range.style.setProperty('--p', v + '%'); };
  range.addEventListener('input', () => { E.setVol(range.value / 100); syncPop(); });
  range.addEventListener('change', () => { if (E.getVol() > 0) E.sfx.clack(); });
  vbtn.addEventListener('click', () => { E.setMute(!E.isMuted()); syncPop(); if (!E.isMuted()) E.sfx.clack(); });
  function openPop(btn) {
    const r = btn.getBoundingClientRect(); syncPop(); pop.classList.remove('hidden');
    const w = pop.offsetWidth; pop.style.top = (r.bottom + 10) + 'px'; pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
  }
  document.addEventListener('pointerdown', (e) => { if (!pop.classList.contains('hidden') && !e.target.closest('.volpop, .mute')) pop.classList.add('hidden'); }, true);
  addEventListener('hashchange', () => pop.classList.add('hidden'));
  // browsers only allow sound after the first tap / key press
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => E.music.enable(), { once: true });
  document.addEventListener('click', (e) => {
    const mb = e.target.closest('.mute');
    if (mb) { if (pop.classList.contains('hidden')) openPop(mb); else pop.classList.add('hidden'); return; }
    const b = e.target.closest('[data-go]'); if (b) location.hash = b.dataset.go;
  });

  /* ---------- routing (hash based, so the phone's back button works) ---------- */
  const screens = { home: $('#scr-home'), games: $('#scr-games'), board: $('#scr-board'), play: $('#scr-play') };
  let screen = 'home';
  function show(name) { screen = name; for (const k in screens) screens[k].classList.toggle('active', k === name); }
  function route() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h.startsWith('joc-') && E.byId[h.slice(4)]) return openGame(h.slice(4));
    E.stop();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (h === 'jocuri') show('games');
    else if (h.startsWith('clasament')) { show('board'); openBoard(h.split('-')[1]); }
    else show('home');
  }
  addEventListener('hashchange', route);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && screen === 'play') location.hash = 'jocuri';
    if (screen !== 'games' || e.target.closest('input')) return;
    if (e.key === 'ArrowRight') go(curIdx() + 1);
    else if (e.key === 'ArrowLeft') go(curIdx() - 1);
    else if (e.key === 'Enter' && !e.target.closest('button')) location.hash = 'joc-' + pv[curIdx()].id;
  });

  /* ---------- games carousel ---------- */
  const car = $('#carousel'), dots = $('#dots'), pv = [];
  E.games.forEach((d) => {
    const a = document.createElement('article'); a.className = 'card';
    a.innerHTML = `<canvas aria-hidden="true"></canvas><div class="info"><h3>${d.name}</h3><p>${d.goal}</p><button class="btn" data-play="${d.id}">▶ Joacă</button></div>`;
    car.appendChild(a);
    pv.push({ id: d.id, el: a, cv: a.querySelector('canvas'), draw: d.preview, vis: false });
    dots.insertAdjacentHTML('beforeend', '<i></i>');
  });
  if (window.IntersectionObserver) {
    const io = new IntersectionObserver((es) => es.forEach((en) => { const p = pv.find((x) => x.el === en.target); if (p) p.vis = en.isIntersecting; }), { root: car, threshold: 0.05 });
    pv.forEach((p) => io.observe(p.el));
  } else pv.forEach((p) => { p.vis = true; });
  car.addEventListener('click', (e) => { const b = e.target.closest('[data-play]'); if (b) location.hash = 'joc-' + b.dataset.play; });
  function curIdx() {
    const r = car.getBoundingClientRect(), cx = r.left + r.width / 2; let bi = 0, bd = 1e9;
    pv.forEach((p, i) => { const q = p.el.getBoundingClientRect(), d = Math.abs(q.left + q.width / 2 - cx); if (d < bd) { bd = d; bi = i; } });
    return bi;
  }
  function go(i) {
    const p = pv[(i + pv.length) % pv.length].el;
    car.scrollTo({ left: p.offsetLeft - (car.clientWidth - p.offsetWidth) / 2, behavior: 'smooth' });
  }
  $('.nav.prev').onclick = () => go(curIdx() - 1);
  $('.nav.next').onclick = () => go(curIdx() + 1);
  dots.onclick = (e) => { const i = [...dots.children].indexOf(e.target); if (i >= 0) go(i); };
  let dotsPending = false;
  car.addEventListener('scroll', () => {
    if (dotsPending) return; dotsPending = true;
    requestAnimationFrame(() => { dotsPending = false; const i = curIdx(); [...dots.children].forEach((d, j) => d.classList.toggle('on', j === i)); });
  }, { passive: true });
  dots.children[0].classList.add('on');

  /* ---------- animated previews + home scene (one loop, ~30 fps) ---------- */
  function drawFit(cv, W, H, fn) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const c = cv.getContext('2d'), k = Math.min(w / W, h / H);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
    c.setTransform(k, 0, 0, k, (w - W * k) / 2, (h - H * k) / 2);
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); fn(c); c.restore();
  }
  const homeCv = $('#home-canvas');
  function homeScene(c, t) {
    const W = 400, H = 200, gy = 175;
    A.sky(c, W, H, { gy }); A.snow(c, W, H, t, 26); A.ground(c, W, H, gy, 0);
    c.strokeStyle = E.C.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 8); c.quadraticCurveTo(200, 68, 400, 8); c.stroke();
    for (let i = 0; i < 5; i++) { const u = (40 + i * 80) / 400; A.lantern(c, 40 + i * 80, 8 + 60 * u * (1 - u), 22, t + i); }
    A.tree(c, 70, gy, 0.62, t);
    const atk = t % 3 < 0.45;
    A.person(c, 205, gy, 0.9, { head: 'santa', robe: E.C.red, sword: true, pose: atk ? 'attack' : 'stand', t });
    A.person(c, 330, gy, 0.75, { head: 'ninja', robe: '#2a2d3e', trim: '#555', flip: true, pose: atk ? 'hit' : 'stand', rot: atk ? 0.25 : 0, t });
    if (atk) { const k = (t % 3) / 0.45; c.globalAlpha = 1 - k; c.strokeStyle = '#fff'; c.lineWidth = 6 * (1 - k) + 1; c.lineCap = 'round'; c.beginPath(); c.arc(250, 120, 55, -1.2 + k, 0.6 + k); c.stroke(); c.globalAlpha = 1; }
    [[125, 168], [140, 168], [132, 156]].forEach(([x, y], i) => A.mandarin(c, x, y + Math.sin(t * 4 + i) * 1.5, 8, i));
    A.crane(c, 300 + Math.sin(t) * 20, 60 + Math.sin(t * 2) * 6, 22, 0);
  }
  let fr = 0;
  (function loop(ts) {
    requestAnimationFrame(loop);
    if (++fr % 2) return;
    const t = ts / 1000;
    if (screen === 'home') drawFit(homeCv, 400, 200, (c) => homeScene(c, t));
    else if (screen === 'games') for (const p of pv) if (p.vis) drawFit(p.cv, 320, 200, (c) => p.draw(c, 320, 200, t));
  })(0);

  /* ---------- leaderboard screen ---------- */
  const lbGames = E.games.filter((d) => d.lb);
  $('#tabs').innerHTML = lbGames.map((d) => `<button class="tab" data-tab="${d.id}">${d.name}</button>`).join('');
  $('#tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) history.replaceState(null, '', '#clasament-' + b.dataset.tab), openBoard(b.dataset.tab); };
  let boardReq = 0;
  async function openBoard(id) {
    const d = E.byId[id] && E.byId[id].lb ? E.byId[id] : lbGames[0];
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === d.id));
    const tab = document.querySelector(`.tab[data-tab="${d.id}"]`);
    tab.parentNode.scrollTo({ left: tab.offsetLeft - 20, behavior: 'smooth' });
    const best = LB.best(d.id), el = $('#board'), req = ++boardReq;
    el.innerHTML = `<h3>${d.name}</h3><p class="crit">${d.lb.crit}</p><p class="note">Se încarcă…</p>` +
      (best ? `<p class="mine">Recordul tău pe acest dispozitiv: <b>${esc(d.lb.fmt(best))}</b></p>` : '');
    try {
      const rows = await LB.top(d.id, d.lb.order);
      if (req !== boardReq) return;
      el.querySelector('.note').outerHTML = rows.length
        ? `<ol>${rows.map((r, i) => `<li><b>${['🥇', '🥈', '🥉'][i] || i + 1}</b><span class="nm">${esc(r.name)}</span><span class="sc">${esc(d.lb.fmt(r))}</span></li>`).join('')}</ol>`
        : '<p class="note">Încă nu există scoruri. Fii primul! 🎉</p>';
    } catch (err) {
      if (req === boardReq) el.querySelector('.note').innerHTML = `Clasamentul nu este disponibil acum.<br><small style="opacity:.6">(${esc(String(err && (err.code || err.message) || '?'))})</small>`;
    }
  }

  /* ---------- game shell: start screen and game-over screen ---------- */
  let curDef = null;
  function openGame(id) {
    const d = E.byId[id]; curDef = d; show('play'); $('#play-title').textContent = d.name;
    E.run(d, onEnd); startPanel(d);
  }
  function startPanel(d) {
    const best = d.lb && LB.best(d.id);
    E.panel(`<h2>${d.name}</h2><p class="goal">${d.goal}</p>
      <div class="how"><b>${E.isTouch ? '📱 Cum se joacă:' : '💻 Cum se joacă (mouse / tastatură):'}</b><br>${E.isTouch ? d.how.touch : d.how.keys}</div>
      ${best ? `<p class="best">🏆 Recordul tău: <b>${esc(d.lb.fmt(best))}</b></p>` : ''}
      <button class="btn big" data-act="go" data-primary>Începe! ▶</button>`, (a) => { if (a === 'go') E.begin(); });
  }
  function onEnd(res) {
    const d = curDef, entry = { score: res.score, extra: res.extra || {} };
    const lb = d.lb && res.canSave !== false ? d.lb : null;
    const isNew = lb ? LB.setBest(d.id, entry, lb.order) : false;
    const best = d.lb && LB.best(d.id);
    let saved = false;
    E.panel(`<h2>${res.title || 'Joc terminat!'}</h2>
      <div class="score">${esc(res.big ?? (d.lb ? d.lb.fmt(entry) : res.score))}</div>
      ${(res.lines || []).map((l) => `<p>${l}</p>`).join('')}
      ${isNew ? '<p class="best new">🎉 Record personal nou!</p>' : best ? `<p class="best">🏆 Recordul tău: <b>${esc(d.lb.fmt(best))}</b></p>` : ''}
      ${lb ? `<div class="save"><input id="nm" type="text" maxlength="20" autocomplete="off" enterkeyhint="done" aria-label="Numele tău" placeholder="Numele tău (2–20 caractere)" value="${esc(localStorage.getItem('cm_name') || '')}">
        <button class="btn alt" data-act="save">💾 Salvează scorul</button><p class="msg" role="status"></p></div>` : ''}
      <div class="row"><button class="btn big" data-act="again" data-primary>🔁 Joacă din nou</button><button class="btn alt" data-act="menu">🏠 Înapoi la jocuri</button></div>`,
    async (a, btn, root) => {
      if (a === 'again') E.begin();
      else if (a === 'menu') location.hash = 'jocuri';
      else if (a === 'save' && !saved) {
        const inp = root.querySelector('#nm'), msg = root.querySelector('.msg'), name = inp.value.trim().replace(/\s+/g, ' ');
        const bad = LB.checkName(name);
        if (bad) { msg.className = 'msg err'; msg.textContent = bad; return; }
        btn.disabled = true; msg.className = 'msg'; msg.textContent = 'Se salvează…';
        try {
          await LB.save(d.id, name, res.score, res.extra || {});
          saved = true; localStorage.setItem('cm_name', name); inp.disabled = true;
          msg.className = 'msg ok'; msg.innerHTML = `✔ Scor salvat! <a href="#clasament-${d.id}">Vezi clasamentul</a>`;
        } catch (err) {
          btn.disabled = false; msg.className = 'msg err';
          if (err && err.code === 'name-taken') { msg.textContent = 'Numele ăsta e deja folosit de alt elev. Adaugă o inițială, de exemplu „' + name + ' C.”'; inp.focus(); return; }
          msg.textContent = 'Clasamentul nu este disponibil acum. Recordul tău rămâne salvat pe acest dispozitiv.';
          msg.insertAdjacentHTML('beforeend', `<br><small style="opacity:.6">(${esc(String(err && (err.code || err.message) || '?'))})</small>`);
        }
      }
    });
    const inp = document.getElementById('nm');
    if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); document.querySelector('[data-act="save"]').click(); } });
  }

  route();
})();
