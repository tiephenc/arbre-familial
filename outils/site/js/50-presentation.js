// ===================== Mode présentation : visite guidée et vidéo =====================
const PRESENT = (() => {
  const STEP_MS = 7000, INTRO_MS = 5200, OUTRO_MS = 6000;
  let steps = [], idx = 0, playing = false, on = false, timer = 0, idleT = 0;
  let rec = null, recCtx = null, recCanvas = null, chunks = [], recMime = '';
  const ov = { title: null, tA: 0, tWant: 0, sub: null, sA: 0, sWant: 0 };

  function order(full) {
    const direct = IDS.filter(id => LAYOUT.direct.has(id)).sort((a, b) => LAYOUT.sosa[a] - LAYOUT.sosa[b]);
    if (!full) return direct;
    const out = [], seen = new Set();
    const add = id => { if (P[id] && !seen.has(id)) { seen.add(id); out.push(id); } };
    direct.forEach(id => {
      add(id);
      siblingsOf(id).forEach(s => add(s.id));
      unionsOf(id).forEach(u => { if (u.sp && !LAYOUT.direct.has(u.sp)) add(u.sp); });
    });
    IDS.slice().sort((a, b) => LAYOUT.gen[a] - LAYOUT.gen[b]).forEach(add);
    return out;
  }
  function noteOf(p) {
    const n = p.notes[0];
    if (n) { let s = n.split(/(?<=\.)\s/)[0]; if (s.length > 190) s = s.slice(0, 187).replace(/\s\S*$/, '') + '…'; return s; }
    if (p.occu) return p.occu + '.';
    if (p.birth && p.birth.place) return (p.sex === 'F' ? 'Née' : 'Né') + ' à ' + p.birth.place.split(',')[0] + '.';
    return '';
  }
  function placesLine(p) {
    const b = p.birth && p.birth.place ? p.birth.place.split(',')[0] : '', d = p.death && p.death.place ? p.death.place.split(',')[0] : '';
    return [years(p), b && d && b !== d ? b + ' → ' + d : b || d].filter(Boolean).join(' · ');
  }

  function openSetup() {
    $('#psCourt').textContent = `${order(false).length} personnes, les ancêtres directs de ${firstName(P[D.root])} (environ ${Math.ceil(order(false).length * STEP_MS / 60000)} min)`;
    $('#psComplet').textContent = `Les ${IDS.length} personnes de l'arbre (environ ${Math.ceil(IDS.length * STEP_MS / 60000)} min)`;
    $('#presentSetup').hidden = false; $('#psStart').focus();
  }
  $('#psCancel').addEventListener('click', () => { $('#presentSetup').hidden = true; });
  $('#psStart').addEventListener('click', () => start(false));
  $('#psRecord').addEventListener('click', () => start(true));

  async function start(record) {
    $('#presentSetup').hidden = true;
    const full = $('input[name=ps]:checked').value === 'complet';
    closeSheet();
    show('arbre');
    const ok = await TREE.ensure();
    if (!ok) { toast('La présentation a besoin de la 3D, que cet appareil ne permet pas.'); return; }
    steps = [{ type: 'intro' }, ...order(full).map(id => ({ type: 'person', id })), { type: 'outro' }];
    idx = 0; on = true; playing = true;
    document.body.classList.add('presenting');
    $('#present').hidden = false;
    if (!record && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    if (record) startRecording();
    wake();
    go(0);
  }
  function stopAll() {
    clearTimeout(timer); on = false; playing = false;
    $('#present').hidden = true; document.body.classList.remove('presenting');
    $('#pTitleCard').classList.remove('on'); $('#pSub').classList.remove('on');
    if (rec) stopRecording();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  function go(i) {
    clearTimeout(timer);
    idx = clamp(i, 0, steps.length - 1);
    const s = steps[idx];
    $('#pProg').style.width = (idx / (steps.length - 1) * 100) + '%';
    $('#pCount').textContent = idx === 0 ? 'Introduction' : idx === steps.length - 1 ? 'Fin' : idx + ' / ' + (steps.length - 2);
    const tc = $('#pTitleCard'), sub = $('#pSub');
    sub.classList.remove('on'); ov.sWant = 0;
    if (s.type === 'intro' || s.type === 'outro') {
      tc.textContent = '';
      const h = el('h2'); h.append(document.createTextNode(s.type === 'intro' ? 'Notre ' : 'À suivre')); const em = el('em', null, s.type === 'intro' ? 'famille' : '…'); h.appendChild(em);
      const ys = IDS.map(id => (P[id].birth || {}).y).filter(Boolean);
      const txt = s.type === 'intro' ? `${IDS.length} personnes, ${LAYOUT.gens.length} générations, depuis ${Math.min(...ys)}` : 'L’arbre grandit encore. Si vous savez quelque chose, racontez-le !';
      tc.append(h, el('p', null, txt));
      tc.classList.add('on');
      ov.title = { h: s.type === 'intro' ? ['Notre ', 'famille'] : ['À suivre', '…'], p: txt }; ov.tWant = 1;
      TREE.overview(idx === 0 ? 3.5 : 2.5);
      schedule(s.type === 'intro' ? INTRO_MS : OUTRO_MS);
      return;
    }
    tc.classList.remove('on'); ov.tWant = 0;
    const p = P[s.id];
    TREE.flyTo(s.id, REDUCED ? 0 : 2.6);
    const fill = () => {
      sub.textContent = '';
      const box = el('div');
      const rel = relPhrase(s.id); if (rel) box.appendChild(el('div', 'ps-rel', rel));
      box.appendChild(el('div', 'ps-name', fullName(p)));
      const pl = placesLine(p); if (pl) box.appendChild(el('div', 'ps-years', pl));
      const n = noteOf(p); if (n) box.appendChild(el('div', 'ps-note', n));
      sub.append(medal(p), box);
      sub.classList.add('on');
      ov.sub = { id: s.id, rel, name: fullName(p), line: pl, note: n }; ov.sWant = 1;
    };
    setTimeout(() => { if (on && steps[idx] === s) fill(); }, REDUCED ? 0 : 1500);
    schedule(STEP_MS);
  }
  function schedule(ms) { clearTimeout(timer); if (playing) timer = setTimeout(() => { if (idx < steps.length - 1) go(idx + 1); else finish(); }, ms); }
  function finish() { playing = false; $('#pPlay').textContent = '▶'; if (rec) setTimeout(stopAll, 1500); }
  function toggle() {
    playing = !playing;
    $('#pPlay').textContent = playing ? '⏸' : '▶'; $('#pPlay').setAttribute('aria-label', playing ? 'Pause' : 'Lecture');
    if (playing) schedule(2500); else clearTimeout(timer);
  }
  $('#pNext').addEventListener('click', () => go(idx + 1));
  $('#pPrev').addEventListener('click', () => go(idx - 1));
  $('#pPlay').addEventListener('click', toggle);
  $('#pExit').addEventListener('click', stopAll);
  $('#pRec').addEventListener('click', () => { if (rec) stopRecording(); else { startRecording(); go(0); if (!playing) toggle(); } });
  document.addEventListener('keydown', e => {
    if (!on) return;
    const k = e.key;
    if (['ArrowRight', 'PageDown', 'ArrowDown'].includes(k)) go(idx + 1);
    else if (['ArrowLeft', 'PageUp', 'ArrowUp'].includes(k)) go(idx - 1);
    else if (k === ' ' || k === 'k') toggle();
    else if (k === 'Escape') stopAll();
    else return;
    e.preventDefault(); e.stopPropagation(); wake();
  }, true);
  function wake() {
    const pr = $('#present'); pr.classList.remove('idle'); clearTimeout(idleT);
    idleT = setTimeout(() => pr.classList.add('idle'), 3000);
  }
  ['pointermove', 'pointerdown'].forEach(ev => document.addEventListener(ev, () => { if (on) wake(); }));

  // ---------- Enregistrement vidéo ----------
  function pickMime() {
    if (!window.MediaRecorder) return '';
    return ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  }
  function startRecording() {
    recMime = pickMime();
    const src = TREE.canvas();
    if (!recMime || !src || !src.captureStream) { toast('Ce navigateur ne sait pas enregistrer de vidéo. Essaie avec Chrome ou Edge sur ordinateur.'); return; }
    const W = 1920, Hh = 1080;
    recCanvas = document.createElement('canvas'); recCanvas.width = W; recCanvas.height = Hh;
    recCtx = recCanvas.getContext('2d');
    TREE.setOnFrame(cv => drawFrame(cv));
    const stream = recCanvas.captureStream(30);
    chunks = [];
    rec = new MediaRecorder(stream, { mimeType: recMime, videoBitsPerSecond: 8000000 });
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = save;
    rec.start(1000);
    $('#recBadge').hidden = false; $('#pRec').textContent = '■ Arrêter l’enregistrement';
    toast('Enregistrement lancé. Garde cet onglet visible jusqu’à la fin.');
  }
  function stopRecording() {
    if (!rec) return;
    const r = rec; rec = null;
    try { r.stop(); } catch (e) { /* déjà arrêté */ }
    TREE.setOnFrame(null);
    $('#recBadge').hidden = true; $('#pRec').textContent = '● Enregistrer en vidéo';
  }
  function save() {
    const ext = recMime.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: recMime.split(';')[0] });
    const a = el('a'); a.href = URL.createObjectURL(blob);
    a.download = 'presentation-' + norm(D.title).replace(/[^a-z0-9]+/g, '-') + '.' + ext;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast('Vidéo enregistrée dans tes téléchargements (' + ext.toUpperCase() + ').');
  }
  function wrap(ctx, text, maxW) {
    const words = text.split(' '), lines = []; let l = '';
    words.forEach(w => { if (ctx.measureText(l + w).width > maxW && l) { lines.push(l.trim()); l = ''; } l += w + ' '; });
    if (l.trim()) lines.push(l.trim()); return lines;
  }
  function drawFrame(src) {
    const c = recCtx, W = recCanvas.width, Hh = recCanvas.height;
    const sw = src.width, sh = src.height, k = Math.max(W / sw, Hh / sh);
    c.drawImage(src, (W - sw * k) / 2, (Hh - sh * k) / 2, sw * k, sh * k);
    ov.tA += (ov.tWant - ov.tA) * .06; ov.sA += (ov.sWant - ov.sA) * .08;
    if (ov.tA > .01 && ov.title) {
      c.globalAlpha = ov.tA;
      const g = c.createRadialGradient(W / 2, Hh / 2, 0, W / 2, Hh / 2, W * .6); g.addColorStop(0, 'rgba(15,13,10,.5)'); g.addColorStop(1, 'rgba(15,13,10,.85)');
      c.fillStyle = g; c.fillRect(0, 0, W, Hh);
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.font = "400 170px 'Instrument Serif', Georgia, serif";
      const a = ov.title.h[0], b = ov.title.h[1], wa = c.measureText(a).width;
      c.font = "italic 400 170px 'Instrument Serif', Georgia, serif"; const wb = c.measureText(b).width;
      const x0 = W / 2 - (wa + wb) / 2;
      c.textAlign = 'left'; c.fillStyle = '#f4eee3'; c.font = "400 170px 'Instrument Serif', Georgia, serif"; c.fillText(a, x0, Hh / 2);
      c.fillStyle = '#e2b46a'; c.font = "italic 400 170px 'Instrument Serif', Georgia, serif"; c.fillText(b, x0 + wa, Hh / 2);
      c.textAlign = 'center'; c.fillStyle = 'rgba(244,238,227,.85)'; c.font = '400 38px Inter, system-ui, sans-serif'; c.fillText(ov.title.p, W / 2, Hh / 2 + 80);
      c.globalAlpha = 1;
    }
    if (ov.sA > .01 && ov.sub) {
      const s = ov.sub, p = P[s.id];
      c.globalAlpha = ov.sA;
      const bw = 1380, x = (W - bw) / 2, y = Hh - 360 + (1 - ov.sA) * 30;
      c.font = '400 30px Inter, system-ui, sans-serif';
      const noteLines = s.note ? wrap(c, s.note, bw - 330).slice(0, 2) : [];
      const bh = 210 + noteLines.length * 40;
      c.fillStyle = 'rgba(17,15,11,.76)'; c.beginPath(); c.roundRect ? c.roundRect(x, y - (bh - 250), bw, bh, 34) : c.rect(x, y - (bh - 250), bw, bh); c.fill();
      const top = y - (bh - 250);
      const ph = photoOf(p);
      drawPortrait(c, p, x + 140, top + bh / 2, 92, ph ? IMGOK[ph.m.id] : null);
      c.textAlign = 'left'; let ty = top + 66;
      if (s.rel) { c.fillStyle = '#e2b46a'; c.font = '500 24px Inter, system-ui, sans-serif'; c.fillText(s.rel.toUpperCase(), x + 270, ty); ty += 70; } else ty += 30;
      c.fillStyle = '#f4eee3'; c.font = "400 72px 'Instrument Serif', Georgia, serif"; c.fillText(s.name, x + 270, ty); ty += 46;
      if (s.line) { c.fillStyle = 'rgba(244,238,227,.85)'; c.font = '400 30px Inter, system-ui, sans-serif'; c.fillText(s.line, x + 270, ty); ty += 46; }
      c.fillStyle = 'rgba(244,238,227,.68)'; c.font = '400 28px Inter, system-ui, sans-serif';
      noteLines.forEach(l => { c.fillText(l, x + 270, ty); ty += 40; });
      c.globalAlpha = 1;
    }
  }
  return { open: openSetup, running: () => on };
})();
function openPresentSetup() { PRESENT.open(); }
