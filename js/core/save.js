/**
 * save.js — Sauvegarde locale (localStorage). Tout échec est silencieux
 * (navigation privée, stockage indisponible...).
 */
(function (WF) {
  'use strict';

  const Save = {
    load() {
      try {
        const raw = window.localStorage.getItem(WF.Const.SAVE_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) { return null; }
    },
    save(data) {
      try { window.localStorage.setItem(WF.Const.SAVE_KEY, JSON.stringify(data)); } catch (e) { /* ignoré */ }
    },
    clear() {
      try { window.localStorage.removeItem(WF.Const.SAVE_KEY); } catch (e) { /* ignoré */ }
    },
  };

  WF.Save = Save;
})(window.WF = window.WF || {});
