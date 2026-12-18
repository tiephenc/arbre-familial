// ===================== Démarrage =====================
document.querySelectorAll('.root-first').forEach(e => { e.textContent = (P[D.root] || {}).first || 'nous'; });
renderHome();
fromHash();
if (!location.hash) setHash('accueil');
if (!store.get('guideVu', false)) setTimeout(() => openGuide(0), 900);
