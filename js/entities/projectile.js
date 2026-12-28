/**
 * projectile.js — Projectiles (flèches, boulets, obus de mortier, fioles d'huile, crachats, obus)
 * et nappes d'huile au sol.
 */
(function (WF) {
  'use strict';

  /** Hauteur de l'arc de vol (purement visuel) selon le type de projectile. */
  const ARC = { arrow: 0, ball: 38, flask: 30, acid: 10, shell: 30, mortar: 70, 'bomber-bomb': 22, };
  // (mortar : valeur par défaut ; le mortier la remplace par `arc` calculé selon la distance)

  const Projectile = {
    /** opts : kind, team, x, y, (target | tx,ty), speed, dmg, splash?, puddle? */
    create(opts) {

      const p = Object.assign({
        dead: false,
        arc: ARC[opts.kind] || 0
      }, opts);

      // Accepter les deux formats de coordonnées
      // utilisés par les différents projectiles.
      if (p.target) {
        p.tx = p.target.x;
        p.ty = p.target.y;
      } else {
        p.tx = p.tx ?? p.targetX;
        p.ty = p.ty ?? p.targetY;
      }

      // Sécurité : éviter les coordonnées invalides
      if (!Number.isFinite(p.tx) || !Number.isFinite(p.ty)) {
        console.error('Projectile sans destination valide :', opts);
        p.dead = true;
        return p;
      }

      // Distance initiale
      p.total = Math.max(
        1,
        Math.hypot(p.tx - p.x, p.ty - p.y)
      );

      p.prog = 0;

      // Orientation du projectile
      p.ang = Math.atan2(
        p.ty - p.y,
        p.tx - p.x
      );

      return p;
    },

    update(p, dt, b) {
      // Projectiles "à tête chercheuse" : suivent leur cible tant qu'elle est valide
      if (p.target && b.isTargetable(p.target)) { p.tx = p.target.x; p.ty = p.target.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
      const step = p.speed * dt;
      p.ang = Math.atan2(dy, dx);
      if (d <= step + 0.5) { Projectile.impact(p, b); p.dead = true; return; }
      p.x += (dx / d) * step; p.y += (dy / d) * step;
      p.prog = Math.min(1, Math.max(0, 1 - d / p.total));
    },

    impact(p, b) {
      switch (p.kind) {

        // =====================================
        // FLÈCHES
        // =====================================

        case 'arrow':
          if (p.target && !p.target.dead) {
            b.hurtEnemy(
              p.target,
              p.dmg,
              false,
              p.source
            );
          }
          break;

        // =====================================
        // CANONS ET MORTIERS
        // =====================================

        case 'ball':
        case 'mortar':

          b.explode(
            p.tx,
            p.ty,
            p.splash,
            p.dmg,
            p.source
          );

          break;


        // =====================================
        // BOMBES DES BOMBARDIERS
        // =====================================

        case 'bomber-bomb': {

          const cfg = WF.Balance.troops.bombardier;

          // Dégâts appliqués uniquement à l'impact
          b.explode(
            p.tx,
            p.ty,
            p.splash,
            p.dmg,
            p.source
          );

          // Fumée sombre
          b.puff(
            p.tx,
            p.ty,
            '#555555',
            cfg.impactParticles || 20
          );

          // Fumée orangée
          b.puff(
            p.tx,
            p.ty,
            '#d99445',
            Math.floor((cfg.impactParticles || 20) * 0.5)
          );

          // Étincelles
          for (let i = 0; i < (cfg.impactSparks || 4); i++) {
            b.spark(
              p.tx,
              p.ty,
              '#ffd36a'
            );
          }

          // Ondes de choc
          for (let i = 0; i < (cfg.impactRings || 2); i++) {

            const life = 0.35 + i * 0.12;

            b.fx.push({
              t: 'ring',

              x: p.tx,
              y: p.ty,

              life,
              max: life,

              size: p.splash * (0.7 + i * 0.3),

              color: i === 0
                ? '#ffcf70'
                : '#ff7b35'
            });
          }

          // Tremblement
          b.shake = Math.max(
            b.shake,
            cfg.impactShake || 0.25
          );

          break;
        }

        // =====================================
        // HUILE
        // =====================================

        case 'flask':

          b.addPuddle(
            p.tx,
            p.ty,
            {
              ...p.puddle,

              // Origine des dégâts de la flaque
              source: p.source
            }
          );

          break;

        // =====================================
        // PROJECTILES ENNEMIS
        // =====================================

        default:

          if (p.target && b.isTargetable(p.target)) {
            b.hurtAlly(p.target, p.dmg);
          }

          b.spark(
            p.tx,
            p.ty,
            p.kind === 'acid' ? '#b6e04a' : '#ffb347'
          );
      }
    },
  };

  const Puddle = {
    create(x, y, o) {
      return {
        x,
        y,

        r: o.r,
        dmg: o.dmg,

        tick: o.tick,
        tickT: 0,

        life: o.duration,
        max: o.duration,

        slow: o.slow,

        // Origine des dégâts
        source: o.source || null,

        dead: false
      };
    },
    update(p, dt, b) {
      p.life -= dt;
      if (p.life <= 0) { p.dead = true; return; }
      p.tickT -= dt;
      const doTick = p.tickT <= 0;
      if (doTick) p.tickT = p.tick;
      for (const e of b.enemies) {
        if (e.dead || Math.hypot(e.x - p.x, e.y - p.y) > p.r + e.r * 0.5) continue;
        e.slow = 0.3; e.slowF = Math.min(e.slowF, 1 - p.slow);
        if (doTick) {
          b.hurtEnemy(
            e,
            p.dmg,
            true,
            p.source
          );
        } // l'huile brûlante ignore l'armure
      }
    },
  };

  WF.Projectile = Projectile;
  WF.Puddle = Puddle;
})(window.WF = window.WF || {});
