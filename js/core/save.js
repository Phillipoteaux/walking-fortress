/**
 * save.js — Sauvegardes indépendantes par mode.
 *
 * NORMAL :
 * Conserve la clé historique WF.Const.SAVE_KEY.
 *
 * HARDCORE :
 * Utilise une sauvegarde indépendante.
 *
 * Les deux modes ne peuvent pas écraser
 * leurs sauvegardes respectives.
 */

(function (WF) {
  'use strict';

  // =====================================
  // CLÉS DE SAUVEGARDE
  // =====================================

  const SAVE_KEYS = {
    normal: WF.Const.SAVE_KEY,
    hardcore: 'wf_save_hardcore'
  };

  // =====================================
  // SYSTÈME DE SAUVEGARDE
  // =====================================

  const Save = {

    // Récupérer la clé du mode
    key(mode = 'normal') {
      return SAVE_KEYS[mode] || SAVE_KEYS.normal;
    },

    // Charger une sauvegarde
    load(mode = 'normal') {
      try {
        const raw = localStorage.getItem(this.key(mode));
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        console.error('Erreur de chargement :', e);
        return null;
      }
    },

    // Enregistrer une sauvegarde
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

    // Supprimer uniquement la sauvegarde du mode
    clear(mode = 'normal') {
      try {
        localStorage.removeItem(this.key(mode));
        return true;
      } catch (e) {
        console.error('Erreur de suppression :', e);
        return false;
      }
    }
  };

  WF.Save = Save;

})(window.WF = window.WF || {});