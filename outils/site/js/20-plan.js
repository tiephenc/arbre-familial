// ===================== Plan 2D de tout l'arbre (une ligne par génération) =====================
const PLAN = (() => {
  const W = 196, H = 78, GX = 26, ROW = 176, LEFT = 230;
  let built = false, pos = {}, bounds = null, moved = false;
  const T = { s: 1, x: 0, y: 0 };
  const wrap = $('#planWrap'), plan = $('#plan');

  function layout() {
    const rows = {};
    IDS.forEach(id => (rows[LAYOUT.gen[id]] = rows[LAYOUT.gen[id]] || []).push(id));
    const gens = Object.keys(rows).map(Number).sort((a, b) => b - a);
    pos = {};
    const X = {}, order = {};
    gens.forEach(g => { order[g] = rows[g].sort((a, b) => LAYOUT.key[a] - LAYOUT.key[b]); order[g].forEach((id, i) => { X[id] = i * (W + GX); }); });
    // voisins : parents, enfants et conjoints
    const nb = id => [...parentsOf(id), ...childrenOf(id)].filter(x => x && x in X);
    const pack = ids => { // garde l'ordre, supprime les chevauchements, conserve le centre
      const want = ids.map(id => X[id]), xs = [];
      ids.forEach((id, i) => { xs[i] = i ? Math.max(want[i], xs[i - 1] + W + GX) : want[i]; });
      for (let i = ids.length - 2; i >= 0; i--) xs[i] = Math.min(xs[i], xs[i + 1] - W - GX);
      const sh = (want.reduce((a, b) => a + b, 0) - xs.reduce((a, b) => a + b, 0)) / ids.length;
      ids.forEach((id, i) => { X[id] = xs[i] + sh; });
    };
    for (let it = 0; it < 14; it++) {
      const seq = it % 2 ? gens.slice().reverse() : gens;
      seq.forEach(g => {
        order[g].forEach(id => {
          const n = nb(id); if (!n.length) return;
          const m = n.reduce((s, x) => s + X[x] + W / 2, 0) / n.length - W / 2;
          X[id] = X[id] * .35 + m * .65;
        });
        // les conjoints restent côte à côte
        order[g].forEach(id => unionsOf(id).forEach(u => { if (u.sp && order[g].includes(u.sp)) { const c = (X[id] + X[u.sp]) / 2, s = id < u.sp ? -1 : 1; if (Math.abs(X[id] - X[u.sp]) > W + GX) { X[id] = c + s * (W + GX) / 2; X[u.sp] = c - s * (W + GX) / 2; } } }));
        order[g].sort((a, b) => X[a] - X[b]);
        pack(order[g]);
      });
    }
    // resserre les colonnes vides communes à toutes les générations (grands vides entre branches)
    const ivs = IDS.map(id => [X[id], X[id] + W]).sort((p, q) => p[0] - q[0]);
    const cuts = []; let end = ivs[0][1];
    ivs.forEach(([x0, x1]) => { if (x0 - end > 2 * (W + GX)) cuts.push([end, x0 - end - 1.5 * (W + GX)]); end = Math.max(end, x1); });
    IDS.forEach(id => { const x = X[id]; X[id] -= cuts.reduce((t, [at, by]) => t + (x >= at ? by : 0), 0); });
    gens.forEach((g, ri) => order[g].forEach(id => { pos[id] = { x: LEFT + X[id], y: 60 + ri * ROW, g }; }));
    let minX = Infinity, maxX = -Infinity, maxY = 0;
    Object.values(pos).forEach(p => { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x + W); maxY = Math.max(maxY, p.y + H); });
    const dx = LEFT - minX;
    Object.values(pos).forEach(p => { p.x += dx; });
    bounds = { w: maxX + dx + 60, h: maxY + 60, gens, rowY: g => 60 + gens.indexOf(g) * ROW };
  }

  function build() {
    layout();
    plan.textContent = '';
    plan.style.width = bounds.w + 'px'; plan.style.height = bounds.h + 'px';
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'links');
    svg.setAttribute('width', bounds.w); svg.setAttribute('height', bounds.h);
    const path = (d, cls) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); if (cls) p.setAttribute('class', cls); svg.appendChild(p); };
    Object.values(F).forEach(f => {
      const a = pos[f.h], b = pos[f.w];
      const kids = f.ch.filter(c => pos[c]);
      let jx, jy;
      if (a && b && a.g === b.g) {
        const [l, r] = a.x < b.x ? [a, b] : [b, a];
        path(`M${l.x + W} ${l.y + H / 2}H${r.x}`, 'couple');
        jx = (l.x + W + r.x) / 2; jy = l.y + H / 2;
        if (r.x - (l.x + W) < 4) jy = l.y + H;
      } else if (a || b) { const p = a || b; jx = p.x + W / 2; jy = p.y + H; }
      else return;
      if (!kids.length) return;
      const top = Math.min(...kids.map(c => pos[c].y));
      const barY = top - 34;
      const cxs = kids.map(c => pos[c].x + W / 2);
      path(`M${jx} ${jy}V${barY}`);
      path(`M${Math.min(jx, ...cxs)} ${barY}H${Math.max(jx, ...cxs)}`);
      kids.forEach(c => path(`M${pos[c].x + W / 2} ${barY}V${pos[c].y}`));
    });
    plan.appendChild(svg);
    bounds.gens.forEach(g => {
      const lb = el('div', 'gen-label', genShort(g)); lb.style.top = (bounds.rowY(g) + H / 2 - 14) + 'px'; lb.style.left = '20px';
      plan.appendChild(lb);
    });
    IDS.forEach(id => {
      const p = P[id], q = pos[id];
      const c = el('button', 'pcard' + (LAYOUT.direct.has(id) ? ' direct' : '') + (id === D.root ? ' root' : ''), null, { 'data-id': id });
      c.style.left = q.x + 'px'; c.style.top = q.y + 'px';
      const t = el('span', 't'); t.appendChild(el('span', 'n', fullName(p)));
      const y = years(p); if (y) t.appendChild(el('span', 'y', y));
      t.style.display = 'grid';
      c.append(medal(p), t);
      c.addEventListener('click', e => { if (moved) { e.preventDefault(); return; } openSheet(id); });
      plan.appendChild(c);
    });
    built = true;
  }
  function apply() { plan.style.transform = `translate(${T.x}px, ${T.y}px) scale(${T.s})`; }
  function fit() {
    const r = wrap.getBoundingClientRect();
    const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top')) || 60;
    T.s = clamp(Math.min(r.width / bounds.w, (r.height - top - 20) / bounds.h), .12, 1);
    T.x = (r.width - bounds.w * T.s) / 2; T.y = top + 10 + Math.max(0, (r.height - top - bounds.h * T.s) / 2 - 10); apply();
  }
  function centerOn(id, s) {
    const q = pos[id]; if (!q) return;
    const r = wrap.getBoundingClientRect();
    const sheetW = !SMALL() && sheetId ? Math.min(500, r.width) : 0;
    T.s = s || Math.max(T.s, .85);
    T.x = (r.width - sheetW) / 2 - (q.x + W / 2) * T.s;
    T.y = (SMALL() && sheetId ? r.height * .22 : r.height / 2) - (q.y + H / 2) * T.s;
    if (!REDUCED) { plan.style.transition = 'transform .6s cubic-bezier(.2,.7,.2,1)'; setTimeout(() => { plan.style.transition = ''; }, 650); }
    apply();
    const c = $(`.pcard[data-id="${id}"]`, plan); if (c) { c.animate([{ boxShadow: '0 0 0 0 rgba(226,180,106,.9)' }, { boxShadow: '0 0 0 18px rgba(226,180,106,0)' }], { duration: 1200, iterations: 2 }); }
  }
  function zoom(k, cx, cy) {
    const r = wrap.getBoundingClientRect();
    cx = cx == null ? r.width / 2 : cx - r.left; cy = cy == null ? r.height / 2 : cy - r.top;
    const ns = clamp(T.s * k, .15, 2.4), q = ns / T.s;
    T.x = cx - (cx - T.x) * q; T.y = cy - (cy - T.y) * q; T.s = ns; apply();
  }
  // Déplacement et zoom
  const pts = new Map(); let last = null, pinch = null, start = null;
  wrap.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015)), e.clientX, e.clientY); else { T.x -= e.deltaX; apply(); } }, { passive: false });
  wrap.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, [e.clientX, e.clientY]); last = [e.clientX, e.clientY]; start = [e.clientX, e.clientY]; moved = false;
  });
  wrap.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; moved = true;
    } else if (last) {
      if (!moved && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 6) { moved = true; wrap.classList.add('drag'); try { wrap.setPointerCapture(e.pointerId); } catch (x) { /* */ } }
      if (moved) { T.x += e.clientX - last[0]; T.y += e.clientY - last[1]; apply(); }
      last = [e.clientX, e.clientY];
    }
  });
  const up = e => { pts.delete(e.pointerId); pinch = null; last = pts.size ? [...pts.values()][0] : null; wrap.classList.remove('drag'); setTimeout(() => { if (!pts.size) moved = false; }, 0); };
  wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
  document.querySelector('.plan-ctrl').addEventListener('click', e => {
    const b = e.target.closest('[data-plan]'); if (!b) return;
    ({ in: () => zoom(1.3), out: () => zoom(1 / 1.3), fit, me: () => centerOn(viewer() || D.root, 1) })[b.dataset.plan]();
  });
  return {
    enter() { if (!built) { build(); fit(); if (T.s < .45) centerOn(viewer() || D.root, .8); } },
    focus(id) { if (!built) { build(); fit(); } requestAnimationFrame(() => centerOn(id)); },
    refresh() { /* les cartes n'affichent pas la parenté : rien à refaire */ },
  };
})();
HOOKS.plan = PLAN;
