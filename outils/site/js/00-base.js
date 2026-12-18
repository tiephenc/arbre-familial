// ===================== Base : données, utilitaires, parentés, disposition =====================
// Règle : tout texte venant des données est inséré avec textContent (jamais innerHTML).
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
const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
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
  const a = (p.first || '').trim()[0] || '', b = (p.last || '').trim()[0] || '';
  return (a + b).toUpperCase() || '?';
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

// ---------- Couleur et médaillon (DOM) ----------
// Fond du médaillon : couleur de la lignée (assombrie) ; anneau : couleur du sexe
const toneOf = p => shade(BRANCH.color(p.id), .5);
const SEXC = { M: '#5ea2ef', F: '#ef7fae', U: '#a89f90' };
const sexColor = p => SEXC[p && p.sex] || SEXC.U;
function cropBox(img, crop, size) {
  // crop = [cx, cy, s] en fractions de la largeur : le carré à afficher
  const W = img.w, H = img.h;
  const [cx, cy, s] = crop || [.5, .32, Math.min(1, H / W)];
  const side = s * W, k = size / side;
  return { w: W * k, h: H * k, x: -(cx * W - side / 2) * k, y: -(cy * H - side / 2) * k };
}
function medal(p, cls) {
  const m = el('span', 'medal' + (cls ? ' ' + cls : ''));
  m.setAttribute('aria-hidden', 'true');
  m.style.setProperty('--c', toneOf(p)); m.style.setProperty('--ring', sexColor(p));
  const ph = photoOf(p);
  if (ph) {
    m.style.backgroundImage = 'url("' + ph.m.th + '")';
    const apply = () => {
      const size = m.getBoundingClientRect().width || parseFloat(getComputedStyle(m).getPropertyValue('--s')) || 48;
      const b = cropBox(ph.m, ph.crop, size);
      m.style.backgroundSize = b.w + 'px ' + b.h + 'px';
      m.style.backgroundPosition = b.x + 'px ' + b.y + 'px';
    };
    requestAnimationFrame(apply);
  } else {
    m.textContent = initials(p);
  }
  return m;
}

// ---------- Images (portraits) préchargées ----------
const IMG = {}, IMGOK = {};
// Image en grand : dans l'aperçu elle est dans la page ; sur le site publié elle est chiffrée
// dans m/xxx.bin et déchiffrée ici avec la clé laissée par la page du mot de passe.
const FULL = {};
function fullSrc(m) {
  if (!m.src.startsWith('m/')) return Promise.resolve(m.src);
  return FULL[m.id] || (FULL[m.id] = fetch(m.src).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(b => crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, window.__ARBRE_CLE, b.slice(12)))
    .then(p => URL.createObjectURL(new Blob([p], { type: 'image/webp' })))
    .catch(() => { delete FULL[m.id]; return m.th; }));
}
function loadImg(m) {
  if (IMG[m.id]) return IMG[m.id];
  IMG[m.id] = new Promise(res => { const i = new Image(); i.onload = () => { IMGOK[m.id] = i; res(i); }; i.onerror = () => res(null); i.src = m.th; });
  return IMG[m.id];
}
const portraitsReady = Promise.all(IDS.map(id => photoOf(P[id])).filter(Boolean).map(ph => loadImg(ph.m)));

