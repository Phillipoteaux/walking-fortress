/**
 * scenery.js — Décors par région (plaines, marais, canyons, cratère).
 *
 * Une "scène" est une liste d'éléments (taches de sol + décorations) générée de
 * façon déterministe à partir de la région. Pendant le voyage, la scène défile
 * verticalement (boucle) ; une fois la forteresse posée, elle est immobile.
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
  const TALL = { tree: 1, rock: 1, cactus: 1, pond: 1, lava: 1, vent: 1 }; // masqués près de la forteresse en combat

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
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.v * 6); ctx.fillStyle = 'rgba(160,100,50,.75)';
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
        ctx.fillStyle = th.deco === 'crater' ? '#3a2626' : '#a3745a'; ctx.beginPath();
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

  WF.Scenery = { build, draw };
})(window.WF = window.WF || {});
