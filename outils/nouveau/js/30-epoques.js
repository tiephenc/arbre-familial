// ===================== Les époques : une pièce meublée par époque, une porte entre chaque =====================
const PORTE = [.6875, .19318, .11364, .53693]; // place de la porte, la même dans les neuf images
// Lueurs vivantes : [x, y, rayon, couleur, force]
const LUEUR = { rois: [[.215, .64, .2, '#ff8a2e', 1], [.54, .55, .06, '#ffc061', .7]], lumieres: [[.215, .66, .15, '#ff8a2e', 1], [.387, .09, .1, '#ffd48a', .5]], revolution: [[.945, .62, .09, '#ff7a24', 1], [.297, .5, .07, '#ffc061', .7]], restauration: [[.387, .475, .13, '#ffdc9a', .7]], empire2: [[.225, .66, .15, '#ff8a2e', 1], [.95, .48, .1, '#ffcf8c', .6], [.43, .07, .12, '#ffcf8c', .5]], republique: [[.12, .67, .07, '#ff7a24', 1], [.387, .23, .12, '#ffd48a', .4]], guerres: [[.38, .13, .16, '#ffcf8c', .5], [.12, .48, .07, '#ffb850', .8]], moderne: [[.478, .5, .08, '#a8e4ef', .9], [.17, .2, .1, '#ffd8a0', .4]], internet: [[.163, .46, .05, '#a9d0ff', .8], [.533, .5, .09, '#b9dcff', .7], [.23, .35, .035, '#ff7a45', .8], [.341, .08, .1, '#ffe6b8', .4]] };
let roomI = null, moving = false;
const PIC = {}; const piece = k => PIC[k] || (PIC[k] = ouvrir(D.pieces[k].src));
function eraPhoto(i) { // une vraie photo de famille dans le cadre, si l'on en a une de l'époque
  const e = ERAS[i], tall = e.k === 'moderne'; return D.media.filter(m => m.kind === 'photo' && m.year >= e.a && m.year <= e.b).sort((a, b) => ((b.h > b.w) === tall) - ((a.h > a.w) === tall) || b.w - a.w)[0] || null;
}
function enterRoom(i, porte) {
  if (moving) return; const next = () => { setAddress('#epoques/' + ERAS[i].k, 'replaceState'); renderRoom(i); };
  if (!porte || REDUCED) { porte ? next() : morph(next); return; }
  moving = true; const st = $('.stage'), sc = $('.scene'), d = $('.pdoor'), r = d.getBoundingClientRect(), b = sc.getBoundingClientRect(), s = st.getBoundingClientRect();
  st.style.transformOrigin = (r.left + r.width / 2 - s.left) + 'px ' + (r.top + r.height * .45 - s.top) + 'px'; d.classList.add('open'); sc.classList.add('go');
  const k = Math.max(b.width / r.width, b.height / r.height) * 1.12, dx = b.left + b.width / 2 - (r.left + r.width / 2), dy = b.top + b.height / 2 - (r.top + r.height * .45);
  Promise.all([st.animate([{ transform: 'none' }, { transform: 'none', offset: .28 }, { transform: `translate(${dx}px, ${dy}px) scale(${k})` }], { duration: 1900, easing: 'cubic-bezier(.65,0,.3,1)', fill: 'forwards' }).finished, piece(ERAS[i].k)]).then(() => {
    next(); moving = false; const n = $('.stage'); n.animate([{ opacity: .35, transform: 'scale(1.16)' }, { opacity: 1, transform: 'none' }], { duration: 1100, easing: 'cubic-bezier(.16,.8,.3,1)' }); $('.rtext').animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: 160, fill: 'backwards', easing: 'ease-out' }); $('.rtext h1').focus({ preventScroll: true });
  }).catch(() => { moving = false; next(); });
}
function sceneNode(i) {
  const e = ERAS[i], sc = el('div', 'scene'), st = el('div', 'stage'), im = el('img', 'room', null, { alt: 'Intérieur imaginé : ' + e.n + ', ' + e.d }); im.draggable = false; piece(e.k).then(u => { im.src = u; }, () => {}); st.append(im);
  (LUEUR[e.k] || []).forEach(([x, y, r, c, f], n) => { const g = el('i', 'glow'); g.style.cssText = `left:${(x - r) * 100}%;top:${(y - r * 2.25) * 100}%;width:${r * 200}%;height:${r * 450}%;--g:${c};--f:${f};animation-delay:-${n * .7}s`; st.append(g); });
  accrocher(st, e.k);
  const pi = D.pieces[e.k], pos = (n, [x, y, w, h]) => { n.style.cssText += `left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%;`; return n; };
  if (pi.cadre) { const m = eraPhoto(i), f = pos(el(m ? 'button' : 'span', 'cadre', null, m ? { type: 'button', 'aria-label': 'Agrandir : ' + m.cap } : {}), pi.cadre); if (m) { const p = el('img', null, null, { alt: '' }); p.src = m.th; f.append(p); f.addEventListener('click', () => openBox(m.id)); } else f.append(el('span', null, SMALL() ? 'Ta photo ici' : 'Une place pour une photo de famille')); st.append(f); }
  if (i > 0) { // la porte vers l'époque d'avant : le battant est découpé dans l'image
    const q = ERAS[i - 1], [x, y, w, h] = PORTE, d = pos(el('button', 'pdoor', null, { type: 'button', 'aria-label': 'Pousser la porte : ' + q.n + ', ' + q.d }), PORTE), b = el('span', 'beyond'), l = el('span', 'leaf'); piece(q.k).then(u => { b.style.backgroundImage = `url(${u})`; }, () => {}); piece(e.k).then(u => { l.style.backgroundImage = `url(${u})`; }, () => {});
    l.style.backgroundSize = `${100 / w}% ${100 / h}%`; l.style.backgroundPosition = `${x / (1 - w) * 100}% ${y / (1 - h) * 100}%`; const t = el('span', 'plate'); t.append(el('b', null, q.n), el('small', null, q.d)); d.append(b, l, t); d.addEventListener('click', () => enterRoom(i - 1, true)); st.append(d);
  }
  const box = el('div', 'objbox', null, { 'aria-live': 'polite' }); box.hidden = true; let on = null;
  EPOQUE[e.k].obj.forEach(([x, y, t, s]) => { const b = el('button', 'hot', null, { type: 'button', 'aria-label': t }); b.style.left = x * 100 + '%'; b.style.top = y * 100 + '%'; if (x < .14 || x > .86) b.classList.add(x < .5 ? 'gauche' : 'droite'); b.append(el('span', null, t)); b.addEventListener('click', () => { const same = on === b; if (on) on.classList.remove('on'); on = same ? null : b; box.hidden = same; if (same) return; b.classList.add('on'); box.textContent = ''; box.append(el('b', null, t), el('p', null, s)); const c = btn('Fermer', 'quiet', () => { b.classList.remove('on'); on = null; box.hidden = true; }); box.append(c); }); st.append(b); });
  sc.append(st); const cl = el('div', 'sceneclip'); cl.append(sc, box);
  requestAnimationFrame(() => { const w = st.offsetWidth - sc.clientWidth; if (w > 0) sc.scrollLeft = st.offsetWidth * .6 - sc.clientWidth / 2; }); return cl;
}
function renderRoom(i) {
  roomI = i; const e = ERAS[i], T = EPOQUE[e.k], v = $('#v-epoques'); v.textContent = ''; v.append(sceneNode(i));
  const w = el('div', 'wrap rtext'); w.append(el('p', 'rcap', 'Touche les ronds blancs pour découvrir les objets et les images aux murs pour les agrandir' + (i ? ', ou pousse la porte pour remonter le temps.' : '. C’est la plus ancienne pièce : avant elle, les registres n’existent plus.')));
  const zik = MUSIQUE.barre(e.k); if (zik) w.append(zik);
  const bar = el('nav', 'eras', null, { 'aria-label': 'Choisir une époque' });
  ERAS.forEach((x, j) => { const b = el('button', null, null, { type: 'button' }); if (j === i) b.setAttribute('aria-current', 'true'); b.append(el('b', null, x.n), el('small', null, x.d)); b.addEventListener('click', () => j !== i && enterRoom(j)); bar.append(b); });
  const here = IDS.filter(id => eraIdx(id) === i), g = el('div', 'rcols'), l = el('div'), r = el('div');
  l.append(el('h1', null, e.n, { tabindex: '-1' }), el('p', 'rdate', cap(e.d)), paras(T.intro, 'txt big'));
  const nx = el('div', 'acts'); nx.append(btn('Imagine-toi à cette époque', 'main', () => openVie({ era: i }))); if (i > 0) nx.append(btn('Pousser la porte : ' + ERAS[i - 1].n, '', () => { scrollTo({ top: 0, behavior: 'instant' }); enterRoom(i - 1, true); })); if (i < ERAS.length - 1) nx.append(btn('Revenir vers ' + ERAS[i + 1].n, 'quiet', () => enterRoom(i + 1))); const tb = talkButton(() => [e.n, ...T.intro, ...THEMES.flatMap((t, k) => [t, T.vie[k]])].join('. ')); if (tb) nx.append(tb); l.append(nx);
  const jobs = count(here.map(id => jobOf(P[id]))), tj = top(jobs, 6);
  if (tj.length) { l.append(el('h2', null, 'Leurs métiers')); const c = el('div', 'jobs'); tj.forEach(j => c.append(btn(j + ' (' + jobs[j] + ')', 'tag', () => { resetFilters(); FIL.job = j; FIL.era = String(i); go('chercher'); }))); l.append(c); }
  r.append(el('h2', null, 'La famille à cette époque'));
  const score = id => (photoOf(P[id]) ? 6 : 0) + (P[id].anec.length ? 3 : 0) + (BRANCH.direct.has(id) ? 2 : 0) + (P[id].occu ? 1 : 0), best = here.slice().sort((a, b) => score(b) - score(a));
  const pickd = [], seen = {}; best.forEach(id => { const k = BRANCH.of[id]; if (pickd.length < 5 && (seen[k] || 0) < 2) { pickd.push(id); seen[k] = (seen[k] || 0) + 1; } }); pickd.forEach(id => r.append(card(id, relPhrase(id))));
  r.append(btn('Voir les ' + here.length + ' personnes nées à cette époque', '', () => { resetFilters(); FIL.era = String(i); go('chercher'); }));
  g.append(l, r); w.append(bar, g, el('h2', 'vieh', 'La vie de tous les jours'));
  const vg = el('div', 'vieg'); THEMES.forEach((t, k) => { const a = el('article'); a.append(el('h3', null, t), el('p', null, T.vie[k])); vg.append(a); }); w.append(vg);
  const ds = DOCG.filter(d => d.kind === 'document' && dera(d) === i && d.doc).sort((a, b) => hash(a.cap) - hash(b.cap)).slice(0, SMALL() ? 4 : 3); if (ds.length) { w.append(el('h2', 'vieh', 'Des papiers de cette époque')); const dg = el('div', 'docs big'); ds.forEach(d => dg.append(docCard(d))); w.append(dg, btn('Voir tous les documents de l’époque', '', () => { Object.assign(DF, { q: '', type: '', br: '', era: String(i) }); go('documents'); })); }
  v.append(w); if (i > 0) piece(ERAS[i - 1].k).catch(() => {});
  requestAnimationFrame(() => { const c = $('[aria-current]', bar); if (c) bar.scrollLeft += c.getBoundingClientRect().left - bar.getBoundingClientRect().left - 60; });
}
ENTER.epoques = k => { let i = ERAS.findIndex(e => e.k === k); renderRoom(i >= 0 ? i : roomI != null ? roomI : ERAS.length - 1); };

