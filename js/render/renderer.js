/**
 * renderer.js — Orchestration du dessin sur le canvas.
 *
 * Gère : mise à l'échelle (mobile, DPR, bandes noires), conversion écran -> monde, scène de combat, scène de voyage (forteresse qui marche), fond animé des menus.
 */
(function (WF) {
  'use strict';
  const C = WF.Const, S = WF.Sprites, U = WF.Utils;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d');
      this.cw = 0; this.ch = 0; this.dpr = 1; this.scale = 1; this.ox = 0; this.oy = 0;
      this.insetTop = 0; this.insetBottom = 0;   // hauteur du HUD / de la barre du bas qui recouvrent le canvas (px)
      this.world = C.makeWorld(540);
      this.scene = null;
      this.rangeSlot = null; // Bâtiment dont la portée est affichée
    }

    /** Adapte le canvas à la zone visible (appelé au redimensionnement). */
    resize() {
      const r = this.canvas.parentElement.getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 1.5); //nb de px dans les dessins
      this.cw = r.width; this.ch = r.height;
      this.canvas.width = Math.round(this.cw * this.dpr); this.canvas.height = Math.round(this.ch * this.dpr);
      this.canvas.style.width = this.cw + 'px'; this.canvas.style.height = this.ch + 'px';
      this.measureInsets(r);
      this.fit();
    }

    /**
     * Mesure ce que le HUD (haut) et la barre du bas (#bar) recouvrent du canvas.
     * Ces éléments sont masqués (display:none) hors combat : on les rend le temps de la mesure
     * (invisibles), pour que le monde ait la MÊME disposition sur le titre, le trajet et le combat.
     */
    measureInsets(canvasRect) {
      const measure = (id, display) => {
        const el = document.getElementById(id);
        if (!el) return null;
        const saved = el.style.cssText;
        el.style.setProperty('display', display, 'important');
        el.style.setProperty('visibility', 'hidden', 'important');
        const rect = el.getBoundingClientRect();
        el.style.cssText = saved;
        return rect;
      };
      const hud = measure('hud', 'block'), bar = measure('bar', 'flex');
      this.insetTop = hud ? Math.max(0, hud.bottom - canvasRect.top) : 0;
      this.insetBottom = bar ? Math.max(0, canvasRect.bottom - bar.top) : 0;
    }

    /** Pose le monde dans la zone libre (entre le HUD et la barre du bas), centré. */
    fit() {
      const w = this.world, availH = Math.max(1, this.ch - this.insetTop - this.insetBottom);
      this.scale = Math.min(this.cw / w.W, availH / w.H);
      this.ox = (this.cw - w.W * this.scale) / 2;
      this.oy = this.insetTop + (availH - w.H * this.scale) / 2;
    }
    setWorld(world) { this.world = world; this.scene = null; this.fit(); }

    /** Hauteur de monde idéale pour la zone libre de l'écran actuel (mobile : la remplit). */
    idealWorld() { return C.makeWorld(((this.ch - this.insetTop - this.insetBottom) / Math.max(1, this.cw)) * C.W); }

    /** Convertit des coordonnées écran (clientX/Y) en coordonnées du monde. */
    toWorld(cx, cy) {
      const r = this.canvas.getBoundingClientRect();
      return { x: (cx - r.left - this.ox) / this.scale, y: (cy - r.top - this.oy) / this.scale };
    }

    /** Zone du canvas visible, exprimée en coordonnées du monde (peut dépasser le rectangle du monde). */
    visibleWorld() {
      const k = this.scale || 1;
      return { x0: -this.ox / k, y0: -this.oy / k, x1: (this.cw - this.ox) / k, y1: (this.ch - this.oy) / k };
    }

    /**
     * Début d'image : efface, applique l'échelle et un éventuel tremblement.
     * Pas de clip sur le monde : le décor est répété pour couvrir tout l'écran (voir Scenery.drawTiled).
     */
    begin(shake) {
      const ctx = this.ctx, k = this.scale * this.dpr;
      ctx.restore(); ctx.save();   // repart d'un état propre à chaque image (sans effet à la 1re image)
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = '#1c120b'; ctx.fillRect(0, 0, this.cw, this.ch);
      const sx = shake ? (Math.random() - 0.5) * shake * 10 : 0, sy = shake ? (Math.random() - 0.5) * shake * 10 : 0;
      ctx.setTransform(k, 0, 0, k, this.ox * this.dpr + sx, this.oy * this.dpr + sy);
    }

    ensureScene(region) {
      const w = this.world;
      if (!this.scene || this.scene.region !== region || this.scene.H !== w.H) this.scene = WF.Scenery.build(region, w.W, w.H);
    }

    /* ============================== Combat ============================== */
    drawBattle(b, view) {
      const ctx = this.ctx;
      const t = view.time;
      const w = this.world;

      // Préparer le Canvas
      this.begin(b.shake);

      // Charger le décor de la région
      this.ensureScene(b.region);

      // Dessiner le décor, répété pour couvrir toute la hauteur de l'écran
      WF.Scenery.drawTiled(ctx, this.scene, 0, t, w.fc, this.visibleWorld());

      // 1. PATTES DERRIÈRE LES EMPLACEMENTS
      WF.FortressDraw.draw(ctx, w.fc.x, w.fc.y, {
        th: b.game.th,
        t,
        walk: 0,
        planted: 1,
        hpRatio: b.fort.hp / b.fort.maxHp,
        flash: b.fort.flash,
        layer: 'legs'
      });


      // 2. EMPLACEMENTS DE CONSTRUCTION
      const unlocked = b.game.slotCount();
      const hint = b.phase === 'prep' || b.phase === 'intermission';
      w.slots.forEach((pos, i) => {
        S.drawSlot(ctx, pos, {
          locked: i >= unlocked,
          empty: !b.game.slots[i],
          hint,
          selected: view.selectedSlot === i,
          t
        });
      });


      // 3. CORPS DE LA FORTERESSE
      WF.FortressDraw.draw(ctx, w.fc.x, w.fc.y, {
        th: b.game.th,
        t,
        walk: 0,
        planted: 1,
        hpRatio: b.fort.hp / b.fort.maxHp,
        flash: b.fort.flash,

        // Animation du canon central
        aim: b.fort.cannonAim || 0,
        recoil: b.fort.cannonRecoil || 0,

        // Fumée renforcée pendant la surchauffe
        smokeMultiplier:
          b.game.selectedAbility === 'overdrive' &&
          b.ability?.active > 0
            ? WF.Balance.abilities.overdrive.smokeMultiplier
            : 1,

        layer: 'body'
      });


      // 4. BÂTIMENTS CONSTRUITS
      for (const bd of b.buildings) {
        S.drawBuilding(ctx, bd, w.fc);
      }
      

      // AFFICHAGE DE LA PORTÉE DU BÂTIMENT ==============================

      // Emplacement actuellement sélectionné
      const selectedSlot = this.rangeSlot;

      // Vérifie qu'un emplacement est sélectionné
      if (selectedSlot !== null && selectedSlot !== undefined) {

        // Recherche le bâtiment correspondant
        const selectedBuilding = b.buildings.find(
          bd => bd.slot === selectedSlot
        );

        // Affiche la portée uniquement si le bâtiment en possède une
        if (selectedBuilding && selectedBuilding.def.range > 0) {

          const range = selectedBuilding.def.range;
          // Portée minimale (ex. mortier) : zone proche où le bâtiment ne peut pas tirer
          const minRange = selectedBuilding.def.minRange || 0;
          const bx = selectedBuilding.x, by = selectedBuilding.y;

          ctx.save();

          // Zone de tir : disque, ou couronne s'il y a une portée minimale (règle even-odd)
          ctx.fillStyle = 'rgba(255,190,80,0.10)';
          ctx.strokeStyle = 'rgba(255,190,80,0.65)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bx, by, range, 0, Math.PI * 2);
          if (minRange > 0) { ctx.moveTo(bx + minRange, by); ctx.arc(bx, by, minRange, 0, Math.PI * 2); }
          ctx.fill('evenodd');
          ctx.beginPath(); ctx.arc(bx, by, range, 0, Math.PI * 2); ctx.stroke();   // contour extérieur seul

          // Zone morte : rouge, bord en pointillés
          if (minRange > 0) {
            ctx.fillStyle = 'rgba(255,70,50,0.22)';
            ctx.strokeStyle = 'rgba(255,100,80,0.8)';
            ctx.setLineDash([6, 5]);
            ctx.beginPath();
            ctx.arc(bx, by, minRange, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();
        }
      }


      for (const p of b.puddles) S.drawPuddle(ctx, p, t);
      for (const d of b.drops) {

        // Afficher uniquement les ressources au sol
        if (!d.carriedBy && !d.gone) {
          S.drawDrop(ctx, d, t);
        }
      }

      // unités triées par profondeur (y) pour un rendu cohérent en vue plongeante
      const units = [];
      for (const tr of b.troops) if (!tr.dead) units.push(tr);
      for (const e of b.enemies) units.push(e);
      units.sort((a, c) => a.y - c.y);
      for (const u of units) { if (u.kind === 'enemy') S.drawEnemy(ctx, u, b.region.theme, t); else S.drawTroop(ctx, u); }

      // INDICATEUR DE CIBLE PRIORITAIRE
      const focus = b.focusEnemy;
      if (focus && !focus.dead) {
        ctx.save();
        ctx.translate(focus.x, focus.y);

        // Pulsation légère
        const pulse = Math.sin(t * 5) * 2;
        const ringR = focus.r + 7 + pulse;

        // Cercle rouge autour de l'ennemi
        ctx.strokeStyle = '#ff3b30';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // 4 repères ovales (haut, droite, bas, gauche)
        ctx.fillStyle = '#ff3b30';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.ellipse(ringR, 0, 5.5, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.rotate(Math.PI / 2);
        }

        ctx.restore();
      }

      for (const p of b.projectiles) S.drawProjectile(ctx, p);
      
      // PROJECTILES DE BOMBARDEMENT

      for (const shot of b.specialShots) {

        const p = Math.min(
          1,
          shot.elapsed / shot.duration
        );

        // Trajectoire légèrement arquée
        const arcHeight =
          Math.sin(p * Math.PI) * shot.flightHeight;

        const x = shot.x;
        const y = shot.y - arcHeight;

        const r = shot.projectileRadius;

        ctx.save();

        // =====================================
        // 1. TRAÎNÉE DE FUMÉE
        // =====================================

        const dx = shot.targetX - shot.startX;
        const dy = shot.targetY - shot.startY;

        const length = Math.hypot(dx, dy) || 1;

        const ux = dx / length;
        const uy = dy / length;

        for (let i = 1; i <= 5; i++) {

          const distance = i * 9;

          ctx.fillStyle = `rgba(80,75,70,${0.25 * (1 - i / 6)})`;

          ctx.beginPath();

          ctx.arc(
            x - ux * distance,
            y - uy * distance,
            r * (0.4 + i * 0.12),
            0,
            Math.PI * 2
          );

          ctx.fill();
        }

        // =====================================
        // 2. OMBRE DU BOULET
        // =====================================

        ctx.fillStyle = 'rgba(0,0,0,0.3)';

        ctx.beginPath();
        ctx.ellipse(
          shot.x + 5,
          shot.y + 6,
          r,
          r * 0.5,
          0,
          0,
          Math.PI * 2
        );

        ctx.fill();

        // =====================================
        // 3. BOULET MÉTALLIQUE
        // =====================================

        ctx.fillStyle = '#30363b';
        ctx.strokeStyle = '#111417';
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // =====================================
        // 4. REFLET MÉTALLIQUE
        // =====================================

        ctx.fillStyle = '#929ba0';

        ctx.beginPath();
        ctx.ellipse(
          x - r * 0.3,
          y - r * 0.35,
          r * 0.35,
          r * 0.2,
          -0.5,
          0,
          Math.PI * 2
        );

        ctx.fill();

        // =====================================
        // 5. ANNEAU CUIVRÉ
        // =====================================

        ctx.strokeStyle = '#c9973f';
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
      }
      for (const f of b.fx) S.drawFx(ctx, f);
      for (const f of b.floats) S.drawFloat(ctx, f);

      this.drawBanner(b);
    }

    // La barre de vie du boss est un élément DOM (#boss-bar) géré par Screens.updateBossBar().

    drawBanner(b) {
      if (!b.banner) return;
      const ctx = this.ctx, a = Math.min(1, b.banner.t * 2);
      ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.font = 'bold 24px Georgia, serif'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(30,18,10,.9)';
      ctx.strokeText(b.banner.text, this.world.W / 2, this.world.H * 0.3); ctx.fillStyle = b.banner.color; ctx.fillText(b.banner.text, this.world.W / 2, this.world.H * 0.3);
      ctx.font = '13px system-ui, sans-serif'; ctx.lineWidth = 3;
      ctx.strokeText(b.banner.sub, this.world.W / 2, this.world.H * 0.3 + 22); ctx.fillStyle = '#fff'; ctx.fillText(b.banner.sub, this.world.W / 2, this.world.H * 0.3 + 22);
      ctx.globalAlpha = 1;
    }

    /* ============================== Voyage / menus ============================== */
    /**
     * Forteresse qui marche sur un décor qui défile.
     * @param o { region, time, walk (0..1), planted (0..1), th, label?, scroll }
     */
    drawTravel(o) {
      const ctx = this.ctx, w = this.world;
      this.begin(o.shake || 0);
      this.ensureScene(o.region);
      WF.Scenery.drawTiled(ctx, this.scene, o.scroll, o.time, null, this.visibleWorld());
      // poussière soulevée par les pattes
      if (o.walk > 0.2) {
        for (let i = 0; i < 6; i++) {
          const p = (o.time * 1.2 + i / 6) % 1, sx = i % 2 ? 1 : -1;
          ctx.fillStyle = `rgba(230,210,170,${0.35 * (1 - p)})`; ctx.beginPath(); ctx.arc(w.fc.x + sx * (70 + (i % 3) * 8), w.fc.y + 60 + p * 40, 5 + p * 9, 0, 6.3); ctx.fill();
        }
      }
      WF.FortressDraw.draw(ctx, w.fc.x, w.fc.y, {
        th: o.th,
        t: o.time,
        walk: o.walk,
        planted: o.planted,
        lift: o.lift,
        hpRatio: 1,
        flash: 0,

        // Fumée normale pendant tous les déplacements
        smokeMultiplier: 1
      });
      if (o.dust) {   // onde de poussière à l'atterrissage
        ctx.strokeStyle = `rgba(240,220,180,${0.7 * (1 - o.dust)})`; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(w.fc.x, w.fc.y + 10, 90 + o.dust * 120, 70 + o.dust * 90, 0, 0, 6.3); ctx.stroke();
      }
    }
  }

  WF.Renderer = Renderer;
})(window.WF = window.WF || {});
