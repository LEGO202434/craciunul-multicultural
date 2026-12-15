/* Leaderboard: Firebase Firestore (one collection per game) + personal best in localStorage.
   Works without Firebase: top()/save() just reject and the UI shows a friendly message. */
'use strict';
const LB = (() => {
  const cfg = window.FIREBASE_CONFIG || {};
  const enabled = !!(cfg.apiKey && cfg.projectId);
  const BASE = 'https://www.gstatic.com/firebasejs/10.12.2/';
  let dbP = null;

  const load = (src) => new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src));
    document.head.appendChild(s);
  });
  const timeout = (p, ms = 8000) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

  function db() {
    if (!enabled) return Promise.reject(new Error('not configured'));
    if (!navigator.onLine) return Promise.reject(new Error('offline'));
    if (!dbP) {
      dbP = (window.firebase && firebase.firestore ? Promise.resolve() : load(BASE + 'firebase-app-compat.js').then(() => load(BASE + 'firebase-firestore-compat.js')))
        .then(() => { if (!firebase.apps.length) firebase.initializeApp(cfg); return firebase.firestore(); });
      dbP.catch(() => { dbP = null; });
    }
    return timeout(dbP);
  }

  async function top(id, order) {
    const d = await db();
    const snap = await timeout(d.collection(id).orderBy('score', order).limit(10).get());
    return snap.docs.map((x) => x.data());
  }
  async function save(id, name, score, extra) {
    const d = await db();
    await timeout(d.collection(id).add({
      name, score: Math.round(score), extra: extra || {}, ts: firebase.firestore.FieldValue.serverTimestamp(),
    }));
  }

  /* ---- personal best on this device ---- */
  function best(id) { try { return JSON.parse(localStorage.getItem('cm_best_' + id)); } catch (e) { return null; } }
  function setBest(id, entry, order) {
    const b = best(id);
    const better = !b || (order === 'asc' ? entry.score < b.score : entry.score > b.score);
    if (better) localStorage.setItem('cm_best_' + id, JSON.stringify(entry));
    return better;
  }

  /* ---- name check: length, characters, offensive words (RO + EN) ---- */
  const BAD = ['pula', 'pizd', 'muie', 'futu', 'fute', 'cacat', 'curv', 'tarf', 'sloboz', 'coaie', 'labagi', 'poponar',
    'bulangi', 'handicapat', 'retardat', 'tigan', 'jidan', 'fuck', 'shit', 'bitch', 'dick', 'cunt', 'nigg', 'fag',
    'whore', 'slut', 'porn', 'nazi', 'hitler', 'penis', 'vagin', 'sex', 'pussy', 'asshole', 'bastard', 'idiot', 'prost', 'dobitoc', 'bozgor'];
  const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g', '@': 'a', $: 's', '!': 'i', '|': 'i' };
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[0-9@$!|]/g, (c) => LEET[c] || c);
  const squash = (s) => s.replace(/[^\p{L}]/gu, '');
  const dedup = (s) => s.replace(/(.)\1+/gu, '$1');
  let LIST = null;
  // Long words and non-Latin words are searched anywhere in the name; short Latin words (e.g. "ass")
  // only as a whole word, so ordinary names like "Ana Lia" or "Cassandra" are not blocked.
  function lists() {
    if (LIST) return LIST;
    const sub = new Set(BAD), tok = new Set();
    for (const w of window.BAD_WORDS || []) {
      const n = squash(norm(w)); if (!n) continue;
      if (n.length >= 5 || /[^a-z]/.test(n)) sub.add(n); else tok.add(n);
    }
    return (LIST = { sub: [...sub], tok });
  }
  function checkName(name) {
    if (name.length < 2 || name.length > 20) return 'Numele trebuie să aibă între 2 și 20 de caractere.';
    if (!/^[\p{L}\p{N} ._-]+$/u.test(name)) return 'Folosește doar litere, cifre și spații.';
    const L = lists();
    // "1" and "|" may stand for "i" or "l": check both readings
    for (const n of [norm(name), norm(name.replace(/[1|]/g, 'l'))]) {
      const whole = [squash(n), dedup(squash(n))];
      const toks = n.split(/[^\p{L}]+/u).filter(Boolean).flatMap((t) => [t, dedup(t)]).concat(whole);
      if (L.sub.some((w) => whole[0].includes(w) || whole[1].includes(w)) || toks.some((t) => L.tok.has(t))) return 'Pune un nume valid.';
    }
    return '';
  }

  return { enabled, top, save, best, setBest, checkName };
})();
