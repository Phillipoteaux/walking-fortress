/**
 * game.js — État PERSISTANT du joueur (ressources, hôtel de ville, troupes,
 * bâtiments, progression) et toutes les actions de gestion de la base.
 *
 * Aucune dépendance au DOM ni au canvas : testable en Node (voir tools/simulate.js).
 * Chaque action renvoie { ok: bool, msg: string }.
 */
(function (WF) {
  'use strict';
  const B = WF.Balance;

  const ok = () => ({ ok: true });
  const fail = (msg) => ({ ok: false, msg });

  class GameState {


    // =====================================
    // ENREGISTREMENT DES ÉTOILES
    // =====================================

    setLevelStars(levelNo, stars) {

      // Ancien meilleur résultat
      const previous = this.levelStars[levelNo] || 0;

      // Conserver uniquement le meilleur score
      this.levelStars[levelNo] = Math.max(
        previous,
        stars
      );
    }

    // =====================================================
    // GESTION DES CAPACITÉS
    // =====================================================

    // =====================================
    // SÉLECTION D'UNE CAPACITÉ
    // =====================================

    selectAbility(type) {

      const ability = B.abilities[type];

      // Vérifier que la capacité existe
      if (!ability) {
        return fail('Capacité inconnue');
      }

      // Vérifier le niveau TH requis
      if (!B.abilityUnlocked(type, this.th)) {
        return fail(
          `Capacité disponible au niveau ${ability.unlockTH} de l'hôtel de ville`
        );
      }

      // Équiper la capacité
      this.selectedAbility = type;

      return ok();
    }


    // Améliorer une capacité
    upgradeAbility(type) {

      const ability = B.abilities[type];

      if (!ability) {
        return fail('Capacité inconnue');
      }

      // Empêcher l'amélioration avant le déblocage
      if (!B.abilityUnlocked(type, this.th)) {
        return fail(
          `Améliore l'hôtel de ville au niveau ${ability.unlockTH} pour débloquer cette capacité`
        );
      }

      const level = this.abilityLevels[type] || 1;

      if (level >= B.ABILITY_MAX_LEVEL) {
        return fail('Capacité au niveau maximum');
      }

      const cost = B.abilityUpgradeCost(type, level);

      if (!this.canAfford(cost)) {
        return fail('Pas assez de cristaux');
      }

      this.spend(cost);

      this.abilityLevels[type] = level + 1;

      return ok();
    }

    constructor(data, mode = 'normal') {

      this.mode = WF.GameModes.exists(mode)
        ? mode
        : 'normal';

      this.stock = {

        // Ressources du mode Normal
        scrap: this.mode === 'normal' ? B.START.scrap : 0,
        crystal: this.mode === 'normal' ? B.START.crystal : 0,

        // Ressource exclusive au Hardcore
        // 180 = total des ressources de départ normales
        redCrystal: this.mode === 'hardcore'
          ? B.START.scrap + B.START.crystal
          : 0
      };
      this.th = 1;          // niveau de l'hôtel de ville (1..3)
      this.troopCounts = { lancier: 1, arbaletier: 0, recolteur: 1, bombardier: 0, };
      this.troopLevels = { lancier: 1, arbaletier: 1, recolteur: 1, bombardier: 1, };
      // 7 emplacements max ; chacun vaut null ou { id, type, level, spent }
      this.slots = [null, null, null, null, null, null, null];
      this.nextId = 1;
      this.unlocked = 1;             // plus haut niveau jouable
      this.completed = {};           // niveaux terminés
      this.levelStars = {};
      this.sessionStats = WF.Statistics.createStats(); //stats de session
      this.settings = { autoCollect: true };

      // Ajouter automatiquement les nouveaux types de troupes
      for (const type of B.troopOrder) {
        this.troopCounts[type] ??= 0;
        this.troopLevels[type] ??= 1;
      }



      // =====================================
      // CAPACITÉS SPÉCIALES
      // =====================================

      // Une seule capacité sélectionnée
      this.selectedAbility = 'overdrive';

      // Niveau de chaque capacité
      this.abilityLevels = {
        cannon: 1,
        overdrive: 1,
        harvest: 1
      };

      


      if (data) {
        Object.assign(this, JSON.parse(JSON.stringify(data)));
      } else {
        this.slots[0] = {
          id: this.nextId++,
          type: 'canon',
          level: 1,
          spent: 0
        };
      }
      // Compatibilité avec les anciennes sauvegardes
      this.sessionStats = WF.Statistics.normalize(
        this.sessionStats
      );

      // Le mode demandé est prioritaire sur celui de la sauvegarde.
      this.mode = WF.GameModes.exists(mode)
        ? mode
        : 'normal';

      // Compléter les ressources manquantes
      this.stock = {
        scrap: 0,
        crystal: 0,
        redCrystal: 0,
        ...this.stock
      };

      // Initialiser les étoiles des anciennes sauvegardes
      this.levelStars ||= {};

      // Initialiser les objets s'ils sont absents
      this.troopCounts ||= {};
      this.troopLevels ||= {};

      // Ajouter automatiquement les nouveaux types de troupes
      for (const type of B.troopOrder) {

        // Effectif par défaut : 0
        if (!Number.isFinite(this.troopCounts[type])) {
          this.troopCounts[type] = 0;
        }

        // Niveau par défaut : 1
        if (
          !Number.isFinite(this.troopLevels[type]) ||
          this.troopLevels[type] < 1
        ) {
          this.troopLevels[type] = 1;
        }
      }

      this.abilityLevels = {
        cannon: 1,
        overdrive: 1,
        harvest: 1,
        ...this.abilityLevels
      };

      // Rattrapage des sauvegardes : un niveau terminé débloque toujours le suivant.
      // Nécessaire quand de nouveaux niveaux sont ajoutés après coup (ex. niveau 10 fini
      // avant l'existence du niveau 11 : `unlocked` valait encore 10).
      for (const n of Object.keys(this.completed)) {
        this.unlocked = Math.max(this.unlocked, Math.min(WF.Levels.LEVEL_COUNT, +n + 1));
      }

      if (!B.abilities[this.selectedAbility]) {
        this.selectedAbility = 'overdrive';
      }
      
      // =====================================
      // VÉRIFICATION DES CAPACITÉS SAUVEGARDÉES
      // =====================================

      // Si la capacité sauvegardée n'est pas débloquée, équiper automatiquement Surchauffe.
      if (!B.abilityUnlocked(this.selectedAbility, this.th)) {
        this.selectedAbility = 'overdrive';
      }

      // Vérifier le mode
      if (!WF.GameModes.exists(this.mode)) {
        this.mode = 'normal';
      }

      // Initialiser la monnaie Hardcore
      this.stock.redCrystal ??= 0;

    }

    toJSON() {
      const {
        mode,
        stock,
        th,
        troopCounts,
        troopLevels,
        slots,
        nextId,
        unlocked,
        completed,
        levelStars,
        sessionStats,
        settings,
        selectedAbility,
        abilityLevels
      } = this;
      return {
        mode,
        stock,
        th,
        troopCounts,
        troopLevels,
        slots,
        nextId,
        unlocked,
        completed,
        levelStars,
        sessionStats,
        settings,
        selectedAbility,
        abilityLevels
      };
    }

    /* ----------------------------- Valeurs dérivées ----------------------------- */
    slotCount() { return B.TH.slots[this.th - 1]; }
    capacity() { return B.TH.capacity[this.th - 1]; }
    maxUnitLevel() { return B.TH.maxUnitLevel[this.th - 1]; }
    fortHp() { return B.TH.hp[this.th - 1]; }
    usedCapacity() {

      // Additionne les effectifs de toutes les troupes déclarées dans balance.js.
      return B.troopOrder.reduce((total, type) => {
        return total + (this.troopCounts[type] || 0);
      }, 0);
    }

    canAfford(cost) {

      return WF.Economy.canAfford(
        this.stock,
        cost,
        this.mode
      );
    }
    spend(cost) {

      return WF.Economy.spend(
        this.stock,
        cost,
        this.mode
      );
    }

    add(type, amount) {

      WF.Economy.add(
        this.stock,
        type,
        amount,
        this.mode
      );
    }

    /** Niveau de départ d'un nouveau bâtiment : rattrape une partie du niveau des existants. */
    newBuildingLevel() {
      const top = this.slots.reduce((m, s) => (s ? Math.max(m, s.level) : m), 1);
      return Math.max(1, Math.floor(top * 0.7));
    }

    /* -------------------------------- Troupes ---------------------------------- */
    upgradeTroop(type) {

      // Vérifier que la troupe existe
      if (!B.troops[type]) {
        return fail('Troupe inconnue');
      }

      // Vérifier le niveau de forteresse requis
      if (!B.troopUnlocked(type, this.th)) {
        return fail(
          `Hôtel de ville niveau ${B.troops[type].unlockTH} requis`
        );
      }

      const lvl = this.troopLevels[type];

      if (lvl >= this.maxUnitLevel()) {
        return fail('Niveau max : améliore l’hôtel de ville');
      }

      const cost = B.troopUpgradeCost(type, lvl);

      if (!this.canAfford(cost)) {
        return fail('Ressources insuffisantes');
      }

      this.spend(cost);
      this.troopLevels[type]++;

      return ok();
    }

   /** 
   * Recrutement et suppression des troupes.
   * delta = +1 : recruter
   * delta = -1 : supprimer
   */
  changeTroopCount(type, delta) {

    // Vérifier que le type existe
    if (!(type in B.troops) || !(type in this.troopCounts)) {
      return fail('Type de troupe inconnu');
    }

    const lvl = this.troopLevels[type];


    // Vérifier le déblocage de la troupe
    if (!B.troopUnlocked(type, this.th)) {
      return fail(
        `Cette troupe se débloque au TH niveau ${B.troops[type].unlockTH}`
      );
    }

    // =====================================
    // RECRUTEMENT
    // =====================================

    if (delta === 1) {

      // Vérifier la capacité maximale
      if (this.usedCapacity() >= this.capacity()) {
        return fail('Forteresse pleine');
      }

      // Prix du recrutement
      const cost = B.troopRecruitCost(type, lvl);

      // Vérifier les cristaux
      if (!this.canAfford({ crystal: cost })) {
        return fail('Pas assez de cristaux');
      }

      // Recruter
      this.spend({ crystal: cost });
      this.troopCounts[type]++;

      return { ok: true, cost };
    }

    // =====================================
    // SUPPRESSION
    // =====================================

    if (delta === -1) {

      // Vérifier qu'une troupe existe
      if (this.troopCounts[type] <= 0) {
        return fail('Aucune troupe à retirer');
      }

      // PROTECTION DU DERNIER RÉCOLTEUR
      // Cette condition s'applique uniquement à la suppression.
      if (type === 'recolteur' && this.troopCounts[type] <= 1) {
        return fail('Tu dois conserver au moins un récolteur.');
      }

      // Calculer le remboursement
      const refund = B.troopRefund(type, lvl);

      // Supprimer la troupe
      this.troopCounts[type]--;

      // Rembourser les cristaux
      this.add('crystal', refund);

      return { ok: true, refund };
    }

    return fail('Modification d’effectif invalide');
  }

    /* ------------------------------- Bâtiments --------------------------------- */
    buildAt(i, type) {
      if (!B.buildingUnlocked(type, this.th)) return fail('Bâtiment verrouillé');
      if (i >= this.slotCount()) return fail('Emplacement verrouillé');
      if (this.slots[i]) return fail('Emplacement occupé');
      const lvl = this.newBuildingLevel();
      const cost = B.buildCost(type, lvl);
      if (!this.canAfford({ scrap: cost })) return fail('Pas assez de ferraille');
      this.spend({ scrap: cost });
      this.slots[i] = { id: this.nextId++, type, level: lvl, spent: cost };
      return ok();
    }

    /** Déplace un bâtiment vers l'emplacement `to` (échange si occupé) en conservant ses niveaux. */
    moveBuilding(from, to) {
      if (to >= this.slotCount() || from >= this.slotCount()) return fail('Emplacement verrouillé');
      if (!this.slots[from]) return fail('Rien à déplacer');
      const tmp = this.slots[to];
      this.slots[to] = this.slots[from];
      this.slots[from] = tmp;
      return ok();
    }

    upgradeBuilding(i) {
      const s = this.slots[i];
      if (!s) return fail('Aucun bâtiment');
      if (s.level >= this.maxUnitLevel()) return fail('Niveau max : améliore l\u2019hôtel de ville');
      const cost = B.buildingUpgradeCost(s.type, s.level);
      if (!this.canAfford(cost)) return fail('Pas assez de ferraille');
      this.spend(cost);
      s.level++; s.spent += cost.scrap;
      return ok();
    }

    /** Supprime un bâtiment et rembourse une partie de la ferraille investie. */
    removeBuilding(i) {
      const s = this.slots[i];
      // Vérifier qu'un bâtiment existe
      if (!s) {
        return fail('Aucun bâtiment');
      }

      // PROTECTION DU DERNIER CANON
      if (s.type === 'canon') {
        // Compter les canons actuellement construits
        const cannonCount = this.slots.filter(
          slot => slot && slot.type === 'canon'
        ).length;
        // Interdire la suppression du dernier canon
        if (cannonCount <= 1) {
          return fail('Tu dois conserver au moins un canon.');
        }
      }

      // REMBOURSEMENT HABITUEL
      const refund = Math.floor(
        s.spent * B.REFUND_RATIO
      );

      // Rembourser la ferraille
      this.add('scrap', refund);

      // Libérer l'emplacement
      this.slots[i] = null;
      return { ok: true, refund };
    }


    /* ------------------------------ Hôtel de ville ------------------------------ */
    thCost() {
      return this.th >= B.TH.slots.length
        ? null
        : B.TH.upgrade[this.th - 1];
    }
    upgradeTH() {
      const cost = this.thCost();
      if (!cost) return fail('Hôtel de ville au niveau maximum');
      if (!this.canAfford(cost)) return fail('Ressources insuffisantes');
      this.spend(cost);
      this.th++;
      return ok();
    }

    /* ------------------------------- Progression ------------------------------- */
    completeLevel(levelNo) {
      this.completed[levelNo] = true;
      this.unlocked = Math.max(this.unlocked, Math.min(WF.Levels.LEVEL_COUNT, levelNo + 1));
    }
  }

  WF.GameState = GameState;
})(window.WF = window.WF || {});
