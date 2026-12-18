// ===================== Arbre 3D : un grand arbre seul au milieu d'une prairie =====================
// Le tronc porte la personne centrale ; chaque génération monte d'un étage de branches.
// Chaque personne est un médaillon accroché au bout de sa branche.
const TREE = (() => {
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const stage = $('#treeStage');
  let R, scene, camera, clock, built = false, active = false, raf = 0, failed = false;
  const nodes = {};           // id -> { pos, sprite, g }
  const sprites = [];
  let yMax = 10, uTime = { value: 0 }, pollen = null, sky = null;
  let hoverId = null, selId = null;
  const cur = { tx: 0, ty: 8, tz: 0, r: 60, th: 0, ph: 1.4 };
  const goal = { ...cur };
  let flight = null, sheetOpen = false, offS = 0, firstEnter = true, interacted = false;
  let onFrame = null, pendingFocus = null;

  // ---------- Hauteurs et rayons par génération ----------
  const Y0 = 2.4;
  const yOf = g => g <= 0 ? Math.max(1.2, Y0 + g * .9) : Y0 + [0, 7.6, 13.6, 18.6, 22.6, 25.9, 28.7, 31.2][Math.min(g, 7)] + Math.max(0, g - 7) * 2.4;
  const rOf = g => g <= 0 ? 2.8 : [0, 5.8, 10.2, 13.6, 16.2, 18.2, 19.8, 21.2][Math.min(g, 7)] + Math.max(0, g - 7) * 1.4;
  const thick = g => g <= 0 ? .16 : .75 * Math.pow(.66, g - 1);

  function placeNodes() {
    const byGen = {};
    IDS.forEach(id => (byGen[LAYOUT.gen[id]] = byGen[LAYOUT.gen[id]] || []).push(id));
    Object.keys(byGen).forEach(gs => {
      const g = +gs, ids = byGen[g].sort((a, b) => LAYOUT.key[a] - LAYOUT.key[b]);
      let r = rOf(g);
      const SEP = 2.75;
      r = Math.max(r, ids.length * SEP / (Math.PI * 2) * 1.08);
      const want = ids.map(id => (LAYOUT.key[id] - .5) * Math.PI * 2);
      const a = [], sep = SEP / r;
      ids.forEach((id, i) => { a[i] = i ? Math.max(want[i], a[i - 1] + sep) : want[i]; });
      const shift = (want.reduce((s, x) => s + x, 0) - a.reduce((s, x) => s + x, 0)) / ids.length;
      ids.forEach((id, i) => {
        const ang = a[i] + shift, rr = rnd(hash(id));
        const jy = g >= 1 ? (rr() - .5) * 1.1 : 0, jr = g >= 1 ? (rr() - .5) * 1.2 : 0;
        const pos = V3(Math.sin(ang) * (r + jr), yOf(g) + jy, Math.cos(ang) * (r + jr));
        nodes[id] = { pos, g, ang };
      });
    });
    yMax = Math.max(...Object.values(nodes).map(n => n.pos.y));
  }

  // ---------- Textures dessinées ----------
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    t.anisotropy = R.capabilities.getMaxAnisotropy();
    return t;
  }
  const barkTex = () => canvasTex(256, 512, (x, w, h) => {
    x.fillStyle = '#5d4632'; x.fillRect(0, 0, w, h);
    const r = rnd(7);
    for (let i = 0; i < 260; i++) {
      const px = r() * w, lw = 2 + r() * 7, l = 40 + r() * 200, py = r() * h;
      x.strokeStyle = r() < .55 ? `rgba(32,22,14,${.25 + r() * .4})` : `rgba(150,120,90,${.12 + r() * .18})`;
      x.lineWidth = lw; x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + (r() - .5) * 14, py + l * .3, px + (r() - .5) * 14, py + l * .7, px + (r() - .5) * 10, py + l); x.stroke();
    }
  }, [2, 3]);
  const leafTex = () => canvasTex(256, 256, (x, w) => {
    const r = rnd(11);
    for (let i = 0; i < 22; i++) {
      const a = r() * Math.PI * 2, d = r() * w * .3, cx = w / 2 + Math.cos(a) * d, cy = w / 2 + Math.sin(a) * d;
      const L = 26 + r() * 30, W = L * (.42 + r() * .15), rot = r() * Math.PI * 2;
      const gcol = [[88, 120, 52], [112, 142, 60], [70, 100, 44], [134, 156, 70], [96, 128, 50]][i % 5];
      x.save(); x.translate(cx, cy); x.rotate(rot);
      x.fillStyle = `rgb(${gcol[0] + r() * 20},${gcol[1] + r() * 20},${gcol[2]})`;
      x.beginPath(); x.ellipse(0, 0, W / 2, L / 2, 0, 0, Math.PI * 2); x.fill();
      x.strokeStyle = 'rgba(40,60,20,.5)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, -L / 2); x.lineTo(0, L / 2); x.stroke();
      x.restore();
    }
  });
  const grassGroundTex = () => canvasTex(256, 256, (x, w) => {
    x.fillStyle = '#5d7a3a'; x.fillRect(0, 0, w, w);
    const r = rnd(5);
    for (let i = 0; i < 2400; i++) {
      const c = 70 + r() * 70;
      x.fillStyle = `rgba(${c * .7 | 0},${c + 20 | 0},${c * .35 | 0},${.25 + r() * .3})`;
      x.fillRect(r() * w, r() * w, 1 + r() * 2.5, 2 + r() * 5);
    }
  }, [160, 160]);

  // ---------- Géométrie des branches ----------
  function taperTube(curve, r0, r1, seg = 16, radial = 7) {
    const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
    const pos = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      curve.getPointAt(i / seg, c);
      const rad = lerp(r0, r1, i / seg);
      for (let j = 0; j <= radial; j++) {
        const k = i * (radial + 1) + j;
        v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(rad).add(c);
        pos.setXYZ(k, v.x, v.y, v.z);
      }
    }
    return g;
  }
  function merge(geos) {
    let nv = 0, ni = 0;
    geos.forEach(g => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
    let ov = 0, oi = 0;
    geos.forEach(g => {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, ov * 3);
      nor.set(g.attributes.normal.array, ov * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, ov * 2);
      if (g.index) { for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.array[i] + ov; oi += g.index.count; }
      else { for (let i = 0; i < c; i++) idx[oi + i] = ov + i; oi += c; }
      ov += c; g.dispose();
    });
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    m.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    m.setIndex(new THREE.BufferAttribute(idx, 1));
    return m;
  }
  function branchCurve(A, B, seed) {
    const d = B.clone().sub(A), r = rnd(seed);
    const c1 = A.clone().add(V3(d.x * .18, d.y * .62, d.z * .18)).add(V3((r() - .5) * .8, 0, (r() - .5) * .8));
    const c2 = A.clone().add(V3(d.x * .72, d.y * .92, d.z * .72)).add(V3((r() - .5) * .6, (r() - .5) * .4, (r() - .5) * .6));
    return new THREE.CubicBezierCurve3(A, c1, c2, B);
  }

  function buildTree(barkMat) {
    const geos = [], tips = [];
    const forkY = yOf(1) - 3.6;
    // Tronc évasé
    const prof = [[2.5, -.2], [1.9, .25], [1.45, 1], [1.22, 2.6], [1.08, 4.4], [.98, forkY - .4], [.72, forkY + .6]].map(([r, y]) => new THREE.Vector2(r, y));
    geos.push(new THREE.LatheGeometry(prof, 28));
    // Racines
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + .3, r = rnd(100 + i);
      const A = V3(Math.cos(a) * 1.3, .6, Math.sin(a) * 1.3), B = V3(Math.cos(a) * (4 + r() * 2.5), -.25, Math.sin(a) * (4 + r() * 2.5));
      geos.push(taperTube(new THREE.QuadraticBezierCurve3(A, V3(Math.cos(a) * 2.4, .45, Math.sin(a) * 2.4), B), .55, .06, 10, 6));
    }
    const fork = V3(0, forkY, 0);
    // Tige centrale vers le sommet
    geos.push(taperTube(branchCurve(fork, V3(.4, yMax * .9, -.3), 3), .55, .05));
    const inset = n => { const h = Math.hypot(n.pos.x, n.pos.z) || 1; return n.pos.clone().add(V3(-n.pos.x / h * .6, -.15, -n.pos.z / h * .6)); };
    const edge = (A, B, r0, r1, seed) => geos.push(taperTube(branchCurve(A, B, seed), r0, r1));
    IDS.forEach(id => {
      const n = nodes[id]; if (!n) return;
      const p = n.pos;
      if (LAYOUT.direct.has(id)) {
        if (id === D.root || n.g <= 0) {
          const s = V3(Math.sin(n.ang) * .9, p.y - .3, Math.cos(n.ang) * .9);
          edge(s, inset(n), .26, .1, hash(id));
        } else {
          // branche partant de l'enfant (ou de la fourche pour les parents)
          const child = IDS.find(c => LAYOUT.direct.has(c) && parentsOf(c).includes(id) && LAYOUT.gen[c] === n.g - 1);
          const A = !child || LAYOUT.gen[child] <= 0 ? fork.clone().add(V3(Math.sin(n.ang) * .4, 0, Math.cos(n.ang) * .4)) : inset(nodes[child]).add(V3(0, 1.5, 0));
          edge(A, inset(n), n.g === 1 ? .8 : thick(n.g - 1) * .62, thick(n.g) * .55, hash(id));
        }
      } else {
        const ref = LAYOUT.attach[id];
        let A;
        if (n.g <= 0 || !ref || !nodes[ref]) A = V3(Math.sin(n.ang) * .9, p.y - .4, Math.cos(n.ang) * .9);
        else { const rp = nodes[ref].pos; A = rp.clone().lerp(V3(0, rp.y, 0), .22).add(V3(0, -.6, 0)); }
        edge(A, inset(n), Math.max(.07, thick(n.g) * .55), .05, hash(id));
      }
    });
    // Brindilles au-delà de chaque médaillon (les branches ne s'arrêtent pas net)
    IDS.forEach(id => {
      const n = nodes[id]; if (!n || n.g <= 0) return;
      const out = V3(Math.sin(n.ang), 0, Math.cos(n.ang)), r = rnd(hash(id) + 9);
      const tip = n.pos.clone().add(out.multiplyScalar(-.8 - r() * .8)).add(V3((r() - .5) * 2, 2 + r() * 1.6, (r() - .5) * 2));
      edge(inset(n), tip, thick(n.g) * .6, .015, hash(id) + 3);
      tips.push(tip);
    });
    // Grandes branches décoratives qui portent la couronne
    for (let i = 0; i < 9; i++) {
      const rr = rnd(900 + i), a = i / 9 * Math.PI * 2 + rr() * .4;
      const ext = rOf(3) * (.55 + rr() * .3), yy = yOf(1) + rr() * (yMax - yOf(1)) * .8;
      edge(fork.clone().add(V3(0, rr() * 2, 0)), V3(Math.sin(a) * ext, yy, Math.cos(a) * ext), .42, .04, 950 + i);
    }
    const mesh = new THREE.Mesh(merge(geos), barkMat);
    scene.add(mesh);
    return tips;
  }

  function buildFoliage() {
    const count = LOW ? 1500 : 3400;
    const geo = new THREE.PlaneGeometry(2.2, 2.2);
    const mat = new THREE.MeshLambertMaterial({ map: leafTex(), alphaTest: .5, side: THREE.DoubleSide, emissive: 0x1d2a0c });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float sw = sin(uTime * 1.25 + ip.x * .55 + ip.y * .35) * .07 + sin(uTime * 2.1 + ip.z * .8) * .03;
        transformed.x += sw * (position.y + 1.0); transformed.z += sw * .6;`);
    };
    const im = new THREE.InstancedMesh(geo, mat, count);
    const meds = Object.values(nodes).filter(n => n.g >= 1);
    const all = Object.values(nodes);
    // Couronne en ellipsoïde qui enveloppe toutes les branches
    const y0 = yOf(1) - 1.5, y1 = yMax + 3.6;
    const cy = (y0 + y1) / 2, hy = (y1 - y0) / 2;
    const hr = Math.max(...meds.map(n => Math.hypot(n.pos.x, n.pos.z))) + 1.2;
    const r = rnd(42), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc3 = new THREE.Vector3(), col = new THREE.Color();
    let k = 0, tries = 0;
    while (k < count && tries++ < count * 12) {
      // point dans l'ellipsoïde, plus dense vers la surface
      const u = Math.pow(r(), .35), th = r() * Math.PI * 2, ph = Math.acos(2 * r() - 1);
      const lump = 1 + .12 * Math.sin(th * 3 + ph * 2) + .08 * Math.sin(th * 5);
      const p = V3(Math.sin(ph) * Math.cos(th) * hr * u * lump, cy + Math.cos(ph) * hy * u * lump, Math.sin(ph) * Math.sin(th) * hr * u * lump);
      if (p.y < y0) continue;
      let ok = true;
      for (const n of all) {
        const d2 = n.pos.distanceToSquared(p);
        if (d2 < 4.4) { ok = false; break; }
        // fenêtre devant chaque médaillon : rien entre lui et l'extérieur
        if (d2 < 30) {
          const hn = Math.hypot(n.pos.x, n.pos.z), hp = Math.hypot(p.x, p.z);
          if (hp > hn - .8 && Math.abs(p.y - n.pos.y) < 2.6) { ok = false; break; }
        }
      }
      if (!ok) continue;
      e.set(r() * Math.PI, r() * Math.PI * 2, r() * Math.PI); q.setFromEuler(e);
      const sc = .75 + r() * .75; sc3.set(sc, sc, sc);
      m.compose(p, q, sc3); im.setMatrixAt(k, m);
      const outer = Math.min(1, u);
      col.setHSL(.2 + r() * .07, .42 + r() * .18, .36 + r() * .14 + outer * .12 + ((p.y - y0) / (y1 - y0)) * .06); im.setColorAt(k, col);
      k++;
    }
    im.count = k;
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    scene.add(im);
    return { cy, hy, hr, y0 };
  }

  function buildGrass() {
    const N = LOW ? 20000 : 64000, RAD = LOW ? 40 : 58;
    const g = new THREE.BufferGeometry();
    const w = .07;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-w, 0, 0, w, 0, 0, -w * .6, .5, 0, w * .6, .5, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uTime, fogColor: { value: scene.fog.color }, fogNear: { value: scene.fog.near }, fogFar: { value: scene.fog.far } },
      vertexShader: `uniform float uTime; varying float vH; varying float vD; varying float vR;
        void main() {
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vec2 o = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
          float h = position.y;
          float wv = sin(uTime * 1.6 + o.x * .32 + o.y * .21) * .6 + sin(uTime * .7 + o.x * .07) * .4;
          wp.x += wv * .22 * h * h; wp.z += wv * .1 * h * h;
          vH = h; vR = fract(sin(dot(o, vec2(12.9898, 78.233))) * 43758.5453);
          vec4 mv = viewMatrix * wp; vD = -mv.z; gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying float vH; varying float vD; varying float vR;
        void main() {
          vec3 base = mix(vec3(.11, .19, .05), vec3(.50, .60, .22), vH);
          base = mix(base, vec3(.66, .62, .28), step(.86, vR) * vH * .6);
          base *= .78 + vR * .42;
          vec3 c = pow(base * vec3(1.06, 1.0, .9), vec3(2.2));
          gl_FragColor = vec4(mix(c, fogColor, smoothstep(fogNear, fogFar, vD)), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const im = new THREE.InstancedMesh(g, mat, N);
    const r = rnd(9), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = V3(0, 1, 0), p = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const rr = 1.9 + Math.sqrt(r()) * (RAD - 1.9), a = r() * Math.PI * 2;
      p.set(Math.cos(a) * rr, 0, Math.sin(a) * rr);
      q.setFromAxisAngle(up, r() * Math.PI);
      const h = .35 + r() * .55 + (rr > 8 ? r() * .25 : 0);
      s.set(.8 + r() * .6, h, 1);
      m.compose(p, q, s); im.setMatrixAt(i, m);
    }
    im.frustumCulled = false;
    scene.add(im);
  }

  function buildWorld() {
    const horizon = new THREE.Color('#efd3a1'), top = new THREE.Color('#6f98c2');
    scene.fog = new THREE.Fog(horizon, 70, 430);
    scene.background = horizon;
    const sunDir = V3(-.55, .32, -.77).normalize();
    sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: top }, horizon: { value: horizon }, sun: { value: sunDir } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sun; varying vec3 vP;
        void main(){ vec3 d = normalize(vP); float h = max(d.y, 0.0);
          vec3 c = mix(horizon, top, pow(h, .55));
          float s = max(dot(d, sun), 0.0);
          c += vec3(1.0, .82, .55) * (pow(s, 10.0) * .35 + pow(s, 900.0) * 3.0);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    scene.add(sky);
    scene.add(new THREE.HemisphereLight(0xfff0d2, 0x4d5f34, 1.5));
    const sun = new THREE.DirectionalLight(0xffd39a, 2.4); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
    // Sol
    const ground = new THREE.Mesh(new THREE.CircleGeometry(800, 64).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: grassGroundTex(), color: 0xb8c49a }));
    scene.add(ground);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
      transparent: true, depthWrite: false, map: canvasTex(256, 256, (x, w) => {
        const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
        g.addColorStop(0, 'rgba(20,28,8,.62)'); g.addColorStop(.45, 'rgba(20,28,8,.32)'); g.addColorStop(1, 'rgba(20,28,8,0)');
        x.fillStyle = g; x.fillRect(0, 0, w, w);
      }),
    }));
    shadow.position.y = .03; shadow.position.x = 4; shadow.position.z = 5; scene.add(shadow);
    // Collines lointaines
    const hr = rnd(77), hillMat = new THREE.MeshLambertMaterial({ color: 0x7d9466 });
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + hr() * .5, d = 320 + hr() * 200;
      const h = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), hillMat);
      h.scale.set(90 + hr() * 110, 18 + hr() * 30, 90 + hr() * 110); h.position.set(Math.cos(a) * d, -6, Math.sin(a) * d);
      scene.add(h);
    }
    // Pollen dans la lumière
    const n = LOW ? 140 : 320, pp = new Float32Array(n * 3), pr = rnd(3);
    for (let i = 0; i < n; i++) { const a = pr() * Math.PI * 2, d = 2 + pr() * 26; pp.set([Math.cos(a) * d, .5 + pr() * (yMax + 4), Math.sin(a) * d], i * 3); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    pollen = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xfff1c4, size: .13, transparent: true, opacity: .75, depthWrite: false }));
    pollen.userData.base = pp.slice();
    scene.add(pollen);
  }

  // ---------- Médaillons ----------
  async function buildMedals() {
    await portraitsReady;
    await (document.fonts ? document.fonts.ready : Promise.resolve());
    const CW = LOW ? 224 : 320, CH = Math.round(CW * 1.34);
    for (const id of IDS) {
      const n = nodes[id], p = P[id];
      const c = document.createElement('canvas'); c.width = CW; c.height = CH;
      const x = c.getContext('2d');
      const r = CW * .36, cy = r + CW * .06;
      // halo
      const halo = x.createRadialGradient(CW / 2, cy, r * .9, CW / 2, cy, r * 1.32);
      halo.addColorStop(0, 'rgba(255,214,150,.55)'); halo.addColorStop(1, 'rgba(255,214,150,0)');
      x.fillStyle = halo; x.fillRect(0, 0, CW, cy * 2 + 10);
      const ph = photoOf(p);
      drawPortrait(x, p, CW / 2, cy, r, ph ? await loadImg(ph.m) : null);
      // étiquette
      const name = fullName(p), y = years(p);
      const ty = cy + r + CW * .07;
      const nm = name.length > 22 && p.first.includes(' ') ? firstName(p) + ' ' + p.last : name;
      const fs = fitText(x, nm, CW * .94, `400 #px 'Instrument Serif', Georgia, serif`, Math.round(CW * .135), Math.round(CW * .08));
      x.font = `400 ${fs}px 'Instrument Serif', Georgia, serif`;
      const tw = Math.min(CW * .98, x.measureText(nm).width + CW * .1);
      x.fillStyle = 'rgba(18,14,9,.66)';
      roundRect(x, (CW - tw) / 2, ty - fs * .2, tw, fs * 1.15 + (y ? CW * .1 : 0) + CW * .04, CW * .05); x.fill();
      x.fillStyle = '#f6eedf'; x.textAlign = 'center'; x.textBaseline = 'top';
      x.fillText(nm, CW / 2, ty);
      if (y) { x.font = `500 ${Math.round(CW * .068)}px Inter, system-ui, sans-serif`; x.fillStyle = 'rgba(246,238,223,.78)'; x.fillText(y, CW / 2, ty + fs * 1.05); }
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      const base = id === D.root ? 3.1 : 2.6;
      sp.scale.set(base, base * CH / CW, 1);
      sp.center.set(.5, 1 - cy / CH);
      sp.position.copy(n.pos);
      sp.userData = { id, base };
      sp.renderOrder = 2;
      n.sprite = sp; sprites.push(sp); scene.add(sp);
    }
  }
  function roundRect(x, X, Y, W, H, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); }

  // ---------- Caméra ----------
  function camFrom(s) {
    const sp = Math.sin(s.ph);
    return V3(s.tx + s.r * sp * Math.sin(s.th), s.ty + s.r * Math.cos(s.ph), s.tz + s.r * sp * Math.cos(s.th));
  }
  function clampGoal() {
    goal.r = clamp(goal.r, 2.6, 170);
    goal.ph = clamp(goal.ph, .1, 1.74);
    goal.ty = clamp(goal.ty, .6, yMax + 8);
    const h = Math.hypot(goal.tx, goal.tz); if (h > 30) { goal.tx *= 30 / h; goal.tz *= 30 / h; }
  }
  function fly(to, dur = 1.6) {
    const from = { ...cur };
    to = { ...goal, ...to };
    while (to.th - from.th > Math.PI) to.th -= Math.PI * 2;
    while (to.th - from.th < -Math.PI) to.th += Math.PI * 2;
    Object.assign(goal, to); clampGoal();
    flight = REDUCED || dur <= 0 ? null : { from, to: { ...goal }, t0: performance.now(), dur: dur * 1000 };
    if (!flight) Object.assign(cur, goal);
  }
  function flyTo(id, dur) {
    const n = nodes[id]; if (!n) return;
    const p = n.pos, h = Math.hypot(p.x, p.z);
    const th = h > .5 ? Math.atan2(p.x, p.z) : cur.th;
    fly({ tx: p.x, ty: p.y + .3, tz: p.z, th, ph: 1.4, r: SMALL() ? 12.5 : 11 }, dur);
    selId = id;
  }
  function overview(dur = 1.8) {
    const ext = Math.max(...Object.values(nodes).map(n => Math.hypot(n.pos.x, n.pos.z))) + 5;
    const aspect = stage.clientWidth / Math.max(1, stage.clientHeight);
    const fit = Math.max((yMax + 6) / (2 * Math.tan(25 * Math.PI / 180)), ext / (Math.tan(25 * Math.PI / 180) * aspect));
    fly({ tx: 0, ty: (yMax + 4) * .46, tz: 0, r: fit * .98 + ext * .45, ph: 1.5 }, dur);
    selId = null;
  }
  function goGen(g) {
    fly({ tx: 0, ty: yOf(g), tz: 0, r: rOf(g) * 1.6 + (SMALL() ? 16 : 11), ph: 1.36 }, 1.3);
  }

  // ---------- Entrées ----------
  function pick(cx, cy) {
    const rect = R.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(v, camera);
    const hit = ray.intersectObjects(sprites, false)[0];
    return hit ? hit.object.userData.id : null;
  }
  function stopFlight() { if (flight) { Object.assign(goal, cur); flight = null; } }
  function noteInteract() { if (!interacted) { interacted = true; $('#treeHint').classList.add('off'); } }
  function bindInput(cv) {
    const pts = new Map(); let start = null, last = null, pinch = null, mid = null, moved = false, btn = 0, t0 = 0;
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) { start = [e.clientX, e.clientY]; last = start; moved = false; btn = e.button; t0 = performance.now(); }
      pinch = null; mid = null;
    });
    cv.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) {
        if (e.pointerType === 'mouse') { const id = pick(e.clientX, e.clientY); setHover(id, e.clientX, e.clientY); }
        return;
      }
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size >= 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = (a[1] + b[1]) / 2;
        if (pinch) { stopFlight(); goal.r *= pinch / d; goal.ty += (m - mid) * .035 * Math.max(.5, goal.r / 30); clampGoal(); noteInteract(); }
        pinch = d; mid = m; moved = true; return;
      }
      const dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY];
      if (!moved && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 6) moved = true;
      if (!moved) return;
      stopFlight(); noteInteract(); setHover(null);
      if (btn === 2 || e.shiftKey) {
        goal.ty += dy * .03 * Math.max(.5, goal.r / 30);
        goal.tx -= Math.cos(goal.th) * dx * .02 * goal.r / 30; goal.tz += Math.sin(goal.th) * dx * .02 * goal.r / 30;
      } else { goal.th -= dx * .0055; goal.ph -= dy * .0042; }
      clampGoal();
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (!pts.size && !moved && performance.now() - t0 < 600 && btn === 0) {
        const id = pick(e.clientX, e.clientY);
        noteInteract();
        if (id) { setHover(null); flyTo(id); openSheet(id, { noFly: true }); }
      }
      if (pts.size === 1) { last = [...pts.values()][0]; pinch = null; }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => setHover(null));
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('wheel', e => {
      e.preventDefault(); stopFlight(); noteInteract();
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      goal.r *= Math.exp(dy * (e.ctrlKey ? .01 : .0011)); clampGoal();
    }, { passive: false });
  }
  function setHover(id, x, y) {
    const tip = $('#tip');
    if (hoverId !== id) {
      hoverId = id; R.domElement.style.cursor = id ? 'pointer' : 'grab';
      if (id) { tip.textContent = ''; tip.append(el('b', null, fullName(P[id]))); const s = [years(P[id]), relPhrase(id)].filter(Boolean).join(' · '); if (s) tip.append(el('span', null, s)); }
      tip.classList.toggle('on', !!id);
    }
    if (id && x != null) { const r = stage.getBoundingClientRect(); tip.style.transform = `translate(${x - r.left + 16}px, ${y - r.top + 14}px)`; }
  }
  document.addEventListener('keydown', e => {
    if (!active || /INPUT|TEXTAREA/.test(document.activeElement.tagName) || !$('#guide').hidden || !$('#search').hidden || PRESENT.running()) return;
    const k = e.key, step = .12;
    if (k === 'ArrowLeft') goal.th += step; else if (k === 'ArrowRight') goal.th -= step;
    else if (k === 'ArrowUp') goal.ph -= .06; else if (k === 'ArrowDown') goal.ph += .06;
    else if (k === '+' || k === '=') goal.r /= 1.15; else if (k === '-') goal.r *= 1.15;
    else if (k === 'PageUp') goal.ty += 3; else if (k === 'PageDown') goal.ty -= 3;
    else return;
    e.preventDefault(); stopFlight(); clampGoal(); noteInteract();
  });
  document.querySelector('.ctrl-pad').addEventListener('click', e => {
    const b = e.target.closest('[data-cam]'); if (!b) return;
    noteInteract(); stopFlight();
    ({ in: () => { goal.r /= 1.35; }, out: () => { goal.r *= 1.35; }, up: () => { goal.ty += 4; }, down: () => { goal.ty -= 4; }, home: () => overview() })[b.dataset.cam]();
    clampGoal();
  });

  function buildRail() {
    const rail = $('#genRail'); rail.textContent = '';
    LAYOUT.gens.forEach(g => {
      const b = el('button', null, genShort(g), { 'data-g': g });
      b.addEventListener('click', () => { noteInteract(); goGen(g); });
      rail.appendChild(b);
    });
  }
  function updateRail() {
    let best = null, bd = 1e9;
    LAYOUT.gens.forEach(g => { const d = Math.abs(yOf(g) - cur.ty); if (d < bd) { bd = d; best = g; } });
    $$('#genRail button').forEach(b => b.classList.toggle('on', +b.dataset.g === best && cur.r < 45));
  }

  // ---------- Boucle ----------
  let fpsAcc = 0, fpsN = 0, fpsDone = false;
  function resize() {
    if (!R) return;
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    R.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, clock.getDelta());
    uTime.value += dt;
    if (flight) {
      const t = clamp((performance.now() - flight.t0) / flight.dur, 0, 1), k = ease(t);
      for (const key in cur) cur[key] = lerp(flight.from[key], flight.to[key], k);
      if (t >= 1) flight = null;
    } else {
      const k = 1 - Math.exp(-dt / .11);
      for (const key in cur) cur[key] += (goal[key] - cur[key]) * k;
    }
    const cp = camFrom(cur);
    if (cp.y < .5) cp.y = .5;
    camera.position.copy(cp); camera.lookAt(cur.tx, cur.ty, cur.tz);
    // Décalage quand la fiche est ouverte : la personne reste visible à côté de la fiche
    const w = stage.clientWidth, h = stage.clientHeight;
    const want = sheetOpen && !PRESENT.running() ? (SMALL() ? Math.min(h * .55, h - 120) : Math.min(500, w * .45)) : 0;
    offS += (want - offS) * (1 - Math.exp(-dt / .18));
    if (offS > .5) { if (SMALL()) camera.setViewOffset(w, h + offS, 0, offS, w, h); else camera.setViewOffset(w + offS, h, offS, 0, w, h); }
    else if (camera.view && camera.view.enabled) camera.clearViewOffset();
    sky.position.copy(camera.position);
    // Médaillons : survol et sélection
    const tnow = uTime.value;
    for (const sp of sprites) {
      const id = sp.userData.id;
      let k = clamp(camera.position.distanceTo(sp.position) / 30, 1, 1.55);
      if (id === hoverId) k *= 1.12;
      if (id === selId && sheetOpen) k *= 1.1 + Math.sin(tnow * 3) * .04;
      const s = sp.userData.base * k;
      sp.scale.x += (s - sp.scale.x) * .2; sp.scale.y = sp.scale.x * (sp.material.map.image.height / sp.material.map.image.width);
    }
    // Pollen qui flotte
    if (pollen && !REDUCED) {
      const a = pollen.geometry.attributes.position, b = pollen.userData.base;
      for (let i = 0; i < a.count; i++) {
        a.array[i * 3] = b[i * 3] + Math.sin(tnow * .3 + i) * .8;
        a.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(tnow * .5 + i * 1.7) * .6;
        a.array[i * 3 + 2] = b[i * 3 + 2] + Math.cos(tnow * .25 + i * .7) * .8;
      }
      a.needsUpdate = true;
    }
    R.render(scene, camera);
    if (onFrame) onFrame(R.domElement);
    updateRail();
    if (!fpsDone) {
      fpsAcc += dt; fpsN++;
      if (fpsN === 120) {
        fpsDone = true;
        if (fpsAcc / fpsN > .03 && R.getPixelRatio() > 1) { R.setPixelRatio(Math.max(1, R.getPixelRatio() - .5)); resize(); }
      }
    }
  }
  function start() { if (!raf && built) { clock.getDelta(); raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (active) start(); });

  async function build() {
    if (built || failed) return built;
    if (!webglOK()) { failed = true; $('#treeNoGL').hidden = false; return false; }
    try {
      R = new THREE.WebGLRenderer({ antialias: !LOW, powerPreference: 'high-performance' });
    } catch (e) { failed = true; $('#treeNoGL').hidden = false; return false; }
    R.setPixelRatio(Math.min(devicePixelRatio || 1, LOW ? 1.5 : 2));
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    stage.appendChild(R.domElement);
    R.domElement.setAttribute('aria-label', 'Arbre de la famille en 3D. Utilise la liste ou le plan pour une lecture au clavier.');
    R.domElement.style.cursor = 'grab';
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(50, 1, .1, 2200);
    clock = new THREE.Clock();
    placeNodes();
    buildWorld();
    const barkMat = new THREE.MeshStandardMaterial({ map: barkTex(), color: 0xb9a48c, roughness: .95, metalness: 0 });
    buildTree(barkMat);
    buildFoliage();
    buildGrass();
    await buildMedals();
    bindInput(R.domElement);
    buildRail();
    new ResizeObserver(resize).observe(stage);
    resize();
    built = true;
    return true;
  }

  return {
    async enter() {
      active = true;
      const ok = await build();
      if (!ok || !active) return;
      start();
      if (firstEnter) {
        firstEnter = false;
        const hint = $('#treeHint');
        hint.textContent = COARSE ? 'Glisse pour tourner autour de l’arbre · touche un médaillon pour ouvrir une fiche' : 'Glisse pour tourner autour de l’arbre · molette pour zoomer · clique sur un médaillon';
        setTimeout(() => hint.classList.add('off'), 9000);
        if (!pendingFocus) {
          Object.assign(cur, { tx: 0, ty: 14, tz: 0, r: 150, th: .9, ph: 1.5 }); Object.assign(goal, cur);
          overview(REDUCED ? 0 : 3.4);
        }
      }
      if (pendingFocus) {
        const id = pendingFocus; pendingFocus = null;
        if (cur.r > 100) { Object.assign(cur, { tx: 0, ty: 14, tz: 0, r: 90, th: .4, ph: 1.45 }); Object.assign(goal, cur); }
        flyTo(id, 2);
      }
    },
    leave() { active = false; stop(); setHover(null); },
    focus(id) { if (built) flyTo(id); else pendingFocus = id; },
    sheet(open) { sheetOpen = open; if (!open) selId = null; },
    // pour la présentation
    ensure: build,
    flyTo, overview,
    setOnFrame(fn) { onFrame = fn; },
    canvas: () => R && R.domElement,
    goGen,
  };
})();
HOOKS.arbre = TREE;
