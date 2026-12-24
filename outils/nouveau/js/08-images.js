// ===================== Documents : pages d'un même acte réunies, images en grand =====================
// « Mariage X × Y (2/3) » : les trois photos forment un seul document
const DOCG = [], DOCOF = {};
(() => {
  const by = {};
  D.media.forEach(m => {
    const t = m.cap.replace(/\s*\((?:page |\d+ ?\/ ?\d+)[^)]*\)\s*:?/g, ' ').replace(/ :.*$/, '').trim(), k = m.kind === 'photo' || m.kind === 'carte' ? m.id : m.doc || t;
    let g = by[k]; if (!g) { g = by[k] = { id: m.id, k, kind: m.kind, type: m.type, cap: m.cap, t, pages: [], who: [], year: m.year, ll: m.ll, doc: null, th: m.th, w: m.w, h: m.h }; DOCG.push(g); }
    g.pages.push(m); m.who.forEach(w => { if (!g.who.includes(w)) g.who.push(w); }); if (m.doc) g.doc = m.doc; DOCOF[m.id] = g;
  });
  DOCG.forEach(g => { if (g.pages.length > 1) g.cap = g.t; });
})();
const plural = (n, s, p) => n.toLocaleString('fr-FR') + ' ' + (n > 1 ? p || s + 's' : s);
function docCard(g) {
  const b = el('button', 'doc k-' + g.kind, null, { type: 'button' }), i = el('span', 'doc-i'); i.append(vignette(g.pages[0])); const c = g.cap.split(' — ')[0];
  if (g.pages.length > 1) i.append(el('em', null, g.pages.length + ' pages'));
  b.append(i, el('span', null, c)); b.addEventListener('click', () => openBox(g.id)); return b;
}
let bz = 1, boxM = null, boxG = null, boxBack = null;
function openBox(mid) {
  const m = M[mid]; if (!m) return; if ($('#box').hidden) boxBack = document.activeElement;
  boxM = m; boxG = DOCOF[mid]; bz = 1; const im = $('#boxImg'); im.src = ''; if (m.th.startsWith('data:')) im.src = m.th; im.alt = m.cap; ouvrir(m.src).catch(() => m.th.startsWith('data:') ? m.th : ouvrir(m.th)).then(u => { if (boxM === m) im.src = u; });
  const s = $('#boxSide'), g = boxG, doc = g.doc && D.docs[g.doc], i = g.pages.indexOf(m); s.textContent = '';
  if (g.pages.length > 1) {
    const nav = el('div', 'bpages'); const go = k => openBox(g.pages[k].id);
    const a = btn('Page précédente', 'quiet', () => go(i - 1)), z = btn('Page suivante', 'quiet', () => go(i + 1)); a.disabled = !i; z.disabled = i === g.pages.length - 1;
    nav.append(a, el('b', null, (i + 1) + ' sur ' + g.pages.length), z); s.append(nav);
  }
  s.append(el('p', 'bcap', m.cap));
  if (doc) { const d = el('details'); d.open = innerWidth > 1000; d.append(el('summary', null, 'Lire le texte du document'), el('div', 'tr', doc.tr)); s.append(d); const t = talkButton(() => doc.tr); if (t) { t.classList.add('sm'); s.append(t); } }
  const who = g.who.filter(x => P[x]);
  if (who.length) { const d = el('details'); d.open = innerWidth > 1000; d.append(el('summary', null, plural(who.length, 'personne concernée', 'personnes concernées'))); const c = el('div', 'bwho'); who.slice(0, 24).forEach(id => { const k = card(id); k.addEventListener('click', closeBox); c.append(k); }); d.append(c); s.append(d); }
  if (doc && doc.ref) s.append(el('p', 'bref', 'Référence : ' + doc.ref));
  if (doc && /^https:\/\//.test(doc.lien || '')) { const l = el('a', null, 'Voir sur le site des archives', { target: '_blank', rel: 'noopener noreferrer', href: doc.lien }); s.append(l); }
  $('#box').hidden = false; document.body.classList.add('fixe'); boxZoom(); $('#boxClose').focus({ preventScroll: true });
}
function boxZoom() { const st = $('#boxScroll'), k = Math.min((st.clientWidth || innerWidth) / boxM.w, (st.clientHeight || innerHeight * .7) / boxM.h, 1.6); $('#boxImg').style.width = Math.round(boxM.w * k * bz) + 'px'; $('#boxOut').disabled = bz <= 1; }
$('#boxIn').addEventListener('click', () => { bz = Math.min(8, bz * 1.5); boxZoom(); });
$('#boxOut').addEventListener('click', () => { bz = Math.max(1, bz / 1.5); boxZoom(); });
function closeBox() { if ($('#box').hidden) return; stopTalking(); $('#box').hidden = true; document.body.classList.remove('fixe'); if (boxBack) boxBack.focus({ preventScroll: true }); }
$('#boxClose').addEventListener('click', closeBox);
$('#box').addEventListener('click', e => { if (e.target.id === 'boxScroll') closeBox(); });
addEventListener('keydown', e => { if ($('#box').hidden) return; if (e.key === 'Escape') closeBox(); const i = boxG.pages.indexOf(boxM), k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (k && boxG.pages[i + k]) openBox(boxG.pages[i + k].id); });
// Glisser l'image à la souris quand elle est agrandie
(() => { const s = $('#boxScroll'); let d = null; s.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.target.id === 'boxImg') { d = [e.clientX + s.scrollLeft, e.clientY + s.scrollTop]; e.preventDefault(); } }); addEventListener('pointermove', e => { if (d) { s.scrollLeft = d[0] - e.clientX; s.scrollTop = d[1] - e.clientY; } }); addEventListener('pointerup', () => { d = null; }); })();
