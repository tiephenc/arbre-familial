// ===================== Carte : où la famille a vécu, siècle après siècle =====================
// Fond de carte (FOND, Natural Earth) dessiné sur un canvas ; lieux = naissances, mariages, décès ; documents rattachés.
const CARTE = (() => {
  const cv = $('#mapCv'), ctx = cv.getContext('2d'), view = $('#v-carte');
  const KIND = { n: 'Naissance', m: 'Mariage', d: 'Décès' };
  const COLOR = { n: '#8fcf5c', m: '#e2b46a', d: '#b8a5d8' };
  const merc = ([lon, lat]) => [lon * Math.PI / 180, Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
  let W = 0, H = 0, dpr = 1, V = { x: 0, y: 0, s: 1 }, year = 2100, yMin = 1700, yMax = 2026;
  let ev = [], media = [], places = {}, route = [], sel = null, playing = 0, ready = false, active = false;
  const on = { n: true, m: true, d: true, r: true };
  let land = null, rivers = null;

  // --- données ---
  function prepare() {
    ev = []; media = []; places = {};
    const add = (k, y, ll, place, who) => { if (ll && y) ev.push({ k, y, ll, place, who }); };
    IDS.forEach(id => { const p = P[id]; if (p.birth) add('n', p.birth.y, p.birth.ll, p.birth.place, [id]); if (p.death) add('d', p.death.y, p.death.ll, p.death.place, [id]); });
    Object.values(D.fams).forEach(f => { if (f.marr) add('m', f.marr.y, f.marr.ll, f.marr.place, [f.h, f.w].filter(Boolean)); });
    D.media.forEach(m => {
      const mine = ev.filter(e => e.who.some(w => m.who.includes(w)));
      const e = mine.find(e => e.y === m.year) || mine[0];
      if (e) media.push({ m, ll: e.ll, place: e.place, y: m.year || e.y });
    });
    const key = ll => ll.join();
    const put = (o, what) => {
      const k = key(o.ll), pl = places[k] || (places[k] = { k, ll: o.ll, xy: merc([o.ll[1], o.ll[0]]), names: [], ev: [], md: [] });
      pl.names.push(o.place); pl[what].push(o);
    };
    ev.forEach(e => put(e, 'ev')); media.forEach(m => put(m, 'md'));
    Object.values(places).forEach(pl => {
      const parts = pl.names.slice().sort((a, b) => a.length - b.length)[0].split(',').map(s => s.trim());
      pl.name = (parts.find(s => !/^\d/.test(s)) || parts[0]).replace(/\s*\(.*\)$/, '').replace(/ Arrondissement$/, '');
    });
    // trajets : du lieu de naissance d'un parent à celui de l'enfant
    route = [];
    IDS.forEach(id => {
      const p = P[id], b = p.birth && p.birth.ll; if (!b || !p.famc || !D.fams[p.famc]) return;
      [D.fams[p.famc].h, D.fams[p.famc].w].forEach(par => {
        const q = par && P[par] && P[par].birth && P[par].birth.ll; if (!q || key(q) === key(b)) return;
        route.push({ a: merc([q[1], q[0]]), b: merc([b[1], b[0]]), y: p.birth.y || 0, id });
      });
    });
    const ys = ev.map(e => e.y); yMin = Math.floor(Math.min(...ys) / 10) * 10; yMax = new Date().getFullYear();
    if (year > yMax) year = yMax;
  }
  function buildPaths() {
    const poly = (arr, close) => { const p = new Path2D(); for (let i = 0; i < arr.length; i += 2) { const [x, y] = merc([arr[i], arr[i + 1]]); i ? p.lineTo(x, y) : p.moveTo(x, y); } if (close) p.closePath(); return p; };
    land = FOND.pays.map(a => poly(a, true)); rivers = FOND.fleuves.map(a => poly(a, false));
  }

  // --- affichage ---
  const sx = x => (x - V.x) * V.s + W / 2, sy = y => (V.y - y) * V.s + H / 2;
  const visible = pl => ({ n: pl.ev.filter(e => e.k === 'n' && on.n && e.y <= year).length, m: pl.ev.filter(e => e.k === 'm' && on.m && e.y <= year).length, d: pl.ev.filter(e => e.k === 'd' && on.d && e.y <= year).length });
  const count = c => c.n + c.m + c.d;
  function draw() {
    if (!W || !land) return;
    Object.values(places).forEach(pl => { pl.px = null; });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#171b21'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.setTransform(dpr * V.s, 0, 0, -dpr * V.s, dpr * (W / 2 - V.x * V.s), dpr * (H / 2 + V.y * V.s));
    ctx.fillStyle = '#2b2923'; ctx.strokeStyle = '#6a604c'; ctx.lineWidth = 1 / V.s; ctx.lineJoin = 'round';
    land.forEach(p => { ctx.fill(p); ctx.stroke(p); });
    ctx.strokeStyle = '#4b6f86'; ctx.lineWidth = 1.6 / V.s; rivers.forEach(p => ctx.stroke(p));
    ctx.restore();
    // trajets
    if (on.r) route.forEach(r => {
      if (r.y > year) return;
      const ax = sx(r.a[0]), ay = sy(r.a[1]), bx = sx(r.b[0]), by = sy(r.b[1]);
      if (Math.max(ax, bx) < -50 || Math.min(ax, bx) > W + 50 || Math.max(ay, by) < -50 || Math.min(ay, by) > H + 50) return;
      const mx = (ax + bx) / 2, my = (ay + by) / 2, d = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / (d || 1), ny = (bx - ax) / (d || 1);
      ctx.strokeStyle = BRANCH.color(r.id); ctx.globalAlpha = .55; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx + nx * d * .18, my + ny * d * .18, bx, by); ctx.stroke(); ctx.globalAlpha = 1;
    });
    // lieux
    const labels = [], list = Object.values(places).map(pl => ({ pl, c: visible(pl) })).filter(o => count(o.c) > 0).sort((a, b) => count(b.c) - count(a.c));
    list.forEach(({ pl, c }) => {
      const x = sx(pl.xy[0]), y = sy(pl.xy[1]); if (x < -40 || x > W + 40 || y < -40 || y > H + 40) return;
      const n = count(c), r = 7 + 3.2 * Math.sqrt(n); pl.px = { x, y, r };
      // anneau coloré selon la part de naissances, mariages et décès
      let a0 = -Math.PI / 2; ['n', 'm', 'd'].forEach(k => { if (!c[k]) return; const a1 = a0 + 2 * Math.PI * c[k] / n; ctx.fillStyle = COLOR[k]; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a0, a1); ctx.fill(); a0 = a1; });
      ctx.fillStyle = '#15130f'; ctx.beginPath(); ctx.arc(x, y, r - 4, 0, 7); ctx.fill();
      ctx.fillStyle = '#f4eee3'; ctx.font = '600 12px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), x, y + .5);
      if (sel === pl.k) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, 7); ctx.stroke(); }
      if (pl.md.some(o => o.y <= year)) { ctx.fillStyle = '#f4eee3'; ctx.fillRect(x + r - 3, y - r - 3, 9, 9); ctx.fillStyle = '#15130f'; ctx.fillRect(x + r - 1, y - r - 1, 5, 5); }
      labels.push(pl);
    });
    ctx.font = '500 13.5px Inter, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const boxes = [];
    labels.forEach(pl => {
      const { x, y, r } = pl.px, w = ctx.measureText(pl.name).width, b = [x + r + 6, y - 9, w + 8, 18];
      if (boxes.some(o => b[0] < o[0] + o[2] && b[0] + b[2] > o[0] && b[1] < o[1] + o[3] && b[1] + b[3] > o[1])) return;
      boxes.push(b); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(23,27,33,.9)'; ctx.strokeText(pl.name, b[0] + 2, y); ctx.fillStyle = '#f4eee3'; ctx.fillText(pl.name, b[0] + 2, y);
    });
    $('#mapYearOut').textContent = year >= yMax ? 'aujourd’hui' : 'jusqu’en ' + year;
    $('#mapCount').textContent = list.reduce((s, o) => s + count(o.c), 0) + ' événements · ' + list.length + ' lieux';
  }

  // --- panneau d'un lieu ---
  function openPlace(k) {
    sel = k; const pl = places[k], box = $('#mapPanel');
    if (!pl) { box.hidden = true; draw(); return; }
    box.hidden = false; box.textContent = '';
    const head = el('div', 'mp-head'); head.appendChild(el('h2', null, pl.name));
    const x = el('button', 'icon-btn', '×', { 'aria-label': 'Fermer' }); x.addEventListener('click', () => openPlace(null)); head.appendChild(x); box.appendChild(head);
    const evs = pl.ev.filter(e => on[e.k] && e.y <= year).sort((a, b) => a.y - b.y), mds = pl.md.filter(o => o.y <= year).sort((a, b) => a.y - b.y);
    box.appendChild(el('p', 'mp-sub', `${evs.length} événement${evs.length > 1 ? 's' : ''} · ${mds.length} document${mds.length > 1 ? 's' : ''}`));
    if (evs.length) {
      const ul = el('ul', 'mp-list');
      evs.forEach(e => e.who.forEach((id, i) => {
        if (e.k === 'm' && i) return;
        const li = el('li'), b = el('button', null); b.type = 'button';
        b.appendChild(el('i', null, '', { style: `background:${COLOR[e.k]}` }));
        const who = e.k === 'm' ? e.who.map(w => shortName(P[w])).join(' et ') : shortName(P[id]);
        b.appendChild(el('span', null, `${e.y} · ${KIND[e.k]} — ${who}`));
        b.addEventListener('click', () => openSheet(id, { noFly: true })); li.appendChild(b); ul.appendChild(li);
      }));
      box.appendChild(ul);
    }
    if (mds.length) {
      box.appendChild(el('h3', null, 'Documents et photos'));
      const g = el('div', 'mp-docs');
      mds.forEach(o => {
        const b = el('button', null); b.type = 'button'; b.title = o.m.cap;
        const img = el('img', null, '', { src: o.m.th, alt: o.m.cap, loading: 'lazy' }); b.appendChild(img);
        const cap = el('span', null, (/carte postale/i.test(o.m.cap) ? 'Carte postale · ' : '') + (o.y || '')); b.appendChild(cap);
        b.addEventListener('click', () => openLightbox(o.m.id)); g.appendChild(b);
      });
      box.appendChild(g);
    }
    draw();
  }

  // --- vue : ajuster, zoomer, déplacer ---
  const inFrance = p => p.ll[0] > 41 && p.ll[0] < 50.8 && p.ll[1] > -5.6 && p.ll[1] < 8.6;
  function fit(all) {
    const pts = Object.values(places).filter(p => p.ll[0] > 20 && (all || inFrance(p))).map(p => p.xy); if (!pts.length) return;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const padL = !$('#mapPanel').hidden && W > 760 ? 380 : 0;
    V.s = Math.min((W - 80 - padL) / Math.max(x1 - x0, .02), (H - 220) / Math.max(y1 - y0, .02));
    V.x = (x0 + x1) / 2 + padL / 2 / V.s; V.y = (y0 + y1) / 2 + 20 / V.s; draw();
  }
  function zoom(k, cx = W / 2, cy = H / 2) {
    const ns = clamp(V.s * k, 40, 60000), wx = (cx - W / 2) / V.s + V.x, wy = V.y - (cy - H / 2) / V.s;
    V.s = ns; V.x = wx - (cx - W / 2) / V.s; V.y = wy + (cy - H / 2) / V.s; draw();
  }
  function flyTo(pl, s) {
    V.s = s || Math.max(V.s, 900); V.x = pl.xy[0] - (W > 760 && !$('#mapPanel').hidden ? 190 / V.s : 0); V.y = pl.xy[1] + (W <= 760 && !$('#mapPanel').hidden ? 120 / V.s : 0); draw();
  }
  function hit(x, y) {
    let best = null, bd = 1e9;
    Object.values(places).forEach(pl => { if (!pl.px || !count(visible(pl))) return; const d = Math.hypot(pl.px.x - x, pl.px.y - y); if (d < Math.max(pl.px.r + 8, 22) && d < bd) { bd = d; best = pl; } });
    return best;
  }
  const pts = new Map(); let down = null, moved = false, pinch = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); down = [e.clientX, e.clientY]; moved = false; pinch = 0; });
  cv.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect(), prev = pts.get(e.pointerId);
    if (!prev) { cv.style.cursor = hit(e.clientX - r.left, e.clientY - r.top) ? 'pointer' : 'grab'; return; }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoom(d / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch = d; moved = true; return;
    }
    if (!moved && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) return;
    moved = true; V.x -= (e.clientX - prev[0]) / V.s; V.y += (e.clientY - prev[1]) / V.s; draw();
  });
  const up = e => {
    const r = cv.getBoundingClientRect(); pts.delete(e.pointerId);
    if (e.type === 'pointerup' && !moved && down) { const p = hit(e.clientX - r.left, e.clientY - r.top); openPlace(p ? p.k : null); if (p) flyTo(p, V.s); }
    if (!pts.size) down = null;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0015)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  cv.addEventListener('keydown', e => {
    const st = 60 / V.s;
    if (e.key === 'ArrowLeft') V.x -= st; else if (e.key === 'ArrowRight') V.x += st; else if (e.key === 'ArrowUp') V.y += st; else if (e.key === 'ArrowDown') V.y -= st;
    else if (e.key === '+' || e.key === '=') zoom(1.4); else if (e.key === '-') zoom(1 / 1.4); else return;
    e.preventDefault(); draw();
  });
  view.querySelector('.map-zoom').addEventListener('click', e => {
    const b = e.target.closest('[data-mz]'); if (!b) return;
    b.dataset.mz === 'in' ? zoom(1.6) : b.dataset.mz === 'out' ? zoom(1 / 1.6) : fit(b.dataset.mz === 'all');
  });

  // --- barre : calques et temps ---
  $$('#mapKinds [data-mk]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.mk; on[k] = !on[k]; b.setAttribute('aria-pressed', String(on[k])); if (sel) openPlace(sel); else draw();
  }));
  const sl = $('#mapYear');
  sl.addEventListener('input', () => { year = Number(sl.value); stop(); if (sel) openPlace(sel); else draw(); });
  function stop() { clearInterval(playing); playing = 0; $('#mapPlay').textContent = '▶'; $('#mapPlay').setAttribute('aria-label', 'Lancer la lecture'); }
  $('#mapPlay').addEventListener('click', () => {
    if (playing) return stop();
    if (year >= yMax) year = yMin;
    $('#mapPlay').textContent = '❚❚'; $('#mapPlay').setAttribute('aria-label', 'Mettre en pause');
    playing = setInterval(() => { year = Math.min(yMax, year + 2); sl.value = String(year); draw(); if (year >= yMax) stop(); }, REDUCED ? 30 : 70);
  });
  function resize() {
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); draw();
  }
  new ResizeObserver(resize).observe(cv);
  const hasPlace = id => { const p = P[id]; return !!(p && p.birth && p.birth.ll); };

  return {
    enter() {
      if (!ready) {
        prepare(); buildPaths(); sl.min = String(yMin); sl.max = String(yMax); sl.value = String(year); ready = true;
        const out = Object.values(places).filter(p => p.ll[0] <= 20), bx = $('#mapOut'); bx.textContent = '';
        out.forEach(p => { const b = el('button', 'btn-ghost small', p.name + ' (hors carte)'); b.type = 'button'; b.addEventListener('click', () => openPlace(p.k)); bx.appendChild(b); });
      }
      active = true; resize(); if (!cv.dataset.fit) { cv.dataset.fit = '1'; fit(); }
    },
    leave() { active = false; stop(); },
    focus(id) { if (!ready || !hasPlace(id)) return; const pl = places[P[id].birth.ll.join()]; if (pl) { openPlace(pl.k); flyTo(pl, 1400); } },
    hasPlace,
  };
})();
HOOKS.carte = CARTE;
