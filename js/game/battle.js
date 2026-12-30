/**
 * battle.js — Moteur d'un niveau : 3 vagues + boss, entités, combat, butin.
 *
 * Phases :  prep -> wave -> intermission -> wave -> intermission -> wave(+boss) -> victory
 *           (à tout moment : defeat si la forteresse tombe)
 *
 * Ce module ne touche ni au DOM ni au canvas : le rendu lit simplement l'état
 * (battle.enemies, battle.troops, ...) et l'interface appelle ses méthodes.
 */
(function (WF) {
  'use strict';
  const B = WF.Balance, C = WF.Const, U = WF.Utils, L = WF.Levels;
  const { Enemy, Troop, Building, Projectile, Puddle, Drop } = WF;

  class Battle {
    /**
     * @param game   GameState (ressources, troupes, bâtiments...)
     * @param levelNo numéro du niveau (1..10)
     * @param world  résultat de Const.makeWorld()
     * @param onEnd  callback(type 'victory'|'defeat', résumé)
     */
    constructor(game, levelNo, world, onEnd) {
      this.game = game; this.levelNo = levelNo; this.world = world; this.onEnd = onEnd || (() => {});
      this.region = L.regionOf(levelNo);
      this.phase = 'prep';
      this.wave = 0;               // numéro de la vague en cours / dernière jouée (0..3)
      this.t = 0; this.waveTime = 0; this.extractT = 0; this.shake = 0;
      this.queue = [];             // apparitions restantes de la vague
      this.gained = { scrap: 0, crystal: 0 };
      this.killed = 0;


      // STATISTIQUES DU NIVEAU ACTUEL ==================

      // Dégâts infligés par chaque type de troupe
      this.levelTroopDamage = {};

      // Dégâts infligés par chaque type de bâtiment
      this.levelBuildingDamage = {};
      
      this.levelStats = {
        damageDealt: 0,      // Dégâts totaux infligés
        monstersKilled: 0,   // Monstres éliminés
        troopsLost: 0,       // Troupes mortes
        wavesCompleted: 0    // Vagues terminées
      };
      
      this.destroyedBuildings = 0;// Nb total de destructions de bâtiments pendant le niveau

      this.fort = { kind: 'fort', x: world.fc.x, y: world.fc.y, r: C.FORT_RADIUS, hp: game.fortHp(), maxHp: game.fortHp(), flash: 0 };
      this.fortMinHp = this.fort.hp; // Plus faible quantité de PV atteinte pendant le niveau
      this.troops = []; this.buildings = []; this.enemies = [];
      this.projectiles = []; this.puddles = []; this.drops = [];this.specialShots = [];
      this.fx = []; this.floats = [];
      this.banner = null; // { text, sub, t, color } annonce affichée à l'écran
      this.result = null;
      this.focusEnemy = null; // Ennemi actuellement ciblé par le joueur

      
      // =====================================
      // ÉTAT DES CAPACITÉS
      // =====================================

      this.ability = {

        // Temps de recharge restant
        cooldown: 0,

        // Durée restante de l'effet actif
        active: 0

      };

      // Animation du canon central
      this.fort.cannonAim = 0;
      this.fort.cannonRecoil = 0;

      this.syncAll();
    }

    /* ============================== Synchronisation ============================== */

    /** À appeler après toute modification de la base (amélioration, déplacement...). */
    syncAll() {
      // MISE À JOUR DES PV DE LA FORTERESSE
      const maxHp = this.game.fortHp();

      if (maxHp !== this.fort.maxHp) {

        // Ancienne quantité maximale de PV
        const oldMaxHp = this.fort.maxHp;

        // Augmentation des PV maximum
        const hpIncrease = maxHp - oldMaxHp;

        // Ajuster les PV actuels
        this.fort.hp = Math.min(
          maxHp,
          this.fort.hp + hpIncrease
        );

        // Mettre à jour les PV maximum
        this.fort.maxHp = maxHp;

        // =====================================
        // CORRECTION DU SUIVI DES ÉTOILES
        // =====================================

        // Adapter les PV minimum à la nouvelle
        // capacité de la forteresse.
        this.fortMinHp = Math.min(
          maxHp,
          this.fortMinHp + hpIncrease
        );
      }

      // Synchronisation habituelle
      this.syncBuildings();
      this.syncTroops();
    }

    syncBuildings() {
      const byId = new Map(this.buildings.map((b) => [b.id, b]));
      const list = [];
      this.game.slots.forEach((s, i) => {
        if (!s || i >= this.game.slotCount()) return;
        const pos = this.world.slots[i];
        let bd = byId.get(s.id);
        if (!bd) bd = Building.create(s, i, pos);
        else if (bd.level !== s.level) Building.applyLevel(bd, s.level, false);
        bd.slot = i; bd.x = pos.x; bd.y = pos.y;
        list.push(bd);
      });
      this.buildings = list;
    }

    syncTroops() {
      const g = this.game, fc = this.world.fc;
      for (const type of B.troopOrder) {
        const mine = this.troops.filter((t) => t.type === type);
        let n = mine.length;
        while (n < g.troopCounts[type]) {               // recrutement : sort de la forteresse
          const offset = type === 'recolteur' ? n * 5 : 0;
          this.troops.push(
            Troop.create(
              type,
              g.troopLevels[type],
              fc.x + offset,
              fc.y + 30
            )
          );
          n++;
        }
        while (n > g.troopCounts[type]) {               // renvoi : on retire d'abord les morts
          const victim = mine.find((t) => t.dead) || mine[mine.length - 1];
          mine.splice(mine.indexOf(victim), 1);
          if (victim.cargo) {
            Drop.release(victim);
          }
          if (victim.job) {
            if (victim.job.claimed === victim) {
              victim.job.claimed = null;
            }
            victim.job = null;
          }
          this.troops.splice(this.troops.indexOf(victim), 1);
          n--;
        }
        for (const t of mine) if (t.level !== g.troopLevels[type]) Troop.applyLevel(t, g.troopLevels[type], false);
      }
      this.layoutPosts();
    }

    /** Répartit les postes de chaque type en arc de cercle autour de la forteresse. */
    layoutPosts() {
      const fc = this.world.fc;
      // r = rayon, a0/a1 = angles de départ/fin (degrés, 0 = droite, -90 = haut)
      const cfg = {
        lancier: { r: 140, a0: -172, a1: -8 },       // ligne de front, devant
        arbaletier: { r: 78, a0: -165, a1: -15 },    // sur les remparts
        recolteur: { r: 72, a0: 35, a1: 145 },       // à l'arrière
        bombardier: {
          r: 88,       // Distance au centre de la forteresse
          a0: 25,      // Début de la zone de repos
          a1: 155      // Fin de la zone de repos
        },
      };
      for (const type of B.troopOrder) {
        const list = this.troops.filter((t) => t.type === type);
        const c = cfg[type], rows = list.length > 9 ? 2 : 1;
        list.forEach((t, i) => {
          const row = i % rows, idx = Math.floor(i / rows), inRow = Math.ceil((list.length - row) / rows);
          const a = (c.a0 + (c.a1 - c.a0) * ((idx + 0.5) / inRow)) * Math.PI / 180;
          const r = c.r + row * 16;
          t.post = { x: fc.x + Math.cos(a) * r, y: fc.y + Math.sin(a) * r };


          // POSITIONS DE REPOS DES RÉCOLTEURS

          const harvesters = this.troops.filter(
            t => t.type === 'recolteur'
          );

          harvesters.forEach((t, i) => {

            // Espacement adapté à la taille des unités
            const spacing = Math.max(12, t.r * 2);

            // Répartition en spirale autour du centre
            const angle = i * 2.399963;
            const distance = spacing * Math.sqrt(i);

            t.home = {
              x: fc.x + Math.cos(angle) * distance,
              y: fc.y + Math.sin(angle) * distance
            };

          });
        });
      }
    }

    /* ================================== Vagues ================================== */

    /** Lance la vague suivante (depuis prep ou intermission). */
    startWave() {
      if (this.phase !== 'prep' && this.phase !== 'intermission') return false;
      this.wave++;
      const spec = L.waveSpec(this.levelNo, this.wave);
      this.mLevel = spec.mLevel;
      this.queue = spec.spawns.sort((a, b) => a.t - b.t);
      this.waveTime = 0; this.extractT = 0;
      this.phase = 'wave';
      this.banner = { text: `Vague ${this.wave} / ${L.WAVES}`, sub: `Monstres niveau ${spec.mLevel}`, t: 2.2, color: '#f6e7c8' };
      return true;
    }

    stepSpawns(dt) {
      this.waveTime += dt;
      while (this.queue.length && this.queue[0].t <= this.waveTime) this.spawn(this.queue.shift());
    }

    spawn(s) {
      const w = this.world;
      let x, y;
      if (s.side === 'left') { x = -14; y = U.rand(40, w.fc.y - 90); }
      else if (s.side === 'right') { x = w.W + 14; y = U.rand(40, w.fc.y - 90); }
      else { x = U.rand(30, w.W - 30); y = -14; }
      if (s.type === 'boss') {
        x = w.W / 2; y = -40;
        this.banner = { text: 'UN COLOSSE APPROCHE !', sub: 'Abats-le pour terminer le niveau', t: 3, color: '#ff8a6b' };
        this.shake = 0.5;
      }
      const e = Enemy.create(s.type, this.mLevel, x, y);
      this.enemies.push(e);
      if (e.isBoss) this.boss = e;
    }

    endWave() {
      // Enregistrer une vague terminée
      WF.App.recordStat('wavesCompleted', 1);
      // Entre deux vagues : les troupes tombées reviennent, tout est réparé
      for (const t of this.troops) { t.dead = false; t.hp = t.maxHp; }
      for (const b of this.buildings) { b.disabled = false; b.hp = b.maxHp; }
      this.fort.hp = Math.min(this.fort.maxHp, this.fort.hp + this.fort.maxHp * 0.10); //hp recup par l'hdv
      this.projectiles = []; this.puddles = [];
      this.layoutPosts();
      if (this.wave >= L.WAVES) return this.victory();
      this.phase = 'intermission';
      this.banner = { text: `Vague ${this.wave} repoussée`, sub: 'Prépare la suivante', t: 2, color: '#9be08f' };
      this.levelStats.wavesCompleted++;
    }

    victory() {
      // 1. CALCUL DES ÉTOILES

      // Pourcentage minimum de PV conservés
      const hpRatio = Math.max(
        0,
        this.fortMinHp / this.fort.maxHp
      );

      // Nombre d'étoiles obtenues
      const stars = B.calculateStars(
        this.destroyedBuildings,
        hpRatio
      );

      // Enregistrer le meilleur résultat
      this.game.setLevelStars(this.levelNo, stars);


      // 2. RÉCUPÉRATION DU BUTIN RESTANT
      for (const d of this.drops.slice()) {
        this.collectDrop(d, B.UNCLAIMED_LOOT_RATIO);
      }


      // 3. RÉCOMPENSE SELON LES ÉTOILES
      // Calculer le bonus du niveau
      const bonus = B.levelBonus(
        this.levelNo,
        stars
      );

      // Ajouter les ressources
      this.game.add('scrap', bonus.scrap);
      this.game.add('crystal', bonus.crystal);

      // Enregistrer les gains
      this.gained.scrap += bonus.scrap;
      this.gained.crystal += bonus.crystal;


      // 4. PROGRESSION DU JOUEUR
      this.game.completeLevel(this.levelNo);


      // 5. RÉSULTAT DE LA VICTOIRE
      this.phase = 'victory';
      this.result = {
        type: 'victory',
        gained: this.gained,
        bonus,
        killed: this.killed,

        // Résultat des étoiles
        stars,
        destroyedBuildings: this.destroyedBuildings,
        hpRatio
      };

      // Afficher l'écran de victoire
      this.onEnd('victory', this.result);
    }

    defeat() {
      // Une destruction de la forteresse = une mort
      WF.App.recordStat('deaths', 1);
      this.phase = 'defeat';
      this.result = { type: 'defeat', gained: this.gained, killed: this.killed };
      this.onEnd('defeat', this.result);
    }

    /* ============================ Mise à jour (dt en s) ============================ */

    update(dt) {
      this.t += dt;

      // MISE À JOUR DES CAPACITÉS

      if (this.ability.active > 0) {

        // Réduire uniquement la durée active
        this.ability.active = Math.max(
          0,
          this.ability.active - dt
        );

        // Lorsque l'effet se termine,
        // démarrer le temps de recharge complet.
        if (this.ability.active === 0) {

          const type = this.game.selectedAbility;
          const cfg = B.abilities[type];

          if (cfg) {
            this.ability.cooldown = cfg.cooldown;
          }
        }

      } else {

        // Réduire le temps de recharge uniquement
        // lorsqu'aucun effet n'est actif.
        this.ability.cooldown = Math.max(
          0,
          this.ability.cooldown - dt
        );

      }

      // Animation du recul du canon
      this.fort.cannonRecoil = Math.max(
        0,
        this.fort.cannonRecoil - dt * 6
      );


      if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
      if (this.fort.flash > 0) this.fort.flash -= dt;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);

      if (this.phase !== 'victory' && this.phase !== 'defeat') {
        if (this.phase === 'wave') { this.stepSpawns(dt); this.stepExtraction(dt); }
        for (const e of this.enemies) if (!e.dead) Enemy.update(e, dt, this);
        for (const t of this.troops) if (!t.dead) Troop.update(t, dt, this);
        for (const b of this.buildings) Building.update(b, dt, this);
        for (const p of this.projectiles) Projectile.update(p, dt, this); this.updateSpecialShots(dt);
        for (const p of this.puddles) Puddle.update(p, dt, this);
        this.separate(this.enemies, dt); this.separate(this.troops, dt);
        this.updateDrops(dt);
        this.cleanup();

        if (this.fort.hp <= 0) this.defeat();
        else if (this.phase === 'wave' && !this.queue.length && !this.enemies.length) this.endWave();
      }
      this.updateFx(dt);
    }

    /** Extraction passive : la forteresse posée fore le sol pendant les vagues. */
    stepExtraction(dt) {

      const ex = B.extraction(this.mLevel);

      this.extractT += dt;

      if (this.extractT >= ex.every) {

        this.extractT = 0;

        // =====================================
        // ATTRIBUTION DES RESSOURCES
        // =====================================

        // La conversion en cristaux rouges est
        // automatiquement gérée par game.js.
        this.game.add('scrap', ex.scrap);
        this.game.add('crystal', ex.crystal);

        // Conserver le suivi des gains existant
        this.gained.scrap += ex.scrap;
        this.gained.crystal += ex.crystal;

        const f = this.fort;

        // =====================================
        // AFFICHAGE SELON LE MODE
        // =====================================

        if (this.game.mode === 'hardcore') {

          // En Hardcore, les deux ressources
          // deviennent des cristaux rouges.

          const total = ex.scrap + ex.crystal;

          // Un seul gain affiché en rouge
          this.float(
            f.x,
            f.y + 66,
            '+' + total,
            '#ff5555'
          );

          // Particules rouges
          this.spark(
            f.x,
            f.y + 60,
            '#ff5555'
          );

        } else {

          // Mode Normal : affichage inchangé

          this.float(
            f.x - 14,
            f.y + 66,
            '+' + ex.scrap,
            '#d7dde3'
          );

          this.float(
            f.x + 14,
            f.y + 66,
            '+' + ex.crystal,
            '#6fe3f5'
          );
        }
      }
    }

    /** Évite que les unités se superposent exactement. */
    separate(list, dt) {
      const k = Math.min(1, dt * 8);
      for (let i = 0; i < list.length; i++) {
        const a = list[i]; if (a.dead) continue;
        for (let j = i + 1; j < list.length; j++) {
          const o = list[j]; if (o.dead) continue;
          const dx = o.x - a.x, dy = o.y - a.y, min = (a.r + o.r) * 0.8;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min || d2 < 0.0001) continue;
          const d = Math.sqrt(d2), push = (min - d) * 0.5 * k;
          a.x -= (dx / d) * push; a.y -= (dy / d) * push;
          o.x += (dx / d) * push; o.y += (dy / d) * push;
        }
      }
    }

    cleanup() {
      this.enemies = this.enemies.filter((e) => !e.dead);
      this.projectiles = this.projectiles.filter((p) => !p.dead);
      this.puddles = this.puddles.filter((p) => !p.dead);
      this.drops = this.drops.filter((d) => !d.gone);
    }

    /* ================================== Requêtes ================================== */

    isTargetable(o) { return o.kind === 'fort' ? true : !(o.dead || o.disabled); }

    nearestEnemy(x, y, range) {
      let best = null, bd = Infinity;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - x, e.y - y) - e.r * 0.5;
        if (d <= range && d < bd) { bd = d; best = e; }
      }
      return best;
    }

    /* ================================== Dégâts =================================== */

        // =====================================
    // DÉGÂTS INFLIGÉS AUX ENNEMIS
    // =====================================

    hurtEnemy(e, dmg, ignoreArmor = false, source = null) {

      if (e.dead) return;

      // CALCUL DU COUP CRITIQUE =============================

      // Chance de critique définie dans balance.js
      // Les dégâts ignorant l'armure ne sont pas critiques
      const critical =
        !ignoreArmor &&
        Math.random() < B.CRIT.playerChance;

      // Multiplicateur de dégâts critiques
      const multiplier = critical
        ? B.CRIT.playerDamage
        : 1;

      // CALCUL DES DÉGÂTS =============================

      // Application du multiplicateur et de l'armure
      const damage = dmg * multiplier *
        (ignoreArmor ? 1 : 1 - e.armor);

      // Dégâts réellement encaissés par l'ennemi
      const actualDamage = Math.max(
        0,
        Math.min(e.hp, damage)
      );


      // STATISTIQUES DES DÉGÂTS =========================

      // Enregistrer uniquement les dégâts réellement subis.
      if (actualDamage > 0) {
        // 1. STATISTIQUES DE SESSION ET DE COMPTE ===================
        if (source?.category && source?.type) {
          WF.App.recordDamage(
            source.category,
            source.type,
            actualDamage
          );
        } else {
          WF.App.recordStat(
            'damageDealt',
            actualDamage
          );
        }

        this.levelStats.damageDealt += actualDamage;

        // 2. STATISTIQUES DU NIVEAU ===================
        if (source?.category === 'troop' && source.type) {
          const type = source.type;
          this.levelTroopDamage[type] =
            (this.levelTroopDamage[type] || 0) + actualDamage;
        } else if (
          source?.category === 'building' &&
          source.type
        ) {
          const type = source.type;
          this.levelBuildingDamage[type] =
            (this.levelBuildingDamage[type] || 0) + actualDamage;
        }
      }

      // Retirer les points de vie
      e.hp -= damage;

      // Animation de dégâts
      e.flash = 0.1;

      // AFFICHAGE DES DÉGÂTS =============================

      if (actualDamage > 0) {

        // Texte affiché
        const text = critical
          ? `CRIT -${Math.ceil(actualDamage)}`
          : `-${Math.ceil(actualDamage)}`;

        // Couleur du texte
        const color = critical
          ? '#ffd700'  // Doré : critique
          : '#ffffff'; // Blanc : normal





        // Chiffre flottant
        // Inclinaison uniquement pour les critiques
        let rotation = 0;

        if (critical) {

          // Choisir aléatoirement gauche ou droite
          const direction = Math.random() < 0.5 ? -1 : 1;

          // Inclinaison entre 8° et 18°
          const angle = 8 + Math.random() * 10;

          // Conversion en radians
          rotation = direction * angle * Math.PI / 180;
        }

        // Afficher les dégâts
        this.float(
          e.x + U.rand(-8, 8),
          e.y - e.r - 10,
          text,
          color,
          critical ? 16 : 12,
          rotation
        );

        // Étincelles supplémentaires lors d'un critique
        if (critical) {
          this.spark(e.x, e.y, '#ffd700');
        }
      }

      // MORT DE L'ENNEMI =============================

      if (e.hp <= 0) {
        this.killEnemy(e);
      }
    }


    killEnemy(e) {
      e.dead = true; this.killed++;
      this.levelStats.monstersKilled++;

      // Statistiques des monstres éliminés
      WF.App.recordStat('monstersKilled', 1);

      // Annuler le focus si l'ennemi ciblé meurt
      if (this.focusEnemy === e) {
        this.focusEnemy = null;
      }

      this.puff(e.x, e.y, '#ffffff', e.isBoss ? 14 : 4);
      if (e.isBoss) {
        this.shake = 0.8;
        for (let i = 0; i < 5; i++) {
          this.addDrop('scrap', e);
          this.addDrop('crystal', e);
        }
      } else this.addDrop(e.def.drop, e);
    }

    addDrop(kind, e) {
      const a = Math.random() * Math.PI * 2, r = e.isBoss ? U.rand(10, 40) : U.rand(0, 8);
      const x = U.clamp(e.x + Math.cos(a) * r, 12, this.world.W - 12);
      const y = U.clamp(e.y + Math.sin(a) * r, 12, this.world.H - 12);
      const drop = Drop.create(kind, B.dropValue(kind, e.level), x, y);
      // Hardcore : le butin (ferraille ou cristal) s'affiche en cristal rouge.
      // Seul l'aspect change : le type économique reste `kind`.
      if (this.game.mode === 'hardcore') drop.visual = 'redCrystal';
      this.drops.push(drop);
    }

    /** Dégâts infligés à une troupe, un bâtiment ou la forteresse. */
    hurtAlly(o, dmg) {

      // Vérifier que la cible existe et peut recevoir des dégâts
      if (!o || o.dead || o.disabled) return;


      // CRITIQUE INFLIGÉ PAR UN ENNEMI =============================

      // Détermine si le coup est critique
      const critical = Math.random() < B.CRIT.enemyChance;

      // Calcule les dégâts
      const damage = critical
        ? dmg * B.CRIT.enemyDamage
        : dmg;

      // Couleur selon la cible
      const color = critical
        ? '#ff9d00'
        : o.kind === 'building'
          ? '#ff9944'
          : '#ff5555';

      // AFFICHAGE DES DÉGÂTS SUBIS ===============================

      // Évite d'afficher davantage de dégâts que les PV réellement disponibles
      const actualDamage = Math.max(
        0,
        Math.min(o.hp, damage)
      );
     
      let damageColor = '#ff4d4d'; // Couleur selon le type de cible

      // Forteresse
      if (o.kind === 'fort') {
        damageColor = '#ff3030';
      }

      // Bâtiments
      else if (o.kind === 'building') {
        damageColor = '#ff9944';
      }

      // Troupes
      else if (o.kind === 'troop') {
        damageColor = '#ff6666';
      }

      // AFFICHAGE DES DÉGÂTS SUBIS

      if (actualDamage > 0) {

        // Texte normal ou critique
        const text = critical
          ? `CRIT -${Math.ceil(actualDamage)}`
          : `-${Math.ceil(actualDamage)}`;

        // Couleur normale ou critique
        const color = critical
          ? '#ff9d00'
          : damageColor;

        this.float(
          o.x + U.rand(-8, 8),
          o.y - o.r - 10,
          text,
          color
        );

        // Étincelles lors d'un critique
        if (critical) {
          this.spark(o.x, o.y, '#ff9d00');
        }
      }

      o.flash = 0.12;

      // Dégâts sur la forteresse
      if (o.kind === 'fort') {

        // Appliquer les dégâts
        o.hp -= damage;

        // Mémoriser les PV les plus bas atteints
        this.fortMinHp = Math.min(
          this.fortMinHp,
          o.hp
        );

        return;
      }
      // Dégâts sur les unités et bâtiments
      o.hp -= damage;

      if (o.hp > 0) return;

      o.hp = 0;


      // Bâtiment détruit
      if (o.kind === 'building') {

        // Enregistrer la destruction
        this.destroyedBuildings++;

        // Désactiver le bâtiment
        o.disabled = true;

        // Effet visuel existant
        this.puff(o.x, o.y, '#777', 8);

        return;
      }


      // Mort d'une troupe
      if (o.kind === 'troop') {

        o.dead = true;
        this.levelStats.troopsLost++;

        // Enregistrer la perte d'une troupe
        WF.App.recordStat('troopsLost', 1);

        this.puff(o.x, o.y, '#e8c9a0', 4);

        // FLAQUE D'HUILE DU BOMBARDIER
        if (o.type === 'bombardier') {
          const cfg = B.troops.bombardier.deathPuddle;

          // Créer une flaque à la position de sa mort
          this.addPuddle(o.x, o.y, {
            r: cfg.radius,
            dmg: cfg.damage,
            tick: cfg.tick,
            duration: cfg.duration,
            slow: cfg.slow,

            // Les dégâts restent attribués au bombardier même après sa destruction.
            source: {
              category: 'troop',
              type: 'bombardier'
            }
          });

          // Effet visuel au moment de la chute
          this.puff(o.x, o.y, '#555555', 10);
          this.spark(o.x, o.y, '#ffb347');
        }

        // Récolteur transportant des ressources
        if (o.type === 'recolteur' && o.cargo) {

          const drop = o.cargo;

          // Le butin tombe à la position du récolteur
          drop.x = o.x;
          drop.y = o.y;

          // Le drop redevient disponible
          drop.claimed = null;
          drop.carriedBy = null;
          drop.gone = false;
          drop.priority = false;

          // Nouvelle durée de vie
          drop.life = C.DROP_LIFETIME;

          // Vider le chargement
          o.cargo = null;

          // Petit effet de chute
          this.puff(drop.x, drop.y, '#c9973f', 4);
        }

        // // Libérer une ressource réservée
        if (o.job) {

          if (o.job.claimed === o) {
            o.job.claimed = null;
          }

          o.job = null;
        }
      }
    }



    /** Explosion de boulet de canon : dégâts de zone (100 % au centre, 60 % autour). */
    explode(x, y, radius, dmg, source = null) {

      // Effet visuel existant
      this.fx.push({
        t: 'ring',
        x,
        y,
        life: 0.3,
        max: 0.3,
        size: radius,
        color: '#ffcf70'
      });

      this.puff(x, y, '#555', 5);
      this.spark(x, y, '#ffb347');

      // Dégâts de zone
      for (const e of this.enemies) {

        if (e.dead) continue;

        const d = Math.hypot(
          e.x - x,
          e.y - y
        );

        if (d <= radius + e.r * 0.5) {

          const damage = d < 10
            ? dmg
            : dmg * 0.6;

          this.hurtEnemy(
            e,
            damage,
            false,
            source
          );
        }
      }
    }

    /** Piétinement du boss : dégâts de zone sur tout ce qui est proche. */
    stomp(boss) {
      const R = boss.def.stompRadius, dmg = boss.dmg * boss.def.stompMul;
      this.fx.push({ t: 'ring', x: boss.x, y: boss.y, life: 0.5, max: 0.5, size: R, color: '#ff8a6b' });
      this.shake = 0.35;
      for (const t of this.troops) {

        // Les troupes volantes sont immunisées contre les attaques de zone au sol.
        if (t.dead || t.def.flying) continue;
        if (U.dist(t.x, t.y, boss.x, boss.y) <= R) {
          this.hurtAlly(t, dmg);
        }
      }
      for (const b of this.buildings) if (!b.disabled && U.dist(b.x, b.y, boss.x, boss.y) <= R) this.hurtAlly(b, dmg);
      if (U.dist(this.fort.x, this.fort.y, boss.x, boss.y) <= R + this.fort.r) this.hurtAlly(this.fort, dmg);
    }

    /* ============================ Projectiles / nappes ============================ */
    addProjectile(opts) { this.projectiles.push(Projectile.create(opts)); }
   
    dropBomberBomb(troop, enemy) {

      const cfg = B.troops.bombardier;

      this.addProjectile({

        kind: 'bomber-bomb',
        team: 'player',

        x: troop.x,
        y: troop.y,

        // Destination fixe au moment du largage
        tx: enemy.x,
        ty: enemy.y,

        // Statistiques
        speed: cfg.bombSpeed,
        dmg: troop.dmg,
        splash: cfg.splash,

        // Origine des dégâts
        source: {
          category: 'troop',
          type: troop.type
        },

        // Visuel
        radius: cfg.bombRadius,
        arc: cfg.bombArc,
        impactParticles: cfg.impactParticles
      });
    }


    addPuddle(x, y, o) { this.puddles.push(Puddle.create(x, y, o)); }

    /* ================================== Butin ===================================== */

    updateDrops(dt) {
      for (const d of this.drops) {
        
        // Un drop transporté ne disparaît pas
        if (d.carriedBy) continue;
        d.life -= dt;
        if (d.life <= 0) {
          d.gone = true;
          if (d.claimed && d.claimed.job === d) {
            d.claimed.job = null;
          }
          d.claimed = null;
        }
      }
    }

    /** Choisit le butin à aller chercher pour un récolteur (prioritaire, puis le plus proche sûr). */
    pickDrop(h) {
      let best = null, bs = Infinity;
      for (const d of this.drops) {
        if (d.gone || d.claimed || d.carriedBy) continue;
        let s = U.dist(h.x, h.y, d.x, d.y);
        if (d.priority) s -= 10000;
        else {
          if (!this.game.settings.autoCollect) continue;
          if (this.nearestEnemy(d.x, d.y, 55)) continue;      // trop dangereux
        }
        if (s < bs) { bs = s; best = d; }
      }
      return best;
    }

    /** Le joueur touche un butin : envoie le récolteur disponible le plus proche. */
    sendHarvester(drop) {
      drop.priority = true;
      if (drop.claimed) return true;
      let best = null, bd = Infinity;
      for (const t of this.troops) {
        if (
          t.type !== 'recolteur' ||
          t.dead ||
          t.cargo ||
          (t.job && t.job.priority)
        ) continue;
        const d = U.dist(t.x, t.y, drop.x, drop.y);
        if (d < bd) { bd = d; best = t; }
      }
      if (!best) return false;
      if (best.job) best.job.claimed = null;
      drop.claimed = best; best.job = drop;
      return true;
    }


    collectDrop(drop, ratio) {

      // Empêcher une double comptabilisation
      if (drop.gone) return;

      const carrier = drop.carriedBy;

      // Supprimer le chargement du récolteur
      if (carrier && carrier.cargo === drop) {
        carrier.cargo = null;
      }

      drop.gone = true;
      drop.claimed = null;
      drop.carriedBy = null;


      // calcul de gain et MULTIPLICATEUR DE RÉCOLTE

      // Vérifie que le drop a été livré par un récolteur
      // et que la capacité Extraction intensive est active.
      const harvestBoost =
        drop.deliveredByHarvester === true &&
        this.game.selectedAbility === 'harvest' &&
        this.ability.active > 0;

      // Multiplicateur appliqué aux ressources
      // 2 = ressources doublées (défini dans balance.js)
      const multiplier = harvestBoost
        ? B.abilities.harvest.lootMultiplier
        : 1;

      // Calcul du gain final
      const v = Math.max(
        1,
        Math.round(drop.value * ratio * multiplier)
      );

      // Ajout des ressources
      this.game.add(drop.type, v);

      this.gained[drop.type] += v;

      // Affichage du gain
      const red = drop.visual === 'redCrystal';

      this.float(
        drop.x,
        drop.y - 8,
        '+' + v,
        red
          ? '#ff6b6b'
          : drop.type === 'crystal'
            ? '#6fe3f5'
            : '#d7dde3'
      );

      // Effet visuel
      this.spark(
        drop.x,
        drop.y,
        red
          ? '#ff6b6b'
          : drop.type === 'crystal'
            ? '#6fe3f5'
            : '#ffffff'
      );
    }



    // =====================================================
    // PROJECTILES DES CAPACITÉS SPÉCIALES
    // =====================================================

    updateSpecialShots(dt) {

      for (const shot of this.specialShots) {

        if (shot.dead) continue;

        // Avancement du projectile
        shot.elapsed += dt;

        const p = Math.min(
          1,
          shot.elapsed / shot.duration
        );

        // Déplacement horizontal
        shot.x =
          shot.startX +
          (shot.targetX - shot.startX) * p;

        // Déplacement vertical
        shot.y =
          shot.startY +
          (shot.targetY - shot.startY) * p;

        // Arrivée à destination
        if (p >= 1) {

          shot.dead = true;

          // Appliquer les dégâts uniquement à l'impact
          this.impactBombardment(shot);
        }
      }

      // Supprimer les projectiles terminés
      this.specialShots = this.specialShots.filter(
        shot => !shot.dead
      );
    }


    // =====================================================
    // IMPACT DU BOMBARDEMENT
    // =====================================================

    impactBombardment(shot) {

      const cfg = B.abilities.cannon;

      // =====================================
      // 1. DÉGÂTS DE ZONE
      // =====================================

      for (const enemy of this.enemies) {

        if (enemy.dead) continue;

        const distance = U.dist(
          enemy.x,
          enemy.y,
          shot.targetX,
          shot.targetY
        );

        // L'ennemi est touché s'il se trouve
        // dans le rayon de l'explosion.
        if (distance <= shot.radius + enemy.r * 0.5) {

          // Dégâts maximum au centre
          // 0.65 = 65 % des dégâts en périphérie
          const ratio = distance < 15 ? 1 : 0.65;

          // Multiplicateur contre les boss
          // 2 = dégâts doublés (défini dans balance.js)
          const bossMultiplier = enemy.isBoss
            ? cfg.bossDamageMultiplier
            : 1;

          // Calcul des dégâts finaux
          const damage = shot.damage * ratio * bossMultiplier;

          // Application des dégâts
          this.hurtEnemy(enemy, damage);
        }
      }

      // =====================================
      // 2. ONDES DE CHOC
      // =====================================

      for (let i = 0; i < cfg.impactRings; i++) {

        this.fx.push({
          t: 'ring',

          x: shot.targetX,
          y: shot.targetY,

          life: 0.35 + i * 0.12,
          max: 0.35 + i * 0.12,

          size: shot.radius * (0.55 + i * 0.25),

          color: i === 0
            ? '#ffffff'
            : i === 1
              ? '#ffcf70'
              : '#ff7b35'
        });
      }

      // =====================================
      // 3. FUMÉE ET PARTICULES
      // =====================================

      this.puff(
        shot.targetX,
        shot.targetY,
        '#555555',
        cfg.impactParticles
      );

      this.puff(
        shot.targetX,
        shot.targetY,
        '#e6a34a',
        12
      );

      // Étincelles
      for (let i = 0; i < 4; i++) {
        this.spark(
          shot.targetX,
          shot.targetY,
          '#ffd36a'
        );
      }

      // =====================================
      // 4. TREMBLEMENT
      // =====================================

      this.shake = Math.max(
        this.shake,
        cfg.impactShake
      );
    }

    /* ================================== Effets ==================================== */
    puff(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        this.fx.push({ t: 'puff', x: x + U.rand(-4, 4), y: y + U.rand(-4, 4), vx: U.rand(-14, 14), vy: U.rand(-22, -6), life: 0.6, max: 0.6, size: U.rand(3, 6), color });
      }
    }
    spark(x, y, color) {
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * 6.28, s = U.rand(30, 70);
        this.fx.push({ t: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.25, max: 0.25, size: 1.6, color });
      }
    }

    float(x, y, text, color, size = 12, rotation = 0) {
      this.floats.push({
        x,
        y,
        text,
        color,
        size,
        rotation,
        life: 1.1,
        max: 1.1
      });

    }

    updateFx(dt) {
      for (const f of this.fx) { f.life -= dt; if (f.vx !== undefined) { f.x += f.vx * dt; f.y += f.vy * dt; } }
      this.fx = this.fx.filter((f) => f.life > 0);
      for (const f of this.floats) { f.life -= dt; f.y -= 18 * dt; }
      this.floats = this.floats.filter((f) => f.life > 0);
    }




    // =====================================================
    // ACTIVATION DES CAPACITÉS SPÉCIALES
    // =====================================================

    useAbility(x, y) {
      const allowedPhases = [
        'prep',
        'wave',
        'intermission'
      ];
      if (!allowedPhases.includes(this.phase)) {
        return {
          ok: false,
          msg: 'Capacité indisponible'
        };
      }

      // Capacité actuellement équipée
      const type = this.game.selectedAbility;

      const ability = B.abilities[type];

      // Vérifier que la capacité est débloquée
            if (!B.abilityUnlocked(type, this.game.th)) {
              return {
                ok: false,
                msg: `Capacité débloquée au TH niveau ${ability.unlockTH}`
              };
            }

      if (!ability) {
        return { ok: false, msg: 'Capacité inconnue' };
      }

      // Empêcher l'activation pendant l'effet
      if (this.ability.active > 0) {
        return {
          ok: false,
          msg: 'Capacité déjà active'
        };
      }

      // Empêcher l'activation pendant la recharge
      if (this.ability.cooldown > 0) {
        return {
          ok: false,
          msg: 'Capacité en recharge'
        };
      }

      // Niveau actuel
      const level = this.game.abilityLevels[type] || 1;

      // =====================================
      // BOMBARDEMENT
      // =====================================

      if (type === 'cannon') {
        // Vérifier que la cible est valide
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
          return {
            ok: false,
            msg: 'Choisis une zone à bombarder'
          };
        }

        const cfg = B.abilities.cannon;

        // Dégâts selon le niveau de la capacité
        const damage = B.abilityStat(
          'cannon',
          level,
          'damage'
        );

        // Direction entre la forteresse et la cible
        const dx = x - this.fort.x;
        const dy = y - this.fort.y;

        const angle = Math.atan2(dy, dx);

        // Orientation du canon central
        this.fort.cannonAim = angle + Math.PI / 2;

        // Animation de recul
        this.fort.cannonRecoil = 1;

        // Position de départ : bouche du canon
        const startX =
          this.fort.x + Math.cos(angle) * cfg.muzzleDistance;

        const startY =
          this.fort.y + Math.sin(angle) * cfg.muzzleDistance;

        // Distance réelle à parcourir
        const distance = Math.hypot(
          x - startX,
          y - startY
        );

        // Durée de vol calculée selon la distance
        const duration = Math.max(
          0.2,
          distance / cfg.projectileSpeed
        );

        // Créer le projectile sans appliquer de dégâts
        this.specialShots.push({
          kind: 'bombardment',

          startX,
          startY,

          x: startX,
          y: startY,

          targetX: x,
          targetY: y,

          damage,
          radius: cfg.radius,

          elapsed: 0,
          duration,

          projectileRadius: cfg.projectileRadius,
          flightHeight: cfg.flightHeight,

          dead: false
        });

        // Effet au départ du canon
        this.puff(startX, startY, '#777777', 8);

        this.spark(
          startX,
          startY,
          '#ffcf70'
        );

        // Petit tremblement au départ
        this.shake = Math.max(this.shake, 0.2);
      }

      // =====================================
      // SURCHAUFFE
      // =====================================

      else if (type === 'overdrive') {

        this.ability.active = B.abilityStat(
          type,
          level,
          'duration'
        );

        this.puff(
          this.fort.x,
          this.fort.y,
          '#ffffff',
          15
        );

      }

      // =====================================
      // EXTRACTION INTENSIVE
      // =====================================

      else if (type === 'harvest') {

        this.ability.active = B.abilityStat(
          type,
          level,
          'duration'
        );

      }

      // Démarrer le temps de recharge apres la duration
      this.ability.cooldown = this.ability.active > 0
      ? 0
      : ability.cooldown;

      return { ok: true };
    }

  }

  WF.Battle = Battle;
})(window.WF = window.WF || {});
