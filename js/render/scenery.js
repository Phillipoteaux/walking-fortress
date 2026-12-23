/**
 * scenery.js — Décors par région (plaines, marais, canyons, cratère).
 *
 * Une "scène" est une liste d'éléments (taches de sol + décorations) générée de façon déterministe à partir de la région. Pendant le voyage, la scène défile verticalement (boucle) ; une fois la forteresse posée, elle est immobile.
 */
(function (WF) {
  'use strict';
  const U = WF.Utils;

  /* ---------- Génération ---------- */
  const DECO = {
    plain: ['tree', 'tree', 'bush', 'flower', 'gear'],
    swamp: ['pond', 'reed', 'mushroom', 'vent', 'reed'],
    canyon: ['rock', 'cactus', 'crack', 'gear', 'rock'],
    crater: ['lava', 'rock', 'ember', 'lava', 'crack'],
    // --- Régions des niveaux 13 à 21 ---
    frost: ['pine', 'pine', 'rock', 'snow', 'gear', 'crystal'],
    ruins: ['pillar', 'scrap', 'rubble', 'pipe', 'gear', 'scrap'],
    storm: ['tesla', 'cloud', 'rock', 'spark', 'cloud', 'bolt'],
  };

  function build(region, W, H) {
    const rnd = U.seeded(region.id * 101 + 7);
    const items = [];
    for (let i = 0; i < 16; i++) {
      items.push({ k: 'blot', x: rnd() * W, y: rnd() * H, s: 30 + rnd() * 50, v: rnd() < 0.5 ? 0 : 1 });
    }
    const kinds = DECO[region.theme.deco];
    for (let i = 0; i < 30; i++) {
      items.push({ k: kinds[Math.floor(rnd() * kinds.length)], x: rnd() * W, y: rnd() * H, s: 0.7 + rnd() * 0.7, v: rnd() });
    }
    return { region, W, H, items };
  }

  /* ---------- Dessin des éléments ---------- */
  const TALL = { tree: 1, rock: 1, cactus: 1, pond: 1, lava: 1, vent: 1, pine: 1, crystal: 1, pillar: 1, tesla: 1 }; // masqués près de la forteresse en combat

  function drawItem(ctx, it, th, t) {
    const s = it.s;
    switch (it.k) {
      case 'blot':
        ctx.globalAlpha = 0.45; ctx.fillStyle = it.v ? th.blotA : th.blotB;
        ctx.beginPath(); ctx.ellipse(it.x, it.y, s, s * 0.7, 0, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; break;
      case 'tree':
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(it.x + 3, it.y + 5, 13 * s, 9 * s, 0, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#4d8a3c'; ctx.beginPath(); ctx.arc(it.x, it.y, 13 * s, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#6cb350'; ctx.beginPath(); ctx.arc(it.x - 3 * s, it.y - 3 * s, 8 * s, 0, 6.3); ctx.fill(); break;
      case 'bush':
        ctx.fillStyle = '#5c9a45'; ctx.beginPath(); ctx.arc(it.x, it.y, 7 * s, 0, 6.3); ctx.arc(it.x + 6 * s, it.y + 2, 5 * s, 0, 6.3); ctx.fill(); break;
      case 'flower':
        for (let i = 0; i < 3; i++) { ctx.fillStyle = ['#ffd166', '#ef476f', '#ffffff'][i]; ctx.beginPath(); ctx.arc(it.x + i * 5, it.y + (i % 2) * 3, 2, 0, 6.3); ctx.fill(); } break;
      case 'gear': // engrenage de cuivre à moitié enterré
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.v * 6); ctx.fillStyle = th.gear || 'rgba(160,100,50,.75)';
        ctx.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 9 * s : 12 * s, a = i * Math.PI / 8; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.closePath(); ctx.fill(); ctx.fillStyle = th.ground; ctx.beginPath(); ctx.arc(0, 0, 4 * s, 0, 6.3); ctx.fill(); ctx.restore(); break;
      case 'pond':
        ctx.fillStyle = '#2f6f68'; ctx.beginPath(); ctx.ellipse(it.x, it.y, 24 * s, 15 * s, 0, 0, 6.3); ctx.fill();
        ctx.strokeStyle = 'rgba(190,255,240,.35)'; ctx.lineWidth = 2; ctx.stroke(); break;
      case 'reed':
        ctx.strokeStyle = '#2f6d3a'; ctx.lineWidth = 2;
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(it.x + i * 4, it.y + 8); ctx.lineTo(it.x + i * 5, it.y - 8 * s); ctx.stroke(); ctx.fillStyle = '#8a5a2b'; ctx.fillRect(it.x + i * 5 - 1.5, it.y - 10 * s, 3, 5); } break;
      case 'mushroom':
        ctx.fillStyle = '#f1e3c8'; ctx.fillRect(it.x - 2, it.y, 4, 7);
        ctx.fillStyle = '#d9483b'; ctx.beginPath(); ctx.arc(it.x, it.y, 7 * s, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(it.x - 3, it.y - 4, 2, 2); ctx.fillRect(it.x + 2, it.y - 3, 2, 2); break;
      case 'vent': // bouche de vapeur
        ctx.fillStyle = '#56707a'; ctx.beginPath(); ctx.arc(it.x, it.y, 9 * s, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#2b3a40'; ctx.beginPath(); ctx.arc(it.x, it.y, 5 * s, 0, 6.3); ctx.fill();
        for (let i = 0; i < 3; i++) { const p = (t * 0.5 + i / 3 + it.v) % 1; ctx.fillStyle = `rgba(255,255,255,${0.45 * (1 - p)})`; ctx.beginPath(); ctx.arc(it.x, it.y - p * 26, 4 + p * 7, 0, 6.3); ctx.fill(); } break;
      case 'rock':
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(it.x + 3, it.y + 6, 13 * s, 7 * s, 0, 0, 6.3); ctx.fill();
        ctx.fillStyle = th.rock || (th.deco === 'crater' ? '#3a2626' : '#a3745a'); ctx.beginPath();
        ctx.moveTo(it.x - 12 * s, it.y + 4); ctx.lineTo(it.x - 6 * s, it.y - 9 * s); ctx.lineTo(it.x + 7 * s, it.y - 7 * s); ctx.lineTo(it.x + 13 * s, it.y + 3); ctx.lineTo(it.x + 2, it.y + 8 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.moveTo(it.x - 6 * s, it.y - 9 * s); ctx.lineTo(it.x + 7 * s, it.y - 7 * s); ctx.lineTo(it.x, it.y - 1); ctx.fill(); break;
      case 'cactus':
        ctx.fillStyle = '#4f9a58'; ctx.fillRect(it.x - 3, it.y - 12 * s, 6, 20 * s); ctx.fillRect(it.x - 10, it.y - 4 * s, 7, 4); ctx.fillRect(it.x + 3, it.y - 8 * s, 7, 4);
        ctx.fillRect(it.x - 10, it.y - 9 * s, 4, 9); ctx.fillRect(it.x + 6, it.y - 13 * s, 4, 9); break;
      case 'crack':
        ctx.strokeStyle = th.deco === 'crater' ? 'rgba(255,120,40,.55)' : 'rgba(90,50,20,.45)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(it.x - 14, it.y); ctx.lineTo(it.x - 4, it.y + 5); ctx.lineTo(it.x + 3, it.y - 3); ctx.lineTo(it.x + 14, it.y + 4); ctx.stroke(); break;
      case 'lava':
        ctx.fillStyle = '#ff7a2a'; ctx.beginPath(); ctx.ellipse(it.x, it.y, 22 * s, 13 * s, 0, 0, 6.3); ctx.fill();
        ctx.fillStyle = `rgba(255,220,120,${0.55 + 0.3 * Math.sin(t * 2 + it.v * 9)})`; ctx.beginPath(); ctx.ellipse(it.x, it.y, 12 * s, 6 * s, 0, 0, 6.3); ctx.fill(); break;
      case 'ember':
        ctx.fillStyle = `rgba(255,170,60,${0.4 + 0.4 * Math.sin(t * 3 + it.v * 20)})`;
        ctx.fillRect(it.x, it.y, 2, 2); ctx.fillRect(it.x + 9, it.y + 5, 2, 2); ctx.fillRect(it.x - 7, it.y + 8, 2, 2); break;
      
        /* ---------- Toundra givrée ---------- */
      case 'pine': // sapin enneigé vu de dessus
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(it.x + 3, it.y + 5, 12 * s, 8 * s, 0, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#2f5f3a'; ctx.beginPath(); ctx.arc(it.x, it.y, 12 * s, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#437a4c'; ctx.beginPath(); ctx.arc(it.x - 2 * s, it.y - 2 * s, 8 * s, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#f4fbff'; ctx.beginPath(); ctx.arc(it.x - 3 * s, it.y - 3 * s, 4.5 * s, 0, 6.3); ctx.fill(); break;
      case 'snow': // congère
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.beginPath(); ctx.ellipse(it.x, it.y, 16 * s, 8 * s, 0, 0, 6.3); ctx.ellipse(it.x + 11 * s, it.y + 3, 10 * s, 5 * s, 0, 0, 6.3); ctx.fill(); break;
      case 'crystal': // amas de cristaux de glace
        ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(it.x + 3, it.y + 6, 12 * s, 5 * s, 0, 0, 6.3); ctx.fill();
        for (const [dx, dy, h] of [[-6, 2, 11], [0, 0, 16], [6, 3, 9]]) {
          ctx.fillStyle = '#8fe3f5'; ctx.beginPath(); ctx.moveTo(it.x + dx * s, it.y + dy - h * s); ctx.lineTo(it.x + (dx + 4) * s, it.y + dy); ctx.lineTo(it.x + (dx - 4) * s, it.y + dy); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.moveTo(it.x + dx * s, it.y + dy - h * s); ctx.lineTo(it.x + (dx - 4) * s, it.y + dy); ctx.lineTo(it.x + dx * s, it.y + dy); ctx.closePath(); ctx.fill();
        } break;

      /* ---------- Cité des ruines ---------- */
      case 'pillar': // colonne brisée (vue de dessus) + tronçon couché
        ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(it.x + 3, it.y + 6, 12 * s, 7 * s, 0, 0, 6.3); ctx.fill();
        ctx.save(); ctx.translate(it.x + 14 * s, it.y + 6 * s); ctx.rotate(it.v * 3); ctx.fillStyle = '#9aa0a8'; ctx.fillRect(-9 * s, -4 * s, 18 * s, 8 * s); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(-9 * s, -4 * s, 18 * s, 3 * s); ctx.restore();
        ctx.fillStyle = '#aab0b8'; ctx.beginPath(); ctx.arc(it.x, it.y, 8 * s, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#7f858d'; ctx.beginPath(); ctx.arc(it.x, it.y, 5 * s, 0, 6.3); ctx.fill();
        ctx.strokeStyle = '#575d65'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(it.x, it.y, 8 * s, 0, 6.3); ctx.stroke(); break;
      case 'scrap': // tas de plaques de métal
        for (let i = 0; i < 3; i++) {
          ctx.save(); ctx.translate(it.x + (i - 1) * 7 * s, it.y + (i % 2) * 3); ctx.rotate(it.v * 4 + i * 1.1);
          ctx.fillStyle = ['#6e7781', '#8a929b', '#9c6a3c'][i]; ctx.fillRect(-9 * s, -5 * s, 18 * s, 10 * s);
          ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1; ctx.strokeRect(-9 * s, -5 * s, 18 * s, 10 * s); ctx.restore();
        } break;
      case 'rubble': // gravats
        ctx.fillStyle = '#6b7179';
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(it.x + (i % 2) * 8 - 4, it.y + (i >> 1) * 6 - 3, (2.5 + (i % 3)) * s, 0, 6.3); ctx.fill(); } break;
      case 'pipe': // tuyau rouillé couché
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.v * 3.14);
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(-17 * s, -1, 34 * s, 8);
        ctx.fillStyle = '#5f6a74'; ctx.fillRect(-17 * s, -4 * s, 34 * s, 8 * s);
        ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(-17 * s, -4 * s, 34 * s, 2.5 * s);
        ctx.fillStyle = '#8b5a2b'; ctx.fillRect(-3 * s, -5 * s, 6 * s, 10 * s); ctx.restore(); break;

      /* ---------- Cimes de l'orage ---------- */
      case 'tesla': { // bobine de Tesla avec arc électrique animé
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(it.x + 3, it.y + 6, 11 * s, 6 * s, 0, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#3b3f63'; ctx.beginPath(); ctx.arc(it.x, it.y, 9 * s, 0, 6.3); ctx.fill();
        ctx.strokeStyle = '#c98f3b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(it.x, it.y, 9 * s, 0, 6.3); ctx.stroke();
        const glow = 0.4 + 0.4 * Math.sin(t * 6 + it.v * 9);
        ctx.fillStyle = `rgba(160,220,255,${glow * 0.5})`; ctx.beginPath(); ctx.arc(it.x, it.y, 15 * s, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#d8a657'; ctx.beginPath(); ctx.arc(it.x, it.y, 3.5 * s, 0, 6.3); ctx.fill();
        const k = Math.floor(t * 8 + it.v * 20), a = (k * 2.4) % 6.28; // arc qui change 8 fois par seconde
        ctx.strokeStyle = `rgba(200,235,255,${glow + 0.3})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(it.x, it.y);
        for (let i = 1; i <= 3; i++) ctx.lineTo(it.x + Math.cos(a + (i % 2 ? 0.4 : -0.4)) * i * 6 * s, it.y + Math.sin(a + (i % 2 ? 0.4 : -0.4)) * i * 6 * s);
        ctx.stroke(); break; }
      case 'cloud': // ombre / nuage bas, translucide
        ctx.fillStyle = 'rgba(235,230,255,.22)';
        ctx.beginPath(); ctx.ellipse(it.x, it.y, 26 * s, 12 * s, 0, 0, 6.3); ctx.ellipse(it.x + 16 * s, it.y - 4, 18 * s, 10 * s, 0, 0, 6.3); ctx.ellipse(it.x - 14 * s, it.y + 3, 16 * s, 9 * s, 0, 0, 6.3); ctx.fill(); break;
      case 'spark': // étincelles statiques
        ctx.fillStyle = `rgba(190,232,255,${0.35 + 0.45 * Math.sin(t * 5 + it.v * 20)})`;
        ctx.fillRect(it.x, it.y, 2, 2); ctx.fillRect(it.x + 8, it.y - 5, 2, 2); ctx.fillRect(it.x - 6, it.y + 7, 2, 2); break;
      case 'bolt': // impact de foudre : sol brûlé + zébrure
        ctx.fillStyle = 'rgba(15,12,35,.35)'; ctx.beginPath(); ctx.ellipse(it.x, it.y, 13 * s, 8 * s, 0, 0, 6.3); ctx.fill();
        ctx.strokeStyle = 'rgba(255,240,150,.55)'; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(it.x - 3, it.y - 8 * s); ctx.lineTo(it.x + 2, it.y - 2); ctx.lineTo(it.x - 2, it.y + 1); ctx.lineTo(it.x + 3, it.y + 8 * s); ctx.stroke(); break;
    }
  }

  /**
   * Dessine la scène.
   * @param scroll décalage vertical (voyage) ; @param fc centre de la forteresse (ou null) :
   * en combat, les éléments hauts proches de la forteresse sont masqués pour garder le terrain lisible.
   */
  function draw(ctx, scene, scroll, t, fc) {
    const th = scene.region.theme, W = scene.W, H = scene.H;
    ctx.fillStyle = th.ground; ctx.fillRect(0, 0, W, H);
    for (const it of scene.items) {
      const y = (it.y + scroll) % H;
      for (const yy of [y, y - H]) {
        if (yy < -40 || yy > H + 40) continue;
        if (fc && TALL[it.k] && Math.hypot(it.x - fc.x, yy - fc.y) < 130) continue;
        drawItem(ctx, { k: it.k, x: it.x, y: yy, s: it.s, v: it.v }, th, t);
      }
    }
  }

  /**
   * Dessine la scène RÉPÉTÉE à l'infini autour du rectangle `view`, pour que le décor couvre
   * tout l'écran même quand le monde de jeu est plus petit que le canvas (écran très haut ou large).
   *
   * Pourquoi c'est "propre" :
   *  - le sol est rempli une seule fois sur toute la zone (aucune couture entre les tuiles) ;
   *  - les tuiles se suivent sans recouvrement ni découpe : un décor qui dépasse du bord d'une
   *    tuile se prolonge naturellement sur la tuile voisine ;
   *  - toutes les taches de sol sont dessinées avant tous les décors, pour qu'une tache d'une
   *    tuile ne passe jamais par-dessus un arbre de la tuile voisine.
   *
   * @param scroll décalage vertical (voyage), sans limite : la répétition fait la boucle
   * @param fc     centre de la forteresse (ou null), comme pour draw()
   * @param view   zone à couvrir, en coordonnées du monde : { x0, y0, x1, y1 }
   */
  const TILE_MARGIN = 90; // plus grand rayon d'un élément (taches de sol : jusqu'à ~80)
  function drawTiled(ctx, scene, scroll, t, fc, view) {
    const th = scene.region.theme, W = scene.W, H = scene.H, M = TILE_MARGIN;
    if (!scene.blots) { // listes séparées, calculées une seule fois
      scene.blots = scene.items.filter((it) => it.k === 'blot');
      scene.decor = scene.items.filter((it) => it.k !== 'blot');
    }
    const pad = 24; // marge de sécurité pour le tremblement d'écran
    ctx.fillStyle = th.ground;
    ctx.fillRect(view.x0 - pad, view.y0 - pad, view.x1 - view.x0 + pad * 2, view.y1 - view.y0 + pad * 2);

    // indices des tuiles qui touchent la zone visible
    const i0 = Math.floor((view.x0 - M) / W), i1 = Math.floor((view.x1 + M) / W);
    const j0 = Math.floor((view.y0 - M - scroll) / H), j1 = Math.floor((view.y1 + M - scroll) / H);

    for (const list of [scene.blots, scene.decor]) { // 1) taches de sol, 2) décors
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          for (const it of list) {
            const x = it.x + i * W, y = it.y + scroll + j * H;
            if (x < view.x0 - M || x > view.x1 + M || y < view.y0 - M || y > view.y1 + M) continue;
            if (fc && TALL[it.k] && Math.hypot(x - fc.x, y - fc.y) < 130) continue;
            drawItem(ctx, { k: it.k, x, y, s: it.s, v: it.v }, th, t);
          }
        }
      }
    }
  }

  WF.Scenery = { build, draw, drawTiled };
})(window.WF = window.WF || {});
