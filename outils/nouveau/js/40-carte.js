// ===================== La carte : le chemin de la famille =====================
// On choisit quelqu'un, puis une époque : la carte montre où vivaient ses ancêtres et d'où ils venaient.
const CARTE = (() => {
  const merc = (la, lo) => [lo / 360, Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) / (2 * Math.PI)];
  const km = (a, b) => { const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos((a[0] + b[0]) / 2 * r), y = (b[0] - a[0]) * r; return Math.hypot(x, y) * 6371; };
  const PRES = l => l[0] > 42 && l[0] < 54 && l[1] > -6 && l[1] < 9.5;
  let paths = null, cv, cx, W = 0, H = 0, dpr = 1, V = { x: 0, y: .1, s: 9000 }, raf = 0, fly = 0, vol = false;
  let qui = null, mode = 'moi', ep = -1, sel = null, Q = [], G = [], deps = [], liens = [], etiq = [], t0 = 0, joue = 0, sites = null, VI = null;
  let calque, panneau, frise, titre, boite;

  // ---------- Les lieux ----------
  const LIEU = {}, court = n => n.replace(/ \d+e(r)? arrondissement$/i, '');
  const lieu = e => { if (!e || !e.ll) return null; const n = court(e.c || place1(e.place)), k = n + '|' + e.ll.map(v => v.toFixed(1)); return LIEU[k] || (LIEU[k] = { k, n, ll: e.ll, xy: merc(...e.ll) }); };
  // Où quelqu'un a vécu : sa naissance d'abord, sinon son mariage, son décès, ou la naissance d'un enfant
  const CHEZ = {};
  function chez(id) {
    if (id in CHEZ) return CHEZ[id]; const p = P[id]; let r = null; const essai = (e, c) => { if (r) return; const l = lieu(e); if (l) r = { l, c }; };
    essai(p.birth, 'n'); unionsOf(id).forEach(u => essai(u.fam.marr, 'm')); essai(p.death, 'd'); childrenOf(id).forEach(c => essai(P[c].birth, 'e')); return CHEZ[id] = r;
  }
  const COMMENT = { n: p => 'né' + E(p) + ' ici', m: p => 'marié' + E(p) + ' ici', d: p => 'mort' + E(p) + ' ici', e: () => 'a eu un enfant ici' };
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
    const pris = etiq.map(e => e.b).concat(G.map(g => [g.x - g.r, g.y - g.r, 2 * g.r, 2 * g.r]), [[0, 0, titre.offsetWidth + 26, titre.offsetHeight + 24], [W - 86, 0, 86, 130]]), y = an(), k = PX();
    const poser = (t, x, yy, f, col, a, centre, esp) => { c.font = f; c.letterSpacing = esp || '0px'; const h = 20 * k, w = c.measureText(t).width, b = [centre ? x - w / 2 : x, yy - h / 2, w, h]; if (b[0] < 6 || b[0] + w > W - 6 || b[1] < 6 || b[1] + h > H - 6 || pris.some(o => touche(b, o, 5))) return false; pris.push(b); c.globalAlpha = .9; c.lineWidth = 4; c.strokeStyle = T.terre; c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineJoin = 'round'; c.strokeText(t, b[0], yy); c.globalAlpha = a; c.fillStyle = col; c.fillText(t, b[0], yy); return true; };
    deps.forEach(g => { const f = `700 ${16 * k}px Atkinson, sans-serif`; c.font = f; const w = c.measureText(g.n0).width; [[g.x + 12, g.y], [g.x - 12 - w, g.y], [g.x - w / 2, g.y + 20], [g.x - w / 2, g.y - 20]].some(q => poser(g.n0, q[0], q[1], f, T.encre, 1)); });
    if (V.s > 9000) REPERES.villes.slice(0, V.s > 40000 ? 99 : 5).forEach(v => { const q = merc(v[1], v[2]), x = sx(q), yy = sy(q); if (x < 0 || yy < 0 || x > W || yy > H || G.concat(deps).some(g => g.n0 === v[0])) return; if (pris.some(o => touche([x - 4, yy - 4, 8, 8], o))) return; if (poser(v[0], x + 9, yy, `600 ${15 * k}px Atkinson, sans-serif`, T.encre, .9)) { c.globalAlpha = 1; c.fillStyle = T.encre; c.fillRect(x - 3.5, yy - 3.5, 7, 7); } });
    if (V.s > 26000) REPERES[T.noms].forEach(r => { if (r[4] === 1861 && y < 1861) return; const q = merc(r[1], r[2]); poser(r[3] && y >= r[4] ? r[3] : r[0], sx(q), sy(q), `italic ${16 * k}px "Young Serif", serif`, T.encre, .62, true, T.noms === 'prov' ? '2px' : '.5px'); });
    paths.pays.forEach(p => { if (p.w * V.s < 90) return; const L = REPERES.pays[p.n], t = L ? (L.filter(a => y >= a[1]).pop() || [''])[0] : p.n; if (t) poser(t, sx(p.xy), sy(p.xy), `italic ${17 * k}px "Young Serif", serif`, T.encre, .62, true, '1.5px'); });
    c.globalAlpha = 1; c.letterSpacing = '0px'; if (T.rose && W > 700) rose(c, 70, H - 76, T.encre);
  }
  function rose(c, x, y, col) { c.save(); c.translate(x, y); c.globalAlpha = .6; for (let i = 0; i < 16; i++) { const l = i % 4 ? i % 2 ? 16 : 28 : 44; c.save(); c.rotate(i * Math.PI / 8); c.fillStyle = col; c.beginPath(); c.moveTo(0, -l); c.lineTo(5, -6); c.lineTo(0, 0); c.fill(); c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -l); c.lineTo(-5, -6); c.lineTo(0, 0); c.stroke(); c.restore(); } c.fillStyle = col; c.font = '17px "Young Serif", serif'; c.textAlign = 'center'; c.fillText('N', 0, -48); c.restore(); }

  // ---------- Ronds et flèches ----------
  // Les lieux voisins à l'écran sont réunis ; ils se séparent quand on s'approche
  function regrouper() {
    const by = {}; Q.forEach(q => { (by[q.l.k] = by[q.l.k] || { l: q.l, q: [] }).q.push(q); }); const R = SMALL() ? 54 : 66; G = [];
    Object.values(by).sort((a, b) => b.q.length - a.q.length).forEach(o => { const x = sx(o.l.xy), y = sy(o.l.xy), g = G.find(g => Math.hypot(g.x - x, g.y - y) < R && km(g.l.ll, o.l.ll) < 260); if (g) { g.q.push(...o.q); g.lieux.push(o.l); } else G.push({ l: o.l, x, y, q: o.q.slice(), lieux: [o.l] }); });
    G.forEach(g => { g.ids = [...new Set(g.q.map(q => q.id))]; g.n = g.ids.length; g.n0 = g.l.n; }); G.sort((a, b) => b.n - a.n); placer();
    const de = {}; G.forEach(g => g.lieux.forEach(l => { de[l.k] = g; })); const L = {}; deps = [];
    venus(ep).forEach(({ id, a, b }) => { const gb = de[b.k]; if (!gb) return; let ga = de[a.k]; if (!ga) { const x = sx(a.xy), y = sy(a.xy), pres = o => Math.hypot(o.x - x, o.y - y) < R * .8 && km(o.l.ll, a.ll) < 260; ga = G.find(pres) || deps.find(pres); if (!ga) deps.push(ga = { l: a, x, y, n0: a.n, q: [], ids: [], n: 0, lieux: [a] }); } if (ga === gb) return; const k = ga.l.k + '>' + gb.l.k, o = L[k] = L[k] || { a: ga.l, b: gb.l, n: 0, ids: [] }; o.n++; o.ids.push(id); });
    liens = Object.values(L).map(o => ({ ...o, km: km(o.a.ll, o.b.ll) })).sort((a, b) => b.n - a.n).slice(0, SMALL() ? 6 : 10); deps = deps.filter(d => liens.some(l => l.a === d.l)); placer();
  }
  function placer() { deps.forEach(g => { g.x = sx(g.l.xy); g.y = sy(g.l.xy); g.r = 6; }); G.forEach(g => { g.x = sx(g.l.xy); g.y = sy(g.l.xy); g.r = 9 + Math.min(17, Math.sqrt(g.n) * 1.9); }); }
  function ronds(c, T) {
    placer(); etiq.forEach(e => { if (!e.g || vol) return; const b = e.b, x = clamp(e.g.x, b[0], b[0] + b[2]), y = clamp(e.g.y, b[1], b[1] + b[3]); c.strokeStyle = '#12261f'; c.lineWidth = 2; c.beginPath(); c.moveTo(e.g.x, e.g.y); c.lineTo(x, y); c.stroke(); });
    deps.forEach(g => { c.fillStyle = '#fff'; c.strokeStyle = T.fleche; c.lineWidth = 3; c.beginPath(); c.arc(g.x, g.y, 6, 0, 7); c.fill(); c.stroke(); });
    G.slice().reverse().forEach(g => { if (g.x < -30 || g.y < -30 || g.x > W + 30 || g.y > H + 30) return; c.fillStyle = sel && g.lieux.includes(sel) ? '#8a3f05' : T.fleche; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(g.x, g.y, g.r, 0, 7); c.fill(); c.stroke(); if (g.r > 12) { c.fillStyle = '#fff'; c.font = '700 15px Atkinson, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(g.n, g.x, g.y + 1); } });
  }
  function fleches(c, T) {
    if (vol) return; const av = REDUCED ? 1 : clamp((performance.now() - t0) / 1500, 0, 1), e = ease(av); let nv = 0;
    liens.forEach(l => {
      let a = [sx(l.a.xy), sy(l.a.xy)], b = [sx(l.b.xy), sy(l.b.xy)]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 44) return; const g = G.find(g => g.l === l.b), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, m = [(a[0] + b[0]) / 2 + nx * d * .18, (a[1] + b[1]) / 2 + ny * d * .18];
      const fin = 1 - ((g ? g.r : 8) + 7) / d, pt = t => [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * m[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * m[1] + t * t * b[1]], u = fin * e, w = 3 + Math.min(4, Math.sqrt(l.n) - 1);
      [['rgba(255,255,255,.85)', w + 4], [T.fleche, w]].forEach(([col, lw]) => { c.strokeStyle = c.fillStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 28; i++) { const q = pt(u * i / 28); i ? c.lineTo(...q) : c.moveTo(...q); } c.stroke(); const z = pt(u), y = pt(Math.max(0, u - 14 / d)), an = Math.atan2(z[1] - y[1], z[0] - y[0]), h = lw + 9; c.beginPath(); c.moveTo(z[0] + Math.cos(an) * 5, z[1] + Math.sin(an) * 5); c.lineTo(z[0] + Math.cos(an + 2.5) * h, z[1] + Math.sin(an + 2.5) * h); c.lineTo(z[0] + Math.cos(an - 2.5) * h, z[1] + Math.sin(an - 2.5) * h); c.closePath(); c.fill(); });
      if (ep >= 0 && nv < 4 && d > 120) { const q = pt(av < 1 ? u : fin * .5), bb = [q[0] - 17, q[1] - 17, 34, 34]; if (q[0] > 20 && q[1] > 20 && q[0] < W - 20 && q[1] < H - 20 && !etiq.some(o => touche(bb, o.b))) { nv++; c.fillStyle = '#fff'; c.strokeStyle = T.fleche; c.lineWidth = 2.5; c.beginPath(); c.arc(q[0], q[1], 17, 0, 7); c.fill(); c.stroke(); c.save(); c.translate(q[0] - 12, q[1] - 12); c.lineWidth = 2; c.stroke(new Path2D(VEHICULE[vehicule(ep, l.km)])); c.restore(); } }
    }); if (av < 1) redraw();
  }

  // ---------- Grandes étiquettes ----------
  function etiqueter() {
    calque.textContent = ''; etiq = []; if (!W) return; const petit = SMALL(), pris = [[0, 0, titre.offsetWidth + 24, titre.offsetHeight + 22], [W - 84, 0, 84, 128], [W - 150, H - 74, 150, 74]]; G.forEach(g => { if (g.x > 0 && g.x < W && g.y > 0 && g.y < H) pris.push([g.x - g.r - 2, g.y - g.r - 2, 2 * g.r + 4, 2 * g.r + 4]); });
    const nouv = (g, loin) => {
      const b = el('button', 'ml' + (loin ? ' loin' : ''), null, { type: 'button' }), t = el('span'); if (loin) { const v = el('i', null, '➜', { 'aria-hidden': 'true' }); b.append(v); b.v = v; }
      const im = !loin && !petit && (ep < 0 || ep >= 5) && image(g, true); if (im) { const i = el('img', null, null, { alt: '' }); ouvrir(im.th).then(u => { i.src = u; }, () => i.remove()); b.append(i); }
      t.append(el('b', null, g.n0), el('small', null, g.n ? mot(g.n, g.ids) : 'Point de départ')); b.append(t); b.addEventListener('click', () => loin ? approcher(g) : ouvrirLieu(g)); calque.append(b); return b;
    };
    // Les lieux hors du cadre : une étiquette au bord, qui montre la direction
    G.concat(deps).filter(g => g.x < 0 || g.x > W || g.y < 0 || g.y > H).slice(0, petit ? 2 : 4).forEach(g => {
      const b = nouv(g, true), w = b.offsetWidth, h = b.offsetHeight, dx = g.x - W / 2, dy = g.y - H / 2, k = Math.min((W / 2 - w / 2 - 10) / (Math.abs(dx) || 1), (H / 2 - h / 2 - 10) / (Math.abs(dy) || 1)); let x = W / 2 + dx * k - w / 2, y = H / 2 + dy * k - h / 2; b.v.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
      for (let i = 0; i < 40 && pris.some(o => touche([x, y, w, h], o, 4)); i++) { const s = (i % 2 ? 1 : -1) * (i + 1) * 12; if (Math.abs(dx) * H > Math.abs(dy) * W) y = clamp(y + s, 8, H - h - 8); else x = clamp(x + s, 8, W - w - 8); }
      if (pris.some(o => touche([x, y, w, h], o))) { b.remove(); return; } b.style.transform = `translate(${x}px,${y}px)`; pris.push([x, y, w, h]); etiq.push({ b: [x, y, w, h] });
    });
    G.filter(g => g.x >= 0 && g.x <= W && g.y >= 0 && g.y <= H).filter((g, i) => i < 5 || g.n > 2).slice(0, petit ? 6 : 8).forEach(g => {
      const b = nouv(g), w = b.offsetWidth, h = b.offsetHeight; let ok = null;
      for (const d of [8, 30, 60, 95]) { for (const [u, v] of [[1, 0], [-1, 0], [0, -1], [0, 1], [.8, -.8], [-.8, -.8], [.8, .8], [-.8, .8]]) { const x = g.x + u * (g.r + d) + (u > .1 ? 0 : u < -.1 ? -w : -w / 2), y = g.y + v * (g.r + d) + (v > .1 ? 0 : v < -.1 ? -h : -h / 2), q = [x, y, w, h]; if (x < 8 || y < 8 || x + w > W - 8 || y + h > H - 8 || pris.some(o => touche(q, o, 5))) continue; ok = q; break; } if (ok) break; }
      if (!ok) { b.remove(); return; } b.style.transform = `translate(${ok[0]}px,${ok[1]}px)`; pris.push(ok); etiq.push({ g, b: ok });
    });
  }
  function image(g, seul) { if (!VI) VI = villagesEnImages().filter(m => m.ll); return VI.find(m => (seul ? [g.l] : g.lieux).some(l => km(l.ll, m.ll) < 5)); }
  let attente = 0;
  const poser = () => { clearTimeout(attente); attente = 0; vol = false; regrouper(); etiqueter(); dessiner(); calque.classList.remove('cache'); };
  const bouger = () => { vol = false; calque.classList.add('cache'); etiq = []; redraw(); clearTimeout(attente); attente = setTimeout(poser, 220); };

  // ---------- Déplacements ----------
  function cadrer(L) { // un cadre qui montre l'essentiel ; ce qui est très loin reste au bord
    if (!L.length) L = [[46.5, -1.5], [50.5, 4]].map(ll => ({ ll, n: 1 })); const tot = L.reduce((a, o) => a + o.n, 0), pr = L.filter(o => PRES(o.ll)), np = pr.reduce((a, o) => a + o.n, 0); if (np >= tot * .34) L = pr; else { const g = L.slice().sort((a, b) => b.n - a.n)[0]; L = L.filter(o => km(o.ll, g.ll) < 700); }
    const n = L.reduce((a, o) => a + o.n, 0); if (n > 60) [0, 1].forEach(k => { let c = 0; const S = L.slice().sort((a, b) => a.ll[k] - b.ll[k]), g = S.filter(o => { c += o.n; return c > n * .02 && c - o.n < n * .98; }); if (g.length) L = g; }); // quelques lieux isolés ne rapetissent pas toute la carte
    let a = Math.min(...L.map(o => o.ll[0])), b = Math.max(...L.map(o => o.ll[0])), c = Math.min(...L.map(o => o.ll[1])), d = Math.max(...L.map(o => o.ll[1])); const pl = PRES([(a + b) / 2, (c + d) / 2]), la = Math.max(0, (pl ? .9 : a > 0 ? 6 : 1.5) - (b - a)) / 2, lo = Math.max(0, (pl ? 1.4 : a > 0 ? 8 : 2.5) - (d - c)) / 2; const A = merc(a - la, c - lo), Z = merc(b + la, d + lo), mx = SMALL() ? 60 : 150;
    return { x: (A[0] + Z[0]) / 2, y: (A[1] + Z[1]) / 2, s: Math.min((W - 2 * mx) / (Z[0] - A[0]), (H - 170) / (Z[1] - A[1])) };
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
  const vers = () => { if (!SMALL()) { panneau.scrollTop = 0; return; } const y = panneau.getBoundingClientRect().top; if (y > innerHeight * .6) scrollBy({ top: y - innerHeight * .45, behavior: REDUCED ? 'auto' : 'smooth' }); };
  function liste(q, dire) {
    const l = el('div', 'fam'), m = btn('Voir la suite', '', () => suite()); let n = 0; const suite = () => { q.slice(n, n + 8).forEach(o => l.append(card(o.id, dire(o)))); n += 8; m.hidden = n >= q.length; }; suite(); return [l, m];
  }
  const lien = o => cap([mode === 'tous' ? '' : o.id === qui && !moiMeme() ? '' : relDe(o.id), COMMENT[o.c](P[o.id])].filter(Boolean).join(', '));
  const relDe = id => { const r = relation(id, qui); return r && !r.self && r.t ? (moiMeme() ? (r.fem && !VOWEL.test(r.t) ? 'ta ' : 'ton ') + r.t : r.t) : r && r.self && moiMeme() ? 'toi' : ''; };
  function ouvrirLieu(g) {
    sel = g.l; panneau.textContent = ''; const q = [...new Map(g.q.map(o => [o.id, o])).values()].sort((a, b) => (EST[a.id] || 9999) - (EST[b.id] || 9999)), ys = q.map(o => EST[o.id]).filter(Boolean), h = el('h2', null, g.n0, { tabindex: '-1' });
    panneau.append(btn('Retour', 'quiet', () => { sel = null; resumer(); redraw(); }), h, el('p', 'lead', cap(mot(g.n, g.ids)) + (g.lieux.length > 1 ? ', ici et aux alentours' : '') + (ys.length > 1 && ys[0] !== ys[ys.length - 1] ? `. Naissances de ${ys[0]} à ${ys[ys.length - 1]}.` : ys.length ? `. Naissance vers ${ys[0]}.` : '.')));
    if (g.lieux.some(l => l.n !== g.n0)) panneau.append(el('p', null, 'Autour : ' + [...new Set(g.lieux.map(l => l.n))].filter(n => n !== g.n0).slice(0, 6).join(', ') + '.'), btn('Voir de plus près', '', () => approcher(g)));
    const im = image(g); if (im) panneau.append(imageCard(im)); panneau.append(...liste(q, lien)); redraw(); vers(); h.focus({ preventScroll: true });
  }
  function resumer() {
    sel = null; panneau.textContent = ''; const T = gens(ep).filter(id => mode === 'tous' || id !== qui), e = ERAS[ep], sait = new Set(Q.map(q => q.id)), sans = T.filter(id => !sait.has(id)).length, nom = firstName(P[qui]), h = el('h2', null, e ? e.n : mode === 'tous' ? 'Toute la famille' : 'Tout le chemin');
    const de = mode === 'tous' ? 'personnes de la famille' : moiMeme() ? 'de tes ancêtres' : 'des ancêtres de ' + nom; panneau.append(h); if (e) panneau.append(el('p', 'mdate', cap(e.d)));
    const top = G.slice(0, 3), ou = top.map(g => g.n0), phr = [];
    if (T.length) phr.push(e ? (T.length === 1 ? (mode === 'tous' ? 'Une seule personne de la famille est née' : `Un seul ${de.replace('des', 'des')} est né`) : `${T.length.toLocaleString('fr-FR')} ${de} sont né${mode === 'tous' ? 'e' : ''}s`) + ' à cette époque.' : `On connaît ${T.length.toLocaleString('fr-FR')} ${de.replace(/^des ancêtres/, 'ancêtres')}.`);
    if (!T.length && e && ANCE.has(qui) && mode !== 'tous') phr.push(moiMeme() ? 'C’est ton époque.' : 'C’est l’époque de ' + nom + '.');
    if (ou.length && T.length) { const o = ou.map(duLieu); phr.push(`${T.length > 1 ? 'On les trouve surtout' : 'C’était'} autour ${o.length > 1 ? o.slice(0, -1).join(', ') + ' et ' + o[o.length - 1] : o[0]}.`); } if (sans) phr.push(`Pour ${sans === 1 ? 'une personne' : sans.toLocaleString('fr-FR') + ' autres'}, le lieu n’est pas encore connu.`); panneau.append(el('p', 'lead', phr.join(' ')));
    const nav = el('div', 'acts'), S = eres(), i = S.indexOf(ep); if (ep < 0) { if (S.length) nav.append(btn(joue ? 'Arrêter' : 'Suivre le chemin', 'main', () => joue ? arreter() : lancer())); } else { if (i > 0) nav.append(btn('Avant', '', () => { arreter(); choisir(S[i - 1]); })); if (i < S.length - 1) nav.append(btn('Époque suivante', 'main', () => { arreter(); choisir(S[i + 1]); })); else nav.append(btn('Revoir tout le chemin', 'main', () => { arreter(); choisir(-1); })); if (joue) nav.append(btn('Arrêter', 'quiet', arreter)); } panneau.append(nav);
    if (!e) { const L = el('div', 'mfil'); S.forEach(i => { const by = {}; points(i).forEach(q => { by[q.l.n] = (by[q.l.n] || 0) + 1; }); const o = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]), b = el('button', null, null, { type: 'button' }); b.append(el('small', null, ERAS[i].n), el('b', null, o.join(' et '))); b.addEventListener('click', () => { arreter(); choisir(i); }); L.append(b); }); panneau.append(el('h3', null, 'Époque par époque'), L); }
    const gr = liens.filter(l => l.km > 25).slice(0, 3); if (gr.length && e) { const u = el('ul', 'mdep'); gr.forEach(l => u.append(el('li', null, `${cap(duLieu(l.a.n))} ${auLieu(l.b.n)}, ${Math.round(l.km / 10) * 10} km`))); panneau.append(el('h3', null, 'Les grands déplacements'), u); }
    if (e) panneau.append(el('h3', null, 'Comment voyageait-on' + NB + '?'), el('p', null, VOYAGE[e.k]));
    if (e && Q.length) { const s = id => (photoOf(P[id]) ? 6 : 0) + (P[id].anec.length ? 3 : 0) + (mode === 'tous' ? 0 : Math.max(0, 6 - (ANCE.get(id) || 0)) / 2), q = [...new Map(Q.map(o => [o.id, o])).values()].sort((a, b) => s(b.id) - s(a.id)); panneau.append(el('h3', null, 'Qui vivait alors' + NB + '?'), ...liste(q, o => cap([mode === 'tous' ? '' : relDe(o.id), o.l.n].filter(Boolean).join(', ')))); }
    panneau.scrollTop = 0;
  }

  // ---------- Époques ----------
  const eres = () => ERAS.map((e, i) => i).filter(i => points(i).length);
  function choisir(i, ms) {
    ep = i; sel = null; Q = points(i); const e = ERAS[i]; titre.textContent = ''; titre.append(el('b', null, e ? e.n : mode === 'tous' ? 'Toute la famille' : 'Tout le chemin'), el('span', null, e ? cap(e.d) : 'Toutes les époques'));
    $$('button', frise).forEach(b => { const on = +b.dataset.e === i; b.setAttribute('aria-pressed', on); if (on) frise.scrollTo({ left: b.offsetLeft - frise.clientWidth / 2 + b.offsetWidth / 2, behavior: REDUCED ? 'auto' : 'smooth' }); });
    return voler(cadreDe(Q, i < 0 ? null : i), ms).then(() => { if (cv.isConnected && ep === i) resumer(); });
  }
  function arreter() { if (!joue) return; clearTimeout(joue); joue = 0; if (!sel) resumer(); }
  function lancer() { const S = eres(); let i = 0; const pas = () => { if (VIEW !== 'carte' || !cv.isConnected) { joue = 0; return; } if (i >= S.length) { joue = 0; choisir(-1); return; } choisir(S[i++]); joue = setTimeout(pas, 6500); }; joue = 1; pas(); }
  function peuplerFrise() {
    frise.textContent = ''; const add = (i, n, d, c) => { const b = el('button', null, null, { type: 'button', 'data-e': i, 'aria-pressed': 'false' }); b.append(el('b', null, n), el('span', null, d)); if (c != null) { b.append(el('small', null, c ? mot(c, gens(i)) : 'personne')); b.disabled = !c; } b.addEventListener('click', () => { arreter(); choisir(i); }); frise.append(b); };
    add(-1, mode === 'tous' ? 'Tout voir' : 'Tout le chemin', 'Toutes les époques'); ERAS.forEach((e, i) => add(i, e.n, e.d, points(i).length ? gens(i).length : 0));
  }
  function toucher(x, y) { const g = G.filter(g => Math.hypot(g.x - x, g.y - y) < g.r + 12).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (g) { arreter(); ouvrirLieu(g); } }
  function taille() { const r = boite.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; }

  function enter(arg) {
    preparer(); arg = arg && decodeURIComponent(arg); const lieuVoulu = arg && !P[arg] ? arg : null; if (arg && P[arg]) { qui = arg; mode = 'moi'; } else if (lieuVoulu) mode = 'tous'; if (!qui || !P[qui]) qui = viewer() || D.root;
    clearTimeout(joue); joue = 0; ANCE = ancestorsDist(qui); const v = $('#v-carte'); v.textContent = ''; const w = el('div', 'wrap mapwrap'), tete = el('div', 'maph'); w.append(tete); tete.append(el('h1', null, mode === 'tous' ? 'La carte de la famille' : moiMeme() ? 'Le chemin de ta famille' : 'Le chemin de la famille'));
    const bar = el('div', 'mapbar'), seg = el('div', 'seg', null, { role: 'group', 'aria-label': 'Que montrer' }); [['moi', 'Les ancêtres d’une personne'], ['tous', 'Toute la famille']].forEach(([k, t]) => { const b = el('button', null, t, { type: 'button', 'aria-pressed': mode === k }); b.addEventListener('click', () => { mode = k; enter(); }); seg.append(b); });
    bar.append(seg); if (mode === 'moi') { const b = el('button', 'mqui', null, { type: 'button' }), t = el('span'); t.append(el('small', null, 'Les ancêtres de'), el('b', null, shortName(P[qui]))); b.append(medal(P[qui]), t, el('em', null, 'Changer')); b.addEventListener('click', () => choisirPersonne('De qui veux-tu suivre la famille' + NB + '?', 'Prénom ou nom', id => (countAnc(id) > 0), id => { qui = id; setAddress('#carte/' + id, 'replaceState'); enter(); })); bar.append(b); } tete.append(bar);
    const gr = el('div', 'mapg'); boite = el('div', 'map'); cv = el('canvas', null, null, { tabindex: '0', role: 'img', 'aria-label': 'Carte des lieux de la famille. Les lieux sont aussi des boutons, et le texte à côté dit la même chose.' }); cx = cv.getContext('2d'); calque = el('div', 'mapl'); titre = el('div', 'mapt'); panneau = el('aside', 'mapp', null, { 'aria-live': 'polite' }); frise = el('div', 'mapf', null, { role: 'group', 'aria-label': 'Choisir une époque' });
    const z = el('div', 'mapz glass'); z.append(btn('+', '', () => voler({ ...V, s: Math.min(400000, V.s * 1.9) }, 350)), btn('−', '', () => voler({ ...V, s: Math.max(700, V.s / 1.9) }, 350))); z.firstChild.setAttribute('aria-label', 'Agrandir'); z.lastChild.setAttribute('aria-label', 'Réduire');
    const re = btn('Recentrer', 'quiet mapr', () => voler(cadreDe(Q, ep < 0 ? null : ep), 600)); boite.append(cv, calque, titre, z, re); gr.append(boite, frise, panneau); w.append(gr);
    const im = villagesEnImages(); if (im.length) { w.append(el('h2', 'vieh', 'Nos villages en images')); const g = el('div', 'docs big'); im.forEach(m => g.append(imageCard(m))); w.append(g); }
    const d = el('details', 'ctx maplist'); d.append(el('summary', null, 'La liste de tous les lieux')); const ul = el('div', 'jobs'); const cpt = {}; tousLesSites().forEach(s => { (cpt[s.l.k] = cpt[s.l.k] || { l: s.l, n: 0 }).n++; }); Object.values(cpt).sort((a, b) => b.n - a.n).forEach(o => ul.append(btn(o.l.n + ' (' + o.n + ')', 'tag', () => { go('carte', encodeURIComponent(o.l.n)); }))); d.append(ul); w.append(d); v.append(w);
    peuplerFrise();
    requestAnimationFrame(() => { taille(); if (!W) return; if (V.s < 10000) V = { ...cadreDe(points(-1)), s: 9000 }; choisir(-1, lieuVoulu ? 1 : 1500).then(() => { if (!lieuVoulu) return; const o = Object.values(cpt).map(o => o.l).find(l => l.n === court(lieuVoulu)); if (o) approcher({ l: o, q: [{ l: o }] }); }); });
    new ResizeObserver(() => { if (boite.isConnected && W) { const a = W; taille(); if (Math.abs(a - W) > 1) V.s *= W / a; bouger(); } }).observe(boite);
    gestes(cv, { pan: (dx, dy) => { cancelAnimationFrame(fly); arreter(); V.x -= dx / V.s; V.y += dy / V.s; borne(); bouger(); }, zoom: (k, x, y) => { cancelAnimationFrame(fly); arreter(); zoom(k, x, y); }, tap: toucher, moving: x => { cv.style.cursor = x ? 'grabbing' : 'grab'; } });
  }
  return { enter };
})();
ENTER.carte = arg => CARTE.enter(arg);
