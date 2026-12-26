/**
 * economy.js
 *
 * Gestion des ressources selon le mode de jeu.
 *
 * NORMAL :
 * - Ferraille
 * - Cristaux
 *
 * HARDCORE :
 * - Cristaux rouges uniquement
 *
 * Les coûts restent définis dans balance.js.
 */

(function (WF) {
  'use strict';

  const Economy = {

    // =====================================
    // CONVERSION DES COÛTS
    // =====================================

    convertCost(cost, mode) {

      if (!cost) return {};

      // Mode Normal : aucune conversion
      if (mode !== 'hardcore') {
        return { ...cost };
      }

      // Mode Hardcore : monnaie unique
      return {
        redCrystal:
          (cost.scrap || 0) +
          (cost.crystal || 0) +
          (cost.redCrystal || 0)
      };
    },

    // =====================================
    // CONVERSION DES GAINS
    // =====================================

    convertReward(reward, mode) {

      if (!reward) return {};

      if (mode !== 'hardcore') {
        return { ...reward };
      }

      return {
        redCrystal:
          (reward.scrap || 0) +
          (reward.crystal || 0) +
          (reward.redCrystal || 0)
      };
    },

    // =====================================
    // VÉRIFIER LES RESSOURCES
    // =====================================

    canAfford(stock, cost, mode) {

      const converted = this.convertCost(cost, mode);

      return Object.entries(converted).every(
        ([currency, amount]) =>
          (stock[currency] || 0) >= amount
      );
    },

    // =====================================
    // DÉPENSER DES RESSOURCES
    // =====================================

    spend(stock, cost, mode) {

      const converted = this.convertCost(cost, mode);

      if (!this.canAfford(stock, cost, mode)) {
        return false;
      }

      for (const [currency, amount] of Object.entries(converted)) {
        stock[currency] -= amount;
      }

      return true;
    },

    // =====================================
    // AJOUTER DES RESSOURCES
    // =====================================

    add(stock, currency, amount, mode) {

      const target =
        mode === 'hardcore'
          ? 'redCrystal'
          : currency;

      stock[target] = (stock[target] || 0) + amount;
    },

    // =====================================
    // AFFICHAGE DES COÛTS
    // =====================================

    displayCost(cost, mode) {
      return this.convertCost(cost, mode);
    }
  };

  WF.Economy = Economy;

})(window.WF = window.WF || {});