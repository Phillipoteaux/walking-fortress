/**
 * levels.js — Régions, niveaux et composition des vagues.
 *
 * 10 niveaux répartis sur 4 régions. Chaque niveau = 3 vagues ; un boss
 * apparaît à la fin de la 3e vague. Niveau des monstres = (niveau-1)*3 + vague.
 */
(function (WF) {
  'use strict';
  const U = WF.Utils;

  const regions = [
    {
      id: 0, name: 'Plaines de cuivre', levels: [1, 2, 3],
      // Probabilités d'apparition des monstres
      spawnWeights: {
        rampant: 50,    // 50 %
        brute: 25,      // 25 %
        cracheur: 15,   // 15 %
        artilleur: 10,  // 10 %
      },
      theme: {
        ground: '#86b86a', blotA: '#9bc97d', blotB: '#74a559', deco: 'plain',
        mon: { rampant: '#c2457a', brute: '#6b3f8f', cracheur: '#f2a33a', artilleur: '#8a3b3b', boss: '#7b2d8e' },
      },
    },
    {
      id: 1, name: 'Marais à vapeur', levels: [4, 5, 6],
      spawnWeights: {
        rampant: 30,
        brute: 30,
        cracheur: 25,
        artilleur: 15,
      },
      theme: {
        ground: '#4c9a8a', blotA: '#5fb0a0', blotB: '#3f8576', deco: 'swamp',
        mon: { rampant: '#e0674f', brute: '#5a3f99', cracheur: '#f4d03f', artilleur: '#a23b6b', boss: '#a3366b' },
      },
    },
    {
      id: 2, name: 'Canyon rouillé', levels: [7, 8, 9],
      spawnWeights: {
        rampant: 20,
        brute: 35,
        cracheur: 20,
        artilleur: 25,
      },
      theme: {
        ground: '#d9a066', blotA: '#e7b680', blotB: '#c58b53', deco: 'canyon',
        mon: { rampant: '#4f7fd1', brute: '#3a4a8f', cracheur: '#7ad3c4', artilleur: '#5b3f8f', boss: '#2f3f8f' },
      },
    },
    {
      id: 3, name: 'Cratère de fer', levels: [10],
      spawnWeights: {
        rampant: 15,
        brute: 35,
        cracheur: 20,
        artilleur: 30,
      },
      theme: {
        ground: '#5b3a3a', blotA: '#6e4747', blotB: '#472c2c', deco: 'crater',
        mon: { rampant: '#7ad36a', brute: '#3f9a5a', cracheur: '#d6e86a', artilleur: '#3a9a9a', boss: '#6fd08c' },
      },
    },
  ];

  const levelNames = [
    'Prairie aux Engrenages', 'Bois des Ressorts', 'Colline de Laiton',
    'Marais Brumeux', 'Tourbière Fumante', 'Lac Chaudron',
    'Canyon Écarlate', 'Mesa de Rouille', 'Gorge des Pistons',
    'Cratère du Colosse',
  ];

  /* ==========EXCEPTIONS PAR NIVEAU======= */

  // Permet de modifier les probabilités
  // d'un niveau sans toucher à sa région.

  const levelSpawnOverrides = {

    // NIVEAU 1 : aucun ennemi à distance
    1: {
      cracheur: 0,
      artilleur: 0,
    },

    // Niveaux 2 et 3 : utilisent les probabilités normales de leur région. Les poids restants sont automatiquement redistribués proportionnellement
  };

  const L = {
    regions,
    LEVEL_COUNT: 10,
    WAVES: 3,

    regionOf: (levelNo) => regions.find((r) => r.levels.includes(levelNo)),
    name: (levelNo) => levelNames[levelNo - 1],
    /** Niveau des monstres pour (niveau du jeu, numéro de vague 1..3). */
    monsterLevel: (levelNo, wave) => (levelNo - 1) * 3 + wave,

    /**
     * Génère la liste des apparitions d'une vague :
     * [{ t: délai(s), type, side: 'top'|'left'|'right' }]
     * La dernière entrée de la vague 3 est le boss.
     */
    // waveSpec(levelNo, wave) {
    //   const k = L.monsterLevel(levelNo, wave);
    //   const n = 20 + Math.floor(k * 0.7); // nombre de monstres
    //   const armoredShare = Math.min(0.45, 0.12 + 0.015 * k); // les cuirassés sont plus rares
    //   const rangedShare = 0.3;
    //   const interval = Math.max(0.55, 1.5 - k * 0.03);   // cadence d'apparition
    //   const spawns = [];
    //   for (let i = 0; i < n; i++) {
    //     const armored = Math.random() < armoredShare;
    //     const ranged = Math.random() < rangedShare;
    //     const type = ranged ? (armored ? 'artilleur' : 'cracheur') : (armored ? 'brute' : 'rampant');

    //     //lieu d'apparition randomisé
    //     const r = Math.random();
    //     const side = r < 0.6 ? 'top' : r < 0.8 ? 'left' : 'right';
    //     spawns.push({ t: i * interval + Math.random() * 0.3, type, side });
    //   }
    //   if (wave === L.WAVES) spawns.push({ t: n * interval + 4, type: 'boss', side: 'top' });
    //   return { mLevel: k, spawns };
    // },

        /**
     * Génération des vagues selon la région.
     *
     * Les probabilités des monstres sont définies
     * dans spawnWeights.
     *
     * levelSpawnOverrides permet de modifier
     * certains niveaux individuellement.
     */
    waveSpec(levelNo, wave) {

      // 1. DIFFICULTÉ DE LA VAGUE
      const k = L.monsterLevel(levelNo, wave); // Niveau des monstres

      // Nombre total de monstres
      // 20 = quantité de base
      // 0.7 = augmentation avec le niveau
      const n = 20 + Math.floor(k * 0.7);

      // Cadence d'apparition
      // 1.5 = délai initial
      // 0.03 = accélération par niveau
      // 0.55 = délai minimum
      const interval = Math.max(
        0.55,
        1.5 - k * 0.03
      );


      // 2. RÉGION ACTUELLE
      const region = L.regionOf(levelNo);
      if (!region) {
        throw new Error(
          `Région introuvable pour le niveau ${levelNo}`
        );
      }      
      const weights = { // Probabilités normales de la région
        ...region.spawnWeights
      };
      const overrides = // Exceptions propres au niveau
        levelSpawnOverrides[levelNo] || {};    
      Object.assign(weights, overrides); // Appliquer les exceptions


      //  3. PRÉPARATION DES PROBABILITÉS

      // Ignorer les monstres désactivés et les probabilités invalides.
      const entries = Object.entries(weights)
        .filter(([type, weight]) =>
          type !== 'boss' &&
          Number.isFinite(weight) &&
          weight > 0
        );

      // Somme des poids disponibles
      const totalWeight = entries.reduce(
        (sum, [, weight]) => sum + weight,
        0
      );

      if (totalWeight <= 0) {
        throw new Error(
          `Aucun monstre disponible au niveau ${levelNo}`
        );
      }

      // 4. SÉLECTION ALÉATOIRE D'UN MONSTRE
      function randomMonster() {
        let roll = Math.random() * totalWeight;
        for (const [type, weight] of entries) {
          roll -= weight;
          if (roll < 0) {
            return type;
          }
        }
        return entries[entries.length - 1][0];
      }

      // 5. GÉNÉRATION DES APPARITIONS
      const spawns = [];
      for (let i = 0; i < n; i++) {

        // Choisir le monstre selon les poids
        const type = randomMonster();

        // Choisir son côté d'apparition
        const r = Math.random();
        const side =
          r < 0.6 ? 'top' :
          r < 0.8 ? 'left' :
          'right';

        // Ajouter le monstre à la vague
        spawns.push({
          t: i * interval + Math.random() * 0.3,
          type,
          side
        });
      }

      // 6. BOSS DE LA DERNIÈRE VAGUE
      if (wave === L.WAVES) {
        spawns.push({
          t: n * interval + 4,
          type: 'boss',
          side: 'top'
        });
      }
      return {
        mLevel: k,
        spawns
      };
    },
  };

  WF.Levels = L;
})(window.WF = window.WF || {});
