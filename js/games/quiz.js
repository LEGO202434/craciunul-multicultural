/* Game 8 – Quiz (DOM based, no leaderboard). Questions live in js/quiz-questions.js */
'use strict';
(() => {
  const A = E.art;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const TITLES = [[0.9, 'Samurai al Crăciunului 🗡️'], [0.7, 'Maestru al mandarinelor 🍊'], [0.4, 'Ninja în devenire 🥷'], [0, 'Ucenic de origami 🕊️']];
  let active = null;

  document.addEventListener('keydown', (e) => {
    if (!active || active.el.classList.contains('hidden') || e.target.closest('button,input')) return;
    const k = parseInt(e.key, 10);
    if (k >= 1 && k <= 4) { const b = active.el.querySelector(`.qopt[data-k="${k - 1}"]`); if (b && !b.disabled) b.click(); }
    else if (e.key === 'Enter') { const n = active.el.querySelector('[data-next]'); if (n) { e.preventDefault(); n.click(); } }
  });
  function render(st) {
    const { q, opts } = st.qs[st.i], n = st.qs.length;
    st.el.innerHTML = `<div class="qbox"><div class="qtop"><span>Întrebarea ${st.i + 1} din ${n}</span><span>✔ ${st.ok}</span></div>
      <div class="qbar"><i style="width:${st.i / n * 100}%"></i></div><h2>${esc(q.intrebare)}</h2>
      <div class="qopts">${opts.map((o, k) => `<button class="qopt" data-k="${k}"><b>${k + 1}</b>${esc(o.t)}</button>`).join('')}</div>
      <div class="qexp" hidden></div></div>`;
    st.el.querySelector('.qopts').onclick = (e) => { const b = e.target.closest('.qopt'); if (b && !b.disabled) answer(st, +b.dataset.k); };
    st.el.scrollTop = 0;
  }
  function answer(st, k) {
    const { q, opts } = st.qs[st.i], right = opts[k].ok, correct = opts.find((o) => o.ok);
    if (right) { st.ok++; E.sfx.coin(); } else E.sfx.bad();
    st.el.querySelectorAll('.qopt').forEach((b, j) => { b.disabled = true; if (opts[j].ok) b.classList.add('ok'); else if (j === k) b.classList.add('no'); });
    const last = st.i === st.qs.length - 1, ex = st.el.querySelector('.qexp');
    ex.hidden = false;
    ex.innerHTML = `<p><b>${right ? 'Corect! 🎉' : 'Greșit 😅'}</b> ${right || !correct ? '' : `Răspunsul corect: <b>${esc(correct.t)}</b>.`}</p>
      ${q.explicatie ? `<p>${esc(q.explicatie)}</p>` : ''}<button class="btn" data-next>${last ? 'Vezi rezultatul 🏁' : 'Următoarea întrebare ➜'}</button>`;
    const nb = ex.querySelector('[data-next]');
    nb.onclick = () => (last ? finish(st) : (st.i++, render(st)));
    if (!E.isTouch) nb.focus();
    ex.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function finish(st) {
    active = null; const n = st.qs.length, f = st.ok / n, title = TITLES.find(([m]) => f >= m)[1];
    (f >= 0.7 ? E.sfx.win : E.sfx.lose)();
    st.g.end({ score: st.ok, big: `${st.ok} / ${n}`, title: `Titlul tău: ${title}`, lines: [`Ai răspuns corect la <b>${st.ok}</b> din <b>${n}</b> întrebări.`] });
  }
  E.register({
    id: 'quiz', name: 'Quiz: Crăciunul în Japonia', dom: true, lb: null,
    goal: 'Răspunde la întrebări ușoare despre Crăciunul în Japonia și despre sceneta noastră!',
    how: { touch: 'Atinge răspunsul pe care îl crezi corect. După fiecare întrebare afli răspunsul bun și o curiozitate.', keys: 'Dă click pe răspuns sau apasă tastele 1–4. Enter = următoarea întrebare.' },
    preview(c, W, H, t) {
      c.fillStyle = '#fbeed3'; c.fillRect(0, 0, W, H); A.snow(c, W, H, t, 15);
      A.rrect(c, 40, 20, 240, 160, 14, E.C.paper, 3);
      A.txt(c, '?', 80, 62, 44, E.C.red2);
      A.rrect(c, 115, 45, 140, 12, 6, '#d8c49a'); A.rrect(c, 115, 66, 100, 12, 6, '#d8c49a');
      const pick = Math.floor(t % 3);
      for (let i = 0; i < 3; i++) A.rrect(c, 60, 100 + i * 25, 200, 18, 8, i === pick && t % 1 > 0.5 ? '#7cc47f' : '#fff7e3', 2);
      A.mandarin(c, 268, 170, 16, t);
    },
    mount(el, g) {
      const src = (window.QUIZ_QUESTIONS || []).filter((q) => q && q.intrebare && Array.isArray(q.variante) && q.variante.length >= 2);
      if (!src.length) { el.innerHTML = '<div class="qbox"><h2>Nu există întrebări.</h2><p>Adaugă întrebări în fișierul js/quiz-questions.js.</p></div>'; return; }
      const qs = shuffle(src.slice()).slice(0, 10).map((q) => ({ q, opts: shuffle(q.variante.map((t, k) => ({ t, ok: k === q.corect - 1 }))) }));
      active = { el, g, qs, i: 0, ok: 0 }; render(active);
    },
  });
})();
