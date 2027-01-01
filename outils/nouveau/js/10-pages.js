// ===================== Navigation =====================
const PAGES = ['accueil', 'arbre', 'chercher', 'epoques', 'carte', 'documents', 'partager', 'fiche'], ENTER = {};
// Un aperçu intégré (iframe) peut interdire de changer l'adresse : la navigation continue sans elle
function setAddress(h, how) { try { history[how](null, '', h); } catch (e) { /* sans adresse */ } }
let VIEW = null, lastList = 'accueil';
function go(view, arg, opts = {}) {
  if (!PAGES.includes(view)) view = 'accueil';
  const h = '#' + view + (arg ? '/' + arg : '');
  if (location.hash !== h && !opts.pop) setAddress(h, 'pushState');
  const apply = () => {
    stopTalking(); if (view !== 'epoques') MUSIQUE.eteindre();
    if (view !== 'carte') CARTE.sortir(); if (view !== 'arbre') TAP.sortir();
    if (view !== 'fiche') lastList = view;
    $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + view));
    VIEW = view; document.body.dataset.view = view;
    const tab = view === 'fiche' ? lastList : view;
    $$('.nav [data-go], .dock [data-go]').forEach(b => b.dataset.go === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    $('#plus').toggleAttribute('data-on', ['carte', 'documents', 'partager'].includes(tab)); if ($('#plus').hasAttribute('data-on')) $('#plus').setAttribute('aria-current', 'true'); else $('#plus').removeAttribute('aria-current');
    if (ENTER[view]) ENTER[view](arg);
    if (view === 'arbre' || view === 'chercher') { const w = $('#v-' + view); if (!$('.npt', w)) ($('.wrap', w) || w).append(el('p', 'npt', 'Les visages dessinés sont imaginés d’après l’époque, l’âge et le métier. Ce ne sont pas de vrais portraits.')); }
    if (!opts.keepScroll) scrollTo(0, 0);
    moveLens(from !== null);
  };
  const from = VIEW;
  if (from && from !== view) morph(apply); else apply();
}
addEventListener('popstate', () => { const [v, a] = location.hash.slice(1).split('/'); go(v || 'accueil', a, { pop: true }); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]'); if (b) { go(b.dataset.go, b.dataset.arg); return; }
  const p = e.target.closest('[data-person]'); if (p) go('fiche', p.dataset.person);
});
const btn = (label, cls, fn) => { const b = el('button', 'btn' + (cls ? ' ' + cls : ''), label, { type: 'button' }); if (fn) b.addEventListener('click', fn); return b; };

// Téléphone : les autres pages, dans une feuille qui monte du bas
$('#plus').addEventListener('click', () => {
  const d = el('dialog', 'sheet glass'), l = el('div', 'sheet-l');
  [['carte', 'La carte', 'Le chemin de ta famille, époque par époque'], ['documents', 'Les documents', 'Photos, cartes postales, actes anciens'], ['arbre', 'La tapisserie', 'Toute la famille en une image', 'tapisserie'], ['arbre', 'Les lignées', 'Chaque branche en quelques lignes', 'lignees'], ['partager', 'Partager un souvenir', 'Une histoire, une photo, une correction']].forEach(([g, t, s, a]) => { const b = el('button', null, null, { type: 'button' }); b.append(el('b', null, t), el('small', null, s)); b.addEventListener('click', () => { d.close(); go(g, a); }); l.append(b); });
  d.append(l, btn('Fermer', 'quiet', () => d.close())); d.addEventListener('click', e => { if (e.target === d) d.close(); }); d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
});

// Taille du texte : trois réglages, gardés sur l'appareil
const SIZES = ['', 'grand', 'tresgrand'];
function applySize() { document.documentElement.dataset.size = store.get('taille', ''); requestAnimationFrame(() => moveLens(false)); }
$('#size').addEventListener('click', () => {
  const n = SIZES[(SIZES.indexOf(store.get('taille', '')) + 1) % 3]; store.set('taille', n); applySize();
  toast({ '': 'Texte normal', grand: 'Texte grand', tresgrand: 'Texte très grand' }[n]);
});

