// ===================== Une musique par époque : jouée seulement si on la demande =====================
const MUSIQUE = (() => {
  let son = null, k0 = null, btn0 = null, fondu = 0; // un seul lecteur : le téléphone n'accepte que celui lancé par un toucher
  const etat = () => { if (!btn0) return; const on = k0 && k0 === btn0.dataset.k; btn0.textContent = on ? 'Arrêter la musique' : 'Écouter la musique de l’époque'; btn0.classList.toggle('on', !!on); btn0.setAttribute('aria-pressed', !!on); };
  const eteindre = () => { if (!k0) return; k0 = null; etat(); clearInterval(fondu); fondu = setInterval(() => { son.volume = Math.max(0, son.volume - .08); if (son.volume <= .01 || son.volume > .65) { son.pause(); clearInterval(fondu); } }, 40); };
  function jouer(k) {
    const m = (D.musiques || {})[k]; if (!m) return eteindre(); stopTalking(); clearInterval(fondu); if (!son) { son = new Audio(); son.loop = true; } k0 = k; etat();
    // le lecteur démarre pendant le toucher avec un silence, puis reçoit le vrai son dès qu'il est déchiffré
    son.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='; son.play().catch(() => {});
    ouvrir(m.src, 'audio/mpeg').then(u => { if (k0 !== k) return; son.volume = .7; son.src = u; return son.play(); }).catch(() => { if (k0 === k) { eteindre(); toast('La musique ne peut pas être lue ici'); } });
  }
  function barre(k) {
    const m = (D.musiques || {})[k]; if (!m) return null; const suite = k0 && k0 !== k; const d = el('div', 'zik'), b = btn0 = btn('', '', () => { k0 === k ? eteindre() : jouer(k); }); b.dataset.k = k; if (suite) jouer(k); etat();
    const p = el('p', null, m.t + ', ' + m.a + '. '), s = el('small', null, m.i + '. ' + m.l + '. '); if (/^https:\/\//.test(m.lien || '')) s.append(el('a', null, 'Source', { href: m.lien, target: '_blank', rel: 'noopener noreferrer' })); p.append(s); d.append(b, p); return d;
  }
  return { barre, eteindre };
})();
