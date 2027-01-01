// ===================== Images mises en avant : aux murs des pièces, sur la carte =====================
// Tableaux et gravures d'époque (jamais un portrait de la famille), cartes postales de nos villages.
const VILLAGES = { conde: [50.45, 3.59], crespin: [50.42, 3.66], bruay: [50.4, 3.54], fresnes: [50.43, 3.58], machecoul: [46.99, -1.82], nantes: [47.21, -1.55], belleville: [48.87, 2.38], ...(D.villages || {}) };
const illuMedia = k => { // une illustration s'ouvre en grand comme un document
  const i = D.illus[k]; if (!i) return null; const id = 'ill-' + k; if (M[id]) return M[id];
  const m = M[id] = { id, src: i.src, th: i.src, w: i.w, h: i.h, kind: 'illus', who: [], ll: VILLAGES[k] || null, cap: i.t + ', ' + i.a + '. Image d’époque, pas un portrait de la famille.', court: i.t }; DOCOF[id] = { id, k: id, kind: 'illus', cap: m.cap, t: i.t, pages: [m], who: [], doc: null }; return m;
};
const cartes = () => DOCG.filter(g => g.kind === 'carte').map(g => g.pages[0]);
const villagesEnImages = () => [...cartes(), ...Object.keys(VILLAGES).map(illuMedia).filter(Boolean)];
// [image, x, y, largeur] en part de la pièce ; « carte » : la prochaine carte postale, sinon l'image de rechange
const MURS = {
  rois: [['bruay', .365, .16, .06], ['conde', .845, .17, .06], ['crespin', .92, .17, .06]],
  lumieres: [['condeplan', .862, .17, .075]],
  revolution: [['belleville', .343, .2, .085]],
  restauration: [['charron', .06, .12, .07], ['tisserand', .15, .12, .07], ['cordonnier', .24, .12, .07], ['tonnelier', .335, .12, .07]],
  empire2: [['leleux', .335, .2, .095], ['vigneron', .85, .17, .075]],
  republique: [['carte', .285, .2, .075, 'fileuse'], ['carte', .285, .335, .075, 'glaneuses']],
  guerres: [['carte', .05, .13, .085, 'machecoul'], ['carte', .15, .16, .085, 'nantes'], ['carte', .25, .13, .085, 'belleville'], ['carte', .335, .2, .085]],
  moderne: [['carte', .26, .28, .075, 'nantes'], ['carte', .355, .28, .075, 'machecoul']],
  internet: [['carte', .33, .16, .06, 'conde'], ['carte', .4, .2, .06, 'nantes'], ['carte', .335, .36, .06, 'machecoul'], ['carte', .405, .4, .06, 'belleville']]
};
function accrocher(st, k) {
  const L = cartes(); let n = ({ republique: 0, guerres: 2, moderne: 6, internet: 8 })[k] || 0; const pris = new Set();
  (MURS[k] || []).forEach(([q, x, y, w, alt], i) => {
    let m = q === 'carte' ? L.length ? L[n++ % L.length] : alt && illuMedia(alt) : illuMedia(q); if (!m || pris.has(m.id)) return; pris.add(m.id);
    const b = el('button', 'mur m-' + k + (m.kind === 'carte' ? ' cp' : ''), null, { type: 'button', 'aria-label': 'Agrandir : ' + (m.court || m.cap) }), im = el('img', null, null, { alt: '' }); b.style.cssText = `left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;aspect-ratio:${m.w}/${m.h};--r:${[-1.6, 1.2, 2, -1.1][i % 4]}deg`;
    ouvrir(m.th).then(u => { im.src = u; }, () => b.remove()); b.append(im); b.addEventListener('click', () => openBox(m.id)); st.append(b);
  });
}
function imageCard(m) { const b = el('button', 'doc k-image', null, { type: 'button' }), i = el('span', 'doc-i'), im = el('img', null, null, { alt: '', loading: 'lazy' }); ouvrir(m.th).then(u => { im.src = u; }, () => {}); i.append(im); b.append(i, el('span', null, (m.court || m.cap).split(' (carte postale')[0])); b.addEventListener('click', () => openBox(m.id)); return b; }
