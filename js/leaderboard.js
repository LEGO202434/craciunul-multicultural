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
  const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };
  function norm(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[0-9@$!]/g, (c) => LEET[c] || c).replace(/[^a-z]/g, '');
  }
  function checkName(name) {
    if (name.length < 2 || name.length > 20) return 'Numele trebuie să aibă între 2 și 20 de caractere.';
    if (!/^[\p{L}\p{N} ._-]+$/u.test(name)) return 'Folosește doar litere, cifre și spații.';
    const n = norm(name), n2 = n.replace(/(.)\1+/g, '$1');
    if (BAD.some((w) => n.includes(w) || n2.includes(w))) return 'Te rugăm să alegi un nume frumos. 🙂';
    return '';
  }

  return { enabled, top, save, best, setBest, checkName };
})();
