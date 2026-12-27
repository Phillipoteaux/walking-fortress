/**
 * enemy.js — Monstres : création et comportement (IA de ciblage, déplacement, attaque).
 *
 * Types : rampant / brute (mêlée), cracheur / artilleur (distance), boss (Colosse).
 * Les monstres cuirassés ont une réduction de dégâts (`armor`) et laissent de la
 * ferraille ; les autres laissent des cristaux.
 */
(function (WF) {
  'use strict';
  const B = WF.Balance, U = WF.Utils;

  const Enemy = {
    create(type, level, x, y) {
      const d = B.enemies[type];

      // Multiplicateurs selon le niveau du monstre
      const hpGrowth = B.enemyHpGrowth(level);
      const dmgGrowth = B.enemyDmgGrowth(level);
      return {
        kind: 'enemy',
        type,
        def: d,
        level,
        x,
        y,
        vx: 0,
        vy: 0,
        r: d.radius,

        // STATISTIQUES DES MONSTRES
        hp: d.hp * hpGrowth,
        maxHp: d.hp * hpGrowth,
        dmg: d.dmg * dmgGrowth * B.ENEMY_DAMAGE_MULTIPLIER,
        speed: d.speed,
        armor: d.armor,

        cd: U.rand(0, d.interval), target: null, retarget: 0,
        slow: 0, slowF: 1.5,          // ralentissement (huile)
        flash: 0, atk: 0,           // animations : flash de dégât, coup donné
        face: Math.PI / 2, anim: U.rand(0, 6), dead: false,
        isBoss: type === 'boss', stompT: d.stompInterval || 0,
      };
    },

    /**
     * Choisit la cible la plus "proche" parmi troupes, bâtiments et forteresse.
     * Les remparts ont un bonus de provocation (taunt) : ils attirent l'ennemi.
     */
    findTarget(e, b) {
      let best = null, bestScore = Infinity;
      const test = (o, bonus) => {
        const s = Math.hypot(o.x - e.x, o.y - e.y) - o.r - bonus;
        if (s < bestScore) { bestScore = s; best = o; }
      };
      for (const t of b.troops) {
        if (t.dead) continue;

        // Les ennemis de mêlée ignorent les troupes volantes
        if (
          t.def.flying &&
          e.def.kind !== 'ranged'
        ) {
          continue;
        }

        test(t, 0);
      }
      for (const bd of b.buildings) if (!bd.disabled) test(bd, bd.type === 'rempart' ? bd.def.taunt : 0);
      test(b.fort, 0);
      return best;
    },

    update(e, dt, b) {
      e.anim += dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.atk > 0) e.atk -= dt;
      if (e.slow > 0) { e.slow -= dt; if (e.slow <= 0) e.slowF = 1; }
      e.cd -= dt;

      if (
        e.target?.def?.flying &&
        e.def.kind !== 'ranged'
      ) {
        e.target = null;
      }

      // Ciblage (réévalué régulièrement ou si la cible n'est plus valide)
      e.retarget -= dt;
      if (!e.target || !b.isTargetable(e.target) || e.retarget <= 0) {
        e.target = Enemy.findTarget(e, b);
        e.retarget = U.rand(0.4, 0.8);
      }
      const t = e.target;
      const dx = t.x - e.x, dy = t.y - e.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const reach = e.def.range + t.r + e.r * 0.5; // distance centre-à-centre d'où il peut frapper

      e.vx = 0; e.vy = 0;
      if (d > reach) {
        const sp = e.speed * (e.slow > 0 ? e.slowF : 1);
        e.vx = (dx / d) * sp; e.vy = (dy / d) * sp;
        e.x += e.vx * dt; e.y += e.vy * dt;
      }
      e.face = Math.atan2(dy, dx);

      // Attaque
      if (d <= reach + 2 && e.cd <= 0) {
        e.cd = e.def.interval;
        e.atk = 0.2;
        if (e.def.kind === 'ranged') {
          b.addProjectile({
            kind: e.type === 'artilleur' ? 'shell' : 'acid', team: 'enemy',
            x: e.x, y: e.y, target: t, speed: e.def.projSpeed, dmg: e.dmg,
          });
        } else {
          b.hurtAlly(t, e.dmg);
          b.spark(t.x, t.y, '#fff3c4');
        }
      }

      // Piétinement du boss : dégâts de zone périodiques
      if (e.isBoss) {
        e.stompT -= dt;
        if (e.stompT <= 0) {
          if (d <= reach + 30) { b.stomp(e); e.stompT = e.def.stompInterval; }
          else e.stompT = 0.3; // rien à portée : on réessaie bientôt
        }
      }
    },
  };

  WF.Enemy = Enemy;
})(window.WF = window.WF || {});
