// ===================== Interface : vues, fiche, recherche, liste, guide =====================
const HOOKS = {};       // HOOKS[vue] = { enter(), leave(), focus(id) } rempli par les modules 3D
let VIEW = null;
const VIEWS = ['accueil', 'arbre', 'plan', 'carte', 'liste', 'galerie', 'recherches'];

function show(view, opts = {}) {
  if (!VIEWS.includes(view)) view = 'accueil';
  if (VIEW !== view) {
    if (VIEW && HOOKS[VIEW] && HOOKS[VIEW].leave) HOOKS[VIEW].leave();
    $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + view));
    VIEW = view;
    document.body.classList.toggle('solid-top', ['plan', 'carte', 'liste', 'recherches'].includes(view));
    $$('[data-go]').forEach(b => { if (b.closest('.nav-desk, .tabbar')) b.toggleAttribute('aria-current', false); });
    $$('.nav-desk [data-go="' + view + '"], .tabbar [data-go="' + view + '"]').forEach(b => b.setAttribute('aria-current', 'page'));
    if (HOOKS[view] && HOOKS[view].enter) HOOKS[view].enter();
  }
  if (opts.focus && HOOKS[view] && HOOKS[view].focus) HOOKS[view].focus(opts.focus);
  if (!opts.keepHash) setHash(view, opts.person);
}
let hashLock = false;
function setHash(view, person) {
  const h = '#' + view + (person ? '/' + person : '');
  if (location.hash !== h) { hashLock = true; history.replaceState(null, '', h); hashLock = false; }
}
function fromHash() {
  const [v, id] = location.hash.slice(1).split('/');
  show(VIEWS.includes(v) ? v : 'accueil', { keepHash: true, focus: id && P[id] ? id : null });
  if (id && P[id]) openSheet(id, { noFly: true });
}
addEventListener('hashchange', () => { if (!hashLock) fromHash(); });

document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (!b) return;
  closeMore();
  if (b.closest('.sheet')) closeSheet();
  show(b.dataset.go);
});
// Menu « Plus » (téléphone)
function closeMore() { $('#moreMenu').hidden = true; $('#tabMore').setAttribute('aria-expanded', 'false'); }
$('#tabMore').addEventListener('click', e => {
  e.stopPropagation();
  const m = $('#moreMenu'); m.hidden = !m.hidden; $('#tabMore').setAttribute('aria-expanded', String(!m.hidden));
});
document.addEventListener('click', e => { if (!e.target.closest('#moreMenu, #tabMore')) closeMore(); });
$('#moreSearch').addEventListener('click', () => { closeMore(); openSearch(); });
$('#moreHelp').addEventListener('click', () => { closeMore(); openGuide(); });
$('#morePresent').addEventListener('click', () => { closeMore(); openPresentSetup(); });
$('#openSearch').addEventListener('click', openSearch);
$('#openHelp').addEventListener('click', () => openGuide());
$('#openPresent').addEventListener('click', () => openPresentSetup());
$('#heroPresent').addEventListener('click', () => openPresentSetup());

// ===================== Accueil =====================
function renderHome() {
  $('#brandName').textContent = D.title;
  document.title = D.title;
  const counts = {};
  IDS.forEach(id => { const l = P[id].last; if (l) counts[l] = (counts[l] || 0) + 1; });
  const names = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 4);
  $('#heroKicker').textContent = 'Familles ' + names.join(' · ');
  const ys = IDS.map(id => (P[id].birth || {}).y).filter(Boolean);
  const minY = Math.min(...ys);
  const places = new Set();
  IDS.forEach(id => ['birth', 'death'].forEach(k => { const pl = P[id][k] && P[id][k].place; if (pl) places.add(pl.split(',')[0].replace(/ \d+e Arrondissement| \(.*\)/g, '').trim()); }));
  const nGen = LAYOUT.gens.length;
  $('#heroSub').textContent = `${IDS.length} personnes, ${nGen} générations et ${D.media.length} photos et documents d'archives. Une histoire qui commence vers ${minY} et que l'on continue d'écrire ensemble.`;
  const stats = $('#heroStats'); stats.textContent = '';
  [[IDS.length, 'personnes'], [nGen, 'générations'], [places.size, 'lieux'], [D.media.length, 'documents']].forEach(([n, l]) => {
    const li = el('li'); li.append(el('b', null, String(n)), el('span', null, l)); stats.appendChild(li);
  });
  const hero = M[D.hero];
  if (hero) {
    const setHero = u => { $('#heroBg').style.backgroundImage = 'url("' + u + '")'; $('#heroImg').src = u; };
    setHero(hero.th); $('#heroImg').alt = hero.cap; fullSrc(hero).then(setHero);
    $('#heroCap').textContent = hero.cap.split('(')[0].trim();
  } else $('#heroPhoto').hidden = true;
  updateWhoami();
}
function updateWhoami() {
  const v = viewer();
  $('#whoami').textContent = v ? 'Tu es ' + fullName(P[v]) + ' · changer' : 'Qui es-tu ? Choisis ta fiche pour voir tes liens de parenté'.replace(' ?', NB + '?');
}
$('#whoami').addEventListener('click', () => openGuide(0));

