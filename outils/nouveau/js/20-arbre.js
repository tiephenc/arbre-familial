// ===================== L'arbre pas à pas =====================
const genName = g => g === 0 ? '' : g === 1 ? 'Les parents' : g === 2 ? 'Les grands-parents' : g === 3 ? 'Les arrière-grands-parents' : 'La ' + (g + 1) + 'e génération';
const STEP = {
  path: [],
  start(id) { // chemin depuis « moi » si la personne est un ancêtre, sinon on part d'elle
    const from = viewer() || D.root, prev = { [from]: null }, q = [from];
    while (q.length && !(id in prev)) { const c = q.shift(); parentsOf(c).forEach(x => { if (x && P[x] && !(x in prev)) { prev[x] = c; q.push(x); } }); }
    if (id in prev) { const out = []; for (let c = id; c; c = prev[c]) out.unshift(c); this.path = out; } else this.path = [id];
    TMODE = 'pas';
  },
};
let TMODE = 'pas';
function vt(node, id) { node.style.viewTransitionName = 'p-' + id; return node; }
function renderStep() {
  if (!STEP.path.length || !P[STEP.path[0]]) STEP.path = [viewer() || D.root];
  const path = STEP.path, id = path[path.length - 1], p = P[id], box = $('#treePas'); box.textContent = '';
  const redo = fn => morph(() => { fn(); renderStep(); }).then(() => { const c = $('#here'); if (c) c.focus({ preventScroll: true }); });
  // Chemin parcouru
  if (path.length > 1) {
    const nav = el('nav', 'trail', null, { 'aria-label': 'Chemin parcouru' });
    path.forEach((x, i) => { if (i) nav.append(el('i', null, '›', { 'aria-hidden': 'true' })); const b = btn(firstName(P[x]), i === path.length - 1 ? 'on' : '', () => redo(() => { STEP.path = path.slice(0, i + 1); })); b.className = 'tr' + (i === path.length - 1 ? ' on' : ''); nav.append(b); });
    box.append(nav); requestAnimationFrame(() => { nav.scrollLeft = nav.scrollWidth; });
  }
  const [fa, mo] = parentsOf(id), known = [fa, mo].filter(x => x && P[x]).length;
  box.append(el('h2', 'ask', known ? 'Remonter encore d’une génération' + NB + '?' : 'La piste s’arrête ici, pour l’instant'));
  const up = el('div', 'up');
  [[fa, 'père', 'Père'], [mo, 'mère', 'Mère']].forEach(([x, w, W]) => {
    if (x && P[x]) {
      const q = P[x], b = vt(el('button', 'par', null, { type: 'button' }), x); b.style.setProperty('--b', branchColor(x));
      const n = countAnc(x);
      const t = el('span'); t.append(el('small', null, (w === 'père' ? 'Son père' : 'Sa mère')), el('b', null, fullName(q)), el('em', null, [years(q), jobShort(q)].filter(Boolean).join(', ') || 'dates inconnues'), el('span', 'go', n ? '↑ ' + (n > 1 ? n + ' ancêtres connus' : '1 ancêtre connu') : 'Dernière personne connue'));
      b.append(medal(q), t); b.addEventListener('click', () => redo(() => STEP.path.push(x))); up.append(b);
    } else {
      const d = el('div', 'par none'); const t = el('span'); t.append(el('small', null, w === 'père' ? 'Son père' : 'Sa mère'), el('b', null, W + ' inconnu' + (w === 'mère' ? 'e' : '')), btn('Je sais quelque chose', 'link', () => { SHARE.who = id; go('partager'); })); d.append(t); up.append(d);
    }
  });
  box.append(up, el('div', 'join', null, { 'aria-hidden': 'true' }));
  // La personne
  const c = vt(el('article', 'here', null, { id: 'here', tabindex: '-1' }), id); c.style.setProperty('--b', branchColor(id));
  const g = path.length - 1, e = eraIdx(id);
  c.append(medal(p, 'lg')); const t = el('div');
  const over = [relPhrase(id) || genName(g), e >= 0 ? ERAS[e].n : ''].filter(Boolean).join(', '); if (over) t.append(el('p', 'frel', over));
  t.append(el('h2', null, fullName(p)), el('p', 'pres', lifeSentence(p, true) || 'On ne connaît encore que son nom.'));
  if (p.anec.length) t.append(el('p', 'anec', p.anec[0]));
  const a = el('div', 'acts'); a.append(btn('Lire toute son histoire', 'main', () => go('fiche', id)));
  const tb = talkButton(() => [fullName(p), over, lifeSentence(p, true), p.anec[0]].filter(Boolean).join('. ')); if (tb) a.append(tb); t.append(a); c.append(t); box.append(c);
  // Redescendre et proches
  const down = el('div', 'down'), kids = childrenOf(id);
  if (path.length > 1) down.append(btn('↓ Redescendre vers ' + firstName(P[path[path.length - 2]]), '', () => redo(() => STEP.path.pop())));
  const others = kids.filter(k => k !== path[path.length - 2]);
  if (others.length) { const d = el('details', 'ctx'); d.append(el('summary', null, path.length > 1 ? (others.length > 1 ? 'Ses ' + others.length + ' autres enfants' : 'Son autre enfant') : (others.length > 1 ? 'Ses ' + others.length + ' enfants' : 'Son enfant'))); const r = el('div', 'row'); others.forEach(k => r.append(card(k))); d.append(r); down.append(d); }
  const sib = siblingsOf(id);
  if (sib.length) { const d = el('details', 'ctx'); d.append(el('summary', null, sib.length > 1 ? 'Ses ' + sib.length + ' frères et sœurs' : P[sib[0].id].sex === 'F' ? 'Sa sœur' : 'Son frère')); const r = el('div', 'row'); sib.forEach(k => r.append(card(k.id, k.half ? (P[k.id].sex === 'F' ? 'Demi-sœur' : 'Demi-frère') : null))); d.append(r); down.append(d); }
  if (down.children.length) box.append(down);
}
const ANC = {};
function countAnc(id) { if (ANC[id] == null) ANC[id] = ancestorsDist(id).size - 1; return ANC[id]; }