// Médaillon dessiné sur un canvas (arbre 3D, galerie, vidéo)
function drawPortrait(ctx, p, x, y, r, img) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.closePath();
  const ph = photoOf(p);
  if (ph && img) {
    ctx.save(); ctx.clip();
    const b = cropBox(ph.m, ph.crop, r * 2);
    ctx.drawImage(img, x - r + b.x, y - r + b.y, b.w, b.h);
    const g = ctx.createRadialGradient(x, y, r * .6, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(30,18,6,.35)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  } else {
    const g = ctx.createRadialGradient(x - r * .3, y - r * .4, r * .1, x, y, r);
    g.addColorStop(0, shade(toneOf(p), 1.35)); g.addColorStop(1, shade(toneOf(p), .8));
    ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = '#f6ecd9';
    ctx.font = `400 ${Math.round(r * .82)}px 'Instrument Serif', Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(initials(p), x, y + r * .05);
  }
  ctx.lineWidth = Math.max(2, r * .1); ctx.strokeStyle = sexColor(p);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = c => clamp(Math.round(c * k), 0, 255);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function fitText(ctx, text, maxW, font, startPx, minPx) {
  let px = startPx;
  do { ctx.font = font.replace('#', px); if (ctx.measureText(text).width <= maxW) return px; px -= 1; } while (px > minPx);
  return px;
}

// ---------- Fiabilité ----------
function confInfo(p) {
  if (p.pct == null) return { cls: '', label: 'Sans document', title: 'Information venant seulement des souvenirs de famille' };
  if (p.pct >= 100) return { cls: 'ok', label: 'Certain', title: 'Un document a été vu' };
  return { cls: 'mid', label: 'Probable à ' + p.pct + NB + '%', title: 'Un document le suggère' };
}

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
  const me = viewer(), v = me || D.root;
  const r = relation(xId, v);
  if (!r) return '';
  if (r.self) return me ? "C'est toi" : '';
  const ton = (t, fem) => (fem && !VOWEL.test(t) ? 'ta ' : 'ton ') + t;
  const du = (t, fem) => VOWEL.test(t) ? "de l'" + t : (fem ? 'de la ' : 'du ') + t;
  if (r.via) return cap(r.conj) + ' ' + (me ? 'de ' + ton(r.inner, r.spF) : du(r.inner, r.spF) + ' de ' + firstName(P[v]));
  if (me) return cap(ton(r.t, r.fem));
  return cap(r.t) + ' de ' + firstName(P[v]);
}

// ---------- Générations et disposition (partagées par le plan et l'arbre 3D) ----------
const LAYOUT = (() => {
  const gen = {}, key = {}, sosa = {}, direct = new Set(), attach = {};
  const root = D.root;
  // Ancêtres directs : numérotation de Sosa
  const q = [[root, 1]];
  while (q.length) {
    const [id, n] = q.shift();
    if (!P[id] || sosa[id]) continue;
    sosa[id] = n; direct.add(id);
    const g = Math.floor(Math.log2(n));
    gen[id] = g;
    key[id] = (n - Math.pow(2, g) + .5) / Math.pow(2, g);
    const [fa, mo] = parentsOf(id);
    if (fa) q.push([fa, 2 * n]);
    if (mo) q.push([mo, 2 * n + 1]);
  }
  // Les autres : placés à partir d'un proche déjà placé
  let changed = true, guard = 0;
  const byYear = id => ((P[id].birth || {}).y || 0);
  while (changed && guard++ < 50) {
    changed = false;
    for (const id of IDS) {
      if (id in gen) continue;
      let ref = null, g = null, k = null;
      const sibs = siblingsOf(id).map(s => s.id).filter(s => s in gen);
      const [fa, mo] = parentsOf(id);
      const kids = childrenOf(id).filter(c => c in gen);
      const sps = unionsOf(id).map(u => u.sp).filter(s => s && s in gen);
      if (sibs.length) { ref = sibs[0]; g = gen[ref]; k = key[ref] + (byYear(id) < byYear(ref) ? -1 : 1) * (.01 + (hash(id) % 7) / 1000); }
      else if ((fa && fa in gen) || (mo && mo in gen)) { const pr = (fa in gen) ? fa : mo; ref = pr; g = gen[pr] - 1; k = key[pr] + ((hash(id) % 9) - 4) / 600; }
      else if (sps.length) { ref = sps[0]; g = gen[ref]; k = key[ref] + (P[id].sex === 'F' ? .008 : -.008); }
      else if (kids.length) { ref = kids[0]; g = gen[ref] + 1; k = key[ref] + (P[id].sex === 'F' ? .01 : -.01); }
      if (ref) { gen[id] = g; key[id] = k; attach[id] = ref; changed = true; }
    }
  }
  // Personnes sans lien avec la personne centrale : rangées à part
  IDS.forEach((id, i) => { if (!(id in gen)) { gen[id] = 0; key[id] = .97 + i * .001; } });
  const gens = [...new Set(Object.values(gen))].sort((a, b) => a - b);
  return { gen, key, sosa, direct, attach, gens };
})();
// ---------- Lignées : chaque ancêtre appartient à la lignée d'un des 8 arrière-grands-parents ----------
// Côté paternel en couleurs froides, côté maternel en couleurs chaudes.
const BRANCH = (() => {
  const COL = ['#4f8ff0', '#8f86f2', '#2fb7a3', '#8fcf5c', '#f0893c', '#e6bf45', '#e5566f', '#ea7fc8'];
  const QUART = ['#6c8cf2', '#5cc28a', '#eca543', '#e86b9c'];  // grands-parents
  const PARENT = ['#7fa6e6', '#ef9a72'];                          // père, mère
  const ROOTC = '#f4eee3';
  const key = {};  // 'L0'..'L7' | 'Q0'..'Q3' | 'P0','P1' | 'R'
  const keyOfDirect = id => { const n = LAYOUT.sosa[id], g = LAYOUT.gen[id];
    return g >= 3 ? 'L' + ((n >> (g - 3)) - 8) : g === 2 ? 'Q' + (n - 4) : g === 1 ? 'P' + (n - 2) : 'R'; };
  IDS.forEach(id => {
    let cur = id, guard = 0;
    while (cur && !LAYOUT.direct.has(cur) && guard++ < 60) cur = LAYOUT.attach[cur];
    key[id] = cur && LAYOUT.direct.has(cur) ? keyOfDirect(cur) : 'X';
  });
  const color = id => { const k = key[id] || 'X';
    return k[0] === 'L' ? COL[+k[1]] : k[0] === 'Q' ? QUART[+k[1]] : k[0] === 'P' ? PARENT[+k[1]] : k === 'R' ? ROOTC : '#a89f90'; };
  // Les 8 lignées, nommées d'après l'arrière-grand-parent
  const lines = COL.map((c, i) => {
    const id = Object.keys(LAYOUT.sosa).find(x => LAYOUT.sosa[x] === 8 + i);
    return { i, k: 'L' + i, color: c, id, name: id ? (P[id].last || firstName(P[id])) : null, side: i < 4 ? 0 : 1 };
  });
  const quarters = QUART.map((c, i) => ({ k: 'Q' + i, color: c, id: Object.keys(LAYOUT.sosa).find(x => LAYOUT.sosa[x] === 4 + i) }));
  // une personne appartient-elle à une clé ? (une grand-mère « Q1 » couvre les lignées L2 et L3)
  const within = (id, k) => { const m = key[id] || 'X'; if (m === k) return true;
    if (k[0] === 'L') { const i = +k[1]; return m === 'Q' + (i >> 1) || m === 'P' + (i >> 2) || m === 'R'; }
    if (k[0] === 'Q') { const q = +k[1]; return (m[0] === 'L' && (+m[1] >> 1) === q) || m === 'P' + (q >> 1) || m === 'R'; }
    if (k[0] === 'P') { const s = +k[1]; return (m[0] === 'L' && (+m[1] >> 2) === s) || (m[0] === 'Q' && (+m[1] >> 1) === s) || m === 'R'; }
    return false; };
  return { key, color, lines, quarters, within, PARENT, ROOTC };
})();
function genShort(g) {
  return g === 0 ? 'Génération de ' + firstName(P[D.root]) : g === 1 ? 'Parents' : g === 2 ? 'Grands-parents' : g === 3 ? 'Arrière-grands-parents' : g > 3 ? g + 'e génération' : 'Descendants';
}

// ---------- Petits outils d'interface ----------
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
}
function webglOK() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
}
