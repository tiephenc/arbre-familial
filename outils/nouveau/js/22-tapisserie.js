// ===================== La tapisserie : toute la famille en une seule image =====================
// En bas, nous. Chaque rang vers le haut est une génération plus ancienne. Les feuilles sont les frères,
// sœurs, oncles et cousins. De loin on lit les noms de famille, de près les prénoms et les dates.
const TAP = (() => {
  const CLAIR = ['#8ec3f3', '#97d69b', '#f0c065', '#eda6cf'], AUTRE = ['#8fdcd4', '#e0c79a', '#d3b7f0'];
  const SC = g => [2, 1.8, 1.6, 1.4, 1.2, 1.05][g] || .92, CW = 122, CH = 148, GAP = 16;
  const ROWY = []; { let y = 0; for (let g = 0; g < 26; g++) { ROWY.push(-y); y += g < 2 ? 800 : g < 5 ? 1050 : 1080; } }
  let N = null, T = [], LK = [], LV = [], NAMES = [], BOX = null, by = {};
  function build() {
    if (N) return; N = []; by = {}; const root = D.root;
    const size = id => countAnc(id), used = new Set();
    const col = (id, k) => k == null ? CLAIR[BRANCH.of[id]] || '#f3ead2' : AUTRE[k % 3];
    // arbre serré : chaque sous-arbre glisse contre son voisin, rang par rang
    function tidy(id, g) {
      if (used.has(id)) return null; used.add(id); const [f, m] = parentsOf(id), subs = [f, m].filter(x => x && P[x]).map(x => tidy(x, g + 1)).filter(Boolean), w = (CW + GAP) * SC(g) / 2;
      const me = { id, g, x: 0, up: [] }; let L = [], R = [], off = 0;
      if (subs.length === 2) { const [a, b] = subs; let d = 0; for (let i = 0; i < Math.min(a.R.length, b.L.length); i++) d = Math.max(d, a.R[i] - b.L[i]); d += 10; const c = d / 2; shift(a, -c); shift(b, c); for (let i = 0; i < Math.max(a.L.length, b.L.length); i++) { L.push(Math.min(a.L[i] ?? 1e9, b.L[i] ?? 1e9)); R.push(Math.max(a.R[i] ?? -1e9, b.R[i] ?? -1e9)); } }
      else if (subs.length) { L = subs[0].L; R = subs[0].R; }
      me.up = subs; return Object.assign(me, { L: [-w, ...L], R: [w, ...R], dx: 0 });
    }
    function shift(t, d) { t.dx = (t.dx || 0) + d; t.L = t.L.map(v => v + d); t.R = t.R.map(v => v + d); }
    function put(t, x, k, child) {
      x += t.dx; const n = { id: t.id, g: t.g, x, y: ROWY[t.g], s: SC(t.g), c: col(t.id, k), n: size(t.id), k, lv: [] }; N.push(n); by[t.id] = by[t.id] || n;
      if (child) LK.push({ a: child, b: n }); t.up.forEach(u => put(u, x, k, n)); return n;
    }
    const main = tidy(root, 0); put(main, 0, null); const row = g => N.filter(n => n.g === g), ext = {}; N.forEach(n => { const w = CW * n.s / 2 + GAP; const e = ext[n.g] || (ext[n.g] = [1e9, -1e9]); e[0] = Math.min(e[0], n.x - w); e[1] = Math.max(e[1], n.x + w); });
    // au pied de l'arbre : frères et sœurs, oncles, tantes et cousins, en grand
    const extra = (id, g, x, c, from, dash) => { const n = { id, g, x, y: ROWY[g], s: SC(g), c, n: 0, lv: [] }; N.push(n); if (!by[id]) by[id] = n; used.add(id); if (from) LK.push({ a: n, b: from, dash }); const w = CW * n.s / 2 + GAP; ext[g][0] = Math.min(ext[g][0], x - w); ext[g][1] = Math.max(ext[g][1], x + w); return n; };
    const W0 = (CW + GAP) * SC(0), W1 = (CW + GAP) * SC(1), doors = [];
    const [fa, mo] = parentsOf(root); let lx = -W0, rx = W0;
    siblingsOf(root).forEach((s, i) => { if (used.has(s.id)) return; const par = parentsOf(s.id).map(x => by[x]).filter(Boolean); const right = i % 2 === 0; extra(s.id, 0, right ? rx : lx, '#f3ead2', par[0] || null); right ? rx += W0 : lx -= W0; });
    [[fa, -1], [mo, 1]].forEach(([p, dir]) => {
      if (!p || !P[p] || !by[p]) return; const base = by[p]; let x1 = base.x + dir * W1 * 1.1, x0 = dir < 0 ? lx : rx;
      const couple = (q, blood) => { const sp = unionsOf(q).map(u => u.sp).filter(s => s && P[s] && !used.has(s)); sp.forEach(s => { const n = extra(s, 1, x1, '#f3ead2', null); if (blood) LK.push({ a: by[q], b: n, side: 1 }); if (countAnc(s) > 2) doors.push([s, n]); x1 += dir * W1; }); };
      couple(p, true);
      siblingsOf(p).forEach(s => { if (used.has(s.id)) return; const gp = parentsOf(s.id).map(x => by[x]).filter(Boolean)[0]; const me = extra(s.id, 1, x1, col(p, null), gp); x1 += dir * W1; const kids = childrenOf(s.id).filter(c => !used.has(c)); if (dir < 0) x0 = Math.min(x0, me.x + kids.length * W0 / 2); else x0 = Math.max(x0, me.x - kids.length * W0 / 2); kids.forEach(c => { extra(c, 0, x0, '#f3ead2', me); x0 += dir * W0; }); couple(s.id, true); });
    });
    // les familles alliées ont leur propre arbre, à côté
    doors.forEach(([id, door], k) => {
      used.delete(id); const t = tidy(id, 1), left = door.x < 0; let d = left ? 1e9 : -1e9; const vals = Object.entries(ext);
      for (let i = 0; i < t.L.length; i++) { for (const g of [i, i + 1, i + 2]) { const e = ext[g]; if (!e) continue; d = left ? Math.min(d, e[0] - t.R[i]) : Math.max(d, e[1] - t.L[i]); } } d += left ? -500 : 500; const n0 = N.length, base = put(t, d - t.dx, k); for (let i = n0; i < N.length; i++) { const n = N[i], w = CW * n.s / 2, e = ext[n.g] || (ext[n.g] = [1e9, -1e9]); e[0] = Math.min(e[0], n.x - w); e[1] = Math.max(e[1], n.x + w); }
      LK.push({ a: door, b: base, dash: 1, side: 1 }); T.push({ id, x: base.x, y: base.y + CH * base.s * .5 + 90, t: 'La famille de ' + firstName(P[id]) }); base.twin = door;
    });
    // tous les autres : des feuilles sur la branche la plus proche
    let front = N.map(n => [n.id, n]); const seen = new Set(N.map(n => n.id));
    while (front.length) { const nx = []; front.forEach(([id, n]) => { const near = [...childrenOf(id).map(c => [c, 1]), ...siblingsOf(id).map(s => [s.id, 0]), ...unionsOf(id).map(u => [u.sp, 0]), ...parentsOf(id).map(x => [x, 0])]; near.forEach(([x, kid]) => { if (!x || !P[x] || seen.has(x)) return; seen.add(x); let h = n; if (kid) { const l = LK.find(l => l.b === n && !l.side); if (l) h = l.a; } h.lv.push(x); nx.push([x, h]); }); }); front = nx; }
    N.forEach(n => { const k = n.lv.length; if (!k) return; const w = (CW + 4) * n.s, room = (ROWY[n.g] - ROWY[n.g + 1]) - CH * n.s * .5 - CH * SC(n.g + 1) * .5 - 70; let cols = 3, sz; for (;; cols++) { sz = w / cols; if (Math.ceil(k / cols) * sz <= room || cols > 14) break; } sz = Math.min(sz, 58 * n.s); const rows = Math.ceil(k / cols);
      n.lv.forEach((id, i) => { const r = Math.floor(i / cols), m = Math.min(cols, k - r * cols), l = { id, x: n.x + ((i % cols) - (m - 1) / 2) * sz, y: n.y - CH * n.s * .5 - 34 - sz * (r + .5), z: sz * .8, c: n.c, h: n, s: sz / CW }; LV.push(l); if (!by[id]) by[id] = l; }); });
    // les noms de famille, lisibles de loin
    N.forEach(n => { const l = LK.find(l => l.b === n && !l.side && !l.dash), nm = (P[n.id].last || '').replace(/\s*\(.*/, ''); if (nm && /^\p{L}/u.test(nm) && (!l || norm(P[l.a.id].last) !== norm(P[n.id].last))) { let c = 0, x = n, top = n; while (x) { c++; top = x; x = N.find(q => q.id === parentsOf(x.id)[0]); } NAMES.push({ n, t: nm, w: n.n + c * 3 + (n.g < 2 ? 900 : 0) }); } }); NAMES.sort((a, b) => b.w - a.w);
    LK.forEach(l => { l.w = l.side || l.dash ? 6 : 5 + Math.sqrt(l.b.n) * 2.6; });
    const xs = N.map(n => n.x), g = Math.max(...N.map(n => n.g)); const x0 = Math.min(...xs) - 560, x1 = Math.max(...xs) + 560; BOX = [x0 - (x1 - x0) * .17, ROWY[g] - 620, x1, 760]; decor(); // à gauche, la place des étiquettes de générations
  }
  // ---------- dessin ----------
  let cv, cx, W = 0, H = 0, dpr = 1, V = { x: 0, y: 0, s: .05 }, raf = 0, fly = 0, sel = null, line = null, grow = 1, info, tile = null, IM = {};
  const X = x => (x - V.x) * V.s + W / 2, Y = y => (y - V.y) * V.s + H / 2;
  // ---------- décor brodé : scène au pied de l'arbre, blasons en haut, arbres et bêtes dans les vides ----------
  let pat = null, SCN = [], ARM = [], GND = 0, BB = 900, TITRE = null;
  function decor() {
    const wide = BOX[2] - BOX[0], cx0 = (BOX[0] + BOX[2]) / 2, u = clamp(wide / 40000, .5, 1.3), top = BOX[1]; BB = 1000 * u; SCN = []; ARM = [];
    // en haut : le nom et les blasons des familles, rangés dans l'ordre des branches de l'arbre
    const list = BRANCH.gp.map((g, i) => g && by[g] ? { i, id: g, x: by[g].x, y: by[g].y, t: branchName(i) } : null).filter(Boolean).concat(T.map((t, i) => ({ i: 4 + i % 2, id: t.id, x: t.x, y: t.y, t: t.t.replace('La famille de ', 'Famille de ') }))).sort((a, b) => a.x - b.x);
    const h = 3000 * u, step = wide / (list.length + .6); list.forEach((a, k) => ARM.push({ ...a, bx: BOX[0] + step * (k + .8), by: top - 1900 * u, h })); BOX[1] = top - 6600 * u; TITRE = { x: cx0, y: BOX[1] + 1450 * u, f: 1150 * u };
    // au pied : une prairie et la vie de nos ancêtres
    GND = BOX[3] + 2500 * u; BOX[3] = GND + 1300 * u; const L = ['chene', 'chateau', '!cerf', 'vigne', 'laboureur', '!chien', 'gerbe', 'oranger', '-lapin', '', 'dame', '!licorne', 'oranger', 'clocher', '-chien', 'roue', 'chene', '!renard', 'barque', 'oranger'];
    const dx = wide / (L.length + .4); L.forEach((k, i) => { if (!k || Math.abs(BOX[0] + dx * (i + .7) - by[D.root].x) < 1500 * u) return; const a = /^[!-]/.test(k), n = k.replace(/^[!-]/, ''), H0 = (a ? { cerf: 1900, licorne: 2000, chien: 1250, lapin: 950, renard: 1100 }[n] : { chene: 3300, oranger: 2900, chateau: 3300, clocher: 3200, dame: 2600, laboureur: 2600, gerbe: 2000, vigne: 2500, roue: 1900, barque: 2500 }[n]) * u; SCN.push({ k: n, a, f: k[0] === '-' ? -1 : 1, x: BOX[0] + dx * (i + .7), y: GND + ((i * 7) % 5) * 90 * u, h: H0 }); });
    // dans les vides de la tenture : jamais sur une personne ni sur une branche
    const Q = 260, occ = new Set(), mark = (x, y, w, h) => { for (let a = Math.floor((x - w) / Q); a <= Math.floor((x + w) / Q); a++) for (let b = Math.floor((y - h) / Q); b <= Math.floor((y + h) / Q); b++) occ.add(a + ',' + b); }, free = (x, y, w, h) => { for (let a = Math.floor((x - w) / Q); a <= Math.floor((x + w) / Q); a++) for (let b = Math.floor((y - h) / Q); b <= Math.floor((y + h) / Q); b++) if (occ.has(a + ',' + b)) return false; return true; };
    N.forEach(n => mark(n.x, n.y, CW * n.s * .6, CH * n.s * .7)); LV.forEach(l => mark(l.x, l.y, l.z * .6, l.z * .6)); T.forEach(q => mark(q.x, q.y, 700, 160));
    LK.forEach(l => { const { a, b } = l, m = lerp(a.y, b.y, .62); for (let i = 0; i <= 24; i++) { const k = i / 24, j = 1 - k; mark(j * j * j * a.x + 3 * j * j * k * a.x + 3 * j * k * k * b.x + k * k * k * b.x, l.side ? lerp(a.y, b.y, k) + (l.dash ? 250 * 4 * k * j : 0) : j * j * j * a.y + 3 * j * j * k * m + 3 * j * k * k * m + k * k * k * b.y, 60, 60); } });
    const R = rnd(23), kinds = [['oranger', 0], ['cerf', 1], ['chene', 0], ['oiseau', 1], ['licorne', 1], ['vigne', 0], ['lapin', 1], ['renard', 1], ['gerbe', 0], ['oiseau', 1], ['chien', 1]]; let c = 0;
    [2600, 1900, 1300, 850].forEach((H1, pass) => { for (let i = 0; i < 700 && c < 90; i++) { const [k, a] = kinds[c % kinds.length], H = H1 * u * (a ? .62 : 1), W1 = H * (a ? 1.22 : .77), x = lerp(BOX[0] + W1, BOX[2] - W1, R()), y = lerp(top + 1500 * u, 300, R()); if (!free(x, y - H / 2, W1 * .62, H * .62)) continue; mark(x, y - H / 2, W1 * (.9 + pass * .2), H * .8); SCN.push({ k, a, f: R() > .5 ? 1 : -1, x, y, h: H }); c++; } });
  }
  function scene(s) {
    const c = cx, [x0, , x1] = BOX, u = BB / 1000;
    // prairie
    c.fillStyle = '#2f5a45'; c.beginPath(); c.moveTo(X(x0), Y(GND - 500 * u)); for (let i = 0; i <= 40; i++) c.lineTo(X(lerp(x0, x1, i / 40)), Y(GND - 420 * u + Math.sin(i * .9) * 130 * u)); c.lineTo(X(x1), Y(BOX[3])); c.lineTo(X(x0), Y(BOX[3])); c.fill(); if (pat) { c.save(); c.clip(); c.globalAlpha = .55; c.fillStyle = pat; c.fill(); c.restore(); }
    c.strokeStyle = '#86a47a'; c.lineWidth = Math.max(1.2, 40 * s); c.beginPath(); for (let i = 0; i <= 40; i++) { const x = X(lerp(x0, x1, i / 40)), y = Y(GND - 420 * u + Math.sin(i * .9) * 130 * u); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    // le tronc, enraciné sous la première personne
    const r = by[D.root], tx = X(r.x), ty = Y(r.y), gy = Y(GND + 250 * u), tw = Math.max(3, 230 * s); c.fillStyle = '#6d4a30'; c.beginPath(); c.moveTo(tx - tw * .5, ty); c.quadraticCurveTo(tx - tw * .5, gy - tw * 2, tx - tw * 2.6, gy); c.quadraticCurveTo(tx - tw, gy - tw * .4, tx, gy + tw * .3); c.quadraticCurveTo(tx + tw, gy - tw * .4, tx + tw * 2.6, gy); c.quadraticCurveTo(tx + tw * .5, gy - tw * 2, tx + tw * .5, ty); c.fill(); c.strokeStyle = '#a87f35'; c.lineWidth = Math.max(1, 26 * s); c.stroke();
    SCN.forEach(q => { const h = q.h * s, w = h * (q.a ? 210 / 172 : 200 / 260), x = X(q.x), y = Y(q.y); if (h < 5 || x + w < 0 || x - w > W || y < 0 || y - h > H) return; const im = q.a ? BROD.bete(q.k) : BROD.decor(q.k); c.save(); c.translate(x, y); c.scale(q.f, 1); c.globalAlpha = q.y >= GND ? 1 : .82; c.drawImage(im, -w / 2, -h * .97, w, h); c.restore(); });
    ARM.forEach(q => { const h = q.h * s, w = h / 1.1, x = X(q.bx), y = Y(q.by); if (x + w < 0 || x - w > W || y + h < 0 || y - h > H) return; c.drawImage(BROD.blason(q.i), x - w / 2, y - h * .72, w, h); const f = clamp(q.h * .17 * s, 11, 90); if (h > 34) BROD.ruban(c, q.t, x, y + h * .28 + f * 1.1, f, step() * s * .9); });
    if (TITRE.f * s > 7) { const y = Y(TITRE.y); if (y > -200 && y < H + 200) BROD.ruban(c, 'Notre famille', X(TITRE.x), y, clamp(TITRE.f * s, 15, 160)); }
  }
  const step = () => ARM.length > 1 ? ARM[1].bx - ARM[0].bx : 9e3;
  function rr(x, y, w, h, r) { cx.beginPath(); cx.roundRect(x, y, w, h, r); }
  function txt(t, x, y, w, f, wt = 600) { cx.font = `${wt} ${f}px Atkinson, sans-serif`; const m = cx.measureText(t).width; if (m > w) { cx.font = `${wt} ${Math.max(11, f * w / m)}px Atkinson, sans-serif`; if (f * w / m < 11) { while (t.length > 3 && cx.measureText(t + '…').width > w) t = t.slice(0, -1); t += '…'; } } cx.fillText(t, x, y); }
  function face(id, x, y, r, c) {
    const p = P[id], ph = photoOf(p); cx.save(); cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fillStyle = BRANCH.of[id] != null ? branchColor(id) : '#4b5f58'; cx.fill();
    if (ph) { let im = IM[ph.m.id]; if (!im) { im = IM[ph.m.id] = new Image(); im.onload = redraw; im.src = ph.m.th; } if (im.complete && im.naturalWidth) { const b = cropBox({ w: im.naturalWidth, h: im.naturalHeight }, ph.crop, 2 * r); cx.clip(); cx.drawImage(im, x - r + b.x, y - r + b.y, b.w, b.h); cx.restore(); return; } }
    { const F = PORTRAIT.sorte(id) === 'imagine' && PORTRAIT.fiche(id), [X, Y, s] = F && F.bebe ? [200, 300, 330] : F ? [200, 208, 235] : [200, 222, 300], n = PORTRAIT.toile(id, 200), k = 2 * r / s; cx.clip(); cx.drawImage(n, x - X * k, y - Y * k, 400 * k, 500 * k); cx.restore(); }
  }
  function draw() {
    raf = 0; if (!W || !N) return; const c = cx, s = V.s; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!tile) tile = BROD.fond(); pat = c.createPattern(tile, 'repeat'); const k0 = Math.pow(2, Math.round(Math.log2(.46 / s))) * s; pat.setTransform(new DOMMatrix([k0, 0, 0, k0, X(0), Y(0)])); c.fillStyle = pat; c.fillRect(0, 0, W, H); if (s < .1) { c.fillStyle = `rgba(16,40,34,${clamp(.42 - s * 4, 0, .3)})`; c.fillRect(0, 0, W, H); }
    // bordure tissée : rinceaux, fruits et oiseaux
    const b = BB, [x0, y0, x1, y1] = BOX; scene(s);
    c.fillStyle = '#0c1d19'; c.fillRect(0, 0, W, Math.max(0, Y(y0 - b))); c.fillRect(0, Y(y1 + b), W, H); c.fillRect(0, 0, Math.max(0, X(x0 - b)), H); c.fillRect(X(x1 + b), 0, W, H);
    { const im = BROD.bordure(), B = b * s, side = (px, py, len, rot) => { const n = Math.max(1, Math.round(len / (4 * b))), l = len / n * s; c.save(); c.translate(X(px), Y(py)); c.rotate(rot); for (let i = 0; i < n; i++) { const a = rot ? Y(py) + (rot > 0 ? 1 : -1) * i * l : X(px) + i * l, z = rot ? H : W; if (Math.max(a, a + (rot < 0 ? -l : l)) < 0 || Math.min(a, a + (rot < 0 ? -l : l)) > z) continue; c.drawImage(im, i * l, 0, l + .7, B); } c.restore(); };
      side(x0, y0 - b, x1 - x0, 0); side(x0, y1, x1 - x0, 0); side(x0, y0, y1 - y0, Math.PI / 2); side(x1, y1, y1 - y0, -Math.PI / 2); [[x0 - b, y0 - b], [x1, y0 - b], [x0 - b, y1], [x1, y1]].forEach(([u, v]) => c.drawImage(BROD.coin(), X(u), Y(v), B, B)); }
    const gmax = grow * 18, vis = (x, y, m) => X(x) > -m && X(x) < W + m && Y(y) > -m && Y(y) < H + m;
    // branches
    c.lineCap = 'round'; LK.forEach(l => {
      const { a, b: q } = l, e = clamp(gmax - q.g + 1, 0, 1); if (!e) return; const ax = X(a.x), ay = Y(a.y), bx = X(q.x), by_ = Y(q.y); if (Math.max(ax, bx) < -20 || Math.min(ax, bx) > W + 20 || Math.min(ay, by_) > H + 20 || Math.max(ay, by_) < -20) return;
      const on = line && line.has(a.id) && line.has(q.id) && !l.side; c.globalAlpha = line && !on ? .3 : 1; c.strokeStyle = on ? '#ffe08a' : q.c; const lw = Math.min(26, Math.max(on ? 4 : 1.5, l.w * s * (on ? 1.6 : 1.25))); if (l.dash) c.setLineDash([26 * s + 3, 20 * s + 3]);
      c.beginPath(); if (l.side) { const y = (ay + by_) / 2 + (l.dash ? 0 : 0); c.moveTo(ax, ay); if (l.dash) c.bezierCurveTo(lerp(ax, bx, .3), ay + 330 * s, lerp(ax, bx, .7), by_ + 330 * s, bx, by_); else c.lineTo(bx, y); } else { const m = lerp(ay, by_, .62), tx = lerp(ax, bx, e), ty = lerp(ay, by_, e); c.moveTo(ax, ay); c.bezierCurveTo(ax, m, tx, lerp(ay, m, e), tx, ty); }
      if (!l.dash) { const k = c.strokeStyle; c.strokeStyle = '#0c1d19'; c.lineWidth = lw + Math.max(1.6, 9 * s); c.stroke(); c.strokeStyle = k; } c.lineWidth = lw; c.stroke(); c.setLineDash([]);
      if (s > .09 && !l.side && !l.dash && e === 1) { const m = lerp(ay, by_, .62), L = Math.abs(by_ - ay) + Math.abs(bx - ax) * .7, n = Math.min(14, Math.floor(L / (150 * s))), z = 46 * s; for (let i = 1; i < n; i++) { const k = i / n, j = 1 - k, q0 = 3 * j * j * k, q1 = 3 * j * k * k, u = (j * j * j + q0) * ax + (q1 + k * k * k) * bx, v = j * j * j * ay + (q0 + q1) * m + k * k * k * by_; if (u < -40 || u > W + 40 || v < -40 || v > H + 40) continue; const sd = i % 2 ? 1 : -1; c.fillStyle = i % 3 ? '#86a47a' : '#b39a4a'; c.beginPath(); c.ellipse(u + sd * (z * .6 + lw / 2), v - z * .3, z * .62, z * .27, sd * -.6, 0, 7); c.fill(); } }
    }); c.globalAlpha = 1;
    // feuilles
    const lz = 58 * s; LV.forEach(l => { if (gmax < l.h.g + .7 || !vis(l.x, l.y, 60)) return; const z = l.z * s, x = X(l.x), y = Y(l.y), on = sel === l.id; c.globalAlpha = line && !on ? .35 : 1;
      if (z < 22) { c.fillStyle = l.c; c.beginPath(); c.ellipse(x, y, Math.max(1.1, z * .5), Math.max(.8, z * .3), (l.x * 7 % 3) - 1.5, 0, 7); c.fill(); } else { rr(x - z * .56, y - z * .5, z * 1.12, z, z * .3); c.fillStyle = on ? '#ffe08a' : '#eef3e4'; c.fill(); c.fillStyle = '#12261f'; c.textAlign = 'center'; c.textBaseline = 'middle'; if (z > 44) { txt(firstName(P[l.id]), x, y - z * .14, z * 1.02, clamp(z * .26, 11, 20)); if (z > 60) txt(P[l.id].last || '', x, y + z * .18, z * 1.02, clamp(z * .2, 11, 16), 500); } else { c.fillStyle = l.h.c; c.beginPath(); c.arc(x, y, z * .22, 0, 7); c.fill(); } } }); c.globalAlpha = 1;
    // personnes
    N.forEach(n => {
      if (gmax < n.g || !vis(n.x, n.y, 200)) return; const w = CW * n.s * s, h = CH * n.s * s, x = X(n.x), y = Y(n.y), p = P[n.id], on = sel === n.id || (line && line.has(n.id)); c.globalAlpha = (line && !on ? .4 : 1) * clamp(gmax - n.g, 0, 1);
      if (w < 30) { rr(x - w / 2, y - h / 2, w, h, w * .22); c.fillStyle = on ? '#ffe08a' : '#f3ead2'; c.fill(); if (w > 5) { c.fillStyle = n.c; c.fillRect(x - w / 2 + w * .12, y - h * .36, w * .76, h * .2); } return; }
      rr(x - w / 2, y - h / 2, w, h, w * .1); c.fillStyle = on ? '#fff3c9' : '#f8f1de'; c.fill(); c.lineWidth = Math.max(1.5, w * .028); c.strokeStyle = sel === n.id ? '#c25e00' : n.c; c.stroke(); if (w > 60) { const i = w * .035; rr(x - w / 2 + i, y - h / 2 + i, w - 2 * i, h - 2 * i, w * .075); c.lineWidth = Math.max(1, w * .008); c.strokeStyle = '#b8923f'; c.stroke(); }
      const lab = w >= 74, r = lab ? w * .2 : w * .3; face(n.id, x, y - (lab ? h * .24 : 0), r, n.c); if (!lab) return; c.fillStyle = '#12261f'; c.textAlign = 'center'; c.textBaseline = 'middle'; const f = clamp(w * .135, 12, 27); txt(firstName(p) === '?' ? 'Prénom inconnu' : firstName(p), x, y + h * .06, w * .9, f, 700); txt(p.last || '', x, y + h * .06 + f * 1.15, w * .9, f * .92, 600);
      if (w > 96) { c.fillStyle = '#40534b'; txt([(p.birth || {}).y || (EST[n.id] ? 'vers ' + Math.round(EST[n.id] / 10) * 10 : ''), (p.death || {}).y].filter(Boolean).join(' – '), x, y + h * .06 + f * 2.35, w * .9, f * .84, 500); }
    }); c.globalAlpha = 1;
    // noms de famille au loin
    const boxes = []; if (grow >= 1 && s * CW < 80) { c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; for (const m of NAMES) { const w = CW * m.n.s * s; if (w >= 74) continue; const x = X(m.n.x), y = Y(m.n.y) - CH * m.n.s * s * .5 - 13, f = clamp(13 + Math.log2(m.w + 1) * 1.05, 14, 24); if (x < 40 || x > W - 40 || y < 14 || y > H - 10) continue; c.font = `400 ${f}px "Young Serif", serif`; const tw = c.measureText(m.t).width + 12, q = [x - tw / 2, y - f * .62, tw, f * 1.24]; if (boxes.some(o => q[0] < o[0] + o[2] && q[0] + q[2] > o[0] && q[1] < o[1] + o[3] && q[1] + q[3] > o[1])) continue; boxes.push(q); c.lineWidth = 5; c.strokeStyle = 'rgba(12,29,25,.92)'; c.strokeText(m.t, x, y); c.fillStyle = m.n.c; c.fillText(m.t, x, y); if (boxes.length > (SMALL() ? 26 : 70)) break; } }
    let fin = -1e9; T.slice().sort((a, b) => a.x - b.x).forEach(t => { const x = X(t.x), y = Y(t.y), f = clamp(150 * s, 15, 40); if (!vis(t.x, t.y, 200)) return; c.textAlign = 'center'; c.font = `400 ${f}px "Young Serif", serif`; const tw = c.measureText(t.t).width / 2 + 8; if (x - tw < fin) return; fin = x + tw; c.lineWidth = 6; c.strokeStyle = 'rgba(12,29,25,.92)'; c.strokeText(t.t, x, y); c.fillStyle = '#fff'; c.fillText(t.t, x, y); });
    // rangs : quelle génération, vers quelle année
    c.textAlign = 'left'; c.textBaseline = 'middle'; let last = 1e9; if (!(SMALL() && sel)) ROWS.forEach((r, g) => { const y = Y(ROWY[g]); if (y < 16 || y > H - 16 || last - y < 30) return; last = y; if (W < 950 && s < all().s * 1.4) r = (/vers \d+/.exec(r) || [r])[0]; c.font = '600 15px Atkinson, sans-serif'; const w = c.measureText(r).width + 20; rr(8, y - 14, w, 28, 14); c.fillStyle = 'rgba(12,29,25,.86)'; c.fill(); c.fillStyle = '#f3ead2'; c.fillText(r, 18, y + 1); });
  }
  let ROWS = [];
  const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const all = () => { const s = Math.min(W / (BOX[2] - BOX[0] + 2.1 * BB), H / (BOX[3] - BOX[1] + 2.1 * BB)); return { x: (BOX[0] + BOX[2]) / 2, y: (BOX[1] + BOX[3]) / 2, s }; };
  const lim = () => { V.s = clamp(V.s, all().s * .9, 2.4); V.x = clamp(V.x, BOX[0], BOX[2]); V.y = clamp(V.y, BOX[1], BOX[3]); };
  function flyTo(t, ms = 1200) { cancelAnimationFrame(fly); if (REDUCED) { V = t; redraw(); return; } const a = { ...V }, t0 = performance.now(); const st = n => { const k = clamp((n - t0) / ms, 0, 1), e = ease(k), s = Math.exp(lerp(Math.log(a.s), Math.log(t.s), e)), z = Math.abs(a.s / t.s - 1) < .01 ? e : (1 / a.s - 1 / s) / (1 / a.s - 1 / t.s); V = { x: lerp(a.x, t.x, z), y: lerp(a.y, t.y, z), s }; draw(); if (k < 1) fly = requestAnimationFrame(st); }; fly = requestAnimationFrame(st); }
  function zoom(k, x = W / 2, y = H / 2) { const mx = (x - W / 2) / V.s + V.x, my = (y - H / 2) / V.s + V.y; V.s *= k; lim(); V.x = mx - (x - W / 2) / V.s; V.y = my - (y - H / 2) / V.s; redraw(); }
  function choose(id, move) {
    sel = id; line = null; info.textContent = ''; info.classList.toggle('on', !!id); if (!id) { info.append(el('p', 'fi-0', SMALL() ? 'Touche une personne. Écarte deux doigts pour t’approcher.' : 'Clique sur une personne pour savoir qui c’est. Tourne la molette pour t’approcher.')); redraw(); return; }
    const p = P[id], n = by[id], from = n && n.h ? n.h.id : id, up = LK.filter(l => !l.side && !l.dash); line = new Set([id]); for (let c = N.find(q => q.id === from), i = 0; c && i < 40; i++) { line.add(c.id); const l = up.find(l => l.b === c); if (!l) break; c = l.a; }
    info.style.setProperty('--b', branchColor(id)); info.append(medal(p)); const t = el('div'), rel = relPhrase(id); if (rel) t.append(el('p', 'frel', rel)); t.append(el('b', 'fi-n', fullName(p)), el('p', null, lifeSentence(p)));
    const a = el('div', 'acts'); a.append(btn('Lire son histoire', 'main', () => go('fiche', id)), btn('Pas à pas', '', () => { STEP.start(id); morph(() => ENTER.arbre()); }), btn('Fermer', 'quiet', () => choose(null))); t.append(a); info.append(t);
    if (move && n) { const s = Math.max(V.s, 1.15 / n.s * (SMALL() ? .72 : 1)); const z = Math.min(2.4, s); flyTo({ x: n.x, y: n.y + (SMALL() ? H * .31 : 60) / z, s: z }); } else redraw();
  }
  function pick(x, y) {
    const wx = (x - W / 2) / V.s + V.x, wy = (y - H / 2) / V.s + V.y; let best = null, bd = 26 / V.s;
    const f = (n, w, h) => { const d = Math.max(Math.abs(n.x - wx) - w / 2, Math.abs(n.y - wy) - h / 2, 0); if (d < bd || (d === bd && !best)) { bd = d; best = n; } }; N.forEach(n => f(n, CW * n.s, CH * n.s)); if (V.s > .3) LV.forEach(l => f(l, l.z, l.z));
    if (!best) { const a = ARM.find(q => Math.abs(q.bx - wx) < q.h * .5 && Math.abs(q.by - wy) < q.h * .62); if (a) { choose(a.id); flyTo({ x: a.x, y: a.y - 800, s: Math.min(W / 2600, .5) }); return; } choose(null); return; } if (CW * best.s * V.s < 40) { choose(best.id, true); return; } choose(best.id);
  }
  function size() { const r = cv.parentNode.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; }
  let grown = false;
  function enter(box, opt = {}) {
    build(); if (!ROWS.length) { const main = N.filter(n => n.k == null); for (let g = 0; g <= Math.max(...N.map(n => n.g)); g++) { const y = main.filter(n => n.g === g).map(n => EST[n.id]).filter(Boolean).sort((a, b) => a - b), m = y[y.length >> 1]; ROWS.push((['Nous', 'Parents', 'Grands-parents', 'Arrière-grands-parents'][g] || (g + 1) + 'e génération') + (m && g > 1 ? ', vers ' + Math.round(m / 10) * 10 : '')); } }
    box.textContent = '';
    const bar = el('div', 'mapbar'), q = el('input', null, null, { type: 'search', list: 'dlt', placeholder: 'Trouver quelqu’un', 'aria-label': 'Trouver quelqu’un dans la tapisserie' }), dl = el('datalist', null, null, { id: 'dlt' }), idx = {};
    IDS.forEach(id => { const t = fullName(P[id]) + (years(P[id]) ? ' (' + years(P[id]) + ')' : ''); idx[t] = id; const o = el('option'); o.value = t; dl.append(o); });
    q.addEventListener('change', () => { const id = idx[q.value] || IDS.find(i => norm(fullName(P[i])).includes(norm(q.value.trim()))); if (q.value.trim() && id) choose(id, true); else if (q.value.trim()) toast('Personne de ce nom dans l’arbre'); });
    bar.append(q, dl, btn('Voir tout', '', () => { choose(null); flyTo(all()); }), btn('Aller à nous', '', () => { choose(null); flyTo(near()); }));
    const leg = el('div', 'tapleg'); BRANCH.gp.forEach((g, i) => { if (!g || !by[g]) return; const b = btn('Branche ' + branchName(i), 'tag', () => { choose(g); flyTo({ x: by[g].x, y: by[g].y - 700, s: Math.min(W / 2600, .5) }); }); b.style.setProperty('--c', CLAIR[i]); leg.append(b); }); T.forEach((t, i) => { const b = btn(t.t, 'tag', () => { choose(null); flyTo({ x: t.x, y: t.y - 900, s: Math.min(W / 2600, .5) }); }); b.style.setProperty('--c', AUTRE[i % 3]); leg.append(b); });
    const wrap = el('div', 'tap'); cv = el('canvas', null, null, { tabindex: '0', role: 'img', 'aria-label': 'Tapisserie de toute la famille. Le champ au-dessus permet de trouver quelqu’un ; la page Chercher donne la liste.' }); cx = cv.getContext('2d'); const z = el('div', 'mapz glass'); z.append(btn('+', '', () => flyTo({ ...V, s: Math.min(2.4, V.s * 2) }, 350)), btn('−', '', () => flyTo({ ...V, s: Math.max(all().s, V.s / 2) }, 350))); z.firstChild.setAttribute('aria-label', 'Agrandir'); z.lastChild.setAttribute('aria-label', 'Réduire');
    info = el('div', 'faninfo', null, { 'aria-live': 'polite' }); wrap.append(cv, el('div', 'weave'), z, info); box.append(bar, wrap, leg, el('p', 'fanp', `Les ${IDS.length.toLocaleString('fr-FR')} personnes de la famille sont ici. Nous sommes en bas, au pied de l’arbre, et chaque rang au-dessus est une génération plus ancienne. Les feuilles sont les frères, les sœurs, les oncles et les cousins. ${D.blasons || 'Les blasons sont imaginés : ce ne sont pas d’anciennes armoiries.'} Touche un blason pour aller à sa branche.`));
    const near = () => { const s = SMALL() ? W / 1250 : Math.min(W / 1900, H / 2300, .6); return { x: 0, y: -(H / 2 - (SMALL() ? 130 : 150)) / s, s }; };
    gestes(cv, { pan: (dx, dy) => { cancelAnimationFrame(fly); V.x -= dx / V.s; V.y -= dy / V.s; lim(); redraw(); }, zoom: (k, x, y) => { cancelAnimationFrame(fly); zoom(k, x, y); }, tap: pick, moving: x => { cv.style.cursor = x ? 'grabbing' : 'grab'; } });
    requestAnimationFrame(() => {
      size(); if (!W) return; V = SMALL() ? near() : all(); choose(null);
      if (opt.id) { V = all(); choose(opt.id, true); } else if (!grown && !REDUCED) { grown = true; grow = 0; const t0 = performance.now(), st = n => { grow = clamp((n - t0) / 2100, 0, 1); draw(); if (grow < 1) requestAnimationFrame(st); }; requestAnimationFrame(st); }
      new ResizeObserver(() => { if (wrap.isConnected) { size(); redraw(); } }).observe(wrap); document.fonts && document.fonts.ready.then(redraw);
    });
  }
  return { enter, fleurs: () => (tile || (tile = BROD.fond())).toDataURL('image/jpeg', .85), stats: () => { build(); return { n: N.length, lv: LV.length, box: BOX }; } };
})();
