/**
 * building.js — Bâtiments défensifs déplaçables : canon, mortier, lance-huile, rempart.
 *
 * L'objet runtime est lié à un "slot" de l'état du jeu par son `id` : il garde ses
 * PV / sa cadence quand on l'améliore ou le déplace.
 */
(function (WF) {
  'use strict';
  const B = WF.Balance, U = WF.Utils;

  const Building = {
    create(slotObj, index, pos) {
      const d = B.buildings[slotObj.type];
      const bd = {
        kind: 'building', id: slotObj.id, type: slotObj.type, def: d, level: 0, slot: index,
        x: pos.x, y: pos.y, r: d.radius, hp: 1, maxHp: 1, dmg: 0,
        cd: 0, disabled: false, aim: -Math.PI / 2, flash: 0, recoil: 0,
      };
      Building.applyLevel(bd, slotObj.level, true);
      return bd;
    },

    applyLevel(bd, level, full) {
      const s = B.buildingStats(bd.type, level);
      const ratio = full ? 1 : bd.hp / bd.maxHp;
      bd.level = level; bd.maxHp = s.hp; bd.hp = s.hp * ratio; bd.dmg = s.dmg;
    },

    /** Ennemi vivant le plus proche dont la distance est comprise entre minRange et range. */
    pickInBand(bd, b, focus) {
      const d = bd.def, min = d.minRange || 0;
      const ok = (e) => {
        if (!e || e.dead) return false;
        const k = U.dist(bd.x, bd.y, e.x, e.y);
        return k >= min && k <= d.range;
      };
      if (ok(focus)) return focus;               // cible désignée par le joueur, si valide
      let best = null, bk = Infinity;
      for (const e of b.enemies) {
        if (!ok(e)) continue;
        const k = U.dist(bd.x, bd.y, e.x, e.y);
        if (k < bk) { bk = k; best = e; }
      }
      return best;
    },

    update(bd, dt, b) {
      bd.cd -= dt;
      if (bd.flash > 0) bd.flash -= dt;
      if (bd.recoil > 0) bd.recoil -= dt;
      if (bd.disabled) return;
      const d = bd.def;

      if (bd.type === 'rempart') {
        bd.hp = Math.min(bd.maxHp, bd.hp + bd.maxHp * d.regen * dt);
        return;
      }

      // CIBLAGE PRIORITAIRE DES BÂTIMENTS
      const focus = b.focusEnemy && !b.focusEnemy.dead
        ? b.focusEnemy
        : null;
      // Distance entre le bâtiment et la cible
      const focusDist = focus
        ? U.dist(bd.x, bd.y, focus.x, focus.y)
        : Infinity;
      // Attaquer prioritairement la cible sélectionnée si elle est dans la portée du bâtiment
      // Le mortier a une portée minimale : il cherche donc dans une "couronne" [minRange, range].
      const e = bd.type === 'mortier'
        ? Building.pickInBand(bd, b, focus)
        : focus && focusDist <= d.range
          ? focus
          : b.nearestEnemy(bd.x, bd.y, d.range);
      if (!e) return;

      bd.aim = Math.atan2(e.y - bd.y, e.x - bd.x);
      if (bd.cd > 0) return;
      // Point de départ du tir : le mortier tire depuis la bouche de son tube (vers le haut).
      const mx = bd.type === 'mortier' ? bd.x : bd.x + Math.cos(bd.aim) * 16;
      const my = bd.type === 'mortier' ? bd.y - d.muzzleOffset : bd.y + Math.sin(bd.aim) * 16;


      // BONUS DE CADENCE DES BÂTIMENTS

      // Vérifier si la surchauffe est active
      const overdrive =
        b.game.selectedAbility === 'overdrive' &&
        b.ability.active > 0;

      // Multiplicateur de cadence
      const multiplier = overdrive
        ? B.abilities.overdrive.fireRateMultiplier
        : 1;



      // Calcul du temps entre deux tirs
      bd.cd = d.interval / multiplier; bd.recoil = 0.2;
      if (bd.type === 'canon') {
        // Tir anticipé : on vise là où l'ennemi sera à l'arrivée du boulet
        const dist = Math.hypot(e.x - bd.x, e.y - bd.y), flight = dist / 260;
        b.addProjectile({
          kind: 'ball', 
          team: 'player', 
          source: {
            category: 'building',
            type: bd.type
          },
          x: mx, 
          y: my, 
          tx: e.x + e.vx * flight, 
          ty: e.y + e.vy * flight,
          speed: 260, 
          dmg: bd.dmg, 
          splash: d.splash,
        });
        b.puff(mx, my, '#9a9a9a', 4);
      } else if (bd.type === 'mortier') {
        // Tir anticipé + trajectoire en cloche : la hauteur dépend de la distance
        // (arcRatio / arcMin / arcMax dans balance.js).
        const dist = Math.hypot(e.x - bd.x, e.y - bd.y), flight = dist / d.projSpeed;
        const tx = e.x + e.vx * flight, ty = e.y + e.vy * flight;
        const arc = Math.max(d.arcMin, Math.min(d.arcMax, Math.hypot(tx - mx, ty - my) * d.arcRatio));
        b.addProjectile({
          kind: 'mortar', 
          team: 'player', 
          source: {
            category: 'building',
            type: bd.type
          },
          x: mx, 
          y: my, 
          tx, 
          ty,
          speed: d.projSpeed, 
          dmg: bd.dmg, 
          splash: d.splash, 
          arc, 
          marker: d.targetMarker,
        });
        b.puff(mx, my, '#9a9a9a', 8);
      } else { // lance-huile
        const dist = Math.hypot(e.x - bd.x, e.y - bd.y), flight = dist / 200;
        b.addProjectile({
          kind: 'flask', 
          team: 'player', 
          source: {
            category: 'building',
            type: bd.type
          },
          x: mx, 
          y: my, 
          tx: e.x + e.vx * flight, 
          ty: e.y + e.vy * flight,
          speed: 200, 
          dmg: bd.dmg,
          puddle: { r: d.puddle, dmg: bd.dmg, tick: d.tick, duration: d.duration, slow: d.slow },
        });
      }
    },
  };

  WF.Building = Building;
})(window.WF = window.WF || {});