// Verre liquide : la pastille glisse et s'étire vers l'onglet choisi
let lensX = null;
function moveLens(anim) {
  const cur = $('.dock [aria-current]'), lens = $('#lens');
  if (!cur || !cur.offsetWidth) { lens.style.opacity = 0; return; }
  const x = cur.offsetLeft, w = cur.offsetWidth; lens.style.opacity = 1; lens.style.width = w + 'px';
  const from = lensX; lensX = x; lens.style.transform = `translateX(${x}px)`;
  if (anim && from != null && from !== x && !REDUCED) {
    const d = Math.abs(x - from), mid = (from + x) / 2, st = 1 + Math.min(.55, d / w * .3);
    lens.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${mid}px) scale(${st}, .86)`, offset: .42 }, { transform: `translateX(${x}px) scale(.96, 1.05)`, offset: .78 }, { transform: `translateX(${x}px)` }], { duration: 480, easing: 'cubic-bezier(.3,.7,.3,1)' });
  }
}
// Réfraction sur les bords de la barre (navigateurs Chromium ; ailleurs, simple flou)
function liquidMap() {
  const d = $('#dock'), w = d.offsetWidth, h = d.offsetHeight;
  if (!w || !window.chrome) return;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), im = x.createImageData(w, h), r = h / 2, edge = 20;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const cx = clamp(i, r, w - r), dx = i - cx, dy = j - r, dist = Math.hypot(dx, dy) || 1, t = clamp((dist - (r - edge)) / edge, 0, 1), k = t * t * 127, o = (j * w + i) * 4;
    im.data[o] = 128 - dx / dist * k; im.data[o + 1] = 128 - dy / dist * k; im.data[o + 2] = 128; im.data[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  const f = $('#liquidMap'); f.setAttribute('href', c.toDataURL()); f.setAttribute('width', w); f.setAttribute('height', h);
  d.classList.add('liquid');
}
addEventListener('resize', () => { moveLens(false); liquidMap(); });

// Lecture à voix haute
let talking = null;
function stopTalking() { if (window.speechSynthesis) speechSynthesis.cancel(); if (talking) { talking.textContent = 'Écouter'; talking = null; } }
function talkButton(text) {
  if (!window.speechSynthesis) return null;
  const b = btn('Écouter', 'quiet', () => {
    if (talking === b) return stopTalking();
    stopTalking(); MUSIQUE.eteindre(); talking = b; b.textContent = 'Arrêter la lecture';
    const u = new SpeechSynthesisUtterance(text()); u.lang = 'fr-FR'; u.rate = .92; u.onend = () => { if (talking === b) stopTalking(); };
    speechSynthesis.speak(u);
  });
  return b;
}

// ===================== Carte d'une personne =====================
function card(id, over) {
  const p = P[id], b = el('button', 'pcard', null, { type: 'button', 'data-person': id });
  b.style.setProperty('--b', branchColor(id));
  const t = el('span', 'pc-t');
  if (over) t.appendChild(el('span', 'pc-o', over));
  t.appendChild(el('span', 'pc-n', fullName(p)));
  const s = [years(p), jobShort(p)].filter(Boolean).join(', '); if (s) t.appendChild(el('span', 'pc-s', s));
  b.append(medal(p), t); return b;
}

// ===================== Accueil =====================
ENTER.accueil = () => {
  const v = $('#v-accueil'); v.textContent = '';
  const w = el('div', 'wrap home'), me = viewer();
  const left = el('div', 'home-l');
  left.append(el('h1', null, me ? 'Bonjour ' + firstName(P[me]) : 'Notre famille'));
  const ys = IDS.map(id => (P[id].birth || {}).y).filter(Boolean);
  left.append(el('p', 'lead', `${IDS.length.toLocaleString('fr-FR')} personnes retrouvées, de ${Math.min(...ys)} à aujourd’hui. Qui cherches-tu${NB}?`));
  const f = el('form', 'bigsearch', null, { role: 'search' }), inp = el('input', null, null, { type: 'search', 'aria-label': 'Prénom ou nom', placeholder: 'Prénom ou nom', autocomplete: 'off' });
  f.append(inp, el('button', 'btn main', 'Chercher', { type: 'submit' }));
  f.addEventListener('submit', e => { e.preventDefault(); resetFilters(); FIL.q = inp.value; go('chercher'); });
  left.append(f);
  const who = el('p', 'who'); who.append(me ? 'Les liens de parenté sont calculés pour toi. ' : 'Dis-nous qui tu es pour voir tes liens avec chacun. ');
  who.append(btn(me ? 'Changer' : 'Choisir mon nom', 'link', () => pickMe())); left.append(who);
  w.append(left);
  const hero = M[D.hero];
  if (hero) {
    const fig = el('button', 'home-ph', null, { type: 'button', 'aria-label': 'Agrandir la photo' }), im = el('img', null, null, { alt: hero.cap });
    im.src = hero.th; fullSrc(hero).then(u => { im.src = u; });
    fig.append(im, el('span', null, hero.cap)); fig.addEventListener('click', () => openBox(hero.id)); w.append(fig);
  } else { const fig = illuFigure('lenain', 'home-ph'); if (fig) w.append(fig); } // sans photo publiable, un tableau d'époque
  const doors = el('div', 'doors');
  [['arbre', 'Remonter l’arbre', 'De parent en parent, une génération à la fois.', 'nantes'], ['epoques', 'Traverser les époques', 'Pousse une porte et découvre comment ils vivaient.', 'moissonneurs'], ['arbre', 'La tapisserie', 'Toute la famille en une seule image.', '', 'tapisserie'], ['carte', 'La carte du monde', 'Les lieux où nous avons vécu, de Machecoul à Mayotte.', 'conde'], ['documents', 'Les documents', 'Photos, cartes postales et actes anciens à lire.', 'condeplan'], ['partager', 'Partager un souvenir', 'Une histoire, une photo, une correction à proposer.', 'greuze']].forEach(([g, t, s, k, arg]) => {
    const b = el('button', 'door', null, { type: 'button', 'data-go': g }), im = el('img', null, null, { alt: '' }); if (arg) { b.dataset.arg = arg; im.src = TAP.fleurs(); } else illuSrc(k, im);
    const tx = el('span'); tx.append(el('b', null, t), el('small', null, s)); b.append(im, tx); doors.append(b);
  });
  w.append(doors, jourBox());
  // Une histoire vraie, tirée d'un acte : elle change à chaque visite
  const pool = IDS.filter(id => P[id].anec.length && BRANCH.of[id] != null && P[id].anec[0].length < 330);
  if (pool.length) {
    const box = el('section', 'story'), draw = () => {
      const id = pool[Math.floor(Math.random() * pool.length)], p = P[id];
      box.textContent = ''; box.append(el('h2', null, 'Une histoire de la famille'), el('p', 'story-t', p.anec[0]), card(id, relPhrase(id) || null), btn('Une autre histoire', 'quiet', () => morph(draw)));
    }; draw(); w.append(box);
  }
  v.append(w);
};
// Choisir quelqu'un dans une petite fenêtre
function choisirPersonne(question, aide, garder, choix, autre) {
  const d = el('dialog', 'pick'), inp = el('input', null, null, { type: 'search', placeholder: aide, 'aria-label': aide }), ul = el('div', 'pick-l');
  const fill = () => { ul.textContent = ''; const q = norm(inp.value.trim()).split(/\s+/);
    IDS.filter(id => garder(id) && q.every(m => norm(fullName(P[id])).includes(m))).sort((a, b) => (EST[b] || 0) - (EST[a] || 0)).slice(0, 40).forEach(id => {
      const c = card(id); c.removeAttribute('data-person'); c.addEventListener('click', () => { d.close(); choix(id); }); ul.append(c); });
    if (!ul.children.length) ul.append(el('p', null, 'Personne ne porte ce nom ici.')); };
  inp.addEventListener('input', fill); fill();
  if (autre) { autre.addEventListener('click', () => d.close()); d.classList.add('plus'); }
  d.append(...[el('h2', null, question), autre, inp, ul].filter(Boolean), btn('Fermer', 'quiet', () => d.close()));
  d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
}
const pickMe = () => choisirPersonne('Qui es-tu' + NB + '?', 'Ton prénom', id => (EST[id] || 0) > 1935 && !P[id].death, id => { store.set('moi', id); toast('Bonjour ' + firstName(P[id]) + NB + '!'); STEP.path = []; go(VIEW, null, { keepScroll: true }); });

// ===================== Recherche avec filtres =====================
const FIL = {}; let shown = 40;
function resetFilters() { Object.assign(FIL, { q: '', job: '', era: '', from: '', to: '', br: '', place: '', sort: 'nom' }); }
resetFilters();
const count = (arr) => { const c = {}; arr.forEach(x => { if (x !== '' && x != null) c[x] = (c[x] || 0) + 1; }); return c; };
const placesOf = p => [...new Set([p.birth, p.death].map(e => place1(e && e.place)).filter(Boolean))];
const HAY = {}; IDS.forEach(id => { const p = P[id]; HAY[id] = norm([fullName(p), p.occu, p.birth && p.birth.place, p.death && p.death.place].join(' ')); });
const PASS = {
  q: id => norm(FIL.q.trim()).split(/\s+/).every(w => HAY[id].includes(w)),
  job: id => jobOf(P[id]) === FIL.job, era: id => eraIdx(id) === +FIL.era,
  from: id => EST[id] >= +FIL.from, to: id => EST[id] <= +FIL.to,
  br: id => BRANCH.of[id] === +FIL.br, place: id => placesOf(P[id]).includes(FIL.place),
};
const matching = (skip) => { const ks = Object.keys(PASS).filter(k => k !== skip && FIL[k] !== '' && String(FIL[k]).trim()); return IDS.filter(id => ks.every(k => PASS[k](id))); };
function buildFilters() {
  const f = $('#filters'); f.textContent = '';
  const field = (label, node, cls) => { const l = el('label', 'fld' + (cls ? ' ' + cls : '')); l.append(el('span', null, label), node); return l; };
  const q = el('input', null, null, { type: 'search', id: 'f-q', placeholder: 'Prénom, nom, ville ou métier', autocomplete: 'off' }); q.value = FIL.q;
  q.addEventListener('input', () => { FIL.q = q.value; shown = 40; renderResults(); });
  const more = el('details', 'morefil'); more.open = innerWidth > 860 || ['job', 'era', 'from', 'to', 'br', 'place'].some(k => FIL[k] !== '');
  more.append(el('summary', null, 'Métier, époque, branche, lieu'));
  const grid = el('div', 'fgrid');
  const sel = (k, all) => { const s = el('select', null, null, { id: 'f-' + k, 'data-all': all }); s.addEventListener('change', () => { FIL[k] = s.value; shown = 40; renderResults(); }); return s; };
  grid.append(field('Métier', sel('job', 'Tous les métiers')), field('Époque de naissance', sel('era', 'Toutes les époques')), field('Famille', sel('br', 'Toute la famille')), field('Lieu', sel('place', 'Tous les lieux')));
  const yr = el('fieldset', 'fld yrs'); yr.append(el('legend', null, 'Né entre'));
  ['from', 'to'].forEach((k, i) => { const n = el('input', null, null, { type: 'number', inputmode: 'numeric', id: 'f-' + k, min: 1500, max: 2030, placeholder: i ? '1900' : '1600', 'aria-label': i ? 'Jusqu’en' : 'À partir de' }); n.value = FIL[k];
    n.addEventListener('input', () => { FIL[k] = n.value.length === 4 ? n.value : ''; shown = 40; renderResults(); }); if (i) yr.append(el('i', null, 'et')); yr.append(n); });
  const so = sel('sort', ''); [['nom', 'Nom de famille'], ['vieux', 'Du plus ancien au plus récent'], ['jeune', 'Du plus récent au plus ancien']].forEach(([v, t]) => so.append(new Option(t, v)));
  so.value = FIL.sort; grid.append(yr, field('Classer par', so)); more.append(grid);
  f.append(field('Nom ou mot', q, 'q'), more);
}
$('#filters').addEventListener('submit', e => { e.preventDefault(); document.activeElement.blur(); });
function fillSelect(k, vals, label, order) {
  const s = $('#f-' + k), c = count(vals), keys = Object.keys(c); if (FIL[k] !== '' && !(FIL[k] in c)) { keys.push(String(FIL[k])); c[FIL[k]] = 0; }
  keys.sort(order || ((a, b) => c[b] - c[a] || a.localeCompare(b, 'fr'))); s.textContent = '';
  s.append(new Option(s.dataset.all, '')); keys.forEach(x => s.append(new Option(label(x) + ' (' + c[x] + ')', x))); s.value = FIL[k];
}
const FLAB = { q: v => '« ' + v + ' »', job: v => v, era: v => ERAS[v].n, from: v => 'né à partir de ' + v, to: v => 'né jusqu’en ' + v, br: v => branchName(v), place: v => v };
function renderResults() {
  fillSelect('job', matching('job').map(id => jobOf(P[id])), x => x);
  fillSelect('era', matching('era').map(eraIdx).filter(i => i >= 0), x => ERAS[x].n + ', ' + ERAS[x].d, (a, b) => a - b);
  fillSelect('br', matching('br').map(id => BRANCH.of[id]), x => branchName(x), (a, b) => a - b);
  fillSelect('place', matching('place').flatMap(id => placesOf(P[id])), x => x);
  const r = matching();
  const key = id => /^\p{L}/u.test(P[id].last) ? P[id].last : 'zzz'; // noms inconnus à la fin
  const byName = (a, b) => key(a).localeCompare(key(b), 'fr') || (EST[a] || 0) - (EST[b] || 0);
  r.sort(FIL.sort === 'nom' ? byName : (a, b) => { const x = EST[a], y = EST[b]; if (!x || !y) return (x ? 0 : 1) - (y ? 0 : 1); return FIL.sort === 'vieux' ? x - y : y - x; });
  $('#count').textContent = r.length ? r.length.toLocaleString('fr-FR') + (r.length > 1 ? ' personnes' : ' personne') : 'Personne ne correspond. Enlève un filtre pour élargir.';
  const act = $('#active'); act.textContent = '';
  const on = Object.keys(FLAB).filter(k => FIL[k] !== '' && String(FIL[k]).trim());
  on.forEach(k => act.append(btn(FLAB[k](FIL[k]) + '  ×', 'tag', () => { FIL[k] = ''; const n = $('#f-' + k); if (n) n.value = ''; renderResults(); })));
  if (on.length > 1) act.append(btn('Tout effacer', 'link', () => { resetFilters(); buildFilters(); renderResults(); }));
  const ul = $('#results'); ul.textContent = '';
  r.slice(0, shown).forEach(id => { const li = el('li'); li.append(card(id, relPhrase(id))); ul.append(li); });
  const m = $('#moreRes'); m.hidden = r.length <= shown;
}
$('#moreRes').addEventListener('click', () => { shown += 60; renderResults(); });
ENTER.chercher = () => { buildFilters(); renderResults(); };

// ===================== Fiche =====================
// Repères : ce qui se passait pendant leur vie
const HIST = [[1610, 'Mort d’Henri IV, Louis XIII devient roi'], [1643, 'Louis XIV devient roi à quatre ans'], [1685, 'Louis XIV interdit la religion protestante'], [1693, 'Grande famine dans tout le royaume'], [1709, 'Le « grand hiver » : les récoltes gèlent, on meurt de faim'], [1715, 'Mort de Louis XIV'],
  [1774, 'Louis XVI devient roi'], [1789, 'La Révolution française commence'], [1793, 'Guerre de Vendée dans l’Ouest'], [1804, 'Napoléon devient empereur'], [1815, 'Défaite de Waterloo, retour des rois'], [1830, 'Révolution de Juillet, prise d’Alger'], [1848, 'Tous les hommes peuvent voter'],
  [1851, 'Le train arrive à Nantes'], [1870, 'Guerre contre la Prusse, chute de Napoléon III'], [1882, 'L’école devient obligatoire'], [1889, 'Inauguration de la tour Eiffel'], [1914, 'Début de la Première Guerre mondiale'], [1918, 'Fin de la Première Guerre mondiale'], [1936, 'Premiers congés payés'],
  [1939, 'Début de la Seconde Guerre mondiale'], [1945, 'Fin de la guerre, les femmes votent pour la première fois'], [1962, 'Indépendance de l’Algérie'], [1969, 'Premiers pas sur la Lune'], [1981, 'Abolition de la peine de mort'], [1998, 'La France gagne la Coupe du monde de football'], [2002, 'L’euro remplace le franc'], [2020, 'L’épidémie de Covid arrête le monde entier']];
function timeline(p) {
  const it = [], by = (p.birth || {}).y, dy = (p.death || {}).y;
  if (by) it.push({ y: by, t: 'Naissance' + (p.birth.place ? ' à ' + place1(p.birth.place) : '') });
  unionsOf(p.id).forEach(u => {
    if (u.fam.marr && u.fam.marr.y) it.push({ y: u.fam.marr.y, t: 'Mariage' + (u.sp && P[u.sp] ? ' avec ' + shortName(P[u.sp]) : '') + (u.fam.marr.place ? ' à ' + place1(u.fam.marr.place) : '') });
    u.fam.ch.forEach(c => { const y = P[c] && (P[c].birth || {}).y; if (y) it.push({ y, t: 'Naissance de ' + (P[c].sex === 'F' ? 'sa fille ' : 'son fils ') + firstName(P[c]), id: c }); });
  });
  parentsOf(p.id).forEach((x, i) => { const y = x && P[x] && P[x].death && P[x].death.y; if (y && by && y > by && (!dy || y < dy)) it.push({ y, t: 'Mort de ' + (i ? 'sa mère' : 'son père') }); });
  if (dy) it.push({ y: dy, t: 'Mort' + (p.death.place ? ' à ' + place1(p.death.place) : ''), last: 1 });
  if (!it.length) return null;
  if (by) { const end = dy || (by > 1925 ? new Date().getFullYear() : by + 50); let h = HIST.filter(([y]) => y >= by + 4 && y < end); while (h.length > 5) h = h.filter((_, i) => i % 2 === 0); h.forEach(([y, t]) => it.push({ y, t, h: 1 })); }
  it.sort((a, b) => a.y - b.y || (a.last || 0) - (b.last || 0));
  const ol = el('ol', 'line');
  it.forEach(e => {
    const li = el('li', e.h ? 'hist' : ''); li.append(el('b', null, String(e.y)));
    const d = el('span'); d.append(e.t); const a = by ? e.y - by : null;
    if (a > 0) d.append(el('small', null, a + ' ans')); li.append(d); ol.append(li);
  });
  return ol;
}
const sec = (title, ...nodes) => { const s = el('section', 'fsec'); s.append(el('h2', null, title), ...nodes.filter(Boolean)); return s; };
const paras = (arr, cls) => { const d = el('div', cls || 'txt'); arr.forEach(t => d.append(el('p', null, t))); return d; };
function docThumbs(id) {
  const g = el('div', 'docs');
  DOCG.filter(g => g.who.includes(id)).sort((a, b) => (a.kind === 'photo' ? 0 : 1) - (b.kind === 'photo' ? 0 : 1) || (a.year || 0) - (b.year || 0)).forEach(m => { g.append(docCard(m)); });
  return g;
}
// Le grand portrait de la fiche, dans un cadre de son époque, avec une légende claire
function tableau(id) {
  const p = P[id], s = PORTRAIT.sorte(id), y = EST[id], k = s === 'silhouette' ? 'nu' : y < 1790 ? 'or' : y < 1870 ? 'bois' : 'photo', f = el('figure', 'tab ' + k), c = el('div', 'tab-c'), t = el('figcaption', null, PORTRAIT.legende(id)); f.append(c, t);
  if (s === 'photo') {
    const ph = photoOf(p), b = cropBox(ph.m, ph.crop, 100), z = Math.max(1, 125 / b.h), w = b.w * z, h = b.h * z, x = clamp(b.x * z - 50 * (z - 1), 100 - w, 0), top = clamp(b.y * z + 6, 125 - h, 0), g = el('button', null, null, { type: 'button', 'aria-label': 'Agrandir la photo : ' + ph.m.cap }), im = el('img', null, null, { alt: '' });
    im.style.cssText = `width:${w}%;height:${h / 1.25}%;left:${x}%;top:${top / 1.25}%`; im.src = ph.m.th; ouvrir(ph.m.src).then(u => { im.src = u; }, () => {}); g.append(im); g.addEventListener('click', () => openBox(ph.m.id)); c.append(g); return f;
  }
  const n = PORTRAIT.toileDe(id, 520); n.setAttribute('role', 'img'); n.setAttribute('aria-label', PORTRAIT.legende(id)); c.append(n);
  if (EST[id] > 1890) f.append(btn(s === 'silhouette' && y > 1930 ? 'Envoyer une vraie photo' : 'J’ai une photo', 'link', () => { SHARE.who = id; SHARE.kind = 'photo'; go('partager'); }));
  return f;
}
ENTER.fiche = id => {
  const v = $('#v-fiche'), p = P[id]; v.textContent = ''; if (!p) { go('chercher'); return; }
  const w = el('article', 'wrap fiche'); w.style.setProperty('--b', branchColor(id));
  const head = el('header', 'fhead'), m = tableau(id); $('.tab-c', m).style.viewTransitionName = 'p-' + id; head.append(m);
  const ht = el('div'), rel = relPhrase(id); if (rel) ht.append(el('p', 'frel', rel));
  ht.append(el('h1', null, fullName(p)), el('p', 'lead', lifeSentence(p, true) || 'On ne connaît encore que son nom.'));
  const ci = confInfo(p), cf = el('p', 'conf ' + ci.cls); cf.append(el('b', null, ci.label), ' ' + ci.title); ht.append(cf);
  const act = el('div', 'acts'); act.append(btn('Voir dans l’arbre', 'main', () => { STEP.start(id); go('arbre', 'pas'); })); if (agesDe(id).length) act.append(btn('Imagine-toi à sa place', '', () => openVie({ id })));
  const story = () => [fullName(p), rel, lifeSentence(p, true), ...p.anec, ...p.fame, ...p.job, ...p.ctx.map(i => D.ctx[i])].filter(Boolean).join('. ').replace(/\.\./g, '.');
  const tb = talkButton(story); if (tb) act.append(tb);
  { const c = [p.birth, p.death].find(x => x && x.ll && x.c); if (countAnc(id) > 1) act.append(btn('Le chemin de ses ancêtres', 'quiet', () => go('carte', id))); else if (c) act.append(btn('Voir sur la carte', 'quiet', () => go('carte', encodeURIComponent(c.c)))); }
  act.append(btn('Ajouter un souvenir', 'quiet', () => { SHARE.who = id; go('partager'); })); ht.append(act); head.append(ht); w.append(head);
  const cols = el('div', 'fcols'), a = el('div'), b = el('div');
  if (p.fame.length) a.append(sec('Une personnalité connue', paras(p.fame)));
  if (p.anec.length) a.append(sec('Ce que racontent les archives', paras(p.anec, 'txt big')));
  const tl = timeline(p); if (tl) a.append(sec('Sa vie, année par année', tl));
  if (p.notes.length) a.append(sec('Dans les registres', paras(p.notes)));
  // Famille
  const fam = el('div', 'fam'), grp = (t, ids, sub) => { ids = ids.filter(x => x && P[x]); if (!ids.length) return; fam.append(el('h3', null, t)); ids.forEach(x => fam.append(card(x, sub && sub(x)))); };
  const [fa, mo] = parentsOf(id); grp('Parents', [fa, mo]);
  unionsOf(id).forEach(u => { grp(u.fam.marr ? (p.sex === 'F' ? 'Époux' : 'Épouse') : 'Conjoint', [u.sp]); grp(u.fam.ch.length > 1 ? 'Enfants' : 'Enfant', u.fam.ch); });
  grp('Frères et sœurs', siblingsOf(id).map(s => s.id));
  if (fam.children.length) b.append(sec('Sa famille', fam));
  const job = jobOf(p), ji = JOBILL[job];
  if (job && (ji || p.job.length)) b.append(sec('Son métier', el('p', 'jobn', job), ji && EST[id] < 1930 ? illuFigure(ji) : null, p.job.length ? paras(p.job) : null, btn('Voir les autres : ' + job.toLowerCase(), 'link', () => { resetFilters(); FIL.job = job; go('chercher'); })));
  w.append(cols); cols.append(a, b);
  if (mediaOf(id).length) a.append(sec('Photos et documents', docThumbs(id)));
  if (p.ctx.length || eraIdx(id) >= 0) {
    const s = sec('À son époque'), e = eraIdx(id), pi = placeIllu(p); if (pi) s.append(illuFigure(pi));
    p.ctx.forEach((i, n) => { const t = D.ctx[i], k = t.search(/[.!?] /), titled = k > 0 && k < 90, d = el('details', 'ctx'); d.open = n === 0; d.append(el('summary', null, titled ? t.slice(0, k) : 'Repère'), el('p', null, titled ? t.slice(k + 2) : t)); s.append(d); });
    if (e >= 0) { const d = el('details', 'ctx'), T = EPOQUE[ERAS[e].k], tx = el('div', 'txt'); THEMES.forEach((t, k) => { const q = el('p'); q.append(el('b', null, t + '. '), T.vie[k]); tx.append(q); }); d.append(el('summary', null, 'La vie de tous les jours, ' + ERAS[e].d), tx); if (!AILLEURS.some(([r]) => r.test((p.birth || {}).place || ''))) s.append(d); }
    if (e >= 0) s.append(btn('Entrer dans cette époque : ' + ERAS[e].n, 'link', () => go('epoques', ERAS[e].k))); a.append(s);
  }
  if (p.src.length) {
    const d = el('details', 'ctx srcs'), ul = el('ul'); d.append(el('summary', null, 'D’où viennent ces informations' + NB + '?'), ul);
    p.src.forEach(s => { const x = S[s]; if (!x) return; const li = el('li', null, x.title); if (/^https:\/\//.test(x.url)) { const l = el('a', null, 'Ouvrir', { target: '_blank', rel: 'noopener noreferrer', href: x.url }); li.append(' ', l); } ul.append(li); }); a.append(d);
  }
  v.append(w);
};

// ===================== Partager =====================
const SHARE = { who: null, kind: 'histoire' };
ENTER.partager = () => {
  const v = $('#v-partager'); v.textContent = ''; const w = el('div', 'wrap share');
  w.append(el('h1', null, 'Partager un souvenir'), el('p', 'lead', 'Écris comme tu parles. ' + firstName(P[D.root]) + ' relit chaque envoi avant de l’ajouter au site.'));
  const f = el('form', 'sform'), kinds = el('fieldset', 'kinds'); kinds.append(el('legend', null, 'Que veux-tu partager' + NB + '?'));
  [['histoire', 'Une histoire'], ['photo', 'Une photo ou un document'], ['erreur', 'Une erreur à corriger']].forEach(([k, t]) => { const l = el('label'), r = el('input', null, null, { type: 'radio', name: 'k', value: k }); r.checked = SHARE.kind === k; r.addEventListener('change', () => { SHARE.kind = k; ENTER.partager(); }); l.append(r, el('span', null, t)); kinds.append(l); });
  f.append(kinds);
  const fld = (label, n) => { const l = el('label', 'fld'); l.append(el('span', null, label), n); return l; };
  const dl = el('datalist', null, null, { id: 'dl' }); IDS.forEach(id => { const o = el('option'); o.value = fullName(P[id]) + (years(P[id]) ? ' (' + years(P[id]) + ')' : ''); dl.append(o); });
  // Ce qui est déjà écrit est gardé si l'on change de choix ou de page
  const keep = (n, k, init) => { n.value = SHARE[k] != null ? SHARE[k] : init || ''; n.addEventListener('input', () => { SHARE[k] = n.value; }); return n; };
  const who = el('input', null, null, { list: 'dl', placeholder: 'Un prénom ou un nom' });
  if (SHARE.who) { SHARE.whoT = fullName(P[SHARE.who]); SHARE.who = null; }
  f.append(fld('De qui s’agit-il' + NB + '?', keep(who, 'whoT')), dl);
  const txt = keep(el('textarea', null, null, { rows: 6, required: '' }), 'txt');
  f.append(fld({ histoire: 'Raconte', photo: 'Qui voit-on, où et quand' + NB + '?', erreur: 'Qu’est-ce qui n’est pas juste' + NB + '?' }[SHARE.kind], txt));
  const me = keep(el('input', null, null, { placeholder: 'Ton prénom', autocomplete: 'given-name' }), 'me', viewer() ? firstName(P[viewer()]) : ''); f.append(fld('Qui es-tu' + NB + '?', me));
  const photo = SHARE.kind === 'photo', how = el('ol', 'how');
  ['Appuie sur le bouton : ton e-mail s’ouvre, déjà écrit.', photo ? 'Ajoute la photo avec le trombone.' : null, 'Appuie sur Envoyer.'].filter(Boolean).forEach(t => how.append(el('li', null, t)));
  f.append(how);
  const subject = () => 'Arbre de la famille : ' + { histoire: 'une histoire', photo: 'une photo', erreur: 'une correction' }[SHARE.kind] + (who.value ? ', ' + who.value : '');
  const body = () => [who.value && 'Personne : ' + who.value, txt.value.trim(), me.value && 'De la part de ' + me.value, photo && '(N’oublie pas de joindre la photo avec le trombone.)'].filter(Boolean).join('\r\n\r\n');
  f.append(el('button', 'btn main', 'Préparer mon e-mail', { type: 'submit' }));
  f.addEventListener('submit', e => { e.preventDefault(); location.href = 'mailto:' + D.email + '?subject=' + encodeURIComponent(subject()) + '&body=' + encodeURIComponent(body()); help.hidden = false; });
  // Si aucune messagerie ne s'ouvre : copier le texte et écrire à la main
  const help = el('div', 'help'); help.hidden = true;
  help.append(el('p', null, 'Rien ne s’est ouvert' + NB + '? Copie ton texte et envoie-le à ' + D.email + '.'), btn('Copier mon texte', '', () => navigator.clipboard.writeText(body()).then(() => toast('Texte copié'), () => toast('Sélectionne ton texte pour le copier'))));
  f.append(help);
  w.append(f); v.append(w);
};
