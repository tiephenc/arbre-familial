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
// Plein écran : le bloc remplit la fenêtre, et l'écran entier quand le navigateur le permet
function ecranEntier(bloc, oui) { bloc.classList.toggle('plein', oui); document.body.classList.toggle('fixe', oui); const d = document.documentElement; try { const r = oui ? d.requestFullscreen && d.requestFullscreen() : document.fullscreenElement && document.exitFullscreen(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* le bloc remplit quand même la fenêtre */ } }