// ===================== Imagine-toi à sa place =====================
const REGNES = [[1610, 'Henri IV est roi'], [1643, 'Louis XIII est roi'], [1715, 'Louis XIV est roi'], [1774, 'Louis XV est roi'], [1792, 'Louis XVI est roi'], [1804, 'la République remplace le roi'], [1815, 'Napoléon est empereur'], [1824, 'Louis XVIII est roi'], [1830, 'Charles X est roi'], [1848, 'Louis-Philippe est roi'], [1852, 'la France est une république'], [1870, 'Napoléon III est empereur']];
const AGES = [[10, 'enfant', 'À 10 ans'], [30, 'adulte', 'À 30 ans'], [60, 'ancien', 'À 60 ans']];
function agesDe(id) { // seulement des âges que la personne a vraiment atteints
  const p = P[id], b = p.birth && p.birth.y; if (!b || b >= 1930) return []; let fin = p.death && p.death.y; if (!fin) fin = Math.max(b, ...unionsOf(id).flatMap(u => [u.fam.marr && u.fam.marr.y, ...u.fam.ch.map(c => P[c] && (P[c].birth || {}).y)]).filter(Boolean)); return AGES.filter(([a]) => b + a <= fin);
}
function faitsA(id, y) {
  const p = P[id], b = p.birth.y, out = [], [fa, mo] = parentsOf(id), alive = [], sib = siblingsOf(id).filter(s => (P[s.id].birth || {}).y <= y && !((P[s.id].death || {}).y < y)).length;
  [[fa, 'père'], [mo, 'mère']].forEach(([q, w]) => { const d = q && P[q] && P[q].death && P[q].death.y; if (d && d > y) alive.push((w === 'père' ? 'ton père ' : 'ta mère ') + firstName(P[q])); else if (d && d <= y && d > b) out.push((w === 'père' ? 'Ton père ' + firstName(P[q]) + ' est mort' : 'Ta mère ' + firstName(P[q]) + ' est morte') + ' en ' + d + '.'); });
  if (alive.length) out.unshift(cap(alive.join(' et ')) + (alive.length > 1 ? ' vivent' : ' vit') + ' encore.'); if (sib) out.push('Tu as ' + plural(sib, 'frère ou sœur connu', 'frères et sœurs connus') + '.');
  unionsOf(id).forEach(u => { const m = u.fam.marr && u.fam.marr.y, sd = u.sp && P[u.sp] && (P[u.sp].death || {}).y; if (m && m <= y && u.sp && P[u.sp] && !(sd < y)) out.push(m === y ? `Tu te maries cette année avec ${fullName(P[u.sp])}.` : `Tu as épousé ${fullName(P[u.sp])} il y a ${plural(y - m, 'an')}.`); const k = u.fam.ch.filter(c => P[c] && (P[c].birth || {}).y <= y && !((P[c].death || {}).y < y)).map(c => firstName(P[c])); if (k.length) out.push(k.length === 1 ? 'Ton enfant s’appelle ' + k[0] + '.' : 'Tes enfants s’appellent ' + liste(k.slice(0, 7)) + '.'); }); return out;
}
function openVie({ id, era, age }) {
  const p = id && P[id], d = el('dialog', 'vie'), bg = el('div', 'vie-bg'), pan = el('div', 'vie-p'); let step = 0, S = [], A = age || (p ? agesDe(id)[agesDe(id).length > 1 ? 1 : 0] : AGES[0]);
  function plan() {
    const y = p ? p.birth.y + A[0] : null, ei = p ? ERAS.findIndex(e => y >= e.a && y <= e.b) : era, e = ERAS[ei], T = EPOQUE[e.k], mar = p ? unionsOf(id).filter(u => u.fam.marr && u.fam.marr.y <= y && u.fam.marr.place).map(u => u.fam.marr.place).pop() : '', lieu = p ? mar || p.birth.place || '' : '', loin = p && AILLEURS.find(([r]) => r.test(lieu)), J = loin ? loin[2][A[1]] : T.jour[A[1]], job = p && A[1] === 'adulte' && y < 1920 && !loin ? METIER_JOUR[jobOf(p)] : null;
    const O = T.obj, at = k => O[k % O.length].slice(0, 2); S = []; bg.dataset.loin = loin ? 1 : ''; const [im, ca] = bg.firstChild.children, cd = D.pieces[e.k].cadre, ph = !loin && cd && eraPhoto(ei); ca.hidden = !ph; if (ph) { ca.src = ph.m ? ph.m.th : ph.th; ca.style.cssText = `left:${cd[0] * 100}%;top:${cd[1] * 100}%;width:${cd[2] * 100}%;height:${cd[3] * 100}%`; } if (!loin) piece(e.k).then(u => { im.src = u; }); else im.removeAttribute('src');
    const approx = p && /^(vers|avant|après|entre)/.test(p.birth.date), reg = REGNES.find(([f]) => y < f), ev = p && HIST.filter(([h]) => h <= y && h > y - 6).pop();
    if (p) { S.push({ k: 'Ce que l’on sait', vrai: 1, t: `Tu t’appelles ${[firstName(p), p.last].filter(Boolean).join(' ')}.`, s: [`Nous sommes ${approx ? 'vers' : 'en'} ${y}. Tu as ${approx ? 'environ ' : ''}${A[0]} ans.`, lieu ? (mar ? 'Ton mariage a eu lieu à ' : 'Tu viens de ') + place1(lieu) + '.' : '', y >= 1589 && !loin ? cap(y >= 1940 && y <= 1944 ? 'la France est occupée par l’armée allemande' : reg ? reg[1] : 'la France est une république') + '.' : '', !loin && p.sex === 'M' && A[0] < 50 && A[0] > 17 && ((y >= 1914 && y <= 1918) || (y >= 1940 && y <= 1944)) ? (y < 1920 ? 'Presque tous les hommes de ton âge sont à la guerre.' : 'Beaucoup d’hommes de ton âge sont prisonniers en Allemagne.') : '', ev && !loin ? 'On parle encore de ceci : ' + ev[1].charAt(0).toLowerCase() + ev[1].slice(1) + ' (' + ev[0] + ').' : ''].filter(Boolean), f: [.5, .5, 1.05] }); const fx = faitsA(id, y); if (fx.length) S.push({ k: 'Ce que l’on sait', vrai: 1, t: 'Ta famille', s: fx, f: [.52, .3, 1.7] }); }
    else S.push({ k: 'Imagine', t: 'Ferme les yeux un instant.', s: [`Nous sommes ${ei === 0 ? 'sous Louis XIV' : 'dans la période « ' + e.n + ' »'}, ${e.d}. Tu as ${A[0]} ans.`], f: [.5, .5, 1.05] });
    S.push({ k: loin ? 'Imagine, ' + loin[1].charAt(0).toLowerCase() + loin[1].slice(1) : 'Imagine', t: 'Le matin', s: [J[0]], f: [...at(0), 1.9] }, { k: 'Imagine', t: 'La journée', s: job ? [job, J[1]] : [J[1]], f: [...at(1), 1.9] }, { k: 'Imagine', t: 'Le soir', s: [J[2]], f: [...at(2), 1.9] }, { k: 'Et toi ?', t: loin ? 'Que lui demanderais-tu si tu pouvais lui parler cinq minutes ?' : T.q, s: ['Garde ta réponse pour toi, ou raconte-la à la famille.'], f: [.5, .5, 1.05], end: 1 });
  }
  function draw(anim) {
    const s = S[step], ages = p ? agesDe(id) : AGES; bg.style.setProperty('--x', s.f[0] * 100 + '%'); bg.style.setProperty('--y', s.f[1] * 100 + '%'); bg.style.setProperty('--z', s.f[2]); pan.textContent = '';
    const tabs = el('div', 'seg'); ages.forEach(a => { const b = el('button', null, a[2], { type: 'button', 'aria-pressed': String(a[0] === A[0]) }); b.addEventListener('click', () => { A = a; step = 0; plan(); draw(1); }); tabs.append(b); }); if (ages.length > 1) pan.append(tabs);
    const c = el('div', 'vie-c'); c.append(el('p', 'vie-k' + (s.vrai ? ' vrai' : ''), s.k), el('h2', null, s.t, { tabindex: '-1' })); s.s.forEach(t => c.append(el('p', null, t))); pan.append(c);
    const a = el('div', 'acts'); if (step) a.append(btn('Avant', 'quiet', () => { step--; draw(1); })); if (!s.end) a.append(btn('Continuer', 'main', () => { step++; draw(1); })); else { a.append(btn('Écrire ma réponse', 'main', () => { d.close(); if (id) SHARE.who = id; SHARE.kind = 'histoire'; SHARE.txt = SHARE.txt || S[step].t + '\n\n'; go('partager'); })); if (p) a.append(btn('Lire son histoire', '', () => { d.close(); if (VIEW !== 'fiche') go('fiche', id); })); }
    const tb = talkButton(() => [s.t, ...s.s].join(' ')); if (tb) a.append(tb); a.append(btn('Fermer', 'quiet', () => d.close())); pan.append(a, el('p', 'vie-n', (step + 1) + ' sur ' + S.length + (p ? '. Les scènes du matin, du jour et du soir sont imaginées d’après la vie ordinaire de l’époque.' : '')));
    if (anim && !REDUCED) c.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'ease-out' }); if (anim) $('h2', c).focus({ preventScroll: true });
  }
  const vs = el('div', 'vie-s'); vs.append(el('img', 'vie-i', null, { alt: '' }), el('img', 'vie-f', null, { alt: '' })); bg.append(vs); d.append(bg, pan); d.addEventListener('close', () => { stopTalking(); d.remove(); }); document.body.append(d); plan(); draw(); d.showModal();
}
