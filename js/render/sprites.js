/**
 * sprites.js — Dessin procédural des troupes, monstres,
 * bâtiments, butins, projectiles et effets. Aucune image externe.
 */
(function (WF) {
  'use strict';

  const TAU = Math.PI * 2;

  // SPRITES DU BOMBARDIER

  // Configuration des apparences selon le niveau.
  // Pour ajouter une nouvelle apparence, il suffit d'ajouter une entrée dans ce tableau.

  const BOMBER_SPRITES = [

    { minLevel: 1,  file: 'visuels/bombeur-1-6.svg' },
    { minLevel: 7,  file: 'visuels/bombeur-7-12.svg' },
    { minLevel: 13, file: 'visuels/bombeur-13-18.svg' },
    { minLevel: 19, file: 'visuels/bombeur-19-24.svg' },
    { minLevel: 25, file: 'visuels/bombeur-25-30.svg' }

  ];

  // Taille du Bombardier dans le jeu
  const BOMBER_DRAW_WIDTH = 28;
  const BOMBER_DRAW_HEIGHT = 30;

  // Chargement des images une seule fois
  for (const sprite of BOMBER_SPRITES) {

    sprite.image = new Image();

    sprite.image.src = sprite.file;

    // Message d'erreur si le fichier est introuvable
    sprite.image.onerror = () => {
      console.error(
        `Impossible de charger le Bombardier : ${sprite.file}`
      );
    };
  }

  // Récupérer l'apparence correspondant au niveau
  function getBomberSprite(level) {

    // Première apparence par défaut
    let selected = BOMBER_SPRITES[0];

    // Parcourir les apparences disponibles
    for (const sprite of BOMBER_SPRITES) {

      if (level >= sprite.minLevel) {
        selected = sprite;
      }

    }

    return selected.image;
  }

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

    // Bombardier : dessin aérien indépendant
    if (t.type === 'bombardier') {
      drawBomber(ctx, t);
      return;
    }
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
    } 
    else if (t.type === 'arbaletier') {
      const P = TROOP_TIERS.arbaletier[tier];
      circle(ctx, 0, 0, 5.8, P.body, P.bodyStroke, 1.2);                                                    // corps
      polyline(ctx, [[2, 0], [12, 0]], '#5a3a1c', 1.8);                                                     // fût
      ctx.lineJoin = 'miter';
      polyline(ctx, [[8.22, 6], [10.16, 0], [8.22, -6]], P.bow, 1.8);                                       // arc
      if (P.cape) polygon(ctx, [[-1.64, 2.63], [-9.39, 5.5], [-9.39, -4.88], [-1.64, -2.25]], P.cape);      // cape
      circle(ctx, 0.5, -0.13, 3.6, P.head, P.headStroke, 1);                                                // tête
      if (t.atk > 0) circle(ctx, 13, 0, 1.8, '#fff3c4');                                                    // éclat du tir
    } 
    else {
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

  // =====================================
  // DESSIN DU BOMBARDIER
  // =====================================

  function drawBomber(ctx, troop) {
    const cfg = WF.Balance.troops.bombardier;

    // =====================================
    // PARTICULES BLANCHES DU RÉACTEUR
    // =====================================

    // Elles sont dessinées en coordonnées du monde,
    // indépendamment de l'orientation du Bombardier.

    if (troop.smokeParticles?.length) {

      const cfg = WF.Balance.troops.bombardier;

      ctx.save();

      for (const p of troop.smokeParticles) {

        // Progression de disparition
        const alpha = Math.max(
          0,
          p.life / p.maxLife
        );

        // Fumée blanche et transparente
        ctx.fillStyle = `rgba(245,245,240,${alpha * cfg.smokeAlpha})`;

        ctx.beginPath();
        ctx.arc(
          p.x,
          p.y - cfg.flyHeight,
          p.size,
          0,
          Math.PI * 2
        );

        ctx.fill();
      }

      ctx.restore();
    }



    // =====================================
    // PARTICULES DES AILES
    // =====================================

    // Dessin en coordonnées du monde.
    // Les particules ne suivent pas directement le déplacement du Bombardier.

    if (troop.wingParticles?.length) {
      const cfg = WF.Balance.troops.bombardier;
      ctx.save();
      for (const p of troop.wingParticles) {
        const alpha = Math.max(
          30,
          p.life / p.maxLife
        );
        ctx.fillStyle =
          `rgba(235,245,255,${alpha * cfg.wingParticleAlpha})`;
        ctx.beginPath();
        ctx.arc(
          p.x,
          p.y - cfg.flyHeight,
          p.size,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
    }



    ctx.save();

    // Position du bombardier
    ctx.translate(troop.x, troop.y);

    // Ombre au sol
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ctx.beginPath();
    ctx.ellipse(0, 5, 12, 6, 0, 0, TAU);
    ctx.fill();

    // Hauteur visuelle du vol
    const height = troop.flying
      ? cfg.flyHeight
      : 0;

    ctx.translate(
      0,
      -height + Math.sin(troop.anim * 5) * 1.5
    );

    // Orientation
    ctx.rotate(troop.face || 0);

    


    // =====================================
    // SPRITE SVG
    // =====================================

    // Sélectionner le bon modèle
    const img = getBomberSprite(troop.level);

    // Dessiner uniquement lorsque l'image est chargée
    if (
      img.complete &&
      img.naturalWidth > 0
    ) {

      ctx.drawImage(
        img,

        // Position du Bombardier
        -BOMBER_DRAW_WIDTH / 2,
        -BOMBER_DRAW_HEIGHT / 2,

        // Dimensions
        BOMBER_DRAW_WIDTH,
        BOMBER_DRAW_HEIGHT
      );
    }

    ctx.restore();

    // Barre de vie
    if (troop.hp < troop.maxHp) {
      hpBar(
        ctx,
        troop.x,
        troop.y - cfg.flyHeight - 18,
        24,
        troop.hp / troop.maxHp,
        '#6fcf6f'
      );
    }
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
  // Visuels dessinés d'après les SVG par palier (1-6, 7-12, 13-18, 19-24, 25-30) : rempart, canon,
  // mortier, lance-huile. Même principe que les troupes : le palier se déduit du niveau du bâtiment.
  //
  // ÉCHELLE : sur tous les SVG de bâtiments, 88 px SVG = 40 unités de jeu. On dessine donc
  // directement en coordonnées SVG, après `svgSpace()` qui met à l'échelle et place le
  // point d'ancrage du SVG (centre du bâtiment) sur l'origine. Les épaisseurs de trait
  // (4.4, 3.3, 2.2...) sont celles du SVG.
  //
  // POUR MODIFIER UN VISUEL : change les couleurs / positions dans les tableaux
  // *_TIERS ci-dessous (une entrée par palier, dans l'ordre 1-6 -> 25-30).
  // POUR AJOUTER UN BÂTIMENT : ajoute un tableau de paliers + une fonction draw<Nom>,
  // puis une branche dans drawBuilding().
  const BUILDING_SCALE = 40 / 88;
  /** Ratio PV / PV max en dessous duquel le rempart s'affiche abîmé (fissuré). */
  const DAMAGED_RATIO = 0.6;
  /** Palier visuel (0..4) d'après le niveau du bâtiment. */
  const buildingTier = (b) => Math.min(4, Math.max(0, Math.floor(((b.level || 1) - 1) / 6)));
  /** Passe en coordonnées SVG : (ax, ay) = point du SVG qui tombe sur l'origine. */
  const svgSpace = (ctx, ax, ay) => { ctx.scale(BUILDING_SCALE, BUILDING_SCALE); ctx.translate(-ax, -ay); };
  /** Capsule (rectangle à bouts ronds) : x, y = coin haut-gauche, en unités SVG. */
  const capsule = (ctx, x, y, w, h) => {
    const r = h / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y);
    ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(x + r, y + h);
    ctx.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();
  };
  /** Disque rempli + contour optionnel (unités SVG). */
  const disc = (ctx, x, y, r, fill, stroke, lw) => { circle(ctx, x, y, r, fill, stroke, lw); };

  /* --------------------------------- Rempart --------------------------------- */
  // wall/edge = couleur du mur / du contour, merlon = créneaux, roundBottom = angles du bas
  // arrondis, bars = abscisses (SVG) des barres dorées verticales, barColor = leur couleur.
  const REMPART_TIERS = [
    /* 1-6   */ { wall: '#8A7050', edge: '#49301A', merlon: '#6B4A1A', roundBottom: false, bars: [] },
    /* 7-12  */ { wall: '#8F8E92', edge: '#3D3D42', merlon: '#A9A8AD', roundBottom: false, bars: [] },
    /* 13-18 */ { wall: '#8F8E92', edge: '#3D3D42', merlon: '#A9A8AD', roundBottom: true, bars: [64.45], barColor: '#C9823E' },
    /* 19-24 */ { wall: '#8F8E92', edge: '#3D3D42', merlon: '#A9A8AD', roundBottom: true, bars: [64.45, 42.45], barColor: '#F0C060' },
    /* 25-30 */ { wall: '#D9D4C6', edge: '#3D3D42', merlon: '#D9D4C6', roundBottom: true, bars: [64.45, 42.45, 20.45], barColor: '#F0C060' },
  ];
  const REMPART_MERLONS_X = [6.6, 28.6, 50.6, 72.6]; // x des 4 créneaux (13.2 x 11)

  function wallPath(ctx, roundBottom) { // silhouette du mur (unités SVG)
    ctx.beginPath(); ctx.moveTo(8.8, 8.8); ctx.lineTo(83.6, 8.8);
    ctx.bezierCurveTo(87.252, 8.8, 90.2, 11.748, 90.2, 15.4); ctx.lineTo(90.2, 37.4);
    if (roundBottom) ctx.bezierCurveTo(90.2, 41.052, 87.252, 44, 83.6, 44); else ctx.bezierCurveTo(90.2, 44, 90.2, 44, 83.6, 44);
    ctx.lineTo(8.8, 44);
    if (roundBottom) ctx.bezierCurveTo(5.148, 44, 2.2, 41.052, 2.2, 37.4); else ctx.bezierCurveTo(2.2, 44, 2.2, 44, 2.2, 37.4);
    ctx.lineTo(2.2, 15.4); ctx.bezierCurveTo(2.2, 11.748, 5.148, 8.8, 8.8, 8.8); ctx.closePath();
  }

  /** Mur orienté vers l'extérieur de la forteresse ; fissuré quand il est abîmé. */
  function drawRempart(ctx, b, fc) {
    const P = REMPART_TIERS[buildingTier(b)];
    ctx.rotate(Math.atan2(b.y - fc.y, b.x - fc.x) + Math.PI / 2);
    svgSpace(ctx, 46.2, 26.4);
    wallPath(ctx, P.roundBottom); ctx.fillStyle = P.wall; ctx.fill();                       // mur
    ctx.fillStyle = P.barColor || '#F0C060';
    for (const x of P.bars) ctx.fillRect(x, 7.18, 7, 39);                                   // barres dorées
    if (b.hp < b.maxHp * DAMAGED_RATIO) {                                                   // fissure
      polyline(ctx, [[41.73, 46.35], [41.86, 32.09], [53.17, 23.83], [54.68, 12.8]], 'rgba(0,0,0,.5)', 2.2);
    }
    wallPath(ctx, false); ctx.strokeStyle = P.edge; ctx.lineWidth = 4.4; ctx.stroke();      // contour
    for (const x of REMPART_MERLONS_X) {                                                    // créneaux
      ctx.fillStyle = P.merlon; ctx.fillRect(x, 2.2, 13.2, 11);
      ctx.strokeStyle = P.edge; ctx.lineWidth = 4.4; ctx.strokeRect(x, 2.2, 13.2, 11);
    }
    polyline(ctx, [[2.2, 26.4], [90.2, 26.4]], 'rgba(0,0,0,.25)', 2.2);                     // joint
  }

  /* ----------------------------------- Canon ----------------------------------- */
  // base/baseEdge = plateau rond, hub = disque central, barrel = silhouette du tube
  // (flat = début du fût plat, tip = pointe arrière, end = bouche), bars = bagues dorées
  // [{ x, color }] (abscisse SVG, couleur). Le tube pointe vers +x puis tourne avec b.aim.
  const BARREL_SHORT = { flat: 25.6255, tip: 21.6875, end: 72.6875 };   // palier 1-6
  const BARREL_LONG = { flat: 11.79, tip: 6.69374, end: 72.6937 };      // paliers 7-30
  const CANON_TIERS = [
    /* 1-6   */ { base: '#B8864A', baseEdge: '#4A3318', hub: '#6B4A1A', barrel: BARREL_SHORT, bars: [{ x: 55, color: '#B87333' }] },
    /* 7-12  */ { base: '#B8864A', baseEdge: '#4A3318', hub: '#6B4A1A', barrel: BARREL_LONG, bars: [{ x: 55, color: '#E0B060' }] },
    /* 13-18 */ { base: '#F0C080', baseEdge: '#B87333', hub: '#6B4A1A', barrel: BARREL_LONG, bars: [{ x: 55, color: '#E0B060' }] },
    /* 19-24 */ { base: '#F0C060', baseEdge: '#C9973F', hub: '#6B4A1A', barrel: BARREL_LONG, bars: [{ x: 55, color: '#F0C060' }] },
    /* 25-30 */ { base: '#F0C060', baseEdge: '#C9973F', hub: '#C9973F', barrel: BARREL_LONG, bars: [{ x: 57, color: '#F0C060' }, { x: 45, color: '#F0C060' }] },
  ];

  /** Canon : plateau + hub fixes, tube orienté vers la cible qui recule au tir. */
  function drawCanon(ctx, b, kick) {
    const P = CANON_TIERS[buildingTier(b)], br = P.barrel;
    svgSpace(ctx, 33, 33);
    disc(ctx, 33, 33, 30.8, P.base, P.baseEdge, 4.4);                                       // plateau
    disc(ctx, 33.15, 32.5, 18.5, P.hub, '#2B1D14', 2.64);                                   // hub
    ctx.translate(33, 33); ctx.rotate(b.aim); ctx.translate(-33 - kick * 0.3 / BUILDING_SCALE, -33); // recul (en unités de jeu)
    ctx.beginPath(); ctx.moveTo(br.flat, 23); ctx.lineTo(br.end, 23); ctx.lineTo(br.end, 43);
    ctx.lineTo(br.flat, 43); ctx.lineTo(br.tip, 33); ctx.closePath();                       // tube
    ctx.fillStyle = '#3D4249'; ctx.fill(); ctx.strokeStyle = '#1B1E22'; ctx.lineWidth = 3.3; ctx.lineJoin = 'miter'; ctx.stroke();
    for (const bar of P.bars) { ctx.fillStyle = bar.color; ctx.fillRect(bar.x, 20.9, 6.6, 24.2); } // bagues
  }

  
/* ---------------------------------- Mortier ---------------------------------- */
// Designs actualisés depuis les 5 SVG (66 x 75).
// Tube vers le haut, sans rotation.
// Les chemins SVG sont conservés dans leurs variables respectives.
//
// cy        = centre du plateau
// base      = plateau rond
// arms      = supports latéraux
// tube      = fût
// muzzle    = bouche du tube
// light     = reflet
// bands     = bagues décoratives
// wheelsBehind / wheels = roues
// hub       = moyeu optionnel

const MORTIER_KICK = 0.8; // Conservé pour l'animation de recul.

const M_ARMS_L = 'M12.1429 33.7273L14.4286 32.4773H20L19 38.5884L17.5 39.6995V52.4773H11V36.2273L12.1429 33.7273Z';

const M_ARMS_R = 'M53.8571 33.7273L51.5714 32.4773H46L47 38.5884L48.5 39.6995V52.4773H55V36.2273L53.8571 33.7273Z';

const M_TUBE = 'M23.2 49.4209L19.2 39.7045L21.7 27.2045L23.2 4.20447L43.2 4.20447L44.2 27.2045L46.7 39.7045L43.2 49.4209L33.2 53.2045L23.2 49.4209Z';

const M_BAND_A = 'M46 28.6918C46 31.0586 40.1797 32.9773 33 32.9773C25.8203 32.9773 20 31.0586 20 28.6918C20 26.325 25.8203 30.5964 33 30.5964C40.1797 30.5964 46 26.325 46 28.6918Z';

const M_BAND_B1 = 'M48 37.6918C48 40.0586 41.2843 41.9773 33 41.9773C24.7157 41.9773 18 40.0586 18 37.6918C18 35.325 24.7157 39.5964 33 39.5964C41.2843 39.5964 48 35.325 48 37.6918Z';

const M_BAND_B2 = 'M47 37.7276C47 40.2128 40.732 42.2276 33 42.2276C25.268 42.2276 19 40.2128 19 37.7276C19 35.2423 25.268 39.7275 33 39.7275C40.732 39.7275 47 35.2423 47 37.7276Z';

const M_LIGHT_1 = 'M25.7338 11.1956C25.7735 10.6044 26.3157 10.1772 26.8998 10.2769L28.8816 10.6151C29.3871 10.7014 29.7455 11.1562 29.7111 11.6679L28.6662 27.2133C28.6264 27.8045 28.0843 28.2317 27.5002 28.132L25.5184 27.7938C25.0128 27.7075 24.6545 27.2527 24.6889 26.741L25.7338 11.1956Z';

const M_LIGHT_2 = 'M25.7343 11.1884C25.7738 10.5998 26.3117 10.1732 26.8939 10.2686L28.8765 10.5938C29.3851 10.6772 29.747 11.1334 29.7124 11.6476L28.7431 26.0691C28.7035 26.6577 28.1657 27.0843 27.5835 26.9889L25.6009 26.6637C25.0923 26.5803 24.7304 26.1241 24.7649 25.6099L25.7343 11.1884Z';


/* ------------------------------ Modèle de base ------------------------------ */

const M_SMALL = {
  cy: 41.5045,

  armsL: M_ARMS_L,
  armsR: M_ARMS_R,

  tube: M_TUBE,

  muzzle: {
    cx: 33.2,
    cy: 4.65,
    rx: 11,
    ry: 3
  },

  // Roue dessinée derrière les autres éléments.
  wheelsBehind: [
    { x: 35.2, y: 60.2045, r: 5.5 }
  ],

  wheels: [
    { x: 24.2, y: 60.2045, r: 5.5 },
    { x: 30.2, y: 53.2045, r: 5.5 },
    { x: 50.2, y: 53.2045, r: 5.5 }
  ]
};


/* ------------------------------ Paliers 1 à 30 ------------------------------ */

const MORTIER_TIERS = [

  /* ================================ 1 - 6 ================================ */
  {
    ...M_SMALL,

    base: '#8A5A2B',
    baseEdge: '#3A2310',

    arms: '#3A2310',

    tubeFill: '#3D3D42',
    tubeEdge: '#444849',

    muzzleEdge: '#444849',

    light: '#D9D9D9',
    lightPath: M_LIGHT_1,

    bands: null
  },


  /* ================================ 7 - 12 =============================== */
  {
    ...M_SMALL,

    base: '#8A5A2B',
    baseEdge: '#3A2310',

    arms: '#3A2310',

    tubeFill: '#3D3D42',
    tubeEdge: '#444849',

    muzzleEdge: '#444849',

    light: '#D9D9D9',
    lightPath: M_LIGHT_2,

    bands: {
      color: '#B87333',
      paths: [
        M_BAND_A,
        M_BAND_B1
      ]
    }
  },


  /* ================================ 13 - 18 ============================== */
  {
    ...M_SMALL,

    base: '#F0C080',
    baseEdge: '#3A2310',

    arms: '#3D3D42',

    tubeFill: '#B87333',
    tubeEdge: '#4A3A2A',

    muzzleEdge: '#4A3A2A',

    light: '#F0C080',
    lightPath: M_LIGHT_2,

    bands: {
      color: '#4A3A2A',
      paths: [
        M_BAND_A,
        M_BAND_B2
      ]
    }
  },


  
  /* ================================ 19 - 24 ============================== */
  {
    ...M_SMALL,

    cy: 41.5045,

    base: '#C9973F',
    baseEdge: '#3A2310',

    arms: '#3D3D42',

    tubeFill: '#3D4249',
    tubeEdge: '#1B1F26',

    muzzleEdge: '#1B1F26',

    light: '#D9D9D9',

    lightPath: 'M25.7356 11.1689C25.7747 10.5874 26.3008 10.1623 26.8775 10.2464L28.8626 10.5355C29.3794 10.6108 29.7512 11.0711 29.7162 11.5922L28.9544 22.9248C28.9154 23.5063 28.3893 23.9313 27.8125 23.8472L25.8275 23.5581C25.3107 23.4828 24.9388 23.0225 24.9739 22.5015L25.7356 11.1689Z',

    bands: {
      color: '#F0C060',
      paths: [
        'M46 23.5632L46.5 27.6016L40 30.4861L32.5 31.6397L26 30.4861L19.5 28.1783L20.0579 23.4176L26 25.8708L32.5 27.0247L39.5 25.8708L46 23.5632Z',
        'M47.4236 33.3316L47.972 37.3691L40.7672 40.2654L32.4568 41.4325L25.2574 40.2906L18.0595 37.9945L18.684 33.2326L25.2636 35.6753L32.463 36.8174L40.2195 35.651L47.4236 33.3316Z'
      ]
    },

    wheelsBehind: [
      { x: 35.2, y: 60.2043, r: 5.5 }
    ],

    wheels: [
      { x: 30.2, y: 53.2043, r: 5.5 },
      { x: 24.2, y: 60.2043, r: 5.5 },
      { x: 50.2, y: 53.2043, r: 5.5 }
    ]
  },


  /* ================================ 25 - 30 ============================== */
  {
    cy: 40.7614,

    base: '#C9973F',
    baseEdge: '#49301A',

    arms: '#3D3D42',

    armsL: 'M9.14286 32.9841L11.4286 31.7341H17L16 37.8452L14.5 38.9564V51.7341H8V35.4841L9.14286 32.9841Z',

    armsR: 'M56.8571 32.9841L54.5714 31.7341H49L50 37.8452L51.5 38.9564V51.7341H58V35.4841L56.8571 32.9841Z',

    tube: 'M20.6813 49.4207L15.6339 39.7043L18.7886 27.2043L20.6813 4.20435L45.9182 4.20435L47.1801 27.2043L50.3347 39.7043L45.9182 49.4207L33.2998 53.2043L20.6813 49.4207Z',

    tubeFill: '#3D4249',
    tubeEdge: '#1B1F26',

    muzzle: {
      cx: 33.2998,
      cy: 4.6499,
      rx: 13.8803,
      ry: 3
    },

    muzzleEdge: '#1B1F26',

    light: '#D9D9D9',

    lightPath: 'M23.8824 11.1501C23.9312 10.5757 24.4553 10.1461 25.0269 10.2121L28.0499 10.5611C28.5737 10.6215 28.9472 11.079 28.9026 11.6055L27.941 22.943C27.8923 23.5174 27.3681 23.947 26.7965 23.881L23.7736 23.5321C23.2497 23.4716 22.8762 23.0141 22.9208 22.4876L23.8824 11.1501Z',

    bands: {
      color: '#F0C060',
      paths: [
        'M49.4514 23.563L50.0824 27.6013L41.8804 30.4859L32.4165 31.6394L24.2145 30.4859L16.0125 28.1781L16.7164 23.4173L24.2145 25.8706L32.4165 27.0244L41.2494 25.8706L49.4514 23.563Z',
        'M51.2478 33.3316L51.9398 37.3691L42.8484 40.2654L32.362 41.4325L23.2774 40.2906L14.1949 37.9945L14.9828 33.2326L23.2853 35.6753L32.3699 36.8174L42.1573 35.651L51.2478 33.3316Z'
      ]
    },

    wheelsBehind: [],

    wheels: [
      {
        x: 28.3,
        y: 57.4614,
        r: 8,
        hub: {
          x: 25.5,
          y: 54.9812,
          r: 3.5,
          fill: '#3D3D42'
        }
      },
      {
        x: 47.25,
        y: 53.4812,
        r: 8,
        hub: {
          x: 44.5,
          y: 50.9812,
          r: 3.5,
          fill: '#3D3D42'
        }
      }
    ]
  }

];


/* ------------------------------- SVG PATH ---------------------------------- */

/**
 * Trace un chemin SVG (commandes M L H V C Z en absolu).
 * Le découpage est mis en cache.
 *
 * Fonction conservée pour ne pas modifier le rendu ni les animations.
 */

const PATH_CACHE = {};

function svgPath(ctx, d) {
  let cmds = PATH_CACHE[d];

  if (!cmds) {
    cmds = PATH_CACHE[d] = [];

    const tk = d.match(/[MLHVCZ]|-?\d*\.?\d+/g);

    let i = 0;
    let x = 0;
    let y = 0;
    let cmd = '';

    const num = () => parseFloat(tk[i++]);

    while (i < tk.length) {

      if (/[A-Z]/.test(tk[i])) {
        cmd = tk[i++];
      }

      if (cmd === 'M') {
        x = num();
        y = num();

        cmds.push(['moveTo', x, y]);

        cmd = 'L';

      } else if (cmd === 'L') {
        x = num();
        y = num();

        cmds.push(['lineTo', x, y]);

      } else if (cmd === 'H') {
        x = num();

        cmds.push(['lineTo', x, y]);

      } else if (cmd === 'V') {
        y = num();

        cmds.push(['lineTo', x, y]);

      } else if (cmd === 'C') {
        const a = [
          num(), num(),
          num(), num(),
          num(), num()
        ];

        x = a[4];
        y = a[5];

        cmds.push(['bezierCurveTo', ...a]);

      } else if (cmd === 'Z') {
        cmds.push(['closePath']);
      }
    }
  }

  ctx.beginPath();

  for (const c of cmds) {
    ctx[c[0]](...c.slice(1));
  }
}

  const fillPath = (ctx, d, fill) => { svgPath(ctx, d); ctx.fillStyle = fill; ctx.fill(); };

  /** Mortier : plateau, supports et roues fixes ; le tube (avec bagues et reflet) recule au tir. */
  function drawMortier(ctx, b, kick) {
    const P = MORTIER_TIERS[buildingTier(b)];
    svgSpace(ctx, 33, P.cy);
    disc(ctx, 33, P.cy, 30.8, P.base, P.baseEdge, 4.4);                                     // plateau
    for (const w of P.wheelsBehind) disc(ctx, w.x, w.y, w.r, '#000');                       // roue cachée par le tube
    fillPath(ctx, P.armsL, P.arms); fillPath(ctx, P.armsR, P.arms);                         // supports
    ctx.save(); ctx.translate(0, kick * MORTIER_KICK / BUILDING_SCALE);                     // recul (unités de jeu -> SVG)
    svgPath(ctx, P.tube); ctx.fillStyle = P.tubeFill; ctx.fill();                           // tube
    ctx.strokeStyle = P.tubeEdge; ctx.lineWidth = 3.3; ctx.lineJoin = 'miter'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(P.muzzle.cx, P.muzzle.cy, P.muzzle.rx, P.muzzle.ry, 0, 0, TAU); // bouche
    ctx.fillStyle = '#000'; ctx.fill(); ctx.strokeStyle = P.muzzleEdge; ctx.stroke();
    fillPath(ctx, P.lightPath, P.light);                                                    // reflet
    if (P.bands) for (const d of P.bands.paths) fillPath(ctx, d, P.bands.color);            // bagues de cuivre
    ctx.restore();
    for (const w of P.wheels) {                                                             // roues
      disc(ctx, w.x, w.y, w.r, '#000');
      if (w.hub) disc(ctx, w.hub.x, w.hub.y, w.hub.r, w.hub.fill);
    }
  }

  /* -------------------------------- Lance-huile -------------------------------- */
  // base/baseEdge = plateau, ring/ringEdge = cuve (r = rayon, cx = centre x SVG),
  // nozzles = buses [{ y, x0, x1 }] (capsules de 11 de haut), nozzleFill/nozzleEdge = leurs
  // couleurs, tip = couleur du bout (braise), tips = positions [x, y] SVG de ces bouts.
  const HUILE_TIERS = [
    /* 1-6   */ { base: '#8A5A2B', baseEdge: '#3A2310', ring: { cx: 33, r: 22, edge: '#B87333' },
      nozzles: [{ x: 37.9, y: 28, w: 35 }], nozzleFill: '#6B4A1A', nozzleEdge: '#2B1D14', tip: '#FF9A2A', tips: [[72.6, 33]] },
    /* 7-12  */ { base: '#F0C080', baseEdge: '#3A2310', ring: { cx: 33, r: 22, edge: '#B87333' },
      nozzles: [{ x: 37.9, y: 28, w: 36 }], nozzleFill: '#F0C080', nozzleEdge: '#B87333', tip: '#FF9A2A', tips: [[72.6, 33]] },
    /* 13-18 */ { base: '#8A5A2B', baseEdge: '#3A2310', ring: { cx: 32.9, r: 26, edge: '#F0C080' },
      nozzles: [{ x: 37.9, y: 27, w: 36 }], nozzleFill: '#F0C080', nozzleEdge: '#B87333', tip: '#FF9A2A', tips: [[72.6, 33]] },
    /* 19-24 */ { base: '#8A5A2B', baseEdge: '#3A2310', ring: { cx: 32.9, r: 26, edge: '#E0B060' },
      nozzles: [{ x: 37.9, y: 28, w: 36 }], nozzleFill: '#F0C060', nozzleEdge: '#C9973F', tip: '#FF9A2A', tips: [[72.6, 33]] },
    /* 25-30 */ { base: '#8A5A2B', baseEdge: '#3A2310', ring: { cx: 32.9, r: 26, edge: '#E0B060' },
      nozzles: [{ x: 38.65, y: 18, w: 36 }, { x: 38.65, y: 37, w: 36 }], nozzleFill: '#F0C060', nozzleEdge: '#C9973F', tip: '#2AF8FF', tips: [[74.1, 23.5], [73.85, 42.5]] },
  ];

  /** Lance-huile : cuve fixe, bec(s) orienté(s) vers la cible, braise qui vacille au bout. */
  function drawHuile(ctx, b) {
    const P = HUILE_TIERS[buildingTier(b)];
    svgSpace(ctx, 33, 33);
    disc(ctx, 33, 33, 30.8, P.base, P.baseEdge, 4.4);                                       // plateau
    disc(ctx, P.ring.cx, 33, P.ring.r, '#241810', P.ring.edge, 4.4);                        // cuve
    disc(ctx, 26.4, 26.4, 6.6, 'rgba(255,255,255,.25)');                                    // reflet
    ctx.translate(33, 33); ctx.rotate(b.aim); ctx.translate(-33, -33);
    for (const n of P.nozzles) {                                                            // becs
      capsule(ctx, n.x, n.y, n.w, 11); ctx.fillStyle = P.nozzleFill; ctx.fill();
      ctx.strokeStyle = P.nozzleEdge; ctx.lineWidth = 2.2; ctx.stroke();
    }
    for (const [x, y] of P.tips) disc(ctx, x, y, 5.5 * (0.8 + Math.random() * 0.4), P.tip); // braise
  }

  function drawBuilding(ctx, b, fc) {
    ctx.save();
    ctx.translate(b.x, b.y);
    if (b.disabled) { // ruines fumantes
      const emberColor = '#ff9e2c';

      // Plateau sombre
      circle(ctx, 0, 0, 22, '#4a443e');
      ctx.strokeStyle = '#2b2622';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Fissures et tache sombre
      ctx.fillStyle = '#2b2622';
      ctx.beginPath();
      ctx.arc(-9, -9, 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineCap = 'butt';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(2, -16); ctx.lineTo(15, -7);
      ctx.moveTo(-14, 1); ctx.lineTo(-1, -4); ctx.lineTo(14, -1);
      ctx.moveTo(-1, -4); ctx.lineTo(-6, 11);
      ctx.stroke();

      // 3 braises en forme de goutte qui vacillent
      const embers = [
        { x: -13, y: -2, scale: 1 },
        { x: 13,  y: -3, scale: 1 },
        { x: 2,   y: 13, scale: 1.05 }
      ];

      const drawEmberDrop = (x, y, s) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        ctx.fillStyle = emberColor;
        ctx.beginPath();
        ctx.moveTo(0, -6.5);
        ctx.bezierCurveTo(4.5, -1, 5.2, 4.2, 0, 5.5);
        ctx.bezierCurveTo(-5.2, 4.2, -4.5, -1, 0, -6.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };

      // particules de feu
      const t = performance.now() * 0.001;
      const speed = 3.2;
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        const phase = t * speed + i * 2.1;
        const flicker =
          1 +
          Math.sin(phase) * 0.12 +
          Math.sin(phase * 2.3 + 0.7) * 0.06;
        drawEmberDrop(e.x, e.y, e.scale * flicker);
      }

      ctx.restore();
      return;
    }
    const kick = b.recoil > 0 ? b.recoil * 20 : 0;
    ctx.save();

    if (b.type === 'canon') {
      drawCanon(ctx, b, kick);
      ctx.restore(); ctx.save();
      if (b.recoil > 0.12) circle(ctx, Math.cos(b.aim) * 24, Math.sin(b.aim) * 24, 6, 'rgba(255,200,80,.8)'); // flamme de bouche
    } else if (b.type === 'mortier') {
      drawMortier(ctx, b, kick);
      ctx.restore(); ctx.save();
      if (b.recoil > 0.12) circle(ctx, 0, -(b.def.muzzleOffset || 17), 7, 'rgba(255,200,80,.8)'); // flamme de bouche
    } else if (b.type === 'huile') drawHuile(ctx, b);
    else drawRempart(ctx, b, fc);
    ctx.restore();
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
    // `visual` remplace l'apparence sans changer le type économique (ex. Hardcore : cristal rouge)
    const look = d.visual || d.type;
    const y = d.y + Math.sin(t * 4 + d.bob) * 1.5;
    if (d.life < 6 && Math.floor(t * 6) % 2) return; // clignote avant de disparaître
    ctx.save(); ctx.translate(d.x, y);
    ctx.fillStyle = d.claimed
      ? 'rgba(255,255,255,.12)'
      : look === 'redCrystal'
        ? 'rgba(230,69,69,.3)'
        : look === 'crystal'
          ? 'rgba(111,227,245,.3)'
          : 'rgba(255,255,255,.28)';
    ctx.beginPath(); ctx.arc(0, 0, 11 + Math.sin(t * 5 + d.bob) * 1.5, 0, TAU); ctx.fill();
    if (
      look === 'crystal' ||
      look === 'redCrystal'
    ) {
      // Cristaux selon le mode
      const red = look === 'redCrystal';

      ctx.fillStyle = red
        ? '#e64545'
        : '#42d6ee';

      ctx.strokeStyle = red
        ? '#7a1717'
        : '#146f80'; 
      ctx.lineWidth = 1.5;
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
      case 'mortar': { // obus en cloche : plus gros au sommet de la trajectoire, zone d'impact au sol
        if (p.marker) {
          ctx.save(); ctx.fillStyle = `rgba(255,90,60,${0.05 + 0.1 * p.prog})`;
          ctx.strokeStyle = `rgba(255,120,70,${0.25 + 0.4 * p.prog})`; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
          ctx.beginPath(); ctx.arc(p.tx, p.ty, p.splash, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
        }
        const s = 1 + 0.5 * Math.sin(p.prog * Math.PI);
        circle(ctx, x, y, 4.6 * s, '#2b2f35', '#9aa3ab', 1.2);
        circle(ctx, x - 1.4 * s, y - 1.4 * s, 1.3 * s, 'rgba(255,255,255,.35)');           // reflet
        circle(ctx, x + Math.cos(p.ang + Math.PI) * 4.5, y + Math.sin(p.ang + Math.PI) * 4.5 - 2, 1.4, '#ffb347'); // mèche
        break; }
      case 'flask': circle(ctx, x, y, 3.2, '#4a2c14', '#d9a05a', 1); break;
      case 'acid': circle(ctx, x, y, 3, '#b6e04a', '#5d8a14', 1); break;
      case 'bomber-bomb': {
        circle(
          ctx,
          x,
          y,
          p.radius || 5,
          '#30363b',
          '#c9973f',
          1.5
        );

        // Reflet
        circle(
          ctx,
          x - 1.5,
          y - 1.5,
          1.5,
          '#d9d4c6'
        );

        // Petite mèche lumineuse
        circle(
          ctx,
          x,
          y + 4,
          1.5,
          '#ffb347'
        );
        break;
      }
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
    ctx.save();

    // Déplacer l'origine au niveau du texte
    ctx.translate(f.x, f.y);

    // Seuls les textes possédant une rotation non nulle sont inclinés.
    if (
      Number.isFinite(f.rotation) &&
      f.rotation !== 0
    ) {
      ctx.rotate(f.rotation);
    }

    // Disparition progressive
    ctx.globalAlpha = Math.min(1, k * 2);

    // Taille personnalisée
    ctx.font = `bold ${f.size || 12}px system-ui, sans-serif`;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Contour sombre
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,.7)';
    ctx.strokeText(f.text, 0, 0);

    // Texte coloré
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, 0, 0);

    ctx.restore();
  }

  WF.Sprites = { drawTroop, drawEnemy, drawSlot, drawBuilding, drawDrop, drawProjectile, drawPuddle, drawFx, drawFloat };
})(window.WF = window.WF || {});