// ===================== Fiche =====================
let sheetId = null;
function openSheet(id, opts = {}) {
  const p = P[id]; if (!p) return;
  sheetId = id;
  const body = $('#sheetBody'); body.textContent = ''; body.scrollTop = 0;
  const head = el('div', 'f-head');
  head.appendChild(medal(p, 'lg'));
  const rel = relPhrase(id); if (rel) head.appendChild(el('div', 'f-rel', rel));
  head.appendChild(el('h2', 'f-name', fullName(p), { id: 'fName' }));
  const y = years(p); if (y) head.appendChild(el('div', 'f-years', y));
  const ci = confInfo(p);
  const badge = el('div', 'badge ' + ci.cls, null, { title: ci.title }); badge.appendChild(el('i'));
  badge.appendChild(el('span', null, ci.label + (p.conf ? ' · ' + p.conf : '')));
  head.appendChild(badge);
  body.appendChild(head);

  // En bref
  const facts = el('dl', 'facts');
  const fact = (k, v) => { if (!v) return; const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); facts.appendChild(d); };
  fact('Naissance', eventText(p.birth));
  fact('Décès', eventText(p.death));
  fact('Métier', p.occu);
  unionsOf(id).forEach(u => { if (u.fam.marr) fact('Mariage', eventText(u.fam.marr) + (u.sp && P[u.sp] ? ', avec ' + fullName(P[u.sp]) : '')); });
  if (facts.children.length) body.appendChild(section('En bref', facts));

  // Famille
  const fam = el('div');
  const group = (label, items) => {
    if (!items.length) return;
    const g = el('div', 'fam-group'); g.appendChild(el('p', null, label));
    const c = el('div', 'fam-chips'); items.forEach(x => c.appendChild(x)); g.appendChild(c); fam.appendChild(g);
  };
  const [fa, mo] = parentsOf(id);
  group('Parents', [fa ? chip(fa) : unknownChip('Père inconnu'), mo ? chip(mo) : unknownChip('Mère inconnue')]);
  unionsOf(id).forEach(u => {
    group(u.fam.marr ? (p.sex === 'F' ? 'Époux' : 'Épouse') : 'Conjoint' + (p.sex === 'M' ? 'e' : ''), [u.sp && P[u.sp] ? chip(u.sp) : unknownChip('Inconnu')]);
    group(u.fam.ch.length > 1 ? 'Enfants' : 'Enfant', u.fam.ch.filter(c => P[c]).map(c => chip(c)));
  });
  const sibs = siblingsOf(id);
  group(sibs.length > 1 ? 'Frères et sœurs' : (sibs[0] && P[sibs[0].id].sex === 'F' ? 'Sœur' : 'Frère'), sibs.map(s => chip(s.id, s.half ? (P[s.id].sex === 'F' ? 'demi-sœur' : 'demi-frère') : null)));
  body.appendChild(section('Famille', fam));

  if (p.notes.length) {
    const n = el('div', 'notes'); p.notes.forEach(t => n.appendChild(el('p', null, t)));
    body.appendChild(section('Ce que l’on sait', n));
  }
  const med = mediaOf(id);
  if (med.length) {
    const t = el('div', 'thumbs');
    med.forEach(m => {
      const b = el('button', 'thumb', null, { 'aria-label': 'Agrandir : ' + m.cap });
      const im = el('img', null, null, { alt: '', loading: 'lazy' }); im.src = m.th;
      b.append(im, el('span', null, m.cap)); b.addEventListener('click', () => openLightbox(m.id));
      t.appendChild(b);
    });
    body.appendChild(section('Photos et documents', t));
  }
  if (p.src.length) {
    const ul = el('ul', 'srcs');
    p.src.forEach(s => {
      const src = S[s]; if (!src) return;
      const li = el('li', null, src.title || s);
      if (/^https:\/\//.test(src.url)) { li.append(' — '); const a = el('a', null, 'consulter', { target: '_blank', rel: 'noopener noreferrer' }); a.href = src.url; li.appendChild(a); }
      if (src.note) li.appendChild(el('small', null, src.note));
      ul.appendChild(li);
    });
    body.appendChild(section('Sources', ul));
  }
  const act = el('div', 'f-actions');
  const btn = (label, fn) => { const b = el('button', 'btn-ghost', label); b.addEventListener('click', fn); act.appendChild(b); };
  if (VIEW !== 'plan') btn('Voir dans l’arbre', () => { closeSheet(); show('plan', { focus: id }); setTimeout(() => openSheet(id, { noFly: true }), 50); });
  if (VIEW !== 'carte' && CARTE.hasPlace(id)) btn('Voir sur la carte', () => { closeSheet(); show('carte', { focus: id }); });
  if (VIEW !== 'arbre') btn('Voir en 3D', () => { closeSheet(); show('arbre', { focus: id }); setTimeout(() => openSheet(id, { noFly: true }), 50); });
  if (viewer() !== id) btn('C’est moi', () => { store.set('moi', id); updateWhoami(); toast('Les liens de parenté sont maintenant calculés par rapport à toi.'); openSheet(id, { noFly: true }); refreshRelations(); });
  body.appendChild(act);

  const sh = $('#sheet'); sh.hidden = false;
  requestAnimationFrame(() => sh.classList.add('on'));
  setHash(VIEW, id);
  if (!opts.noFly && HOOKS[VIEW] && HOOKS[VIEW].focus) HOOKS[VIEW].focus(id);
  if (HOOKS[VIEW] && HOOKS[VIEW].sheet) HOOKS[VIEW].sheet(true);
  if (!COARSE) setTimeout(() => $('#sheetClose').focus({ preventScroll: true }), 60);
}
function section(title, content) { const s = el('section', 'f-sec'); s.appendChild(el('h3', null, title)); s.appendChild(content); return s; }
function chip(id, sub) {
  const p = P[id], b = el('button', 'fchip');
  const t = el('span'); t.append(document.createTextNode(fullName(p)));
  const s = sub || years(p); if (s) t.appendChild(el('small', null, s));
  b.append(medal(p), t);
  b.addEventListener('click', () => openSheet(id));
  return b;
}
function unknownChip(t) { return el('span', 'fchip unknown', t); }
function closeSheet() {
  const sh = $('#sheet'); if (sh.hidden) return;
  sh.classList.remove('on'); sheetId = null;
  setTimeout(() => { if (!sheetId) sh.hidden = true; }, 450);
  setHash(VIEW);
  if (HOOKS[VIEW] && HOOKS[VIEW].sheet) HOOKS[VIEW].sheet(false);
}
$('#sheetClose').addEventListener('click', closeSheet);
// Glisser la fiche vers le bas pour la fermer (téléphone)
(() => {
  let y0 = null;
  const sh = $('#sheet');
  sh.addEventListener('touchstart', e => { if ($('#sheetBody').scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
  sh.addEventListener('touchmove', e => { if (y0 != null && e.touches[0].clientY - y0 > 0 && SMALL()) sh.style.transform = 'translateY(' + (e.touches[0].clientY - y0) + 'px)'; }, { passive: true });
  sh.addEventListener('touchend', e => {
    if (y0 == null) return;
    const dy = e.changedTouches[0].clientY - y0; y0 = null; sh.style.transform = '';
    if (dy > 110 && SMALL()) closeSheet();
  });
})();

// ===================== Agrandissement des documents (zoom et déplacement) =====================
const LB = { s: 1, x: 0, y: 0, base: 1 };
function openLightbox(mid) {
  const m = M[mid]; if (!m) return;
  const img = $('#lbImg'); img.src = m.th; img.alt = m.cap; LB.m = m;
  fullSrc(m).then(u => { if (LB.m === m) img.src = u; });
  $('#lbCap').textContent = m.cap;
  const doc = m.doc && D.docs && D.docs[m.doc];
  $('#lbTr').hidden = !doc; $('#lbTrBox').hidden = true; $('#lbTr').setAttribute('aria-expanded', 'false');
  if (doc) {
    $('#lbTrTitle').textContent = doc.t;
    $('#lbTrRef').textContent = doc.ref;
    const a = $('#lbTrLink'); a.hidden = !/^https?:/.test(doc.lien || ''); a.href = a.hidden ? '#' : doc.lien;
    $('#lbTrText').textContent = doc.tr;
    $('#lbTrNat').textContent = { acte: 'Acte original', index: 'Relevé (pas l\u2019acte lui-même)', photo: 'Photographie', 'témoignage': 'Témoignage familial' }[doc.nature] || '';
  }
  const who = $('#lbWho'); who.textContent = '';
  m.who.forEach(id => { const b = el('button', null, fullName(P[id])); b.addEventListener('click', () => { closeLightbox(); openSheet(id); }); who.appendChild(b); });
  $('#lb').hidden = false;
  const st = $('#lbStage');
  requestAnimationFrame(() => {
    LB.base = Math.min(st.clientWidth * .94 / m.w, st.clientHeight * .94 / m.h);
    LB.s = LB.base; LB.x = -m.w * LB.s / 2; LB.y = -m.h * LB.s / 2; lbApply();
  });
  $('#lbClose').focus();
}
function lbApply() { const i = $('#lbImg'); i.style.width = LB.m.w + 'px'; i.style.transform = `translate(${LB.x}px, ${LB.y}px) scale(${LB.s})`; }
function lbZoom(k, cx, cy) {
  const st = $('#lbStage').getBoundingClientRect();
  cx = cx == null ? 0 : cx - st.left - st.width / 2; cy = cy == null ? 0 : cy - st.top - st.height / 2;
  const ns = clamp(LB.s * k, LB.base * .6, LB.base * 8);
  const r = ns / LB.s; LB.x = cx - (cx - LB.x) * r; LB.y = cy - (cy - LB.y) * r; LB.s = ns; lbApply();
}
function closeLightbox() { $('#lb').hidden = true; }
$('#lbClose').addEventListener('click', closeLightbox);
$('#lbTr').addEventListener('click', () => { const b = $('#lbTrBox'); b.hidden = !b.hidden; $('#lbTr').setAttribute('aria-expanded', String(!b.hidden)); });
$('#lbTrClose').addEventListener('click', () => { $('#lbTrBox').hidden = true; $('#lbTr').setAttribute('aria-expanded', 'false'); });
$('#lbIn').addEventListener('click', () => lbZoom(1.4));
$('#lbOut').addEventListener('click', () => lbZoom(1 / 1.4));
(() => {
  const st = $('#lbStage'), pts = new Map(); let last = null, pinch = null;
  st.addEventListener('wheel', e => { e.preventDefault(); lbZoom(Math.exp(-e.deltaY * .0015), e.clientX, e.clientY); }, { passive: false });
  st.addEventListener('pointerdown', e => { st.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); last = [e.clientX, e.clientY]; });
  st.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) lbZoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d;
    } else if (last) { LB.x += e.clientX - last[0]; LB.y += e.clientY - last[1]; last = [e.clientX, e.clientY]; lbApply(); }
  });
  const up = e => { pts.delete(e.pointerId); pinch = null; last = pts.size === 1 ? [...pts.values()][0] : null; };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  st.addEventListener('dblclick', e => lbZoom(LB.s > LB.base * 1.5 ? LB.base / LB.s : 2.2, e.clientX, e.clientY));
})();

