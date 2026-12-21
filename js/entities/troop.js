/**
 * troop.js — Troupes : lanciers (mêlée), arbalétiers (distance), récolteurs (butin).
 *
 * Chaque troupe a un "poste" autour de la forteresse (calculé par Battle.layoutPosts).
 * Les stats dépendent du niveau du TYPE de troupe (partagé par tous les soldats du type).
 */
(function (WF) {
  'use strict';
  const B = WF.Balance, U = WF.Utils;

  const Troop = {
    create(type, level, x, y, post) {
      const d = B.troops[type];
      const t = {
        kind: 'troop', type, def: d, x, y, post: post || { x, y }, r: d.radius,
        hp: 1, maxHp: 1, dmg: 0, level, cd: 0, target: null, job: null, cargo: null,
        dead: false, face: -Math.PI / 2, anim: U.rand(0, 6), flash: 0, atk: 0, moving: false,
      };
      Troop.applyLevel(t, level, true);
      return t;
    },

    /** Applique les stats du niveau (en conservant le ratio de PV). */
    applyLevel(t, level, full) {
      const s = B.troopStats(t.type, level);
      const ratio = full ? 1 : t.hp / t.maxHp;
      t.level = level; t.maxHp = s.hp; t.hp = s.hp * ratio; t.dmg = s.dmg;
    },

    update(t, dt, b) {
      t.anim += dt; t.cd -= dt; t.moving = false;
      if (t.flash > 0) t.flash -= dt;
      if (t.atk > 0) t.atk -= dt;
      const d = t.def;



      // if (t.type === 'lancier') {
      //   // Cible : ennemi le plus proche de son poste, dans le rayon d'aggro
      //   if (!t.target || t.target.dead || U.dist(t.target.x, t.target.y, t.post.x, t.post.y) > d.leash) {
      //     t.target = b.nearestEnemy(t.post.x, t.post.y, d.aggro);
      //   }
      //   if (t.target) {
      //     const e = t.target;
      //     const dist = U.dist(t.x, t.y, e.x, e.y);
      //     if (dist > d.range + e.r + t.r) U.moveToward(t, e.x, e.y, d.speed, dt);
      //     else {
      //       t.face = U.angle(t.x, t.y, e.x, e.y);
      //       if (t.cd <= 0) { t.cd = d.interval; t.atk = 0.18; b.hurtEnemy(e, t.dmg); b.spark(e.x, e.y, '#ffffff'); }
      //     }
      //   } else if (U.dist(t.x, t.y, t.post.x, t.post.y) > 2) U.moveToward(t, t.post.x, t.post.y, d.speed, dt);
      //   else t.face = -Math.PI / 2;

      if (t.type === 'lancier') {
        // CIBLE PRIORITAIRE
        const focus = b.focusEnemy && !b.focusEnemy.dead
          ? b.focusEnemy
          : null;
        if (focus) {
          // Poursuivre l'ennemi sélectionné
          const dist = U.dist(t.x, t.y, focus.x, focus.y);
          if (dist > d.range + focus.r + t.r) {
            U.moveToward(
              t,
              focus.x,
              focus.y,
              d.speed,
              dt
            );
          } else {
            // Attaquer une fois à portée
            t.face = U.angle(t.x, t.y, focus.x, focus.y);
            if (t.cd <= 0) {
              t.cd = d.interval;
              t.atk = 0.18;
              b.hurtEnemy(focus, t.dmg);
              b.spark(focus.x, focus.y, '#ffffff');
            }
          }
        } else {
          // COMPORTEMENT NORMAL
          if (
            !t.target ||
            t.target.dead ||
            U.dist(t.target.x, t.target.y, t.post.x, t.post.y) > d.leash
          ) {
            t.target = b.nearestEnemy(
              t.post.x,
              t.post.y,
              d.aggro
            );
          }
          if (t.target) {
            const e = t.target;
            const dist = U.dist(t.x, t.y, e.x, e.y);
            if (dist > d.range + e.r + t.r) {
              U.moveToward(t, e.x, e.y, d.speed, dt);
            } else {
              t.face = U.angle(t.x, t.y, e.x, e.y);
              if (t.cd <= 0) {
                t.cd = d.interval;
                t.atk = 0.18;
                b.hurtEnemy(e, t.dmg);
                b.spark(e.x, e.y, '#ffffff');
              }
            }
          } else if (
            U.dist(t.x, t.y, t.post.x, t.post.y) > 2
          ) {
            U.moveToward(
              t,
              t.post.x,
              t.post.y,
              d.speed,
              dt
            );
          } else {
            t.face = -Math.PI / 2;
          }
        }


      // } else if (t.type === 'arbaletier') {
      //   const e = b.nearestEnemy(t.x, t.y, d.range);
      //   if (e) {
      //     t.face = U.angle(t.x, t.y, e.x, e.y);
      //     if (t.cd <= 0) {
      //       t.cd = d.interval; t.atk = 0.15;
      //       b.addProjectile({ kind: 'arrow', team: 'player', x: t.x, y: t.y, target: e, speed: d.projSpeed, dmg: t.dmg });
      //     }
      //   } else if (U.dist(t.x, t.y, t.post.x, t.post.y) > 2) U.moveToward(t, t.post.x, t.post.y, d.speed, dt);

      } else if (t.type === 'arbaletier') {
      // Ennemi sélectionné par le joueur
      const focus = b.focusEnemy && !b.focusEnemy.dead
        ? b.focusEnemy
        : null;
      // Cible prioritaire ou ciblage automatique
      const e = focus || b.nearestEnemy(t.x, t.y, d.range);
      if (e) {
        const dist = U.dist(t.x, t.y, e.x, e.y);
        // Orientation vers la cible
        t.face = U.angle(t.x, t.y, e.x, e.y);
        // Si une cible prioritaire est hors de portée,
        // l'arbalétrier se rapproche
        if (focus && dist > d.range) {
          U.moveToward(
            t,
            e.x,
            e.y,
            d.speed,
            dt
          );
        } else if (dist <= d.range && t.cd <= 0) {
          // Tir à distance
          t.cd = d.interval;
          t.atk = 0.15;
          b.addProjectile({
            kind: 'arrow',
            team: 'player',
            x: t.x,
            y: t.y,
            target: e,
            speed: d.projSpeed,
            dmg: t.dmg
          });
        }
      } else if (
        U.dist(t.x, t.y, t.post.x, t.post.y) > 2
      ) {
        // Retour au poste habituel
        U.moveToward(
          t,
          t.post.x,
          t.post.y,
          d.speed,
          dt
        );
      }
        
        
      } else { // récolteur
          const homeX = t.home?.x ?? b.fort.x;
          const homeY = t.home?.y ?? b.fort.y;

          // TRANSPORT VERS LA FORTERESSE
          if (t.cargo) {

            U.moveToward(t, homeX, homeY, d.speed, dt);

            // Le drop suit le récolteur
            t.cargo.x = t.x;
            t.cargo.y = t.y;

            // Livraison au centre
            if (U.dist(t.x, t.y, homeX, homeY) < 6) {

              const cargo = t.cargo;

              // Affichage du gain au centre
              cargo.x = homeX;
              cargo.y = homeY;

              cargo.deliveredByHarvester = true;
              b.collectDrop(cargo, 1);

              t.cargo = null;
            }

            return;
          }

          // Vérifier la cible
          if (t.job && t.job.gone) {
            t.job = null;
          }

          // Chercher une ressource
          if (!t.job) {
            const drop = b.pickDrop(t);

            if (drop) {
              drop.claimed = t;
              t.job = drop;
            }
          }

          // Aller ramasser la ressource
          if (t.job) {

            U.moveToward(
              t,
              t.job.x,
              t.job.y,
              d.speed,
              dt
            );

            if (U.dist(t.x, t.y, t.job.x, t.job.y) < 6) {

              const drop = t.job;

              if (WF.Drop.pickup(drop, t)) {
                t.job = null;
              }
            }

          } else {

            // Retour sans chargement
            if (U.dist(t.x, t.y, homeX, homeY) > 2) {
              U.moveToward(t, homeX, homeY, d.speed, dt);
            }
          }
        }
    },
  };



  WF.Troop = Troop;
})(window.WF = window.WF || {});
