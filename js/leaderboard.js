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
  const timeout = (p, ms = 20000) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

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
    // aduce mai multe scoruri și păstrează doar cel mai bun scor pentru fiecare nume
    const snap = await timeout(d.collection(id).orderBy('score', order).limit(200).get());
    const seed = ((window.LB_SEED || {})[id] || []).map((r) => ({ ...r, seed: true }));
    const all = snap.docs.map((x) => x.data()).concat(seed).sort((a, b) => (order === 'asc' ? a.score - b.score : b.score - a.score));
    const seen = new Set(), rows = [];
    for (const r of all) {
      const key = (r.seed ? '~' : '') + String(r.name || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
      if (seen.has(key) || checkName(String(r.name || ''))) continue; // ascunde și numele urâte puse pe ocolite
      seen.add(key); rows.push(r);
      if (rows.length === 20) break;
    }
    return rows;
  }
  /* ---- each name belongs to one device (anonymous Firebase account) ---- */
  const nameKey = (n) => n.toLowerCase().replace(/[ăâ]/g, 'a').replace(/î/g, 'i').replace(/[șş]/g, 's').replace(/[țţ]/g, 't').replace(/[^a-z0-9]+/g, '_');
  let authP = null;
  function uid() {
    if (!authP) {
      authP = (firebase.auth ? Promise.resolve() : load(BASE + 'firebase-auth-compat.js'))
        .then(() => (firebase.auth().currentUser ? firebase.auth().currentUser : firebase.auth().signInAnonymously().then((c) => c.user)))
        .then((u) => u.uid);
      authP.catch(() => { authP = null; });
    }
    return timeout(authP);
  }
  // returns the device's uid if the name is now ours, null if name-claiming is not switched on in Firebase yet
  async function claim(d, name) {
    let me; try { me = await uid(); } catch (e) { return null; }
    const ref = d.collection('names').doc(nameKey(name));
    try {
      return await timeout(d.runTransaction(async (tx) => {
        const doc = await tx.get(ref);
        if (doc.exists) { if (doc.data().uid !== me) { const e = new Error('name-taken'); e.code = 'name-taken'; throw e; } return me; }
        tx.set(ref, { uid: me, name, ts: firebase.firestore.FieldValue.serverTimestamp() });
        return me;
      }));
    } catch (e) {
      if (e.code === 'name-taken') throw e;
      return null; // rules without the names collection yet
    }
  }
  async function save(id, name, score, extra) {
    const d = await db();
    const me = await claim(d, name);
    const row = { name, score: Math.round(score), extra: extra || {}, ts: firebase.firestore.FieldValue.serverTimestamp() };
    if (me) row.uid = me;
    await timeout(d.collection(id).add(row));
  }

  /* ---- personal best on this device ---- */
  function best(id) { try { return JSON.parse(localStorage.getItem('cm_best_' + id)); } catch (e) { return null; } }
  function setBest(id, entry, order) {
    const b = best(id);
    const better = !b || (order === 'asc' ? entry.score < b.score : entry.score > b.score);
    if (better) localStorage.setItem('cm_best_' + id, JSON.stringify(entry));
    return better;
  }

  /* ---- filtru cuvinte urâte (lista codată e în js/filtru.js) ---- */
  const F = (() => {
    try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(window.FILTRU || ''), (c) => c.charCodeAt(0)))); }
    catch (e) { return { b: [], s: [], f: [], r: '(?!)', c: '(?!)', w: [], o: '' }; }
  })();
  const LEET = { 0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g', '@': 'a', $: 's', '!': 'i', '|': 'i' };
  // litere chirilice/grecești care arată ca cele latine
  const HOMO = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', к: 'k', м: 'm', т: 't', в: 'b', н: 'h', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', ɡ: 'g', α: 'a', ο: 'o', ρ: 'p', ι: 'i', κ: 'k', ν: 'v', τ: 't', υ: 'u', ε: 'e' };
  const norm = (s) => s.toLowerCase().replace(/./gu, (c) => HOMO[c] || c).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[0-9@$!|]/g, (c) => LEET[c] || c);
  const squash = (s) => s.replace(/[^\p{L}]/gu, '');
  const dedup = (s) => s.replace(/(.)\1+/gu, '$1');
  // litere „deghizate”: v/w→u, k/q→c, y→i
  const looks = (x) => x.replace(/[vw]/g, 'u').replace(/[kq]/g, 'c').replace(/y/g, 'i');
  const FUZZY = F.f.map((r) => new RegExp(r));
  const RAW_RE = new RegExp('^' + F.r + '$'), CAN_RE = new RegExp('^' + F.c + '$');
  const base = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
    .replace(/0/g, 'o').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/7/g, 't').replace(/8/g, 'b').replace(/[69]/g, 'g').replace(/2/g, 'z');
  // l, I și 1 arată la fel; rn arată ca m
  const canon = (x) => base(x).replace(/[l1]/g, 'i').replace(/rn/g, 'm');
  let LIST = null;
  // cuvintele lungi se caută oriunde în nume; cele scurte doar ca cuvânt separat (ca să nu blocheze nume normale)
  function lists() {
    if (LIST) return LIST;
    const sub = new Set(F.b), tok = new Set(F.s);
    for (const w of F.w) {
      const n = squash(norm(w)); if (!n) continue;
      if (n.length >= 5 || /[^a-z]/.test(n)) sub.add(n); else tok.add(n);
    }
    for (const w of [...sub]) sub.add(looks(w));
    for (const w of [...tok]) tok.add(looks(w));
    return (LIST = { sub: [...sub], tok });
  }
  function checkName(name) {
    if (name.length < 2 || name.length > 20) return 'Numele trebuie să aibă între 2 și 20 de caractere.';
    // doar litere normale (a-z, ă â î ș ț), cifre 0-9, spațiu . _ -
    // fără litere „fancy” de pe net, emoji etc.
    if (!/^[A-Za-z0-9ăâîșțşţĂÂÎȘȚŞŢ ._-]+$/.test(name)) return 'Folosește doar litere normale, cifre și spații.';
    const L = lists();
    const flat = squash(norm(name));
    if (F.o && flat === F.o) return '';   // numele rezervat al autorului
    const fl = squash(norm(name.replace(/[1|]/g, 'l')));
    const r2 = canon(name);
    if (flat.includes('lego') || fl.includes('lego') || r2.includes('iego')) return 'Numele ăsta e rezervat.';
    if (r2.includes('ciau')) return 'Numele ăsta e rezervat.';
    // whole name glued together only when it is spaced out („p u l a”); otherwise word by word, so „Pop Vlad” stays OK
    const words = name.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const parts = words.length < 2 || words.some((w) => w.length <= 2) ? [name, ...words] : words;
    if (parts.some((p) => RAW_RE.test(base(p)) || CAN_RE.test(canon(p)))) return 'Pune un nume valid.';
    // nimic cu „clau” (Claudiu, Clau, Claudelu...), nici scris cu k/q sau cifre (kl4u)
    if ([flat, fl, looks(flat), looks(fl)].some((x) => x.includes('clau'))) return 'Numele ăsta e rezervat.';
    // "1" and "|" may stand for "i" or "l": check both readings
    const a = norm(name), b = norm(name.replace(/[1|]/g, 'l'));
    const hit = (n, joinAll) => {
      const words = n.split(/[^\p{L}]+/u).filter(Boolean);
      // joinAll: lipește tot numele (fără spații/puncte); altfel caută în fiecare cuvânt separat
      const parts = (joinAll ? [squash(n)] : words).flatMap((t) => [t, dedup(t)]);
      const toks = words.flatMap((t) => [t, dedup(t)]).concat(joinAll ? parts : []);
      return L.sub.some((w) => parts.some((p) => p.includes(w))) || toks.some((t) => L.tok.has(t))
        || FUZZY.some((r) => parts.some((p) => r.test(p)));
    };
    // literele „deghizate” (v→u etc.) se verifică doar pe fiecare cuvânt, ca să nu se lipească nume normale
    if (hit(a, true) || hit(b, true) || hit(looks(a), false) || hit(looks(b), false)) return 'Pune un nume valid.';
    return '';
  }

  return { enabled, top, save, best, setBest, checkName };
})();
