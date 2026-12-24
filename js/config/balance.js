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
      hp: 90, dmg: 9, interval: 0.8, range: 20, speed: 52, aggro: 85, leash: 190,
      radius: 6.5, costMul: 1.0,
    },
    arbaletier: {
      name: 'Arbalétier', desc: 'Tire à distance.',
      hp: 42, dmg: 13, interval: 1.1, range: 145, speed: 60, projSpeed: 320,
      radius: 6, costMul: 1.0,
    },
    recolteur: {
      name: 'Récolteur', desc: 'Ramasse le butin laissé au sol par les monstres.',
      hp: 38, dmg: 0, speed: 220, radius: 6, costMul: 0.8,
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
      hp: 720, regen: 0.01, taunt: 46, radius: 20, buildCost: 30, costMul: 1.0,
    },

    // ---------------------------------------------------------------------------
    // MORTIER — tire un obus en cloche : gros dégâts sur une large zone, mais lent,
    // et incapable de toucher les ennemis collés à lui (portée minimale).
    // Tous les réglages du mortier sont ici ; rien n'est codé en dur ailleurs.
    // ---------------------------------------------------------------------------
    mortier: {
      name: 'Mortier', desc: 'Obus en cloche : gros dégâts sur une large zone, mais tir lent. Ne touche pas les ennemis trop proches.',
      unlockTH: 3,        // niveau d'hôtel de ville requis pour le construire

      // --- Combat ---
      hp: 150,            // PV au niveau 1 (x B.growth par niveau)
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

      // --- Divers ---
      radius: 16, buildCost: 75, costMul: 1.0,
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
  // Multiplicateur selon les étoiles obtenues
  B.STAR_REWARD_MULTIPLIERS = {
    1: 1.0,  // 1 étoile : récompense normale
    2: 1.25,  // 2 étoiles
    3: 1.5,  // 3 étoiles 
  };

  // Calcule les récompenses selon le niveau et le nombre d'étoiles obtenues.
  B.levelBonus = (levelNo, stars = 1) => {

    // Récompenses de base
    const k = levelNo * 3;

    const baseScrap = 25 + 9 * k;
    const baseCrystal = 15 + 4 * k;

    // Multiplicateur selon les étoiles
    const multiplier =
      B.STAR_REWARD_MULTIPLIERS[stars] ?? 1;

    return {
      scrap: Math.round(baseScrap * multiplier),
      crystal: Math.round(baseCrystal * multiplier)
    };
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
      icon: `<svg class="ability-icon" viewBox="0 0 70 70" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M42.3571 23.3928C42.3571 15.3571 45.0357 9.99995 50.3928 10.8928C53.9643 11.7857 55.75 10.8928 57.5357 8.21423" stroke-width="8" stroke-linecap="round" stroke="#463321"/>
      <path d="M42.3571 23.3928C42.3571 15.3571 45.0357 9.99995 50.3928 10.8928C53.9643 11.7857 55.75 10.8928 57.5357 8.21423" stroke-width="3" stroke-linecap="round" stroke="#C59A51"/>
      <path d="M34.3214 15.3572C36.1071 15.3572 37 15.3572 38.7857 15.8036L40.5714 12.6786L47.7143 15.3572L46.375 19.8214C55.75 24.7322 61.1071 32.3214 61.1071 41.25C61.1071 55.5357 49.5 66.25 34.3214 66.25C19.1428 66.25 7.53571 55.5357 7.53571 41.25C7.53571 26.9643 19.1428 15.3572 34.3214 15.3572Z" fill="#41454A" stroke-width="4" stroke-linejoin="round" stroke="#42301F"/>
      <path d="M13.7857 52.8572C19.1428 57.3215 25.3928 60 33.4286 60C45.9286 60 55.75 51.9643 59.3214 40.3572C60.2143 53.75 48.6071 64.4643 34.3214 64.4643C25.3928 64.4643 18.25 60 13.7857 52.8572Z" fill="#303338"/>
      <path d="M17.3572 32.3215C18.25 28.75 21.8214 25.1786 25.3929 24.2857C28.0714 23.3929 29.8572 26.0715 28.0714 27.8572C25.3929 29.6429 22.7143 31.4286 20.9286 34.1072C19.1429 35.8929 16.4643 35 17.3572 32.3215Z" fill="#78828A"/>
      <path d="M59.3214 2.85718L60.6607 5.98218L63.7857 7.32146L60.6607 8.66075L59.3214 11.7857L57.9821 8.66075L54.8571 7.32146L57.9821 5.98218L59.3214 2.85718Z" fill="#E7AC48" stroke-width="2" stroke-linejoin="round" stroke="#463321"/>
      </svg>`.trim(),   
      cooldown: 15, // Recharge en secondes    
      damage: 320, // Dégâts de base    
      damagePerLevel: 80, // Dégâts supplémentaires par niveau    
      radius: 65, // Rayon de l'explosion      
      upgradeCost: 125, // Coût de la première amélioration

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
      icon: `<svg class="ability-icon" viewBox="0 0 66 66" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M40.1428 2.64282C33 11.5714 32.1071 19.6071 37.4643 27.6428C40.1428 31.2143 41.9286 33.8928 41.9286 37.4642C47.2857 34.7857 49.0714 29.4285 48.1786 24.0714C53.5357 30.3214 57.5536 37.4642 57.5536 44.6071C57.5536 56.2142 48.1786 63.3571 33 63.3571C17.8214 63.3571 8.44641 56.2142 8.44641 44.6071C8.44641 36.5714 13.3571 31.2143 18.7143 24.9643C25.8571 16.9285 25.8571 7.99997 40.1428 2.64282Z" fill="#E18530" stroke-width="3.3" stroke-linejoin="round" stroke="#382310"/>
      <path d="M31.2142 34.7856C30.3214 41.9285 41.0357 45.4999 41.0357 51.7499C41.0357 56.2142 37.4642 58.8928 32.1071 58.8928C26.75 58.8928 23.1785 56.2142 23.1785 51.7499C23.1785 45.4999 28.5357 42.8214 31.2142 34.7856Z" fill="#F0C060"/>
      </svg>`.trim(),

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
      name: 'Méga récolte',
      unlockTH: 3, // Débloqué au TH niveau 3
      desc: 'Ressources rapportées doublées',
      icon: `<svg class="ability-icon" viewBox="0 0 79 78" fill="none" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
      <path d="M23.769 25.6663L50.841 8.42655L62.4602 35.8321L48.285 64.3947L32.4507 68.6399L14.1905 62.9781L23.769 25.6663Z" fill="#228BD5"/>
      <path d="M23.769 25.6663L22.6936 23.9751C22.2673 24.2465 21.9602 24.6703 21.8343 25.1609L23.769 25.6663ZM50.841 8.42655L52.6791 7.64884C52.449 7.10615 51.9926 6.69167 51.4313 6.51567C50.87 6.33968 50.2607 6.42002 49.7656 6.73532L50.841 8.42655ZM62.4602 35.8321L64.2494 36.729C64.5091 36.2057 64.527 35.5938 64.2983 35.0544L62.4602 35.8321ZM48.285 64.3947L48.8075 66.3292C49.359 66.1813 49.82 65.8036 50.0742 65.2916L48.285 64.3947ZM32.4507 68.6399L31.8665 70.5527C32.2263 70.6643 32.6099 70.6718 32.9731 70.5744L32.4507 68.6399ZM14.1905 62.9781L12.2558 62.4727C11.9898 63.5088 12.5848 64.5741 13.6063 64.8909L14.1905 62.9781ZM23.769 25.6663L24.8444 27.3576L51.9164 10.1178L50.841 8.42655L49.7656 6.73532L22.6936 23.9751L23.769 25.6663ZM50.841 8.42655L49.0029 9.20426L60.6222 36.6098L62.4602 35.8321L64.2983 35.0544L52.6791 7.64884L50.841 8.42655ZM62.4602 35.8321L60.6711 34.9352L46.4959 63.4978L48.285 64.3947L50.0742 65.2916L64.2494 36.729L62.4602 35.8321ZM48.285 64.3947L47.7626 62.4602L31.9282 66.7054L32.4507 68.6399L32.9731 70.5744L48.8075 66.3292L48.285 64.3947ZM32.4507 68.6399L33.0349 66.7272L14.7747 61.0653L14.1905 62.9781L13.6063 64.8909L31.8665 70.5527L32.4507 68.6399ZM14.1905 62.9781L16.1252 63.4835L25.7037 26.1717L23.769 25.6663L21.8343 25.1609L12.2558 62.4727L14.1905 62.9781Z" fill="#493018"/>
      <path d="M26.5781 28.3684L49.3084 13.4444L44.8383 34.0302L25.6831 61.0486L17.383 58.4751L26.5781 28.3684Z" fill="#66DFFF"/>
      <path d="M3.47369 30.4009L22.579 11.1509L43.4211 30.4009L39.9474 56.6509L26.0526 68.9009H5.21054L3.47369 30.4009Z" fill="#228BD5" stroke-width="4" stroke-linejoin="round" stroke="#493018"/>
      <path d="M6.07892 32.1509L22.5789 15.5259L26.0526 33.2951L17.3684 65.4009H7.81576L6.07892 32.1509Z" fill="#66DFFF"/>
      <use xlink:href="#stroke0_2106_508" fill="white"/>
      <mask id="stroke1_2106_508" fill="white">
      <use xlink:href="#stroke0_2106_508"/>
      </mask>
      <path d="M45 48.4999L51.8831 53.5398L40.5 59.9999L47 71.9999L38.4358 73.6002L33 64.5L23.9139 69.0874L16.5 63.4999L29 56.4999L21 44.5L31 44.4999L36.5 52.9999L45 48.4999Z" stroke-width="4" stroke="#3D3D42" mask="url(#stroke1_2106_508)"/>
      <use xlink:href="#stroke2_2106_508" fill="#F0C060"/>
      <mask id="stroke3_2106_508" maskUnits="userSpaceOnUse" x="36.0911" y="26" width="42" height="52" fill="black">
      <rect fill="white" x="36.0911" y="26" width="42" height="52"/>
      <use xlink:href="#stroke2_2106_508"/>
      </mask>
      <path d="M41.0511 73V66.152C42.2884 64.1467 43.6751 62.312 45.2111 60.648C46.7471 58.9413 48.4964 57.2347 50.4591 55.528C52.8484 53.48 54.5764 51.9013 55.6431 50.792C56.7097 49.6827 57.2431 48.5307 57.2431 47.336C57.2431 45.3307 55.7711 44.328 52.8271 44.328C50.9071 44.328 49.0511 44.5413 47.2591 44.968C45.5097 45.3947 43.8457 45.9493 42.2671 46.632V33.768C44.1444 32.9573 46.3631 32.3173 48.9231 31.848C51.4831 31.3787 54.1497 31.144 56.9231 31.144C62.3844 31.144 66.4377 32.3813 69.0831 34.856C71.7284 37.3307 73.0511 40.5733 73.0511 44.584C73.0511 46.3333 72.8591 47.848 72.4751 49.128C72.0911 50.408 71.4511 51.624 70.5551 52.776C69.7017 53.8853 68.5284 55.1013 67.0351 56.424C66.1817 57.192 65.2431 58.024 64.2191 58.92C63.1951 59.7733 62.4484 60.5413 61.9791 61.224H73.3711V73H41.0511Z" stroke-width="8.8" stroke="#2B1D14" mask="url(#stroke3_2106_508)"/>
      <defs>
      <path id="stroke0_2106_508" d="M45 48.4999L51.8831 53.5398L40.5 59.9999L47 71.9999L38.4358 73.6002L33 64.5L23.9139 69.0874L16.5 63.4999L29 56.4999L21 44.5L31 44.4999L36.5 52.9999L45 48.4999Z"/>
      <path id="stroke2_2106_508" d="M41.0511 73V66.152C42.2884 64.1467 43.6751 62.312 45.2111 60.648C46.7471 58.9413 48.4964 57.2347 50.4591 55.528C52.8484 53.48 54.5764 51.9013 55.6431 50.792C56.7097 49.6827 57.2431 48.5307 57.2431 47.336C57.2431 45.3307 55.7711 44.328 52.8271 44.328C50.9071 44.328 49.0511 44.5413 47.2591 44.968C45.5097 45.3947 43.8457 45.9493 42.2671 46.632V33.768C44.1444 32.9573 46.3631 32.3173 48.9231 31.848C51.4831 31.3787 54.1497 31.144 56.9231 31.144C62.3844 31.144 66.4377 32.3813 69.0831 34.856C71.7284 37.3307 73.0511 40.5733 73.0511 44.584C73.0511 46.3333 72.8591 47.848 72.4751 49.128C72.0911 50.408 71.4511 51.624 70.5551 52.776C69.7017 53.8853 68.5284 55.1013 67.0351 56.424C66.1817 57.192 65.2431 58.024 64.2191 58.92C63.1951 59.7733 62.4484 60.5413 61.9791 61.224H73.3711V73H41.0511Z"/>
      </defs>
      </svg>`.trim(),

      cooldown: 10,

      duration: 15,
      durationPerLevel: 1,

      // Multiplicateur de ressources
      lootMultiplier: 2,
      lootMultiplierPerLevel: 0.5,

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