// ===================== Tout l'arbre : éventail =====================
// Chaque anneau est une génération ; chaque ancêtre reçoit une largeur proche du nombre de ses propres ancêtres.
const FAN = { root: null, sel: null };
const LEAF = {};
function leaves(id, depth = 0) { if (LEAF[id]) return LEAF[id]; if (depth > 40) return 1; const ps = parentsOf(id).filter(x => x && P[x]); return LEAF[id] = ps.length ? ps.reduce((n, x) => n + leaves(x, depth + 1), 0) : 1; }
const tint = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = c => Math.round(c + (255 - c) * k); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
function renderFan() {
  const box = $('#treeTout'); box.textContent = '';
  const root = FAN.root || viewer() || D.root, small = innerWidth < 720;
  // Les quatre branches, nommées en toutes lettres : elles servent de légende et de raccourcis
  const isTop = root === TREE_ROOT;
  const intro = el('p', 'fanp', isTop ? 'Au centre, ' + firstName(P[root]) + '. Chaque anneau vers l’extérieur remonte d’une génération. Touche une case pour savoir qui c’est.' : 'L’arbre est agrandi sur ' + fullName(P[root]) + '.');
  box.append(intro);
  const leg = el('div', 'branches');
  if (isTop) BRANCH.gp.forEach((g, i) => { if (!g) return; const b = el('button', 'branch', null, { type: 'button' }); b.style.setProperty('--b', BR_COL[i]);
    const ys = Object.keys(BRANCH.of).filter(x => BRANCH.of[x] === i && BRANCH.direct.has(x)).map(x => (P[x].birth || {}).y).filter(Boolean);
    b.append(el('b', null, branchName(i)), el('span', null, BRANCH.total[i] + ' ancêtre' + (BRANCH.total[i] > 1 ? 's' : '') + (ys.length ? ', depuis ' + Math.min(...ys) : '')), el('small', null, 'Côté ' + (i < 2 ? 'du père' : 'de la mère')));
    b.addEventListener('click', () => { FAN.root = g; FAN.sel = null; morph(renderFan); }); leg.append(b); });
  else leg.append(btn('← Revenir à tout l’arbre', '', () => { FAN.root = null; FAN.sel = null; morph(renderFan); }));
  box.append(leg);
  const slots = []; let maxG = 0;
  (function walk(id, g, a0, a1) {
    slots.push({ id, g, a0, a1 }); maxG = Math.max(maxG, g); if (g > 17) return;
    const [f, m] = parentsOf(id).map(x => x && P[x] ? x : null); if (!f && !m) return;
    const lf = f ? leaves(f) : .6, lm = m ? leaves(m) : .6, mix = g < 3 ? .5 : .25, share = mix * .5 + (1 - mix) * lf / (lf + lm), mid = a0 + (a1 - a0) * share;
    if (f) walk(f, g + 1, a0, mid); if (m) walk(m, g + 1, mid, a1);
  })(root, 0, 0, 1);
  const NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg');
  const mk = (t, a, par) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); (par || sv).appendChild(n); return n; };
  // Largeur des anneaux : larges près du centre (noms lisibles), fins au loin
  const unit = small ? 500 : 1100, rs = [small ? 62 : 74]; const wds = []; for (let g = 1; g <= maxG; g++) wds.push(g <= 2 ? 1.5 : g <= 4 ? 1.15 : g <= 6 ? .8 : .5);
  const span = small ? Math.PI * 2 * .97 : Math.PI * 1.16, R = unit / 2 - 6, sum = wds.reduce((a, b) => a + b, 0) || 1; wds.forEach(w => rs.push(rs[rs.length - 1] + w * (R - rs[0]) / sum));
  const cx = unit / 2, cy = unit / 2, start = -Math.PI / 2 - span / 2, H = small ? unit : cy + Math.max(rs[0], -R * Math.cos(span / 2)) + 8;
  sv.setAttribute('viewBox', `0 0 ${unit} ${H}`); sv.setAttribute('class', 'fan'); sv.setAttribute('role', 'group'); sv.setAttribute('aria-label', 'Arbre complet en éventail');
  const pt = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  slots.forEach(s => {
    const p = P[s.id], col = branchColor(s.id), k = s.g === 0 ? 0 : [.0, .12, .2, .38, .5, .56, .62, .66][Math.min(7, s.g)] + (parseInt(s.id.slice(1)) % 2 ? .06 : 0);
    const fill = s.g === 0 ? '#12261f' : tint(col, k), dark = k > .3, gr = mk('g', { class: 'seg-g', 'data-id': s.id });
    mk('title', {}, gr).textContent = fullName(p) + (years(p) ? ', ' + years(p) : '');
    if (s.g === 0) { mk('circle', { cx, cy, r: rs[0] - 3, fill }, gr); const l = mk('text', { x: cx, y: cy + 7, 'text-anchor': 'middle', fill: '#fff', 'font-size': small ? 24 : 24, 'font-weight': 700 }, gr); l.textContent = firstName(p); return; }
    const a0 = start + s.a0 * span, a1 = start + s.a1 * span, r0 = rs[s.g - 1], r1 = rs[s.g] - 1.5, big = a1 - a0 > Math.PI ? 1 : 0;
    const [x0, y0] = pt(r0, a0), [x1, y1] = pt(r1, a0), [x2, y2] = pt(r1, a1), [x3, y3] = pt(r0, a1);
    mk('path', { d: `M${x0} ${y0}L${x1} ${y1}A${r1} ${r1} 0 ${big} 1 ${x2} ${y2}L${x3} ${y3}A${r0} ${r0} 0 ${big} 0 ${x0} ${y0}Z`, fill, stroke: '#f1f5f3', 'stroke-width': a1 - a0 < .01 ? .4 : 1.4 }, gr);
    // Le nom, seulement s'il tient à une taille lisible
    const rm = (r0 + r1) / 2, arc = rm * (a1 - a0), th = r1 - r0, am = (a0 + a1) / 2, fg = dark ? '#12261f' : '#fff', min = small ? 15 : 13;
    const along = arc > th, L = (along ? arc : th) - 10, HT = along ? th : arc, nm = p.last && s.g > 2 ? [firstName(p), p.last] : [firstName(p), p.last || ''];
    const wide = Math.max(...nm.map(x => x.length)) * .62;
    let fs = Math.min(s.g <= 2 ? 24 : 17, L / wide, HT / 2.4), lines = nm.filter(Boolean);
    if (fs < min) { lines = [p.last || firstName(p)]; fs = Math.min(16, L / (lines[0].length * .66), HT / 1.25); }
    if (fs < min) return;
    let rot = am * 180 / Math.PI + (along ? 90 : 0); rot = ((rot % 360) + 360) % 360; if (rot > 90 && rot < 270) rot += 180;
    const [tx, ty] = pt(rm, am), tg = mk('g', { transform: `translate(${tx} ${ty}) rotate(${rot})`, 'text-anchor': 'middle', fill: fg, 'font-size': fs, 'font-weight': 600 }, gr);
    lines.forEach((l, i) => { mk('text', { y: (i - (lines.length - 1) / 2) * fs * 1.12 + fs * .35 }, tg).textContent = l; });
  });
  const wrap = el('div', 'fanwrap'), info = el('div', 'faninfo', null, { 'aria-live': 'polite' }); wrap.append(sv, info); box.append(wrap);
  const pick = id => {
    FAN.sel = id; $$('.seg-g', sv).forEach(n => n.classList.toggle('sel', n.dataset.id === id)); sv.classList.toggle('has', true); info.textContent = ''; const p = P[id];
    // chemin jusqu'au centre
    const prev = { [root]: null }, q = [root]; while (q.length && !(id in prev)) { const c = q.shift(); parentsOf(c).forEach(x => { if (x && P[x] && !(x in prev)) { prev[x] = c; q.push(x); } }); }
    const line = new Set(); for (let c = id; c; c = prev[c]) line.add(c); $$('.seg-g', sv).forEach(n => n.classList.toggle('line', line.has(n.dataset.id)));
    info.style.setProperty('--b', branchColor(id)); info.classList.add('on');
    const rel = relPhrase(id); info.append(medal(p)); const t = el('div'); if (rel) t.append(el('p', 'frel', rel)); t.append(el('b', 'fi-n', fullName(p)), el('p', null, lifeSentence(p)));
    const a = el('div', 'acts'); a.append(btn('Lire son histoire', 'main', () => go('fiche', id))); if (id !== root && countAnc(id)) a.append(btn('Agrandir cette partie', '', () => { FAN.root = id; FAN.sel = null; morph(renderFan); scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }); })); t.append(a); info.append(t);
  };
  sv.addEventListener('click', e => { const g = e.target.closest('.seg-g'); if (g) pick(g.dataset.id); });
  if (FAN.sel) pick(FAN.sel); else info.append(el('p', 'fi-0', 'Touche une case de l’arbre pour voir qui c’est.'));
}
let tapGo = null;
ENTER.arbre = arg => {
  const [mode, id] = (arg || '').split('.'); if (['pas', 'tapisserie', 'tout', 'lignees'].includes(mode)) TMODE = mode; if (id && P[id]) tapGo = id;
  const box = { pas: '#treePas', tapisserie: '#treeTap', tout: '#treeTout', lignees: '#treeLig' }; for (const k in box) $(box[k]).hidden = k !== TMODE;
  $$('[data-tmode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tmode === TMODE)));
  document.body.dataset.tmode = TMODE;
  if (TMODE === 'tapisserie') { TAP.enter($('#treeTap'), { id: tapGo }); tapGo = null; } else ({ pas: renderStep, tout: renderFan, lignees: renderLignees })[TMODE]();
};
$$('[data-tmode]').forEach(b => b.addEventListener('click', () => { TMODE = b.dataset.tmode; setAddress('#arbre/' + TMODE, 'replaceState'); morph(() => ENTER.arbre()); }));
let fanW = innerWidth; addEventListener('resize', () => { if (VIEW === 'arbre' && TMODE === 'tout' && (innerWidth < 720) !== (fanW < 720)) renderFan(); fanW = innerWidth; });
