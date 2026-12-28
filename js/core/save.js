/**
 * save.js
 *
 * Sauvegardes indépendantes :
 *
 * - Normal
 * - Hardcore
 * - Compte permanent
 */

(function (WF) {
  'use strict';

  const SAVE_KEYS = {
    normal: WF.Const.SAVE_KEY,
    hardcore: 'wf_save_hardcore'
  };

  // Sauvegarde permanente
  const ACCOUNT_KEY = 'wf_account';

  function createAccount() {

    return {

      version: 1,

      // Statistiques permanentes
      stats: WF.Statistics.createStats(),

      // Skins possédés et sélectionnés
      skins: {
        unlocked: ['default'],
        equipped: 'default'
      },

      // Records Hardcore
      hardcoreRecords: {
        bestLevel: 1,
        mostWaves: 0,
        mostKills: 0,
        bestDamage: 0
      }
    };
  }

  const Save = {

    // =====================================
    // SAUVEGARDES DES MODES
    // =====================================

    key(mode = 'normal') {
      return SAVE_KEYS[mode] || SAVE_KEYS.normal;
    },

    load(mode = 'normal') {

      try {
        const raw = localStorage.getItem(this.key(mode));

        return raw ? JSON.parse(raw) : null;

      } catch (e) {
        console.error('Erreur de chargement :', e);
        return null;
      }
    },

    save(data, mode = 'normal') {

      try {
        localStorage.setItem(
          this.key(mode),
          JSON.stringify(data)
        );

        return true;

      } catch (e) {
        console.error('Erreur de sauvegarde :', e);
        return false;
      }
    },

    clear(mode = 'normal') {

      try {
        localStorage.removeItem(this.key(mode));
        return true;

      } catch (e) {
        console.error('Erreur de suppression :', e);
        return false;
      }
    },

    // =====================================
    // SAUVEGARDE PERMANENTE DU COMPTE
    // =====================================

    loadAccount() {

      const defaults = createAccount();

      try {

        const raw = localStorage.getItem(ACCOUNT_KEY);

        if (!raw) return defaults;

        const saved = JSON.parse(raw);

        return {

          ...defaults,
          ...saved,

          stats: WF.Statistics.normalize(saved.stats),

          skins: {
            ...defaults.skins,
            ...(saved.skins || {})
          },

          hardcoreRecords: {
            ...defaults.hardcoreRecords,
            ...(saved.hardcoreRecords || {})
          }
        };

      } catch (e) {
        console.error('Erreur de chargement du compte :', e);
        return defaults;
      }
    },

    saveAccount(data) {

      try {

        localStorage.setItem(
          ACCOUNT_KEY,
          JSON.stringify(data)
        );

        return true;

      } catch (e) {
        console.error('Erreur de sauvegarde du compte :', e);
        return false;
      }
    }
  };

  WF.Save = Save;

})(window.WF = window.WF || {});