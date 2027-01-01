const P = D.people, F = D.fams, S = D.sources;
const M = {}; D.media.forEach(m => { M[m.id] = m; });
const IDS = Object.keys(P);
const NB = ' ';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const COARSE = matchMedia('(pointer: coarse)').matches;
const SMALL = () => innerWidth <= 860;
const LOW = COARSE || innerWidth < 820 || (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 8) <= 4;

function el(tag, cls, text, attrs) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null && text !== '') e.textContent = text;
  if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}
const store = {
  get(k, d) { try { const v = localStorage.getItem('arbre.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('arbre.' + k, JSON.stringify(v)); } catch (e) { /* navigation privée */ } },
};
const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘]/g, "'").toLowerCase();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rnd(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }

// ---------- Personnes ----------
const fullName = p => p ? ((p.first + ' ' + p.last).trim() || 'Personne inconnue') : 'Personne inconnue';
const firstName = p => (p.first || '').split(' ')[0] || p.last || '?';
const shortName = p => p ? ((firstName(p) === '?' ? '' : firstName(p)) + ' ' + (p.last || '')).trim() || 'Personne inconnue' : 'Personne inconnue';
function initials(p) {
  const l = t => (t || '').replace(/\(.*|[^\p{L}\s]/gu, '').trim()[0] || '';
  return (l(p.first) + l(p.last)).toUpperCase() || '?';
}
function years(p) {
  const b = p.birth && p.birth.y, d = p.death && (p.death.y || '?');
  const e = p.sex === 'F' ? 'e' : '';
  if (b && d) return b + ' – ' + d;
  if (b) return 'né' + e + ' en ' + b;
  if (p.death) return 'décédé' + e + (p.death.y ? ' en ' + p.death.y : '');
  return '';
}
function eventText(e) { return e ? [e.date, e.place].filter(Boolean).join(', à ') : ''; }
function famcOf(id) { const p = P[id]; return p && p.famc[0] && F[p.famc[0]] ? F[p.famc[0]] : null; }
function parentsOf(id) { const f = famcOf(id); return f ? [f.h || null, f.w || null] : [null, null]; }
function unionsOf(id) {
  return (P[id] ? P[id].fams : []).map(fid => F[fid]).filter(Boolean).map(f => ({ fam: f, sp: f.h === id ? f.w : f.h }));
}
function childrenOf(id) { const out = []; unionsOf(id).forEach(u => u.fam.ch.forEach(c => { if (P[c] && !out.includes(c)) out.push(c); })); return out; }
function siblingsOf(id) {
  const [fa, mo] = parentsOf(id), out = [];
  const add = (c, half) => { if (c !== id && P[c] && !out.some(o => o.id === c)) out.push({ id: c, half }); };
  (P[id] ? P[id].famc : []).forEach(fid => F[fid] && F[fid].ch.forEach(c => add(c, false)));
  [fa, mo].forEach(par => par && unionsOf(par).forEach(u => u.fam.ch.forEach(c => {
    const [f2, m2] = parentsOf(c); add(c, !(f2 === fa && m2 === mo));
  })));
  return out.sort((a, b) => ((P[a.id].birth || {}).y || 9999) - ((P[b.id].birth || {}).y || 9999));
}
function photoOf(p) { return p && p.photo && M[p.photo.m] ? { m: M[p.photo.m], crop: p.photo.crop } : null; }
function mediaOf(id) { return D.media.filter(m => m.who.includes(id)); }

// Une image peut être dans la page (data:), chiffrée dans m/xxx.bin (site publié : déchiffrée ici avec
// la clé laissée par la page du mot de passe), ou rangée dans un paquet voisin de la page (aperçu, « p:3:12 »).
const FULL = {}, PAQ = {};
window.__PAQUET = (n, lot) => { PAQ[n].ok(lot); };
function paquet(n) {
  if (!PAQ[n]) { const q = PAQ[n] = {}; q.p = new Promise((ok, ko) => { q.ok = ok; const s = document.createElement('script'); s.src = D.paquets + '/p' + n + '.js'; s.onerror = ko; document.head.append(s); }); }
  return PAQ[n].p;
}
const octets = b => { const t = atob(b), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; };
function ouvrir(src, type) {
  if (FULL[src]) return FULL[src];
  const url = b => URL.createObjectURL(new Blob([b], { type: type || 'image/webp' }));
  let p;
  if (src.startsWith('m/')) p = fetch(src).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, window.__ARBRE_CLE, b.slice(12))).then(url);
  else if (src.startsWith('p:')) { const [, n, k] = src.split(':'); p = paquet(n).then(l => url(octets(l[k]))); }
  else return Promise.resolve(src);
  FULL[src] = p; p.catch(() => { delete FULL[src]; }); return p;
}
const fullSrc = m => ouvrir(m.src).catch(() => m.th);
// Vignette : chargée seulement quand elle approche de l'écran
const VOIR = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { VOIR.unobserve(e.target); ouvrir(e.target.dataset.v).then(u => { e.target.src = u; }, () => {}); } }), { rootMargin: '600px' });
function vignette(m, im) { im = im || el('img', null, null, { alt: '', loading: 'lazy' }); im.width = m.w; im.height = m.h; if (m.th.startsWith('data:')) im.src = m.th; else { im.dataset.v = m.th; VOIR.observe(im); } return im; }
// ---------- Liens de parenté ----------
function ancestorsDist(id) {
  const d = new Map([[id, 0]]), q = [id];
  while (q.length) {
    const c = q.shift();
    parentsOf(c).forEach(pp => { if (pp && P[pp] && !d.has(pp)) { d.set(pp, d.get(c) + 1); q.push(pp); } });
  }
  return d;
}
const VOWEL = /^[aeiouyhâéèêîôœ]/i;
function bloodTerm(xId, vId) {
  if (xId === vId) return { t: 'toi', self: true };
  const A = ancestorsDist(vId), B = ancestorsDist(xId);
  let best = null;
  A.forEach((dv, a) => { if (B.has(a)) { const dx = B.get(a); if (!best || dv + dx < best.dv + best.dx) best = { a, dv, dx }; } });
  if (!best) return null;
  const { dv, dx } = best, x = P[xId], f = x.sex === 'F';
  const g = (m, w) => f ? w : m;
  const arr = n => 'arrière-'.repeat(Math.max(0, n));
  let t;
  if (dx === 0) t = dv === 1 ? g('père', 'mère') : dv <= 5 ? arr(dv - 2) + g('grand-père', 'grand-mère') : g('ancêtre', 'ancêtre') + ` (${dv}e génération)`;
  else if (dv === 0) t = dx === 1 ? g('fils', 'fille') : dx <= 5 ? arr(dx - 2) + g('petit-fils', 'petite-fille') : g('descendant', 'descendante');
  else if (dv === 1 && dx === 1) {
    const [a1, a2] = parentsOf(vId), [b1, b2] = parentsOf(xId);
    const half = !(a1 && a2 && a1 === b1 && a2 === b2);
    t = (half ? 'demi-' : '') + g('frère', 'sœur');
  }
  else if (dv === 1) t = dx === 2 ? g('neveu', 'nièce') : arr(dx - 3) + g('petit-neveu', 'petite-nièce');
  else if (dx === 1) t = dv === 2 ? g('oncle', 'tante') : arr(dv - 3) + g('grand-oncle', 'grand-tante');
  else if (dv === 2 && dx === 2) t = g('cousin germain', 'cousine germaine');
  else if (dv === 3 && dx === 3) t = g('cousin issu de germain', 'cousine issue de germain');
  else t = g('cousin éloigné', 'cousine éloignée');
  return { t, fem: f };
}
function relation(xId, vId) {
  if (!P[xId] || !P[vId]) return null;
  const b = bloodTerm(xId, vId);
  if (b) return b;
  // Par alliance : conjoint d'un parent par le sang
  for (const u of unionsOf(xId)) {
    if (!u.sp) continue;
    if (u.sp === vId) return { t: P[xId].sex === 'F' ? 'épouse' : 'époux', fem: P[xId].sex === 'F' };
    const r = bloodTerm(u.sp, vId);
    if (r && !r.self) {
      const xF = P[xId].sex === 'F';
      const conj = xF ? (u.fam.marr ? 'épouse' : 'compagne') : (u.fam.marr ? 'époux' : 'compagnon');
      return { via: true, conj, inner: r.t, spF: P[u.sp].sex === 'F', fem: xF };
    }
  }
  return null;
}
const viewer = () => { const v = store.get('moi', null); return v && P[v] ? v : null; };
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
// Phrase lisible : « Ton arrière-grand-père » ou « Arrière-grand-père de <prénom de la racine> »
function relPhrase(xId) {
  const me = viewer(), v = me; if (!me) return ''; // sans savoir qui regarde, on ne prend personne pour centre
  const r = relation(xId, v);
  if (!r) return '';
  if (r.self) return me ? 'C’est toi' : '';
  const ton = (t, fem) => (fem && !VOWEL.test(t) ? 'ta ' : 'ton ') + t;
  const du = (t, fem) => VOWEL.test(t) ? "de l'" + t : (fem ? 'de la ' : 'du ') + t;
  if (r.via) return cap(r.conj) + ' ' + (me ? 'de ' + ton(r.inner, r.spF) : du(r.inner, r.spF) + ' de ' + firstName(P[v]));
  if (me) return cap(ton(r.t, r.fem));
  return cap(r.t) + ' de ' + firstName(P[v]);
}

