// ===================== Les lignées : chaque branche racontée en quelques lignes =====================
const JOBPL = { Cultivateur: 'cultivateurs', Laboureur: 'laboureurs', Journalier: 'journaliers', Vigneron: 'vignerons', Charron: 'charrons', Charpentier: 'charpentiers', Cordonnier: 'cordonniers', Tisserand: 'tisserands', Fileuse: 'fileuses', Taillandier: 'taillandiers',
  'Tailleur, couturière': 'tailleurs et couturières', Tonnelier: 'tonneliers', Maçon: 'maçons', Sabotier: 'sabotiers', Meunier: 'meuniers', Métayer: 'métayers', 'Domestique, valet': 'domestiques', Marchand: 'marchands', Soldat: 'soldats', Potier: 'potiers', Bijoutier: 'bijoutiers', 'Maréchal-ferrant': 'maréchaux-ferrants', 'Homme de loi, clerc': 'hommes de loi', Ménagère: 'ménagères', Jardinier: 'jardiniers', 'Batelier, pêcheur': 'bateliers et pêcheurs' };
const liste = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1];
const vers = id => (P[id].birth || {}).y ? 'né' + E(P[id]) + ((/^\d|^\w+ \d{4}$/.test(P[id].birth.date) && !/^(vers|avant|après|entre)/.test(P[id].birth.date)) ? ' en ' : ' vers ') + P[id].birth.y : '';
const top = (o, n) => Object.keys(o).sort((a, b) => o[b] - o[a]).slice(0, n);
let LIG = null;
function lignees() {
  if (LIG) return LIG; LIG = [];
  const add = (id, i, titre) => {
    const d = ancestorsDist(id), ids = [...d.keys()], sure = ids.filter(x => (P[x].birth || {}).y).sort((a, b) => P[a].birth.y - P[b].birth.y), vieux = sure[0];
    const pl = {}, ys = {}; ids.forEach(x => [P[x].birth, P[x].death].forEach(e => { const c = e && (e.c || ''); if (!c) return; pl[c] = (pl[c] || 0) + 1; if (e.y) { const a = ys[c] || (ys[c] = [9999, 0]); a[0] = Math.min(a[0], e.y); a[1] = Math.max(a[1], e.y); } }));
    const noms = count(ids.map(x => (P[x].last || '').replace(/\s*\(.*/, '')).filter(n => /^\p{L}/u.test(n))), jobs = count(ids.map(x => jobOf(P[x])).filter(j => JOBPL[j]));
    const fil = [id]; for (let c = id; ;) { const f = parentsOf(c)[0]; if (!f || !P[f] || fil.length > 20) break; fil.push(f); c = f; }
    const rare = ids.filter(x => P[x].fame.length || P[x].anec.length).sort((a, b) => P[b].fame.length - P[a].fame.length || (P[a].anec[0] || '').length % 7 - (P[b].anec[0] || '').length % 7);
    LIG.push({ id, i, titre, ids, n: ids.length - 1, gen: Math.max(...d.values()) + 1, vieux, pl, ys, noms, jobs, fil, rare, docs: DOCG.filter(g => g.kind === 'document' && g.who.some(w => d.has(w))).length });
  };
  const cote = ['le père de son père', 'la mère de son père', 'le père de sa mère', 'la mère de sa mère'], me = firstName(P[D.root]);
  BRANCH.gp.forEach((g, i) => { if (g) add(g, i, cote[i]); });
  parentsOf(D.root).filter(x => x && P[x]).forEach(p => [p, ...siblingsOf(p).map(s => s.id)].forEach(q => unionsOf(q).forEach(u => { if (u.sp && P[u.sp] && !parentsOf(D.root).includes(u.sp) && countAnc(u.sp) > 2) add(u.sp, null, null); })));
  return LIG;
}
function renderLignees() {
  const v = $('#treeLig'); v.textContent = ''; v.append(el('p', 'fanp', 'Chaque lignée en quelques lignes : d’où elle vient, ce qu’on y faisait, et jusqu’où on a pu remonter.'));
  lignees().forEach(L => {
    const p = P[L.id], a = el('article', 'lig'), nom = (p.last || '').replace(/\s*\(.*/, ''), t = el('div', 'lig-t'), S = []; a.style.setProperty('--b', L.i != null ? BR_COL[L.i] : '#4b5f58');
    const h = el('header', 'lig-h'); h.append(medal(p, 'lg')); const hh = el('div'); hh.append(el('p', 'frel', L.titre ? cap(L.titre) + ', ' + fullName(p) : 'Famille alliée, ' + fullName(p)), el('h2', null, 'La lignée ' + nom)); h.append(hh); a.append(h);
    const places = top(L.pl, 4), jobs = top(L.jobs, 4).map(j => JOBPL[j]);
    S.push(`${plural(L.n, 'ancêtre connu', 'ancêtres connus')}, sur ${plural(L.gen, 'génération')}.`);
    if (places.length) { const c = places[0], y = L.ys[c]; S.push(`La famille vit surtout à ${c}${y && y[1] - y[0] > 20 ? `, où l’on suit sa trace de ${y[0]} à ${y[1]}` : ''}${places.length > 1 ? `, puis à ${liste(places.slice(1))}` : ''}.`); }
    if (jobs.length) S.push(jobs.length > 1 ? `On y rencontre des ${liste(jobs).replace(/ et /, ' et des ').replace(/, /g, ', des ')}.` : `On y rencontre des ${jobs[0]}.`);
    if (L.vieux && L.vieux !== L.id) S.push(`La plus ancienne personne datée est ${fullName(P[L.vieux])}, ${vers(L.vieux)}${P[L.vieux].birth.place ? ' à ' + place1(P[L.vieux].birth.place) : ''}.`);
    t.append(el('p', 'txt big', S.join(' ')));
    const r = L.rare.find(x => (P[x].fame[0] || P[x].anec[0]).length < 420); if (r) { const q = el('blockquote', 'ligq'); q.append(el('p', null, P[r].fame[0] || P[r].anec[0]), btn(fullName(P[r]) + (years(P[r]) ? ', ' + years(P[r]) : ''), 'link', () => go('fiche', r))); t.append(q); } a.append(t);
    if (L.fil.length > 1) { a.append(el('h3', null, 'De père en fils, jusqu’au plus ancien')); const f = el('ol', 'fil'); L.fil.forEach(x => { const li = el('li'), b = el('button', null, null, { type: 'button', 'data-person': x }); b.append(medal(P[x]), el('b', null, firstName(P[x])), el('small', null, String((P[x].birth || {}).y || (EST[x] ? 'vers ' + Math.round(EST[x] / 10) * 10 : '')))); li.append(b); f.append(li); }); a.append(f); }
    const nn = top(L.noms, 9); if (nn.length > 1) { a.append(el('h3', null, 'Les noms de cette lignée')); const c = el('div', 'jobs'); nn.forEach(n => c.append(btn(n + ' (' + L.noms[n] + ')', 'tag', () => { resetFilters(); FIL.q = n; go('chercher'); }))); a.append(c); }
    const ac = el('div', 'acts'); ac.append(btn('La voir dans la tapisserie', 'main', () => { TMODE = 'tapisserie'; tapGo = L.id; go('arbre', 'tapisserie.' + L.id); ENTER.arbre('tapisserie.' + L.id); }));
    if (L.docs) ac.append(btn('Ses ' + plural(L.docs, 'document'), '', () => { Object.assign(DF, { q: L.i == null ? nom : '', type: '', era: '', br: L.i == null ? '' : String(L.i) }); go('documents'); }));
    ac.append(btn('Remonter pas à pas', 'quiet', () => { STEP.start(L.id); go('arbre', 'pas'); ENTER.arbre('pas'); })); a.append(ac); v.append(a);
  });
}
