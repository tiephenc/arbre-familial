// ===================== Un portrait pour chacun =====================
// Vraie photo quand on l'a. Sinon un portrait imaginé, dessiné ici même : époque, âge, métier, région, et des traits
// hérités des parents. Rien n'est stocké : une personne ajoutée demain dans l'arbre aura le sien toute seule.
// Personne proche de nous (née après PROCHE), sexe ou époque inconnus : simple silhouette, on n'invente pas de visage.
const PORTRAIT = (() => {
  const PROCHE = 1930, W = 400, H = 500, TAU = Math.PI * 2;
  const sorte = id => { const p = P[id]; return photoOf(p) ? 'photo' : !p.sex || !/[MF]/.test(p.sex) || !EST[id] || EST[id] > PROCHE ? 'silhouette' : 'imagine'; };

  // ---------- Traits : chacun tient de son père ou de sa mère, avec un peu de hasard toujours identique ----------
  const GENES = {}, TRAITS = ['cheveux', 'yeux', 'nez', 'machoire', 'bouche', 'sourcil', 'largeur', 'ecart'];
  function genes(id, prof = 0) {
    if (GENES[id]) return GENES[id]; const r = rnd(hash('traits' + id)); for (let i = 0; i < 4; i++) r();
    const pa = prof < 30 ? parentsOf(id).filter(x => x && P[x]).map(x => genes(x, prof + 1)) : [], g = {};
    TRAITS.forEach(t => { const neuf = r(), q = r(); g[t] = pa.length ? clamp(pa[Math.floor(q * pa.length)][t] * .75 + neuf * .25, 0, 1) : neuf; });
    return GENES[id] = g;
  }
  // Lieu d'origine : le sien, sinon celui de ses parents, puis de ses enfants. Sert au teint et au costume.
  const LIEU = {};
  const llDe = id => { const b = P[id].birth; return b && b.ll ? b.ll : null; };
  function racines(id, prof = 0) { // latitude moyenne des ancêtres les plus lointains dont on connaît le lieu
    if (LIEU[id]) return LIEU[id]; const pa = parentsOf(id).filter(x => x && P[x]); let l = null;
    if (prof < 30) { const up = pa.map(x => racines(x, prof + 1)).filter(Boolean); if (up.length) l = up.length === 2 || !llDe(id) ? up.reduce((a, b) => [a[0] + b[0] / up.length, a[1] + b[1] / up.length], [0, 0]) : [(up[0][0] + llDe(id)[0]) / 2, (up[0][1] + llDe(id)[1]) / 2]; }
    l = l || llDe(id); if (l) LIEU[id] = l; return l;
  }
  const enfantLieu = id => { const q = [id], vu = new Set(q); while (q.length && vu.size < 60) { const x = q.shift(), l = racines(x); if (l) return l; childrenOf(x).concat(unionsOf(x).map(u => u.sp), siblingsOf(x).map(s => s.id)).forEach(y => { if (y && P[y] && !vu.has(y)) { vu.add(y); q.push(y); } }); } return [47, 0]; };

  const mix = (a, b, t) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(clamp(lerp(v, B[i], t), 0, 255)).toString(16).padStart(2, '0')).join(''); };
  const fonce = (c, t) => mix(c, '#1a0f0a', t), clair = (c, t) => mix(c, '#fff6e6', t), choix = (L, v) => L[Math.min(L.length - 1, Math.floor(v * L.length))];
  const CHEVEUX = ['#2a1c14', '#3a2518', '#4c3120', '#5e3d25', '#6f4a2b', '#8a5f35', '#a97c46', '#7c3d1e'], YEUX = ['#3d2616', '#53361f', '#6b4a28', '#6a6a3a', '#4f6e58', '#4d7088', '#6a8ba3'];

  // Signalement lu dans un document (fiche militaire) : il l'emporte sur le hasard
  function signalement(p) {
    const t = (p.notes || []).concat(p.anec || []).join(' ').toLowerCase(), o = {}; if (!/yeux|cheveux/.test(t)) return o;
    const c = /cheveux[^.;,]{0,20}?(châtain clair|châtain|brun|noir|blond|roux|gris)/.exec(t) || /(?:sourcils|cheveux et sourcils)[^.;,]{0,12}?(châtain|brun|noir|blond|roux)/.exec(t), y = /yeux[^.;,]{0,12}?(bleu|gris|brun|marron|noir|vert|châtain|roux)/.exec(t);
    if (c) o.cheveux = { 'châtain clair': '#7d5630', 'châtain': '#5e3d25', brun: '#3a2518', noir: '#1f1612', blond: '#a97c46', roux: '#8a441f', gris: '#8d867d' }[c[1]];
    if (y) o.yeux = { bleu: '#5f86a6', gris: '#76858c', brun: '#53361f', marron: '#53361f', noir: '#2c1c12', vert: '#4f6e58', 'châtain': '#6b4a28', roux: '#7a5226' }[y[1]];
    if (/nez (fort|gros|large)/.test(t)) o.nez = .95; if (/visage (rond|plein)/.test(t)) o.machoire = .9; if (/visage ovale/.test(t)) o.machoire = .4; if (/visage (long|allongé)/.test(t)) o.machoire = .1; o.lu = !!(c || y); return o;
  }

  function fiche(id) {
    const p = P[id], g = genes(id), r = rnd(hash('pose' + id)); for (let i = 0; i < 5; i++) r(); const ne = EST[id], s = signalement(p);
    const vie = p.death && p.death.y && p.birth && p.birth.y ? p.death.y - p.birth.y : null, tir = 26 + Math.floor(r() * 34);
    const age = vie != null ? Math.max(1, Math.min(vie, tir)) : childrenOf(id).length || unionsOf(id).length ? Math.max(24, tir) : tir, fin = p.death && p.death.y, an = fin && ne + age > fin ? fin - 1 : ne + age;
    const lieu = racines(id) || enfantLieu(id), lat = Math.abs(lieu[0]), chaud = clamp((46 - lat) / 34, 0, 1); // 0 : nord de l'Europe, 1 : tropiques
    const zone = lat < 24 ? 'iles' : lieu[0] < 38 ? 'maghreb' : lieu[1] < -.9 && lieu[0] < 49 ? 'ouest' : 'nord', job = norm(jobOf(p)), cl = norm(p.classe || '');
    const peau = chaud < .3 ? mix('#f0c9a8', '#dba27a', chaud * 2.4 + g.largeur * .22) : mix('#deb48c', '#93644a', (chaud - .3) / .62);
    const aise = /bourgeois|nobl/.test(cl) || /loi|notaire|bijout|marchand|inspecteur|receveur|contremai|comptable|employe|secretaire/.test(job);
    let ch = s.cheveux || (chaud > .28 ? choix(['#17110e', '#1f1612', '#261a14'], g.cheveux) : choix(CHEVEUX, g.cheveux)); const blanc = clamp((age - 40) / 26, 0, 1); if (blanc) ch = mix(ch, '#d9d2c6', blanc * .92);
    return { id, p, g, r, ne, an, age, f: p.sex === 'F', zone, chaud, peau, ch, yeux: s.yeux || (chaud > .28 ? choix(['#2c1c12', '#3d2616', '#4a2f1b'], g.yeux) : choix(YEUX, g.yeux)), nez: s.nez != null ? s.nez : g.nez, mach: s.machoire != null ? s.machoire : g.machoire, aise, job, lu: s.lu, enfant: age < 14, bebe: age < 3,
      ep: an < 1715 ? 0 : an < 1789 ? 1 : an < 1815 ? 2 : an < 1848 ? 3 : an < 1870 ? 4 : an < 1914 ? 5 : an < 1946 ? 6 : 7 };
  }

  // ---------- Dessin ----------
  const doux = (c, x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col.length === 7 ? col + '00' : 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; };
  const forme = (c, pts, col) => { c.beginPath(); pts.forEach((q, i) => i === 0 ? c.moveTo(...q) : q.length === 2 ? c.lineTo(...q) : q.length === 4 ? c.quadraticCurveTo(...q) : c.bezierCurveTo(...q)); if (col) { c.closePath(); c.fillStyle = col; c.fill(); } };
  const trait = (c, pts, col, w, a = 1) => { forme(c, pts); c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.globalAlpha = a; c.stroke(); c.globalAlpha = 1; };
  const mir = (pts, x) => pts.map(q => q.map((v, i) => i % 2 ? v : 2 * x - v));

  function fond(c, F, r) {
    const pal = [['#4a3a2a', '#1d150f'], ['#7d7a63', '#3a372b'], ['#6f7a78', '#30383a'], ['#8a7f6a', '#40382d'], ['#a59a86', '#5a5042'], ['#b3a993', '#665b4b'], ['#a8a69e', '#55544f'], ['#8fa5a8', '#4a5d62']][F.ep], g = c.createRadialGradient(150, 170, 30, 200, 260, 380);
    g.addColorStop(0, clair(pal[0], .12)); g.addColorStop(.55, pal[0]); g.addColorStop(1, pal[1]); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H; doux(c, x, y, 40 + r() * 70, i % 2 ? clair(pal[0], .2) : pal[1], .16); }
    outils(c, F, pal);
  }
  // Le métier, accroché au mur derrière la personne
  function outils(c, F, pal) {
    const m = [[/labour|cultiv|journal|metay|manouv/, 'ble'], [/vigneron/, 'vigne'], [/charron|charpent|menuis/, 'scie'], [/cordonn|sabot|tonnel|macon|marechal|taillandier/, 'marteau'], [/tisser|fileu|taill|coutur/, 'bobines'], [/loi|notaire|clerc|inspect|secret|employ|receveur|compt/, 'livres'], [/batel|marin|pech/, 'ancre'], [/jardin/, 'vigne']].find(([x]) => x.test(F.job)); if (!m) return;
    const o = fonce(pal[1], .35), l = clair(pal[0], .35); c.save(); c.translate(322, 118); c.globalAlpha = .9;
    if (m[1] === 'ble') for (let i = -3; i <= 3; i++) { trait(c, [[i * 3, 80], [i * 5, 20, i * 13, -40]], '#a98a45', 2.4, .85); for (let k = 0; k < 6; k++) { const t = k / 6, x = lerp(i * 10, i * 13, t), y = lerp(-12, -46, t); c.fillStyle = k % 2 ? '#c9a656' : '#b08c3e'; c.beginPath(); c.ellipse(x + (k % 2 ? 3 : -3), y, 2.6, 6, (k % 2 ? .5 : -.5) + i * .1, 0, TAU); c.fill(); } }
    else if (m[1] === 'vigne') { trait(c, [[-50, -60], [0, -20, 50, -66]], '#5b4027', 5); [[-24, -34, 1], [16, -30, .9], [36, -46, .8]].forEach(([x, y, k]) => { c.fillStyle = '#5f7340'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, q = (i % 2 ? 22 : 13) * k; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }); for (let i = 0; i < 12; i++) { const y = -8 + Math.floor(i / 3) * 11, x = (i % 3 - 1) * 10 * (1 - y / 70); c.fillStyle = i % 2 ? '#5b2f4d' : '#6d3b5c'; c.beginPath(); c.arc(x, y, 6.4, 0, TAU); c.fill(); } }
    else if (m[1] === 'scie') { forme(c, [[-46, -46], [44, -8], [40, 6], [-50, -24]], l); c.fillStyle = '#6b4526'; c.beginPath(); c.arc(-50, -36, 15, 0, TAU); c.fill(); c.fillStyle = pal[0]; c.beginPath(); c.arc(-50, -36, 6, 0, TAU); c.fill(); trait(c, [[-10, 20], [30, 70]], '#6b4526', 7); trait(c, [[18, 74], [44, 56]], l, 9); }
    else if (m[1] === 'marteau') { trait(c, [[-26, 60], [16, -30]], '#6b4526', 8); trait(c, [[-8, -42], [40, -20]], o, 17); trait(c, [[34, 60], [2, 0]], l, 5); }
    else if (m[1] === 'bobines') { trait(c, [[-52, 24], [52, 24]], '#5b4027', 7); [['#8b3a32', -36], ['#c8b27a', -4], ['#41607a', 28]].forEach(([k, x]) => { c.fillStyle = '#6b4526'; c.fillRect(x - 13, -20, 26, 5); c.fillRect(x - 13, 15, 26, 5); c.fillStyle = k; c.fillRect(x - 9, -15, 18, 30); }); }
    else if (m[1] === 'livres') { trait(c, [[-56, 24], [56, 24]], '#5b4027', 7); ['#6e2f28', '#38505c', '#86703a', '#4a5a3a', '#6e2f28', '#5a3d2a'].forEach((k, i) => { c.fillStyle = k; c.fillRect(-48 + i * 15, -24 - (i * 7) % 12, 13, 45 + (i * 7) % 12); c.fillStyle = '#d3b36a'; c.fillRect(-48 + i * 15, -10, 13, 2); }); }
    else { trait(c, [[0, -44], [0, 44]], l, 6); trait(c, [[-34, 16], [-24, 46, 0, 46], [24, 46, 34, 16]], l, 6); trait(c, [[-18, -24], [18, -24]], l, 5); }
    c.restore();
  }

  function visage(c, F) {
    const { g } = F, k = F.bebe ? 1.12 : F.enfant ? 1.06 : 1, L = (F.f ? 57 : 61) + g.largeur * 15 + (F.enfant ? 3 : 0), X = 200, Y = 205, hB = F.bebe ? 74 : F.enfant ? 80 : F.f ? 89 : 95, m = F.enfant ? .8 : F.mach, hT = 86;
    // ovale : tempes, pommettes, mâchoire, menton
    const D2 = [[X, Y - hT], [X + L * .72, Y - hT, X + L * 1.04, Y - 46, X + L, Y + 4], [X + L * .98, Y + 40, X + L * (.72 + m * .16), Y + hB * .72, X + L * .36, Y + hB * .95], [X + L * .2, Y + hB * 1.05, X, Y + hB * 1.05]];
    const G = [[X, Y + hB * 1.05], [X - L * .2, Y + hB * 1.05, X - L * .36, Y + hB * .95], [X - L * (.72 + m * .16), Y + hB * .72, X - L * .98, Y + 40, X - L, Y + 4], [X - L * 1.04, Y - 46, X - L * .72, Y - hT, X, Y - hT]];
    return { L, X, Y, hB, hT, k, ovale: () => forme(c, D2.concat(G.slice(1))) };
  }

  function habit(c, F, V) {
    const { r, f, ep, zone } = F, an = F.an, q = (L) => L[Math.floor(r() * L.length)], X = 200, cou = V.Y + V.hB - 8, ep0 = f ? 92 : 112, e = F.bebe ? .62 : F.enfant ? .72 : 1, sh = ep0 * e;
    const buste = col => { forme(c, [[X - 34, cou + 36], [X - sh * .8, cou + 48, X - sh * 1.12, cou + 66, X - sh * 1.3, H + 10], [X + sh * 1.3, H + 10], [X + sh * 1.12, cou + 66, X + sh * .8, cou + 48, X + 34, cou + 36]], col); c.save(); c.clip(); doux(c, X + sh, H - 60, 170, '#000000', .42); doux(c, X - sh * .6, cou + 70, 90, '#ffffff', .14); for (let i = 0; i < 6; i++) { const x = X - sh + i * sh * .4; trait(c, [[x, H], [x + 8, H - 60, x + (i - 2.5) * -6, cou + 86]], '#000000', 7, .09); } c.restore(); };
    const peauCou = () => { c.fillStyle = fonce(F.peau, .2); forme(c, [[X - 27 * e, V.Y + V.hB * .5], [X - 28 * e, cou + 20, X - 46 * e, cou + 44], [X, cou + 78], [X + 46 * e, cou + 44], [X + 28 * e, cou + 20, X + 27 * e, V.Y + V.hB * .5]], fonce(F.peau, .14)); doux(c, X + 10, cou + 4, 44, '#2a1208', .42); };
    const lin = '#e9e1cf', laine = ['#5a4632', '#6b5238', '#4b4a3c', '#6a3f2f', '#4a4f57', '#3f4a3a'], robe = ['#5d3436', '#3f4f63', '#4d5a44', '#6b4a35', '#54405c', '#3c4448'], noir = '#2b2a2c';
    const boutons = (x, y0, n, col) => { for (let i = 0; i < n; i++) { c.fillStyle = col; c.beginPath(); c.arc(x, y0 + i * 24, 4, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(x - 1.2, y0 + i * 24 - 1.4, 1.4, 0, TAU); c.fill(); } };
    const revers = (col, bas = 96) => { [1, -1].forEach(s => { forme(c, [[X + s * 30, cou + 34], [X + s * 62, cou + 62], [X + s * 44, cou + 78], [X + s * 50, cou + 90], [X, cou + bas + 26], [X + s * 6, cou + bas], [X + s * 24, cou + 54]], col); trait(c, [[X + s * 62, cou + 62], [X + s * 44, cou + 78], [X + s * 50, cou + 90], [X, cou + bas + 26]], '#000000', 1.6, .3); }); };
    const fichu = (col, bas = 130) => { forme(c, [[X - 40, cou + 28], [X - 96 * e, cou + 58, X - 84 * e, cou + 92], [X - 34, cou + 98, X, cou + bas], [X + 34, cou + 98, X + 84 * e, cou + 92], [X + 96 * e, cou + 58, X + 40, cou + 28], [X + 20, cou + 62, X, cou + 78], [X - 20, cou + 62, X - 40, cou + 28]], col); trait(c, [[X - 38, cou + 34], [X - 22, cou + 74, X, cou + 92]], fonce(col, .35), 2, .5); trait(c, [[X + 38, cou + 34], [X + 22, cou + 74, X, cou + 92]], fonce(col, .35), 2, .5); trait(c, [[X - 62 * e, cou + 60], [X - 34, cou + 92, X - 6, cou + 112]], fonce(col, .3), 2, .4); trait(c, [[X + 62 * e, cou + 60], [X + 34, cou + 92, X + 6, cou + 112]], fonce(col, .3), 2, .4); };
    const chemise = (h = 118) => forme(c, [[X - 38, cou + 30], [X - 34, cou + h], [X + 34, cou + h], [X + 38, cou + 30], [X, cou + 74]], lin);
    if (zone === 'iles' && ep >= 3) { const a = q(['#b8472e', '#c98a1e', '#2f6f73', '#8a2f55']); buste(f ? a : '#e6dfcc'); peauCou(); if (f) { for (let i = 0; i < 26; i++) { const x = X - sh + r() * 2 * sh, y = cou + 80 + r() * 130; c.fillStyle = i % 2 ? '#f0c75a' : '#f3ead2'; c.globalAlpha = .75; c.beginPath(); c.arc(x, y, 4 + r() * 3, 0, TAU); c.fill(); c.globalAlpha = 1; } trait(c, [[X - 44, cou + 44], [X, cou + 92, X + 44, cou + 44]], '#f0c75a', 4); } else trait(c, [[X, cou + 76], [X, H]], '#b9ae93', 3); return; }
    if (zone === 'maghreb' && ep >= 3) { const a = f ? q(['#e8dfcb', '#7a3b46', '#35596b']) : '#e4dac3'; buste(a); peauCou(); if (f) { trait(c, [[X - 46, cou + 44], [X, cou + 90, X + 46, cou + 44]], '#c79a3e', 3.4); for (let i = -3; i <= 3; i++) { c.fillStyle = '#d8ae52'; c.beginPath(); c.arc(X + i * 12, cou + 72 - Math.abs(i) * 7 + 4, 4.4, 0, TAU); c.fill(); } } else { chemise(150); [1, -1].forEach(s => { forme(c, [[X + s * 34, cou + 30], [X + s * 110, cou + 54], [X + s * 150, H + 10], [X + s * 40, H + 10], [X + s * 20, cou + 110]], q(['#8a6a48', '#cdbf9f'])); }); trait(c, [[X, cou + 70], [X, cou + 126]], '#8c7a58', 2.6); } return; }
    if (f) {
      if (ep <= 2) { const a = q(robe); buste(a); peauCou(); if (ep === 1) for (let i = -5; i <= 5; i++) trait(c, [[X + i * 22, cou + 80], [X + i * 26, H]], clair(a, .3), 3, .35); forme(c, [[X - 26, cou + 96], [X - 18, H + 4], [X + 18, H + 4], [X + 26, cou + 96]], fonce(a, .4)); for (let i = 0; i < 4; i++) { const y = cou + 124 + i * 18; trait(c, [[X - 17, y], [X + 17, y + 12]], lin, 2.6, .9); trait(c, [[X + 17, y], [X - 17, y + 12]], lin, 2.6, .9); } fichu(ep === 2 ? q([lin, '#d8c3a0', '#b9c2c4']) : lin); }
      else if (ep <= 4) { const a = F.aise ? q(['#4c3a5a', '#2f4d57', '#6a2f3a']) : q([noir, '#33343f', '#3f3230', '#2f3a3a']); buste(a); peauCou(); fichu(q(['#7a3a34', '#46586c', '#3b3a3c', '#8a7348', '#e2d8c4']), 142); if (r() < .6) { trait(c, [[X, cou + 58], [X, cou + 74]], '#c79a3e', 3); trait(c, [[X - 7, cou + 63], [X + 7, cou + 63]], '#c79a3e', 3); } }
      else if (ep === 5) { const a = q([noir, '#4a4650', '#5b4a44', '#d9d1c0']); buste(a); forme(c, [[X - 33, cou - 2], [X - 38, cou + 46], [X, cou + 58], [X + 38, cou + 46], [X + 33, cou - 2], [X, cou + 14]], clair(a, .1)); trait(c, [[X - 33, cou], [X, cou + 14, X + 33, cou]], lin, 5); for (let i = -4; i <= 4; i++) trait(c, [[X + i * 8, cou + 50], [X + i * 15, H]], '#000000', 2, .16); c.fillStyle = '#c79a3e'; c.beginPath(); c.ellipse(X, cou + 36, 9, 7, 0, 0, TAU); c.fill(); c.fillStyle = '#efe6d4'; c.beginPath(); c.ellipse(X, cou + 36, 5.5, 4.2, 0, 0, TAU); c.fill(); }
      else { const a = q(['#6b4653', '#46566b', '#5f6448', '#4a3f4c', '#7a5a42']); buste(a); peauCou(); forme(c, [[X - 44, cou + 34], [X, cou + 104], [X + 44, cou + 34], [X, cou + 66]], fonce(F.peau, .06)); [1, -1].forEach(s => forme(c, [[X + s * 40, cou + 30], [X + s * 66, cou + 56], [X + s * 22, cou + 108], [X, cou + 100]], q([lin, clair(a, .4)]))); if (r() < .6) for (let i = -5; i <= 5; i++) { c.fillStyle = '#f1e9da'; c.beginPath(); c.arc(X + i * 7.4, cou + 46 - Math.abs(i) * 4 + 10, 3.6, 0, TAU); c.fill(); } }
      return;
    }
    const a = F.aise ? q(['#2d3038', '#3a2f3a', '#2f3b36']) : q(laine);
    if (ep === 0) { buste(a); peauCou(); chemise(100); [1, -1].forEach(s => forme(c, [[X + s * 4, cou + 62], [X + s * 32, cou + 26], [X + s * 82 * e, cou + 58], [X + s * 60 * e, cou + 92], [X + s * 10, cou + 86]], lin)); trait(c, [[X, cou + 88], [X, H]], fonce(a, .5), 3); boutons(X, cou + 112, 5, F.aise ? '#c9a24a' : '#3a2a1c'); }
    else if (ep <= 2) { buste(a); peauCou(); const g2 = q(['#8a6b46', '#7a4a3a', '#59626a', '#8d8058']); forme(c, [[X - 38, cou + 46], [X - 46, H + 6], [X + 46, H + 6], [X + 38, cou + 46], [X, cou + 80]], g2); boutons(X, cou + 104, 5, ep === 1 ? '#d0ad5c' : '#3b2c20'); [1, -1].forEach(s => { forme(c, [[X + s * 34, cou + 34], [X + s * 60, cou + 50], [X + s * 66, H + 6], [X + s * 42, H + 6], [X + s * 34, cou + 90]], clair(a, .07)); }); const k = ep === 2 && !F.aise ? q(['#8b3a32', '#3f5673', lin]) : lin; forme(c, [[X - 36, cou + 8], [X - 40, cou + 38, X - 12, cou + 48], [X, cou + 52], [X + 12, cou + 48], [X + 40, cou + 38, X + 36, cou + 8], [X, cou + 30, X - 36, cou + 8]], k); forme(c, [[X - 10, cou + 40], [X - 20, cou + 92], [X, cou + 84], [X + 18, cou + 94], [X + 10, cou + 40]], clair(k, .15)); trait(c, [[X - 30, cou + 26], [X, cou + 42, X + 30, cou + 26]], fonce(k, .4), 2, .45); }
    else if (ep <= 4 && !F.aise && r() < .55) { const b = q(['#4d6480', '#5d6b78', '#50606a']); buste(b); peauCou(); [1, -1].forEach(s => forme(c, [[X, cou + 70], [X + s * 34, cou + 26], [X + s * 58, cou + 48], [X + s * 24, cou + 84]], clair(b, .2))); trait(c, [[X, cou + 72], [X, cou + 142]], fonce(b, .4), 2.4); for (let i = -6; i <= 6; i++) trait(c, [[X + i * 15, cou + 86], [X + i * 18, cou + 122]], fonce(b, .45), 1.6, .5); forme(c, [[X - 30, cou + 18], [X, cou + 40, X + 30, cou + 18], [X + 34, cou + 34], [X, cou + 56, X - 34, cou + 34]], q(['#8b3a32', '#3a3a3e'])); }
    else if (ep <= 5) { buste(a); forme(c, [[X - 30, cou - 4], [X - 36, cou + 44], [X, cou + 100], [X + 36, cou + 44], [X + 30, cou - 4], [X, cou + 14]], '#f0e9da'); const n = q(['#26262a', '#26262a', '#5b2f34']); if (ep <= 4) { forme(c, [[X - 33, cou + 16], [X, cou + 34, X + 33, cou + 16], [X + 34, cou + 36], [X, cou + 52, X - 34, cou + 36]], n); [1, -1].forEach(s => forme(c, [[X, cou + 38], [X + s * 30, cou + 26], [X + s * 32, cou + 54]], n)); } else { forme(c, [[X - 7, cou + 24], [X + 7, cou + 24], [X + 13, cou + 104], [X, cou + 116], [X - 13, cou + 104]], n); trait(c, [[X - 28, cou + 4], [X, cou + 24], [X + 28, cou + 4]], '#c9c0ae', 2.4); } forme(c, [[X - 38, cou + 60], [X - 30, H + 6], [X + 30, H + 6], [X + 38, cou + 60], [X, cou + 108]], clair(a, .1)); boutons(X, cou + 128, 4, '#1d1a18'); revers(clair(a, .06)); if (ep === 5 && r() < .5) trait(c, [[X + 2, cou + 152], [X + 34, cou + 172, X + 48, cou + 150]], '#cfa750', 2.6); }
    else { buste(a); forme(c, [[X - 32, cou + 6], [X - 36, cou + 46], [X, cou + 112], [X + 36, cou + 46], [X + 32, cou + 6], [X, cou + 26]], '#efe9dc'); forme(c, [[X - 9, cou + 28], [X + 9, cou + 28], [X + 15, cou + 112], [X, cou + 124], [X - 15, cou + 112]], q(['#5b2f34', '#33455c', '#4d5a44'])); [1, -1].forEach(s => forme(c, [[X, cou + 28], [X + s * 30, cou + 2], [X + s * 42, cou + 34], [X + s * 18, cou + 52]], '#f8f3e8')); revers(clair(a, .06), 118); }
  }

  function cheveux(c, F, V, devant) {
    const { f, ep, ch, g, zone } = F, { X, Y, L, hT } = V, o = fonce(ch, .35), l = clair(ch, .22), couvre = coiffe(F), meches = (n, fn) => { for (let i = 0; i < n; i++) { const t = i / (n - 1); trait(c, fn(t), i % 3 ? o : l, 2.2, i % 3 ? .35 : .4); } };
    if (!devant) {
      if (F.bebe) return;
      if (f) { if (!/voile|coiffe|bonnet|turban|foulard|paille/.test(couvre)) { if (ep >= 6 || F.enfant) { forme(c, [[X, Y - hT - 14], [X + L * 1.5, Y - hT - 10, X + L * 1.36, Y + 60, X + L * 1.02, Y + (F.enfant ? 92 : 72)], [X - L * 1.02, Y + (F.enfant ? 92 : 72)], [X - L * 1.36, Y + 60, X - L * 1.5, Y - hT - 10, X, Y - hT - 14]], o); } else { c.fillStyle = o; c.beginPath(); c.ellipse(X, Y - hT - 16, 36, 27, 0, 0, TAU); c.fill(); trait(c, [[X - 22, Y - hT - 20], [X, Y - hT - 38, X + 22, Y - hT - 18]], l, 3, .4); forme(c, [[X, Y - hT - 12], [X + L * 1.34, Y - hT - 4, X + L * 1.12, Y + 26], [X - L * 1.12, Y + 26], [X - L * 1.34, Y - hT - 4, X, Y - hT - 12]], o); } } return; }
      if (ep <= 1 && F.age > 13 && zone !== 'maghreb' && zone !== 'iles') { const b = ep === 0 ? 104 : 74; forme(c, [[X, Y - hT - 8], [X + L * 1.4, Y - hT, X + L * 1.36, Y + 40, X + L * (ep ? 1.02 : 1.2), Y + b], [X - L * (ep ? 1.02 : 1.2), Y + b], [X - L * 1.36, Y + 40, X - L * 1.4, Y - hT, X, Y - hT - 8]], o); }
      return;
    }
    if (F.bebe) { trait(c, [[X - 6, Y - hT + 16], [X + 4, Y - hT + 4, X + 16, Y - hT + 20]], ch, 5, .7); return; }
    if (couvre === 'voile' || couvre === 'turban' && f) return;
    const chauve = !f && F.age > 42 && g.ecart > .52 ? clamp((F.age - 40) / 20, .3, 1) : 0;
    if (f) { const raie = X + (g.sourcil - .5) * 26, b = ep >= 6 && !F.enfant ? 1 : 0; // bandeaux de part et d'autre de la raie
      [1, -1].forEach(s => { const e = X + s * L; forme(c, [[raie, Y - hT - 11], [lerp(raie, e, .8), Y - hT - 12, e + s * 13, Y - 52, e + s * 6, Y + (b ? 44 : 12)], [e - s * 3, Y + (b ? 34 : -4), e - s * 6, Y - 30], [lerp(raie, e, .72), Y - hT + (b ? 30 : 34), raie, Y - hT + 13]], ch); for (let i = 1; i < 6; i++) { const t = i / 6; trait(c, [[raie, Y - hT - 11 + t * 22], [lerp(raie, e, .7), Y - hT - 8 + t * 34, e + s * (10 - t * 14), Y - 28]], i % 2 ? o : l, 2, .38); } if (b) [0, 1, 2].forEach(i => trait(c, [[e + s * 2, Y - 34 + i * 26], [e + s * 20, Y - 22 + i * 26, e + s * 2, Y - 8 + i * 26]], i % 2 ? l : o, 4, .5)); }); return; }
    if (chauve > .55) { [1, -1].forEach(s => { const e = X + s * L; forme(c, [[e - s * 12, Y - 62], [e + s * 13, Y - 50, e + s * 8, Y + 6], [e - s * 3, Y + 4], [e - s * 6, Y - 24, e - s * 12, Y - 62]], ch); }); doux(c, X - 18, Y - hT + 24, 30, '#ffffff', .22); return; }
    if (zone === 'iles') { forme(c, [[X - L - 4, Y - 12], [X - L - 13, Y - hT - 2, X - 40, Y - hT - 15, X, Y - hT - 15], [X + 40, Y - hT - 15, X + L + 13, Y - hT - 2, X + L + 4, Y - 12], [X + L - 4, Y - 44], [X + L * .7, Y - hT + 26, X, Y - hT + 24], [X - L * .7, Y - hT + 26, X - L + 4, Y - 44]], ch); const q = rnd(hash('boucles' + F.id)); for (let i = 0; i < 90; i++) { const a = Math.PI * (1 + q()), d = .86 + q() * .2; c.fillStyle = i % 2 ? l : o; c.globalAlpha = .3; c.beginPath(); c.arc(X + Math.cos(a) * (L + 2) * d, Y - 34 + Math.sin(a) * (hT - 24) * d, 3, 0, TAU); c.fill(); } c.globalAlpha = 1; return; }
    const vol = ep >= 6 ? 8 : 12, fr = 20 - chauve * 14, cote = X - 20 + g.ecart * 12; // raie de côté
    forme(c, [[X - L - 5, Y - 2], [X - L - 16, Y - hT + 6, X - L * .5, Y - hT - vol - 6, X, Y - hT - vol], [X + L * .6, Y - hT - vol - 4, X + L + 15, Y - hT + 10, X + L + 5, Y - 2], [X + L - 5, Y - 22, X + L - 9, Y - 40], [X + L * .7, Y - hT + fr + 16, cote + 26, Y - hT + fr], [cote, Y - hT + fr - 6, cote - 6, Y - hT + fr + 2], [X - L * .72, Y - hT + fr + 12, X - L + 8, Y - 40], [X - L + 4, Y - 20, X - L - 5, Y - 2]], ch);
    meches(9, t => [[cote, Y - hT - vol + 6], [lerp(X - L * .9, X + L * .9, t), Y - hT - 2, lerp(X - L - 3, X + L + 3, t), Y - 46 + Math.abs(t - .5) * 30 - (t > .2 && t < .8 ? 26 : 0)]]);
    if (ep >= 3 && ep <= 5 && F.age > 18) [1, -1].forEach(s => forme(c, [[X + s * (L + 4), Y - 14], [X + s * (L + 3), Y + 30, X + s * (L - 7), Y + 38], [X + s * (L - 12), Y + 12, X + s * (L - 6), Y - 14]], ch));
  }

  // Ce qu'on portait sur la tête
  function coiffe(F) {
    if (F._c) return F._c; const { f, ep, zone, age } = F, t = genes(F.id).ecart * 7919 % 1; let k = '';
    if (F.bebe) k = ep < 6 ? 'bonnet' : ''; else if (zone === 'maghreb' && ep >= 3 && age > 12) k = f ? 'voile' : t < .5 ? 'turban' : 'chechia'; else if (zone === 'iles' && ep >= 3 && age > 12) k = f ? 'turban' : t < .6 ? 'kofia' : '';
    else if (f) k = ep <= 2 ? (F.aise || F.enfant ? 'bonnet' : t < .24 ? 'foulard' : t < .38 && ep ? 'paille' : 'bonnet') : ep <= 4 ? (F.aise ? '' : 'coiffe') : ep === 5 && !F.aise && age > 34 && t < .6 ? 'coiffe' : ''; else if (F.enfant) k = t < .4 && ep > 1 ? 'casquette' : '';
    else k = ep === 0 ? (t < .45 ? 'feutre' : '') : ep === 1 ? (t < .4 ? 'tricorne' : '') : ep <= 4 ? (t < .5 ? (zone === 'ouest' ? 'breton' : 'feutre') : '') : ep <= 6 && !F.aise ? (t < .5 ? 'casquette' : '') : '';
    return F._c = k;
  }
  function chapeau(c, F, V) {
    const k = coiffe(F), { X, Y, L, hT } = V, r = rnd(hash('chap' + F.id)); r(); r(); r(); if (!k) return; const lin = '#f1eadb', om = '#8f836d', T = Y - hT;
    const ombre = () => doux(c, X, T + 40, 74, '#1a0d06', .3);
    if (k === 'bonnet') { const v = F.ep; forme(c, [[X - L - 9, Y + (F.bebe ? 34 : 14)], [X - L - 30, T - 16, X - L * .6, T - 40, X, T - 38 - (v === 2 ? 14 : 0)], [X + L * .6, T - 40, X + L + 30, T - 16, X + L + 9, Y + (F.bebe ? 34 : 14)], [X + L - 6, Y - 34, X + L * .7, T + 26, X, T + 20], [X - L * .7, T + 26, X - L + 6, Y - 34, X - L - 9, Y + (F.bebe ? 34 : 14)]], lin); for (let i = 0; i < 15; i++) { const a = Math.PI * (1 + i / 14), x = X + Math.cos(a) * (L + 4), y = T + 72 + Math.sin(a) * 54 + Math.abs(i - 7) * 1.2; c.fillStyle = i % 2 ? '#fbf6ea' : '#e2d9c5'; c.beginPath(); c.arc(x, y, v ? 9 : 6, 0, TAU); c.fill(); } [-.6, -.2, .25, .65].forEach(q => trait(c, [[X + q * L, T + 8], [X + q * L * 1.2, T - 16, X + q * L * .9, T - 32]], om, 2, .45)); if (v === 2) trait(c, [[X - L - 8, T + 26], [X, T - 12, X + L + 8, T + 26]], '#7a4a55', 8, .85); if (F.bebe) { trait(c, [[X - L - 4, Y + 32], [X, Y + V.hB + 18, X + L + 4, Y + 32]], '#ded3bd', 5); } }
    else if (k === 'foulard') { const a = ['#e5dac2', '#9a4a3c', '#56708a', '#a5803e', '#6f7d55'][Math.floor(r() * 5)]; forme(c, [[X - L - 7, Y + 6], [X - L - 20, T - 8, X - 38, T - 25, X, T - 24], [X + 38, T - 25, X + L + 20, T - 8, X + L + 7, Y + 6], [X + L - 2, Y - 34, X + L * .7, T + 24, X, T + 18], [X - L * .7, T + 24, X - L + 2, Y - 34, X - L - 7, Y + 6]], a); [1, -1].forEach(s => { trait(c, [[X + s * 6, T + 4], [X + s * L * .9, T + 6, X + s * (L + 7), Y - 26]], fonce(a, .4), 2.4, .4); trait(c, [[X + s * 10, T - 14], [X + s * L, T - 6, X + s * (L + 11), Y - 14]], clair(a, .4), 3, .35); }); if (r() < .5) for (let i = 0; i < 16; i++) { const q = i / 15, x = lerp(X - L - 2, X + L + 2, q); c.fillStyle = clair(a, .6); c.globalAlpha = .7; c.beginPath(); c.arc(x, T + 14 + Math.pow(Math.abs(q - .5) * 2, 2) * 44 - 12, 2.6, 0, TAU); c.fill(); c.globalAlpha = 1; } }
    else if (k === 'paille') { const a = '#c9a763'; ombre(); c.fillStyle = '#efe7d6'; for (let i = 0; i < 13; i++) { const q = i / 12; c.beginPath(); c.arc(lerp(X - L, X + L, q), T + 30 + Math.pow(Math.abs(q - .5) * 2, 2) * 34, 8, 0, TAU); c.fill(); } forme(c, [[X - 48, T + 14], [X - 50, T - 32, X - 24, T - 38, X, T - 37], [X + 24, T - 38, X + 50, T - 32, X + 48, T + 14]], a); c.fillStyle = fonce(a, .16); c.beginPath(); c.ellipse(X, T + 16, L + 52, 21, 0, 0, TAU); c.fill(); c.fillStyle = a; c.beginPath(); c.ellipse(X, T + 11, L + 50, 16, 0, 0, TAU); c.fill(); forme(c, [[X - 48, T + 10], [X - 49, T - 30, X - 24, T - 37, X, T - 36], [X + 24, T - 37, X + 49, T - 30, X + 48, T + 10], [X, T + 22, X - 48, T + 10]], clair(a, .1)); for (let i = 0; i < 5; i++) trait(c, [[X - 46, T + 2 - i * 8], [X, T + 14 - i * 8, X + 46, T + 2 - i * 8]], fonce(a, .4), 1.3, .4); trait(c, [[X - 48, T + 5], [X, T + 18, X + 48, T + 5]], ['#7a3a44', '#3f5a70', '#5d6b44'][Math.floor(r() * 3)], 9, .95); }
    else if (k === 'coiffe') { [1, -1].forEach(s => { forme(c, [[X + s * (L - 8), T + 26], [X + s * (L + 46), T + 6, X + s * (L + 38), Y + 34], [X + s * (L + 16), Y + 40, X + s * (L + 2), Y - 4]], '#ece4d2'); trait(c, [[X + s * (L + 6), T + 34], [X + s * (L + 32), T + 40, X + s * (L + 28), Y + 26]], om, 1.8, .45); }); forme(c, [[X - L - 6, Y - 24], [X - L - 8, T - 14, X - 36, T - 34, X, T - 34], [X + 36, T - 34, X + L + 8, T - 14, X + L + 6, Y - 24], [X + L * .7, T + 28, X, T + 22], [X - L * .7, T + 28, X - L - 6, Y - 24]], lin); for (let i = 0; i < 17; i++) { const q = i / 16, x = lerp(X - L - 3, X + L + 3, q), y = T + 26 + Math.pow(Math.abs(q - .5) * 2, 2.2) * 36; c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(x, y, 5.4, 0, TAU); c.fill(); c.fillStyle = '#b5a98f'; c.beginPath(); c.arc(x, y, 1.6, 0, TAU); c.fill(); } trait(c, [[X - 38, T - 10], [X, T - 24, X + 38, T - 10]], om, 2, .4); }
    else if (k === 'voile') { const a = ['#e9e1cf', '#7a3b46', '#35596b', '#8a6a3a'][Math.floor(r() * 4)]; forme(c, [[X, T - 24], [X + L + 34, T - 20, X + L + 30, Y + 60, X + L + 44, Y + 190], [X + 40, Y + 190], [X + L - 2, Y + 100, X + L + 2, Y + 10], [X + L * .9, T + 26, X, T + 22], [X - L * .9, T + 26, X - L - 2, Y + 10], [X - L + 2, Y + 100, X - 40, Y + 190], [X - L - 44, Y + 190], [X - L - 30, Y + 60, X - L - 34, T - 20, X, T - 24]], a); [1, -1].forEach(s => [8, 18].forEach(d => trait(c, [[X + s * d * 2, T - 12], [X + s * (L + d), T + 40, X + s * (L + d + 4), Y + 120]], fonce(a, .4), 2.4, .35))); }
    else if (k === 'turban') { const a = F.f ? ['#b8472e', '#c98a1e', '#2f6f73', '#8a2f55'][Math.floor(r() * 4)] : '#ede5d2'; forme(c, [[X - L - 10, T + 46], [X - L - 34, T - 34, X - 30, T - 56, X, T - 52], [X + 30, T - 56, X + L + 34, T - 34, X + L + 10, T + 46], [X, T + 14, X - L - 10, T + 46]], a); [0, 1, 2, 3].forEach(i => trait(c, [[X - L - 10 + i * 4, T + 30 - i * 18], [X - 10 + i * 12, T - 8 - i * 14, X + L + 8 - i * 6, T + 34 - i * 22]], i % 2 ? clair(a, .3) : fonce(a, .4), 4, .4)); }
    else if (k === 'chechia' || k === 'kofia') { const a = k === 'kofia' ? '#eee6d3' : '#8e2b2b'; forme(c, [[X - L - 1, T + 40], [X - L + 6, T - 24], [X, T - 38, X + L - 6, T - 24], [X + L + 1, T + 40], [X, T + 20, X - L - 1, T + 40]], a); doux(c, X - 24, T - 6, 34, '#ffffff', .2); if (k === 'kofia') for (let i = 0; i < 12; i++) { const x = lerp(X - L + 8, X + L - 8, i / 11); trait(c, [[x, T + 20 - Math.sin(i / 11 * Math.PI) * 10], [x + 5, T + 8 - Math.sin(i / 11 * Math.PI) * 10], [x + 10, T + 20 - Math.sin(i / 11 * Math.PI) * 10]], '#9a7a3c', 2.4, .8); } }
    else if (k === 'casquette') { const a = ['#4a4640', '#3b4048', '#5a4c3c'][Math.floor(r() * 3)]; ombre(); forme(c, [[X - L - 13, T + 28], [X - L - 24, T - 22, X - 30, T - 38, X, T - 36], [X + 40, T - 38, X + L + 26, T - 20, X + L + 13, T + 28]], a); forme(c, [[X - L - 2, T + 24], [X, T + 10, X + L + 2, T + 24], [X + L - 6, T + 48, X, T + 46], [X - L + 6, T + 48, X - L - 2, T + 24]], fonce(a, .4)); trait(c, [[X, T - 35], [X - 6, T - 6, X - 30, T + 20]], '#000000', 2, .3); }
    else { const a = k === 'tricorne' ? '#2a2521' : k === 'breton' ? '#1f1d1f' : ['#4a3a2a', '#33302c', '#5c4a36'][Math.floor(r() * 3)], b = k === 'breton' ? L + 62 : L + 48; ombre();
      forme(c, [[X - L + 2, T + 18], [X - L + 2, T - (k === 'breton' ? 26 : 44), X - 20, T - (k === 'breton' ? 34 : 50), X, T - (k === 'breton' ? 32 : 42)], [X + 20, T - (k === 'breton' ? 34 : 50), X + L - 2, T - (k === 'breton' ? 26 : 44), X + L - 2, T + 18]], a);
      if (k === 'tricorne') { forme(c, [[X - b, T - 14], [X - 50, T + 40, X, T + 34], [X + 50, T + 40, X + b, T - 14], [X + 46, T + 2, X, T - 24], [X - 46, T + 2, X - b, T - 14]], '#332c27'); trait(c, [[X - b, T - 14], [X - 46, T + 2, X, T - 24], [X + 46, T + 2, X + b, T - 14]], '#a98a4a', 3, .7); }
      else { c.fillStyle = fonce(a, .15); c.beginPath(); c.ellipse(X, T + 20, b, 19, 0, 0, TAU); c.fill(); c.fillStyle = a; c.beginPath(); c.ellipse(X, T + 15, b - 3, 14, 0, Math.PI, TAU); c.fill(); trait(c, [[X - L + 3, T + 8], [X, T + 20, X + L - 3, T + 8]], k === 'breton' ? '#5a5a66' : fonce(a, .55), k === 'breton' ? 11 : 8); } }
  }

  function traits(c, F, V) {
    const { g, peau, f, age } = F, { X, Y, L, hB } = V, o = fonce(peau, .42), sang = mix(peau, '#a8453a', .42), e = F.enfant, dx = 25 + g.ecart * 4.5 + (e ? 1 : 0), yo = Y + (e ? 10 : 2), hs = e ? 1.18 : f ? 1.06 : .96;
    V.ovale(); c.fillStyle = peau; c.fill(); c.save(); c.clip();
    doux(c, X + L * .95, Y + 24, 92, fonce(peau, .5), .62); doux(c, X - 26, Y - 44, 76, clair(peau, .5), .5); doux(c, X, Y + hB + 6, 48, fonce(peau, .4), .4);
    [1, -1].forEach(s => { doux(c, X + s * L * .58, Y + 34, e ? 30 : 26, sang, f || e ? .42 : .3); doux(c, X + s * dx, yo - 2, 21, fonce(peau, .34), .42); });
    if (!f && age > 17 && F.ep !== 0) doux(c, X, Y + 66, 52, fonce(peau, .45), .22); c.restore();
    // yeux
    [1, -1].forEach(s => { const x = X + s * dx, w = 12.4 * hs, h = 5.8 * hs; c.save(); forme(c, [[x - w, yo + 1], [x - w * .3, yo - h * 1.5, x + w * .7, yo - h * 1.1], [x + w, yo + (s > 0 ? 1.5 : 0)], [x + w * .2, yo + h * 1.25, x - w, yo + 1]], '#f4ece0'); c.clip(); c.fillStyle = 'rgba(60,30,20,.22)'; c.fillRect(x - w, yo - h * 2, w * 2, h * 1.35); const ix = x - 1; c.fillStyle = F.yeux; c.beginPath(); c.arc(ix, yo - .6, 5.7 * hs, 0, TAU); c.fill(); c.strokeStyle = fonce(F.yeux, .55); c.lineWidth = 1.2; c.stroke(); c.fillStyle = '#120b08'; c.beginPath(); c.arc(ix, yo - .6, 2.7 * hs, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(ix - 2, yo - 3, 1.45, 0, TAU); c.fill(); c.restore();
      const z = v => s > 0 ? v : -v; trait(c, [[x - z(w), yo + 1], [x - z(w * .1), yo - h * 1.95, x + z(w * 1.08), yo + 1.2]], fonce(peau, .74), f ? 2.7 : 2.1, .92); trait(c, [[x - z(w * .9), yo - 6.4], [x, yo - h * 2.6, x + z(w * 1.05), yo - 5]], o, 1.5, .5); trait(c, [[x - z(w * .75), yo + 4.2], [x, yo + h * 1.5, x + z(w * .85), yo + 4]], o, 1.2, .4);
      if (age > 38) { trait(c, [[x - z(w * .8), yo + 9], [x, yo + 15, x + z(w * .8), yo + 9]], o, 1.6, clamp((age - 36) / 60, 0, .42)); [0, 1].forEach(i => trait(c, [[x + z(w + 5), yo + i * 5 - 1], [x + z(w + 13), yo + i * 9 - 3]], o, 1.3, clamp((age - 40) / 60, 0, .36))); }
      const b = yo - 18 - g.sourcil * 4 - (e ? 2 : 0), ep = (f || e ? 3.2 : 5) + g.sourcil * 1.6; trait(c, [[x - z(14), b + 3], [x + z(1), b - 6, x + z(16), b + 2.5]], mix(F.ch, '#2a1a12', age > 55 ? .2 : .42), ep, e ? .5 : .78); });
    // nez : une ombre d'un côté, une lumière sur l'arête
    const nw = 9 + F.nez * 7 + F.chaud * 4 - (f ? 1.6 : 0) - (e ? 3 : 0), ny = yo + (e ? 30 : 39) + F.nez * 4; trait(c, [[X + 6, yo - 8], [X + 9, ny - 18, X + nw * .8, ny - 7]], o, 3, .24); doux(c, X - 1.5, ny - 9, 9, clair(peau, .7), .55); trait(c, [[X - 1, yo - 4], [X - 1.5, ny - 14]], clair(peau, .6), 4, .26);
    trait(c, [[X - nw, ny - 4], [X - nw - 1.6, ny + 3, X - nw * .4, ny + 2.4], [X, ny + 6, X + nw * .4, ny + 2.4], [X + nw + 1.6, ny + 3, X + nw, ny - 4]], fonce(peau, .55), 2, .66); [1, -1].forEach(s => { c.fillStyle = fonce(peau, .7); c.globalAlpha = .6; c.beginPath(); c.ellipse(X + s * nw * .5, ny + 2, 2.7, 1.5, 0, 0, TAU); c.fill(); c.globalAlpha = 1; });
    // bouche
    const my = ny + (e ? 18 : 23), mw = 15 + g.bouche * 6 + F.chaud * 2 - (e ? 4 : 0), ml = 3.4 + g.bouche * 2.4 + F.chaud * 1.6, lev = mix(peau, '#9c3f3a', f ? .52 : .36);
    forme(c, [[X - mw, my], [X - mw * .4, my - ml * 1.5, X, my - ml * .7], [X + mw * .4, my - ml * 1.5, X + mw, my - 1.4], [X, my + 2.6, X - mw, my - 1.4]], fonce(lev, .12)); forme(c, [[X - mw * .9, my + .6], [X, my + ml * 3.1, X + mw * .9, my + .6], [X, my + 2.4, X - mw * .9, my + .6]], clair(lev, .08)); trait(c, [[X - mw - 1, my - 1.6 - g.bouche * 2], [X - mw * .4, my + 2.4, X, my + .8], [X + mw * .4, my + 2.4, X + mw + 1, my - 2 - g.bouche * 2]], fonce(peau, .7), 1.7, .75); doux(c, X, my + ml * 2 + 7, 13, fonce(peau, .4), .4);
    if (age > 34) [1, -1].forEach(s => trait(c, [[X + s * (nw + 4), ny], [X + s * (mw + 9), ny + 10, X + s * (mw + 8), my + 5]], o, 2, clamp((age - 30) / 70, 0, .42))); if (age > 48) [0, 1, 2].forEach(i => trait(c, [[X - 30 + i * 4, Y - 44 + i * 9], [X, Y - 49 + i * 9, X + 30 - i * 4, Y - 44 + i * 9]], o, 1.5, clamp((age - 46) / 70, 0, .26)));
    V.my = my; V.ny = ny; V.mw = mw;
  }
  function barbe(c, F, V) {
    if (F.f || F.age < 20) return; const { X, Y, L, hB, my, ny, mw } = V, t = (F.g.bouche * 7919 + F.g.nez * 613) % 1, col = mix(F.ch, '#1b120d', .1), o = fonce(col, .3), l = clair(col, .25), ep = F.ep, brune = F.zone === 'maghreb';
    const mous = brune ? t < .8 : ep === 0 ? t < .6 : ep <= 2 ? false : ep === 3 ? t < .25 : ep === 4 ? t < .5 : ep === 5 ? t < .86 : ep === 6 ? t < .5 : false, pleine = brune ? t < .4 : ep === 0 ? t < .32 : ep === 4 ? t < .36 : ep === 5 ? t < .22 : false;
    if (pleine) { forme(c, [[X - L + 1, Y + 14], [X - L * .92, Y + hB * .9, X - 34, Y + hB + 24, X, Y + hB + 28], [X + 34, Y + hB + 24, X + L * .92, Y + hB * .9, X + L - 1, Y + 14], [X + L * .72, Y + 44, X + mw + 13, my - 6], [X + mw + 8, my + 15, X, my + 13], [X - mw - 8, my + 15, X - mw - 13, my - 6], [X - L * .72, Y + 44, X - L + 1, Y + 14]], col); for (let i = 0; i < 22; i++) { const q = i / 21, x = lerp(X - L * .72, X + L * .72, q), y = Y + 58 + Math.sin(q * Math.PI) * 22; trait(c, [[x, y], [x + (q - .5) * 6, y + 13, lerp(x, X, .16), y + 24]], i % 3 ? o : l, 2, .4); } }
    if (mous || pleine) { const ch = ep >= 5 && !brune ? 6 : 1, w = mw + 9; [1, -1].forEach(s => { forme(c, [[X, ny + 7], [X + s * w * .6, ny + 6, X + s * (w + 3), my - 1 - ch * .7], [X + s * w * .7, my + 5, X, my - 3.4]], col); for (let i = 0; i < 4; i++) trait(c, [[X + s * (2 + i * 4), ny + 9], [X + s * (8 + i * 5), ny + 12, X + s * (12 + i * 5), my - 1]], i % 2 ? l : o, 1.6, .42); }); }
  }
  const oreilles = (c, F, V) => [1, -1].forEach(s => { const x = V.X + s * (V.L + 2), y = V.Y + 12; c.fillStyle = s > 0 ? fonce(F.peau, .24) : fonce(F.peau, .05); c.beginPath(); c.ellipse(x, y, 10, 18, s * .14, 0, TAU); c.fill(); trait(c, [[x + s * 3, y - 10], [x + s * 6, y, x + s, y + 9]], fonce(F.peau, .5), 2, .4); });

  // Silhouette : on connaît le nom, pas l'allure
  function silhouette(c, id) {
    const p = P[id], y = EST[id], b = branchColor(id), g = c.createLinearGradient(0, 0, 0, H), f = p.sex === 'F', X = 200; g.addColorStop(0, clair(b, .62)); g.addColorStop(1, clair(b, .3)); c.fillStyle = g; c.fillRect(0, 0, W, H); const s = fonce(b, .28);
    doux(c, 150, 150, 170, '#ffffff', .35); forme(c, [[X - 34, 300], [X - 92, 330, X - 132, 352, X - 142, H + 5], [X + 142, H + 5], [X + 132, 352, X + 92, 330, X + 34, 300]], s); forme(c, [[X - 26, 240], [X - 30, 320], [X + 30, 320], [X + 26, 240]], s); c.fillStyle = s; c.beginPath(); c.ellipse(X, 205, 63, 82, 0, 0, TAU); c.fill();
    if (f) { if (!y || y > 1900) forme(c, [[X, 108], [X + 104, 110, X + 88, 250, X + 80, 300], [X + 40, 306, X + 34, 280], [X - 34, 280], [X - 40, 306, X - 80, 300], [X - 88, 250, X - 104, 110, X, 108]], s); else { c.beginPath(); c.ellipse(X, 108, 34, 27, 0, 0, TAU); c.fill(); } } else if (p.sex === 'M') forme(c, [[X - 67, 200], [X - 80, 110, X, 106], [X + 80, 110, X + 67, 200]], s);
    c.save(); c.globalCompositeOperation = 'source-atop'; doux(c, 120, 200, 130, clair(b, .5), .16); c.restore();
  }

  // Un tout-petit : un berceau de son époque, sans inventer de visage
  function berceau(c, F) {
    fond(c, F, F.r); const b = F.ep >= 6 ? '#8b7a63' : '#7a5230', o = fonce(b, .45), l = clair(b, .3), lin = '#efe7d6', k = ['#8b4a42', '#5c7286', '#8a7a4a', '#6b5a78'][Math.floor(F.r() * 4)];
    c.fillStyle = fonce('#5a4632', .25); c.fillRect(0, 408, W, 100); doux(c, 200, 425, 170, '#000000', .55);
    forme(c, [[92, 402], [200, 446, 308, 402], [300, 420], [200, 466, 100, 420]], o); forme(c, [[78, 268], [322, 296], [296, 408], [104, 408]], b); forme(c, [[78, 268], [78, 196, 122, 158, 170, 170], [150, 210, 152, 246, 158, 278]], l); forme(c, [[96, 262], [98, 210, 126, 180, 158, 184], [144, 214, 144, 246, 148, 272]], fonce(b, .6));
    for (let i = 0; i < 9; i++) trait(c, [[96 + i * 26, 276 + i * 3], [112 + i * 22, 404]], i % 2 ? l : o, 3, .5); forme(c, [[108, 272], [126, 236, 166, 244], [186, 262, 176, 284]], lin); forme(c, [[150, 280], [196, 238, 262, 262], [318, 278, 322, 300], [316, 338], [270, 318, 220, 330], [176, 326, 146, 318]], k); trait(c, [[152, 282], [198, 244, 262, 268], [306, 280, 318, 298]], clair(k, .45), 6, .7); for (let i = 0; i < 5; i++) trait(c, [[176 + i * 30, 268 + (i % 2) * 5], [172 + i * 32, 316]], fonce(k, .35), 3, .35); trait(c, [[78, 268], [322, 296]], l, 7); doux(c, 150, 220, 110, '#ffe2a8', .2);
  }

  // Finition : coups de pinceau, vernis ; ou papier photo de l'époque
  function finir(c, F, n, k) {
    const im = c.getImageData(0, 0, n.width, n.height), d = im.data, w = n.width, h = n.height, r = rnd(hash('grain' + F.id)); r(); r(); const photo = F.an >= 1850;
    if (photo) { const sep = F.an < 1920 ? 1 : F.an < 1946 ? .45 : 0, sat = F.an < 1946 ? 0 : .55; for (let i = 0; i < d.length; i += 4) { let v = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; v = 128 + (v - 128) * 1.08 + 6 + (r() - .5) * 10; const t = [v * (1 + .07 * sep) + 10 * sep, v * (1 - .02 * sep) + 2 * sep, v * (1 - .13 * sep) - 6 * sep + v * v / 255 * .05 * sep]; for (let j = 0; j < 3; j++) d[i + j] = lerp(t[j], d[i + j], sat); } c.putImageData(im, 0, 0); }
    else { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.lineCap = 'round'; const N = Math.round(1500 * Math.min(1, w / 300)); for (let i = 0; i < N; i++) { const x = r() * w, y = r() * h, o = (Math.floor(y) * w + Math.floor(x)) * 4, l = (6 + r() * 11) * k, visage = Math.hypot((x / k - 200) / 1, (y / k - 215) / 1.3) < 74, a = r() * 1.1 - .9 + (x / k - 200) / 240, v = 1 + (r() - .5) * .14; const fx = clamp(Math.floor(x + Math.cos(a) * l), 0, w - 1), fy = clamp(Math.floor(y + Math.sin(a) * l), 0, h - 1), f = (fy * w + fx) * 4; if (Math.abs(d[o] - d[f]) + Math.abs(d[o + 1] - d[f + 1]) + Math.abs(d[o + 2] - d[f + 2]) > 34) continue; c.strokeStyle = `rgb(${Math.min(255, d[o] * v) | 0},${Math.min(255, d[o + 1] * v) | 0},${Math.min(255, d[o + 2] * v) | 0})`; c.globalAlpha = visage ? .16 : .5; c.lineWidth = (visage ? 2 : 4.5) * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } c.restore(); }
    c.globalAlpha = 1; const g = c.createRadialGradient(200, 220, 150, 200, 250, 350); g.addColorStop(0, 'rgba(20,10,4,0)'); g.addColorStop(1, `rgba(20,10,4,${photo ? .42 : .55})`); c.fillStyle = g; c.fillRect(0, 0, W, H); if (F.an < 1800) { c.globalAlpha = .1; c.fillStyle = '#c98f2e'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  }

  function dessiner(id, large) {
    const n = document.createElement('canvas'), k = large / W; n.width = large; n.height = Math.round(H * k); const c = n.getContext('2d', { willReadFrequently: true }); c.setTransform(k, 0, 0, k, 0, 0);
    if (sorte(id) === 'silhouette') { silhouette(c, id); return n; }
    const F = fiche(id); if (F.bebe) { berceau(c, F); finir(c, F, n, k); return n; }
    const V = visage(c, F); fond(c, F, F.r); c.save(); if (V.k !== 1 || F.enfant) { const z = .92; c.translate(200, 300); c.scale(z, z); c.translate(-200, -268); }
    c.translate(200, 250); c.rotate((F.g.ecart - .5) * .07); c.translate(-200, -250); doux(c, 235, 250, 190, '#000000', .28);
    cheveux(c, F, V, false); habit(c, F, V); if (!/voile|bonnet|foulard|paille/.test(coiffe(F))) oreilles(c, F, V); traits(c, F, V); barbe(c, F, V); cheveux(c, F, V, true); chapeau(c, F, V); c.restore(); finir(c, F, n, k); return n;
  }
  // Mémoire : chaque portrait n'est dessiné qu'une fois par taille, quand il approche de l'écran
  const FAIT = new Map();
  function toile(id, large) { const k = id + '|' + large + '|' + branchColor(id); let n = FAIT.get(k); if (!n) { n = dessiner(id, large); FAIT.set(k, n); if (FAIT.size > 500) FAIT.delete(FAIT.keys().next().value); } return n; }
  const poser = (cv, id, large) => { const n = toile(id, large); cv.width = n.width; cv.height = n.height; cv.getContext('2d').drawImage(n, 0, 0); };
  const file = []; let actif = false;
  const suite = () => { const t = performance.now(); while (file.length && performance.now() - t < 9) { const e = file.shift(); if (e.isConnected) poser(e, e.dataset.p, +e.dataset.l); } actif = !!file.length; if (actif) requestAnimationFrame(suite); };
  const VU = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { VU.unobserve(e.target); file.push(e.target); if (!actif) { actif = true; requestAnimationFrame(suite); } } }), { rootMargin: '300px' });
  function toileDe(id, large) { const cv = el('canvas', 'pt', null, { width: 4, height: 5 }); cv.dataset.p = id; cv.dataset.l = large; if (FAIT.has(id + '|' + large + '|' + branchColor(id))) poser(cv, id, large); else VU.observe(cv); return cv; }

  function legende(id) {
    const s = sorte(id), p = P[id]; if (s === 'photo') return 'Photo de famille'; if (s === 'silhouette') return EST[id] > PROCHE ? 'Silhouette, en attendant une vraie photo' : 'Silhouette : on ne sait pas encore assez de choses';
    const F = fiche(id); if (F.bebe) return 'Un berceau, car ' + (p.sex === 'F' ? 'elle est morte toute petite' : 'il est mort tout petit') + '.'; const ou = { maghreb: ', au Maghreb', iles: ', aux Comores', ouest: '', nord: '' }[F.zone], x = [F.enfant ? 'un enfant' : (p.sex === 'F' ? 'une femme' : 'un homme') + ' d’environ ' + Math.round(F.age / 5) * 5 + ' ans', 'vers ' + Math.round(F.an / 10) * 10 + ou].join(', '); return `Portrait imaginé, ce n’est pas son vrai visage : ${x}` + (F.lu ? '. Couleur des yeux et des cheveux d’après son signalement militaire' : '') + '.';
  }
  return { sorte, toileDe, toile, legende, fiche };
})();
