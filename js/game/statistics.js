/**
 * statistics.js
 *
 * Statistiques de Walking Fortress.
 *
 * ACCOUNT : statistiques permanentes.
 * SESSION : statistiques de la partie actuelle.
 *
 * Pour ajouter une statistique :
 * - Ajouter son identifiant dans DEFINITIONS.
 * - Appeler Statistics.add() au bon endroit du jeu.
 */

(function (WF) {
  'use strict';

  const DEFINITIONS = {

    damageDealt: {
      name: 'Dégâts infligés',
      initial: 0
    },

    deaths: {
      name: 'Nombre de morts',
      initial: 0
    },

    wavesCompleted: {
      name: 'Vagues terminées',
      initial: 0
    },

    monstersKilled: {
      name: 'Monstres tués',
      initial: 0
    },

    troopsLost: {
      name: 'Troupes perdues',
      initial: 0
    }
  };

  function createStats() {

    const stats = {
      troopDamage: {},
      buildingDamage: {}
    };

    for (const [key, def] of Object.entries(DEFINITIONS)) {
      stats[key] = def.initial;
    }

    return stats;
  }

  function normalize(stats) {

    const defaults = createStats();

    return {
      ...defaults,
      ...(stats || {}),

      troopDamage: {
        ...(stats?.troopDamage || {})
      },

      buildingDamage: {
        ...(stats?.buildingDamage || {})
      }
    };
  }

  const Statistics = {

    DEFINITIONS,

    createStats,
    normalize,

    // Ajouter une valeur à une statistique
    add(stats, key, amount = 1) {

      if (!Object.hasOwn(DEFINITIONS, key)) return;

      const value = Number(amount);

      if (!Number.isFinite(value) || value <= 0) return;

      stats[key] = (stats[key] || 0) + value;
    },

    // Enregistrer les dégâts d'une unité
    addDamage(stats, category, type, damage) {

      if (
        !['troop', 'building'].includes(category) ||
        !type ||
        !Number.isFinite(damage) ||
        damage <= 0
      ) return;

      const key = category === 'troop'
        ? 'troopDamage'
        : 'buildingDamage';

      stats[key] ||= {};

      stats[key][type] =
        (stats[key][type] || 0) + damage;
    },

    // Identifier l'unité ayant infligé le plus de dégâts
    favorite(damageMap) {

      const entries = Object.entries(damageMap || {});

      if (!entries.length) return null;

      entries.sort((a, b) => b[1] - a[1]);

      return {
        type: entries[0][0],
        damage: entries[0][1]
      };
    }
  };

  WF.Statistics = Statistics;

})(window.WF = window.WF || {});
