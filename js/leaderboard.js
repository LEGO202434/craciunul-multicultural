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
    const seen = new Set(), rows = [];
    for (const x of snap.docs) {
      const r = x.data(), key = String(r.name || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
      if (seen.has(key) || checkName(String(r.name || ''))) continue; // ascunde și numele urâte puse pe ocolite
      seen.add(key); rows.push(r);
      if (rows.length === 10) break;
    }
    return rows;
  }
  async function raw(id) {
    const d = await db();
    const snap = await timeout(d.collection(id).limit(50).get());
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
  const BAD = [
    // RO: rădăcini + alinte/variante (se caută oriunde în nume, ex. "pulovlad", "vladpizda")
    'pula', 'pule', 'puli', 'pulo', 'pulu', 'pulic', 'pulan', 'pwla', 'pizd', 'pisd', 'pzda', 'pzdo', 'pizdu',
    'muie', 'muia', 'muje', 'muist', 'muiu', 'futu', 'fute', 'futa', 'futi', 'futai', 'futut', 'fuck', 'fmm', 'futem',
    'cacat', 'kakat', 'caca', 'kaka', 'kkt', 'kkat', 'cacan', 'curv', 'kurv', 'tarf', 'tirf', 'sloboz', 'coaie', 'coaiel',
    'coios', 'labagi', 'labar', 'poponar', 'homalau', 'bulangi', 'gaoz', 'gaoaz', 'bagami', 'bagamia', 'sugip', 'sugaci',
    'sugeo', 'mortii', 'matii', 'mamatii', 'dracu', 'zdreant', 'javra', 'nenorocit', 'jegos', 'boschetar', 'imbecil',
    'cretin', 'tampit', 'handicapat', 'retardat', 'dobitoc', 'idiot', 'prost', 'fraier', 'bozgor', 'tigan', 'tzigan',
    'tsigan', 'jidan', 'cioroi', 'coi', 'laba', 'sugi', 'suge', 'fut', 'mui', 'pzd', 'bou', 'jeg', 'debil', 'mfm',
    // EN + altele
    'fuck', 'shit', 'bitch', 'dick', 'cunt', 'nigg', 'fag', 'whore', 'slut', 'porn', 'nazi', 'hitler', 'penis',
    'vagin', 'sex', 'pussy', 'asshole', 'bastard'];
  // cuvinte scurte: blocate doar dacă sunt cuvânt separat (ca să nu strice nume normale)
  const BAD_SHORT = ['muma', 'mata'];
  const LEET = { 0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g', '@': 'a', $: 's', '!': 'i', '|': 'i' };
  // litere chirilice/grecești care arată ca cele latine (ex. „рula” cu р rusesc)
  const HOMO = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', к: 'k', м: 'm', т: 't', в: 'b', н: 'h', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', ɡ: 'g', α: 'a', ο: 'o', ρ: 'p', ι: 'i', κ: 'k', ν: 'v', τ: 't', υ: 'u', ε: 'e' };
  const norm = (s) => s.toLowerCase().replace(/./gu, (c) => HOMO[c] || c).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[0-9@$!|]/g, (c) => LEET[c] || c);
  const squash = (s) => s.replace(/[^\p{L}]/gu, '');
  const dedup = (s) => s.replace(/(.)\1+/gu, '$1');
  // litere „deghizate”: v/w→u, k/q→c, y→i (ex. „pvla”, „kurva”, „pyzda”)
  const looks = (x) => x.replace(/[vw]/g, 'u').replace(/[kq]/g, 'c').replace(/y/g, 'i');
  // „seamănă cu” o înjurătură: vocale schimbate, litere în plus (ex. „puzdele”, „pyzde”, „muiie”, „kakat”)
  const V = '[aeiouy]';
  const FUZZY = [
    `p${V}*[sz]+d`,                 // pizda, puzde, pazdă, pisd, pzd
    `p[uw]+l${V}`, `p[uw]+[l]+${V}`, // pula, pule, pulo, puuula
    `m[uw]+[ij]+${V}`, `m[uw]+[ij]+s`, // muie, muje, muist
    `f[uw]+[t]+${V}`, `f${V}+[c]+k`, // futu, fute, fuck, fack, feck
    `c${V}c${V}+t`, `c+${V}*c+t`,   // cacat, cacut, cct, kkt
    `c[uw]+r[uw]+${V}`, `c[uw]+r[b]`, // curva (v→u), curbe
    `t${V}+rf`, `sl${V}+b${V}+z`, `l${V}+b${V}+g`, `p${V}p${V}+n${V}*r`,
    `g${V}+${V}+z`, `b[uw]+l${V}+ng`, `c${V}+${V}*i${V}*e`, // gaoz, bulang, coaie
    `b${V}+tch`, `t[sz]*[iy]+g[aeo]n`,
  ].map((r) => new RegExp(r));
  // Aceleași verificări ca în regulile Firebase (firestore.rules)
  const RAW_RE = new RegExp('^.*(p[aeiouy1]*[sz]+d|p[uvw]+[l1]+[aeiouy1]|m[uvw]+[ij1y]+[aeiouy1]|m[uvw]+[ij1]+s|f[uvw]+t[uvw]|f[uvw]+t[ei1]|f[uvw]+tai|f[aeiouy1]+c?k|[ck][aeiouy1]*[ck]+[aeiouy1]*t|[ck][uvw]+r[uvwb]|t[aeiouy1]+rf|s[l1][aeiouy1]+b[aeiouy1]+z|[l1][aeiouy1]+b[aeiouy1]+g|p[aeiouy1]+p[aeiouy1]+n[aeiouy1]*r|ga+o+a*z|b[uvw]+[l1][aeiouy1]+ng|co+a*[i1]+e|b[i1]+t?ch|sh[i1]+t|n[i1]+gg|t[sz]*[i1y]+gan|j[i1]+dan|h[i1]+t[l1]er|naz[i1]|bozgor|dracu|mort[i1][i1]|mat[i1][i1]|prost|[i1]d[i1]ot).*$'), CAN_RE = new RegExp('^.*(p[aeiouy]*[sz]+d|p[uvw]+i+[aeo]|m[uvw]+[ijy]+[aeo]|m[uvw]+[ij]+st|f[uvw]+t[uvw]|f[uvw]+te|f[uvw]+tai|[ck][aeiouy]*[ck]+[aeiouy]*t|[ck][uvw]+r[uvw]a|t[aeiouy]+rf|si[aeiouy]+b[aeiouy]+z|iab[aeiouy]*g|b[uvw]+ia+ng|coa+i+e|bi+t?ch|shi+t|ni+gg|t[sz]*[iy]+gan|ji+dan|hi+tier|idiot|prost).*$');
  const base = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
    .replace(/0/g, 'o').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/7/g, 't').replace(/8/g, 'b').replace(/[69]/g, 'g').replace(/2/g, 'z');
  // l, I și 1 arată la fel („puIa” = „pula”), rn arată ca m („rnuie”)
  const canon = (x) => base(x).replace(/[l1]/g, 'i').replace(/rn/g, 'm');
  let LIST = null;
  // Long words and non-Latin words are searched anywhere in the name; short Latin words (e.g. "ass")
  // only as a whole word, so ordinary names like "Ana Lia" or "Cassandra" are not blocked.
  function lists() {
    if (LIST) return LIST;
    const sub = new Set(BAD), tok = new Set(BAD_SHORT);
    for (const w of window.BAD_WORDS || []) {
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
    // fără litere „fancy” de pe net (𝐞, ⓔ, ｅ, ℯ, ɘ, é, е rusesc, emoji etc.)
    if (!/^[A-Za-z0-9ăâîșțşţĂÂÎȘȚŞŢ ._-]+$/.test(name)) return 'Folosește doar litere normale, cifre și spații.';
    const L = lists();
    const flat = squash(norm(name));
    if (flat === 'legosefutau') return '';   // numele rezervat al autorului
    const fl = squash(norm(name.replace(/[1|]/g, 'l')));
    const r1 = base(name), r2 = canon(name);
    if (flat.includes('lego') || fl.includes('lego') || r2.includes('iego')) return 'Numele ăsta e rezervat.';
    if (r2.includes('ciau')) return 'Numele ăsta e rezervat.';
    if (RAW_RE.test(r1) || CAN_RE.test(r2)) return 'Pune un nume valid.';
    // nimic cu „clau” (Claudiu, Clau, Claudelu...), nici scris cu k/q sau cifre (kl4u)
    if ([flat, fl, looks(flat), looks(fl)].some((x) => x.includes('clau'))) return 'Numele ăsta e rezervat.';
    // "1" and "|" may stand for "i" or "l": check both readings
    const a = norm(name), b = norm(name.replace(/[1|]/g, 'l'));
    const hit = (n, joinAll) => {
      const words = n.split(/[^\p{L}]+/u).filter(Boolean);
      // joinAll: lipește tot numele („p u l a”, „pula.vlad”); altfel caută în fiecare cuvânt separat
      const parts = (joinAll ? [squash(n)] : words).flatMap((t) => [t, dedup(t)]);
      const toks = words.flatMap((t) => [t, dedup(t)]).concat(joinAll ? parts : []);
      return L.sub.some((w) => parts.some((p) => p.includes(w))) || toks.some((t) => L.tok.has(t))
        || FUZZY.some((r) => parts.some((p) => r.test(p)));
    };
    // literele „deghizate” (v→u etc.) se verifică doar pe fiecare cuvânt, ca „Pop Vlad” să nu devină „popuLAd”
    if (hit(a, true) || hit(b, true) || hit(looks(a), false) || hit(looks(b), false)) return 'Pune un nume valid.';
    return '';
  }

  return { enabled, top, raw, save, best, setBest, checkName };
})();
