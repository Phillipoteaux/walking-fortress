/**
 * fortress-draw.js — Dessin de la forteresse ambulante (château steampunk sur pattes).
 *
 * Options o : { th (1..3), t (temps), walk (0..1 : amplitude de marche),
 *               planted (0..1 : pattes posées / foreuse active), lift (extra), hpRatio, flash }
 * Le niveau de l'hôtel de ville change l'apparence : tourelles plus grandes,
 * tour centrale plus haute, ornements dorés.
 */
(function (WF) {
  'use strict';

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  
  

  function drawLeg(ctx, sx, sy, i, o) {
    const hx = sx * 46, hy = sy * 38;
    const phase = o.t * 5 + (i === 0 || i === 3 ? 0 : Math.PI);
    const stride = -Math.sin(phase) * 14 * o.walk;
    const lift = Math.max(Math.max(0, Math.cos(phase)) * o.walk, o.lift || 0);
    const fx = sx * 86, fy = sy * 70 + stride;
    const kx = (hx + fx) / 2 + sx * 14 * (1 + lift), ky = (hy + fy) / 2 + sy * 14 * (1 + lift);
    // pied (ombre + patin)
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(fx + 3, fy + 4, 13, 8, 0, 0, 6.3); ctx.fill();
    ctx.save(); ctx.translate(fx, fy - lift * 6); ctx.scale(1 + lift * 0.25, 1 + lift * 0.25);
    ctx.fillStyle = '#4a3a2a'; ctx.strokeStyle = '#2b1d14'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 8, 0, 0, 6.3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8a7050'; ctx.beginPath(); ctx.ellipse(0, -1, 7, 4, 0, 0, 6.3); ctx.fill();
    ctx.restore();
    // jambe articulée
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [w, c] of [[9, '#3a2a1c'], [5, '#b8864a']]) {
      ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy - lift * 6); ctx.stroke();
    }
    ctx.fillStyle = '#e0b060'; ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(kx, ky, 4.5, 0, 6.3); ctx.fill(); ctx.stroke();

    // =====================================
    // PARTICULES À L'IMPACT DES PATTES
    // =====================================

    if (o.walk > 0.2) {

      // Détection de la phase d'atterrissage
      const cycle = Math.PI * 2;
      const impact = ((phase - Math.PI / 2) % cycle + cycle) % cycle;

      // Durée de l'effet
      const duration = 0.22;
      const age = impact / 5;

      if (age < duration) {
        const p = age / duration;
        ctx.save();

        // Petites particules de terre
        for (let j = 0; j < 6; j++) {
          const side = j % 2 === 0 ? -1 : 1;
          const px = fx + side * (4 + p * (10 + j * 2));
          const py = fy - Math.sin(p * Math.PI) * (5 + j * 1.5);
          const size = (1.2 + j % 3) * (1 - p * 0.5);

          ctx.fillStyle = [
            '#6b4a2a',
            '#8a5a32',
            '#a07845'
          ][j % 3];
          ctx.globalAlpha = 0.7 * (1 - p);
          ctx.beginPath();
          ctx.arc(px, py, size, 0, Math.PI * 2);
          ctx.fill();
        }

        // Petit nuage de poussière
        for (const side of [-1, 1]) {
          ctx.fillStyle = `rgba(150,125,95,${0.18 * (1 - p)})`;
          ctx.beginPath();
          ctx.arc(fx + side * (7 + p * 12), fy + 3, 3 + p * 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    ctx.lineCap = 'butt';
  }

  function draw(ctx, x, y, o) {
    const th = o.th, t = o.t, walk = o.walk || 0, planted = o.planted == null ? 1 : o.planted;

    ctx.save();
    ctx.translate(x, y);


    // ombre portée
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(4, 12, 84, 66, 0, 0, 6.3); ctx.fill();

  // =====================================================
  // FOREUSE STEAMPUNK - VUE DU DESSUS
  // =====================================================
  if (planted > 0.5) {
    ctx.save();

    // Position de la foreuse derrière la tour centrale
    const drillX = 0;
    const drillY = 63;
    const rotation = t * 3.5;
    const vibration = Math.sin(t * 28) * 0.7;
    ctx.translate(drillX, drillY + vibration);

    // =====================================
    // 1. SUPPORT MÉCANIQUE
    // =====================================
    ctx.fillStyle = '#3a2a1c';
    ctx.strokeStyle = '#1c120b';
    ctx.lineWidth = 2;
    rr(ctx, -15, -24, 30, 24, 5);
    ctx.fill();
    ctx.stroke();

    // Rails métalliques
    for (const sx of [-1, 1]) {
      ctx.strokeStyle = '#b8864a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx * 10, -23);
      ctx.lineTo(sx * 10, 0);
      ctx.stroke();
    }

    // =====================================
    // 2. OMBRE DE LA FOREUSE
    // =====================================
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(3, 4, 27, 23, 0, 0, Math.PI * 2);
    ctx.fill();

    // =====================================
    // 3. BASE CIRCULAIRE MÉTALLIQUE
    // =====================================
    ctx.fillStyle = '#3b3b39';
    ctx.strokeStyle = '#1c120b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bordure métallique
    ctx.strokeStyle = '#b8864a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 16, 0, 0, Math.PI * 2);
    ctx.stroke();

    // =====================================
    // 4. ENGRENAGE ROTATIF
    // =====================================
    ctx.save();
    ctx.rotate(rotation);

    // Dents de l'engrenage
    ctx.fillStyle = '#c9973f';
    ctx.strokeStyle = '#6b4a1a';
    ctx.lineWidth = 1.5;
    const teeth = 12;
    for (let i = 0; i < teeth; i++) {
      const a = i * Math.PI * 2 / teeth;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(-4, -25, 8, 9);
      ctx.strokeRect(-4, -25, 8, 9);
      ctx.restore();
    }

    // Corps de l'engrenage
    ctx.fillStyle = '#a87935';
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e0b060';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Rayons métalliques
    ctx.strokeStyle = '#49321f';
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      ctx.beginPath();
      ctx.moveTo(
        Math.cos(a) * 5,
        Math.sin(a) * 5
      );
      ctx.lineTo(
        Math.cos(a) * 16,
        Math.sin(a) * 16
      );
      ctx.stroke();
    }
    ctx.restore();

    // =====================================
    // 5. FOREUSE EN SPIRALE VUE DU DESSUS
    // =====================================
    ctx.save();

    // Rotation inverse et plus rapide
    ctx.rotate(-rotation * 1.7);

    // Anneaux concentriques
    for (let i = 0; i < 4; i++) {
      const radius = 15 - i * 3.5;
      ctx.strokeStyle =
        i % 2 === 0 ? '#d9d4c6' : '#777b7e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        radius,
        i * 0.65,
        i * 0.65 + Math.PI * 1.5
      );
      ctx.stroke();
    }

    // Lames courbées
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = '#aeb5b5';
      ctx.strokeStyle = '#444849';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(3, -3);
      ctx.quadraticCurveTo(13, -13, 15, -4);
      ctx.quadraticCurveTo(10, 2, 3, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Axe central
    ctx.fillStyle = '#2b2b2b';
    ctx.strokeStyle = '#f0c060';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Reflet central
    ctx.fillStyle = '#fff0b0';
    ctx.beginPath();
    ctx.arc(-1.5, -1.5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // =====================================
    // 6. FUMÉE NOIRE DE LA FOREUSE
    // =====================================

    const smokeCount = 12; // Nombre de particules par colonne
    for (let i = 0; i < smokeCount; i++) {
      

      // PARAMÈTRES COMMUNS ==============================

      // Progression des particules (0 à 1)
      // 0.6 = vitesse de déplacement
      const p = (t * 0.6 + i / smokeCount) % 1;
      const size = 2 + p * 5; // Taille des particules = taille initiale + p* grossissement progressif    
      const alpha = 0.35 * (1 - p); // Opacité et disparition progressive   
      ctx.fillStyle = `rgba(25,22,20,${alpha})`; // Couleur noire légèrement brune


      // FUMÉES LATÉRALES ================================
     
      const side = i % 2 === 0 ? -1 : 1; // Alternance gauche / droite
      const px = 
        side * (10 + p * 25) // Position horizontale (écartement initial + p * dispersion horizontale)
        + Math.sin(t * 2 + i) * 3; // 3 = amplitude de l'oscillation
      const py = 20 + p * 30; // Position verticale = hauteur de départ + p * longueur de la fumée vers le bas

      // Dessin des fumées latérales
      ctx.beginPath();
      ctx.arc(px, py, size, 0, Math.PI * 2);
      ctx.fill();


      // COLONNE DE FUMÉE CENTRALE ================================

      // On dessine seulement une particule sur deux
      if (i % 2 === 0) {

        // Position horizontale
        // 0 = centre de la foreuse
        const smokeX =
          Math.sin(t * 2 + i) * 3; // 3 = légère oscillation horizontale
        const smokeY = 20 + p * 40; // Position verticale = hauteur de départ + p * longueur de la fumée vers le bas

        // Taille de la fumée centrale
        // Identique aux fumées latérales
        const smokeSize = 2 + p * 5;

        // Dessin de la colonne centrale
        ctx.beginPath();
        ctx.arc(smokeX, smokeY, smokeSize, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // =====================================
    // 7. PARTICULES DE TERRE
    // =====================================

    // Couleurs possibles des particules
    const dirtColors = [
      '#6b4a2a', // Marron terre foncé
      '#8a5a32', // Marron moyen
      '#a07845', // Marron clair
      '#49321f', // Marron très sombre
      '#c9973f'  // Ocre doré
    ];

    // Nombre de particules (32 actuellement)
    for (let i = 0; i < 32; i++) {

      // PROGRESSION DES PARTICULES
      // p varie de 0 à 1
      // 1.5 = vitesse de déplacement
      // i / 32 = décalage temporel entre les particules
      // IMPORTANT : adapter 32 si tu changes leur nombre
      const p = (t * 1.5 + i / 32) % 1;

      // ANGLE DE PROJECTION
      // 2.39996 = angle de répartition entre les particules (radians)
      // rotation = rotation de la foreuse
      // 0.15 = influence de la rotation sur leur direction
      const angle =
        i * 2.39996 + rotation * 0.15;

      // DISTANCE DE PROJECTION
      // 20 = distance initiale depuis le centre
      // 35 = distance supplémentaire parcourue
      const distance = 20 + p * 35;

      // POSITION HORIZONTALE (X)
      // cos(angle) répartit les particules horizontalement
      const px = Math.cos(angle) * distance;

      // POSITION VERTICALE (Y)
      // sin(angle) répartit les particules verticalement
      // 0.75 = compression verticale de la dispersion
      // 10 = hauteur de l'arc de projection vers le haut
      const py =
        Math.sin(angle) * distance * 0.75
        - Math.sin(p * Math.PI) * 1;

      // TAILLE DES PARTICULES
      // 1.5 = rayon de base
      // i % 3 = variation de taille (0, 1 ou 2)
      // 0.5 = réduction progressive du rayon
      const size = (1.5 + i % 3) * (1 - p * 0.5);

      // COULEUR
      // Choisit une couleur dans dirtColors
      // Le modulo permet de répéter la palette
      ctx.fillStyle = dirtColors[i % dirtColors.length];

      // TRANSPARENCE
      // 1 = complètement opaque au départ
      // 0 = invisible à la fin
      ctx.globalAlpha = 1 - p;

      // DESSIN DE LA PARTICULE
      ctx.beginPath();

      // px = position horizontale
      // py = position verticale
      // size = rayon
      // 0 à Math.PI * 2 = cercle complet
      ctx.arc(px, py, size, 0, Math.PI * 2);

      ctx.fill();
    }

    // Rétablit l'opacité normale pour les dessins suivants
    ctx.globalAlpha = 1;

    // =====================================
    // 8. PETITES ÉTINCELLES
    // =====================================

    // Nombre d'étincelles (8 actuellement)
    for (let i = 0; i < 8; i++) {

      // PROGRESSION DES ÉTINCELLES
      // 2 = vitesse d'animation
      // i / 8 = décalage entre les étincelles
      // p varie de 0 à 1
      const p = (t * 2 + i / 8) % 1;

      // DURÉE DE VISIBILITÉ
      // 0.3 = l'étincelle reste visible
      // pendant les 30 % de son cycle
      // Augmenter cette valeur prolonge sa visibilité
      if (p > 0.3) continue;

      // ANGLE DE PROJECTION
      // Math.PI / 2 = écart angulaire de 90° entre les étincelles
      // + t = rotation progressive de leur direction
      const a = i * Math.PI / 2 + t;

      // DISTANCE DE PROJECTION
      // 15 = distance initiale depuis le centre
      // 30 = distance supplémentaire parcourue
      const distance = 15 + p * 30;

      // COULEUR
      // Jaune doré lumineux
      ctx.fillStyle = '#ffd36a';

      // TRANSPARENCE
      // 1 = opacité initiale
      // 3 = vitesse de disparition
      // La condition p > 0.3 arrête l'étincelle
      // avant que son opacité devienne négative
      ctx.globalAlpha = 1 - p * 3;

      ctx.beginPath();

      // POSITION ET TAILLE
      // cos(a) = position horizontale
      // sin(a) = position verticale
      // distance = éloignement du centre
      // 1.5 = rayon de l'étincelle
      ctx.arc(
        Math.cos(a) * distance,
        Math.sin(a) * distance + 20,
        1.5,
        0,
        Math.PI * 2
      );

      // Dessin de l'étincelle
      ctx.fill();
    }

    // Restaure l'opacité normale
    ctx.globalAlpha = 1;

    // Restaure le contexte Canvas sauvegardé
    // au début du dessin de la foreuse
    ctx.restore();

    } // Fin du bloc if (planted > 0.5)


    // pattes
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy], i) => drawLeg(ctx, sx, sy, i, { t, walk, lift: o.lift }));

    // le corps tangue légèrement quand la forteresse marche
    ctx.translate(0, Math.sin(t * 10) * 2 * walk);





    // =====================================
    // PLATEFORME OVALE STEAMPUNK
    // =====================================

    // Structure extérieure
    ctx.fillStyle = '#5b4636';
    ctx.strokeStyle = '#2b1d14';
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.ellipse(0, 0, 75, 65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Plateforme intérieure
    ctx.fillStyle = '#bdae92';

    ctx.beginPath();
    ctx.ellipse(0, 0, 70, 60, 0, 0, Math.PI * 2);
    ctx.fill();

    // Texture de la plateforme
    ctx.save();

    ctx.beginPath();
    ctx.ellipse(0, 0, 58, 48, 0, 0, Math.PI * 2);
    ctx.clip();

    ctx.strokeStyle = 'rgba(80,60,40,.18)';
    ctx.lineWidth = 1;

    for (let j = -48; j <= 48; j += 12) {
      ctx.beginPath();
      ctx.moveTo(-58, j);
      ctx.lineTo(58, j);
      ctx.stroke();
    }

    ctx.restore();

    // Bordure dorée au niveau 3
    if (th >= 3) {
      ctx.strokeStyle = '#f0c060';
      ctx.lineWidth = 2.5;

      ctx.beginPath();
      ctx.ellipse(0, 0, 62, 52, 0, 0, Math.PI * 2);
      ctx.stroke();
    }




    // =====================================
    // CRÉNEAUX SUR LE CONTOUR ARRONDI
    // =====================================

    const crenelCount = 32;

    for (let i = 0; i < crenelCount; i++) {

      const a = i * Math.PI * 2 / crenelCount;

      const cx = Math.cos(a) * 74;
      const cy = Math.sin(a) * 64;

      ctx.save();
      ctx.translate(cx, cy);

      // Orientation suivant le contour
      ctx.rotate(Math.atan2(
        53 * Math.cos(a),
        -63 * Math.sin(a)
      ));

      ctx.fillStyle = '#9c8b70';
      ctx.strokeStyle = '#2b1d14';
      ctx.lineWidth = 1;

      ctx.fillRect(-4, -2.5, 8, 5);
      ctx.strokeRect(-4, -2.5, 8, 5);

      ctx.restore();
    }






  // =============================================
  // CIRCUIT DE VAPEUR STEAMPUNK
  // =============================================

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const sx of [-1, 1]) {

    // PARAMÈTRES PERSONNALISABLES ====================================

    // Engrenages latéraux
    const gearX = sx * 45;      // Écartement gauche/droite
    const gearY = -15;          // Position verticale
    const gearRadius = 14;     // Rayon des engrenages
    const gearSpeed = 0.6;     // Vitesse de rotation
    const gearTeeth = 10;      // Nombre de dents

    // Cheminées arrière
    const chimneyX = sx * 30;  // Position horizontale
    const chimneyY = 61;       // Position verticale

    // =====================================
    // 1. TUYAU ARRIÈRE
    // =====================================

    // Le tuyau part sous l'engrenage
    // et rejoint la cheminée arrière.

    ctx.beginPath();

    ctx.moveTo(
      gearX + sx * -25,          // Départ X
      gearY + 8       // Départ Y
    );

    // Courbe vers l'arrière
    ctx.bezierCurveTo(
      sx * 30, 15,    // Premier point de contrôle
      sx * 30, 35,    // Deuxième point de contrôle
      chimneyX,       // Arrivée X
      chimneyY        // Arrivée Y
    );

    // Couche sombre
    ctx.strokeStyle = '#321b10';
    ctx.lineWidth = 10;
    ctx.stroke();

    // Cuivre foncé
    ctx.strokeStyle = '#925021';
    ctx.lineWidth = 7;
    ctx.stroke();

    // Cuivre brillant
    ctx.strokeStyle = '#c9823e';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Reflet doré
    ctx.strokeStyle = '#f3bb70';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // =====================================
    // 2. JOINTS CUIVRÉS
    // =====================================

    // Positions des joints
    const joints = [
      [gearX, gearY + 8],
      [sx * 30, 40]
    ];

    for (const [jx, jy] of joints) {

      // Base cuivrée
      ctx.fillStyle = '#b87333';
      ctx.strokeStyle = '#49301a';
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      ctx.arc(jx, jy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Reflet doré
      ctx.fillStyle = '#f0c080';

      ctx.beginPath();
      ctx.arc(jx - 1, jy - 1, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // =====================================
    // 3. ENGRENAGE LATÉRAL
    // =====================================

    ctx.save();

    // Position de l'engrenage
    ctx.translate(gearX, gearY);

    // Rotation en sens opposés
    ctx.rotate(-t * gearSpeed);

    // Dents
    ctx.fillStyle = '#b87333';
    ctx.strokeStyle = '#49301a';
    ctx.lineWidth = 1.2;

    for (let i = 0; i < gearTeeth; i++) {

      ctx.save();

      ctx.rotate(i * Math.PI * 2 / gearTeeth);

      // Largeur : 6
      // Hauteur : 8
      ctx.fillRect(-3, -gearRadius - 4, 6, 8);
      ctx.strokeRect(-3, -gearRadius - 4, 6, 8);

      ctx.restore();
    }

    // Corps de l'engrenage
    ctx.beginPath();
    ctx.arc(0, 0, gearRadius, 0, Math.PI * 2);

    ctx.fillStyle = '#c9823e';
    ctx.fill();

    ctx.strokeStyle = '#49301a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Centre sombre
    ctx.beginPath();
    ctx.arc(0, 0, gearRadius * 0.65, 0, Math.PI * 2);

    ctx.fillStyle = '#3a2a1c';
    ctx.fill();

    ctx.strokeStyle = '#f3bb70';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Rayons métalliques
    const spokes = 5;

    ctx.strokeStyle = '#d49a50';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';

    for (let i = 0; i < spokes; i++) {

      const a = i * Math.PI * 2 / spokes;

      ctx.beginPath();

      ctx.moveTo(
        Math.cos(a) * 2,
        Math.sin(a) * 2
      );

      ctx.lineTo(
        Math.cos(a) * (gearRadius - 2),
        Math.sin(a) * (gearRadius - 2)
      );

      ctx.stroke();
    }

    // Axe central
    ctx.fillStyle = '#49301a';
    ctx.strokeStyle = '#f0c080';
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rivet doré
    ctx.fillStyle = '#f3bb70';

    ctx.beginPath();
    ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    
    // =========================================
    // CHEMINÉE ARRIÈRE
    // =========================================

    // Support métallique
    ctx.fillStyle = '#49301a';
    ctx.beginPath();
    ctx.arc(chimneyX, chimneyY, 10, 0, Math.PI * 2);
    ctx.fill();

    // Anneau de cuivre
    ctx.fillStyle = '#b87333';
    ctx.strokeStyle = '#f0c080';
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.arc(chimneyX, chimneyY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ouverture noire
    ctx.fillStyle = '#171717';

    ctx.beginPath();
    ctx.arc(chimneyX, chimneyY, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Reflet intérieur
    ctx.strokeStyle = '#6b5846';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.arc(
      chimneyX,
      chimneyY,
      4.5,
      Math.PI,
      Math.PI * 1.8
    );
    ctx.stroke();


  // // =========================================
  // // TUYAUX : CÔTÉS -> CENTRE -> CHEMINÉES
  // // =========================================

  // ctx.beginPath();
  // ctx.moveTo(pipeX, pipeY);

  // // Depuis le bord vers le centre
  // ctx.bezierCurveTo(
  //   sx * 53, -8,
  //   sx * 12, -18,
  //   sx * 12, 0
  // );

  // // Du centre vers la cheminée arrière
  // ctx.bezierCurveTo(
  //   sx * 26, 20,
  //   sx * 30, 30,
  //   chimneyX, chimneyY
  // );

  // // Ombre profonde
  // ctx.strokeStyle = '#321b10';
  // ctx.lineWidth = 10;
  // ctx.stroke();

  // // Corps du tuyau
  // ctx.strokeStyle = '#925021';
  // ctx.lineWidth = 7;
  // ctx.stroke();

  // // Cuivre brillant
  // ctx.strokeStyle = '#c9823e';
  // ctx.lineWidth = 4.5;
  // ctx.stroke();

  // // Reflet doré
  // ctx.strokeStyle = '#f3bb70';
  // ctx.lineWidth = 1.5;
  // ctx.stroke();

  // // =========================================
  // // RACCORDS MÉTALLIQUES
  // // =========================================

  // for (const [rx, ry] of [
  //   [pipeX - sx * -8, pipeY - 3],
  //   [sx * 30, 40]
  // ]) {
  //   ctx.fillStyle = '#b87333';
  //   ctx.strokeStyle = '#49301a';
  //   ctx.lineWidth = 1.5;
  //   ctx.beginPath();
  //   ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
  //   ctx.fill();
  //   ctx.stroke();
  //   ctx.fillStyle = '#f0c080';
  //   ctx.beginPath();
  //   ctx.arc(rx - 1, ry - 1, 2, 0, Math.PI * 2);
  //   ctx.fill();
  // }

  // // =========================================
  // // MANOMÈTRE SUR CHAQUE TUYAU
  // // =========================================

  // const gaugeX = sx * 45;
  // const gaugeY = -15;

  // // Boîtier cuivré
  // ctx.fillStyle = '#a65e2c';
  // ctx.strokeStyle = '#3a2114';
  // ctx.lineWidth = 2;

  // ctx.beginPath();
  // ctx.arc(gaugeX, gaugeY, 8, 0, Math.PI * 2);
  // ctx.fill();
  // ctx.stroke();

  // // Cadran ivoire
  // ctx.fillStyle = '#f6e7c8';
  // ctx.beginPath();
  // ctx.arc(gaugeX, gaugeY, 5.5, 0, Math.PI * 2);
  // ctx.fill();

  // // Graduation
  // ctx.strokeStyle = '#775333';
  // ctx.lineWidth = 1;

  // for (let i = 0; i < 5; i++) {
  //   const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 4;

  //   ctx.beginPath();
  //   ctx.moveTo(
  //     gaugeX + Math.cos(a) * 3.5,
  //     gaugeY + Math.sin(a) * 3.5
  //   );
  //   ctx.lineTo(
  //     gaugeX + Math.cos(a) * 4.8,
  //     gaugeY + Math.sin(a) * 4.8
  //   );
  //   ctx.stroke();
  // }

  // // Aiguille rouge animée
  // const needle = Math.sin(t * 1.7 + sx) * 0.8;

  // ctx.strokeStyle = '#b52a22';
  // ctx.lineWidth = 1.5;

  // ctx.beginPath();
  // ctx.moveTo(gaugeX, gaugeY);
  // ctx.lineTo(
  //   gaugeX + Math.sin(needle) * 4,
  //   gaugeY - Math.cos(needle) * 4
  // );
  // ctx.stroke();

  // // Axe de l'aiguille
  // ctx.fillStyle = '#49301a';
  // ctx.beginPath();
  // ctx.arc(gaugeX, gaugeY, 1.3, 0, Math.PI * 2);
  // ctx.fill();


  // =========================================
  // FUMÉE BLANCHE VERS L'ARRIÈRE
  // =========================================

  for (let i = 0; i < 16; i++) {

    const p =
      (t * 0.55 + i / 16 + (sx > 0 ? 0.3 : 0)) % 1;

    // Légère oscillation horizontale
    const smokeX =
      chimneyX +
      Math.sin(t * 2 + i) * 3 +
      p * sx * 5;
    
    const smokeY = chimneyY + p * 54; // Déplacement vers le bas
    const radius = 3 + p * 7; // La fumée grossit en s'éloignant

    // Blanc légèrement ivoire
    const alpha = 0.65 * (1 - p);
    ctx.fillStyle = `rgba(245,242,230,${alpha})`;
    ctx.beginPath();
    ctx.arc(smokeX, smokeY, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

ctx.restore();

  // ========== TOURELLES D'ANGLE ==========

  const rt = 11 + 2 * (th - 1);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const x = sx * 58, y = sy * 48;

    ctx.fillStyle = '#8c7a5e';
    ctx.strokeStyle = '#2b1d14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, rt, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#b5483a';
    ctx.beginPath();
    ctx.arc(x, y, rt - 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d9705a';
    ctx.beginPath();
    ctx.arc(x - 2, y - 2, (rt - 3.5) * 0.45, 0, Math.PI * 2);
    ctx.fill();

    if (th >= 2) {
      ctx.strokeStyle = '#f0c060';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, rt - 1, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // ========== ENGRENAGE CENTRAL + TOIT ROUGE D'ORIGINE ==========

  const R = 22 + 4 * (th - 1); // Taille générale
  const roofR = R + 4;         // Taille du toit rouge

  // Engrenage doré rotatif derrière le toit
  ctx.save();
  ctx.rotate(t * 0.4);

  const teeth = 16 + th * 2;

  ctx.fillStyle = '#c9973f';
  ctx.strokeStyle = '#6b4a1a';
  ctx.lineWidth = 1.5;

  for (let i = 0; i < teeth; i++) {
    ctx.save();
    ctx.rotate(i * Math.PI * 2 / teeth);
    rr(ctx, -3.5, -R - 13, 7, 10, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Anneau de l'engrenage
  ctx.beginPath();
  ctx.arc(0, 0, R + 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  // Base circulaire du toit 
  ctx.fillStyle = '#a8987c';
  ctx.strokeStyle = '#2b1d14';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Huit segments rouges
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#c4513e' : '#a33d2e';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, roofR, i * Math.PI / 4, (i + 1) * Math.PI / 4);
    ctx.closePath();
    ctx.fill();
  }

  // Axe central doré
  ctx.fillStyle = '#f0c060';
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();

  // Ornement niveau 3
  if (th >= 3) {
    ctx.strokeStyle = '#f0c060';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, R - 2, 0, Math.PI * 2);
    ctx.stroke();
  }

    // fanion
    const wob = Math.sin(t * 6) * 2;
    ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(15 + wob, -5); ctx.lineTo(0, -8); ctx.fill();
  



    // dégâts : fumée puis flammes
    if (o.hpRatio < 0.5) {
      for (let i = 0; i < 3; i++) { const p = (t * 0.7 + i / 3) % 1; ctx.fillStyle = `rgba(60,60,60,${0.6 * (1 - p)})`; ctx.beginPath(); ctx.arc(-22 + i * 20, 6 - p * 34, 5 + p * 9, 0, 6.3); ctx.fill(); }
    }
    if (o.hpRatio < 0.25) {
      for (let i = 0; i < 4; i++) { ctx.fillStyle = `rgba(255,${120 + (i * 30) % 100},40,${0.6 + 0.3 * Math.sin(t * 12 + i)})`; ctx.beginPath(); ctx.arc(-30 + i * 20, 20 - (i % 2) * 40, 5, 0, 6.3); ctx.fill(); }
    }
    if (o.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,.4)';

      ctx.beginPath();
      ctx.ellipse(0, 0, 66, 56, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  WF.FortressDraw = { draw };
})(window.WF = window.WF || {});
