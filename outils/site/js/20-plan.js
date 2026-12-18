// ===================== Arbre 2D : ancêtres (de gauche à droite) ou toute la famille (par génération) =====================
// Codes couleur : lignée (les 8 arrière-grands-parents), sexe, nom de famille ou fiabilité.
// L'anneau du médaillon donne toujours le sexe ; un cadre en pointillés = aucune pièce justificative.
const PLAN = (() => {
  const A = { W: 222, H: 66, COL: 280, ROW: 76 };        // mode « Ancêtres »
  const FM = { W: 200, H: 72, GX: 24, ROW: 156 };          // mode « Toute la famille »
  let mode = store.get('planMode', 'ancetres');
  let colorBy = store.get('planColor', 'lignee');
  let built = null, pos = {}, links = [], marks = [], bounds = null, moved = false, hlKey = null, pathSet = null;
  const T = { s: 1, x: 0, y: 0 };
  const wrap = $('#planWrap'), plan = $('#plan'), strip = $('#genStrip'), legend = $('#planLegend');
  const NS = 'http://www.w3.org/2000/svg';

  // ---------- Couleurs ----------
  const NAMEPAL = ['#4f8ff0', '#f0893c', '#2fb7a3', '#e5566f', '#8f86f2', '#e6bf45', '#8fcf5c', '#ea7fc8', '#5cc0e8', '#c98a5a', '#b5a3f0'];
  const normLast = p => norm(p.last || '').toUpperCase();
  const names = (() => {
    const n = {}; IDS.forEach(id => { const k = normLast(P[id]); if (k) n[k] = (n[k] || 0) + 1; });
    const top = Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, NAMEPAL.length);
    const col = {}; top.forEach(([k], i) => { col[k] = NAMEPAL[i]; });
    return { col, top: top.map(([k, c], i) => ({ k, c: NAMEPAL[i], n: c, label: (IDS.map(id => P[id]).find(p => normLast(p) === k) || {}).last || k })) };
  })();
  const FIAB = { ok: '#7cc47a', prob: '#e8b54a', none: '#9a9286' };
  const fiabOf = p => p.pct === 100 ? 'ok' : p.pct != null ? 'prob' : 'none';
  const COLOR = {
    lignee: id => BRANCH.color(id),
    sexe: id => sexColor(P[id]),
    nom: id => names.col[normLast(P[id])] || '#8a8378',
    fiab: id => FIAB[fiabOf(P[id])],
  };
  const col = id => COLOR[colorBy](id);

  // ---------- Mise en page « Ancêtres » ----------
  function layoutAncestors() {
    pos = {}; links = []; marks = [];
    let nextY = 0;
    const place = (id, d) => {
      if (pos[id]) return pos[id].y;                 // ancêtre déjà placé (mariage entre cousins)
      pos[id] = { x: d * A.COL, y: 0, d };            // réserve la place
      const ps = parentsOf(id).filter(x => x && P[x]);
      let y;
      if (ps.length) { const ys = ps.map(x => place(x, d + 1)); y = (Math.min(...ys) + Math.max(...ys)) / 2; }
      else { y = nextY; nextY += A.ROW; }
      pos[id].y = y;
      return y;
    };
    place(D.root, 0);
    Object.keys(pos).forEach(id => {
      const c = pos[id], cy = c.y + A.H / 2, mx = c.x + A.W + (A.COL - A.W) / 2;
      const ps = parentsOf(id).filter(x => x && pos[x]);
      ps.forEach(pid => {
        const q = pos[pid], py = q.y + A.H / 2;
        links.push({ a: id, b: pid, d: `M${c.x + A.W} ${cy}H${mx}V${py}H${q.x}` });
      });
      if (ps.length === 2) {
        const u = unionsOf(ps[0]).find(u => u.sp === ps[1]);
        const yr = u && u.fam && u.fam.marr && ((u.fam.marr.date || '').match(/\d{4}/) || [])[0];
        marks.push({ x: mx, y: cy, yr, ids: [id, ...ps] });
      }
    });
    const W = Math.max(...Object.values(pos).map(p => p.x)) + A.W, H = Math.max(nextY, A.ROW);
    bounds = { w: W + 40, h: H + 20 };
  }

  // ---------- Mise en page « Toute la famille » (une ligne par génération) ----------
  function layoutFamily() {
    pos = {}; links = []; marks = [];
    const rows = {};
    IDS.forEach(id => (rows[LAYOUT.gen[id]] = rows[LAYOUT.gen[id]] || []).push(id));
    const gens = Object.keys(rows).map(Number).sort((a, b) => b - a);
    const X = {}, order = {}, STEP = FM.W + FM.GX;
    gens.forEach(g => { order[g] = rows[g].sort((a, b) => LAYOUT.key[a] - LAYOUT.key[b]); order[g].forEach((id, i) => { X[id] = i * STEP; }); });
    const nb = id => [...parentsOf(id), ...childrenOf(id)].filter(x => x && x in X);
    const pack = ids => {
      const want = ids.map(id => X[id]), xs = [];
      ids.forEach((id, i) => { xs[i] = i ? Math.max(want[i], xs[i - 1] + STEP) : want[i]; });
      for (let i = ids.length - 2; i >= 0; i--) xs[i] = Math.min(xs[i], xs[i + 1] - STEP);
      const sh = (want.reduce((a, b) => a + b, 0) - xs.reduce((a, b) => a + b, 0)) / ids.length;
      ids.forEach((id, i) => { X[id] = xs[i] + sh; });
    };
    for (let it = 0; it < 16; it++) {
      (it % 2 ? gens.slice().reverse() : gens).forEach(g => {
        order[g].forEach(id => { const n = nb(id); if (!n.length) return; const m = n.reduce((s, x) => s + X[x], 0) / n.length; X[id] = X[id] * .35 + m * .65; });
        order[g].forEach(id => unionsOf(id).forEach(u => { if (u.sp && order[g].includes(u.sp) && Math.abs(X[id] - X[u.sp]) > STEP) { const c = (X[id] + X[u.sp]) / 2, s = id < u.sp ? -1 : 1; X[id] = c + s * STEP / 2; X[u.sp] = c - s * STEP / 2; } }));
        order[g].sort((a, b) => X[a] - X[b]);
        pack(order[g]);
      });
    }
    // resserre les grands vides communs à toutes les générations
    const ivs = IDS.map(id => [X[id], X[id] + FM.W]).sort((p, q) => p[0] - q[0]);
    const cuts = []; let end = ivs[0][1];
    ivs.forEach(([x0, x1]) => { if (x0 - end > 2 * STEP) cuts.push([end, x0 - end - 1.5 * STEP]); end = Math.max(end, x1); });
    IDS.forEach(id => { const x = X[id]; X[id] -= cuts.reduce((t, [at, by]) => t + (x >= at ? by : 0), 0); });
    const minX = Math.min(...IDS.map(id => X[id]));
    gens.forEach((g, ri) => order[g].forEach(id => { pos[id] = { x: X[id] - minX + 150, y: ri * FM.ROW, d: g, row: ri }; }));
    // liens : couples et enfants
    Object.values(D.fams).forEach(f => {
      const a = pos[f.h], b = pos[f.w], kids = f.ch.filter(c => pos[c]);
      let jx, jy;
      if (a && b && a.row === b.row) {
        const [l, r] = a.x < b.x ? [a, b] : [b, a];
        jx = (l.x + FM.W + r.x) / 2; jy = l.y + FM.H / 2;
        links.push({ a: f.h, b: f.w, d: `M${l.x + FM.W} ${jy}H${r.x}`, couple: true });
        const yr = f.marr && ((f.marr.date || '').match(/\d{4}/) || [])[0];
        marks.push({ x: jx, y: jy, yr, ids: [f.h, f.w], small: true });
        if (r.x - (l.x + FM.W) < 4) jy = l.y + FM.H;
      } else if (a || b) { const p = a || b; jx = p.x + FM.W / 2; jy = p.y + FM.H; }
      else return;
      if (!kids.length) return;
      const barY = Math.min(...kids.map(c => pos[c].y)) - 38;
      const parent = (f.h && LAYOUT.direct.has(f.h)) ? f.h : (f.w && LAYOUT.direct.has(f.w)) ? f.w : (f.h || f.w);
      kids.forEach(c => {
        const cx = pos[c].x + FM.W / 2;
        links.push({ a: c, b: parent, d: `M${jx} ${jy}V${barY}H${cx}V${pos[c].y}` });
      });
    });
    const W = Math.max(...Object.values(pos).map(p => p.x)) + FM.W, H = Math.max(...Object.values(pos).map(p => p.y)) + FM.H;
    bounds = { w: W + 60, h: H + 30 };
  }

  // ---------- Dessin ----------
  const S = () => mode === 'ancetres' ? A : FM;
  function placeName(p) { const pl = (p.birth && p.birth.place) || ''; return pl.split(',')[0].trim(); }
  function card(id) {
    const p = P[id], q = pos[id];
    const c = el('button', 'pcard' + (id === D.root ? ' root' : '') + (fiabOf(p) === 'none' ? ' nodoc' : ''), null, { 'data-id': id });
    c.style.left = q.x + 'px'; c.style.top = q.y + 'px'; c.style.width = S().W + 'px'; c.style.height = S().H + 'px';
    c.style.setProperty('--bc', col(id));
    const t = el('span', 't');
    t.appendChild(el('span', 'n', shortName(p)));
    const meta = [years(p), placeName(p)].filter(Boolean).join(' · ');
    if (meta) t.appendChild(el('span', 'y', meta));
    c.append(medal(p), t);
    if (p.pct != null && p.pct < 100) c.appendChild(el('span', 'pct', p.pct + ' %'));
    c.setAttribute('aria-label', fullName(p) + (years(p) ? ', ' + years(p) : '') + (p.sex === 'F' ? ', femme' : p.sex === 'M' ? ', homme' : ''));
    c.addEventListener('click', e => { if (moved) { e.preventDefault(); return; } openSheet(id); });
    return c;
  }
  function build() {
    (mode === 'ancetres' ? layoutAncestors : layoutFamily)();
    plan.textContent = '';
    plan.style.width = bounds.w + 'px'; plan.style.height = bounds.h + 'px';
    plan.className = 'plan mode-' + mode + ' color-' + colorBy;
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'links');
    svg.setAttribute('width', bounds.w); svg.setAttribute('height', bounds.h);
    links.forEach(l => {
      const path = document.createElementNS(NS, 'path'); path.setAttribute('d', l.d);
      path.dataset.a = l.a; path.dataset.b = l.b;
      if (l.couple) path.setAttribute('class', 'couple');
      else {
        path.style.stroke = colorBy === 'lignee' ? col(l.b) : 'rgba(226,180,106,.62)';
        if (P[l.b] && P[l.b].pct !== 100) path.setAttribute('class', 'unsure');
      }
      svg.appendChild(path);
    });
    marks.forEach(m => {
      const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'mark'); g.dataset.ids = m.ids.filter(Boolean).join(' ');
      const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', m.x); c.setAttribute('cy', m.y); c.setAttribute('r', m.small ? 4 : 5); g.appendChild(c);
      if (m.yr) { const t = document.createElementNS(NS, 'text'); t.setAttribute('x', m.x + 9); t.setAttribute('y', m.small ? m.y - 8 : m.y + 4); t.textContent = '⚭ ' + m.yr; g.appendChild(t); }
      svg.appendChild(g);
    });
    plan.appendChild(svg);
    Object.keys(pos).forEach(id => plan.appendChild(card(id)));
    buildStrip(); buildLegend(); applyHL();
    built = true;
  }

  // ---------- Bandeau des générations (suit le déplacement) ----------
  function buildStrip() {
    strip.textContent = ''; strip.className = 'gen-strip ' + (mode === 'ancetres' ? 'cols' : 'rows');
    const groups = {};
    Object.entries(pos).forEach(([id, q]) => { (groups[q.d] = groups[q.d] || []).push(id); });
    Object.keys(groups).map(Number).sort((a, b) => a - b).forEach(d => {
      const ys = groups[d].map(id => (P[id].birth || {}).y).filter(Boolean).sort((a, b) => a - b);
      const lb = el('div', 'gs');
      lb.appendChild(el('b', null, mode === 'ancetres' && d === 0 ? firstName(P[D.root]) : genShort(d)));
      if (ys.length) lb.appendChild(el('span', null, ys[0] === ys[ys.length - 1] ? String(ys[0]) : ys[0] + '–' + ys[ys.length - 1]));
      lb.dataset.at = mode === 'ancetres' ? pos[groups[d][0]].x : pos[groups[d][0]].y;
      strip.appendChild(lb);
    });
    placeStrip();
  }
  function placeStrip() {
    $$('.gs', strip).forEach(lb => {
      const at = +lb.dataset.at;
      if (mode === 'ancetres') { lb.style.transform = `translateX(${T.x + at * T.s}px)`; lb.style.width = Math.max(90, A.W * T.s) + 'px'; }
      else lb.style.transform = `translateY(${T.y + (at + FM.H / 2) * T.s}px)`;
    });
  }

  // ---------- Légende (cliquable : isole une lignée, un nom, un sexe…) ----------
  function item(parent, color, label, sub, key) {
    const b = el('button', 'lg-item' + (hlKey === key ? ' on' : ''), null, { 'aria-pressed': String(hlKey === key) });
    const dot = el('i'); dot.style.background = color; b.appendChild(dot);
    const t = el('span'); t.appendChild(el('b', null, label)); if (sub) t.appendChild(el('small', null, sub)); b.appendChild(t);
    b.addEventListener('click', () => {
      hlKey = hlKey === key ? null : key; pathSet = null; applyHL(); buildLegend();
      if (hlKey) fitTo(Object.keys(pos).filter(inKey));
      if (SMALL()) toggleLegend(false);
    });
    parent.appendChild(b);
  }
  function buildLegend() {
    legend.textContent = '';
    const head = el('div', 'lg-head'); head.appendChild(el('p', 'kicker', 'Légende'));
    const x = el('button', 'icon-btn lg-close', '×', { 'aria-label': 'Fermer la légende' });
    x.addEventListener('click', () => toggleLegend(false)); head.appendChild(x); legend.appendChild(head);
    const box = el('div', 'lg-body'); legend.appendChild(box);
    if (colorBy === 'lignee') {
      const [fa, mo] = parentsOf(D.root);
      [[0, 'Côté paternel', fa], [1, 'Côté maternel', mo]].forEach(([side, title, pid]) => {
        box.appendChild(el('p', 'lg-group', title + (pid && P[pid] ? ' · ' + shortName(P[pid]) : '')));
        BRANCH.lines.filter(l => l.side === side && l.id).forEach(l => item(box, l.color, 'Lignée ' + l.name, 'depuis ' + shortName(P[l.id]), l.k));
      });
      box.appendChild(el('p', 'lg-hint', 'Touche une lignée pour la faire ressortir. Parents et grands-parents ont une teinte intermédiaire.'));
    } else if (colorBy === 'sexe') {
      item(box, SEXC.M, 'Hommes', null, 'sx:M'); item(box, SEXC.F, 'Femmes', null, 'sx:F'); item(box, SEXC.U, 'Non précisé', null, 'sx:U');
    } else if (colorBy === 'nom') {
      names.top.forEach(n => item(box, n.c, n.label, n.n + ' personne' + (n.n > 1 ? 's' : ''), 'nm:' + n.k));
      item(box, '#8a8378', 'Autres noms', null, 'nm:*');
    } else {
      item(box, FIAB.ok, 'Certain', 'un document le prouve', 'fb:ok');
      item(box, FIAB.prob, 'Probable', 'pourcentage d’après les documents', 'fb:prob');
      item(box, FIAB.none, 'Sans document', 'souvenir de famille seulement', 'fb:none');
    }
    const L = el('div', 'lg-links');
    const sample = (cls, label) => { const r = el('div', 'lg-line'); r.append(el('span', 'smp ' + cls), el('span', null, label)); L.appendChild(r); };
    L.appendChild(el('p', 'lg-group', 'Liens et repères'));
    sample('solid', 'Parent et enfant : lien prouvé');
    sample('dash', 'Lien probable ou sans document');
    sample('ring', 'Mariage (avec l’année)');
    sample('sexring', 'Anneau bleu : homme, rose : femme');
    sample('nodoc', 'Cadre pointillé : aucune pièce');
    legend.appendChild(L);
  }
  function inKey(id) {
    if (!hlKey) return true;
    const [t, v] = hlKey.includes(':') ? hlKey.split(':') : ['br', hlKey];
    const p = P[id];
    if (t === 'br') return BRANCH.within(id, v);
    if (t === 'sx') return (p.sex || 'U') === v;
    if (t === 'nm') return v === '*' ? !names.col[normLast(p)] : normLast(p) === v;
    if (t === 'fb') return fiabOf(p) === v;
    return true;
  }
  // chemin d'une personne jusqu'à la personne centrale, avec tous ses ancêtres
  const SOSA_ID = {}; Object.entries(LAYOUT.sosa).forEach(([id, n]) => { SOSA_ID[n] = id; });
  function pathOf(id) {
    const s = new Set([id]);
    const up = x => parentsOf(x).forEach(pp => { if (pp && P[pp] && !s.has(pp)) { s.add(pp); up(pp); } });
    up(id);
    let cur = id, guard = 0;
    while (cur && cur !== D.root && guard++ < 80) {
      cur = LAYOUT.direct.has(cur) ? SOSA_ID[Math.floor(LAYOUT.sosa[cur] / 2)] : LAYOUT.attach[cur];
      if (cur) s.add(cur);
    }
    return s;
  }
  function applyHL() {
    const on = id => (pathSet ? pathSet.has(id) : true) && inKey(id);
    const active = !!(pathSet || hlKey);
    plan.classList.toggle('hl', active);
    $$('.pcard', plan).forEach(c => c.classList.toggle('on', active && on(c.dataset.id)));
    $$('svg.links path', plan).forEach(p => p.classList.toggle('on', active && on(p.dataset.a) && on(p.dataset.b)));
    $$('svg.links g.mark', plan).forEach(g => g.classList.toggle('on', active && g.dataset.ids.split(' ').every(on)));
    $('#planClear').hidden = !active;
  }

  // ---------- Vue : déplacement et zoom ----------
  const topPad = () => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top')) || 60) + (SMALL() ? 112 : 100);
  const leftPad = () => !SMALL() && !legend.hidden ? 300 : 16;
  function apply() { plan.style.transform = `translate(${T.x}px, ${T.y}px) scale(${T.s})`; placeStrip(); }
  function animate() { if (!REDUCED) { plan.style.transition = 'transform .55s cubic-bezier(.2,.7,.2,1)'; strip.classList.add('anim'); setTimeout(() => { plan.style.transition = ''; strip.classList.remove('anim'); }, 600); } }
  function fitTo(ids) {
    const r = wrap.getBoundingClientRect();
    if (!ids.length) return;
    const x0 = Math.min(...ids.map(id => pos[id].x)), x1 = Math.max(...ids.map(id => pos[id].x)) + S().W;
    const y0 = Math.min(...ids.map(id => pos[id].y)), y1 = Math.max(...ids.map(id => pos[id].y)) + S().H;
    const left = leftPad(), top = topPad(), bottom = SMALL() ? 150 : 40, w = r.width - left - 30, h = r.height - top - bottom;
    T.s = clamp(Math.min(w / (x1 - x0), h / (y1 - y0)), .12, 1.1);
    T.x = left + (w - (x1 - x0) * T.s) / 2 - x0 * T.s;
    T.y = top + (h - (y1 - y0) * T.s) / 2 - y0 * T.s;
    animate(); apply();
  }
  function fit() { fitTo(Object.keys(pos)); }
  function centerOn(id, s) {
    if (!pos[id] && mode === 'ancetres') setMode('famille');
    const q = pos[id]; if (!q) return;
    const r = wrap.getBoundingClientRect();
    const sheetW = !SMALL() && sheetId ? Math.min(500, r.width) : 0;
    T.s = s || Math.max(T.s, SMALL() ? .8 : .9);
    T.x = (r.width - sheetW) / 2 - (q.x + S().W / 2) * T.s;
    T.y = (SMALL() && sheetId ? r.height * .26 : (r.height + topPad()) / 2) - (q.y + S().H / 2) * T.s;
    animate(); apply();
    const c = $(`.pcard[data-id="${id}"]`, plan);
    if (c && !REDUCED) c.animate([{ boxShadow: '0 0 0 0 rgba(244,238,227,.9)' }, { boxShadow: '0 0 0 18px rgba(244,238,227,0)' }], { duration: 1100, iterations: 2 });
  }
  function start() {
    // ouverture : tout l'arbre s'il tient lisiblement, sinon la personne centrale à une taille lisible
    const r = wrap.getBoundingClientRect(), me = pos[viewer()] ? viewer() : D.root, q = pos[me];
    if (mode === 'ancetres' && q) {
      // les quatre premières générations (toi jusqu'aux arrière-grands-parents) remplissent l'écran
      const near = Object.keys(pos).filter(id => pos[id].x <= q.x + (SMALL() ? 2 : 3) * A.COL + 1);
      fitTo(near);
      if (T.s >= (SMALL() ? .45 : .4)) return;
    } else fit();
    if (T.s < (SMALL() ? .6 : .5)) {
      T.s = SMALL() ? .7 : .85;
      T.x = mode === 'ancetres' ? leftPad() + 10 - q.x * T.s : r.width / 2 - (q.x + S().W / 2) * T.s;
      T.y = (r.height + topPad()) / 2 - (q.y + S().H / 2) * T.s - (SMALL() ? 40 : 0);
      apply();
    }
  }
  function zoom(k, cx, cy) {
    const r = wrap.getBoundingClientRect();
    cx = cx == null ? r.width / 2 : cx - r.left; cy = cy == null ? r.height / 2 : cy - r.top;
    const ns = clamp(T.s * k, .12, 2.4), q = ns / T.s;
    T.x = cx - (cx - T.x) * q; T.y = cy - (cy - T.y) * q; T.s = ns; apply();
  }
  const pts = new Map(); let last = null, pinch = null, startPt = null;
  wrap.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.ctrlKey || (Math.abs(e.deltaY) > Math.abs(e.deltaX) && !e.shiftKey)) zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015)), e.clientX, e.clientY);
    else { T.x -= e.deltaX || e.deltaY; apply(); }
  }, { passive: false });
  wrap.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); last = [e.clientX, e.clientY]; startPt = [e.clientX, e.clientY]; moved = false; });
  wrap.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; moved = true;
    } else if (last) {
      if (!moved && Math.hypot(e.clientX - startPt[0], e.clientY - startPt[1]) > 6) { moved = true; wrap.classList.add('drag'); try { wrap.setPointerCapture(e.pointerId); } catch (x) { /* */ } }
      if (moved) { T.x += e.clientX - last[0]; T.y += e.clientY - last[1]; apply(); }
      last = [e.clientX, e.clientY];
    }
  });
  const up = e => {
    const wasMoved = moved;
    pts.delete(e.pointerId); pinch = null; last = pts.size ? [...pts.values()][0] : null; wrap.classList.remove('drag');
    if (!wasMoved && e.type === 'pointerup' && !e.target.closest('.pcard') && (pathSet || hlKey)) { pathSet = null; hlKey = null; applyHL(); buildLegend(); }
    setTimeout(() => { if (!pts.size) moved = false; }, 0);
  };
  wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
  wrap.addEventListener('keydown', e => {
    if (e.target !== wrap) return;
    const k = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] }[e.key];
    if (k) { T.x += k[0]; T.y += k[1]; apply(); e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') zoom(1.25);
    else if (e.key === '-') zoom(1 / 1.25);
  });

  // ---------- Barre d'outils ----------
  function setMode(m) {
    mode = m; store.set('planMode', m);
    $$('[data-pmode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pmode === m)));
    pathSet = null; hlKey = null; build();
  }
  function toggleLegend(show) {
    legend.hidden = !show; $('#legendBtn').setAttribute('aria-expanded', String(show));
    store.set('planLegend', show);
  }
  $$('[data-pmode]').forEach(b => b.addEventListener('click', () => { if (mode !== b.dataset.pmode) { setMode(b.dataset.pmode); start(); } }));
  $('#planColor').value = colorBy;
  $('#planColor').addEventListener('change', e => { colorBy = e.target.value; store.set('planColor', colorBy); hlKey = null; build(); });
  $('#legendBtn').addEventListener('click', () => toggleLegend(legend.hidden));
  $('#planClear').addEventListener('click', () => { pathSet = null; hlKey = null; applyHL(); buildLegend(); });
  document.querySelector('.plan-ctrl').addEventListener('click', e => {
    const b = e.target.closest('[data-plan]'); if (!b) return;
    ({ in: () => zoom(1.3), out: () => zoom(1 / 1.3), fit, me: () => centerOn(pos[viewer()] ? viewer() : D.root, SMALL() ? .8 : 1) })[b.dataset.plan]();
  });

  return {
    enter() {
      $$('[data-pmode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pmode === mode)));
      toggleLegend(store.get('planLegend', !SMALL()));
      if (!built) { build(); requestAnimationFrame(start); }
    },
    focus(id) {
      if (!built) build();
      if (!pos[id] && mode === 'ancetres') setMode('famille');
      pathSet = pathOf(id); applyHL();
      requestAnimationFrame(() => centerOn(id));
    },
    sheet(open) { if (!open && pathSet) { pathSet = null; applyHL(); } },
    refresh() { if (built) build(); },
  };
})();
HOOKS.plan = PLAN;
