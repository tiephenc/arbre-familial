// ===================== La carte : le chemin de la famille =====================
// On choisit quelqu'un, puis une époque : la carte montre où vivaient ses ancêtres et d'où ils venaient.
const CARTE = (() => {
  const merc = (la, lo) => [lo / 360, Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) / (2 * Math.PI)];
  const km = (a, b) => { const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos((a[0] + b[0]) / 2 * r), y = (b[0] - a[0]) * r; return Math.hypot(x, y) * 6371; };
  const PRES = l => l[0] > 42 && l[0] < 54 && l[1] > -6 && l[1] < 9.5;
  let paths = null, cv, cx, W = 0, H = 0, dpr = 1, V = { x: 0, y: .1, s: 9000 }, raf = 0, fly = 0, vol = false;
  let qui = null, mode = 'moi', ep = -1, sel = null, Q = [], G = [], deps = [], liens = [], etiq = [], t0 = 0, joue = 0, sites = null, VI = null;
  let calque, panneau, frise, titre, boite, lecture, jeu = null, pleinEcran = false;
  // Les commandes posées sur la carte : rien ne doit passer dessous
  const hud = () => { const o = boite.getBoundingClientRect(); return $$('.hud', boite).map(e => e.getBoundingClientRect()).filter(q => q.width).map(q => [q.left - o.left - 6, q.top - o.top - 6, q.width + 12, q.height + 12]); };
  const bas = () => { const e = $('.mapb', boite), q = e && e.getBoundingClientRect(); return q && q.height ? boite.getBoundingClientRect().bottom - q.top : 20; }, zone = () => { const s = SMALL(); return [s ? 30 : 46, s ? 84 : 86, W - (s ? 40 : 90), H - bas() - 34]; }, dedans = g => { const z = zone(); return g.x >= z[0] && g.x <= z[2] && g.y >= z[1] && g.y <= z[3]; };

  // ---------- Les lieux ----------
  const LIEU = {}, court = n => n.replace(/ \d+e(r)? arrondissement$/i, '');
  const lieu = e => { if (!e || !e.ll) return null; const n = court(e.c || place1(e.place)), k = n + '|' + e.ll.map(v => v.toFixed(1)); return LIEU[k] || (LIEU[k] = { k, n, ll: e.ll, xy: merc(...e.ll) }); };
  // Où quelqu'un a vécu : sa naissance d'abord, sinon son mariage, son décès, ou la naissance d'un enfant
  const CHEZ = {};
  function chez(id) {
    if (id in CHEZ) return CHEZ[id]; const p = P[id]; let r = null; const essai = (e, c) => { if (r) return; const l = lieu(e); if (l) r = { l, c }; };
    essai(p.birth, 'n'); unionsOf(id).forEach(u => essai(u.fam.marr, 'm')); essai(p.death, 'd'); childrenOf(id).forEach(c => essai(P[c].birth, 'e')); return CHEZ[id] = r;
  }
  const eraDe = id => EST[id] ? ERAS.findIndex(e => EST[id] >= e.a && EST[id] <= e.b) : -1;
  // Tous les évènements de toute la famille, pour « Toute la famille »
  function tousLesSites() {
    if (sites) return sites; sites = []; const vu = new Set(), add = (id, e, c) => { const l = lieu(e); if (!l || !P[id] || vu.has(id + l.k)) return; vu.add(id + l.k); sites.push({ id, l, c }); };
    IDS.forEach(id => { add(id, P[id].birth, 'n'); }); Object.values(F).forEach(f => { if (f.marr) [f.h, f.w].forEach(x => x && add(x, f.marr, 'm')); }); IDS.forEach(id => { add(id, P[id].death, 'd'); }); return sites;
  }
  let ANCE = new Map();
  const gens = i => { const L = mode === 'tous' ? IDS : [...ANCE.keys()]; return i < 0 ? L : L.filter(id => eraDe(id) === i); };
  const points = i => { const S = new Set(gens(i)); return mode === 'tous' ? tousLesSites().filter(s => S.has(s.id)) : [...S].map(id => { const c = chez(id); return c && { id, ...c }; }).filter(Boolean); };
  // D'où venaient leurs parents, quand ce n'était pas au même endroit
  const venus = i => gens(i).flatMap(id => { const b = chez(id); return !b ? [] : parentsOf(id).filter(q => q && P[q] && (mode === 'tous' || ANCE.has(q))).map(q => ({ id, a: chez(q), b: b.l })).filter(o => o.a && o.a.l !== o.b && km(o.a.l.ll, o.b.ll) >= 12).map(o => ({ ...o, a: o.a.l })); });
  const duLieu = n => /^Le /.test(n) ? 'du ' + n.slice(3) : /^Les /.test(n) ? 'des ' + n.slice(4) : VOWEL.test(n) ? 'd’' + n : 'de ' + n, auLieu = n => /^Le /.test(n) ? 'au ' + n.slice(3) : /^Les /.test(n) ? 'aux ' + n.slice(4) : 'à ' + n;
  const moiMeme = () => qui === viewer();
  const mot = (n, ids) => mode === 'tous' ? plural(n, 'personne') : ids && ids.includes(qui) ? (n === 1 ? firstName(P[qui]) : plural(n - 1, 'ancêtre')) : plural(n, 'ancêtre');

  // ---------- Le fond ----------
  function preparer() {
    if (paths) return; const ring = (p, r) => { let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; const m = merc(clamp(y / FOND.k, -84, 84), x / FOND.k); i ? p.lineTo(m[0], -m[1]) : p.moveTo(m[0], -m[1]); } };
    const terre = new Path2D(), deps = new Path2D(), eaux = new Path2D(), pays = [];
    FOND.pays.forEach(([n, rs]) => { let best = null; rs.forEach(r => { ring(terre, r); terre.closePath(); let x = 0, y = 0, a = [9e9, 9e9, -9e9, -9e9]; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; } const s = (a[2] - a[0]) * (a[3] - a[1]); if (!best || s > best.s) best = { s, ll: [(a[1] + a[3]) / 2 / FOND.k, (a[0] + a[2]) / 2 / FOND.k], w: (a[2] - a[0]) / FOND.k / 360 }; }); if (n !== 'France') pays.push({ n, xy: merc(...(n === 'Royaume-Uni' ? [52.6, -1.3] : best.ll)), w: best.w }); });
    FOND.deps.forEach(r => { ring(deps, r); deps.closePath(); }); FOND.fleuves.forEach(r => ring(eaux, r)); paths = { terre, deps, eaux, pays, grain: null };
    const n = document.createElement('canvas'); n.width = n.height = 220; const c = n.getContext('2d'); let g = 7; const r = () => (g = g * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { c.fillStyle = r() < .5 ? 'rgba(70,45,15,.5)' : 'rgba(255,250,230,.6)'; const s = r() < .04 ? 3 : 1; c.fillRect(r() * 220, r() * 220, s, s); } paths.grain = n;
  }
  const sx = p => (p[0] - V.x) * V.s + W / 2, sy = p => H / 2 - (p[1] - V.y) * V.s;
  const cle = () => ep < 0 ? 'internet' : ERAS[ep].k, an = () => ep < 0 ? 2020 : Math.min(2020, ERAS[ep].a + (ERAS[ep].k === 'revolution' ? 1 : 0));
  const touche = (a, b, m = 0) => a[0] - m < b[0] + b[2] && a[0] + a[2] + m > b[0] && a[1] - m < b[1] + b[3] && a[1] + a[3] + m > b[1];
  function dessiner() {
    raf = 0; if (!W) return; const c = cx, s = V.s, T = CSTYLE[cle()];
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 1; c.fillStyle = T.mer; c.fillRect(0, 0, W, H);
    c.save(); c.translate(W / 2 - V.x * s, H / 2 + V.y * s); c.scale(s, s); c.lineJoin = c.lineCap = 'round';
    if (!vol) [22, 13, 6].forEach((w, i) => { c.strokeStyle = T.cote[2 - i]; c.lineWidth = w / s; c.stroke(paths.terre); });
    c.fillStyle = T.terre; c.fill(paths.terre, 'evenodd');
    if (T.dep && s > 4500) { c.strokeStyle = T.dep; c.lineWidth = 1 / s; c.stroke(paths.deps); }
    c.strokeStyle = T.trait; c.lineWidth = (T.noms === 'prov' ? .8 : 1.1) / s; c.stroke(paths.terre);
    if (s > 2500) { c.strokeStyle = T.eau; c.lineWidth = 2.2 / s; c.stroke(paths.eaux); } c.restore();
    if (T.routes && s > 9000) { const vi = Object.fromEntries(REPERES.villes.map(v => [v[0], merc(v[1], v[2])])), tr = () => { c.beginPath(); REPERES.routes.forEach(r => r.forEach((v, i) => { const q = vi[v]; i ? c.lineTo(sx(q), sy(q)) : c.moveTo(sx(q), sy(q)); })); c.stroke(); }; c.save(); c.globalAlpha = .55; if (T.routes[3]) { c.strokeStyle = '#b9853f'; c.lineWidth = T.routes[1] + 2; tr(); } c.setLineDash(T.routes[2] || []); c.strokeStyle = T.routes[0]; c.lineWidth = T.routes[1]; tr(); c.restore(); }
    if (T.grain) { c.save(); c.globalAlpha = T.grain; c.fillStyle = c.createPattern(paths.grain, 'repeat'); c.fillRect(0, 0, W, H); c.restore(); }
    if (!vol) noms(c, T); fleches(c, T); ronds(c, T);
  }
  const redraw = () => { if (!raf) raf = requestAnimationFrame(dessiner); };
  const PX = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 18;
  // Noms des villes et des provinces : seulement là où ils ne gênent rien
  function noms(c, T) {
    const pris = etiq.map(e => e.b).concat(G.map(g => [g.x - g.r, g.y - g.r, 2 * g.r, 2 * g.r]), hud()), y = an(), k = PX();
    const poser = (t, x, yy, f, col, a, centre, esp) => { c.font = f; c.letterSpacing = esp || '0px'; const h = 20 * k, w = c.measureText(t).width, b = [centre ? x - w / 2 : x, yy - h / 2, w, h]; if (b[0] < 6 || b[0] + w > W - 6 || b[1] < 6 || b[1] + h > H - 6 || pris.some(o => touche(b, o, 5))) return false; pris.push(b); c.globalAlpha = .9; c.lineWidth = 4; c.strokeStyle = T.terre; c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineJoin = 'round'; c.strokeText(t, b[0], yy); c.globalAlpha = a; c.fillStyle = col; c.fillText(t, b[0], yy); return true; };
    deps.forEach(g => { const f = `700 ${16 * k}px Atkinson, sans-serif`; c.font = f; const w = c.measureText(g.n0).width; [[g.x + 12, g.y], [g.x - 12 - w, g.y], [g.x - w / 2, g.y + 20], [g.x - w / 2, g.y - 20]].some(q => poser(g.n0, q[0], q[1], f, T.encre, 1)); });
    if (V.s > 9000) REPERES.villes.slice(0, V.s > 40000 ? 99 : 5).forEach(v => { const q = merc(v[1], v[2]), x = sx(q), yy = sy(q); if (x < 0 || yy < 0 || x > W || yy > H || G.concat(deps).some(g => g.n0 === v[0])) return; if (pris.some(o => touche([x - 4, yy - 4, 8, 8], o))) return; if (poser(v[0], x + 9, yy, `600 ${15 * k}px Atkinson, sans-serif`, T.encre, .9)) { c.globalAlpha = 1; c.fillStyle = T.encre; c.fillRect(x - 3.5, yy - 3.5, 7, 7); } });
    if (V.s > (T.noms === 'dep' ? 75000 : 26000)) REPERES[T.noms].forEach(r => { if (r[4] === 1861 && y < 1861) return; const q = merc(r[1], r[2]); poser(r[3] && y >= r[4] ? r[3] : r[0], sx(q), sy(q), `italic ${16 * k}px "Young Serif", serif`, T.encre, .62, true, T.noms === 'prov' ? '2px' : '.5px'); });
    paths.pays.forEach(p => { if (p.w * V.s < 90) return; const L = REPERES.pays[p.n], t = L ? (L.filter(a => y >= a[1]).pop() || [''])[0] : p.n; if (t) poser(t, sx(p.xy), sy(p.xy), `italic ${17 * k}px "Young Serif", serif`, T.encre, .62, true, '1.5px'); });
    c.globalAlpha = 1; c.letterSpacing = '0px'; if (T.rose && W > 900) rose(c, 74, H - bas() - 70, T.encre);
  }
  function rose(c, x, y, col) { c.save(); c.translate(x, y); c.globalAlpha = .6; for (let i = 0; i < 16; i++) { const l = i % 4 ? i % 2 ? 16 : 28 : 44; c.save(); c.rotate(i * Math.PI / 8); c.fillStyle = col; c.beginPath(); c.moveTo(0, -l); c.lineTo(5, -6); c.lineTo(0, 0); c.fill(); c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -l); c.lineTo(-5, -6); c.lineTo(0, 0); c.stroke(); c.restore(); } c.fillStyle = col; c.font = '17px "Young Serif", serif'; c.textAlign = 'center'; c.fillText('N', 0, -48); c.restore(); }

  // ---------- Ronds et flèches ----------
  // Les lieux voisins à l'écran sont réunis ; ils se séparent quand on s'approche
  function regrouper() {
    const by = {}; Q.forEach(q => { (by[q.l.k] = by[q.l.k] || { l: q.l, q: [] }).q.push(q); }); const R = SMALL() ? 74 : 104; G = [];
    Object.values(by).sort((a, b) => b.q.length - a.q.length).forEach(o => { const x = sx(o.l.xy), y = sy(o.l.xy), g = G.find(g => Math.hypot(g.x - x, g.y - y) < R && km(g.l.ll, o.l.ll) < 260); if (g) { g.q.push(...o.q); g.lieux.push(o.l); } else G.push({ l: o.l, x, y, q: o.q.slice(), lieux: [o.l] }); });
    G.forEach(g => { g.ids = [...new Set(g.q.map(q => q.id))]; g.n = g.ids.length; g.n0 = g.l.n; }); G.sort((a, b) => b.n - a.n); placer();
    const de = {}; G.forEach(g => g.lieux.forEach(l => { de[l.k] = g; })); const L = {}; deps = [];
    venus(ep).forEach(({ id, a, b }) => { const gb = de[b.k]; if (!gb) return; let ga = de[a.k]; if (!ga) { const x = sx(a.xy), y = sy(a.xy), pres = o => Math.hypot(o.x - x, o.y - y) < R * .8 && km(o.l.ll, a.ll) < 260; ga = G.find(pres) || deps.find(pres); if (!ga) deps.push(ga = { l: a, x, y, n0: a.n, q: [], ids: [], n: 0, lieux: [a] }); } if (ga === gb) return; const k = ga.l.k + '>' + gb.l.k, o = L[k] = L[k] || { a: ga.l, b: gb.l, n: 0, ids: [] }; o.n++; o.ids.push(id); });
    liens = Object.values(L).map(o => ({ ...o, km: km(o.a.ll, o.b.ll) })).sort((a, b) => b.n - a.n).slice(0, SMALL() ? 6 : 10); deps = deps.filter(d => liens.some(l => l.a === d.l)); placer();
  }
  function placer() { deps.forEach(g => { g.x = sx(g.l.xy); g.y = sy(g.l.xy); g.r = 6; }); G.forEach(g => { g.x = sx(g.l.xy); g.y = sy(g.l.xy); g.r = (SMALL() ? 23 : 29) + Math.min(SMALL() ? 9 : 15, Math.sqrt(g.n) * .9); }); }
  function ronds(c, T) {
    placer();
    deps.forEach(g => { c.fillStyle = '#fff'; c.strokeStyle = T.fleche; c.lineWidth = 3; c.beginPath(); c.arc(g.x, g.y, 6, 0, 7); c.fill(); c.stroke(); });
    if (vol || calque.classList.contains('cache')) G.forEach(g => { c.fillStyle = T.fleche; c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(g.x, g.y, g.r * .5, 0, 7); c.fill(); c.stroke(); });
  }
  function fleches(c, T) {
    if (vol || jeu) return; const av = REDUCED ? 1 : clamp((performance.now() - t0) / 1500, 0, 1), e = ease(av); let nv = 0;
    liens.forEach(l => {
      let a = [sx(l.a.xy), sy(l.a.xy)], b = [sx(l.b.xy), sy(l.b.xy)]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 44) return; const g = G.find(g => g.l === l.b), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, m = [(a[0] + b[0]) / 2 + nx * d * .18, (a[1] + b[1]) / 2 + ny * d * .18];
      const fin = 1 - ((g ? g.r : 8) + 7) / d, pt = t => [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * m[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * m[1] + t * t * b[1]], u = fin * e, w = 3 + Math.min(4, Math.sqrt(l.n) - 1);
      [['rgba(255,255,255,.85)', w + 4], [T.fleche, w]].forEach(([col, lw]) => { c.strokeStyle = c.fillStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 28; i++) { const q = pt(u * i / 28); i ? c.lineTo(...q) : c.moveTo(...q); } c.stroke(); const z = pt(u), y = pt(Math.max(0, u - 14 / d)), an = Math.atan2(z[1] - y[1], z[0] - y[0]), h = lw + 9; c.beginPath(); c.moveTo(z[0] + Math.cos(an) * 5, z[1] + Math.sin(an) * 5); c.lineTo(z[0] + Math.cos(an + 2.5) * h, z[1] + Math.sin(an + 2.5) * h); c.lineTo(z[0] + Math.cos(an - 2.5) * h, z[1] + Math.sin(an - 2.5) * h); c.closePath(); c.fill(); });
      if (ep >= 0 && nv < 4 && d > 120) { const q = pt(av < 1 ? u : fin * .5), bb = [q[0] - 17, q[1] - 17, 34, 34]; if (q[0] > 20 && q[1] > 20 && q[0] < W - 20 && q[1] < H - 20 && !etiq.some(o => touche(bb, o.b))) { nv++; c.fillStyle = '#fff'; c.strokeStyle = T.fleche; c.lineWidth = 2.5; c.beginPath(); c.arc(q[0], q[1], 17, 0, 7); c.fill(); c.stroke(); c.save(); c.translate(q[0] - 12, q[1] - 12); c.lineWidth = 2; c.stroke(new Path2D(VEHICULE[vehicule(ep, l.km)])); c.restore(); } }
    }); if (av < 1) redraw();
  }

  // ---------- Des visages sur la carte ----------
  const interet = id => (photoOf(P[id]) ? 6 : 0) + (P[id].anec.length ? 3 : 0) + (mode === 'tous' ? 0 : Math.max(0, 8 - (ANCE.get(id) || 0)) / 2) + (PORTRAIT.sorte(id) === 'silhouette' ? -2 : 0);
  const svg = (d, cls) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), q = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls); q.setAttribute('d', d); s.append(q); return s; };
  function etiqueter() {
    calque.textContent = ''; etiq = []; if (!W) return; const pris = hud(), T = CSTYLE[cle()], petit = SMALL(), Z = zone(); calque.style.setProperty('--f', T.fleche); let L = G.filter(dedans); if (jeu) L = L.filter(g => jeu.choix.includes(g.l)); else L = L.slice(0, petit ? 7 : 12);
    L.forEach(g => pris.push([g.x - g.r, g.y - g.r, 2 * g.r, 2 * g.r]));
    if (!jeu) G.concat(deps).filter(g => !dedans(g)).slice(0, petit ? 2 : 4).forEach(g => {
      const b = el('button', 'ml loin', null, { type: 'button', 'aria-label': 'Aller voir ' + g.n0 }), v = el('i', null, '➜', { 'aria-hidden': 'true' }), tete = g.ids.slice().sort((a, b) => interet(b) - interet(a))[0]; b.append(v); if (tete) b.append(medal(P[tete])); b.append(el('b', null, g.n0)); b.addEventListener('click', () => approcher(g)); calque.append(b);
      const w = b.offsetWidth, h = b.offsetHeight, X = (Z[0] + Z[2]) / 2, Y = (Z[1] + Z[3]) / 2, dx = g.x - X, dy = g.y - Y, k = Math.min(Math.abs(((dx > 0 ? W - 10 - w / 2 : 10 + w / 2) - X) / (dx || 1)), Math.abs(((dy > 0 ? Z[3] + 24 - h / 2 : 10 + h / 2) - Y) / (dy || 1))); let x = X + dx * k - w / 2, y = Y + dy * k - h / 2; v.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`; const cote = Math.abs(dx) * (Z[3] - Z[1]) > Math.abs(dy) * (Z[2] - Z[0]);
      for (let i = 0; i < 60 && pris.some(o => touche([x, y, w, h], o, 4)); i++) { const s = (i % 2 ? 1 : -1) * (i + 1) * 10; if (cote) y = clamp(y + s, 8, H - h - 8); else x = clamp(x + s, 8, W - w - 8); }
      if (pris.some(o => touche([x, y, w, h], o))) { b.remove(); return; } b.style.transform = `translate(${x}px,${y}px)`; pris.push([x, y, w, h]); etiq.push({ b: [x, y, w, h] });
    });
    L.forEach((g, i) => {
      const b = el('button', 'mv', null, { type: 'button', 'aria-label': jeu ? g.n0 : g.n0 + ', ' + mot(g.n, g.ids) }), f = el('span', 'mv-f'), n = el('b', 'mv-n', g.n0); b.style.cssText = `left:${g.x}px;top:${g.y}px;--t:${2 * g.r}px;--i:${i}`;
      if (jeu) f.append(el('span', 'mv-q', '?')); else { const tete = ep >= 0 && g.ids.includes(qui) && eraDe(qui) === ep ? qui : g.ids.slice().sort((a, b) => interet(b) - interet(a))[0]; f.append(medal(P[tete])); if (g.n > 1) b.append(el('em', 'mv-c', g.n.toLocaleString('fr-FR'))); }
      b.prepend(f); b.append(n); b.addEventListener('click', () => jeu ? repondre(g, b) : (arreter(), ouvrirLieu(g))); calque.append(b); g.el = b; etiq.push({ g, b: [g.x - g.r, g.y - g.r, 2 * g.r, 2 * g.r] });
      const w = n.offsetWidth, h = n.offsetHeight, ok = [[-w / 2, g.r + 9], [-w / 2, -g.r - h - 3], [g.r + 5, -h / 2], [-g.r - w - 5, -h / 2], [g.r * .5, g.r + 1], [-w - g.r * .5, g.r + 1]].find(q => { const o = [g.x + q[0], g.y + q[1], w, h]; return o[0] > 4 && o[0] + w < W - 4 && o[1] > 4 && !pris.some((a, j) => touche(o, a, 1)); });
      if (ok) { n.style.transform = `translate(${ok[0]}px,${ok[1]}px)`; const o = [g.x + ok[0], g.y + ok[1], w, h]; pris.push(o); etiq.push({ b: o }); } else if (jeu) n.style.transform = `translate(${-w / 2}px,${g.r + 3}px)`; else n.classList.add('tu');
    });
    // Petits décors de l'époque : ils vivent doucement, et s'effacent s'ils gênent
    DECOR[cle()].forEach(([k, la, lo], i) => { const q = merc(la, lo), x = sx(q), y = sy(q), s = petit ? 48 : 78, o = [x - s / 2, y - s / 2, s, s]; if (V.s < 14000 || V.s > 160000 || x < s || x > W - s || y < s || y > H - s || pris.some(a => touche(o, a, 8))) return; pris.push(o); etiq.push({ b: o }); const d = svg(DESSIN[k], 'dec ' + k); d.style.cssText = `left:${o[0]}px;top:${o[1]}px;width:${s}px;height:${s}px;color:${T.encre};--d:${-i * 1.3}s`; calque.append(d); });
  }
  function image(g, seul) { if (!VI) VI = villagesEnImages().filter(m => m.ll); return VI.find(m => (seul ? [g.l] : g.lieux).some(l => km(l.ll, m.ll) < 5)); }
  let attente = 0;
  const poser = () => { clearTimeout(attente); attente = 0; vol = false; regrouper(); etiqueter(); dessiner(); calque.classList.remove('cache'); };
  const bouger = () => { vol = false; calque.classList.add('cache'); etiq = []; redraw(); clearTimeout(attente); attente = setTimeout(poser, 220); };

  // ---------- Déplacements ----------
  function cadrer(L) { // un cadre qui montre l'essentiel ; ce qui est très loin reste au bord
    if (!L.length) L = [[46.5, -1.5], [50.5, 4]].map(ll => ({ ll, n: 1 })); const tot = L.reduce((a, o) => a + o.n, 0), pr = L.filter(o => PRES(o.ll)), np = pr.reduce((a, o) => a + o.n, 0); if (np >= tot * .34) L = pr; else { const g = L.slice().sort((a, b) => b.n - a.n)[0]; L = L.filter(o => km(o.ll, g.ll) < 700); }
    const n = L.reduce((a, o) => a + o.n, 0); if (n > 60) [0, 1].forEach(k => { let c = 0; const S = L.slice().sort((a, b) => a.ll[k] - b.ll[k]), g = S.filter(o => { c += o.n; return c > n * .02 && c - o.n < n * .98; }); if (g.length) L = g; }); // quelques lieux isolés ne rapetissent pas toute la carte
    let a = Math.min(...L.map(o => o.ll[0])), b = Math.max(...L.map(o => o.ll[0])), c = Math.min(...L.map(o => o.ll[1])), d = Math.max(...L.map(o => o.ll[1])); const pl = PRES([(a + b) / 2, (c + d) / 2]), la = Math.max(0, (pl ? .9 : a > 0 ? 6 : 1.5) - (b - a)) / 2, lo = Math.max(0, (pl ? 1.4 : a > 0 ? 8 : 2.5) - (d - c)) / 2; const A = merc(a - la, c - lo), B = merc(b + la, d + lo), Z = zone(), w = Math.max(120, Z[2] - Z[0] - (SMALL() ? 20 : 80)), h = Math.max(120, Z[3] - Z[1] - 50);
    const s = Math.min(w / (B[0] - A[0]), h / (B[1] - A[1])); return { x: (A[0] + B[0]) / 2 - ((Z[0] + Z[2]) / 2 - W / 2) / s, y: (A[1] + B[1]) / 2 + ((Z[1] + Z[3]) / 2 - H / 2) / s, s };
  }
  const cadreDe = (q, i) => { const by = {}; if (i != null) q = q.concat(venus(i).map(o => ({ l: o.a }))); q.forEach(o => { (by[o.l.k] = by[o.l.k] || { ll: o.l.ll, n: 0 }).n++; }); return cadrer(Object.values(by)); };
  function voler(t, ms = 1200) {
    cancelAnimationFrame(fly); clearTimeout(attente); calque.classList.add('cache'); etiq = [];
    const a = { ...V }, d0 = performance.now(), loin = Math.hypot(t.x - a.x, t.y - a.y) * Math.min(a.s, t.s) / W; if (REDUCED || (loin < .02 && Math.abs(Math.log(a.s / t.s)) < .05)) { V = t; t0 = performance.now(); poser(); return Promise.resolve(); }
    vol = true; const creux = Math.min(1.6, loin * .35);
    return new Promise(ok => { const pas = n => { const k = clamp((n - d0) / ms, 0, 1), e = ease(k), l0 = Math.log(a.s), l1 = Math.log(t.s), z = Math.abs(l1 - l0) < 1e-6 ? e : clamp((1 / a.s - 1 / Math.exp(lerp(l0, l1, e))) / (1 / a.s - 1 / t.s), 0, 1); V = { x: lerp(a.x, t.x, z), y: lerp(a.y, t.y, z), s: Math.exp(lerp(l0, l1, e) - creux * Math.sin(Math.PI * k)) }; if (k < 1) { dessiner(); fly = requestAnimationFrame(pas); } else { V = t; t0 = performance.now(); poser(); ok(); } }; fly = requestAnimationFrame(pas); });
  }
  const borne = () => { V.s = clamp(V.s, 700, 400000); V.x = clamp(V.x, -.5, .5); V.y = clamp(V.y, -.35, .4); };
  function zoom(k, x = W / 2, y = H / 2) { const mx = (x - W / 2) / V.s + V.x, my = V.y - (y - H / 2) / V.s; V.s *= k; borne(); V.x = mx - (x - W / 2) / V.s; V.y = my + (y - H / 2) / V.s; bouger(); }
  const approcher = g => { arreter(); return voler(cadreDe(g.q.length ? g.q : [{ l: g.l }])).then(() => { const n = G.find(o => o.lieux.includes(g.l)); if (n) ouvrirLieu(n); }); };

  // ---------- Panneau ----------
  const fermer = () => { if (panneau.hidden) return; panneau.hidden = true; boite.classList.remove('ouvert'); sel = null; };
  const ouvrir1 = () => { panneau.textContent = ''; panneau.append(btn('Fermer', 'quiet mp-x', fermer)); panneau.hidden = false; boite.classList.add('ouvert'); panneau.scrollTop = 0; };
  // Des visages plutôt qu'une liste : on touche quelqu'un pour lire son histoire
  function visages(q, dire) {
    const l = el('div', 'mvis'), m = btn('Voir les autres', '', () => suite()); let n = 0; const suite = () => { q.slice(n, n + 12).forEach(o => { const p = P[o.id], b = el('button', null, null, { type: 'button', 'data-person': o.id }); b.append(medal(p, 'lg'), el('b', null, shortName(p)), el('small', null, dire(o))); l.append(b); }); n += 12; m.hidden = n >= q.length; }; suite(); return [l, m];
  }
  const relDe = id => { const r = relation(id, qui); return r && !r.self && r.t ? (moiMeme() ? (r.fem && !VOWEL.test(r.t) ? 'ta ' : 'ton ') + r.t : r.t) : r && r.self && moiMeme() ? 'toi' : ''; };
  function ouvrirLieu(g) {
    ouvrir1(); sel = g.l; const q = [...new Map(g.q.map(o => [o.id, o])).values()].sort((a, b) => interet(b.id) - interet(a.id)), h = el('h2', null, g.n0, { tabindex: '-1' }), im = image(g);
    panneau.append(h, el('p', 'lead', cap(mot(g.n, g.ids)) + (g.lieux.length > 1 ? ', ici et aux alentours' : ''))); if (im) panneau.append(imageCard(im)); if (g.lieux.some(l => l.n !== g.n0)) panneau.append(btn('Voir les villages autour', '', () => { fermer(); approcher(g); }));
    panneau.append(...visages(q, o => cap(relDe(o.id)) || years(P[o.id]))); h.focus({ preventScroll: true });
  }
  function histoire() {
    arreter(); ouvrir1(); const e = ERAS[ep], h = el('h2', null, e ? e.n : mode === 'tous' ? 'Toute la famille' : 'Tout le chemin', { tabindex: '-1' }), sait = new Set(Q.map(q => q.id)), sans = gens(ep).filter(id => !sait.has(id)).length; panneau.append(h); if (e) panneau.append(el('p', 'lead', VOYAGE[e.k]));
    const gr = liens.filter(l => l.km > 25).slice(0, 3); if (gr.length && e) { const u = el('ul', 'mdep'); gr.forEach(l => { const li = el('li'); li.append(svg(VEHICULE[vehicule(ep, l.km)]), el('span', null, `${cap(duLieu(l.a.n))} ${auLieu(l.b.n)}`), el('b', null, Math.round(l.km / 10) * 10 + NB + 'km')); u.append(li); }); panneau.append(el('h3', null, 'Les plus longs déplacements'), u); }
    const q = [...new Map(Q.map(o => [o.id, o])).values()].sort((a, b) => interet(b.id) - interet(a.id)); if (q.length) panneau.append(el('h3', null, 'Qui vivait alors' + NB + '?'), ...visages(q, o => o.l.n)); if (sans) panneau.append(el('p', null, `Pour ${sans === 1 ? 'une autre personne' : sans.toLocaleString('fr-FR') + ' autres personnes'}, le lieu n’est pas encore connu.`)); h.focus({ preventScroll: true });
  }

  // ---------- Époques ----------
  const eres = () => ERAS.map((e, i) => i).filter(i => points(i).length);
  function choisir(i, ms) {
    fermer(); ep = i; Q = points(i); const e = ERAS[i], n = gens(i), S = eres(), k = S.indexOf(i); titre.textContent = '';
    titre.append(el('b', null, e ? e.n : mode === 'tous' ? 'Toute la famille' : moiMeme() ? 'Le chemin de ta famille' : 'Le chemin de la famille'), el('span', null, (e ? cap(e.d) + ', ' : '') + mot(n.length, n)));
    $$('.mapf button', boite).forEach(b => b.setAttribute('aria-pressed', +b.dataset.e === i)); const b = $(`.mapf [data-e="${i}"]`, boite); $('.pion', boite).style.left = b.offsetLeft + b.offsetWidth / 2 + 'px';
    $('.mprec', boite).disabled = i < 0; $('.msuiv', boite).disabled = k === S.length - 1;
    return voler(cadreDe(Q, i < 0 ? null : i), ms);
  }
  const pas = d => { arreter(); const S = [-1, ...eres()], k = S.indexOf(ep) + d; if (S[k] != null) choisir(S[k]); };
  const LIRE = 'M8 5v14l11-7z', PAUSE = 'M7 5h4v14H7zM13 5h4v14h-4z', bouton = () => { lecture.textContent = ''; lecture.append(svg(joue ? PAUSE : LIRE)); lecture.setAttribute('aria-label', joue ? 'Arrêter le voyage' : 'Lancer le voyage dans le temps'); };
  function arreter() { if (!joue) return; clearTimeout(joue); joue = 0; bouton(); }
  function lancer() { const S = eres(); let i = ep < 0 || S.indexOf(ep) === S.length - 1 ? 0 : S.indexOf(ep) + 1; const un = () => { if (VIEW !== 'carte' || !cv.isConnected) { joue = 0; return; } if (i >= S.length) { joue = 0; bouton(); choisir(-1); return; } choisir(S[i++]); joue = setTimeout(un, 5200); }; joue = 1; un(); bouton(); }
  function peuplerFrise() {
    const add = (i, n, t, actif) => { const b = el('button', null, null, { type: 'button', 'data-e': i, 'aria-pressed': 'false', 'aria-label': t, title: t }); b.append(el('i'), el('span', null, n)); b.disabled = !actif; b.addEventListener('click', () => { arreter(); choisir(i); }); frise.append(b); };
    add(-1, 'Tout', 'Toutes les époques', true); ERAS.forEach((e, i) => add(i, i ? String(e.a) : '1600', e.n + ', ' + e.d, points(i).length)); const p = el('span', 'pion', null, { 'aria-hidden': 'true' }); p.append(mode === 'tous' ? svg('M4 11l8-7 8 7v9h-5v-6H9v6H4z') : medal(P[qui])); frise.append(p);
  }

  // ---------- Le jeu : où est né cet ancêtre ? ----------
  function jouer() {
    arreter(); fermer(); if (mode === 'tous') { mode = 'moi'; enter(null, true); return; }
    choisir(-1, 700).then(() => {
      const L = G.filter(dedans), ok = id => { const c = chez(id); return ANCE.get(id) > 0 && EST[id] < 1930 && c && c.c === 'n' && L.some(g => g.lieux.includes(c.l)); }, par = L.map(g => g.ids.filter(ok).sort((a, b) => interet(b) + Math.random() * 7 - interet(a) - Math.random() * 7)).filter(a => a.length), qs = [];
      if (L.length < 2 || !par.length) { toast('Il n’y a pas encore assez de lieux connus pour jouer.'); return; } while (qs.length < 5 && par.some(a => a.length)) par.forEach(a => { if (a.length && qs.length < 5) qs.push(a.shift()); });
      jeu = { qs: qs.sort(() => Math.random() - .5), i: 0, bon: 0, L, choix: [] }; boite.classList.add('enjeu'); question();
    });
  }
  const carteJeu = (...n) => { const c = $('.mjeu', boite); c.textContent = ''; c.append(...n); c.hidden = false; };
  function question() {
    const id = jeu.qs[jeu.i], p = P[id], juste = jeu.L.find(g => g.lieux.includes(chez(id).l)), t = el('div'), rel = relDe(id); jeu.juste = juste.l; jeu.fini = false; jeu.choix = [juste, ...jeu.L.filter(g => g !== juste).slice(0, 7).sort(() => Math.random() - .5).slice(0, 3)].map(g => g.l);
    t.append(el('small', null, `Question ${jeu.i + 1} sur ${jeu.qs.length}`), el('b', null, `Où est né${E(p)} ${shortName(p)}${NB}?`), el('span', null, [cap(rel), 'vers ' + Math.round(EST[id] / 10) * 10].filter(Boolean).join(', '))); carteJeu(medal(p, 'lg'), t, btn('Quitter', 'quiet', finir)); etiqueter(); dessiner();
  }
  function repondre(g, b) {
    if (jeu.fini) return; jeu.fini = true; const id = jeu.qs[jeu.i], p = P[id], bon = g.l === jeu.juste, l = chez(id).l, v = G.find(o => o.l === jeu.juste); if (bon) jeu.bon++; b.classList.add(bon ? 'bon' : 'non'); if (v && v.el) { v.el.classList.add('bon'); $('.mv-f', v.el).replaceChildren(medal(p)); }
    const t = el('div'), der = jeu.i === jeu.qs.length - 1; t.append(el('b', null, bon ? 'Bravo' + NB + '!' : 'Pas tout à fait'), el('span', null, `${firstName(p)} est né${E(p)} ${auLieu(l.n)}${p.birth.y ? ' en ' + p.birth.y : ''}.`)); const s = btn(der ? 'Voir mon score' : 'Suivant', 'main', () => { jeu.i++; der ? score() : question(); }); carteJeu(medal(p, 'lg'), t, s); s.focus({ preventScroll: true }); $('.mjeu', boite).setAttribute('data-r', bon ? 'bon' : 'non');
  }
  function score() { const n = jeu.qs.length, t = el('div'); t.append(el('b', null, `${jeu.bon} bonne${jeu.bon > 1 ? 's' : ''} réponse${jeu.bon > 1 ? 's' : ''} sur ${n}`), el('span', 'etoiles', '★'.repeat(jeu.bon) + '☆'.repeat(n - jeu.bon), { 'aria-hidden': 'true' })); carteJeu(t, btn('Rejouer', 'main', () => { finir(); jouer(); }), btn('Revenir à la carte', 'quiet', finir)); }
  function finir() { jeu = null; boite.classList.remove('enjeu'); $('.mjeu', boite).hidden = true; etiqueter(); dessiner(); }

  // ---------- Plein écran ----------
  function plein(oui) {
    if (!boite || oui === pleinEcran) return; pleinEcran = oui; boite.classList.toggle('plein', oui); document.body.classList.toggle('fixe', oui); const b = $('.mplein', boite); b.lastChild.textContent = oui ? 'Réduire' : 'Plein écran'; b.setAttribute('aria-pressed', oui);
    const d = document.documentElement; try { const r = oui ? d.requestFullscreen && d.requestFullscreen() : document.fullscreenElement && document.exitFullscreen(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* la carte remplit quand même la fenêtre */ }
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) plein(false); });
  addEventListener('keydown', e => { if (e.key !== 'Escape' || VIEW !== 'carte' || !$('#box').hidden || $('dialog[open]')) return; if (!panneau.hidden) fermer(); else if (jeu) finir(); else plein(false); });
  function toucher(x, y) { const g = G.filter(g => Math.hypot(g.x - x, g.y - y) < g.r + 12).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (jeu) return; if (g) { arreter(); ouvrirLieu(g); } else fermer(); }
  function taille() { const r = boite.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; }

  function enter(arg, puisJeu) {
    preparer(); plein(false); jeu = null; arg = arg && decodeURIComponent(arg); const lieuVoulu = arg && !P[arg] ? arg : null; if (arg && P[arg]) { qui = arg; mode = 'moi'; } else if (lieuVoulu) mode = 'tous'; if (!qui || !P[qui]) qui = viewer() || D.root;
    clearTimeout(joue); joue = 0; ANCE = ancestorsDist(qui); const v = $('#v-carte'); v.textContent = ''; v.append(el('h1', 'cache-vue', 'La carte de la famille'));
    boite = el('div', 'map mapx'); cv = el('canvas', null, null, { tabindex: '0', role: 'img', 'aria-label': 'Carte des lieux de la famille. Chaque lieu est aussi un bouton.' }); cx = cv.getContext('2d'); calque = el('div', 'mapl');
    const b = el('button', 'mqui hud', null, { type: 'button' }), t = el('span'); if (mode === 'tous') { t.append(el('b', null, 'Toute la famille')); } else { t.append(el('small', null, 'Les ancêtres de'), el('b', null, shortName(P[qui]))); b.append(medal(P[qui])); } b.append(t, el('em', null, 'Changer'));
    b.addEventListener('click', () => { const tous = btn('Toute la famille', 'main', () => { mode = 'tous'; garder(() => enter()); }); choisirPersonne('De qui suivre la famille' + NB + '?', 'Prénom ou nom', id => countAnc(id) > 0, id => { qui = id; mode = 'moi'; setAddress('#carte/' + id, 'replaceState'); garder(() => enter()); }, mode === 'tous' ? null : tous); });
    const garder = f => { const o = pleinEcran; f(); if (o) plein(true); }, z = el('div', 'mapz hud'), ic = (d, n, f) => { const k = el('button', null, null, { type: 'button', 'aria-label': n, title: n }); k.append(svg(d)); k.addEventListener('click', f); return k; }, pl = ic('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', 'Plein écran', () => plein(!pleinEcran)); pl.className = 'mplein'; pl.removeAttribute('aria-label'); pl.append(el('span', null, 'Plein écran'));
    z.append(pl, ic('M12 5v14M5 12h14', 'Agrandir', () => voler({ ...V, s: Math.min(400000, V.s * 1.9) }, 350)), ic('M5 12h14', 'Réduire', () => voler({ ...V, s: Math.max(700, V.s / 1.9) }, 350)), ic('M12 3v4M12 17v4M3 12h4M17 12h4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'Recentrer', () => voler(cadreDe(Q, ep < 0 ? null : ep), 600)));
    const bb = el('div', 'mapb hud'), haut = el('div', 'mb-h'); titre = el('button', 'mapt', null, { type: 'button', 'aria-live': 'polite', title: 'En savoir plus' }); titre.addEventListener('click', histoire); const pr = ic('M15 5l-7 7 7 7', 'Époque précédente', () => pas(-1)), su = ic('M9 5l7 7-7 7', 'Époque suivante', () => pas(1)); pr.className = 'mprec'; su.className = 'msuiv';
    lecture = el('button', 'mlire', null, { type: 'button' }); lecture.addEventListener('click', () => joue ? arreter() : lancer()); bouton(); haut.append(pr, titre, su); frise = el('div', 'mapf', null, { role: 'group', 'aria-label': 'Choisir une époque' }); bb.append(lecture, haut, btn('Jouer', 'mj', jouer), frise);
    panneau = el('aside', 'mapp', null, { 'aria-label': 'Détails' }); panneau.hidden = true; const mj = el('div', 'mjeu hud', null, { role: 'status' }); mj.hidden = true; boite.append(cv, calque, b, z, bb, mj, panneau); v.append(boite);
    const w = el('div', 'wrap mapwrap'), d = el('details', 'ctx maplist'), ul = el('div', 'jobs'), cpt = {}; d.append(el('summary', null, 'La liste de tous les lieux')); tousLesSites().forEach(s => { (cpt[s.l.k] = cpt[s.l.k] || { l: s.l, n: 0 }).n++; }); Object.values(cpt).sort((a, b) => b.n - a.n).forEach(o => ul.append(btn(o.l.n + ' (' + o.n + ')', 'tag', () => go('carte', encodeURIComponent(o.l.n))))); d.append(ul); w.append(d); v.append(w); peuplerFrise();
    requestAnimationFrame(() => { taille(); if (!W) return; if (V.s < 10000) V = { ...cadreDe(points(-1)), s: 9000 }; choisir(-1, lieuVoulu ? 1 : 1500).then(() => { if (puisJeu) return jouer(); if (!lieuVoulu) return; const o = Object.values(cpt).map(o => o.l).find(l => l.n === court(lieuVoulu)); if (o) approcher({ l: o, q: [{ l: o }] }); }); });
    new ResizeObserver(() => { if (!boite.isConnected || !W) return; const a = W, h = H; taille(); if (!W || (a === W && h === H)) return; const q = $(`.mapf [data-e="${ep}"]`, boite); if (q) $('.pion', boite).style.left = q.offsetLeft + q.offsetWidth / 2 + 'px'; if (Math.abs(a - W) + Math.abs(h - H) > 90) voler(cadreDe(Q, ep < 0 ? null : ep), 500); else bouger(); }).observe(boite);
    gestes(cv, { pan: (dx, dy) => { cancelAnimationFrame(fly); arreter(); V.x -= dx / V.s; V.y += dy / V.s; borne(); bouger(); }, zoom: (k, x, y) => { cancelAnimationFrame(fly); arreter(); zoom(k, x, y); }, tap: toucher, moving: x => { cv.style.cursor = x ? 'grabbing' : 'grab'; } });
  }
  return { enter, sortir: () => { if (boite) { plein(false); arreter(); } } };
})();
ENTER.carte = arg => CARTE.enter(arg);
