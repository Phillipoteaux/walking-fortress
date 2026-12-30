/**
 * balance.js — TOUS les chiffres d'équilibrage du jeu sont ici.
 * (stats de base, courbes de croissance, coûts, butin, hôtel de ville...)
 *
 * Règle clé : les monstres gagnent 1 niveau par vague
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

  /** Multiplicateur de stats (PV, dégâts) pour un niveau donné : +14 % du niveau 1 par niveau. */
  // Gentils
  B.growth = (lvl) => 1 + 0.15 * (lvl - 1);

 // Mechants
  B.ENEMY_HP_GROWTH = 0.1; // Augmentation des PV par niveau
  B.ENEMY_DMG_GROWTH = 0.13; // Augmentation des dégâts par niveau
  B.ENEMY_DAMAGE_MULTIPLIER = 0.85; // Multiplicateur de dégâts des monstres
  B.enemyHpGrowth = (lvl) => // Calcul de la progression des PV
    1 + B.ENEMY_HP_GROWTH * (lvl - 1);
  B.enemyDmgGrowth = (lvl) => // Calcul de la progression des dégâts
    1 + B.ENEMY_DMG_GROWTH * (lvl - 1);

  /* ------------------------- Hôtel de ville / forteresse ------------------------- */
  B.TH = {
    // Index 0 = forteresse niv. 1, index 4 = forteresse niv. 5
    slots: [3, 4, 5, 6, 7],           // bâtiments disponibles
    capacity: [6, 8, 12, 16, 20],    // troupes maximales
    maxUnitLevel: [6, 12, 18, 24, 30], // niveau max troupes/bâtiments
    hp: [900, 1250, 1650, 2050, 2400], // PV forteresse
    // Prix pour passer au niveau suivant  (forteresse) : 1->2, 2->3, 3->4, 4->5
    upgrade: [
      { scrap: 220, crystal: 220 },
      { scrap: 450, crystal: 450 },
      { scrap: 900, crystal: 900 },
      { scrap: 2000, crystal: 1600 },
    ],
  };

  /* --------------------------------- Troupes ------------------------------------- */
  B.troops = {
    lancier: {
      name: 'Lancier', 
      desc: 'Tient la ligne de front et protège la forteresse.',
      hp: 90, 
      dmg: 9, 
      armored: true, 
      interval: 0.8, 
      range: 20, 
      speed: 52, 
      aggro: 85, 
      leash: 190, 
      armor: 0.3, 
      radius: 6.5, 
      costMul: 1.15,
    },
    arbaletier: {
      name: 'Arbalétier', 
      desc: 'Tire à distance.',
      hp: 42, 
      dmg: 13, 
      interval: 1.1, 
      range: 145, 
      speed: 60, 
      projSpeed: 320,
      radius: 6, 
      costMul: 1.15,
    },
    recolteur: {
      name: 'Récolteur', 
      desc: 'Ramasse le butin laissé au sol par les monstres.',
      hp: 38, 
      dmg: 0, 
      speed: 220, 
      speedPerLevel: 0.1,
      radius: 6, 
      costMul: 1.15,
    },
    bombardier: {
      name: 'Bombardier',
      desc: 'Troupe volante qui largue des bombes.',
      hp: 65,             // PV au niveau 1
      dmg: 35,            // Dégâts de base d'une bombe
      radius: 9,          // Rayon de collision de la troupe
      speed: 95,          // Vitesse de déplacement
      interval: 2.5,      // Secondes entre deux largages
      range: 430,         // Distance maximale de recherche d'ennemis
      splash: 38,         // Rayon des dégâts de zone

      // DÉPLACEMENT AÉRIEN =================
      flyHeight: 18,      // Hauteur visuelle au-dessus du sol
      attackDistance: 20, // Distance minimale avant largage
      returnDistance: 5,  // Distance considérée comme un retour au poste

      // BOMBES =============================
      bombSpeed: 135,     // Vitesse du projectile
      bombRadius: 5,      // Taille visuelle de la bombe
      bombArc: 22,        // Hauteur de la trajectoire
      impactParticles: 20,// Particules à l'explosion
      impactSparks: 4,       // Nombre de groupes d'étincelles
      impactRings: 2,        // Ondes de choc
      impactShake: 0.25,     // Tremblement de l'écran

      //fil d'air des ailes
      wingParticleInterval: 0.01, // Fréquence d'apparition
      wingParticleLifetime: 0.65, // Durée de vie
      wingParticleSize: 0.8,      // Taille initiale
      wingParticleGrowth: 1.2,    // Grossissement
      wingParticleAlpha: 0.1,    // Opacité
      wingParticleOffset: 12,    // Distance entre le centre et chaque aile
      wingParticleDrift: 8,      // Dérive vers l'arrière
      wingParticleMax: 60,       // Nombre maximum de particules

      // fumee centrale
      smokeUnlockLevel: 25,
      smokeSpawnInterval: 0.035, // Délai entre deux particules
      smokeLifetime: 1.2,       // Durée de vie en secondes
      smokeStartSize: 2,        // Taille initiale
      smokeGrowth: 5,           // Agrandissement progressif
      smokeAlpha: 0.55,         // Opacité initiale
      smokeDrift: 12,           // Vitesse de dérive
      smokeSpread: 5,           // Dispersion aléatoire

      // FLAQUE D'HUILE À LA MORT
      deathPuddle: {
        radius: 35,       // Rayon de la flaque
        damage: 15,        // Dégâts par application
        tick: 0.5,        // Intervalle entre les dégâts
        duration: 6,      // Durée de vie en secondes
        slow: 0.5,       // Ralentissement des ennemis
      },

      unlockTH: 4,
      costMul: 1.15,
      flying: true, // Troupe aérienne
    },
  };
  B.troopOrder = ['lancier', 'arbaletier', 'recolteur', 'bombardier'];

  // Vérifie si une troupe est débloquée
  B.troopUnlocked = (type, th) => {
    const troop = B.troops[type];

    if (!troop) return false;

    return th >= (troop.unlockTH || 1);
  };



  /* --------------------- Recrutement des troupes --------------------- */

  // Prix de recrutement au niveau 1 (en cristaux)
  B.troopRecruitPrices = {
    recolteur: 5,     // Récolteur
    lancier: 15,      // Lancier
    arbaletier: 25,   // Arbalétrier
    bombardier: 40, 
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
      name: 'Canon', 
      desc: 'Gros dégâts à distance.',
      hp: 190, regen: 0.01, dmg: 30, interval: 2.0, range: 185, splash: 26, radius: 16,
      buildCost: 45, costMul: 1.15,
    },
    huile: {
      name: 'Lance-huile', 
      desc: 'Nappe d\u2019huile brûlante : dégâts continus (ignore l\u2019armure) et ralentit.',
      hp: 160, regen: 0.01, dmg: 10, tick: 0.5, duration: 3, interval: 2.6, range: 125, puddle: 34, slow: 0.45,
      radius: 36, buildCost: 60, costMul: 1.15,
    },
    rempart: {
      name: 'Rempart', 
      desc: 'Mur très résistant qui attire les attaques ennemies.',
      hp: 720, regen: 0.01, taunt: 46, radius: 20, buildCost: 30, costMul: 1.15,
    },
    mortier: {
      name: 'Mortier', 
      desc: 'Tir longue portée, gros dégâts sur une large zone. Ne touche pas les ennemis trop proches.',
      unlockTH: 3,        // niveau d'hôtel de ville requis pour le construire

      // --- Combat ---
      hp: 150,            // PV au niveau 1 (x B.growth par niveau)
      regen: 0.01,        // regen
      dmg: 25,            // dégâts de l'explosion au niveau 1 (x B.growth par niveau) — le canon : 30
      interval: 6.0,      // secondes entre deux tirs — le canon : 2.0
      range: 335,         // portée maximale 
      minRange: 80,       // portée minimale
      splash: 35,         // rayon de l'explosion 

      // --- Trajectoire de l'obus ---
      projSpeed: 100,     // vitesse au sol (plus bas = vol plus long, donc plus facile à esquiver)
      arcRatio: 0.55,     // hauteur de la cloche = distance parcourue x ce ratio...
      arcMin: 40,         // ...mais jamais moins que ça
      arcMax: 105,        // ...ni plus que ça (en unités de jeu)
      muzzleOffset: 17,   // distance entre le centre du bâtiment et la bouche du tube (vers le haut)
      targetMarker: true, // affiche un cercle de zone d'impact au sol pendant le vol

      radius: 16, buildCost: 75, costMul: 1.15,
    },
  };
  B.buildingOrder = ['canon', 'rempart', 'huile', 'mortier'];

  /** Un bâtiment est-il disponible à ce niveau d'hôtel de ville ? (unlockTH absent = toujours) */
  B.buildingUnlocked = (type, th) => !!B.buildings[type] && th >= (B.buildings[type].unlockTH || 1);
  /** Liste des bâtiments constructibles à ce niveau d'hôtel de ville (dans l'ordre d'affichage). */
  B.availableBuildings = (th) => B.buildingOrder.filter((type) => B.buildingUnlocked(type, th));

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
      hp: 85, dmg: 15, interval: 2.1, speed: 26, range: 130, radius: 10, armor: 0.25, drop: 'scrap', projSpeed: 150,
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
    crystal: Math.round(10 * Math.pow(1.15, lvl - 1) * B.troops[type].costMul),
  });
  /** Coût (bouts de ferraille) pour améliorer un bâtiment de `lvl` à `lvl+1`. */
  B.buildingUpgradeCost = (type, lvl) => ({
    scrap: Math.round(14 * Math.pow(1.15, lvl - 1) * B.buildings[type].costMul),
  });
  /** Coût de construction d'un nouveau bâtiment, qui démarre au niveau `startLvl`. */
  B.buildCost = (type, startLvl) => Math.round(B.buildings[type].buildCost * Math.pow(1.2, startLvl - 1));

  /** Valeur d'un butin laissé par un monstre de niveau `lvl`. */
  B.dropValue = (kind, lvl) => (kind === 'crystal' ? 2 + Math.floor(lvl * 0.45) : 4 + Math.floor(lvl * 1.3));


  // Pourcentage du butin non ramassé récupéré à la victoire
  B.UNCLAIMED_LOOT_RATIO = 0.75; 

  
  /** Bonus de fin de niveau. */
  // Multiplicateur selon les étoiles obtenues
  B.STAR_REWARD_MULTIPLIERS = {
    1: 1.0,  // 1 étoile : récompense normale
    2: 1.5,  // 2 étoiles
    3: 2,  // 3 étoiles 
  };

  // Calcule les récompenses selon le niveau et le nombre d'étoiles obtenues.
  B.levelBonus = (levelNo, stars = 1) => {

    // Récompenses de base
    const k = levelNo * 3;

    const baseScrap = 23 + 9 * k;
    const baseCrystal = 12 + 4 * k;

    // Multiplicateur selon les étoiles
    const multiplier =
      B.STAR_REWARD_MULTIPLIERS[stars] ?? 1;

    return {
      scrap: Math.round(baseScrap * multiplier),
      crystal: Math.round(baseCrystal * multiplier)
    };
  };

  /** Extraction passive pendant les vagues (la forteresse est posée et fore le sol). */
  B.extraction = (k) => ({ every: 5, scrap: 1 + Math.floor(k * 0.30), crystal: 1 + Math.floor(k * 0.30) });

  /** Stats (PV, dégâts) d'une troupe / d'un bâtiment à un niveau donné. */
  B.troopStats = (type, lvl) => ({ 
    hp: B.troops[type].hp * B.growth(lvl), 
    dmg: B.troops[type].dmg * B.growth(lvl),
    speed: B.troops[type].speed * B.growth(lvl) 
  });
  B.buildingStats = (type, lvl) => ({ 
    hp: B.buildings[type].hp * B.growth(lvl), 
    dmg: (B.buildings[type].dmg || 0) * B.growth(lvl) 
  });

  /** Part remboursée quand on supprime un bâtiment. */
  B.REFUND_RATIO = 0.5;

  /** Ressources au démarrage d'une nouvelle partie. */
  B.START = { scrap: 120, crystal: 65 };

  

  // CAPACITÉS SPÉCIALES ============================== 
  B.ABILITY_MAX_LEVEL = 5; // Niveau maximum des capacités

  // Configuration des capacités
  B.abilities = {

    cannon: {
      name: 'Bombardement',
      unlockTH: 5, // Débloqué au TH niveau 5
      desc: 'Tir de canon infligeant de lourds dégâts (x2 sur les boss).',
      icon: `<img src="visuels/Bombardement.png" class="ability-icon">`.trim(),   
      cooldown: 13, // Recharge en secondes    
      damage: 320, // Dégâts de base    
      damagePerLevel: 80, // Dégâts supplémentaires par niveau    
      radius: 65, // Rayon de l'explosion      
      upgradeCost: 120, // Coût de la première amélioration
      bossDamageMultiplier: 2, //degat x2 sur les boss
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
      desc: 'Cadence de tir des batiments boosté',
      icon: `<img src="visuels/Overide.png" class="ability-icon">`.trim(),
      cooldown: 20,
      duration: 10, // Durée au niveau 1
      durationPerLevel: 1, // Durée supplémentaire par niveau
      fireRateMultiplier: 2, // Multiplicateur de cadence
      fireRateMultiplierPerLevel: 0.1,    
      smokeMultiplier: 3, // Multiplicateur de fumée
      upgradeCost: 60
    },

    harvest: {
      name: 'Méga récolte',
      unlockTH: 3, // Débloqué au TH niveau 3
      desc: 'Multiplie les ressources rapportées',
      icon: `<img src="visuels/Harvester-boost.png" class="ability-icon">`.trim(),
      cooldown: 10,
      duration: 15,
      durationPerLevel: 1,
      lootMultiplier: 2, // Multiplicateur de ressources
      lootMultiplierPerLevel: 0.5,
      upgradeCost: 85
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




  /* ============================== ÉTOILES DES NIVEAUX ============================== */

  B.STARS = {

    // Nombre maximum d'étoiles
    max: 3,

    // Conditions pour obtenir 3 étoiles
    perfect: {
      maxDestroyedBuildings: 4, // Maximum 4 bâtiments détruits
      minHpRatio: 1.00,         // 100 % des PV de l'hdv
    },

    // Conditions minimales pour obtenir 2 étoiles
    good: {
      minHpRatio: 0.60,         // Au moins 60 % des PV
    },

  };

  // Calcul des étoiles obtenues à la victoire.
  B.calculateStars = (destroyedBuildings, hpRatio) => {

    const cfg = B.STARS;

    // 3 étoiles : aucune perte de PV et moins de 5 destructions
    if (
      destroyedBuildings <= cfg.perfect.maxDestroyedBuildings &&
      hpRatio >= cfg.perfect.minHpRatio
    ) {
      return 3;
    }

    // 2 étoiles : au moins 60 % des PV restants
    if (hpRatio >= cfg.good.minHpRatio) {
      return 2;
    }

    // 1 étoile : victoire difficile
    return 1;
  };






  WF.Balance = B;
})(window.WF = window.WF || {});
