/**
 * constants.js — Dimensions du monde, position des emplacements de défense, etc.
 *
 * Le monde de jeu est en coordonnées "logiques" : 360 de large (mobile portrait),
 * hauteur variable (520..660) selon le ratio de l'écran. Le rendu met ensuite
 * le tout à l'échelle de l'écran réel.
 */
(function (WF) {
  'use strict';
  const U = WF.Utils;

  const C = {
    W: 360,
    H_MIN: 520,
    H_MAX: 660,

    /** Rayon approximatif du corps de la forteresse (ciblage / collisions). */
    FORT_RADIUS: 58,
    /** Distance entre le centre de la forteresse et le bas du monde. */
    FORT_BOTTOM_MARGIN: 205,

    /** Rayon tactile d'un emplacement de bâtiment. */
    SLOT_RADIUS: 22,
    /**
     * Les 7 emplacements autour de la forteresse (offsets par rapport à son centre).
     * Ordre de déblocage : 3 au niveau 1 (face avant), 5 au niveau 2, 7 au niveau 3.
     */
    SLOT_OFFSETS: [
      { x: 0, y: -100 },   // 0 : devant
      { x: -85, y: -72 },  // 1 : avant gauche
      { x: 85, y: -72 },   // 2 : avant droit
      { x: -118, y: 0 },   // 3 : flanc gauche
      { x: 118, y: 0 },    // 4 : flanc droit
      { x: -85, y: 78 },   // 5 : arrière gauche
      { x: 85, y: 78 },    // 6 : arrière droit
    ],

    DROP_LIFETIME: 30,     // secondes avant que le butin disparaisse
    DROP_PICK_RADIUS: 20,  // rayon tactile d'un butin

    SAVE_KEY: 'walking-fortress-save-v1',

    /** Construit la description du monde (taille, centre de la forteresse, slots). */
    makeWorld(h) {
      const H = U.clamp(Math.round(h), C.H_MIN, C.H_MAX);
      const fc = { x: C.W / 2, y: H - C.FORT_BOTTOM_MARGIN };
      const slots = C.SLOT_OFFSETS.map((o) => ({ x: fc.x + o.x, y: fc.y + o.y }));
      return { W: C.W, H, fc, slots };
    },
  };

  WF.Const = C;
})(window.WF = window.WF || {});