// ---------- Images ----------
const cropBox = (m, crop, size) => {
  const [cx, cy, s] = crop || [.5, .32, Math.min(1, m.h / m.w)], side = s * m.w, k = size / side;
  return { w: m.w * k, h: m.h * k, x: -(cx * m.w - side / 2) * k, y: -(cy * m.h - side / 2) * k };
};
// Médaillon : photo recadrée, sinon portrait imaginé ou silhouette (09-portraits.js)
function medal(p, cls) {
  const m = el('span', 'medal' + (cls ? ' ' + cls : ''), null, { 'aria-hidden': 'true' });
  m.style.setProperty('--b', branchColor(p.id));
  const ph = photoOf(p);
  if (!ph) {
    const F = PORTRAIT.sorte(p.id) === 'imagine' && PORTRAIT.fiche(p.id), [x, y, s] = F && F.bebe ? [200, 300, 330] : F ? [200, 208, F.enfant ? 215 : 235] : [200, 222, 300], n = PORTRAIT.toileDe(p.id, cls === 'xl' ? 480 : cls === 'lg' ? 360 : 200);
    n.style.cssText = `width:${40000 / s}%;height:${50000 / s}%;left:${-(x - s / 2) / s * 100}%;top:${-(y - s / 2) / s * 100}%`; m.classList.add('ph'); m.append(n); return m;
  }
  // tout en % : le recadrage suit la taille du médaillon
  const b = cropBox(ph.m, ph.crop, 100);
  const im = el('img', null, null, { alt: '' });
  im.style.cssText = `width:${b.w}%;height:${b.h}%;left:${b.x}%;top:${b.y}%`;
  im.src = ph.m.th; m.classList.add('ph'); m.appendChild(im);
  return m;
}
function illuSrc(k, img) { const i = D.illus[k]; if (!i) return; fullSrc({ id: 'ill-' + k, src: i.src, th: '' }).then(u => { img.src = u; }); }
function illuFigure(k, cls) {
  const i = D.illus[k]; if (!i) return null;
  const f = el('figure', 'illu' + (cls ? ' ' + cls : '')), im = el('img', null, null, { alt: i.t, width: i.w, height: i.h, loading: 'lazy' });
  illuSrc(k, im);
  f.append(im, el('figcaption', null, i.t + ', ' + i.a + '. Image d’époque, pas un portrait de la famille.'));
  return f;
}