// ===================== Recherche =====================
let qSel = 0, qItems = [];
function searchPeople(q) {
  q = norm(q.trim());
  if (!q) return [];
  return IDS.map(id => P[id]).filter(p => norm([fullName(p), p.birth && p.birth.place, p.death && p.death.place, p.occu].join(' ')).includes(q))
    .sort((a, b) => (norm(fullName(a)).startsWith(q) ? 0 : 1) - (norm(fullName(b)).startsWith(q) ? 0 : 1)).slice(0, 30);
}
function openSearch() { $('#search').hidden = false; const q = $('#q'); q.value = ''; renderSearch(); q.focus(); }
function closeSearch() { $('#search').hidden = true; }
function renderSearch() {
  const ul = $('#qRes'); ul.textContent = '';
  const v = $('#q').value;
  qItems = v.trim() ? searchPeople(v) : IDS.map(id => P[id]).filter(p => LAYOUT.direct.has(p.id)).slice(0, 12);
  qSel = 0;
  if (!qItems.length) { ul.appendChild(el('li', 'empty', 'Personne ne correspond à « ' + v + ' ».')); return; }
  qItems.forEach((p, i) => {
    const li = el('li', null, null, { role: 'option', 'aria-selected': String(i === 0) });
    const t = el('span'); t.append(document.createTextNode(fullName(p)));
    t.appendChild(el('small', null, [years(p), relPhrase(p.id)].filter(Boolean).join(' · ')));
    li.append(medal(p), t);
    li.addEventListener('click', () => pickSearch(i));
    ul.appendChild(li);
  });
}
function pickSearch(i) {
  const p = qItems[i]; if (!p) return;
  closeSearch();
  if (VIEW === 'accueil' || VIEW === 'recherches') show('plan');
  openSheet(p.id);
}
$('#q').addEventListener('input', renderSearch);
$('#q').addEventListener('keydown', e => {
  const lis = $$('#qRes li[role=option]');
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); qSel = clamp(qSel + (e.key === 'ArrowDown' ? 1 : -1), 0, lis.length - 1);
    lis.forEach((l, i) => l.setAttribute('aria-selected', String(i === qSel))); lis[qSel] && lis[qSel].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') pickSearch(qSel);
});
$('#search').addEventListener('click', e => { if (e.target.id === 'search') closeSearch(); });

