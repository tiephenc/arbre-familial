applySize();
{ const [v, a] = location.hash.slice(1).split('/'); go(v || 'accueil', a, { pop: true }); }
document.fonts.ready.then(() => { moveLens(false); liquidMap(); });
