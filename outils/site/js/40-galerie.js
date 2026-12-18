// ===================== Galerie des ancêtres : une promenade dans le temps =====================
// Couloir circulaire : portraits et documents accrochés sur les deux murs, par ordre chronologique.
const GALLERY = (() => {
  const stage = $('#galStage');
  let R, scene, camera, clock, built = false, failed = false, active = false, raf = 0;
  let items = [], frames = [], R_OUT = 16, R_IN = 10.2, STEP = .4, HALF = .2;
  const H = 6.2, PY = 1.95, D0 = .16;
  let th = 0, target = 0, mode = 'walk', glide = null, focusIdx = -1, hoverIdx = -1;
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
    STEP = Math.PI * 2 / slots; HALF = STEP / 2;
    R_OUT = Math.max(16, slots * 3.05 / (Math.PI * 2)); R_IN = R_OUT - 5.8;
    // Murs, sol, plafond
    const wallTex = new THREE.CanvasTexture(vGrad([[0, '#17150f'], [.2, '#2a251f'], [.6, '#2b2620'], [.86, '#25211b'], [1, '#16140f']])); wallTex.colorSpace = THREE.SRGBColorSpace;
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(R_OUT, R_OUT, H, 180, 1, true), new THREE.MeshBasicMaterial({ map: wallTex, side: THREE.BackSide }));
    outer.position.y = H / 2; scene.add(outer);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(R_IN, R_IN, H, 140, 1, true), new THREE.MeshBasicMaterial({ map: wallTex }));
    inner.position.y = H / 2; scene.add(inner);
    const floorTex = tex(canvas(1024, 1024, (x, w) => {
      const g = x.createRadialGradient(w / 2, w / 2, w / 2 * R_IN / R_OUT, w / 2, w / 2, w / 2);
      g.addColorStop(0, '#15130f'); g.addColorStop(.55, '#221e18'); g.addColorStop(1, '#17140f'); x.fillStyle = g; x.fillRect(0, 0, w, w);
    }));
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R_OUT, 180).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: floorTex })); scene.add(floor);
    const ceil = new THREE.Mesh(new THREE.CircleGeometry(R_OUT, 120).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1c1915 })); ceil.position.y = H; scene.add(ceil);

    const glowT = tex(glowCanvas());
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
    bind(R.domElement);
    new ResizeObserver(resize).observe(stage); resize();
    built = true;
    return true;
  }
  const startAngle = () => D0 + (small() ? .9 * HALF : 0);
  const walkPose = () => small() ? { r: R_OUT - 2.6, yaw: -.42, y: 1.9, pitch: -.1 } : { r: R_OUT - 2.4, yaw: -.3, y: 1.92, pitch: -.12 };
  const focusPose = f => {
    const d = small() ? 5.2 : 4.26;
    return f.out ? { r: R_OUT - d, yaw: Math.PI / 2, y: PY - (small() ? 1.05 : .52), pitch: 0 } : { r: R_IN + d, yaw: -Math.PI / 2, y: PY - (small() ? 1.05 : .52), pitch: 0 };
  };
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
  function focus(i) {
    const f = frames[i]; if (!f) return;
    let a = f.a; while (a - pose.th > Math.PI) a -= Math.PI * 2; while (a - pose.th < -Math.PI) a += Math.PI * 2;
    mode = 'focus'; focusIdx = i;
    glideTo({ th: a, ...focusPose(f) });
    setHint(true);
  }
  function back() {
    if (mode !== 'focus') return;
    mode = 'walk'; focusIdx = -1; target = th = pose.th;
    glideTo({ th: pose.th, ...walkPose() });
    setHint(false); $('#galPill').classList.remove('on');
  }
  function openItem(i) {
    const it = items[i];
    if (it.kind === 'person') openSheet(it.id, { noFly: true }); else openLightbox(it.mid);
  }
  function setHint(f) {
    $('#galHint').textContent = f ? 'Touche le cadre pour l’ouvrir\nÉchap ou touche à côté pour reculer' : (COARSE ? 'Glisse pour avancer dans le temps\nTouche un cadre pour t’approcher' : 'Molette ou glisser pour avancer\nClique sur un cadre pour t’approcher');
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
      if (mode === 'focus') return back();
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      target -= dy * .0016;
    }, { passive: false });
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); down = [e.clientX, e.clientY]; moved = false; th0 = target; cv.style.cursor = 'grabbing'; });
    cv.addEventListener('pointermove', e => {
      if (!down) {
        const i = pickFrame(e.clientX, e.clientY);
        hoverIdx = i; cv.style.cursor = i >= 0 ? 'pointer' : 'grab';
        const pill = $('#galPill');
        if (mode === 'focus' && i === focusIdx && i >= 0 && e.pointerType === 'mouse') {
          pill.textContent = items[i].kind === 'person' ? 'Ouvrir la fiche' : 'Agrandir';
          pill.style.left = e.clientX + 'px'; pill.style.top = e.clientY + 'px'; pill.classList.add('on');
        } else if (e.pointerType === 'mouse') pill.classList.remove('on');
        return;
      }
      const dx = e.clientX - down[0], dy = e.clientY - down[1];
      if (!moved && Math.hypot(dx, dy) > 6) { moved = true; if (mode === 'focus') back(); }
      if (moved && mode === 'walk') target = th0 + (Math.abs(dx) > Math.abs(dy) ? dx : dy) * (small() ? .0042 : .0022);
    });
    const up = e => {
      if (!down) return; down = null; cv.style.cursor = 'grab';
      if (moved) return;
      const i = pickFrame(e.clientX, e.clientY);
      if (i < 0) { back(); return; }
      if (mode === 'focus' && i === focusIdx) openItem(i); else focus(i);
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { down = null; });
  }
  function stepSlot(d) {
    if (mode === 'focus') { back(); return; }
    target = (Math.round((target - D0) / HALF) - d) * HALF + D0;
  }
  $('#galPrev').addEventListener('click', () => stepSlot(-1));
  $('#galNext').addEventListener('click', () => stepSlot(1));
  document.addEventListener('keydown', e => {
    if (!active || e.defaultPrevented || /INPUT|TEXTAREA/.test(document.activeElement.tagName) || !$('#lb').hidden || sheetId || !$('#search').hidden || !$('#guide').hidden || PRESENT.running()) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); stepSlot(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); stepSlot(-1); }
    else if (e.key === 'Escape') back();
    else if (e.key === 'Enter' && mode === 'focus') openItem(focusIdx);
  });

  function resize() {
    if (!R) return;
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    R.setSize(w, h, false); camera.aspect = w / h; camera.fov = w >= h ? 56 : 70; camera.updateProjectionMatrix();
  }
  let lastYear = null;
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, clock.getDelta());
    if (glide) {
      const t = clamp((performance.now() - glide.t0) / glide.dur, 0, 1);
      const f = glide.from, to = glide.to;
      pose = { th: lerp(f.th, to.th, eo4(t)), yaw: lerp(f.yaw, to.yaw, eo2(t)), r: lerp(f.r, to.r, eo3(t)), y: lerp(f.y, to.y, eo3(t)), pitch: lerp(f.pitch, to.pitch, eo3(t)) };
      if (t >= 1) { glide = null; if (mode === 'walk') { th = target = pose.th; } }
    } else if (mode === 'walk') {
      th += (target - th) * (REDUCED ? 1 : 1 - Math.exp(-dt / .36));
      pose = { th, ...walkPose() };
    }
    place(pose);
    // Année de l'endroit où l'on marche
    const ahead = pose.th - HALF * 1.2;
    let best = -1, bd = 1e9;
    frames.forEach((f, i) => { const d = Math.abs(((f.a - ahead) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI); if (d < bd) { bd = d; best = i; } });
    const it = items[best];
    const y = it ? (it.year ? String(it.year) : String(Math.round(it.sortY / 10) * 10)) : '';
    if (y !== lastYear) { lastYear = y; $('#galYear').textContent = y; $('#galKicker').textContent = it && it.year ? 'Tu marches en' : 'Tu marches vers les années'; }
    if (small() && mode === 'focus' && !glide) {
      const pill = $('#galPill'); pill.textContent = items[focusIdx].kind === 'person' ? 'Toucher pour ouvrir' : 'Toucher pour agrandir';
      pill.style.left = '50%'; pill.style.top = '55%'; pill.classList.add('on');
    }
    R.render(scene, camera);
  }
  function startLoop() { if (!raf && built) { clock.getDelta(); raf = requestAnimationFrame(frame); } }
  function stopLoop() { cancelAnimationFrame(raf); raf = 0; }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopLoop(); else if (active) startLoop(); });

  let entered = false;
  return {
    async enter() {
      active = true; setHint(false);
      const ok = await build(); if (!ok || !active) return;
      if (!entered) {
        entered = true;
        pose = { th: th + .16, ...walkPose(), r: walkPose().r - .35 };
        glideTo({ th, ...walkPose() }, 1.4);
      }
      startLoop();
    },
    leave() { active = false; stopLoop(); $('#galPill').classList.remove('on'); },
    focus(id) {
      if (!built) return;
      const i = items.findIndex(it => it.id === id); if (i >= 0) focus(i);
    },
  };
})();
HOOKS.galerie = GALLERY;
