// ===================== La carte : où la famille a vécu =====================
const CARTE = (() => {
  const merc = (la, lo) => [lo / 360, Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) / (2 * Math.PI)];
  const KIND = { n: 'Naissance', m: 'Mariage', d: 'Décès' };
  const VUES = [['Le monde', -28, -52, 58, 62], ['La France', 42.4, -4.6, 51.1, 7.8], ['Nantes et le pays de Retz', 46.8, -2.25, 47.55, -1.2], ['Redon et Carentoir', 47.55, -2.4, 47.95, -1.7], ['L’Oise', 49.12, 2.05, 49.62, 2.75], ['Condé et le Nord', 50.15, 3.1, 50.62, 4.0], ['Paris', 48.72, 2.1, 49.0, 2.75], ['L’Angleterre', 50.6, -2.8, 53.4, .7], ['Tlemcen', 34.2, -2.6, 36.2, .9], ['Mayotte', -13.2, 43.8, -11.9, 45.7]];
  let paths = null, places = null, cv, cx, W = 0, H = 0, dpr = 1, V = { x: 0, y: .1, s: 900 }, era = '', sel = null, spots = [], vues = [], VI = null, year = null, raf = 0, fly = 0, routes = [], panel, info;
  function prepare() {
    if (places) return; const by = {}; places = [];
    const add = (e, k, who) => { if (!e || !e.ll) return; const c = e.c || place1(e.place), key = c + '|' + e.ll.map(v => v.toFixed(1)); let p = by[key]; if (!p) { p = by[key] = { n: c, ll: e.ll, xy: merc(...e.ll), ev: [], doc: [] }; places.push(p); } p.ev.push({ k, y: e.y || (EST[who[0]] || null), sure: !!e.y, who, pl: e.place }); };
    IDS.forEach(id => { add(P[id].birth, 'n', [id]); add(P[id].death, 'd', [id]); });
    Object.values(F).forEach(f => { if (f.marr) add(f.marr, 'm', [f.h, f.w].filter(x => x && P[x])); });
    DOCG.filter(g => g.kind === 'carte' && g.ll).forEach(g => { const p = places.find(p => Math.hypot(p.ll[0] - g.ll[0], p.ll[1] - g.ll[1]) < .03); if (p) p.doc.push(g); });
    // trajets : du lieu de naissance d'un parent à celui de son enfant
    IDS.forEach(id => { const b = P[id].birth; if (!b || !b.ll) return; parentsOf(id).forEach(q => { const a = q && P[q] && P[q].birth; if (a && a.ll && Math.hypot(a.ll[0] - b.ll[0], a.ll[1] - b.ll[1]) > .12) routes.push({ a: merc(...a.ll), b: merc(...b.ll), y: b.y || EST[id], id }); }); });
    const poly = r => { const p = new Path2D(); ring(p, r); return p; }, ring = (p, r) => { let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; const m = merc(clamp(y / FOND.k, -84, 84), x / FOND.k); i ? p.lineTo(m[0], -m[1]) : p.moveTo(m[0], -m[1]); } };
    const land = new Path2D(); FOND.pays.forEach(([, rs]) => rs.forEach(r => { ring(land, r); land.closePath(); }));
    const deps = new Path2D(); FOND.deps.forEach(r => { ring(deps, r); deps.closePath(); }); const riv = new Path2D(); FOND.fleuves.forEach(r => ring(riv, r)); paths = { land, deps, riv };
  }
  const sx = p => (p[0] - V.x) * V.s + W / 2, sy = p => H / 2 - (p[1] - V.y) * V.s;
  const evOf = p => p.ev.filter(e => (era === '' || (e.y && e.y >= ERAS[era].a && e.y <= ERAS[era].b)) && (year == null || (e.y && e.y <= year)));
  function draw() {
    raf = 0; if (!W) return; const c = cx, s = V.s;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#bcd5da'; c.fillRect(0, 0, W, H);
    c.save(); c.translate(W / 2 - V.x * s, H / 2 + V.y * s); c.scale(s, s); c.lineJoin = 'round';
    c.fillStyle = '#f3eedd'; c.fill(paths.land, 'evenodd'); c.strokeStyle = '#8c9a86'; c.lineWidth = 1 / s; c.stroke(paths.land);
    if (s > 4500) { c.strokeStyle = 'rgba(120,130,110,.45)'; c.lineWidth = .9 / s; c.stroke(paths.deps); }
    if (s > 2500) { c.strokeStyle = '#7fb0bd'; c.lineWidth = 2 / s; c.stroke(paths.riv); } c.restore();
    routes.forEach(r => {
      const old = year == null ? 0 : year - r.y; if (year != null && old < 0) return; if (era !== '' && !(r.y >= ERAS[era].a && r.y <= ERAS[era].b)) return;
      const ax = sx(r.a), ay = sy(r.a), bx = sx(r.b), by = sy(r.b), d = Math.hypot(bx - ax, by - ay); if (d < 26 || (Math.max(ax, bx) < 0 || Math.min(ax, bx) > W || Math.max(ay, by) < 0 || Math.min(ay, by) > H)) return;
      const nx = -(by - ay) / d, ny = (bx - ax) / d, k = d * .16; c.strokeStyle = branchColor(r.id); c.globalAlpha = year != null && old < 25 ? .95 : .42; c.lineWidth = year != null && old < 25 ? 3.4 : 2;
      c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2 + nx * k, (ay + by) / 2 + ny * k, bx, by); c.stroke();
    }); c.globalAlpha = 1;
    // lieux proches réunis en un seul rond, qui se sépare quand on s'approche
    const L = places.map(p => ({ p, n: evOf(p).length, x: sx(p.xy), y: sy(p.xy) })).filter(o => o.n && o.x > -60 && o.x < W + 60 && o.y > -60 && o.y < H + 60).sort((a, b) => b.n - a.n), rad = n => 13 + Math.min(24, Math.sqrt(n) * 1.9);
    spots = []; L.forEach(o => { const g = spots.find(g => Math.hypot(g.x - o.x, g.y - o.y) < g.r + 15); if (g) { g.all.push(o.p); g.n += o.n; g.r = rad(g.n); } else spots.push({ x: o.x, y: o.y, n: o.n, r: rad(o.n), p: o.p, all: [o.p] }); });
    const boxes = []; spots.forEach(g => boxes.push([g.x - g.r, g.y - g.r, 2 * g.r, 2 * g.r]));
    spots.forEach(g => { const on = sel && g.all.includes(sel); c.fillStyle = on ? '#8a3f05' : '#0b574f'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(g.x, g.y, g.r, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.font = `700 ${g.n > 99 ? 15 : 16}px Atkinson, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(g.n, g.x, g.y + 1); });
    // une image du village au-dessus de son rond
    vues = []; if (!VI) VI = villagesEnImages().filter(m => m.ll).map(m => ({ m, xy: merc(...m.ll) })); if (s > 1800 && year == null) VI.forEach(v => {
      const x = sx(v.xy), y = sy(v.xy); if (x < -80 || x > W + 80 || y < -40 || y > H + 80) return; const g = spots.filter(g => Math.hypot(g.x - x, g.y - y) < g.r + 30).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0], px = g ? g.x : x, py = g ? g.y : y, R = g ? g.r : 0, ok = (a, b, w, h) => a > 8 && b > 8 && a + w < W - 8 && b + h < H - 8 && !(a + w > W - 90 && b < 190) && !boxes.some(o => a - 7 < o[0] + o[2] && a + w + 7 > o[0] && b - 7 < o[1] + o[3] && b + h + 7 > o[1]);
      if (g && (g.img = (g.img || 0) + 1) > (SMALL() ? 2 : 3)) return;
      let q = null; for (const k of SMALL() ? [76, 58] : [116, 84]) { const w = v.m.w > v.m.h ? k : k * .66, h = w * v.m.h / v.m.w; for (const d of [12, 44, 84]) { for (const a of [-90, -60, -120, -30, -150, 0, 180, 60, 120, 90]) { const u = Math.cos(a * Math.PI / 180), z = Math.sin(a * Math.PI / 180), A = px + u * (R + d + w / 2) - w / 2, B = py + z * (R + d + h / 2) - h / 2; if (ok(A, B, w, h)) { q = [A, B, w, h]; break; } } if (q) break; } if (q) break; } if (!q) return; const [, , w, h] = q;
      if (!v.im) { v.im = new Image(); v.im.onload = redraw; ouvrir(v.m.th).then(u => { v.im.src = u; }, () => {}); } if (!v.im.complete || !v.im.naturalWidth) return;
      boxes.push([q[0], q[1], w, h]); vues.push({ x: q[0], y: q[1], w, h, m: v.m }); c.strokeStyle = 'rgba(18,38,31,.55)'; c.lineWidth = 1.5; c.beginPath(); { const mx = q[0] + w / 2, my = q[1] + h / 2, d = Math.hypot(mx - px, my - py) || 1; c.moveTo(px + (mx - px) / d * R, py + (my - py) / d * R); c.lineTo(mx, my); } c.stroke(); c.save(); c.shadowColor = 'rgba(18,38,31,.45)'; c.shadowBlur = 8; c.shadowOffsetY = 3; c.fillStyle = '#fff'; c.fillRect(q[0] - 5, q[1] - 5, w + 10, h + 10); c.restore(); c.drawImage(v.im, q[0], q[1], w, h);
    });
    c.font = '650 17px Atkinson, sans-serif'; c.textAlign = 'left'; c.lineJoin = 'round';
    spots.forEach(g => { const t = nomGroupe(g), w = c.measureText(t).width; for (const b of [[g.x + g.r + 6, g.y - 11], [g.x - g.r - 6 - w, g.y - 11], [g.x - w / 2, g.y + g.r + 4], [g.x - w / 2, g.y - g.r - 26]]) { const q = [b[0], b[1], w, 22]; if (q[0] < 4 || q[0] + w > W - 4 || boxes.some(o => q[0] < o[0] + o[2] && q[0] + q[2] > o[0] && q[1] < o[1] + o[3] && q[1] + q[3] > o[1])) continue; boxes.push(q); c.lineWidth = 5; c.strokeStyle = 'rgba(250,248,240,.95)'; c.strokeText(t, q[0], q[1] + 12); c.fillStyle = '#12261f'; c.fillText(t, q[0], q[1] + 12); break; } });
  }
  const PAYS = /Angleterre|Allemagne|Belgique|Suisse|Algérie|Mayotte|Comores|Guadeloupe|La Réunion/;
  function nomGroupe(g) { // un rond qui couvre tout un pays porte le nom du pays, pas celui d'un village
    if (g.all.length < 2) return g.p.n; const a = g.all.map(p => p.ll[0]), b = g.all.map(p => p.ll[1]), e = Math.max(Math.max(...a) - Math.min(...a), Math.max(...b) - Math.min(...b)); if (e < 1.2) return g.p.n + ' et alentours';
    const t = g.p.ev[0].pl || '', m = PAYS.exec(t), d = t.split(',').pop().trim(); return m ? m[0] : e > 3 ? 'France' : d;
  }
  const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const fit = b => { const a = merc(b[0], b[1]), z = merc(b[2], b[3]); return { x: (a[0] + z[0]) / 2, y: (a[1] + z[1]) / 2, s: Math.min(W / (z[0] - a[0]), H / (z[1] - a[1])) * .92 }; };
  function flyTo(t, ms = 1100) {
    cancelAnimationFrame(fly); if (REDUCED) { V = t; redraw(); return Promise.resolve(); }
    const a = { ...V }, t0 = performance.now(), far = Math.hypot((t.x - a.x), (t.y - a.y)) * Math.min(a.s, t.s) / W, dip = Math.min(1.6, far * .35);
    return new Promise(ok => { const step = n => { const k = clamp((n - t0) / ms, 0, 1), e = ease(k); const s = Math.exp(lerp(Math.log(a.s), Math.log(t.s), e) - dip * Math.sin(Math.PI * k)), z = a.s === t.s ? e : clamp((1 / a.s - 1 / Math.exp(lerp(Math.log(a.s), Math.log(t.s), e))) / (1 / a.s - 1 / t.s), 0, 1); V = { x: lerp(a.x, t.x, z), y: lerp(a.y, t.y, z), s }; draw(); k < 1 ? fly = requestAnimationFrame(step) : ok(); }; fly = requestAnimationFrame(step); });
  }
  const limit = () => { V.s = clamp(V.s, 300, 400000); V.x = clamp(V.x, -.5, .5); V.y = clamp(V.y, -.35, .4); };
  function zoom(k, x = W / 2, y = H / 2) { const mx = (x - W / 2) / V.s + V.x, my = V.y - (y - H / 2) / V.s; V.s *= k; limit(); V.x = mx - (x - W / 2) / V.s; V.y = my + (y - H / 2) / V.s; redraw(); }
  function show(p) {
    sel = p; panel.textContent = ''; panel.hidden = !p; if (!p) { redraw(); return; }
    const evs = evOf(p).sort((a, b) => (a.y || 9999) - (b.y || 9999)), ys = evs.map(e => e.y).filter(Boolean);
    const h = el('div', 'mp-h'), x = btn('Fermer', 'quiet', () => show(null)); h.append(el('h2', null, p.n), x); panel.append(h);
    const nb = k => evs.filter(e => e.k === k).length; panel.append(el('p', null, [[nb('n'), 'naissance'], [nb('m'), 'mariage'], [nb('d'), 'décès', 'décès']].filter(a => a[0]).map(a => plural(...a)).join(', ') + (ys.length ? ys[0] === ys[ys.length - 1] ? ', en ' + ys[0] : ', de ' + ys[0] + ' à ' + ys[ys.length - 1] : '') + '.'));
    if (p.doc.length) { const g = el('div', 'docs'); p.doc.forEach(d => g.append(docCard(d))); panel.append(g); }
    const l = el('div', 'fam'); let n = 0; const more = () => { evs.slice(n, n + 12).forEach(e => { const a = card(e.who[0], KIND[e.k] + (e.y ? (e.sure ? ' en ' : ' vers ') + e.y : '')); if (e.k === 'm' && e.who[1]) $('.pc-n', a).textContent = shortName(P[e.who[0]]) + ' et ' + shortName(P[e.who[1]]); l.append(a); }); n += 12; m.hidden = n >= evs.length; };
    const m = btn('Voir la suite', '', more); more(); panel.append(l, m); panel.scrollTop = 0; redraw();
  }
  function pick(x, y) {
    const i = vues.find(q => x > q.x - 5 && x < q.x + q.w + 5 && y > q.y - 5 && y < q.y + q.h + 5); if (i) return openBox(i.m.id);
    const g = spots.filter(g => Math.hypot(g.x - x, g.y - y) < g.r + 8).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (!g) return show(null);
    const ls = g.all.map(p => p.ll), b = [Math.min(...ls.map(l => l[0])), Math.min(...ls.map(l => l[1])), Math.max(...ls.map(l => l[0])), Math.max(...ls.map(l => l[1]))];
    if (g.all.length > 1 && Math.max(b[2] - b[0], b[3] - b[1]) > .02) { const p = Math.max(.03, (b[2] - b[0]) * .25, (b[3] - b[1]) * .25), t = fit([b[0] - p, b[1] - p, b[2] + p, b[3] + p]); if (t.s > V.s * 1.25) { show(null); flyTo(t); return; } }
    show(g.p); if (SMALL()) flyTo({ x: g.p.xy[0], y: g.p.xy[1] - H * .2 / V.s, s: V.s }, 500);
  }
  // Voir la famille voyager : les années défilent
  let playing = false;
  async function play(b) {
    if (playing) { playing = false; return; } playing = true; b.textContent = 'Arrêter'; show(null); era = ''; $$('.mapera').forEach(s => { s.value = ''; });
    const ys = places.flatMap(p => p.ev.map(e => e.y)).filter(Boolean), y0 = Math.min(...ys), y1 = new Date().getFullYear(); await flyTo(fit(VUES[1].slice(1)), 700);
    const t0 = performance.now(), T = 26000; let cam = 1;
    await new Promise(ok => { const st = n => { const k = clamp((n - t0) / T, 0, 1); year = Math.round(lerp(y0, y1, k)); info.textContent = year; if (year > 1880 && cam === 1) { cam = 2; flyTo(fit(VUES[0].slice(1)), 2600); } draw(); if (k < 1 && playing && VIEW === 'carte') requestAnimationFrame(st); else ok(); }; requestAnimationFrame(st); });
    year = null; info.textContent = ''; playing = false; b.textContent = 'Voir la famille voyager'; draw();
  }
  function size() { const r = cv.parentNode.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; }
  function enter(vers) {
    prepare(); const v = $('#v-carte'); v.textContent = ''; sel = null; year = null;
    const w = el('div', 'wrap mapwrap'), nb = places.length; w.append(el('h1', null, 'La carte de la famille'), el('p', 'lead', `${nb} lieux où quelqu’un de la famille est né, s’est marié ou est mort. Touche un rond pour voir qui y a vécu, ou une image pour l’agrandir.`));
    const bar = el('div', 'mapbar'), go = el('select', null, null, { 'aria-label': 'Aller vers' }); go.append(new Option('Aller vers…', '')); VUES.forEach((x, i) => go.append(new Option(x[0], i))); go.addEventListener('change', () => { if (go.value !== '') { show(null); flyTo(fit(VUES[go.value].slice(1))); go.value = ''; } });
    const es = el('select', 'mapera', null, { 'aria-label': 'Époque' }); es.append(new Option('Toutes les époques', '')); ERAS.forEach((e, i) => es.append(new Option(e.n + ', ' + e.d, i))); es.value = era; es.addEventListener('change', () => { era = es.value; show(null); });
    const pl = btn('Voir la famille voyager', 'main', () => play(pl)); bar.append(go, es, pl); w.append(bar);
    const box = el('div', 'map'); cv = el('canvas', null, null, { tabindex: '0', role: 'img', 'aria-label': 'Carte des lieux de la famille. La liste des lieux est donnée plus bas.' }); cx = cv.getContext('2d'); info = el('div', 'mapyear', null, { 'aria-live': 'off' });
    const z = el('div', 'mapz glass'); z.append(btn('+', '', () => flyTo({ ...V, s: V.s * 2 }, 350)), btn('−', '', () => flyTo({ ...V, s: Math.max(300, V.s / 2) }, 350))); z.firstChild.setAttribute('aria-label', 'Agrandir'); z.lastChild.setAttribute('aria-label', 'Réduire');
    panel = el('aside', 'mapp'); panel.hidden = true; box.append(cv, info, z, panel); w.append(box);
    const im = villagesEnImages(); if (im.length) { w.append(el('h2', 'vieh', 'Nos villages en images')); const g = el('div', 'docs big'); im.forEach(m => g.append(imageCard(m))); w.append(g); }
    const d = el('details', 'ctx maplist'); d.append(el('summary', null, 'La liste de tous les lieux')); const ul = el('div', 'jobs'); places.slice().sort((a, b) => b.ev.length - a.ev.length).forEach(p => ul.append(btn(p.n + ' (' + p.ev.length + ')', 'tag', () => { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); flyTo({ x: p.xy[0], y: p.xy[1], s: 300000 }).then(() => show(p)); }))); d.append(ul); w.append(d); v.append(w);
    const start = () => { size(); if (!W) return; V = fit(VUES[0].slice(1)); draw(); if (!REDUCED) vers || setTimeout(() => VIEW === 'carte' && !sel && flyTo(fit(VUES[1].slice(1)), 1800), 900); else { V = fit(VUES[1].slice(1)); draw(); } };
    requestAnimationFrame(start); new ResizeObserver(() => { if (box.isConnected && W) { size(); draw(); } }).observe(box);
    gestes(cv, { pan: (dx, dy) => { cancelAnimationFrame(fly); V.x -= dx / V.s; V.y += dy / V.s; limit(); redraw(); }, zoom: (k, x, y) => { cancelAnimationFrame(fly); zoom(k, x, y); }, tap: pick, moving: x => { cv.style.cursor = x ? 'grabbing' : 'grab'; } });
  }
  return { enter, goto(place) { const p = places && places.find(p => p.n === place), z = 300000; if (!p) return; if (SMALL()) $('.map').scrollIntoView({ block: 'center' }); flyTo({ x: p.xy[0], y: p.xy[1] - (SMALL() ? H * .2 / z : 0), s: z }).then(() => show(p)); } };
})();
ENTER.carte = arg => { CARTE.enter(arg); if (arg) setTimeout(() => CARTE.goto(decodeURIComponent(arg)), 1000); };
// Déplacer, pincer, molette : partagé par la carte et la tapisserie
function gestes(c, on) {
  const pts = new Map(); let moved = 0, last = null; c.style.touchAction = 'none';
  const at = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, at(e)); if (pts.size === 1) moved = 0; last = null; on.moving && on.moving(true); });
  c.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) { on.hover && on.hover(...at(e)); return; } const p = at(e), o = pts.get(e.pointerId); pts.set(e.pointerId, p);
    if (pts.size === 1) { const dx = p[0] - o[0], dy = p[1] - o[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) on.pan(dx, dy); }
    else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; moved = 99; if (last) { on.pan(m[0] - last.m[0], m[1] - last.m[1]); on.zoom(d / last.d, ...m); } last = { d, m }; }
  });
  const up = e => { if (!pts.has(e.pointerId)) return; const p = at(e); pts.delete(e.pointerId); last = null; if (!pts.size) { on.moving && on.moving(false); if (moved <= 6 && e.type === 'pointerup') on.tap(...p); } };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', e => { e.preventDefault(); on.zoom(Math.exp(-clamp(e.deltaY, -140, 140) * (e.ctrlKey ? .012 : .0026)), ...at(e)); }, { passive: false });
  c.addEventListener('keydown', e => { const k = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70] }[e.key]; if (k) { on.pan(...k); e.preventDefault(); } else if (e.key === '+' || e.key === '-') { const r = c.getBoundingClientRect(); on.zoom(e.key === '+' ? 1.4 : .7, r.width / 2, r.height / 2); } });
}