// ===================== Liste =====================
const LIST = { f: 'tous' };
function renderList() {
  const chips = $('#listChips');
  if (!chips.children.length) {
    [['tous', 'Tout le monde'], ['directs', 'Ancêtres directs'], ['photos', 'Avec photo ou document'], ['vivants', 'Sans date de décès']].forEach(([k, l]) => {
      const b = el('button', 'chip', l, { 'aria-pressed': String(k === LIST.f) });
      b.addEventListener('click', () => { LIST.f = k; $$('.chip', chips).forEach(c => c.setAttribute('aria-pressed', String(c === b))); renderList(); });
      chips.appendChild(b);
    });
  }
  const q = norm($('#listQ').value.trim());
  const keep = p => {
    if (LIST.f === 'directs' && !LAYOUT.direct.has(p.id)) return false;
    if (LIST.f === 'photos' && !mediaOf(p.id).length) return false;
    if (LIST.f === 'vivants' && p.death) return false;
    return !q || norm([fullName(p), p.birth && p.birth.place, p.death && p.death.place, p.occu, ...p.notes].join(' ')).includes(q);
  };
  const by = {};
  IDS.map(id => P[id]).filter(keep).forEach(p => (by[p.last || 'Nom inconnu'] = by[p.last || 'Nom inconnu'] || []).push(p));
  const body = $('#listBody'); body.textContent = '';
  const keys = Object.keys(by).sort((a, b) => a.localeCompare(b, 'fr'));
  const total = keys.reduce((n, k) => n + by[k].length, 0);
  $('#listTitle').textContent = total === IDS.length ? `Les ${total} personnes de l'arbre` : `${total} personne${total > 1 ? 's' : ''} sur ${IDS.length}`;
  if (!keys.length) { body.appendChild(el('p', 'empty', 'Aucune personne ne correspond.')); return; }
  keys.forEach(k => {
    const sec = el('section', 'branch'); const h = el('h3', null, k); h.appendChild(el('small', null, by[k].length + ' personne' + (by[k].length > 1 ? 's' : ''))); sec.appendChild(h);
    const g = el('div', 'grid');
    by[k].sort((a, b) => ((a.birth || {}).y || 9999) - ((b.birth || {}).y || 9999)).forEach(p => {
      const b = el('button', 'pitem'); const t = el('span');
      t.appendChild(el('span', 'n', fullName(p)));
      const y = years(p); if (y) t.appendChild(el('span', 'y', y + (p.birth && p.birth.place ? ' · ' + p.birth.place.split(',')[0] : '')));
      const r = relPhrase(p.id); if (r) t.appendChild(el('span', 'r', r));
      t.style.display = 'grid';
      b.append(medal(p), t); b.addEventListener('click', () => openSheet(p.id));
      g.appendChild(b);
    });
    sec.appendChild(g); body.appendChild(sec);
  });
}
$('#listQ').addEventListener('input', renderList);
HOOKS.liste = { enter: renderList };

