// ===================== Ce jour-là, et il y a cent ans =====================
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = {}; // « 24-12 » : événements dont on connaît le jour exact
(() => {
  const add = (e, k, who) => { const m = e && /^(\d{1,2})(?:er)? (\S+) (\d{4})$/.exec(e.date || ''); if (!m) return; const mo = MOIS.indexOf(m[2]); if (mo < 0) return; const c = +m[1] + '-' + mo; (JOURS[c] || (JOURS[c] = [])).push({ y: +m[3], k, who, pl: e.place }); };
  const now = new Date().getFullYear(); IDS.forEach(id => { add(P[id].birth, 'n', [id]); const dy = (P[id].death || {}).y; if (dy && now - dy >= 90) add(P[id].death, 'd', [id]); }); // les deuils récents ne sont pas rappelés
  Object.values(F).forEach(f => f.marr && f.h && f.w && P[f.h] && P[f.w] && add(f.marr, 'm', [f.h, f.w]));
})();
const jourTxt = d => (d.getDate() === 1 ? '1er' : d.getDate()) + ' ' + MOIS[d.getMonth()];
function jourPhrase(e, year) {
  const n = year - e.y, p = P[e.who[0]], vivant = e.k === 'n' && !p.death && n < 95; if (vivant) return n === 0 ? 'Aujourd’hui, naissance' : 'Anniversaire : ' + n + ' ans';
  return (n % 100 === 0 ? 'Il y a tout juste ' : 'Il y a ') + plural(n, 'an') + ', ' + { n: 'naissance', m: 'mariage', d: 'décès' }[e.k] + (e.pl ? ' à ' + place1(e.pl) : '');
}
function jourBox() {
  const box = el('section', 'jour'), today = new Date(); let day = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12), ans = 100;
  const a = el('div', 'jour-a'), b = el('div', 'jour-b'); box.append(a, b);
  const evs = d => (JOURS[d.getDate() + '-' + d.getMonth()] || []).slice().sort((x, y) => (d.getFullYear() - y.y) % 100 === 0 ? 1 : (d.getFullYear() - x.y) % 100 === 0 ? -1 : y.y - x.y), step = n => { day = new Date(day.getTime() + n * 864e5); morph(drawA); };
  function drawA() {
    a.textContent = ''; const same = Math.round((day - today) / 864e5) === 0, L = evs(day); a.append(el('h2', null, (same ? 'Aujourd’hui, ' : 'Un ') + jourTxt(day) + (same ? '' : ' dans la famille')));
    if (L.length) { const l = el('div', 'fam'); L.slice(0, 4).forEach(e => { const c = card(e.who[0], jourPhrase(e, day.getFullYear())); if (e.k === 'm') $('.pc-n', c).textContent = shortName(P[e.who[0]]) + ' et ' + shortName(P[e.who[1]]); l.append(c); }); a.append(l); }
    else { a.append(el('p', null, 'Aucun événement connu ce jour-là.')); let n = 1; while (n < 366 && !evs(new Date(day.getTime() + n * 864e5)).length) n++; a.append(btn('Prochaine date : ' + jourTxt(new Date(day.getTime() + n * 864e5)), '', () => step(n))); }
    const nav = el('div', 'acts'); nav.append(btn('La veille', 'quiet', () => step(-1)), btn('Le lendemain', 'quiet', () => step(1))); if (!same) nav.append(btn('Revenir à aujourd’hui', 'link', () => { day = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12); morph(drawA); })); a.append(nav);
  }
  function drawB() {
    const y = today.getFullYear() - ans, viv = [...BRANCH.direct].filter(id => { const p = P[id], n = (p.birth || {}).y; if (!n || n > y || y - n > 95) return false; const d = (p.death || {}).y; return d ? d >= y : unionsOf(id).some(u => (u.fam.marr && u.fam.marr.y >= y) || u.fam.ch.some(c => P[c] && (P[c].birth || {}).y >= y)); }).sort((p, q) => P[q].birth.y - P[p].birth.y);
    b.textContent = ''; b.append(el('h2', null, 'Il y a ' + ans + ' ans, en ' + y)); const t = el('div', 'seg'); [50, 100, 200, 300].forEach(n => { const x = el('button', null, n + ' ans', { type: 'button', 'aria-pressed': String(n === ans) }); x.addEventListener('click', () => { ans = n; morph(drawB); }); t.append(x); }); b.append(t);
    const h = HIST.filter(([a]) => a <= y).pop(), ei = ERAS.findIndex(e => y >= e.a && y <= e.b); if (h) b.append(el('p', null, (y - h[0] ? plural(y - h[0], 'an') + ' plus tôt : ' : 'Cette année-là : ') + h[1].charAt(0).toLowerCase() + h[1].slice(1) + '.'));
    if (viv.length) { const l = el('div', 'fam'); viv.slice(0, 4).forEach(id => { const g = y - P[id].birth.y, vr = /^(vers|avant|après|entre)/.test(P[id].birth.date); l.append(card(id, (g ? (vr ? 'Environ ' : '') + plural(g, 'an') : 'Vient de naître') + (P[id].birth.c || P[id].birth.place ? ', né' + E(P[id]) + ' à ' + (P[id].birth.c || place1(P[id].birth.place)) : ''))); }); b.append(l); if (viv.length > 4) b.append(el('p', null, `Et ${plural(viv.length - 4, 'autre ancêtre vivait', 'autres ancêtres vivaient')} déjà ou encore.`)); }
    b.append(btn('Entrer dans cette époque', '', () => go('epoques', ERAS[ei].k)));
  }
  drawA(); drawB(); return box;
}
