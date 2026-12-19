// Vérification automatique de l'aperçu (apercu.html) sur ordinateur, téléphone et tablette.
//   node outils/tests/verifier_site.cjs [dossier-captures]
// Il faut Playwright (npm i -D playwright, puis npx playwright install chromium).
// Échoue s'il y a une erreur JavaScript ou si une vue ne s'affiche pas.
const path = require('path');
const { chromium, devices } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const URL = 'file:///' + path.join(ROOT, 'apercu.html').replace(/\\/g, '/');
const SHOTS = process.argv[2] || null;
const PROFILS = {
  ordinateur: { viewport: { width: 1440, height: 900 } },
  telephone: devices['Pixel 7'],
  tablette: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};
const VUES = ['accueil', 'arbre', 'plan', 'carte', 'liste', 'galerie', 'recherches'];

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let echecs = 0;
  for (const [nom, profil] of Object.entries(PROFILS)) {
    const ctx = await browser.newContext({ ...profil, reducedMotion: 'no-preference' });
    const page = await ctx.newPage();
    const erreurs = [];
    page.on('pageerror', e => erreurs.push('JS : ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/favicon|manifest|Failed to load resource/.test(m.text())) erreurs.push('console : ' + m.text()); });
    const ok = (cond, msg) => { if (!cond) { erreurs.push(msg); } };
    await page.goto(URL + '#accueil');
    // Guide de premier lancement
    await page.waitForSelector('#guide:not([hidden])', { timeout: 8000 }).catch(() => ok(false, 'guide absent'));
    await page.keyboard.press('Escape');
    for (const v of VUES) {
      await page.evaluate(h => { location.hash = h; }, v);
      await page.waitForTimeout(v === 'arbre' || v === 'galerie' ? 3500 : 900);
      const visible = await page.evaluate(id => { const e = document.getElementById('v-' + id); return !!e && !e.hidden && e.getBoundingClientRect().height > 100; }, v);
      ok(visible, 'vue ' + v + ' non affichée');
      // Aucun texte de moins de 11 px visible
      const petit = await page.evaluate(id => {
        const out = [];
        const w = document.createTreeWalker(document.getElementById('v-' + id), NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { const n = w.currentNode; if (!n.textContent.trim()) continue; const e = n.parentElement; const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden') continue; const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 11) out.push(fs + 'px « ' + n.textContent.trim().slice(0, 30) + ' »'); }
        return out.slice(0, 3);
      }, v);
      ok(!petit.length, 'texte trop petit dans ' + v + ' : ' + petit.join(', '));
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, nom + '-' + v + '.png') });
    }
    // Fiche d'une personne (depuis la liste) puis recherche
    await page.evaluate(() => { location.hash = 'liste'; });
    await page.waitForTimeout(500);
    await page.locator('#listBody button').first().click();
    await page.waitForSelector('#sheet:not([hidden])', { timeout: 5000 }).catch(() => ok(false, 'fiche non ouverte'));
    await page.waitForTimeout(700);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, nom + '-fiche.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    // Petites cibles tactiles visibles (< 44 px) dans la barre et les onglets
    const cibles = await page.evaluate(() => [...document.querySelectorAll('.topbar button, .tabbar button')]
      .filter(b => { const r = b.getBoundingClientRect(); return r.width && r.height && (r.height < 44 || r.width < 44); })
      .map(b => (b.getAttribute('aria-label') || b.textContent.trim()).slice(0, 20)));
    ok(!cibles.length, 'cibles < 44 px : ' + cibles.join(', '));
    // Présentation : démarrer, avancer, quitter
    let pres = page.locator('#openPresent');
    if (!(await pres.isVisible())) { await page.evaluate(() => { location.hash = 'accueil'; }); await page.waitForTimeout(800); pres = page.locator('#heroPresent'); }
    if (await pres.isVisible()) {
      await pres.click();
      await page.locator('#psStart').click();
      await page.waitForTimeout(3000); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(2000);
      ok(await page.evaluate(() => !document.getElementById('present').hidden), 'présentation non lancée');
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, nom + '-presentation.png'), timeout: 120000 });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(600);
      ok(await page.evaluate(() => document.getElementById('present').hidden), 'présentation non refermée');
    } else ok(false, 'bouton Présentation introuvable');
    console.log((erreurs.length ? '✗ ' : '✓ ') + nom + (erreurs.length ? '\n   - ' + erreurs.join('\n   - ') : ''));
    echecs += erreurs.length;
    await Promise.race([ctx.close(), new Promise(r => setTimeout(r, 5000))]);
  }
  await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))]);
  process.exit(echecs ? 1 : 0);
})();
