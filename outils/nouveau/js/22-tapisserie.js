// ===================== La tapisserie : toute la famille, du passé à aujourd'hui =====================
// Comme une longue broderie que l'on lit de gauche à droite. Chaque famille a sa bande de laine, avec son
// nom et son blason ; personne n'est au centre. Les grands portraits sont le fil de la famille, les petits
// points les autres personnes. Deux anneaux montrent un mariage entre deux familles.
const TAP = (() => {
  const LAINE = ['#24598f', '#2c7447', '#9a5a12', '#8b2f5e', '#1c7470', '#a33b26', '#5f4593', '#6d5a1c'], R1 = 58, R2 = 15, LIN = '#eadfc4';
  const an = y => y <= 1900 ? (y - 1540) * 12 : 4320 + (y - 1900) * 36;
  let B = null, N = [], by = {}, NOCES = [], FILS = [], SCN = [], BOX = null;
  const nomDe = id => (P[id].last || '').replace(/\s*\(.*/, '') || firstName(P[id]);
  function build() {
    if (B) return; const L = lignees(), dir = L.filter(l => l.i != null).sort((a, b) => a.i - b.i), al = L.filter(l => l.i == null), o = [dir[1], dir[0], ...al, dir[2], dir[3]].filter(Boolean), vus = {}; B = []; o.forEach(l => { const n = nomDe(l.id), d = vus[norm(n)]; if (d) { d.l.push(l); return; } B.push(vus[norm(n)] = { nom: n, l: [l], i: l.i == null ? 4 + B.length % 2 : l.i, id: l.id, c: LAINE[B.length % LAINE.length], q: [] }); });
    // à quelle bande appartient chacun : son nom, sinon sa lignée, sinon ses proches
    const de = {}; IDS.forEach(id => { const b = vus[norm(nomDe(id))]; if (b) de[id] = b; }); B.forEach(b => b.l.forEach(l => l.ids.forEach(id => { de[id] = de[id] || b; })));
    for (let f = Object.keys(de); f.length;) { const nx = []; f.forEach(id => [...childrenOf(id), ...parentsOf(id), ...unionsOf(id).map(u => u.sp)].forEach(x => { if (x && P[x] && !de[x]) { de[x] = de[id]; nx.push(x); } })); f = nx; }
    const date = id => EST[id] || (a => a.length ? a[0] : null)([...unionsOf(id).map(u => u.sp), ...siblingsOf(id).map(s => s.id)].map(x => EST[x]).filter(Boolean)); IDS.forEach(id => { const d = date(id), b = de[id]; if (d && b) b.q.push({ id, y0: d, x: an(Math.max(1545, d)), b }); });
    let y = 0; B.forEach(b => {
      const fil = new Set(); b.l.forEach(l => l.fil.forEach(x => fil.add(x))); const pris = [], libre = (x, v, w, h) => !pris.some(q => Math.abs(q[0] - x) < (q[2] + w) / 2 && Math.abs(q[1] - v) < (q[3] + h) / 2); let h0 = -120, h1 = 140;
      const poser = (q, w, h, pas, jx, dec) => { for (let k = 0; k < 90; k++) { const v = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * pas; for (const d of jx) if (libre(q.x + d, v + dec, w, h)) { pris.push([q.x + d, v + dec, w, h]); q.x += d; q.v = v; h0 = Math.min(h0, v + dec - h / 2); h1 = Math.max(h1, v + dec + h / 2); return; } } q.v = 0; };
      b.q.forEach(q => { q.fil = fil.has(q.id); q.g = q.fil || q.y0 >= 1930 || !!photoOf(P[q.id]); q.r = q.g ? R1 : R2; }); b.q.sort((a, c) => (c.fil - a.fil) || (c.g - a.g) || a.y0 - c.y0);
      b.q.forEach(q => q.g ? poser(q, 150, 178, 92, q.fil ? [0, 35, -35, 70] : [0, 30, -30, 60, -60], 22) : poser(q, 36, 36, 36, [0, 18, -18, 36, -36], 0));
      b.h0 = h0 - 34; b.h1 = h1 + 34; b.y = y - b.h0; y += b.h1 - b.h0 + 26; b.q.forEach(q => { q.y = b.y + q.v; by[q.id] = q; N.push(q); });
      b.pris = pris;
    });
    BOX = [-780, -60, an(2027) + 130, y + 30];
    N.filter(q => q.g).forEach(q => { const a = parentsOf(q.id).map(x => by[x]).filter(a => a && a.g && a.b === q.b).sort((a, b) => b.fil - a.fil)[0]; if (a) FILS.push({ a, b: q, fil: a.fil && q.fil }); });
    const fait = new Set(); N.filter(q => q.g).forEach(q => unionsOf(q.id).forEach(u => { const s = u.sp && by[u.sp], k = s && [q.id, u.sp].sort().join(); if (!s || !s.g || s.b === q.b || fait.has(k)) return; fait.add(k); NOCES.push({ a: q, b: s }); }));
    // dans les places vides : arbres, bêtes et maisons brodés
    const K = [['chene', 0], ['cerf', 1], ['chateau', 0], ['lapin', 1], ['oranger', 0], ['licorne', 1], ['clocher', 0], ['chien', 1], ['vigne', 0], ['renard', 1], ['barque', 0], ['laboureur', 0], ['oiseau', 1], ['gerbe', 0]]; let n = 0;
    B.forEach((b, m) => { for (let x = -40 + m * 90; x < BOX[2] - 200; x += 110) { const [k, a] = K[n % K.length], h = Math.min(a ? 150 : 250, b.h1 - b.h0 - 50), w = h * (a ? 1.22 : .77), v = b.h1 - 20 - h / 2; if (b.pris.some(q => Math.abs(q[0] - x) < (q[2] + w) / 2 + 14 && Math.abs(q[1] - v) < (q[3] + h) / 2 + 6)) continue; SCN.push({ k, a, x, y: b.y + b.h1 - 16, h, w, f: n % 2 ? 1 : -1 }); n++; x += w + 260; } });
  }

  // ---------- dessin ----------
  let cv, cx, W = 0, H = 0, dpr = 1, V = { x: 0, y: 0, s: .2 }, raf = 0, fly = 0, sel = null, line = null, info, tile = null, IM = {}, lin = null, pousse = 1, grand = false;
  const X = x => (x - V.x) * V.s + W / 2, Y = y => (y - V.y) * V.s + H / 2, HAUT = 34;
  function rr(x, y, w, h, r) { cx.beginPath(); cx.roundRect(x, y, w, h, r); }
  function txt(t, x, y, w, f, wt = 600) { cx.font = `${wt} ${f}px Atkinson, sans-serif`; const m = cx.measureText(t).width; if (m > w) { cx.font = `${wt} ${Math.max(11, f * w / m)}px Atkinson, sans-serif`; if (f * w / m < 11) { while (t.length > 3 && cx.measureText(t + '…').width > w) t = t.slice(0, -1); t += '…'; } } cx.fillText(t, x, y); }
  function face(id, x, y, r, c) {
    const p = P[id], ph = photoOf(p); cx.save(); cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fillStyle = c; cx.fill();
    if (ph) { let im = IM[ph.m.id]; if (!im) { im = IM[ph.m.id] = new Image(); im.onload = redraw; im.src = ph.m.th; } if (im.complete && im.naturalWidth) { const b = cropBox({ w: im.naturalWidth, h: im.naturalHeight }, ph.crop, 2 * r); cx.clip(); cx.drawImage(im, x - r + b.x, y - r + b.y, b.w, b.h); cx.restore(); return; } }
    { const F = PORTRAIT.sorte(id) === 'imagine' && PORTRAIT.fiche(id), [X, Y, s] = F && F.bebe ? [200, 300, 330] : F ? [200, 208, 235] : [200, 222, 300], n = PORTRAIT.toile(id, 200), k = 2 * r / s; cx.clip(); cx.drawImage(n, x - X * k, y - Y * k, 400 * k, 500 * k); cx.restore(); }
  }
  function toile() { // le lin : une trame claire, tissée fil à fil
    const n = document.createElement('canvas'); n.width = n.height = 96; const c = n.getContext('2d'), r = rnd(5); c.fillStyle = LIN; c.fillRect(0, 0, 96, 96); for (let i = 0; i < 96; i += 3) { c.fillStyle = `rgba(120,90,40,${.05 + r() * .07})`; c.fillRect(0, i, 96, 1); c.fillRect(i, 0, 1, 96); c.fillStyle = `rgba(255,252,240,${r() * .35})`; c.fillRect(0, i + 1, 96, 1); } return n;
  }
  const fil = (c, a, b, col, w, tirets) => { const m = (a.x + b.x) / 2; c.beginPath(); c.moveTo(X(a.x), Y(a.y)); c.bezierCurveTo(X(m), Y(a.y), X(m), Y(b.y), X(b.x), Y(b.y)); c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = w; c.stroke(); if (tirets && w > 4) { c.setLineDash([w * 1.1, w * .9]); c.lineCap = 'butt'; c.strokeStyle = 'rgba(255,250,230,.5)'; c.lineWidth = w * .34; c.stroke(); c.setLineDash([]); } };
  function draw() {
    raf = 0; if (!W || !B) return; const c = cx, s = V.s, k = PXT(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 1; if (!lin) lin = c.createPattern(toile(), 'repeat'); c.fillStyle = lin; c.fillRect(0, 0, W, H);
    const fin = lerp(BOX[0], BOX[2], pousse);
    // les bandes de laine
    B.forEach(b => { const y0 = Y(b.y + b.h0), y1 = Y(b.y + b.h1); if (y1 < 0 || y0 > H) return; c.fillStyle = b.c; c.globalAlpha = .13; c.fillRect(0, y0, W, y1 - y0); c.globalAlpha = .75; const e = Math.max(2, 7 * s); c.fillRect(0, y0, W, e); c.fillRect(0, y1 - e, W, e); c.globalAlpha = 1; });
    SCN.forEach(q => { if (q.x > fin) return; const h = q.h * s, w = q.w * s, x = X(q.x), y = Y(q.y); if (h < 12 || x + w < 0 || x - w > W || y < 0 || y - h > H) return; c.save(); c.translate(x, y); c.scale(q.f, 1); c.globalAlpha = line ? .25 : .8; c.drawImage(q.a ? BROD.bete(q.k) : BROD.decor(q.k), -w / 2, -h, w, h); c.restore(); });
    // les siècles
    const pas = s > .9 ? 10 : s > .4 ? 25 : 50; c.setLineDash([5, 7]); c.strokeStyle = 'rgba(80,55,20,.28)'; c.lineWidth = 1.5; const dates = []; for (let y = 1550; y <= 2025; y += pas) { const x = X(an(y)); if (x < -40 || x > W + 40) continue; if (dates.length && x - dates[dates.length - 1][1] < 62 * k) continue; dates.push([y, x]); c.beginPath(); c.moveTo(x, HAUT * k); c.lineTo(x, H); c.stroke(); } c.setLineDash([]);
    const ok = q => !line || line.has(q.id);
    FILS.forEach(f => { if (f.b.x > fin) return; c.globalAlpha = line && !(ok(f.a) && ok(f.b)) ? .16 : f.fil ? 1 : .6; fil(c, f.a, f.b, f.b.b.c, Math.max(f.fil ? 4 : 1.6, (f.fil ? 22 : 8) * s), f.fil); });
    NOCES.forEach(n => { if (Math.max(n.a.x, n.b.x) > fin) return; c.globalAlpha = line && !(ok(n.a) && ok(n.b)) ? .14 : .9; c.setLineDash([2, Math.max(5, 15 * s)]); fil(c, n.a, n.b, '#7a5a12', Math.max(2.4, 8 * s)); c.setLineDash([]); });
    // le chemin de la personne choisie vers ses ancêtres
    if (line) { c.globalAlpha = 1; line.forEach(id => parentsOf(id).forEach(x => { const a = by[x], b = by[id]; if (a && b && line.has(x)) fil(c, a, b, '#c0281c', Math.max(1.8, 7 * s)); })); }
    // les autres personnes : des points de broderie, puis des visages quand on s'approche
    N.forEach(q => { if (q.g || q.x > fin) return; const x = X(q.x), y = Y(q.y), r = R2 * s * 1.05; if (x < -30 || x > W + 30 || y < -30 || y > H + 30) return; c.globalAlpha = ok(q) ? 1 : .2; if (r < 9) { const z = Math.max(1.7, r * .86); c.fillStyle = sel === q.id ? '#c0281c' : q.b.c; c.beginPath(); c.moveTo(x, y - z); c.lineTo(x + z, y); c.lineTo(x, y + z); c.lineTo(x - z, y); c.fill(); } else { c.fillStyle = sel === q.id ? '#c0281c' : q.b.c; c.beginPath(); c.arc(x, y, r + 2, 0, 7); c.fill(); face(q.id, x, y, r, q.b.c); if (r > 26) { c.fillStyle = '#12261f'; c.textAlign = 'center'; c.textBaseline = 'middle'; txt(firstName(P[q.id]), x, y + r - 3, r * 2.2, 13 * k, 700); } } });
    // les grands portraits
    const noms = [], G = N.filter(q => q.g && q.x <= fin); G.forEach(q => { const x = X(q.x), y = Y(q.y), r = Math.max(7, R1 * s); if (x < -90 || x > W + 90 || y < -90 || y > H + 90) return; c.globalAlpha = ok(q) ? 1 : .2; c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(x, y, r + Math.max(3, 9 * s), 0, 7); c.fill(); c.fillStyle = sel === q.id ? '#c0281c' : q.b.c; c.beginPath(); c.arc(x, y, r + Math.max(2, 6 * s), 0, 7); c.fill(); face(q.id, x, y, r, q.b.c); noms.push([q, x, y, r]); });
    NOCES.forEach(n => { if (Math.max(n.a.x, n.b.x) > fin) return; const x = (X(n.a.x) + X(n.b.x)) / 2, y = (Y(n.a.y) + Y(n.b.y)) / 2, r = clamp(17 * s, 6, 16); c.globalAlpha = line && !(ok(n.a) && ok(n.b)) ? .2 : 1; c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(x, y, r * 2.3, r * 1.6, 0, 0, 7); c.fill(); c.strokeStyle = '#a67c12'; c.lineWidth = Math.max(2, r * .28); [-.6, .6].forEach(d => { c.beginPath(); c.arc(x + d * r, y, r, 0, 7); c.stroke(); }); });
    // les noms : toujours à une taille lisible, sans se chevaucher
    const bo = B.map(b => [0, Y(b.y) - 54 * k, GAU(), 108 * k]); noms.sort((a, b) => (b[0].id === sel) - (a[0].id === sel) || b[0].fil - a[0].fil || b[0].y0 - a[0].y0).forEach(([q, x, y, r]) => { if (!ok(q)) return; const f = clamp(25 * s, 14 * k, 24), p = P[q.id], t = firstName(p) === '?' ? 'Inconnu' : firstName(p), d = (p.birth || {}).y || (q.y0 < 1930 ? 'vers ' + Math.round(q.y0 / 10) * 10 : ''); c.font = `700 ${f}px Atkinson, sans-serif`; const w = Math.max(c.measureText(t).width, f * 2.6) + 12, deux = s > .24 && d, h = f * (deux ? 2.2 : 1.2), o = [x - w / 2, y + r + Math.max(3, 8 * s), w, h]; if (bo.some(a => o[0] < a[0] + a[2] && o[0] + w > a[0] && o[1] < a[1] + a[3] && o[1] + h > a[1]) || noms.some(a => a[0] !== q && Math.hypot(a[1] - clamp(a[1], o[0], o[0] + w), a[2] - clamp(a[2], o[1], o[1] + h)) < a[3])) return; bo.push(o); c.globalAlpha = .82; c.fillStyle = '#fffaf0'; rr(o[0], o[1], w, h, 6); c.fill(); c.globalAlpha = 1; c.fillStyle = '#12261f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, o[1] + f * .62); if (deux) { c.fillStyle = '#4a4633'; c.font = `500 ${f * .84}px Atkinson, sans-serif`; c.fillText(d, x, o[1] + f * 1.62); } }); c.globalAlpha = 1;
    bord(c, s); 
    // à gauche, toujours visibles : le nom et le blason de chaque famille
    B.forEach(b => { const y0 = Math.max(HAUT * k + 4, Y(b.y + b.h0)), y1 = Math.min(H - 6, Y(b.y + b.h1)); if (y1 - y0 < 26) return; const y = (y0 + y1) / 2, w = GAU(), h = Math.min(y1 - y0 - 6, 122 * k), bl = h > 74 * k; c.fillStyle = b.c; rr(6, y - h / 2, w - 8, h, 10); c.fill(); c.strokeStyle = '#f3e6bd'; c.lineWidth = 2; rr(10, y - h / 2 + 4, w - 16, h - 8, 7); c.stroke(); if (bl) { const z = h - 40 * k; c.drawImage(BROD.blason(b.i), w / 2 - z / 2.2 - 1, y - h / 2 + 7, z / 1.1, z); } c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; let f = 21 * k; c.font = `400 ${f}px "Young Serif", serif`; const m = c.measureText(b.nom).width; if (m > w - 26) c.font = `400 ${f * (w - 26) / m}px "Young Serif", serif`; c.fillText(b.nom, w / 2 - 1, bl ? y + h / 2 - 20 * k : y + 1); });
    // en haut : les dates
    c.fillStyle = '#3c2a12'; c.fillRect(0, 0, W, HAUT * k); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f7e9c3'; c.font = `700 ${17 * k}px Atkinson, sans-serif`; dates.forEach(([y, x]) => { if (x > 30 && x < W - 24) c.fillText(y, x, HAUT * k / 2 + 1); });
  }
  const PXT = () => clamp(parseFloat(getComputedStyle(document.documentElement).fontSize) / 18, 1, 1.25), GAU = () => (SMALL() ? 92 : 138) * PXT();
  function bord(c, s) { const im = BROD.bordure(), h = 150 * s, l = h * 4; [BOX[1] - 150, BOX[3]].forEach(y => { const v = Y(y); if (v > H || v + h < 0) return; for (let x = X(BOX[0]) % l - l; x < W; x += l) c.drawImage(im, x, v, l + .7, h); }); }
  const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const cadre = (x0, y0, x1, y1, tout) => { const g = GAU(), t = HAUT * PXT(), s = (tout ? Math.min : Math.max)((W - g - 20) / (x1 - x0), (H - t - 10) / (y1 - y0)); return { x: (x0 + x1) / 2 - g / 2 / s, y: (y0 + y1) / 2 - t / 2 / s, s }; };
  const all = () => cadre(-60, BOX[1] - 100, BOX[2], BOX[3] + 100, true), mini = () => all().s;
  const debut = () => { if (!SMALL()) return all(); const s = (H - HAUT * PXT()) / (BOX[3] - BOX[1] + 60), z = Math.max(s, .17); return { s: z, x: BOX[2] - W / 2 / z, y: (BOX[1] + BOX[3]) / 2 - HAUT / 2 / z }; };
  const lim = () => { V.s = clamp(V.s, mini() * .95, 3); V.x = clamp(V.x, BOX[0], BOX[2]); V.y = clamp(V.y, BOX[1], BOX[3]); };
  function flyTo(t, ms = 1200) { cancelAnimationFrame(fly); if (REDUCED) { V = t; redraw(); return; } const a = { ...V }, t0 = performance.now(); const st = n => { const k = clamp((n - t0) / ms, 0, 1), e = ease(k), s = Math.exp(lerp(Math.log(a.s), Math.log(t.s), e)), z = Math.abs(a.s / t.s - 1) < .01 ? e : (1 / a.s - 1 / s) / (1 / a.s - 1 / t.s); V = { x: lerp(a.x, t.x, z), y: lerp(a.y, t.y, z), s }; draw(); if (k < 1) fly = requestAnimationFrame(st); }; fly = requestAnimationFrame(st); }
  function zoom(k, x = W / 2, y = H / 2) { const mx = (x - W / 2) / V.s + V.x, my = (y - H / 2) / V.s + V.y; V.s *= k; lim(); V.x = mx - (x - W / 2) / V.s; V.y = my - (y - H / 2) / V.s; redraw(); }
  const ancetres = id => new Set(ancestorsDist(id).keys());
  function choose(id, move) {
    sel = id; line = null; info.textContent = ''; info.classList.toggle('on', !!id); if (!id) { info.append(el('p', 'fi-0', 'Touche un visage pour savoir qui c’est.')); redraw(); return; }
    const p = P[id], n = by[id]; line = ancetres(id); childrenOf(id).forEach(x => line.add(x)); info.style.setProperty('--b', n ? n.b.c : '#4b5f58'); info.append(medal(p)); const t = el('div'), rel = relPhrase(id); if (rel) t.append(el('p', 'frel', rel)); t.append(el('b', 'fi-n', fullName(p)), el('p', null, lifeSentence(p)));
    const a = el('div', 'acts'); a.append(btn('Lire son histoire', 'main', () => { plein(false); go('fiche', id); }), btn('Fermer', 'quiet', () => choose(null))); t.append(a); info.append(t); if (move && n) { const z = clamp(V.s, n.g ? .6 : 1.3, 2.4); flyTo({ x: n.x - GAU() / 2 / z, y: n.y + (SMALL() ? H * .22 : 70) / z, s: z }); } else redraw();
  }
  const allerA = b => { choose(null); flyTo(SMALL() ? { s: .42, x: Math.max(...b.q.filter(q => q.fil).map(q => q.x)) - W * .1 / .42, y: b.y } : cadre(Math.min(...b.q.map(q => q.x)) - 120, b.y + b.h0 - 30, BOX[2], b.y + b.h1 + 30, true)); };
  function pick(x, y) {
    if (x < GAU()) { const b = B.find(b => y > Y(b.y + b.h0) && y < Y(b.y + b.h1)); if (b) return allerA(b); } let best = null, bd = 1e9; N.forEach(q => { const r = (q.g ? Math.max(14, R1 * V.s * 1.15) : Math.max(8, R2 * V.s * 1.2)), d = Math.hypot(X(q.x) - x, Y(q.y) - y) / r; if (d < 1.15 && d < bd) { bd = d; best = q; } }); choose(best && best.id, best && !best.g && R2 * V.s < 9);
  }
  function size() { const r = cv.parentNode.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; }
  let tendue = false, boite, bp;
  function plein(oui) { if (!boite || grand === oui) return; grand = oui; ecranEntier(boite, oui); bp.textContent = oui ? 'Réduire' : 'Plein écran'; }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) plein(false); }); addEventListener('keydown', e => { if (e.key === 'Escape' && grand) plein(false); });
  function enter(box, opt = {}) {
    build(); plein(false); box.textContent = ''; const bar = el('div', 'tapbar'), q = el('input', null, null, { type: 'search', list: 'dlt', placeholder: 'Trouver quelqu’un', 'aria-label': 'Trouver quelqu’un dans la tapisserie' }), dl = el('datalist', null, null, { id: 'dlt' }), idx = {};
    IDS.forEach(id => { const t = fullName(P[id]) + (years(P[id]) ? ' (' + years(P[id]) + ')' : ''); idx[t] = id; const o = el('option'); o.value = t; dl.append(o); });
    q.addEventListener('change', () => { const v = q.value.trim(); if (!v) return; const id = idx[q.value] || IDS.find(i => norm(fullName(P[i])).includes(norm(v))); if (id) choose(id, true); else toast('Personne de ce nom dans l’arbre'); });
    bp = btn('Plein écran', 'main', () => plein(!grand)); bar.append(q, dl, btn('Voir tout', '', () => { choose(null); flyTo(all()); }), bp);
    boite = el('div', 'tap lin'); cv = el('canvas', null, null, { tabindex: '0', role: 'img', 'aria-label': 'Tapisserie de toute la famille, une bande par nom de famille, du passé à gauche vers aujourd’hui à droite. Le champ au-dessus permet de trouver quelqu’un.' }); cx = cv.getContext('2d');
    const z = el('div', 'mapz'), ic = (t, n, k) => { const b = el('button', null, t, { type: 'button', 'aria-label': n }); b.addEventListener('click', () => flyTo({ ...V, s: clamp(V.s * k, mini(), 3) }, 350)); return b; }; z.append(ic('+', 'Agrandir', 1.9), ic('−', 'Réduire', 1 / 1.9)); info = el('div', 'faninfo', null, { 'aria-live': 'polite' }); boite.append(cv, z, info, bp.cloneNode(true)); const sortie = boite.lastChild; sortie.className = 'btn main tapsort'; sortie.textContent = 'Réduire'; sortie.addEventListener('click', () => plein(false));
    box.append(bar, boite, el('p', 'fanp', `Le passé est à gauche, aujourd’hui à droite. Chaque bande est une famille : touche son blason pour t’en approcher. Les grands portraits suivent le nom de père en fils, les petits points sont les autres personnes. Deux anneaux montrent un mariage entre deux familles. ${D.blasons || 'Les blasons sont imaginés : ce ne sont pas d’anciennes armoiries.'}`));
    gestes(cv, { pan: (dx, dy) => { cancelAnimationFrame(fly); V.x -= dx / V.s; V.y -= dy / V.s; lim(); redraw(); }, zoom: (k, x, y) => { cancelAnimationFrame(fly); zoom(k, x, y); }, tap: pick, moving: x => { cv.style.cursor = x ? 'grabbing' : 'grab'; } });
    requestAnimationFrame(() => {
      size(); if (!W) return; V = debut(); choose(null); if (opt.id) { const b = B.find(b => b.l.some(l => l.id === opt.id)); if (b) allerA(b); else choose(opt.id, true); } else if (!tendue && !REDUCED) { tendue = true; pousse = 0; const t0 = performance.now(), st = n => { pousse = clamp((n - t0) / 1900, 0, 1); draw(); if (pousse < 1) requestAnimationFrame(st); }; requestAnimationFrame(st); }
      new ResizeObserver(() => { if (!boite.isConnected) return; const a = W, h = H; size(); if (!W) return; if (Math.abs(a - W) + Math.abs(h - H) > 90) V = debut(); redraw(); }).observe(boite); document.fonts && document.fonts.ready.then(redraw);
    });
  }
  return { enter, sortir: () => plein(false), fleurs: () => (tile || (tile = BROD.fond())).toDataURL('image/jpeg', .85), stats: () => { build(); return { n: N.length, b: B.map(b => [b.nom, b.q.length, Math.round(b.h1 - b.h0)]), box: BOX }; } };
})();
