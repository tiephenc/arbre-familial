// ===================== Galerie des ancêtres : une promenade dans le temps =====================
// Couloir circulaire : portraits et documents accrochés sur les deux murs, par ordre chronologique.
const GALLERY = (() => {
  const stage = $('#galStage');
  let R, scene, camera, clock, built = false, failed = false, active = false, raf = 0;
  let items = [], frames = [], R_OUT = 16, R_IN = 10.2, STEP = .4, HALF = .2;
  const H = 6.2, PY = 1.95; let D0 = .06;
  let th = 0, target = 0, glide = null, hoverIdx = -1, sliding = false;
  let pose = null;
  const small = () => SMALL();

  function collect() {
    const rootY = (P[D.root].birth || {}).y || 2000;
    const list = [];
    IDS.forEach(id => {
      const p = P[id], y = p.birth && p.birth.y;
      list.push({ kind: 'person', id, year: y || null, sortY: y || (rootY - 27 * LAYOUT.gen[id]) });
    });
    D.media.forEach(m => list.push({ kind: m.kind, mid: m.id, year: m.year, sortY: m.year || 1950 }));
    list.sort((a, b) => a.sortY - b.sortY || (a.kind === 'person' ? -1 : 1));
    return list;
  }

  function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = R.capabilities.getMaxAnisotropy(); return t; }
  function canvas(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; }

  async function art(it) {
    if (it.kind === 'person') {
      const p = P[it.id], ph = photoOf(p);
      const img = ph ? await loadImg(ph.m) : null;
      return canvas(512, 680, (x, w, h) => {
        if (img) {
          const W = ph.m.w, Hh = ph.m.h, [cx, cy, s] = ph.crop || [.5, .35, .6];
          const side = s * W * 1.55, sw = side, sh = side * h / w;
          const sx = clamp(cx * W - sw / 2, 0, Math.max(0, W - sw)), sy = clamp(cy * Hh - sh * .38, 0, Math.max(0, Hh - sh));
          x.filter = 'sepia(.25) contrast(1.05)';
          x.drawImage(img, sx, sy, Math.min(sw, W), Math.min(sh, Hh), 0, 0, w, h);
          x.filter = 'none';
        } else {
          const g = x.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, shade(toneOf(p), 1.25)); g.addColorStop(1, shade(toneOf(p), .7));
          x.fillStyle = g; x.fillRect(0, 0, w, h);
          x.strokeStyle = 'rgba(246,236,217,.35)'; x.lineWidth = 3; x.strokeRect(34, 34, w - 68, h - 68);
          x.fillStyle = '#f6ecd9'; x.textAlign = 'center'; x.textBaseline = 'middle';
          x.font = "400 230px 'Instrument Serif', Georgia, serif"; x.fillText(initials(p), w / 2, h * .44);
          x.font = "italic 400 40px 'Instrument Serif', Georgia, serif"; x.fillStyle = 'rgba(246,236,217,.75)';
          x.fillText(years(p) || 'dates inconnues', w / 2, h * .74);
        }
        const v = x.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, h * .75);
        v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(20,10,0,.35)'); x.fillStyle = v; x.fillRect(0, 0, w, h);
      });
    }
    const m = M[it.mid];
    return (await loadImg(m)) || canvas(8, 8, (x) => { x.fillStyle = '#ddd'; x.fillRect(0, 0, 8, 8); });
  }
  function labelCanvas(it) {
    return canvas(640, 260, (x) => {
      x.fillStyle = '#f2ece2'; x.textBaseline = 'alphabetic';
      if (it.kind === 'person') {
        const p = P[it.id];
        const fs = fitText(x, fullName(p), 600, "400 #px 'Instrument Serif', Georgia, serif", 62, 34);
        x.font = `400 ${fs}px 'Instrument Serif', Georgia, serif`; x.fillText(fullName(p), 20, 78);
        x.font = "500 30px Inter, system-ui, sans-serif"; x.globalAlpha = .78;
        x.fillText(years(p) || 'Dates inconnues', 20, 140);
        const r = relPhrase(it.id); if (r) { x.globalAlpha = .62; x.font = "italic 400 34px 'Instrument Serif', Georgia, serif"; x.fillText(r, 20, 200); }
      } else {
        const m = M[it.mid], cap = m.cap.split('(')[0].trim();
        x.font = "italic 400 40px 'Instrument Serif', Georgia, serif";
        const words = cap.split(' '); let line = '', y = 60, n = 0;
        for (const w of words) {
          if (x.measureText(line + w).width > 600 && line) { x.fillText(line.trim(), 20, y); y += 46; line = ''; if (++n === 3) break; }
          line += w + ' ';
        }
        if (n < 3 && line) x.fillText(line.trim(), 20, y);
        x.font = "500 26px Inter, system-ui, sans-serif"; x.globalAlpha = .7;
        x.fillText((m.kind === 'photo' ? 'PHOTO' : 'DOCUMENT') + (m.year ? ' · ' + m.year : ''), 20, 236);
      }
    });
  }
  function glowCanvas() {
    return canvas(256, 512, (x, w, h) => {
      x.save(); x.translate(128, 186); x.scale(1, 1.3);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 128);
      g.addColorStop(0, 'rgba(255,200,130,.9)'); g.addColorStop(.32, 'rgba(255,200,130,.55)'); g.addColorStop(.66, 'rgba(255,200,130,.17)'); g.addColorStop(1, 'rgba(255,200,130,0)');
      x.fillStyle = g; x.fillRect(-128, -186, 256, 512); x.restore();
      x.globalCompositeOperation = 'destination-in';
      const m = x.createLinearGradient(0, 0, 0, h);
      m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(.4, 'rgba(0,0,0,1)'); m.addColorStop(.7, 'rgba(0,0,0,.16)'); m.addColorStop(.9, 'rgba(0,0,0,0)');
      x.fillStyle = m; x.fillRect(0, 0, w, h);
    });
  }
  function vGrad(stops) {
    return canvas(4, 256, (x, w, h) => { const g = x.createLinearGradient(0, h, 0, 0); stops.forEach(([o, c]) => g.addColorStop(o, c)); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  }

  // Découpe le couloir en tronçons d'une même époque (deux murs, sol, lampes, objets, bandeau)
  function buildDecor(slots, glowT) {
    const nI = items.length, aniso = R.capabilities.getMaxAnisotropy();
    const eraK = k => EPOQUES.index((items[Math.min(2 * k, nI - 1)] || {}).sortY);
    const bands = [];
    for (let k = 0; k < slots; k++) {
      const e = eraK(k), b = bands[bands.length - 1];
      if (b && b.e === e) b.k1 = k; else bands.push({ e, k0: k, k1: k });
    }
    const rep = (c, sx = 1) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };
    const wallT = {}, floorT = {}, lampM = {}, objM = {};
    const sprite = (c, w, h, y, rad, a, face) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: c, transparent: true, depthWrite: false }));
      const g = new THREE.Group(); g.position.set(rad * Math.cos(a), y, rad * Math.sin(a));
      if (face === 'in') g.lookAt(0, y, 0); else g.lookAt(g.position.x * 2, y, g.position.z * 2);
      g.add(m); scene.add(g); return m;
    };
    bands.forEach(b => {
      const e = b.e, a0 = -(b.k1 + .5) * STEP, a1 = -(b.k0 - .5) * STEP, len = a1 - a0;
      wallT[e] = wallT[e] || rep(EPOQUES.wall(e)); floorT[e] = floorT[e] || rep(EPOQUES.floor(e));
      [[R_OUT, THREE.BackSide], [R_IN, THREE.FrontSide]].forEach(([rad, side]) => {
        const geo = new THREE.CylinderGeometry(rad, rad, H, Math.max(2, Math.ceil(len * rad / 1.5)), 1, true, Math.PI / 2 - a1, len);
        const uv = geo.attributes.uv, k = len * rad / EPOQUES.TILE_W;
        for (let v = 0; v < uv.count; v++) uv.setXY(v, uv.getX(v) * k, uv.getY(v));
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: wallT[e], side })); mesh.position.y = H / 2; scene.add(mesh);
      });
      const fg = new THREE.RingGeometry(R_IN, R_OUT, Math.max(2, Math.ceil(len * R_OUT / 1.5)), 1, -a1, len).rotateX(-Math.PI / 2);
      const fp = fg.attributes.position, fu = fg.attributes.uv, tile = 1.55;
      for (let v = 0; v < fp.count; v++) { const x = fp.getX(v), z = fp.getZ(v); fu.setXY(v, Math.atan2(z, x) * R_OUT / tile, Math.hypot(x, z) / tile); }
      scene.add(new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: floorT[e] })));
      // bandeau de l'époque, sur les deux murs, au début du tronçon
      const bn = rep(EPOQUES.banner(e)); bn.wrapS = bn.wrapT = THREE.ClampToEdgeWrapping;
      const bm = new THREE.MeshBasicMaterial({ map: bn, transparent: true, depthWrite: false });
      [[R_OUT - .12, -b.k0 * STEP - HALF, 'in'], [R_IN + .12, -b.k0 * STEP, 'out']].forEach(([rad, a, face]) => {
        const g = new THREE.Group(); g.position.set(rad * Math.cos(a), 4.35, rad * Math.sin(a));
        if (face === 'in') g.lookAt(0, 4.35, 0); else g.lookAt(g.position.x * 2, 4.35, g.position.z * 2);
        g.add(new THREE.Mesh(new THREE.PlaneGeometry(3.1, 3.1 * 160 / 1024), bm)); scene.add(g);
      });
    });
    // lampes (une par intervalle) et objets emblématiques (un intervalle sur trois, en alternance)
    const nP = Math.ceil(nI / 2) + 1;
    for (let k = 0; k < nP; k++) {
      const e = eraK(k);
      lampM[e] = lampM[e] || new THREE.CanvasTexture(EPOQUES.lamp(e)); objM[e] = objM[e] || new THREE.CanvasTexture(EPOQUES.obj(e));
      lampM[e].colorSpace = objM[e].colorSpace = THREE.SRGBColorSpace;
      sprite(lampM[e], .9, 1.125, 2.55, R_OUT - .04, -k * STEP - HALF, 'in');
      sprite(lampM[e], .9, 1.125, 2.55, R_IN + .04, -k * STEP, 'out');
      if (k % 3 === 1) sprite(objM[e], .95, 1.07, .62, R_OUT - .05, -k * STEP - HALF, 'in');
      if (k % 3 === 2) sprite(objM[e], .95, 1.07, .62, R_IN + .05, -k * STEP, 'out');
    }
    const ceil = new THREE.Mesh(new THREE.RingGeometry(R_IN, R_OUT, 180, 1).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1c1915 })); ceil.position.y = H; scene.add(ceil);
    // repères d'époque pour la barre de temps
    eraStarts = bands.filter(b => b.k0 * 2 < nI).map(b => ({ e: b.e, i: b.k0 * 2 }));
  }
  let eraStarts = [];

  async function build() {
    if (built || failed) return built;
    if (!webglOK()) { failed = true; $('#galNoGL').hidden = false; return false; }
    try { R = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { failed = true; $('#galNoGL').hidden = false; return false; }
    R.setPixelRatio(Math.min(devicePixelRatio || 1, LOW ? 1.5 : 2));
    stage.appendChild(R.domElement);
    R.domElement.setAttribute('aria-label', 'Galerie des ancêtres en 3D. Les mêmes personnes sont dans la liste.');
    scene = new THREE.Scene();
    const bg = new THREE.Color('#221f1b'); scene.background = bg; scene.fog = new THREE.Fog(bg, 10, 44);
    camera = new THREE.PerspectiveCamera(56, 1, .05, 120);
    clock = new THREE.Clock();
    await portraitsReady; if (document.fonts) await document.fonts.ready;

    items = collect();
    const slots = Math.max(18, Math.ceil(items.length / 2));
    STEP = Math.PI * 2 / slots; HALF = STEP / 2; D0 = 1.4 * HALF;
    R_OUT = Math.max(16, slots * 3.05 / (Math.PI * 2)); R_IN = R_OUT - 5.8;
    const glowT = tex(glowCanvas());
    buildDecor(slots, glowT);

    const shadowT = tex(canvas(256, 256, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(.25, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }));
    const frameMat = new THREE.MeshBasicMaterial({ color: 0xb8894a });
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const out = i % 2 === 0, k = Math.floor(i / 2);
      const a = -k * STEP - (out ? 0 : HALF);
      const src = await art(it);
      const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height;
      let PW = 1.36, PH = PW * h / w;
      if (PH > 1.95) { PH = 1.95; PW = PH * w / h; }
      if (PW > 2.0) { PW = 2.0; PH = PW * h / w; }
      const g = new THREE.Group();
      const rr = out ? R_OUT - .02 : R_IN + .02;
      g.position.set(rr * Math.cos(a), 0, rr * Math.sin(a));
      if (out) g.lookAt(0, 0, 0); else g.lookAt(g.position.x * 2, 0, g.position.z * 2);
      const py = PY;
      // halo de lumière venant d'en haut, épousant la courbe du mur
      const gw = 1.75 * PW, gh = 1.6 * PH;
      const glowG = new THREE.PlaneGeometry(gw, gh, 32, 1);
      const pa = glowG.attributes.position, wr = out ? R_OUT : R_IN, sg = out ? 1 : -1;
      for (let v = 0; v < pa.count; v++) { const x = pa.getX(v); pa.setZ(v, sg * (wr - Math.sqrt(Math.max(0, wr * wr - x * x)))); }
      const glow = new THREE.Mesh(glowG, new THREE.MeshBasicMaterial({ map: glowT, transparent: true, depthWrite: false }));
      glow.position.set(0, py + .276 * PH, .005); g.add(glow);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.25 * PW, 1.18 * PH), new THREE.MeshBasicMaterial({ map: shadowT, transparent: true, depthWrite: false }));
      sh.position.set(.05, py - .06, .01); g.add(sh);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(PW + .08, PH + .08, .06), frameMat); fr.position.set(0, py, .045); g.add(fr);
      const t = new THREE.Texture(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = R.capabilities.getMaxAnisotropy(); t.needsUpdate = true;
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: t }));
      pic.position.set(0, py, .077); pic.userData.idx = i; g.add(pic);
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1 * 260 / 640), new THREE.MeshBasicMaterial({ map: tex(labelCanvas(it)), transparent: true, depthWrite: false }));
      lab.position.set(-PW / 2 + .55, py - PH / 2 - .38, .02); g.add(lab);
      scene.add(g);
      frames.push({ pic, a, out, PW, PH });
    }
    th = target = startAngle();
    bind(R.domElement); buildTimeline();
    new ResizeObserver(resize).observe(stage); resize();
    built = true;
    return true;
  }
  const startAngle = () => D0 + (small() ? .9 * HALF : 0);
  const walkPose = () => small() ? { r: R_OUT - 2.6, yaw: -.42, y: 1.9, pitch: -.1 } : { r: R_OUT - 2.4, yaw: -.3, y: 1.92, pitch: -.12 };
  function place(p) {
    const T = new THREE.Vector3(Math.sin(p.th), 0, -Math.cos(p.th)), N = new THREE.Vector3(Math.cos(p.th), 0, Math.sin(p.th));
    camera.position.set(p.r * Math.cos(p.th), p.y, p.r * Math.sin(p.th));
    const dir = T.multiplyScalar(Math.cos(p.yaw)).add(N.multiplyScalar(Math.sin(p.yaw)));
    camera.lookAt(camera.position.x + dir.x, p.y + dir.y + p.pitch, camera.position.z + dir.z);
  }
  const eo4 = t => 1 - Math.pow(1 - t, 4), eo2 = t => 1 - Math.pow(1 - t, 2), eo3 = t => 1 - Math.pow(1 - t, 3);
  function glideTo(to, dur = .95) {
    const from = { ...pose };
    glide = REDUCED ? null : { from, to, t0: performance.now(), dur: dur * 1000 };
    if (!glide) pose = { ...to };
  }
  const goTo = i => { target = D0 - clamp(i, 0, items.length - 1) * HALF; };
  function openItem(i) {
    const it = items[i];
    if (it.kind === 'person') openSheet(it.id, { noFly: true }); else openLightbox(it.mid);
  }
  function setHint() {
    $('#galHint').textContent = COARSE ? 'Glisse pour avancer · touche un cadre pour l’ouvrir' : 'Molette, glisser ou flèches pour avancer · clique un cadre pour l’ouvrir';
  }
  function pickFrame(cx, cy) {
    const r = R.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(v, camera);
    const hit = ray.intersectObjects(frames.map(f => f.pic), false)[0];
    return hit ? hit.object.userData.idx : -1;
  }
  function bind(cv) {
    let down = null, moved = false, th0 = 0;
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      target -= dy * .0016;
    }, { passive: false });
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); down = [e.clientX, e.clientY]; moved = false; th0 = target; cv.style.cursor = 'grabbing'; });
    cv.addEventListener('pointermove', e => {
      if (!down) { hoverIdx = pickFrame(e.clientX, e.clientY); cv.style.cursor = hoverIdx >= 0 ? 'pointer' : 'grab'; return; }
      const dx = e.clientX - down[0], dy = e.clientY - down[1];
      if (!moved && Math.hypot(dx, dy) > 6) moved = true;
      if (moved) target = th0 + (Math.abs(dx) > Math.abs(dy) ? dx : dy) * (small() ? .0042 : .0022);
    });
    cv.addEventListener('pointerup', e => {
      if (!down) return; down = null; cv.style.cursor = 'grab';
      if (moved) return;
      const i = pickFrame(e.clientX, e.clientY);
      if (i >= 0) openItem(i);
    });
    cv.addEventListener('pointercancel', () => { down = null; });
  }
  function stepSlot(d) { target = (Math.round((target - D0) / HALF) - d) * HALF + D0; }
  $('#galPrev').addEventListener('click', () => stepSlot(-1));
  $('#galNext').addEventListener('click', () => stepSlot(1));
  document.addEventListener('keydown', e => {
    if (!active || e.defaultPrevented || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || !$('#lb').hidden || sheetId || !$('#search').hidden || !$('#guide').hidden || PRESENT.running()) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); stepSlot(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); stepSlot(-1); }
  });
  // Barre de temps : une puce par époque + curseur
  function buildTimeline() {
    const box = $('#galEras'), sl = $('#galSlider');
    box.textContent = '';
    eraStarts.forEach(s => {
      const e = EPOQUES.list[s.e], b = el('button', null, e.label); b.type = 'button'; b.dataset.era = s.e;
      b.addEventListener('click', () => goTo(s.i)); box.appendChild(b);
    });
    sl.max = String(items.length - 1);
    sl.addEventListener('input', () => { sliding = true; target = D0 - Number(sl.value) * HALF; });
    sl.addEventListener('change', () => { sliding = false; });
  }
  function resize() {
    if (!R) return;
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    R.setSize(w, h, false); camera.aspect = w / h; camera.fov = w >= h ? 56 : 70; camera.updateProjectionMatrix();
  }
  let lastYear = null, lastEra = -1;
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, clock.getDelta());
    if (glide) {
      const t = clamp((performance.now() - glide.t0) / glide.dur, 0, 1);
      const f = glide.from, to = glide.to;
      pose = { th: lerp(f.th, to.th, eo4(t)), yaw: lerp(f.yaw, to.yaw, eo2(t)), r: lerp(f.r, to.r, eo3(t)), y: lerp(f.y, to.y, eo3(t)), pitch: lerp(f.pitch, to.pitch, eo3(t)) };
      if (t >= 1) { glide = null; th = target = pose.th; }
    } else {
      target = clamp(target, D0 - (items.length - 1) * HALF, D0 + 2 * HALF);
      th += (target - th) * (REDUCED ? 1 : 1 - Math.exp(-dt / .36));
      pose = { th, ...walkPose() };
    }
    place(pose);
    // Année et époque de l'endroit où l'on marche
    const best = clamp(Math.round((D0 - th) / HALF), 0, items.length - 1);
    const it = items[best];
    const y = it ? (it.year ? String(it.year) : String(Math.round(it.sortY / 10) * 10)) : '';
    const era = it ? EPOQUES.index(it.sortY) : -1;
    if (y !== lastYear) { lastYear = y; $('#galYear').textContent = y; }
    if (era !== lastEra) {
      lastEra = era; $('#galKicker').textContent = era >= 0 ? EPOQUES.list[era].label : '';
      $$('#galEras button').forEach(b => b.classList.toggle('on', Number(b.dataset.era) === era));
      const on = $('#galEras .on'); if (on && on.scrollIntoView) on.scrollIntoView({ inline: 'center', block: 'nearest', behavior: REDUCED ? 'auto' : 'smooth' });
    }
    if (!sliding && best >= 0) $('#galSlider').value = String(clamp((D0 - th) / HALF, 0, items.length - 1));
    R.render(scene, camera);
  }
  function startLoop() { if (!raf && built) { clock.getDelta(); raf = requestAnimationFrame(frame); } }
  function stopLoop() { cancelAnimationFrame(raf); raf = 0; }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopLoop(); else if (active) startLoop(); });

  let entered = false;
  return {
    async enter() {
      active = true; setHint();
      const ok = await build(); if (!ok || !active) return;
      if (!entered) {
        entered = true;
        pose = { th: th + .16, ...walkPose(), r: walkPose().r - .35 };
        glideTo({ th, ...walkPose() }, 1.4);
      }
      startLoop();
    },
    leave() { active = false; stopLoop(); },
    focus(id) {
      if (!built) return;
      const i = items.findIndex(it => it.id === id); if (i >= 0) goTo(i);
    },
  };
})();
HOOKS.galerie = GALLERY;