// ===================== Recherches (pistes.md, rendu sûr sans innerHTML) =====================
function inlineMd(parent, text) {
  // **gras**, ~~barré~~, [texte](https://…) et liens nus
  const re = /\*\*(.+?)\*\*|~~(.+?)~~|\[([^\]]+)\]\((https:\/\/[^)\s]+)\)|(https:\/\/[^\s)|]+)/g;
  let i = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > i) parent.append(text.slice(i, m.index));
    if (m[1]) { const b = el('b'); inlineMd(b, m[1]); parent.appendChild(b); }
    else if (m[2]) parent.appendChild(el('del', null, m[2]));
    else { const a = el('a', null, m[3] || m[5], { target: '_blank', rel: 'noopener noreferrer' }); a.href = m[4] || m[5]; parent.appendChild(a); }
    i = re.lastIndex;
  }
  if (i < text.length) parent.append(text.slice(i));
}
function renderMarkdown(box, md) {
  box.textContent = '';
  const lines = md.replace(/\r/g, '').split('\n');
  let list = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*\|/.test(l)) {
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
      i--;
      const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const wrap = el('div', 'tbl'), t = el('table');
      rows.forEach((r, k) => {
        if (/^\s*\|?\s*:?-{3,}/.test(r)) return;
        const tr = el('tr'); cells(r).forEach(c => { const td = el(k === 0 ? 'th' : 'td'); inlineMd(td, c); tr.appendChild(td); }); t.appendChild(tr);
      });
      wrap.appendChild(t); box.appendChild(wrap); list = null; continue;
    }
    let m;
    if ((m = l.match(/^(#{1,3})\s+(.*)/))) { const h = el(m[1].length === 1 ? 'h2' : m[1].length === 2 ? 'h2' : 'h3'); inlineMd(h, m[2]); box.appendChild(h); list = null; }
    else if ((m = l.match(/^\s*[-*]\s+(.*)/))) { if (!list) { list = el('ul'); box.appendChild(list); } const li = el('li'); inlineMd(li, m[1]); list.appendChild(li); }
    else if (l.trim()) { const p = el('p'); inlineMd(p, l); box.appendChild(p); list = null; }
    else list = null;
  }
}
HOOKS.recherches = { enter() { const b = $('#pistes'); if (!b.children.length) renderMarkdown(b, D.pistes || 'Aucune piste notée pour le moment.'); } };

// ===================== Guide du premier lancement =====================
const GUIDE = [
  { art: 'M12 21v-7m0 0c-5 0-8-3-8-7a8 8 0 0 1 16 0c0 4-3 7-8 7zm-3-4 3 2 3-2', k: 'Bienvenue', t: 'Bienvenue dans l’arbre de la famille', who: true,
    x: ['Ici, chaque personne a sa fiche, avec ses dates, ses photos et les actes retrouvés dans les archives.', 'Pour commencer, qui es-tu' + NB + '? Les liens de parenté (« ton arrière-grand-père », « ta cousine »…) seront calculés par rapport à toi.'] },
  { art: 'M4 12a8 8 0 0 1 16 0M4 12l-2-2m2 2 2-2m14 2 2-2m-2 2-2-2M12 22v-6m-3 3 3 3 3-3', k: 'L’arbre en 3D', t: 'Tourne autour de l’arbre',
    x: () => [COARSE ? 'Glisse un doigt pour tourner autour de l’arbre. Pince avec deux doigts pour t’approcher ou t’éloigner. Glisse avec deux doigts vers le haut ou le bas pour monter dans les branches.' : 'Clique et glisse pour tourner autour de l’arbre. La molette rapproche ou éloigne. Clic droit (ou Maj + glisser) pour monter et descendre dans les branches.', 'Les boutons sur le côté font la même chose, et ' + (COARSE ? 'la barre du bas' : 'la colonne de gauche') + ' t’emmène directement à une génération.'] },
  { art: 'M12 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm0 4a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zm-4 9c1-2 7-2 8 0M8 21h8', k: 'Les fiches', t: 'Touche un médaillon',
    x: ['Chaque médaillon est une personne. Touche-le pour t’en approcher et ouvrir sa fiche : parents, enfants, photos, actes (que tu peux agrandir) et sources.', 'Le petit badge indique la fiabilité : « Certain » si un document a été vu, « Probable » s’il le suggère, « Sans document » si l’information vient seulement des souvenirs.'] },
  { art: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15', k: 'Les autres vues', t: 'Plan, liste, galerie et présentation',
    x: ['Le Plan montre l’arbre à plat, plus simple à lire. La Liste permet de chercher quelqu’un. La Galerie est une promenade dans le temps, et la Présentation raconte la famille sur grand écran.', 'Le bouton « ? » en haut à droite rouvre ce guide à tout moment.'] },
];
let gi = 0, guideWho = null;
function openGuide(start = 0) { gi = start; guideWho = viewer(); $('#guide').hidden = false; renderGuide(); }
function renderGuide() {
  const s = GUIDE[gi];
  const art = $('#gArt'); art.textContent = '';
  const NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'), pa = document.createElementNS(NS, 'path');
  sv.setAttribute('viewBox', '0 0 24 24'); pa.setAttribute('d', s.art); sv.appendChild(pa); art.appendChild(sv); $('#gStep').textContent = s.k + ' · ' + (gi + 1) + '/' + GUIDE.length; $('#gTitle').textContent = s.t;
  const box = $('#gText'); box.textContent = '';
  (typeof s.x === 'function' ? s.x() : s.x).forEach(t => box.appendChild(el('p', null, t)));
  if (s.who) {
    const inp = el('input', 'who-search', null, { type: 'search', placeholder: 'Cherche ton prénom…', 'aria-label': 'Cherche ton prénom' });
    const list = el('div', 'who-list', null, { role: 'group', 'aria-label': 'Choisis ta fiche' });
    const fill = () => {
      list.textContent = '';
      const q = norm(inp.value.trim());
      IDS.map(id => P[id]).filter(p => !q || norm(fullName(p)).includes(q))
        .sort((a, b) => ((b.birth || {}).y || 0) - ((a.birth || {}).y || 0)).forEach(p => {
          const b = el('button', null, null, { 'aria-pressed': String(guideWho === p.id) });
          const t = el('span'); t.append(fullName(p)); t.appendChild(el('small', null, years(p))); t.className = 'who-txt';
          b.append(medal(p), t);
          b.addEventListener('click', () => { guideWho = guideWho === p.id ? null : p.id; $$('button', list).forEach(x => x.setAttribute('aria-pressed', String(x === b && guideWho === p.id))); });
          list.appendChild(b);
        });
    };
    inp.addEventListener('input', fill); fill();
    box.append(inp, list);
  }
  const dots = $('#gDots'); dots.textContent = '';
  GUIDE.forEach((_, i) => dots.appendChild(el('i', i === gi ? 'on' : '')));
  $('#gNext').textContent = gi === GUIDE.length - 1 ? 'C’est parti' : 'Suivant';
}
function closeGuide() {
  if (guideWho !== viewer()) { store.set('moi', guideWho); updateWhoami(); refreshRelations(); }
  store.set('guideVu', true); $('#guide').hidden = true;
}
$('#gNext').addEventListener('click', () => { if (gi < GUIDE.length - 1) { gi++; renderGuide(); } else closeGuide(); });
$('#gSkip').addEventListener('click', closeGuide);
function refreshRelations() {
  if (VIEW === 'liste') renderList();
  if (HOOKS.plan && HOOKS.plan.refresh) HOOKS.plan.refresh();
}

// ===================== Clavier =====================
document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA/.test(document.activeElement.tagName);
  if (e.key === 'Escape') {
    const close = fn => { e.preventDefault(); fn(); };
    if (!$('#lb').hidden) return close(closeLightbox);
    if (!$('#search').hidden) return close(closeSearch);
    if (!$('#guide').hidden) return close(closeGuide);
    if (!$('#presentSetup').hidden) return close(() => { $('#presentSetup').hidden = true; });
    if (sheetId) return close(closeSheet);
  }
  if (typing) return;
  if ((e.key === '/' || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) && $('#search').hidden) { e.preventDefault(); openSearch(); }
});
