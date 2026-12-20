/**
 * sprites.js — Dessin procédural des troupes, monstres,
 * bâtiments, butins, projectiles et effets. Aucune image externe.
 */
(function (WF) {
  'use strict';

  const TAU = Math.PI * 2;
  const circle = (ctx, x, y, r, fill, stroke, lw) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  };
  const shadow = (ctx, r) => { ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(1, r * 0.7, r * 0.9, r * 0.45, 0, 0, TAU); ctx.fill(); };
  function hpBar(ctx, x, y, w, ratio, col) {
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 4);
    ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w * Math.max(0, ratio), 2);
  }

  /* ================================ Troupes ================================ */
  // Sprites redessinés d'après les SVG par palier (1-6, 7-12, 13-18, 19-24, 25-30).
  // Échelle des SVG : 8 px SVG = 1 unité de jeu. Tout est dessiné dans un repère local
  // tourné vers t.face : +x = devant, origine = centre du corps.
  const TROOP_TIERS = {
    lancier: [
      { tip: '#dfe6ec', body: '#3b7bd0', bodyStroke: '#1d3f73', helm: '#cfd6dd', helmStroke: '#6b7680' },                      // 1-6
      { tip: '#dfe6ec', body: '#3b7bd0', bodyStroke: '#1d3f73', helm: '#f0c080', helmStroke: '#b87333' },                      // 7-12
      { tip: '#f0c080', body: '#3b7bd0', bodyStroke: '#b87333', helm: '#f0c080', helmStroke: '#b87333' },                      // 13-18
      { tip: '#c9973f', body: '#3b7bd0', bodyStroke: '#c9973f', helm: '#f0c060', helmStroke: '#c9973f' },                      // 19-24
      { tip: '#c9973f', body: '#3b7bd0', bodyStroke: '#c9973f', helm: '#f0c060', helmStroke: '#c9973f', cape: '#1d3f73' },     // 25-30
    ],
    arbaletier: [
      { body: '#4e9a4a', bodyStroke: '#25522a', bow: '#5a3a1c', head: '#8b5a2b', headStroke: '#4a2f15' },                      // 1-6
      { body: '#4e9a4a', bodyStroke: '#25522a', bow: '#5a3a1c', head: '#f0c080', headStroke: '#b87333' },                      // 7-12
      { body: '#4e9a4a', bodyStroke: '#b87333', bow: '#b87333', head: '#f0c080', headStroke: '#b87333' },                      // 13-18
      { body: '#4e9a4a', bodyStroke: '#c9973f', bow: '#c9973f', head: '#f0c060', headStroke: '#c9973f' },                      // 19-24
      { body: '#4e9a4a', bodyStroke: '#c9973f', bow: '#c9973f', head: '#f0c060', headStroke: '#c9973f', cape: '#25522a' },     // 25-30
    ],
    recolteur: [
      { pack: '#7a4a22', arms: '#e7d3a8', head: '#e7d3a8', headStroke: '#7a5a2a' },                                            // 1-6
      { pack: '#7a4a22', arms: '#e7d3a8', head: '#5a3a1c', headStroke: '#7a5a2a' },                                            // 7-12
      { pack: '#7a4a22', arms: '#7a4510', head: '#5a3a1c', headStroke: '#7a5a2a' },                                            // 13-18
      { pack: '#7a4a22', arms: '#7a4510', head: '#f0c060', headStroke: '#c9973f' },                                            // 19-24
      { pack: '#c9973f', arms: '#7a4510', head: '#f0c060', headStroke: '#c9973f' },                                            // 25-30
    ],
  };
  /** Palier visuel (0 = 1-6, 1 = 7-12, … 4 = 25-30) d'après le niveau de la troupe. */
  const troopTier = t => Math.min(4, Math.max(0, Math.floor(((t.level || 1) - 1) / 6)));

  const polyline = (ctx, pts, col, lw) => {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
  };
  const polygon = (ctx, pts, col) => {
    ctx.fillStyle = col; ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill();
  };

  function drawTroop(ctx, t) {
    if (t.dead) return;
    const bob = t.moving ? Math.sin(t.anim * 14) * 1.2 : Math.sin(t.anim * 3) * 0.3;
    ctx.save(); ctx.translate(t.x, t.y + bob);
    shadow(ctx, 6);
    const tier = troopTier(t);

    ctx.save(); ctx.rotate(t.face);
    if (t.type === 'lancier') {
      const P = TROOP_TIERS.lancier[tier];
      const thrust = t.atk > 0 ? 7 * (t.atk / 0.18) : 0;
      polyline(ctx, [[-2, 0], [16 + thrust, 0]], '#7a5230', 1.8);                                           // hampe
      polygon(ctx, [[21 + thrust, 0], [15 + thrust, 2.4], [15 + thrust, -2.4]], P.tip);                     // fer de lance
      circle(ctx, 0, 0, 6.2, P.body, P.bodyStroke, 1.2);                                                    // corps
      if (P.cape) polygon(ctx, [[-1.78, 2.38], [-9.53, 5.25], [-9.53, -5.13], [-1.78, -2.5]], P.cape);      // cape
      circle(ctx, 1.6, 0.05, 3.8, P.helm, P.helmStroke, 1);                                                 // casque
      circle(ctx, -2.6, -0.03, 1.6, '#d9453b');                                                             // plumet
    } else if (t.type === 'arbaletier') {
      const P = TROOP_TIERS.arbaletier[tier];
      circle(ctx, 0, 0, 5.8, P.body, P.bodyStroke, 1.2);                                                    // corps
      polyline(ctx, [[2, 0], [12, 0]], '#5a3a1c', 1.8);                                                     // fût
      ctx.lineJoin = 'miter';
      polyline(ctx, [[8.22, 6], [10.16, 0], [8.22, -6]], P.bow, 1.8);                                       // arc
      if (P.cape) polygon(ctx, [[-1.64, 2.63], [-9.39, 5.5], [-9.39, -4.88], [-1.64, -2.25]], P.cape);      // cape
      circle(ctx, 0.5, -0.13, 3.6, P.head, P.headStroke, 1);                                                // tête
      if (t.atk > 0) circle(ctx, 13, 0, 1.8, '#fff3c4');                                                    // éclat du tir
    } else {
      // récolteur : sac à dos, bras tendus, lunettes d'aviateur steampunk
      const P = TROOP_TIERS.recolteur[tier];
      ctx.fillStyle = P.pack; ctx.fillRect(-10, -3, 6, 6);                                                  // sac à dos
      circle(ctx, 0, 0, 5.8, '#e08a2b', '#7a4510', 1.2);                                                    // corps
      polyline(ctx, [[2.52, -2.63], [7.64, -2.63]], P.arms, 1.3);                                           // bras
      polyline(ctx, [[2.52, 2.63], [7.64, 2.63]], P.arms, 1.3);
      circle(ctx, 1.2, -0.13, 3.5, P.head, P.headStroke, 1);                                                // tête
      circle(ctx, 3.84, -1.43, 1.2, '#b87333');                                                             // lunettes
      circle(ctx, 3.84, 1.2, 1.2, '#b87333');
    }
    ctx.restore();

    if (t.flash > 0) circle(ctx, 0, 0, 7, 'rgba(255,255,255,.55)');
    if (t.hp < t.maxHp) hpBar(ctx, 0, -11, 14, t.hp / t.maxHp, '#6fcf6f');
    ctx.restore();
  }

  /* ================================ Monstres ================================ */
  function drawEnemy(ctx, e, theme, t) {
    const col = theme.mon[e.type], r = e.r, f = e.face, cx = Math.cos(f), cy = Math.sin(f);
    const px = -cy, py = cx; // perpendiculaire
    ctx.save(); ctx.translate(e.x, e.y);
    shadow(ctx, r);

    const eyes = (er, off, spread) => {
      for (const s of [-1, 1]) {
        const ex = cx * off + px * spread * s, ey = cy * off + py * spread * s;
        circle(ctx, ex, ey, er, '#fff'); circle(ctx, ex + cx * er * 0.4, ey + cy * er * 0.4, er * 0.5, '#1b1b1b');
      }
    };
    const legs = (n, len) => {
      ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + Math.sin(e.anim * 9 + i) * 0.3;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); ctx.lineTo(Math.cos(a) * (r + len), Math.sin(a) * (r + len)); ctx.stroke();
      }
    };
    const lunge = e.atk > 0 ? 3 : 0;
    ctx.translate(cx * lunge, cy * lunge);

    // Dessin du monstre selon son type
    switch (e.type) {
      case 'rampant':
        legs(5, 3);
        circle(ctx, 0, 0, r, col, 'rgba(0,0,0,.4)', 1.5);
        circle(ctx, -cx * 2, -cy * 2, r * 0.45, 'rgba(255,255,255,.2)');
        eyes(2.2, r * 0.35, 2.6); break;
      case 'brute':
        legs(6, 3);
        circle(ctx, 0, 0, r, col, 'rgba(0,0,0,.5)', 2);
        ctx.strokeStyle = '#b3bcc5'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r - 1.5, f - 1.2, f + 1.2); ctx.stroke(); // plastron d'acier
        ctx.fillStyle = '#e9e1c8';
        for (const s of [-1, 1]) { const hx = cx * r * 0.7 + px * r * 0.8 * s, hy = cy * r * 0.7 + py * r * 0.8 * s; circle(ctx, hx, hy, 3, '#e9e1c8', 'rgba(0,0,0,.4)', 1); }
        eyes(2.2, r * 0.3, 3.2); break;
      case 'cracheur': {
        legs(4, 2.5);
        circle(ctx, 0, 0, r, col, 'rgba(0,0,0,.4)', 1.5);
        const m = e.atk > 0 ? 4.2 : 2.6;
        circle(ctx, cx * r * 0.7, cy * r * 0.7, m, '#5a1f2b');
        if (e.atk > 0) circle(ctx, cx * (r + 3), cy * (r + 3), 2.2, '#b6e04a');
        eyes(1.8, r * 0.1, 3); break; }
      case 'artilleur':
        legs(6, 3);
        ctx.strokeStyle = '#59616b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cx * (r + 5), cy * (r + 5)); ctx.stroke(); // mortier
        ctx.strokeStyle = '#2b2f35'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx * (r + 2), cy * (r + 2)); ctx.lineTo(cx * (r + 6), cy * (r + 6)); ctx.stroke();
        circle(ctx, 0, 0, r, col, 'rgba(0,0,0,.5)', 2);
        ctx.strokeStyle = '#b3bcc5'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, r - 1.5, f + 1.6, f + 4.7); ctx.stroke();
        eyes(2, r * 0.25, 3); break;
      case 'boss': {
        legs(8, 8);
        // pointes dorsales
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        for (let i = 0; i < 9; i++) { const a = f + Math.PI + (i - 4) * 0.28; ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.1) * r, Math.sin(a - 0.1) * r); ctx.lineTo(Math.cos(a) * (r + 11), Math.sin(a) * (r + 11)); ctx.lineTo(Math.cos(a + 0.1) * r, Math.sin(a + 0.1) * r); ctx.fill(); }
        circle(ctx, 0, 0, r, col, 'rgba(0,0,0,.55)', 3);
        circle(ctx, -cx * 6, -cy * 6, r * 0.55, 'rgba(255,255,255,.14)');
        for (const s of [-1, 1]) {   // épaulières d'acier + cornes
          circle(ctx, px * r * 0.8 * s, py * r * 0.8 * s, 9, '#aeb7c0', '#4a525b', 2);
          const hx = cx * r * 0.8 + px * r * 0.5 * s, hy = cy * r * 0.8 + py * r * 0.5 * s;
          ctx.fillStyle = '#efe6cc'; ctx.beginPath(); ctx.moveTo(hx + px * 5 * s, hy + py * 5 * s); ctx.lineTo(hx + cx * 16 + px * 3 * s, hy + cy * 16 + py * 3 * s); ctx.lineTo(hx - px * 3 * s, hy - py * 3 * s); ctx.fill();
          circle(ctx, cx * r * 0.45 + px * 8 * s, cy * r * 0.45 + py * 8 * s, 4.2, '#ffe14d', '#b2301f', 1.5);
        }
        break; }
    }
    if (e.flash > 0) circle(ctx, 0, 0, r + 1, 'rgba(255,255,255,.5)');
    ctx.restore();

    // barre de vie (le boss a sa grande barre en haut d'écran)
    if (!e.isBoss && e.hp < e.maxHp) hpBar(ctx, e.x, e.y - r - 7, Math.max(14, r * 2), e.hp / e.maxHp, '#e0554a');
    // avertissement de piétinement
    if (e.isBoss && e.stompT < 0.7 && e.stompT > 0) {
      ctx.strokeStyle = `rgba(255,90,60,${0.4 + 0.4 * Math.sin(t * 30)})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.def.stompRadius * (1 - e.stompT / 0.7 * 0.15), 0, TAU); ctx.stroke();
    }
  }

  /* ============================== Emplacements ============================== */
  /** Plateforme d'un emplacement : verrouillé, vide (avec "+") ou sélectionné. */
  function drawSlot(ctx, pos, o) {
    ctx.save(); ctx.translate(pos.x, pos.y);
    circle(ctx, 0, 0, 24, o.locked ? 'rgba(40,30,22,.55)' : '#4a3828', '#2b1d14', 2);
    circle(ctx, 0, 0, 19, o.locked ? 'rgba(80,65,50,.5)' : '#6e5a43');
    ctx.fillStyle = '#d6a64d';
    for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; ctx.beginPath(); ctx.arc(Math.cos(a) * 21.5, Math.sin(a) * 21.5, 1.4, 0, TAU); ctx.fill(); }
    if (o.locked) {
      ctx.fillStyle = '#c9b48a'; ctx.fillRect(-5, -1, 10, 8);
      ctx.strokeStyle = '#c9b48a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -2, 4, Math.PI, 0); ctx.stroke();
    } else if (o.empty && o.hint) {
      const p = 0.6 + 0.4 * Math.sin(o.t * 4);
      ctx.strokeStyle = `rgba(246,231,200,${p})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.moveTo(0, -7); ctx.lineTo(0, 7); ctx.stroke();
    }
    if (o.selected) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(0, 0, 27, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    ctx.restore();
  }

  /* ================================ Bâtiments ================================ */
  function drawBuilding(ctx, b, fc) {
    ctx.save(); ctx.translate(b.x, b.y);
    if (b.disabled) { // ruines fumantes
      circle(ctx, 0, 0, 13, '#4d4640'); ctx.strokeStyle = '#2b2622'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(0, 3); ctx.lineTo(8, -6); ctx.moveTo(-3, 8); ctx.lineTo(4, 1); ctx.stroke();
      ctx.restore(); return;
    }
    const kick = b.recoil > 0 ? b.recoil * 20 : 0;
    if (b.type === 'canon') {
      circle(ctx, 0, 0, 14, '#b8864a', '#4a3318', 2);
      ctx.rotate(b.aim);
      ctx.fillStyle = '#3d4249'; ctx.strokeStyle = '#1b1e22'; ctx.lineWidth = 1.5;
      ctx.fillRect(-4 - kick * 0.3, -4.5, 22 - kick * 0.3, 9); ctx.strokeRect(-4 - kick * 0.3, -4.5, 22 - kick * 0.3, 9);
      ctx.fillStyle = '#e0b060'; ctx.fillRect(10 - kick * 0.3, -5.5, 3, 11);
      ctx.rotate(-b.aim);
      circle(ctx, 0, 0, 5, '#6b4a1a', '#2b1d14', 1.2);
      if (b.recoil > 0.12) circle(ctx, Math.cos(b.aim) * 24, Math.sin(b.aim) * 24, 6, 'rgba(255,200,80,.8)');
    } else if (b.type === 'huile') {
      circle(ctx, 0, 0, 14, '#8a5a2b', '#3a2310', 2);
      circle(ctx, 0, 0, 10, '#241810');
      circle(ctx, -3, -3, 3, 'rgba(255,255,255,.25)');
      ctx.strokeStyle = '#e0b060'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.stroke();
      ctx.rotate(b.aim); ctx.fillStyle = '#6b4a1a'; ctx.fillRect(2, -2.5, 15, 5); ctx.strokeStyle = '#2b1d14'; ctx.lineWidth = 1; ctx.strokeRect(2, -2.5, 15, 5);
      ctx.rotate(-b.aim);
      circle(ctx, Math.cos(b.aim) * 18, Math.sin(b.aim) * 18, 2 + Math.random(), '#ff9a2a');
    } else { // rempart : mur orienté vers l'extérieur de la forteresse
      const a = Math.atan2(b.y - fc.y, b.x - fc.x) + Math.PI / 2;
      ctx.rotate(a);
      ctx.fillStyle = '#8f8e92'; ctx.strokeStyle = '#3d3d42'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-20, -8, 40, 16, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a9a8ad';
      for (let i = 0; i < 4; i++) { ctx.fillRect(-18 + i * 10, -11, 6, 5); ctx.strokeRect(-18 + i * 10, -11, 6, 5); }
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(20, 0); ctx.stroke();
      if (b.hp < b.maxHp * 0.6) { ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-9, 8); ctx.stroke(); }
    }
    if (b.flash > 0) circle(ctx, 0, 0, 16, 'rgba(255,255,255,.4)');
    ctx.restore();
    // badge de niveau
    ctx.save(); ctx.translate(b.x + 13, b.y + 13);
    circle(ctx, 0, 0, 8, '#c98f3b', '#3a2310', 1.5);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(b.level, 0, 0.5);
    ctx.restore();
    if (b.hp < b.maxHp) hpBar(ctx, b.x, b.y - 24, 24, b.hp / b.maxHp, '#6fcf6f');
  }

  /* ================================== Butin ================================== */
  function drawDrop(ctx, d, t) {
    const y = d.y + Math.sin(t * 4 + d.bob) * 1.5;
    if (d.life < 6 && Math.floor(t * 6) % 2) return; // clignote avant de disparaître
    ctx.save(); ctx.translate(d.x, y);
    ctx.fillStyle = d.claimed ? 'rgba(255,255,255,.12)' : (d.type === 'crystal' ? 'rgba(111,227,245,.3)' : 'rgba(255,255,255,.28)');
    ctx.beginPath(); ctx.arc(0, 0, 11 + Math.sin(t * 5 + d.bob) * 1.5, 0, TAU); ctx.fill();
    if (d.type === 'crystal') {
      ctx.fillStyle = '#42d6ee'; ctx.strokeStyle = '#146f80'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 0); ctx.lineTo(0, 8); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(-2, -1); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#aab3bb'; ctx.strokeStyle = '#4a525b'; ctx.lineWidth = 1.5;
      ctx.beginPath(); for (let i = 0; i < 12; i++) { const r = i % 2 ? 5 : 8, a = i * Math.PI / 6; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.stroke(); circle(ctx, 0, 0, 2.2, '#4a525b');
    }
    ctx.restore();
  }

  /* ============================ Projectiles / nappes ============================ */
  function drawProjectile(ctx, p) {
    const lift = Math.sin(p.prog * Math.PI) * p.arc;
    if (p.arc) { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 3, 1.6, 0, 0, TAU); ctx.fill(); }
    const x = p.x, y = p.y - lift;
    switch (p.kind) {
      case 'arrow':
        ctx.strokeStyle = '#f2e6c8'; ctx.lineWidth = 1.6; ctx.beginPath();
        ctx.moveTo(x - Math.cos(p.ang) * 8, y - Math.sin(p.ang) * 8); ctx.lineTo(x, y); ctx.stroke(); break;
      case 'ball': circle(ctx, x, y, 3.8, '#2b2f35', '#9aa3ab', 1); break;
      case 'flask': circle(ctx, x, y, 3.2, '#4a2c14', '#d9a05a', 1); break;
      case 'acid': circle(ctx, x, y, 3, '#b6e04a', '#5d8a14', 1); break;
      default: circle(ctx, x, y, 3.6, '#ffb347', '#7a3a0a', 1);
    }
  }

  function drawPuddle(ctx, p, t) {
    const k = Math.min(1, p.life / 0.5);
    ctx.fillStyle = `rgba(24,16,10,${0.8 * k})`; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.75, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.12 * k})`; ctx.beginPath(); ctx.ellipse(p.x - p.r * 0.3, p.y - p.r * 0.25, p.r * 0.3, p.r * 0.15, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 5; i++) { // flammèches
      const a = i * 1.3 + p.x, rr = (0.25 + 0.5 * ((i * 0.37 + p.y) % 1)) * p.r;
      const fl = 0.5 + 0.5 * Math.sin(t * 14 + i * 2);
      ctx.fillStyle = `rgba(255,${130 + fl * 90},40,${0.85 * k})`;
      ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr * 0.75 - 2, 2 + fl * 2.5, 0, TAU); ctx.fill();
    }
  }

  /* ================================== Effets ================================== */
  function drawFx(ctx, f) {
    const k = Math.max(0, f.life / f.max);
    if (f.t === 'puff') { ctx.fillStyle = f.color; ctx.globalAlpha = 0.6 * k; ctx.beginPath(); ctx.arc(f.x, f.y, f.size * (1.6 - k * 0.6), 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    else if (f.t === 'spark') { ctx.fillStyle = f.color; ctx.globalAlpha = k; ctx.fillRect(f.x, f.y, f.size, f.size); ctx.globalAlpha = 1; }
    else if (f.t === 'ring') { ctx.strokeStyle = f.color; ctx.globalAlpha = k; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, f.size * (1 - k * 0.6), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  }

  function drawFloat(ctx, f) {
    const k = f.life / f.max;
    ctx.globalAlpha = Math.min(1, k * 2);
    ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }

  WF.Sprites = { drawTroop, drawEnemy, drawSlot, drawBuilding, drawDrop, drawProjectile, drawPuddle, drawFx, drawFloat };
})(window.WF = window.WF || {});