// ---------- Branches : les quatre grands-parents de la personne centrale ----------
const BR_COL = ['#1f5f9e', '#2b7a4b', '#9a5b08', '#8e3568'];
let TREE_ROOT = D.root;
function makeBranches(root) {
  const of = {}, gp = [];
  parentsOf(root).forEach((pa, i) => (pa ? parentsOf(pa) : [null, null]).forEach((g, j) => { gp[i * 2 + j] = g; }));
  const parents = parentsOf(root);
  gp.forEach((g, i) => { if (!g) return; const q = [g]; while (q.length) { const c = q.pop(); if (of[c] != null) continue; of[c] = i; parentsOf(c).forEach(x => x && P[x] && q.push(x)); } });
  const direct = new Set([root, ...parents.filter(Boolean), ...Object.keys(of)]);
  const total = gp.map((g, i) => Object.values(of).filter(x => x === i).length);
  // collatéraux : rattachés à la branche d'un proche
  let front = Object.keys(of);
  while (front.length) {
    const next = [];
    front.forEach(id => [...childrenOf(id), ...unionsOf(id).map(u => u.sp), ...parentsOf(id)].forEach(x => {
      if (x && P[x] && of[x] == null && !direct.has(x)) { of[x] = of[id]; next.push(x); } }));
    front = next;
  }
  return { of, gp, direct, total };
}
let BRANCH = makeBranches(D.root);
const branchColor = id => BRANCH.of[id] != null ? BR_COL[BRANCH.of[id]] : '#4b5f58';
const branchName = i => BRANCH.gp[i] ? P[BRANCH.gp[i]].last || firstName(P[BRANCH.gp[i]]) : '';

