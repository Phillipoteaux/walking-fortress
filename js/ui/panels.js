/**
 * panels.js — Panneaux du bas (feuille) : troupes, hôtel de ville, emplacement de
 * bâtiment, pause. Le HTML est regénéré à chaque action ; les clics sont gérés
 * par délégation grâce aux attributs data-act / data-*.
 */
(function (WF) {
  'use strict';
  const B = WF.Balance, U = WF.Utils;

  const ico = (k) => `<i class="ico ico-${k}"></i>`;
  // =====================================
  // AFFICHAGE DES COÛTS SELON LE MODE
  // =====================================
  function costHtml(cost, g) {
    // Convertir le coût selon le mode actif
    const converted = WF.Economy.displayCost(
      cost,
      g.mode
    );
    const parts = [];
    // Mode Hardcore : cristaux rouges uniquement
    if (g.mode === 'hardcore') {
      if (converted.redCrystal) {
        parts.push(
          `${U.fmt(converted.redCrystal)} ${ico('redCrystal')}`
        );
      }
    } else {
      // Mode Normal : ferraille et cristaux
      if (converted.scrap) {
        parts.push(
          `${U.fmt(converted.scrap)} ${ico('scrap')}`
        );
      }
      if (converted.crystal) {
        parts.push(
          `${U.fmt(converted.crystal)} ${ico('crystal')}`
        );
      }
    }
    // Afficher le coût en rouge si les ressources manquent
    const bad = !g.canAfford(cost) ? ' bad' : '';
    return `
      <span class="cost${bad}">
        ${parts.join(' &nbsp;')}
      </span>
    `;
  }
    const head = (title, extra = '', backToPause = false) => `
    <div class="sheet-head">
      <h3>${title}</h3>
      ${extra}
      <button
        class="btn alt icon"
        data-act="${backToPause ? 'pause-back' : 'close'}"
        aria-label="${backToPause ? 'Retour à la pause' : 'Fermer'}"
      >
        ${backToPause ? '<img src="visuels/back.png" class="btn-icon">' : '✕'}
      </button>
    </div>
  `;
  const f1 = (n) => (n >= 100 ? Math.round(n) : n.toFixed(1)).toString().replace('.', ',');

  /* ============================== Contenus ============================== */

  function troopsHtml(g) {
    const used = g.usedCapacity(), cap = g.capacity(), maxLvl = g.maxUnitLevel();

    let h = head('Troupes');

    // GARNISON ===========================

    h += `<div class="card"><div class="row sp"><b>Garnison</b><span>${used} / ${cap}</span></div>
      <div class="bar-cap"><div style="width:${(used / cap) * 100}%"></div></div>
      <p class="note">Le renvoi de troupes rembourse 50 % du prix actuel.</p></div>`;

    // AFFICHAGE DES TROUPES ==========================

    for (const type of B.troopOrder) {

      const d = B.troops[type];

      // =====================================
      // DÉBLOCAGE DES TROUPES
      // =====================================

      // Niveau de forteresse nécessaire
      // 1 par défaut pour les troupes classiques
      // 5 pour le Bombardier
      const unlockTH = d.unlockTH || 1;

      // Vérifier si la troupe est débloquée
      const unlocked = g.th >= unlockTH;

      const lvl = g.troopLevels[type];
      const s = B.troopStats(type, lvl);

      // Prix de l'amélioration
      const atMax = lvl >= maxLvl;
      const cost = B.troopUpgradeCost(type, lvl);

      // PRIX DE RECRUTEMENT / REMBOURSEMENT ==========================

      const recruitCost = B.troopRecruitCost(type, lvl);
      const refund = B.troopRefund(type, lvl);

      // Vérifier le recrutement avec la monnaie du mode actif
      const canRecruit =
        unlocked &&
        used < cap &&
        g.canAfford({ crystal: recruitCost });
      // Un récolteur doit toujours être conservé
      const canRemove =
        g.troopCounts[type] > 0 &&
        (type !== 'recolteur' || g.troopCounts.recolteur > 1);

      // =====================================
      // STATISTIQUES
      // =====================================

      const stats =
        `<span><i>PV</i> ${Math.round(s.hp)}</span>` +
        (d.dmg
          ? `<span><i>Dégâts</i> ${f1(s.dmg)}</span><span><i>Cadence</i> ${f1(1 / d.interval)}/s</span>`
          : `<span><i>Vitesse</i> ${f1(s.speed)}</span>`);

      // =====================================
      // CARTE DE LA TROUPE
      // =====================================

      h += `<div class="card">
        <div class="row sp">
          <h4>${d.name}<span class="tag">Niv. ${lvl}/${maxLvl}</span></h4>
        </div>

        <p>${d.desc}</p>

        ${!unlocked
          ? `<span class="tag solo">🔒 Hôtel de ville niv. ${unlockTH}</span>`
          : ''
        }
        
        ${unlocked ? `
          <div class="stats">${stats}</div>
          
          <div class="row sp">
            <div class="stepper">
              <!-- SUPPRESSION / REMBOURSEMENT -->
              <button class="btn alt${canRemove ? '' : ' off'}"
                data-act="troop-sub"
                data-type="${type}"
                title="Remboursement : ${refund} cristaux"
                ${canRemove ? '' : 'disabled'}>
                <small>+ ${U.fmt(refund)} ${ico(g.mode === 'hardcore' ? 'redCrystal' : 'crystal')}</small>
              </button>

              <!-- EFFECTIF ACTUEL -->
              <span>${g.troopCounts[type]}</span>

              <!-- RECRUTEMENT / PRIX -->
              <button class="btn alt${canRecruit ? '' : ' off'}"
                data-act="troop-add"
                data-type="${type}"
                title="Recrutement : ${recruitCost} cristaux"
                ${canRecruit ? '' : 'disabled'}>
                <small>${costHtml({ crystal: recruitCost }, g)}</small>
              </button>
            </div>

            <!-- AMÉLIORATION -->
            <button class="btn${atMax ? ' off' : ''}"
              data-act="troop-up"
              data-type="${type}">
              ${atMax ? 'Niveau max' : `<img src="visuels/upgrade.svg" class="btn-icon"> ${costHtml(cost, g)}`}
            </button>
          </div>` : ''
        }
      </div>`;
    }

    return h;
  }

  function townHtml(g) {
    const th = g.th,
      T = B.TH,
      nx = th < T.slots.length ? th + 1 : null,
      cost = g.thCost();
    const row = (label, key, fmt) => `<tr><td>${label}</td><td>${fmt ? fmt(T[key][th - 1]) : T[key][th - 1]}${nx ? ` → <b>${fmt ? fmt(T[key][nx - 1]) : T[key][nx - 1]}</b>` : ''}</td></tr>`;
    let h = head('Hôtel de ville');
    h += `<div class="card"><h4>Niveau ${th} / ${T.slots.length}</h4>
      <p>Améliorer l\u2019hôtel de ville améliore toute la forteresse : plus d\u2019emplacements, plus de soldats et un niveau d\u2019amélioration maximal plus élevé.</p>
      <table class="cmp">
        ${row('Emplacements de bâtiments', 'slots')}
        ${row('Soldats accueillis', 'capacity')}
        ${row('Niveau max troupes / bâtiments', 'maxUnitLevel')}
        ${row('PV de la forteresse', 'hp')}
      </table>
      ${cost ? `<button class="btn block" data-act="th-up">Améliorer ${costHtml(cost, g)}</button>` : '<p class="note">Forteresse au niveau maximum.</p>'}
    </div>`;
    return h;
  }

  function buildingStats(type, lvl) {
    const d = B.buildings[type], s = B.buildingStats(type, lvl);
    let h = `<span><i>PV</i> ${Math.round(s.hp)}</span>`;
    if (type === 'canon') h += `<span><i>Dégâts</i> ${f1(s.dmg)} (zone)</span><span><i>Portée</i> ${d.range}</span>`;
    if (type === 'huile') h += `<span><i>Brûlure</i> ${f1(s.dmg)}/${d.tick}s</span><span><i>Ralentit</i> ${Math.round(d.slow * 100)}%</span>`;
    if (type === 'rempart') h += `<span><i>Attire</i> les ennemis</span>`;
    if (type === 'mortier') h += `<span><i>Dégâts</i> ${f1(s.dmg)} (grande zone)</span><span><i>Portée</i> ${d.minRange}–${d.range}</span>`;
    return h;
  }

  function slotHtml(g, i) {
    let h = head(`Emplacement ${i + 1}`);
    if (i >= g.slotCount()) {
      const need = B.TH.slots.findIndex(count => i < count) + 1;
      return h + `<div class="card"><h4>Verrouillé</h4><p>Cet emplacement se débloque avec l\u2019hôtel de ville niveau ${need}.</p></div>`;
    }
    const s = g.slots[i];
    if (s) {
      // Empêcher la suppression du dernier canon
      const canDeleteCannon =
        s.type !== 'canon' ||
        g.slots.filter(slot => slot && slot.type === 'canon').length > 1;

      const d = B.buildings[s.type], max = g.maxUnitLevel(), atMax = s.level >= max, cost = B.buildingUpgradeCost(s.type, s.level);
      h += `<div class="card"><h4>${d.name}<span class="tag">Niv. ${s.level}/${max}</span></h4><p>${d.desc}</p>
        <div class="stats">${buildingStats(s.type, s.level)}</div>
        <div class="grid2">
        <button class="btn danger${canDeleteCannon ? '' : ' off'}"
          data-act="b-del"
          data-slot="${i}"
          ${canDeleteCannon ? '' : 'disabled'}><img src="visuels/Delete.svg" class="btn-icon"> <span class="cost">+ ${Math.floor(s.spent * B.REFUND_RATIO)} ${ico(g.mode === 'hardcore' ? 'redCrystal' : 'scrap')}</span></button>  
        <button class="btn${atMax ? ' off' : ''}" data-act="b-up" data-slot="${i}">${atMax ? 'Niveau max' : `<img src="visuels/upgrade.svg" class="btn-icon"> ${costHtml(cost, g)}`}</button>
        </div></div>`;
    } else {
      const lvl = g.newBuildingLevel();
      h += `<div class="card"><h4>Construire</h4><p class="note">Nouveau bâtiment au niveau ${lvl}.</p><div class="stack">`;
    //   for (const type of B.availableBuildings(g.th)) {
    //     const d = B.buildings[type];
    //     h += `<button class="btn alt" data-act="b-build" data-slot="${i}" data-type="${type}"><div class="row sp"><span>${d.name}</span>${costHtml({ scrap: B.buildCost(type, lvl) }, g)}</div></button>`;
    //   }
    //   h += '</div></div>';
    // }

    // Tous les bâtiments sont listés ; ceux dont l'hôtel de ville est trop bas sont grisés
      // (classe .off) et affichent un toast au clic (action 'b-locked').
      for (const type of B.buildingOrder) {
        const d = B.buildings[type];
        if (!B.buildingUnlocked(type, g.th)) {
          h += `<button class="btn alt off locked" data-act="b-locked" data-type="${type}"><div class="row sp"><span>${d.name}</span><span>🔒</span></div></button>`;
          continue;
        }
        h += `<button class="btn alt" data-act="b-build" data-slot="${i}" data-type="${type}"><div class="row sp"><span>${d.name}</span>${costHtml({ scrap: B.buildCost(type, lvl) }, g)}</div></button>`;
      }
      h += '</div></div>';
    }
    
    // Déplacer un bâtiment existant ici (en conservant ses niveaux)
    const others = g.slots.map((o, k) => ({ o, k })).filter((x) => x.o && x.k !== i && x.k < g.slotCount());
    if (others.length) {
      h += `<div class="card"><h4>${s ? 'Échanger avec' : 'Déplacer ici'}</h4><p class="note">Le bâtiment garde ses niveaux.</p><div class="stack">`;
      for (const { o, k } of others) h += `<button class="btn alt" data-act="b-move" data-slot="${i}" data-from="${k}">${B.buildings[o.type].name} niv. ${o.level} <small>(emplacement ${k + 1})</small></button>`;
      h += '</div></div>';
    }
    return h;
  }

  function pauseHtml(g) {
    return head('Pause') + `<div class="stack">
      <button class="btn primary" data-act="close">Reprendre</button>
      <button class="btn alt ${g.settings.autoCollect ? 'on' : 'boff'}" data-act="auto">Récolte automatique : <p>${g.settings.autoCollect ? 'ON' : 'OFF'}</p></button>
      <div class="btn-grp">
        <button class="btn alt" data-act="restart"><img src="visuels/retry.png" class="btn-icon"></button>
        <button class="btn alt" data-act="infos"><img src="visuels/info.png" class="btn-icon"></button>
        <button class="btn alt" data-act="stats"><img src="visuels/stat.png" class="btn-icon"></button>
      </div>
      <button class="btn danger" data-act="quit">Quitter vers la carte</button></div>
      <p class="note">Astuce : touche un butin au sol pour y envoyer un récolteur.</p>`;
  }


  // =====================================
  // PANNEAU INFORMATIONS
  // =====================================

  function infosHtml() {

    return head('Comment jouer', '', true) + `

      ${WF.Screens.guideHtml()}
    `;
  }


  // =====================================
  // STATISTIQUES DU NIVEAU EN COURS
  // =====================================

  function statsHtml() {

    return head('Statistiques du niveau', '', true)
      + WF.Screens.levelStatisticsHtml();
  }

  /* ============================== Contrôleur ============================== */
  const P = {
    kind: null, arg: null,

    init(app) {
      this.app = app;
      this.el = document.getElementById('sheet');
      this.back = document.getElementById('sheet-backdrop');
      this.back.addEventListener('click', () => this.close());
      this.el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]');
        if (b) this.act(b.dataset.act, b.dataset);
      });
    },

    isOpen() { return this.kind !== null; },

    open(kind, arg) {
      this.kind = kind; this.arg = arg;
      this.el.classList.remove('hidden'); this.back.classList.remove('hidden');
      this.render();
      this.app.selectedSlot = kind === 'slot' ? arg : null;
    },

    close() {
      this.kind = null; this.arg = null;
      this.el.classList.add('hidden'); this.back.classList.add('hidden');
      this.app.selectedSlot = null;
    },

    render() {
      if (!this.kind) return;
      const g = this.app.game;
      const html = {
        troops: () => troopsHtml(g),
        town: () => townHtml(g),
        slot: () => slotHtml(g, this.arg),
        pause: () => pauseHtml(g),
        infos: () => infosHtml(),
        stats: () => statsHtml()
      }[this.kind]();
      const top = this.el.scrollTop;
      this.el.innerHTML = html;
      this.el.scrollTop = top;
    },

    act(act, d) {
      const app = this.app, g = app.game;
      let res = null;
      switch (act) {
        case 'close': this.close(); return;
        case 'infos': this.open('infos'); return;
        case 'stats': this.open('stats'); return;
        case 'pause-back': this.open('pause'); return;
        case 'troop-up': res = g.upgradeTroop(d.type); break;
        case 'troop-add': res = g.changeTroopCount(d.type, 1); break;
        case 'troop-sub': res = g.changeTroopCount(d.type, -1); break;
        case 'th-up': res = g.upgradeTH(); if (res.ok) app.toast('Hôtel de ville amélioré !'); break;
        case 'b-locked': app.toast(`Hôtel de ville niv. ${B.buildings[d.type].unlockTH} requis`); return;
        case 'b-build': res = g.buildAt(+d.slot, d.type); break;
        case 'b-up': res = g.upgradeBuilding(+d.slot); break;
        case 'b-del': res = g.removeBuilding(+d.slot); if (res.ok) app.toast(`+${res.refund} ferraille récupérée`); break;
        case 'b-move': res = g.moveBuilding(+d.from, +d.slot); break;
        case 'auto': g.settings.autoCollect = !g.settings.autoCollect; res = { ok: true }; break;
        case 'restart':
          this.close();
          app.requestRestartLevel();
        return;
        case 'quit':
          app.requestQuitToMap();
          this.close();
        return;
      }
      app.afterEdit(res);
    },
    };

  WF.Panels = P;

})(window.WF = window.WF || {});
