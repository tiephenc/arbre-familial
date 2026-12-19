// ===================== Décors par époque (utilisés par la galerie) =====================
// Chaque époque a : un mur (motif répétable), un sol, une lampe, un objet emblématique, un bandeau.
// Tout est dessiné à la volée sur des canvas, sans image externe.
const EPOQUES = (() => {
  const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
  const rr = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(a, b, w, h, r) : x.rect(a, b, w, h); };
  const ring = (x, cx, cy, r, col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); };
  const halo = (x, cx, cy, r, rgb, a) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); };

  // Tuile de mur : 6,2 m de haut sur 3,1 m de large (1024 × 512 px, 82 px/m)
  const TW = 512, TH = 1024, PX = 82;
  const wallBase = (x, base, dado, trim) => {            // fond + soubassement + corniche
    x.fillStyle = base; x.fillRect(0, 0, TW, TH);
    const dy = TH - 1.15 * PX;
    x.fillStyle = dado; x.fillRect(0, dy, TW, TH - dy);
    x.fillStyle = trim; x.fillRect(0, dy - 6, TW, 10); x.fillRect(0, 0, TW, 22); x.fillRect(0, TH - 18, TW, 18);
    return dy;
  };

  const E = [
    { // 1 — avant 1789
      id: 'ancien', to: 1788, label: 'Ancien Régime', span: 'avant 1789', lamp: [255, 190, 110],
      wall(x) { const dy = wallBase(x, '#5b5146', '#3e3026', '#2a1f17');
        for (let r = 0, y = 24; y < dy - 8; r++, y += 34) for (let c = -1, X = (r % 2) * 40; X < TW + 80; c++, X += 80) {
          x.fillStyle = `hsl(32 ${10 + (c * 7 + r * 5) % 9}% ${30 + (c * 13 + r * 7) % 8}%)`; x.fillRect(X + 2, y + 2, 76, 30);
          x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 3; x.strokeRect(X + 1, y + 1, 78, 32); }
        x.fillStyle = 'rgba(0,0,0,.25)'; for (let X = 0; X < TW; X += 128) x.fillRect(X, dy + 14, 4, TH - dy - 30); },
      floor(x) { x.fillStyle = '#4a4339'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#26211b'; x.lineWidth = 5; x.strokeRect(2, 2, 124, 124); x.beginPath(); x.moveTo(64, 2); x.lineTo(64, 126); x.stroke(); },
      lampArt(x, w, h) { halo(x, w / 2, 70, 90, '255,190,110', .5); x.fillStyle = '#2a2018'; x.fillRect(w / 2 - 3, 80, 6, 60); x.fillStyle = '#7a5a32'; x.fillRect(w / 2 - 22, 96, 44, 8);
        x.fillStyle = '#efe6cf'; x.fillRect(w / 2 - 5, 58, 10, 36); x.fillStyle = '#ffd27a'; x.beginPath(); x.ellipse(w / 2, 50, 6, 12, 0, 0, 7); x.fill(); },
      objArt(x, w, h) { // tapisserie
        x.fillStyle = '#3a2a18'; x.fillRect(w * .12, 10, w * .76, 8); x.fillStyle = '#7e2a2a'; x.fillRect(w * .16, 18, w * .68, h * .72);
        x.fillStyle = '#d8b25a'; for (let i = 0; i < 5; i++) x.fillRect(w * .2, 40 + i * 36, w * .6, 5);
        x.beginPath(); x.moveTo(w / 2, 62); x.lineTo(w / 2 + 28, 106); x.lineTo(w / 2, 150); x.lineTo(w / 2 - 28, 106); x.closePath(); x.fill();
        for (let i = 0; i < 9; i++) x.fillRect(w * .16 + i * w * .68 / 8 - 2, 18 + h * .72, 4, 14); },
    },
    { // 2 — 1789–1815
      id: 'empire', to: 1815, label: 'Révolution et Empire', span: '1789 – 1815', lamp: [255, 210, 140],
      wall(x) { const dy = wallBase(x, '#2f3b30', '#262a22', '#b8934a');
        for (let X = 0; X < TW; X += 64) { x.fillStyle = '#b8934a'; for (let k = 0; k < 6; k++) { x.beginPath(); x.ellipse(X + 20, 120 + k * 40, 6, 12, k % 2 ? .6 : -.6, 0, 7); x.fill(); } }
        const band = dy - 40; ['#2c4aa0', '#f0ece0', '#b8332c'].forEach((c, i) => { x.fillStyle = c; x.fillRect(0, band + i * 12, TW, 12); }); },
      floor(x) { x.fillStyle = '#6a4a30'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#7e5a3a'; for (let i = 0; i < 128; i += 32) x.fillRect(0, i + 2, 128, 28); x.strokeStyle = '#2d2014'; x.lineWidth = 3; for (let i = 0; i < 128; i += 32) { x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke(); } },
      lampArt(x, w, h) { halo(x, w / 2, 76, 96, '255,210,140', .5); x.fillStyle = '#b8934a'; x.fillRect(w / 2 - 3, 86, 6, 54); x.beginPath(); x.ellipse(w / 2, 90, 22, 10, 0, 0, 7); x.fill();
        x.fillStyle = '#e8dcc0'; x.beginPath(); x.moveTo(w / 2 - 14, 76); x.lineTo(w / 2 + 14, 76); x.lineTo(w / 2 + 20, 50); x.lineTo(w / 2 - 20, 50); x.fill(); x.fillStyle = '#ffd88a'; x.fillRect(w / 2 - 6, 56, 12, 18); },
      objArt(x, w, h) { // drapeau tricolore
        x.fillStyle = '#6b4a2a'; x.fillRect(w * .2, 8, 6, h - 16); x.beginPath(); x.arc(w * .2 + 3, 8, 8, 0, 7); x.fill();
        ['#2c4aa0', '#f4f0e6', '#c43a32'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.moveTo(w * .2 + 6 + i * 42, 24); x.bezierCurveTo(w * .2 + 30 + i * 42, 18, w * .2 + 30 + i * 42, 40, w * .2 + 48 + i * 42, 30); x.lineTo(w * .2 + 48 + i * 42, 130); x.bezierCurveTo(w * .2 + 30 + i * 42, 140, w * .2 + 30 + i * 42, 118, w * .2 + 6 + i * 42, 124); x.fill(); }); },
    },
    { // 3 — 1816–1869
      id: 'xix', to: 1869, label: 'XIXᵉ siècle', span: '1816 – 1869', lamp: [255, 200, 120],
      wall(x) { const dy = wallBase(x, '#4a2226', '#2a1a14', '#2a1c14');
        for (let r = 0; r < 9; r++) for (let c = 0; c < 4; c++) { const X = c * 128 + (r % 2) * 64, Y = 60 + r * 100; x.fillStyle = '#6a3036'; x.beginPath(); x.ellipse(X + 32, Y + 40, 18, 34, 0, 0, 7); x.fill(); x.fillStyle = '#3a181c'; x.beginPath(); x.ellipse(X + 32, Y + 40, 8, 18, 0, 0, 7); x.fill(); }
        x.strokeStyle = '#6b4a2a'; x.lineWidth = 4; for (let X = 0; X < TW; X += 128) { x.strokeRect(X + 10, dy + 20, 108, TH - dy - 46); } },
      floor(x) { x.fillStyle = '#8a4a30'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#4a261a'; x.lineWidth = 4; x.strokeRect(2, 2, 124, 124); x.fillStyle = '#9a5a3a'; x.fillRect(10, 10, 108, 108); },
      lampArt(x, w, h) { halo(x, w / 2, 76, 100, '255,200,120', .55); x.strokeStyle = '#2a2018'; x.lineWidth = 6; x.beginPath(); x.moveTo(w / 2, 130); x.lineTo(w / 2, 96); x.stroke();
        x.fillStyle = 'rgba(255,230,170,.9)'; x.beginPath(); x.moveTo(w / 2 - 12, 96); x.quadraticCurveTo(w / 2 - 26, 70, w / 2 - 10, 54); x.lineTo(w / 2 + 10, 54); x.quadraticCurveTo(w / 2 + 26, 70, w / 2 + 12, 96); x.fill();
        x.fillStyle = '#ffe08a'; x.beginPath(); x.ellipse(w / 2, 76, 5, 14, 0, 0, 7); x.fill(); x.fillStyle = '#2a2018'; x.fillRect(w / 2 - 14, 48, 28, 8); },
      objArt(x, w, h) { // horloge comtoise
        x.fillStyle = '#5a3a1e'; rr(x, w * .3, 8, w * .4, h - 14, 6); x.fill(); x.fillStyle = '#7a5230'; rr(x, w * .36, 70, w * .28, h * .52, 4); x.fill();
        x.fillStyle = '#efe6cf'; x.beginPath(); x.arc(w / 2, 42, 22, 0, 7); x.fill(); ring(x, w / 2, 42, 22, '#2a1c10', 3);
        x.strokeStyle = '#2a1c10'; x.lineWidth = 3; x.beginPath(); x.moveTo(w / 2, 42); x.lineTo(w / 2, 26); x.moveTo(w / 2, 42); x.lineTo(w / 2 + 12, 46); x.stroke();
        x.fillStyle = '#d8b25a'; x.beginPath(); x.arc(w / 2, 112, 12, 0, 7); x.fill(); x.fillRect(w / 2 - 1, 70, 2, 30); },
    },
    { // 4 — 1870–1913
      id: 'belle', to: 1913, label: 'Belle Époque', span: '1870 – 1913', lamp: [255, 232, 170],
      wall(x) { const dy = wallBase(x, '#8b9a72', '#e7dfca', '#cdbf99');
        for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) { const X = c * 128 + (r % 2) * 64, Y = 50 + r * 108; x.fillStyle = '#d8d9b4'; x.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566; x.ellipse(X + 30 + Math.cos(a) * 12, Y + 30 + Math.sin(a) * 12, 7, 11, a, 0, 7); } x.fill(); x.fillStyle = '#c9a04e'; x.beginPath(); x.arc(X + 30, Y + 30, 5, 0, 7); x.fill();
          x.strokeStyle = '#6d7e56'; x.lineWidth = 3; x.beginPath(); x.moveTo(X + 30, Y + 44); x.quadraticCurveTo(X + 50, Y + 70, X + 28, Y + 94); x.stroke(); }
        x.strokeStyle = '#bfb08a'; x.lineWidth = 3; for (let X = 0; X < TW; X += 128) x.strokeRect(X + 12, dy + 18, 104, TH - dy - 44); },
      floor(x) { x.fillStyle = '#e9e2d0'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#26221d'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); },
      lampArt(x, w, h) { halo(x, w / 2, 70, 104, '255,232,170', .6); x.strokeStyle = '#a07a38'; x.lineWidth = 5; x.beginPath(); x.moveTo(w / 2, 136); x.quadraticCurveTo(w / 2 - 30, 110, w / 2, 90); x.stroke();
        x.fillStyle = 'rgba(255,248,220,.95)'; x.beginPath(); x.moveTo(w / 2 - 10, 92); x.quadraticCurveTo(w / 2 - 30, 66, w / 2 - 8, 52); x.lineTo(w / 2 + 8, 52); x.quadraticCurveTo(w / 2 + 30, 66, w / 2 + 10, 92); x.fill();
        x.fillStyle = '#fff3b0'; x.beginPath(); x.arc(w / 2, 72, 8, 0, 7); x.fill(); },
      objArt(x, w, h) { // phonographe à pavillon
        x.fillStyle = '#5a3a1e'; x.fillRect(w * .22, h * .62, w * .56, h * .3); x.fillStyle = '#2a1c10'; x.beginPath(); x.ellipse(w / 2, h * .62, w * .26, 7, 0, 0, 7); x.fill();
        x.fillStyle = '#c8a24a'; x.beginPath(); x.moveTo(w * .5, h * .55); x.lineTo(w * .18, h * .12); x.quadraticCurveTo(w * .5, h * -.02, w * .84, h * .08); x.lineTo(w * .56, h * .56); x.fill();
        x.strokeStyle = '#7a5a20'; x.lineWidth = 2; x.beginPath(); x.moveTo(w * .5, h * .55); x.lineTo(w * .7, h * .12); x.stroke(); },
    },
    { // 5 — 1914–1918
      id: 'guerre', to: 1918, label: 'La Grande Guerre', span: '1914 – 1918', lamp: [255, 200, 130],
      wall(x) { const dy = wallBase(x, '#3c4452', '#272b33', '#1c1f26');
        x.fillStyle = 'rgba(255,255,255,.04)'; for (let Y = 30; Y < dy; Y += 36) x.fillRect(0, Y, TW, 2);
        ring(x, 256, 380, 58, 'rgba(190,200,170,.5)', 5); x.strokeStyle = 'rgba(190,200,170,.45)'; x.lineWidth = 4; for (let k = 0; k < 10; k++) { x.beginPath(); x.ellipse(256 - 62 + (k < 5 ? 0 : 124), 380 + 28 - (k % 5) * 14, 6, 11, k < 5 ? -.7 : .7, 0, 7); x.stroke(); } },
      floor(x) { x.fillStyle = '#4a4036'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#3a322a'; for (let i = 0; i < 128; i += 32) x.fillRect(0, i, 128, 3); x.fillRect(64, 0, 3, 128); },
      lampArt(x, w, h) { halo(x, w / 2, 80, 80, '255,200,130', .4); x.strokeStyle = '#1c1f26'; x.lineWidth = 4; x.beginPath(); x.moveTo(w / 2, 130); x.lineTo(w / 2, 100); x.stroke();
        x.fillStyle = '#2a2f38'; rr(x, w / 2 - 14, 54, 28, 48, 4); x.fill(); x.fillStyle = '#ffd08a'; rr(x, w / 2 - 9, 62, 18, 32, 3); x.fill(); x.strokeStyle = '#1c1f26'; x.lineWidth = 2; x.beginPath(); x.moveTo(w / 2 - 9, 78); x.lineTo(w / 2 + 9, 78); x.stroke(); },
      objArt(x, w, h) { // plaque commémorative + ruban tricolore
        x.fillStyle = '#1c1f26'; rr(x, w * .2, 10, w * .6, h * .78, 5); x.fill(); x.fillStyle = '#cfc8b4'; rr(x, w * .25, 18, w * .5, h * .62, 3); x.fill();
        x.fillStyle = '#2a2f38'; x.fillRect(w / 2 - 3, 34, 6, 50); x.fillRect(w / 2 - 17, 48, 34, 6); x.fillRect(w * .32, 96, w * .36, 4); x.fillRect(w * .36, 106, w * .28, 4);
        ['#2c4aa0', '#f4f0e6', '#c43a32'].forEach((c, i) => { x.fillStyle = c; x.fillRect(w * .4 + i * w * .07, h * .78, w * .07, 26); }); },
    },
    { // 6 — 1919–1938
      id: 'deco', to: 1938, label: 'Entre-deux-guerres', span: '1919 – 1938', lamp: [255, 220, 150],
      wall(x) { const dy = wallBase(x, '#1f4a4a', '#16302f', '#c9a24a');
        x.strokeStyle = '#c9a24a'; x.lineWidth = 3; for (let c = 0; c < 4; c++) for (let r = 0; r < 8; r++) { const X = c * 128 + 64, Y = 40 + r * 112; for (let k = 0; k < 7; k++) { const a = Math.PI + k * Math.PI / 6; x.beginPath(); x.moveTo(X, Y + 56); x.lineTo(X + Math.cos(a) * 56, Y + 56 + Math.sin(a) * 56); x.stroke(); } x.beginPath(); x.arc(X, Y + 56, 56, Math.PI, 0); x.stroke(); x.beginPath(); x.arc(X, Y + 56, 28, Math.PI, 0); x.stroke(); }
        x.fillStyle = '#c9a24a'; for (let X = 0; X < TW; X += 32) x.fillRect(X + 4, dy + 16, 12, TH - dy - 40); },
      floor(x) { x.fillStyle = '#d8cdb2'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#1f4a4a'; x.beginPath(); x.moveTo(64, 8); x.lineTo(120, 64); x.lineTo(64, 120); x.lineTo(8, 64); x.fill(); x.fillStyle = '#c9a24a'; x.beginPath(); x.moveTo(64, 36); x.lineTo(92, 64); x.lineTo(64, 92); x.lineTo(36, 64); x.fill(); },
      lampArt(x, w, h) { halo(x, w / 2, 72, 104, '255,220,150', .55); x.fillStyle = '#c9a24a'; x.fillRect(w / 2 - 4, 92, 8, 40);
        x.fillStyle = 'rgba(255,240,200,.95)'; x.beginPath(); x.moveTo(w / 2, 96); x.lineTo(w / 2 - 30, 56); x.quadraticCurveTo(w / 2, 38, w / 2 + 30, 56); x.closePath(); x.fill();
        x.strokeStyle = '#c9a24a'; x.lineWidth = 2; for (let k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(w / 2, 96); x.lineTo(w / 2 + k * 12, 50 + Math.abs(k) * 2); x.stroke(); } },
      objArt(x, w, h) { // poste de TSF
        x.fillStyle = '#6a4222'; x.beginPath(); x.moveTo(w * .2, h * .9); x.lineTo(w * .2, h * .4); x.quadraticCurveTo(w * .5, h * .02, w * .8, h * .4); x.lineTo(w * .8, h * .9); x.fill();
        x.fillStyle = '#c9a24a'; x.beginPath(); x.moveTo(w * .3, h * .85); x.lineTo(w * .3, h * .44); x.quadraticCurveTo(w * .5, h * .16, w * .7, h * .44); x.lineTo(w * .7, h * .85); x.fill();
        x.strokeStyle = '#6a4222'; x.lineWidth = 3; for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(w * .3, h * .5 + k * 11); x.lineTo(w * .7, h * .5 + k * 11); x.stroke(); }
        ring(x, w * .36, h * .8, 6, '#2a1c10', 3); ring(x, w * .64, h * .8, 6, '#2a1c10', 3); },
    },
    { // 7 — 1939–1945
      id: 'occupation', to: 1945, label: 'Années de guerre', span: '1939 – 1945', lamp: [140, 170, 255],
      wall(x) { const dy = wallBase(x, '#3b3f46', '#25282d', '#1a1c20');
        x.strokeStyle = 'rgba(210,190,140,.5)'; x.lineWidth = 8; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { const X = c * 128 + 14, Y = 60 + r * 200; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + 100, Y + 150); x.moveTo(X + 100, Y); x.lineTo(X, Y + 150); x.stroke(); x.strokeRect(X, Y, 100, 150); } },
      floor(x) { x.fillStyle = '#3a342d'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#2c2721'; for (let i = 0; i < 128; i += 42) x.fillRect(0, i, 128, 4); },
      lampArt(x, w, h) { halo(x, w / 2, 84, 74, '120,150,255', .35); x.fillStyle = '#1a1c20'; x.beginPath(); x.moveTo(w / 2 - 22, 66); x.lineTo(w / 2 + 22, 66); x.lineTo(w / 2 + 8, 100); x.lineTo(w / 2 - 8, 100); x.fill(); x.fillStyle = '#7da0ff'; x.beginPath(); x.ellipse(w / 2, 98, 7, 4, 0, 0, 7); x.fill(); x.fillStyle = '#1a1c20'; x.fillRect(w / 2 - 2, 100, 4, 30); },
      objArt(x, w, h) { // affiche de rationnement : planche de tickets
        x.fillStyle = '#d6c79a'; rr(x, w * .14, 8, w * .72, h - 16, 3); x.fill(); x.fillStyle = '#6a2a22'; x.fillRect(w * .14, 8, w * .72, 20);
        x.strokeStyle = '#6a2a22'; x.lineWidth = 2; for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) { x.strokeRect(w * .2 + c * 32, 40 + r * 22, 30, 20); x.fillStyle = '#6a2a22'; x.fillRect(w * .2 + c * 32 + 10, 40 + r * 22 + 6, 10, 8); } },
    },
    { // 8 — 1946–1969
      id: 'glorieuses', to: 1969, label: 'Trente Glorieuses', span: '1946 – 1969', lamp: [255, 230, 190],
      wall(x) { const dy = wallBase(x, '#b9d6c8', '#e8dcc4', '#f2ecdd');
        const cols = ['#e58f7a', '#f2c94a', '#6aa6c9']; for (let r = 0; r < 12; r++) for (let c = 0; c < 4; c++) { const X = c * 128 + (r % 2) * 64 + 20, Y = 50 + r * 70; x.fillStyle = cols[(r + c) % 3]; x.beginPath(); x.ellipse(X, Y, 22, 8, .5 + (c % 2) * .6, 0, 7); x.fill(); x.fillStyle = '#2a2a2a'; x.beginPath(); x.arc(X + 40, Y + 28, 4, 0, 7); x.fill(); }
        x.fillStyle = '#b9d6c8'; for (let X = 0; X < TW; X += 64) x.fillRect(X + 4, dy + 20, 56, TH - dy - 44); },
      floor(x) { x.fillStyle = '#7fae9a'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#f2ecdd'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); },
      lampArt(x, w, h) { halo(x, w / 2, 80, 100, '255,230,190', .5); x.strokeStyle = '#2a2a2a'; x.lineWidth = 4; x.beginPath(); x.moveTo(w / 2, 132); x.lineTo(w / 2, 100); x.stroke();
        x.fillStyle = '#f2c94a'; x.beginPath(); x.moveTo(w / 2 - 10, 98); x.lineTo(w / 2 + 10, 98); x.lineTo(w / 2 + 26, 56); x.lineTo(w / 2 - 26, 56); x.fill(); x.fillStyle = '#fff1b8'; x.beginPath(); x.ellipse(w / 2, 56, 26, 7, 0, 0, 7); x.fill(); },
      objArt(x, w, h) { // télévision
        x.strokeStyle = '#2a2a2a'; x.lineWidth = 3; x.beginPath(); x.moveTo(w / 2, 40); x.lineTo(w * .3, 8); x.moveTo(w / 2, 40); x.lineTo(w * .7, 8); x.stroke();
        x.fillStyle = '#7a4a2a'; rr(x, w * .14, 40, w * .72, h * .6, 12); x.fill(); x.fillStyle = '#9fb0a8'; rr(x, w * .2, 48, w * .46, h * .44, 18); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; rr(x, w * .24, 54, w * .14, h * .12, 6); x.fill();
        x.fillStyle = '#d8b25a'; x.beginPath(); x.arc(w * .76, 70, 6, 0, 7); x.arc(w * .76, 92, 6, 0, 7); x.fill(); x.fillStyle = '#3a2412'; x.fillRect(w * .22, 40 + h * .6, 8, 30); x.fillRect(w * .74, 40 + h * .6, 8, 30); },
    },
    { // 9 — 1970–1989
      id: 'soixante-dix', to: 1989, label: 'Années 70 et 80', span: '1970 – 1989', lamp: [255, 190, 120],
      wall(x) { const dy = wallBase(x, '#b8641e', '#6a4326', '#4a2e18');
        for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) { const X = c * 170 + (r % 2) * 85 + 40, Y = 50 + r * 150; [['#e8a43a', 62], ['#8a3a18', 46], ['#e8a43a', 30], ['#f2e0a0', 14]].forEach(([col, rad]) => { x.fillStyle = col; x.beginPath(); x.arc(X, Y, rad, 0, 7); x.fill(); }); }
        x.strokeStyle = '#3a2412'; x.lineWidth = 3; for (let X = 0; X < TW; X += 48) { x.beginPath(); x.moveTo(X, dy + 8); x.lineTo(X, TH - 22); x.stroke(); } },
      floor(x) { x.fillStyle = '#6a3a1a'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#8a4a20'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); x.fillStyle = '#d8902a'; x.beginPath(); x.arc(32, 32, 8, 0, 7); x.arc(96, 96, 8, 0, 7); x.fill(); },
      lampArt(x, w, h) { halo(x, w / 2, 80, 100, '255,190,120', .55); x.fillStyle = '#4a2e18'; x.fillRect(w / 2 - 3, 98, 6, 34); x.fillStyle = 'rgba(255,238,200,.95)'; x.beginPath(); x.arc(w / 2, 76, 26, 0, 7); x.fill(); ring(x, w / 2, 76, 26, '#c98a3a', 3); x.fillStyle = '#c98a3a'; x.fillRect(w / 2 - 10, 98, 20, 6); },
      objArt(x, w, h) { // cassette audio
        x.fillStyle = '#2a2a2a'; rr(x, w * .08, h * .18, w * .84, h * .56, 10); x.fill(); x.fillStyle = '#e8a43a'; rr(x, w * .14, h * .24, w * .72, h * .22, 4); x.fill();
        x.fillStyle = '#2a2a2a'; x.font = "bold 20px 'Inter', sans-serif"; x.textAlign = 'center'; x.fillText('SIDE A', w / 2, h * .38);
        x.fillStyle = '#d8d0c0'; rr(x, w * .22, h * .5, w * .56, h * .2, 8); x.fill(); x.fillStyle = '#2a2a2a'; x.beginPath(); x.arc(w * .36, h * .6, 10, 0, 7); x.arc(w * .64, h * .6, 10, 0, 7); x.fill(); },
    },
    { // 10 — 1990 et après
      id: 'aujourdhui', to: 9999, label: 'Aujourd’hui', span: 'depuis 1990', lamp: [255, 250, 235],
      wall(x) { const dy = wallBase(x, '#e9e6df', '#d6d2c8', '#bdb8ac');
        x.fillStyle = 'rgba(0,0,0,.025)'; for (let X = 0; X < TW; X += 128) x.fillRect(X, 30, 2, dy - 40); },
      floor(x) { x.fillStyle = '#9a9690'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#827e78'; x.lineWidth = 2; x.strokeRect(1, 1, 126, 126); },
      lampArt(x, w, h) { halo(x, w / 2, 70, 96, '255,250,235', .5); x.fillStyle = '#3a3a3a'; x.fillRect(w / 2 - 22, 36, 44, 6); x.fillStyle = '#2a2a2a'; x.beginPath(); x.arc(w / 2 - 12, 50, 6, 0, 7); x.arc(w / 2 + 12, 50, 6, 0, 7); x.fill(); x.fillStyle = '#fffbe8'; x.beginPath(); x.arc(w / 2 - 12, 56, 4, 0, 7); x.arc(w / 2 + 12, 56, 4, 0, 7); x.fill(); },
      objArt(x, w, h) { // smartphone
        x.fillStyle = '#1f1f23'; rr(x, w * .26, 8, w * .48, h - 16, 14); x.fill(); x.fillStyle = '#6aa6c9'; rr(x, w * .3, 22, w * .4, h - 44, 6); x.fill();
        const cs = ['#e58f7a', '#f2c94a', '#8fcf5c', '#ea7fc8', '#4f8ff0', '#f0893c']; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { x.fillStyle = cs[(r * 3 + c) % 6]; rr(x, w * .33 + c * 22, 34 + r * 26, 18, 18, 5); x.fill(); } },
    },
  ];

  const cache = {};
  const get = (i, key, make) => { const k = i + key; return cache[k] || (cache[k] = make()); };
  const api = {
    list: E,
    index(year) { if (!year) return E.length - 1; const i = E.findIndex(e => year <= e.to); return i < 0 ? E.length - 1 : i; },
    TILE_W: TW / PX, TILE_H: TH / PX,
    wall: i => get(i, 'w', () => cv(TW, TH, x => {
      E[i].wall(x);
      const g = x.createLinearGradient(0, 0, 0, TH);   // ombre douce au plafond et au sol
      g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.18, 'rgba(0,0,0,.12)'); g.addColorStop(.7, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)');
      x.fillStyle = g; x.fillRect(0, 0, TW, TH);
    })),
    floor: i => get(i, 'f', () => cv(128, 128, x => E[i].floor(x))),
    lamp: i => get(i, 'l', () => cv(128, 160, (x, w, h) => E[i].lampArt(x, w, h))),
    obj: i => get(i, 'o', () => cv(160, 180, (x, w, h) => E[i].objArt(x, w, h))),
    banner: i => get(i, 'b', () => cv(1024, 160, (x, w, h) => {
      x.fillStyle = 'rgba(14,12,9,.72)'; rr(x, 4, 4, w - 8, h - 8, 12); x.fill(); x.strokeStyle = 'rgba(226,180,106,.8)'; x.lineWidth = 3; rr(x, 4, 4, w - 8, h - 8, 12); x.stroke();
      x.fillStyle = '#f4eee3'; x.textBaseline = 'middle'; x.textAlign = 'left';
      x.font = "400 78px 'Instrument Serif', Georgia, serif"; x.fillText(E[i].label, 40, h * .46);
      x.font = "500 34px Inter, system-ui, sans-serif"; x.fillStyle = '#e2b46a'; x.textAlign = 'right'; x.fillText(E[i].span, w - 40, h * .5);
    })),
  };
  return api;
})();
