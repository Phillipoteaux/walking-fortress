/**
 * gamemodes.js
 *
 * Configuration des modes de jeu de Walking Fortress.
 *
 * Pour ajouter un mode :
 * 1. Ajouter une entrée dans MODES.
 * 2. Définir ses règles.
 * 3. Ajouter son identifiant dans l'interface.
 *
 * Les moteurs de combat et de progression restent communs.
 */

(function (WF) {
  'use strict';

  const MODES = {

    // =====================================
    // MODE NORMAL
    // =====================================

    normal: {

      id: 'normal',
      name: 'Normal',

      // Monnaies disponibles
      currencies: ['scrap', 'crystal'],

      // Progression
      resetOnDefeat: false,
      resetOnQuitWave: false,

      // Régénération entre les vagues
      fortRegenBetweenWaves: 0,

      // Apparence
      mapBorderColor: null,

      // Sauvegarde
      saveKey: 'wf_save_normal'
    },

    // =====================================
    // MODE HARDCORE
    // =====================================

    hardcore: {

      id: 'hardcore',
      name: 'Hardcore',

      // Monnaie unique
      currencies: ['redCrystal'],

      // Progression
      resetOnDefeat: true,
      resetOnQuitWave: true,

      // Régénération entre les vagues
      fortRegenBetweenWaves: 0,

      // Apparence
      mapBorderColor: '#c92a2a',

      // Sauvegarde
      saveKey: 'wf_save_hardcore'
    }
  };

  const GameModes = {

    MODES,

    // Mode par défaut
    DEFAULT: 'normal',

    // Récupérer une configuration
    get(mode) {
      return MODES[mode] || MODES.normal;
    },

    // Vérifier si un mode existe
    exists(mode) {
      return Object.hasOwn(MODES, mode);
    },

    // Vérifier si le mode est Hardcore
    isHardcore(mode) {
      return mode === 'hardcore';
    },

    // Vérifier si une défaite réinitialise la partie
    resetOnDefeat(mode) {
      return this.get(mode).resetOnDefeat;
    },

    // Vérifier si un abandon réinitialise la partie
    resetOnQuitWave(mode) {
      return this.get(mode).resetOnQuitWave;
    }
  };

  WF.GameModes = GameModes;

})(window.WF = window.WF || {});