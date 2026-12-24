/**
 * utils.js — Petites fonctions utilitaires (maths, aléatoire, déplacement).
 * Toutes les briques du jeu s'attachent à l'espace de noms global `WF`
 * (pas de modules ES : le jeu fonctionne aussi en double-cliquant index.html).
 */
(function (WF) {
  'use strict';

  const U = {
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    rand: (a, b) => a + Math.random() * (b - a),
    pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
    dist: (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay),
    angle: (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax),
    easeOut: (t) => 1 - (1 - t) * (1 - t),

    /**
     * Déplace l'objet `o` vers (tx, ty) à la vitesse `speed`.
     * Met à jour o.face (direction) et o.moving. Renvoie la distance restante.
     */
    moveToward(o, tx, ty, speed, dt) {
      const dx = tx - o.x, dy = ty - o.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.001) return 0;
      const step = Math.min(d, speed * dt);
      o.x += (dx / d) * step;
      o.y += (dy / d) * step;
      o.face = Math.atan2(dy, dx);
      o.moving = true;
      return d - step;
    },

    /** Générateur pseudo-aléatoire déterministe (pour des décors stables). */
    seeded(seed) {
      let a = seed >>> 0;
      return function () {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },

    /** Format compact des nombres (12 345 -> "12.3k"). */
    fmt(n) {
      n = Math.floor(n);

      const compact = (value, suffix) =>
        parseFloat(value.toFixed(1)) + suffix;

      if (n >= 10000000) return Math.floor(n / 1000000) + 'M';
      if (n >= 1000000) return compact(n / 1000000, 'M');

      if (n >= 100000) return Math.floor(n / 1000) + 'k';
      if (n >= 10000) return compact(n / 1000, 'k');

      return String(n);
    },
  };

  WF.Utils = U;
})(window.WF = window.WF || {});
