// ===================== Tous les documents =====================
const DF = { q: '', type: '', era: '', br: '' }; let dshown = 48;
const DTYPES = [['', 'Tout'], ['photo', 'Photos'], ['carte', 'Cartes postales'], ['naissance', 'Naissances'], ['mariage', 'Mariages'], ['deces', 'Décès'], ['autre', 'Autres papiers']];
const DBIG = { naissance: 1, mariage: 1, deces: 1 };
const dtype = g => g.kind !== 'document' ? g.kind : DBIG[g.type] ? g.type : 'autre';
const DHAY = new Map(DOCG.map(g => [g, norm([g.cap, g.who.map(w => P[w] ? fullName(P[w]) : '').join(' '), g.doc && D.docs[g.doc] ? D.docs[g.doc].tr : ''].join(' '))]));
const dera = g => g.year ? ERAS.findIndex(e => g.year >= e.a && g.year <= e.b) : -1;
function docMatch(skip) {
  const ws = norm(DF.q.trim()).split(/\s+/).filter(Boolean);
  return DOCG.filter(g => (skip === 'type' || !DF.type || dtype(g) === DF.type) && (!DF.era || dera(g) === +DF.era) && (!DF.br || g.who.some(w => BRANCH.of[w] === +DF.br)) && ws.every(w => DHAY.get(g).includes(w)));
}
ENTER.documents = arg => {
  if (arg && M[arg]) { setTimeout(() => openBox(arg), 0); }
  const v = $('#v-documents'); v.textContent = ''; const w = el('div', 'wrap');
  w.append(el('h1', null, 'Les documents'), el('p', 'lead', 'Les photos, les cartes postales et les vrais actes lus dans les archives. Le texte des actes est recopié à côté de l’image, pour les lire sans effort.'));
  const f = el('form', 'filters docf', null, { role: 'search' }), q = el('input', null, null, { type: 'search', placeholder: 'Un nom, un village, un mot de l’acte', 'aria-label': 'Chercher dans les documents', autocomplete: 'off' }); q.value = DF.q;
  q.addEventListener('input', () => { DF.q = q.value; dshown = 48; draw(); }); f.addEventListener('submit', e => { e.preventDefault(); q.blur(); });
  const chips = el('div', 'chips', null, { role: 'group', 'aria-label': 'Sorte de document' });
  const sel = (k, all, opts) => { const s = el('select', null, null, { 'aria-label': all }); s.append(new Option(all, '')); opts.forEach(([a, b]) => s.append(new Option(b, a))); s.value = DF[k]; s.addEventListener('change', () => { DF[k] = s.value; dshown = 48; draw(); }); return s; };
  const row = el('div', 'fgrid two'); row.append(sel('era', 'Toutes les époques', ERAS.map((e, i) => [String(i), e.n + ', ' + e.d])), sel('br', 'Toute la famille', BRANCH.gp.map((g, i) => [String(i), 'Branche ' + branchName(i)]).filter((x, i) => BRANCH.gp[i])));
  f.append(q, chips, row); const cnt = el('p', 'dcount', null, { 'aria-live': 'polite' }), grid = el('div', 'docs big'), more = btn('Voir la suite', '', () => { dshown += 72; draw(); });
  function draw() {
    const all = docMatch('type'), c = count(all.map(dtype)); chips.textContent = '';
    DTYPES.forEach(([k, t]) => { const n = k ? c[k] || 0 : all.length; if (!n && DF.type !== k) return; const b = btn(t + ' (' + n.toLocaleString('fr-FR') + ')', 'tag', () => { DF.type = k; dshown = 48; draw(); }); b.setAttribute('aria-pressed', DF.type === k); chips.append(b); });
    const tard = d => d.kind === 'document' && d.type === 'deces' && (d.year || 0) > 1950; // les deuils récents ne s'affichent pas en tête
    const r = docMatch().sort((a, b) => tard(a) - tard(b) || (a.kind === 'document') - (b.kind === 'document') || (b.kind === 'photo') - (a.kind === 'photo') || (b.year || 0) - (a.year || 0));
    cnt.textContent = r.length ? plural(r.length, 'document') : 'Aucun document ne correspond. Essaie un autre mot.';
    grid.textContent = ''; r.slice(0, dshown).forEach(g => grid.append(docCard(g))); more.hidden = r.length <= dshown;
  }
  w.append(f, cnt, grid, more); v.append(w); draw();
};