// ---------- Dates, phrases ----------
const place1 = s => (s || '').split(',')[0].trim();
function whenText(d) {
  if (!d) return '';
  if (/^\d{1,2}(er)? /.test(d)) return 'le ' + d;
  if (/^(vers|avant|après) \d{1,2}(er)? /.test(d)) return d.replace(' ', ' le ');
  if (/^(vers|avant|après|entre)/.test(d)) return d;
  return 'en ' + d;
}
const evSentence = e => [whenText(e.date), e.place ? 'à ' + place1(e.place) : ''].filter(Boolean).join(' ');
function ageAt(p, y) { return p.birth && p.birth.y && y ? y - p.birth.y : null; }
const E = p => p.sex === 'F' ? 'e' : '';
function lifeSentence(p, long) {
  const out = [];
  if (p.birth && (p.birth.date || p.birth.place)) out.push('Né' + E(p) + ' ' + evSentence(p.birth) + '.');
  if (p.occu) out.push(cap(p.occu.replace(/\s*\(\d{4}\)/g, '')) + '.');
  if (long) {
    const us = unionsOf(p.id).filter(u => u.sp && P[u.sp]);
    us.slice(0, 2).forEach(u => out.push((u.fam.marr ? 'Marié' + E(p) + (u.fam.marr.y ? ' en ' + u.fam.marr.y : '') + ' avec ' : 'En couple avec ') + fullName(P[u.sp]) + '.'));
    const n = childrenOf(p.id).length; if (n) out.push(n === 1 ? 'Un enfant connu.' : n + ' enfants connus.');
  }
  if (p.death && (p.death.date || p.death.place)) {
    const a = ageAt(p, p.death.y);
    out.push('Mort' + E(p) + ' ' + evSentence(p.death) + (a > 1 && /^\d{1,2}(er)? |^\d{4}$/.test(p.death.date) ? ', à ' + (p.birth.date.match(/^\d/) ? '' : 'environ ') + a + ' ans' : '') + '.');
  }
  return out.join(' ');
}
function confInfo(p) {
  if (p.pct == null) return { cls: 'mem', label: 'Souvenir de famille', title: 'Personne n’a encore trouvé de document.' };
  if (p.pct >= 100) return { cls: 'ok', label: 'Certain', title: 'Un document d’archives a été lu.' };
  if (p.pct >= 75) return { cls: 'mid', label: 'Presque sûr', title: 'Les documents concordent à ' + p.pct + NB + '%, il manque la preuve finale.' };
  return { cls: 'low', label: 'À confirmer', title: 'Piste sérieuse, sûre à ' + p.pct + NB + '% seulement.' };
}

// ---------- Époques ----------
const ERAS = [
  { k: 'rois', n: 'Jusqu’à Louis XIV', d: 'avant 1715', a: 0, b: 1714, ill: 'lenain' },
  { k: 'lumieres', n: 'Le siècle des Lumières', d: '1715 à 1788', a: 1715, b: 1788, ill: 'greuze' },
  { k: 'revolution', n: 'Révolution et Empire', d: '1789 à 1814', a: 1789, b: 1814, ill: 'machecoul' },
  { k: 'restauration', n: 'Le retour des rois', d: '1815 à 1847', a: 1815, b: 1847, ill: 'nantes' },
  { k: 'empire2', n: 'Napoléon III', d: '1848 à 1869', a: 1848, b: 1869, ill: 'glaneuses' },
  { k: 'republique', n: 'La Belle Époque', d: '1870 à 1913', a: 1870, b: 1913, ill: 'moissonneurs' },
  { k: 'guerres', n: 'Les deux guerres', d: '1914 à 1945', a: 1914, b: 1945, media: 1 },
  { k: 'moderne', n: 'Le temps de la télévision', d: '1946 à 1994', a: 1946, b: 1994, media: 5 },
  { k: 'internet', n: 'Le temps d’Internet', d: 'depuis 1995', a: 1995, b: 9999, media: 1 },
];
// Année de naissance, ou estimation à partir des proches (30 ans entre deux générations)
const EST = {};
(() => {
  IDS.forEach(id => { const y = (P[id].birth || {}).y; if (y) EST[id] = y; });
  for (let turn = 0; turn < 12; turn++) {
    const add = {};
    IDS.forEach(id => {
      if (EST[id]) return;
      const kids = childrenOf(id).map(c => EST[c]).filter(Boolean), pa = parentsOf(id).map(x => x && EST[x]).filter(Boolean),
        sp = unionsOf(id).map(u => u.sp && EST[u.sp]).filter(Boolean), m = unionsOf(id).map(u => u.fam.marr && u.fam.marr.y).filter(Boolean);
      const y = m.length ? m[0] - 25 : kids.length ? Math.min(...kids) - 28 : pa.length ? Math.max(...pa) + 30 : sp.length ? sp[0] : null;
      if (y) add[id] = y;
    });
    if (!Object.keys(add).length) break;
    Object.assign(EST, add);
  }
})();
const eraIdx = id => EST[id] ? ERAS.findIndex(e => EST[id] >= e.a && EST[id] <= e.b) : -1;

