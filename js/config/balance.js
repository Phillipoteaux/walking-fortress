/**
 * balance.js — TOUS les chiffres d'équilibrage du jeu sont ici.
 * (stats de base, courbes de croissance, coûts, butin, hôtel de ville...)
 *
 * Règle clé : les monstres gagnent 1 niveau par vague -> 30 niveaux de monstres
 * sur l'ensemble du jeu, ce qui correspond au niveau max des troupes/bâtiments.
 */
(function (WF) {
  'use strict';
  const B = {};

  B.LEVEL_MAX = 30;

  // SYSTÈME DE DÉGÂTS CRITIQUES
  B.CRIT = {
    // Attaques des troupes et bâtiments
    playerChance: 0.15,    // 15 % de chance
    playerDamage: 1.75,    // Multiplicateur de dégâts

    // Attaques des ennemis
    enemyChance: 0.10,     // 10 % de chance
    enemyDamage: 1.50,     // Multiplicateur de dégâts

  };

  /** Multiplicateur de stats (PV, dégâts) pour un niveau donné : +12 % du niveau 1 par niveau. */
  B.growth = (lvl) => 1 + 0.12 * (lvl - 1);

  /* ------------------------- Hôtel de ville / forteresse ------------------------- */
  B.TH = {
    // Index 0 = forteresse niv. 1, index 4 = forteresse niv. 5
    slots: [3, 4, 5, 6, 7],           // bâtiments disponibles
    capacity: [6, 8, 12, 16, 20],    // troupes maximales
    maxUnitLevel: [6, 12, 18, 24, 30], // niveau max commun troupes/bâtiments
    hp: [900, 1250, 1650, 2050, 2400], // PV, progression proposée
    // Prix proposés pour passer au niveau suivant : 1->2, 2->3, 3->4, 4->5
    upgrade: [
      { scrap: 220, crystal: 220 },
      { scrap: 450, crystal: 450 },
      { scrap: 900, crystal: 900 },
      { scrap: 1600, crystal: 1600 },
    ],
  };

  /* --------------------------------- Troupes ------------------------------------- */
  B.troops = {
    lancier: {
      name: 'Lancier', desc: 'Tient la ligne de front et protège la forteresse.',
      hp: 80, dmg: 9, interval: 0.8, range: 20, speed: 52, aggro: 85, leash: 190,
      radius: 6.5, costMul: 1.0,
    },
    arbaletier: {
      name: 'Arbalétier', desc: 'Tire à distance.',
      hp: 42, dmg: 13, interval: 1.1, range: 145, speed: 60, projSpeed: 320,
      radius: 6, costMul: 1.0,
    },
    recolteur: {
      name: 'Récolteur', desc: 'Ramasse le butin laissé au sol par les monstres.',
      hp: 38, dmg: 0, speed: 120, radius: 6, costMul: 0.8,
    },
  };
  B.troopOrder = ['lancier', 'arbaletier', 'recolteur'];



  /* --------------------- Recrutement des troupes --------------------- */

  // Prix de recrutement au niveau 1 (en cristaux)
  B.troopRecruitPrices = {
    recolteur: 5,     // Récolteur
    lancier: 15,      // Lancier
    arbaletier: 25,   // Arbalétrier
  };

  // Augmentation du prix à chaque niveau
  // 1.10 = +10 % par niveau
  B.TROOP_RECRUIT_GROWTH = 1.10;

  // Prix de recrutement selon le niveau actuel
  B.troopRecruitCost = (type, lvl) => {
    const base = B.troopRecruitPrices[type];

    if (base === undefined) return 0;

    return Math.ceil(
      base * Math.pow(
        B.TROOP_RECRUIT_GROWTH,
        Math.max(1, lvl) - 1
      )
    );
  };

  // Remboursement de 50 % lors du renvoi
  B.troopRefund = (type, lvl) => {
    const cost = B.troopRecruitCost(type, lvl);

    return Math.floor(cost * 0.5);
  };

  /* ------------------------ Bâtiments défensifs (déplaçables) --------------------- */
  B.buildings = {
    canon: {
      name: 'Canon', desc: 'Gros dégâts à distance.',
      hp: 190, dmg: 30, interval: 2.0, range: 185, splash: 26, radius: 16,
      buildCost: 45, costMul: 1.0,
    },
    huile: {
      name: 'Lance-huile', desc: 'Nappe d\u2019huile brûlante : dégâts continus (ignore l\u2019armure) et ralentit.',
      hp: 160, dmg: 10, tick: 0.5, duration: 3, interval: 2.6, range: 125, puddle: 34, slow: 0.45,
      radius: 36, buildCost: 60, costMul: 1.0,
    },
    rempart: {
      name: 'Rempart', desc: 'Mur très résistant qui attire les attaques ennemies.',
      hp: 520, regen: 0.01, taunt: 46, radius: 20, buildCost: 30, costMul: 1.0,
    },
  };
  B.buildingOrder = ['canon', 'huile', 'rempart'];

  /* ---------------------------------- Ennemis ------------------------------------- */
  B.enemies = {
    rampant: {
      name: 'Rampant', kind: 'melee', armored: false,
      hp: 40, dmg: 6, interval: 1.0, speed: 40, range: 14, radius: 8, armor: 0, drop: 'crystal',
    },
    brute: {
      name: 'Brute cuirassée', kind: 'melee', armored: true,
      hp: 140, dmg: 12, interval: 1.2, speed: 30, range: 16, radius: 11, armor: 0.35, drop: 'scrap',
    },
    cracheur: {
      name: 'Cracheur', kind: 'ranged', armored: false,
      hp: 30, dmg: 7, interval: 1.5, speed: 36, range: 105, radius: 7, armor: 0, drop: 'crystal', projSpeed: 170,
    },
    artilleur: {
      name: 'Artilleur cuirassé', kind: 'ranged', armored: true,
      hp: 85, dmg: 15, interval: 2.1, speed: 26, range: 130, radius: 10, armor: 0.3, drop: 'scrap', projSpeed: 150,
    },
    boss: {
      name: 'Colosse', kind: 'boss', armored: true,
      hp: 1100, dmg: 40, interval: 1.7, speed: 22, range: 36, radius: 30, armor: 0.2,
      stompInterval: 7, stompRadius: 75, stompMul: 0.8,
    },
  };

  /* ------------------------------ Coûts et récompenses ---------------------------- */
  /** Coût (cristaux) pour faire passer un type de troupe de `lvl` à `lvl+1`. */
  B.troopUpgradeCost = (type, lvl) => ({
    crystal: Math.round(10 * Math.pow(1.14, lvl - 1) * B.troops[type].costMul),
  });
  /** Coût (bouts de ferraille) pour améliorer un bâtiment de `lvl` à `lvl+1`. */
  B.buildingUpgradeCost = (type, lvl) => ({
    scrap: Math.round(14 * Math.pow(1.14, lvl - 1) * B.buildings[type].costMul),
  });
  /** Coût de construction d'un nouveau bâtiment, qui démarre au niveau `startLvl`. */
  B.buildCost = (type, startLvl) => Math.round(B.buildings[type].buildCost * Math.pow(1.14, startLvl - 1));

  /** Valeur d'un butin laissé par un monstre de niveau `lvl`. */
  B.dropValue = (kind, lvl) => (kind === 'crystal' ? 2 + Math.floor(lvl * 0.45) : 4 + Math.floor(lvl * 1.3));

  /** Bonus de fin de niveau. */
  B.levelBonus = (levelNo) => {
    const k = levelNo * 3;
    return { scrap: 25 + 9 * k, crystal: 15 + 4 * k };
  };

  /** Extraction passive pendant les vagues (la forteresse est posée et fore le sol). */
  B.extraction = (k) => ({ every: 6, scrap: 1 + Math.floor(k * 0.25), crystal: 1 + Math.floor(k * 0.25) });

  /** Stats (PV, dégâts) d'une troupe / d'un bâtiment à un niveau donné. */
  B.troopStats = (type, lvl) => ({ hp: B.troops[type].hp * B.growth(lvl), dmg: B.troops[type].dmg * B.growth(lvl) });
  B.buildingStats = (type, lvl) => ({ hp: B.buildings[type].hp * B.growth(lvl), dmg: (B.buildings[type].dmg || 0) * B.growth(lvl) });

  /** Part remboursée quand on supprime un bâtiment. */
  B.REFUND_RATIO = 0.5;

  /** Ressources au démarrage d'une nouvelle partie. */
  B.START = { scrap: 120, crystal: 60 };

  

  // =====================================================
  // CAPACITÉS SPÉCIALES
  // =====================================================

  // Niveau maximum des capacités
  B.ABILITY_MAX_LEVEL = 5;

  // Configuration des capacités
  B.abilities = {

    cannon: {
      name: 'Bombardement',
      unlockTH: 5, // Débloqué au TH niveau 5
      desc: 'Tir de canon infligeant de lourds dégâts.',
      icon: '💣',   
      cooldown: 15, // Recharge en secondes    
      damage: 320, // Dégâts de base    
      damagePerLevel: 30, // Dégâts supplémentaires par niveau    
      radius: 65, // Rayon de l'explosion      
      upgradeCost: 150, // Coût de la première amélioration

      projectileSpeed: 240,  // Vitesse du boulet
      projectileRadius: 11,  // Taille du boulet
      muzzleDistance: 65,    // Distance entre le canon et sa bouche
      flightHeight: 22,      // Hauteur visuelle de la trajectoire

      impactParticles: 24,   // Nombre de particules de fumée
      impactShake: 0.8,      // Intensité du tremblement
      impactRings: 3,        // Nombre d'ondes de choc
    },

    overdrive: {
      name: 'Surchauffe',
      unlockTH: 1, // Disponible dès le départ
      desc: 'Cadence de tir des batiments X2',
      icon: '🔥',

      cooldown: 20,

      // Durée au niveau 1
      duration: 10,

      // Durée supplémentaire par niveau
      durationPerLevel: 1,

      // Multiplicateur de cadence
      fireRateMultiplier: 2,

      // Multiplicateur de fumée
      smokeMultiplier: 3,

      upgradeCost: 50
    },

    harvest: {
      name: 'Extraction intensive',
      unlockTH: 3, // Débloqué au TH niveau 3
      desc: 'Ressources rapportées X2',
      icon: '💎',

      cooldown: 10,

      duration: 15,
      durationPerLevel: 1,

      // Multiplicateur de ressources
      lootMultiplier: 2,

      upgradeCost: 75
    }

  };

  // =====================================
  // DÉBLOCAGE DES CAPACITÉS
  // =====================================

  // Vérifie si une capacité est disponible
  // selon le niveau de l'hôtel de ville.
  B.abilityUnlocked = (type, th) => {

    const ability = B.abilities[type];

    if (!ability) return false;

    return th >= (ability.unlockTH || 1);
  };

  // Ordre d'affichage dans le menu
  B.abilityOrder = [
    'overdrive',
    'harvest',
    'cannon'
  ];

  // Coût d'amélioration selon le niveau actuel
  B.abilityUpgradeCost = (type, level) => {

    const ability = B.abilities[type];

    if (!ability) return null;

    return {
      crystal: Math.round(
        ability.upgradeCost * Math.pow(1.6, level - 1)
      )
    };
  };

  // Récupérer une statistique selon le niveau
  B.abilityStat = (type, level, stat) => {

    const ability = B.abilities[type];

    if (!ability) return 0;

    const base = ability[stat] || 0;
    const increase = ability[stat + 'PerLevel'] || 0;

    return base + increase * (level - 1);
  };

  WF.Balance = B;
})(window.WF = window.WF || {});
