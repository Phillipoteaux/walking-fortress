/**
 * drop.js - Gestion des ressources au sol
 * et transportées par les récolteurs.
 */

(function (WF) {
  'use strict';

  const U = WF.Utils;

  const Drop = {

    // Création d'un drop
    create(type, value, x, y) {
      return {
        kind: 'drop',
        type,
        value,
        x,
        y,

        life: WF.Const.DROP_LIFETIME,

        claimed: null,
        carriedBy: null,

        priority: false,
        gone: false,
        bob: U.rand(0, 6),
      };
    },

    // Ramassage sans comptabilisation
    pickup(drop, troop) {
      if (
        !drop ||
        drop.gone ||
        drop.carriedBy ||
        (drop.claimed && drop.claimed !== troop)
      ) {
        return false;
      }

      drop.claimed = troop;
      drop.carriedBy = troop;
      troop.cargo = drop;

      return true;
    },

    // Le récolteur perd son butin
    release(troop) {
      const drop = troop.cargo;

      if (!drop) return null;

      // Position du drop à la mort
      drop.x = troop.x;
      drop.y = troop.y;

      // Le drop redevient disponible
      drop.claimed = null;
      drop.carriedBy = null;
      drop.gone = false;
      drop.priority = false;

      // Réinitialisation de sa durée de vie
      drop.life = WF.Const.DROP_LIFETIME;

      troop.cargo = null;

      return drop;
    },

  };

  WF.Drop = Drop;

})(window.WF = window.WF || {});