// ---------- Métiers : mêmes mots pour les hommes et les femmes, sans « maître » ----------
const JOBFIX = [[/cultivat/, 'Cultivateur'], [/labour/, 'Laboureur'], [/journali|manouvr|manœuvre/, 'Journalier'], [/vigneron/, 'Vigneron'], [/charron/, 'Charron'],
  [/charpent/, 'Charpentier'], [/cordonn|chaussure/, 'Cordonnier'], [/tisserand/, 'Tisserand'], [/fileu/, 'Fileuse'], [/taillandier/, 'Taillandier'], [/tailleu|coutur/, 'Tailleur, couturière'],
  [/tonnel/, 'Tonnelier'], [/maçon/, 'Maçon'], [/sabot/, 'Sabotier'], [/meunier|farinier/, 'Meunier'], [/métay/, 'Métayer'], [/domestique|valet|servante/, 'Domestique, valet'],
  [/marchand|épici|négoci/, 'Marchand'], [/soldat|militaire/, 'Soldat'], [/potier/, 'Potier'], [/bijout|orf/, 'Bijoutier'], [/maréchal/, 'Maréchal-ferrant'], [/clerc|procureur|notaire|greffier/, 'Homme de loi, clerc'],
  [/ménagère/, 'Ménagère'], [/jardin/, 'Jardinier'], [/batel|navigation|marin|pêcheur/, 'Batelier, pêcheur']];
function jobOf(p) { const t = (p.metier || p.occu || '').toLowerCase(); if (!t) return ''; const f = JOBFIX.find(([r]) => r.test(t)); return f ? f[1] : cap(t); }
// Métier tel que l'acte le dit, en version courte
const jobShort = p => cap((p.occu || '').split(/[,;(]/)[0].trim());
const JOBILL = { Cultivateur: 'glaneuses', Laboureur: 'moissonneurs', Journalier: 'moissonneurs', Vigneron: 'vigneron', Charron: 'charron', Charpentier: 'charpentier', Cordonnier: 'cordonnier', Tisserand: 'tisserand',
  Fileuse: 'fileuse', Taillandier: 'taillandier', 'Tailleur, couturière': 'tailleur', Tonnelier: 'tonnelier', Maçon: 'macon', Potier: 'potier', Bijoutier: 'orfevre', 'Maréchal-ferrant': 'marechal' };
const PLACEILL = [['conde-sur', y => y < 1680 ? 'conde' : 'condeplan'], ['crespin', () => 'crespin'], ['bruay', () => 'bruay'], ['fresnes', () => 'fresnes'], ['machecoul', () => 'machecoul'], ['nantes', () => 'nantes']];
function placeIllu(p) {
  const y = EST[p.id] || 1700; if (y > 1870) return null;
  for (const e of [p.birth, p.death]) { const t = norm(place1(e && e.place)); const h = t && PLACEILL.find(([k]) => t.startsWith(k)); if (h && !(h[0] === 'nantes' && (y < 1760))) return h[1](y); }
  return null;
}

let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 4200); }
// Change l'écran avec une transition continue quand le navigateur sait le faire
function morph(fn) { if (REDUCED || !document.startViewTransition) { fn(); return Promise.resolve(); } return document.startViewTransition(fn).finished.catch(() => {}); }
