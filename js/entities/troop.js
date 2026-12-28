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
        hp: 1, maxHp: 1, dmg: 0, level, cd: 0, target: null, job: null, cargo: null, flying: false, smokeParticles: [], smokeTimer: 0, 
        flightState: 'idle', wingParticles: [], wingParticleTimer: 0, dead: false, face: -Math.PI / 2, anim: U.rand(0, 6), flash: 0, atk: 0, moving: false,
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
          } 
          else {
            // Attaquer une fois à portée
            t.face = U.angle(t.x, t.y, focus.x, focus.y);
            if (t.cd <= 0) {
              t.cd = d.interval;
              t.atk = 0.18;
              b.hurtEnemy(
                focus,
                t.dmg,
                false,
                {
                  category: 'troop',
                  type: t.type
                }
              );
              b.spark(focus.x, focus.y, '#ffffff');
            }
          }
        } 
        else {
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
                b.hurtEnemy(
                  e,
                  t.dmg,
                  false,
                  {
                    category: 'troop',
                    type: t.type
                  }
                );
                b.spark(e.x, e.y, '#ffffff');
              }
            }
          } 
          else if (
            U.dist(t.x, t.y, t.post.x, t.post.y) > 2
          ) {
            U.moveToward(
              t,
              t.post.x,
              t.post.y,
              d.speed,
              dt
            );
          } 
          else {
            t.face = -Math.PI / 2;
          }
        }


      } 
      else if (t.type === 'arbaletier') {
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
        } 
        else if (dist <= d.range && t.cd <= 0) {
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
            dmg: t.dmg,
            // Origine des dégâts
            source: {
              category: 'troop',
              type: t.type
            }
          });
        }
      } 
      else if (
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
        
        
      } else if (t.type === 'bombardier') {

        // =====================================
        // IA DU BOMBARDIER
        // =====================================

        const oldX = t.x;
        const oldY = t.y;

        // Initialisation de sécurité
        t.flightState ||= 'idle';

        // =====================================
        // 1. VÉRIFIER LA CIBLE
        // =====================================

        if (
          t.flightState === 'attack' &&
          (!t.target || t.target.dead)
        ) {

          // Cible éliminée : retour obligatoire
          t.target = null;
          t.flightState = 'return';
        }

        // =====================================
        // 2. REPOS : CHERCHER UNE CIBLE
        // =====================================

        if (t.flightState === 'idle') {

          const focus =
            b.focusEnemy && !b.focusEnemy.dead
              ? b.focusEnemy
              : null;

          const enemy = focus ||
            b.nearestEnemy(t.x, t.y, d.range);

          if (enemy) {

            t.target = enemy;
            t.flightState = 'attack';

          }
        }

        // =====================================
        // 3. ATTAQUER LA CIBLE
        // =====================================

        if (t.flightState === 'attack' && t.target) {

          const enemy = t.target;

          const distance = U.dist(
            t.x,
            t.y,
            enemy.x,
            enemy.y
          );

          t.flying = true;

          // Se rapprocher
          if (distance > d.attackDistance) {

            U.moveToward(
              t,
              enemy.x,
              enemy.y,
              d.speed,
              dt
            );

          } else if (t.cd <= 0) {

            // Largage de la bombe
            t.cd = d.interval;
            t.atk = 0.2;

            b.dropBomberBomb(t, enemy);
          }
        }

        // =====================================
        // 4. RETOUR OBLIGATOIRE
        // =====================================

        if (t.flightState === 'return') {

          const distance = U.dist(
            t.x,
            t.y,
            t.post.x,
            t.post.y
          );

          if (distance > d.returnDistance) {

            t.flying = true;

            U.moveToward(
              t,
              t.post.x,
              t.post.y,
              d.speed,
              dt
            );

          } else {

            // Retour terminé
            t.x = t.post.x;
            t.y = t.post.y;

            t.flying = false;
            t.flightState = 'idle';
          }
        }

        // =====================================
        // 5. ORIENTATION SELON LE MOUVEMENT
        // =====================================

        const dx = t.x - oldX;
        const dy = t.y - oldY;

        if (Math.hypot(dx, dy) > 0.01) {

          const targetAngle = Math.atan2(dy, dx);

          const diff = Math.atan2(
            Math.sin(targetAngle - t.face),
            Math.cos(targetAngle - t.face)
          );

          // Vitesse de rotation
          const rotationSpeed = 8;

          t.face += diff * (
            1 - Math.exp(-rotationSpeed * dt)
          );

          t.moving = true;

        } else {

          t.moving = false;
        }



        // =====================================
        // FUMÉE PERSISTANTE DU BOMBARDIER (reacteur et ailes)
        // =====================================
        const cfg = B.troops.bombardier;
        t.wingParticles ||= [];
        t.wingParticleTimer ||= 0;
        if (t.moving) {
          t.wingParticleTimer += dt;
          while (t.wingParticleTimer >= cfg.wingParticleInterval) {
            t.wingParticleTimer -= cfg.wingParticleInterval;

            // Direction du Bombardier
            const fx = Math.cos(t.face);
            const fy = Math.sin(t.face);

            // Perpendiculaire à la direction
            const px = -fy;
            const py = fx;

            // Une particule à chaque extrémité d'aile
            for (const side of [-1, 1]) {

              t.wingParticles.push({

                x: t.x + px * cfg.wingParticleOffset * side,
                y: t.y + py * cfg.wingParticleOffset * side,

                vx: -fx * cfg.wingParticleDrift,
                vy: -fy * cfg.wingParticleDrift,

                life: cfg.wingParticleLifetime,
                maxLife: cfg.wingParticleLifetime,

                size: cfg.wingParticleSize
              });
            }
          }

        } else {

          t.wingParticleTimer = 0;
        }

        // Faire évoluer les particules existantes
        for (const p of t.wingParticles) {

          p.life -= dt;

          p.x += p.vx * dt;
          p.y += p.vy * dt;

          p.size += cfg.wingParticleGrowth * dt;
        }

        // Nettoyer les particules expirées
        t.wingParticles = t.wingParticles.filter(
          p => p.life > 0
        );

        // Limiter leur nombre
        if (t.wingParticles.length > cfg.wingParticleMax) {

          t.wingParticles.splice(
            0,
            t.wingParticles.length - cfg.wingParticleMax
          );
        }



        // Initialisation de sécurité
        t.smokeParticles ||= [];
        t.smokeTimer ||= 0;

        // Générer de la fumée uniquement au niveau 25+
        if (
          t.level >= cfg.smokeUnlockLevel &&
          t.moving
        ) {

          t.smokeTimer += dt;

          // Limiter le nombre de particules créées
          while (t.smokeTimer >= cfg.smokeSpawnInterval) {

            t.smokeTimer -= cfg.smokeSpawnInterval;

            // Direction opposée au déplacement
            const backX = -Math.cos(t.face);
            const backY = -Math.sin(t.face);

            // Position du réacteur derrière le Bombardier
            const spawnX = t.x + backX * 13;
            const spawnY = t.y + backY * 13;

            t.smokeParticles.push({

              x: spawnX + U.rand(-cfg.smokeSpread, cfg.smokeSpread),
              y: spawnY + U.rand(-cfg.smokeSpread, cfg.smokeSpread),

              vx: backX * cfg.smokeDrift,
              vy: backY * cfg.smokeDrift,

              life: cfg.smokeLifetime,
              maxLife: cfg.smokeLifetime,

              size: cfg.smokeStartSize
            });
            // Limiter la mémoire utilisée par la fumée
            const MAX_SMOKE_PARTICLES = 50;

            if (t.smokeParticles.length > MAX_SMOKE_PARTICLES) {
              t.smokeParticles.splice(
                0,
                t.smokeParticles.length - MAX_SMOKE_PARTICLES
              );
            }
          }

        } else {

          // Pas de nouvelles particules à l'arrêt.
          // Les anciennes continuent à vivre.
          t.smokeTimer = 0;
        }

        // =====================================
        // MISE À JOUR DES PARTICULES EXISTANTES
        // =====================================

        for (const p of t.smokeParticles) {

          p.life -= dt;

          // Déplacement indépendant du Bombardier
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          // Agrandissement progressif
          p.size += cfg.smokeGrowth * dt;
        }

        // Supprimer les particules expirées
        t.smokeParticles = t.smokeParticles.filter(
          p => p.life > 0
        );
        
      }
      else { // récolteur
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
