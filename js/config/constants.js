/**
 * constants.js — Dimensions du monde, position des emplacements de défense, etc.
 *
 * Le monde de jeu est en coordonnées "logiques" : 360 de large (mobile portrait),
 * hauteur variable (H_MIN..H_MAX) selon le ratio de la zone de jeu. Le rendu met ensuite
 * le tout à l'échelle de l'écran réel.
 *
 * La zone de jeu = l'écran MOINS le HUD (haut) et la barre du bas (voir Renderer.fit) :
 * le monde est posé entre les deux, et le décor se prolonge derrière eux.
 */
(function (WF) {
  'use strict';
  const U = WF.Utils;

  const C = {
    W: 360,
    H_MIN: 520,
    H_MAX: 760,   // relevé (660 -> 760) pour que le monde remplisse aussi les écrans très hauts, sans bandes

    /**
     * Décalage vertical de la forteresse, en unités du monde. 0 = bloc "forteresse + emplacements"
     * parfaitement centré entre le HUD et la barre du bas. Valeur positive = plus bas (plus de
     * place au-dessus pour voir arriver les monstres), négative = plus haut.
     */
    FORT_VERTICAL_BIAS: 80,

    /** Rayon approximatif du corps de la forteresse (ciblage / collisions). */
    FORT_RADIUS: 58,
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

    /**
     * Construit la description du monde (taille, centre de la forteresse, slots).
     * Le bloc "forteresse + emplacements" est centré verticalement dans le monde
     * (à FORT_VERTICAL_BIAS près) : son encombrement est calculé d'après SLOT_OFFSETS,
     * donc rien à retoucher si on déplace ou ajoute des emplacements.
     */
    makeWorld(h) {
      const H = U.clamp(Math.round(h), C.H_MIN, C.H_MAX);
      const ys = C.SLOT_OFFSETS.map((o) => o.y);
      const above = Math.max(C.FORT_RADIUS, -Math.min.apply(null, ys) + C.SLOT_RADIUS);  // haut du bloc, au-dessus du centre
      const below = Math.max(C.FORT_RADIUS, Math.max.apply(null, ys) + C.SLOT_RADIUS);   // bas du bloc, sous le centre
      const fc = { x: C.W / 2, y: (H - (above + below)) / 2 + above + C.FORT_VERTICAL_BIAS };
      const slots = C.SLOT_OFFSETS.map((o) => ({ x: fc.x + o.x, y: fc.y + o.y }));
      return { W: C.W, H, fc, slots };
    },
  };

  WF.Const = C;
})(window.WF = window.WF || {});
