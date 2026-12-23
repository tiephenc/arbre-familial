// ===================== Les époques : une pièce par époque, une porte entre chaque =====================
const ROOM = {
  rois: ['La plupart des familles vivent de la terre, dans une seule pièce autour de la cheminée. Le curé note les baptêmes, les mariages et les enterrements : ce sont ces registres qui nous permettent de les retrouver.', 'Le pain est l’essentiel du repas. Une mauvaise récolte suffit à amener la faim, comme en 1693 et pendant le grand hiver de 1709.'],
  lumieres: ['Au village, on se marie entre voisins, souvent avec un contrat et une petite dot. Beaucoup d’enfants meurent avant cinq ans.', 'Peu de gens savent signer. Une croix ou une phrase du curé, « ne sait signer », remplace le nom au bas des actes.'],
  revolution: ['En 1792, la mairie remplace l’église pour enregistrer les naissances, les mariages et les décès. Pendant treize ans, les dates suivent un nouveau calendrier, avec vendémiaire ou floréal.', 'Dans l’Ouest, la guerre de Vendée touche directement Machecoul et le pays de Retz en 1793.'],
  restauration: ['Les rois reviennent après Napoléon. On voyage encore à pied, à cheval ou en bateau sur la Loire.', 'À la campagne, on cultive avec des bœufs et l’on tisse à la maison pendant l’hiver.'],
  empire2: ['Le chemin de fer arrive : Nantes est reliée à Paris en 1851. Les villes grandissent et attirent les jeunes des villages.', 'Aux champs, les plus pauvres ramassent encore les épis oubliés après la moisson, comme sur ce tableau de Millet.'],
  republique: ['L’école devient gratuite, puis obligatoire en 1882. Les enfants de cette époque sont souvent les premiers de leur famille à lire et à écrire.', 'Les jeunes hommes font leur service militaire. Leur fiche donne parfois leur taille et la couleur de leurs yeux.'],
  guerres: ['Deux guerres mondiales en trente ans. Les hommes sont mobilisés, certains restent prisonniers des années en Allemagne.', 'Entre les deux, on danse, on se marie, et les premiers congés payés arrivent en 1936.'],
  moderne: ['L’eau courante, la voiture, la télévision et la machine à laver changent la vie de tous les jours.', 'Les familles se déplacent plus loin : de Tlemcen, de Paris ou des villages de l’Ouest, les chemins se rejoignent.'],
};
let roomI = null, moving = false;
function doorNode(i) { // la porte qui mène à l'époque i
  const e = ERAS[i], d = el('button', 'pdoor st-' + e.k, null, { type: 'button', 'aria-label': 'Ouvrir la porte : ' + e.n + ', ' + e.d });
  const fr = el('span', 'frame'), be = el('span', 'beyond st-' + e.k), le = el('span', 'leaf');
  for (let k = 0; k < 4; k++) le.append(el('i')); le.append(el('b', 'knob')); fr.append(be, le);
  const s = el('span', 'plate'); s.append(el('b', null, e.n), el('small', null, e.d)); d.append(fr, s);
  d.addEventListener('click', () => enterRoom(i, d)); return d;
}
function enterRoom(i, door) {
  if (moving) return; const next = () => { history.replaceState(null, '', '#epoques/' + ERAS[i].k); renderRoom(i); };
  if (!door || REDUCED) { door ? next() : morph(next); return; }
  moving = true; const sc = $('.scene'), r = door.querySelector('.frame').getBoundingClientRect(), b = sc.getBoundingClientRect();
  const ox = r.left + r.width / 2 - b.left, oy = r.top + r.height / 2 - b.top, k = Math.max(b.width / r.width, b.height / r.height) * 1.08;
  sc.style.transformOrigin = ox + 'px ' + oy + 'px'; door.classList.add('open');
  const a = sc.animate([{ transform: 'none' }, { transform: 'none', offset: .3 }, { transform: `translate(${b.width / 2 - ox}px, ${b.height / 2 - oy}px) scale(${k})` }], { duration: 1500, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' });
  a.finished.then(() => { next(); moving = false; const n = $('.scene'); n.animate([{ opacity: .2, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.3,1)' }); $('.rtext').animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: 120, fill: 'backwards', easing: 'ease-out' }); $('.rtext h1').focus({ preventScroll: true }); });
}
function renderRoom(i) {
  roomI = i; const e = ERAS[i], v = $('#v-epoques'); v.textContent = '';
  const clip = el('div', 'sceneclip'), sc = el('div', 'scene st-' + e.k); sc.append(el('div', 'wall'), el('div', 'floor'));
  const fr = el('figure', 'canvas'), im = el('img'); let capt;
  if (e.ill) { const x = D.illus[e.ill]; illuSrc(e.ill, im); im.alt = x.t; capt = x.t + ', ' + x.a; } else { const m = D.media.filter(m => m.kind === 'photo')[e.media]; if (m) { im.alt = m.cap; im.src = m.th; capt = m.cap; if (m.h > m.w) fr.classList.add('tall'); fr.addEventListener('click', () => openBox(m.id)); } }
  fr.append(im); sc.append(fr); if (i > 0) sc.append(doorNode(i - 1)); clip.append(sc); v.append(clip);
  const w = el('div', 'wrap rtext');
  w.append(el('p', 'rcap', capt + (e.ill ? '. Image d’époque, pas un portrait de la famille.' : '')));
  const bar = el('nav', 'eras', null, { 'aria-label': 'Choisir une époque' });
  ERAS.forEach((x, j) => { const b = el('button', null, null, { type: 'button' }); if (j === i) b.setAttribute('aria-current', 'true'); b.append(el('b', null, x.n), el('small', null, x.d)); b.addEventListener('click', () => enterRoom(j)); bar.append(b); }); 
  const here = IDS.filter(id => eraIdx(id) === i), g = el('div', 'rcols'), l = el('div'), r = el('div');
  l.append(el('h1', null, e.n, { tabindex: '-1' }), el('p', 'rdate', cap(e.d)), paras(ROOM[e.k], 'txt big'));
  const jobs = count(here.map(id => jobOf(P[id]))), top = Object.keys(jobs).sort((a, b) => jobs[b] - jobs[a]).slice(0, 5);
  if (top.length) { l.append(el('h2', null, 'Leurs métiers')); const c = el('div', 'jobs'); top.forEach(j => c.append(btn(j + ' (' + jobs[j] + ')', 'tag', () => { resetFilters(); FIL.job = j; FIL.era = String(i); go('chercher'); }))); l.append(c); }
  r.append(el('h2', null, 'La famille à cette époque'));
  const score = id => (photoOf(P[id]) ? 6 : 0) + (P[id].anec.length ? 3 : 0) + (BRANCH.direct.has(id) ? 2 : 0) + (P[id].occu ? 1 : 0), best = here.slice().sort((a, b) => score(b) - score(a));
  const pickd = [], seen = {}; best.forEach(id => { const k = BRANCH.of[id]; if (pickd.length < 5 && (seen[k] || 0) < 2) { pickd.push(id); seen[k] = (seen[k] || 0) + 1; } }); pickd.forEach(id => r.append(card(id, relPhrase(id))));
  r.append(btn('Voir les ' + here.length + ' personnes nées à cette époque', '', () => { resetFilters(); FIL.era = String(i); go('chercher'); }));
  const nx = el('div', 'acts'); if (i > 0) nx.append(btn('Pousser la porte : ' + ERAS[i - 1].n, 'main', () => { scrollTo({ top: 0, behavior: 'instant' }); enterRoom(i - 1, $('.pdoor')); })); if (i < ERAS.length - 1) nx.append(btn('Revenir vers ' + ERAS[i + 1].n, 'quiet', () => enterRoom(i + 1)));
  l.append(nx); g.append(l, r); w.append(bar, g); v.append(w);
  requestAnimationFrame(() => { const c = $('[aria-current]', bar); if (c) bar.scrollLeft += c.getBoundingClientRect().left - bar.getBoundingClientRect().left - 60; });
}
ENTER.epoques = k => { let i = ERAS.findIndex(e => e.k === k); renderRoom(i >= 0 ? i : roomI != null ? roomI : ERAS.length - 1); };
