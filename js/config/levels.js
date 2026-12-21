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
      theme: {
        ground: '#86b86a', blotA: '#9bc97d', blotB: '#74a559', deco: 'plain',
        mon: { rampant: '#c2457a', brute: '#6b3f8f', cracheur: '#f2a33a', artilleur: '#8a3b3b', boss: '#7b2d8e' },
      },
    },
    {
      id: 1, name: 'Marais à vapeur', levels: [4, 5, 6],
      theme: {
        ground: '#4c9a8a', blotA: '#5fb0a0', blotB: '#3f8576', deco: 'swamp',
        mon: { rampant: '#e0674f', brute: '#5a3f99', cracheur: '#f4d03f', artilleur: '#a23b6b', boss: '#a3366b' },
      },
    },
    {
      id: 2, name: 'Canyon rouillé', levels: [7, 8, 9],
      theme: {
        ground: '#d9a066', blotA: '#e7b680', blotB: '#c58b53', deco: 'canyon',
        mon: { rampant: '#4f7fd1', brute: '#3a4a8f', cracheur: '#7ad3c4', artilleur: '#5b3f8f', boss: '#2f3f8f' },
      },
    },
    {
      id: 3, name: 'Cratère de fer', levels: [10],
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
    waveSpec(levelNo, wave) {
      const k = L.monsterLevel(levelNo, wave);
      const n = 20 + Math.floor(k * 0.7); // nombre de monstres
      const armoredShare = Math.min(0.45, 0.12 + 0.015 * k); // les cuirassés sont plus rares
      const rangedShare = 0.3;
      const interval = Math.max(0.55, 1.5 - k * 0.03);   // cadence d'apparition
      const spawns = [];
      for (let i = 0; i < n; i++) {
        const armored = Math.random() < armoredShare;
        const ranged = Math.random() < rangedShare;
        const type = ranged ? (armored ? 'artilleur' : 'cracheur') : (armored ? 'brute' : 'rampant');

        //lieu d'apparition randomisé
        const r = Math.random();
        const side = r < 0.6 ? 'top' : r < 0.8 ? 'left' : 'right';
        spawns.push({ t: i * interval + Math.random() * 0.3, type, side });
      }
      if (wave === L.WAVES) spawns.push({ t: n * interval + 4, type: 'boss', side: 'top' });
      return { mLevel: k, spawns };
    },
  };

  WF.Levels = L;
})(window.WF = window.WF || {});
