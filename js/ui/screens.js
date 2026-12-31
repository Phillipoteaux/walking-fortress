/**
 * screens.js — Écrans plein cadre (titre, carte des régions), HUD, fenêtre de
 * résultat et messages (toast). Tout le DOM "hors canvas" est ici.
 */
(function (WF) {
  'use strict';
  const B = WF.Balance, L = WF.Levels, U = WF.Utils;
  const $ = (id) => document.getElementById(id);



  // =====================================
  // AFFICHAGE DES RESSOURCES SELON LE MODE
  // =====================================

  function updateCurrencyDisplay(g, scrapId, crystalId) {

    const scrap = $(scrapId);
    const crystal = $(crystalId);

    if (!scrap || !crystal) return;

    const hardcore = g.mode === 'hardcore';

    // En Hardcore, masquer la ferraille
    scrap.closest('.res')?.classList.toggle(
      'hidden',
      hardcore
    );

    // La deuxième ressource affiche les cristaux rouges
    crystal.textContent = U.fmt(
      hardcore
        ? g.stock.redCrystal
        : g.stock.crystal
    );

    // Ressource normale
    scrap.textContent = U.fmt(g.stock.scrap);

    // Modifier l'apparence de l'icône
    const icon = crystal.parentElement.querySelector('.ico');

    if (icon) {
      icon.classList.toggle('ico-crystal', !hardcore);
      icon.classList.toggle('ico-redCrystal', hardcore);
    }
  }
  


  // =====================================
  // AFFICHAGE DES COÛTS
  // =====================================

  const costHtmlAbility = (cost, g) => {

    // Convertir le coût selon le mode
    const converted = WF.Economy.displayCost(
      cost,
      g.mode
    );

    const bad = g.canAfford(cost) ? '' : ' bad';

    // Hardcore : cristaux rouges
    if (g.mode === 'hardcore') {

      return `
        <span class="cost${bad}">
          ${U.fmt(converted.redCrystal || 0)}
          <i class="ico ico-redCrystal"></i>
        </span>
      `;
    }

    // Normal : cristaux classiques
    return `
      <span class="cost${bad}">
        ${U.fmt(converted.crystal || 0)}
        <i class="ico ico-crystal"></i>
      </span>
    `;
  };





  // TOP 3 DES DÉGÂTS DU NIVEAU ======================
  function damageTop3Html(battle) {
    if (!battle) return '';
    const ranking = [];

    // DÉGÂTS DES TROUPES =================
    for (const [type, damage] of Object.entries(
      battle.levelTroopDamage || {}
    )) {
      ranking.push({
        name: B.troops[type]?.name || type,
        damage
      });
    }

    // DÉGÂTS DES BÂTIMENTS ===================
    for (const [type, damage] of Object.entries(
      battle.levelBuildingDamage || {}
    )) {
      ranking.push({
        name: B.buildings[type]?.name || type,
        damage
      });
    }

    // CLASSEMENT =====================
    ranking.sort((a, b) => b.damage - a.damage);
    const top3 = ranking.slice(0, 3);
    if (!top3.length) {
      return `
        <div class="card">
          <h4>Top dégâts</h4>
          <hr>
          <p class="note">Aucun dégât enregistré.</p>
        </div>
      `;
    }
    const medals = ['🥇', '🥈', '🥉'];
    return `
      <div class="card">
        <h4>Top dégâts</h4>
        <hr>
        <div class="tableau">
          ${top3.map((entry, index) => `
            <div class="row sp">
              <p>
                ${medals[index]} ${entry.name}
              </p>
              <p class="bold">
                ${U.fmt(Math.round(entry.damage))}
              </p>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }



  // =====================================
  // CONTENU DU GUIDE
  // =====================================

  function guideHtml() {
    return `
      <div class="card">
        <h3>Guide du jeu</h3>

        <p>Bienvenue dans Walking Fortress !</p>

        <p>
          Protège ta forteresse ambulante contre les vagues
          de monstres.
        </p>

        <p>
          Améliore tes troupes, construis des défenses
          et récolte des ressources pour progresser.
        </p>
      </div>

      <div class="card">
        <h3>Commandes</h3>

        <p>Appuie sur un emplacement pour gérer ses bâtiments.</p>

        <p>Maintiens le doigt sur un bâtiment pour afficher sa portée.</p>

        <p>Appuie sur un ennemi pour concentrer les attaques.</p>
      </div>
    `;
  }

  // =====================================
  // STATISTIQUES DU NIVEAU ACTUEL
  // =====================================

  function levelStatisticsHtml(battle) {

    if (!battle) {
      return '<p class="note">Aucun niveau en cours.</p>';
    }

    const stats = battle.levelStats || {};

    // Réunir les dégâts des troupes et bâtiments
    const ranking = [];

    for (const [type, damage] of Object.entries(
      battle.levelTroopDamage || {}
    )) {
      ranking.push({
        name: B.troops[type]?.name || type,
        damage
      });
    }

    for (const [type, damage] of Object.entries(
      battle.levelBuildingDamage || {}
    )) {
      ranking.push({
        name: B.buildings[type]?.name || type,
        damage
      });
    }

    ranking.sort((a, b) => b.damage - a.damage);

    // const medals = ['🥇', '🥈', '🥉', '', ''];

    const top3 = ranking.slice(0, 5);

    const row = (label, value) => `
      <div class="row sp">
        <p>${label}</p>
        <b>${U.fmt(value || 0)}</b>
      </div>
    `;

    // ${medals[i]}

    return `
      <div class="card">
        <h3>Top dégâts</h3>
        <hr>
        <div class="tableau">
          ${top3.length
            ? top3.map((entry, i) => `
                <div class="row sp">
                  <p>${entry.name}</p>
                  <b>${U.fmt(Math.round(entry.damage))}</b>
                </div>
              `).join('')
            : '<p class="note">Aucun dégât enregistré.</p>'
          }
        </div>
      </div>
      
      <div class="card">
        <div class="tableau">
          ${row('Dégâts infligés', stats.damageDealt)}
          ${row('Monstres tués', stats.monstersKilled)}
          ${row('Troupes perdues', stats.troopsLost)}
          ${row('Vagues terminées', stats.wavesCompleted)}
        </div>
      </div>

      
    `;
  }



  const Screens = {
    init(app) {
      this.app = app;
      this.hud = { level: $('hud-level'), wave: $('hud-wave'), scrap: $('res-scrap'), crystal: $('res-crystal'), fill: $('hp-fill'), hp: $('hp-text'), go: $('btn-go'), auto: $('btn-auto') };
      this.cache = {};
      // Style du bouton de capacité en jeu (icône SVG + temps de recharge).
      // À déplacer dans style.css si tu préfères.
      const st = document.createElement('style');
      st.textContent = '#btn-ability{display:flex;align-items:center;justify-content:center}'
        + '#btn-ability .ability-content'
        + '#btn-ability .ability-icon'
        + '#btn-ability[data-ability-state="cooldown"] .ability-content{font-size:15px}';
      document.head.appendChild(st);
      // --- Barre de vie du boss : élément DOM sous le HUD (style : .boss-bar dans style.css) ---
      this.bossBar = document.createElement('div');
      this.bossBar.id = 'boss-bar'; this.bossBar.className = 'boss-bar hidden';
      this.bossBar.setAttribute('role', 'progressbar'); this.bossBar.setAttribute('aria-label', 'Vie du boss');
      this.bossBar.innerHTML = '<div class="boss-bar-fill"></div><span class="boss-bar-label"></span>';
      $('stage').appendChild(this.bossBar);
      this.bossFill = this.bossBar.firstChild; this.bossLabel = this.bossBar.lastChild;
      // La barre se place juste sous le HUD, quelle que soit sa hauteur (encoche, police, rotation...) :
      // on recopie la hauteur réelle du HUD dans la variable CSS --hud-h.
      const hudEl = $('hud');
      const syncHud = () => { if (hudEl.offsetHeight > 0) document.documentElement.style.setProperty('--hud-h', hudEl.offsetHeight + 'px'); };
      syncHud(); window.addEventListener('resize', syncHud);
      if (window.ResizeObserver) new ResizeObserver(syncHud).observe(hudEl);

      this.title = $('screen-title'); this.map = $('screen-map'); this.modal = $('modal'); this.toastEl = $('toast'); this.travelEl = $('travel-label');

      this.title.addEventListener('click', (e) => this.onClick(e));
      this.map.addEventListener('click', (e) => this.onClick(e));
      this.map.innerHTML = `
        <div class="map-view" id="map-view" style="position:absolute;inset:0"></div>
        <div class="map-head" style="position:absolute;top:0;left:0;right:0;z-index:3;padding:10px 12px 22px;background:linear-gradient(rgba(28,18,11,.88),rgba(28,18,11,0))">
          <button class="btn alt icon" data-act="title" aria-label="Retour"><img src="visuels/back.png" class="btn-icon"></button><h2>Carte</h2>
          <div class="hud-res"><span class="res"><i class="ico ico-scrap"></i><b id="map-scrap">0</b></span><span class="res"><i class="ico ico-crystal"></i><b id="map-crystal">0</b></span></div>
        </div>
        <!-- Barre de navigation de la carte, au-dessus du canvas -->
                <!-- Navigation principale de la carte -->
        <nav class="map-actions">
          <button
            type="button"
            id="hardcore-toggle"
            class="hardcore-toggle"
            data-act="hardcore"
            role="switch"
            aria-checked="false"
            aria-label="Activer le mode Hardcore"
          >
            <span class="hardcore-toggle-track">
              <span class="hardcore-toggle-thumb">
                <img src="visuels/Skull.png" alt="">
              </span>
            </span>
          </button>
          <button class="btn alt" data-act="abilities">Capacités</button>
          <button class="btn alt little" data-act="maphelp"><img src="visuels/info.png" class="btn-icon"></button>
          <button class="btn alt little" data-act="mapshop"><img src="visuels/cart.png" class="btn-icon"></button>
        </nav>

        <!-- Pages secondaires : troupes, capacités, aide et boutique -->
        <section id="map-page" class="map-page hidden" aria-label="Menu de la carte">
          <header class="map-page-head">
            <button class="btn alt icon" data-act="mapback" aria-label="Retour à la carte"><img src="visuels/back.png" class="btn-icon"></button>

            <h2 id="map-page-title"></h2>

            <div class="hud-res">
              <span class="res"><i class="ico ico-scrap"></i><b id="page-scrap">0</b></span>
              <span class="res"><i class="ico ico-crystal"></i><b id="page-crystal">0</b></span>
            </div>
          </header>

          <div id="map-page-content" class="map-page-content"></div>
        </section>`;
      this.mapHost = $('map-view'); 
      this.mapView = null;

      // BOUTON D'ACCÈS AU RECORD HARDCORE ===================
      this.recordButton = document.createElement('button');
      this.recordButton.type = 'button';
      this.recordButton.id = 'hardcore-record-button';
      this.recordButton.className = 'hardcore-record-button hidden';
      this.recordButton.innerHTML = '🏆';
      this.recordButton.addEventListener('click', () => {
        if (this.mapView?.focusLevel) {
          const record =
            this.app.account?.hardcoreRecords?.bestLevelCompleted || 0;
          if (record > 0) {
            this.mapView.focusLevel(record);
          }
        }
      });
      this.map.appendChild(this.recordButton);


      // Éléments des pages secondaires
      this.mapPage = $('map-page');
      this.mapPageTitle = $('map-page-title');
      this.mapPageContent = $('map-page-content');
      this.currentMapPage = null;
      // un tap en dehors de la boîte ferme la fenêtre d'un niveau
      this.modal.addEventListener('click', (e) => {
        if (e.target !== this.modal || this.app.state !== 'map') return;
        // Ignore le clic de selection qui vient d'ouvrir la fenetre.
        if (performance.now() - (this._levelShownAt || 0) < 300) return;
        this.closeLevel();
      });
      $('modal-box').addEventListener('click', (e) => this.onClick(e));
    },

    onClick(e) {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const app = this.app, d = b.dataset;
      switch (d.act) {
        case 'hardcore-cancel':
          // Reprendre la simulation
          app.hardcoreQuitWarning = false;
          // Fermer la modale
          this.hideModal();
          break;

        case 'hardcore-confirm':
          // Supprimer l'état de confirmation
          app.hardcoreQuitWarning = false;
          // Fermer la modale
          this.hideModal();
          // Réinitialiser la série Hardcore
          app.confirmHardcoreQuit();
          break;
        case 'map': this.showMap(); break;
        case 'play': if (+d.level <= app.game.unlocked) app.startLevel(+d.level); break;
        case 'title': this.showTitle(); break;
        case 'new':
          if (window.confirm('Effacer la sauvegarde et recommencer ?')) { try { localStorage.removeItem('wf_map_fort'); } catch (err) { /* ignore */ } app.resetGame(); this.showMap(); }
          break;
        case 'next': this.hideModal(); app.startLevel(app.levelNo + 1); break;
        case 'retry': this.hideModal(); app.startLevel(app.levelNo); break;
        case 'tomap': this.hideModal(); app.quitToMap(); break;
        case 'closelevel': this.closeLevel(); break;
        // Menu de la carte, sans créer de nouveaux écouteurs.
        case 'abilities':
          this.showAbilities();
          break;

        case 'hardcore':
          this.app.switchMode(
            this.app.mode === 'hardcore'
              ? 'normal'
              : 'hardcore'
          );
          break;

        case 'maphelp':
          this.showMapHelp();
          break;

        case 'mapshop':
          this.showMapShop();
          break;

        case 'mapback':
          this.closeMapPage();
          break;
        case 'ability-equip': {
          const res = app.game.selectAbility(d.type);
          if (!res.ok) this.toast(res.msg);
          else { app.save(); this.showAbilities(); }
          break;
        }
        case 'ability-upgrade': {
          const res = app.game.upgradeAbility(d.type);
          if (!res.ok) this.toast(res.msg);
          else { app.save(); this.refreshMapResources(); this.showAbilities(); }
          break;
        }
        case 'maptroop-up': {
          const res = app.game.upgradeTroop(d.type);
          if (!res.ok) this.toast(res.msg);
          else { app.save(); this.refreshMapResources(); this.showMapTroops(); }
          break;
        }
      }
    },







    /* --------------------------- Écrans --------------------------- */
    hideAll() {
      this.title.classList.add('hidden');
      this.map.classList.add('hidden');

      if (this.mapView) this.mapView.hide();

      // Fermer également les pages secondaires
      if (this.mapPage) this.closeMapPage();

      this.hideModal();
    },

    showTitle() {
      this.hideAll(); this.app.setState('title');
      const started = this.app.game.unlocked > 1 || Object.keys(this.app.game.completed).length;
      this.title.innerHTML = `
        <img src="visuels/scene-top.svg" class="scene-top">
          <div class="logo"><h1>WALKING<br><span>FORTRESS</span></h1><small>OSCAR · STUDIO</small></div> 
        <div class="title-btns">
          <button class="btn primary" data-act="map">${started ? 'Continuer' : 'Jouer'}</button>
          ${started ? '<button class="btn alt" data-act="new">Nouvelle partie</button>' : ''}
          <!--<div class="scene">
            <img src="visuels/scene-left.png">
            <img src="visuels/scene-right.png">
          </div>-->
        </div>`;
      this.title.classList.remove('hidden');
    },


    // =====================================
    // VISIBILITÉ DU BOUTON RECORD
    // =====================================

    updateRecordButton() {
      if (!this.recordButton || !this.mapView) return;

      const hardcore = this.app.mode === 'hardcore';
      const record =
        this.app.account?.hardcoreRecords?.bestLevelCompleted || 0;

      // Cohérence : s'assurer que mapView a le même record si nécessaire
      const visible =
        hardcore &&
        record > 0 &&
        this.mapView.isBelowRecord();

      this.recordButton.classList.toggle('hidden', !visible);
    },

    showMap() {

      this.hideAll();
      this.app.setState('map');

      // =====================================
      // DONNÉES DU JOUEUR
      // =====================================

      // Déclarer g AVANT de l'utiliser
      const g = this.app.game;

      // =====================================
      // AFFICHAGE DES RESSOURCES
      // =====================================

      this.refreshMapResources();

      // =====================================
      // APPARENCE DE LA CARTE
      // =====================================

      // Activer les bordures rouges en Hardcore
      this.map.classList.toggle(
        'hardcore',
        g.mode === 'hardcore'
      );


      // =====================================
      // ÉTAT DU TOGGLE HARDCORE
      // =====================================

      const hardcoreToggle = $('hardcore-toggle');

      if (hardcoreToggle) {

        const hardcore = g.mode === 'hardcore';

        // Mettre à jour l'accessibilité
        hardcoreToggle.setAttribute(
          'aria-checked',
          String(hardcore)
        );

        hardcoreToggle.setAttribute(
          'aria-label',
          hardcore
            ? 'Désactiver le mode Hardcore'
            : 'Activer le mode Hardcore'
        );

        // Déclencher la transition après le retour de la carte
        requestAnimationFrame(() => {

          requestAnimationFrame(() => {

            hardcoreToggle.classList.toggle(
              'active',
              hardcore
            );

          });

        });
      }

      
      // la page carte a son propre canvas : plein cadre, sans marges ni défilement DOM
      Object.assign(this.map.style, { padding: '0', overflow: 'hidden' });
      if (getComputedStyle(this.map).position === 'static') this.map.style.position = 'relative';
      this.map.classList.remove('hidden');
      if (!this.mapView) {
        this.mapView = WF.WorldMap.create(this.mapHost, {
          onViewChange: () => this.updateRecordButton(),
          // Ouvrir apres la fin du clic sur le canvas de la carte.
          onSelect: (n) => setTimeout(() => {
            if (this.app.state === 'map') this.showLevel(n);
          }, 0),
          onLocked: () => this.toast('Termine le niveau précédent pour débloquer celui-ci.'),
        });
      }
      this.mapView.show({
        unlocked: Math.min(g.unlocked, L.LEVEL_COUNT),
        completed: g.completed,
        levelStars: g.levelStars || {},
        mode: g.mode,

        th: g.th,

        // RECORD HARDCORE PERMANENT ======================
        hardcoreRecord:
          g.mode === 'hardcore'
            ? (this.app.account?.hardcoreRecords?.bestLevelCompleted || 0)
            : 0
      });
    },

    // Met à jour les ressources de la carte après une amélioration.
    refreshMapResources() {

      const g = this.app.game;

      // Ressources de la carte
      updateCurrencyDisplay(
        g,
        'map-scrap',
        'map-crystal'
      );

      // Ressources des pages secondaires
      updateCurrencyDisplay(
        g,
        'page-scrap',
        'page-crystal'
      );
    },

    // Utilise la modale existante, sans s'opposer au clic d'ouverture des niveaux.
    openMapMenu(html) {
      $('modal-box').innerHTML = html;
      this._levelShownAt = performance.now();
      this.modal.classList.remove('hidden');
    },









    // =====================================
    // NAVIGATION ENTRE LES PAGES DE LA CARTE
    // =====================================

    openMapPage(page, title, html) {

      // Fermer une éventuelle modale de niveau
      this.hideModal();

      // Mémoriser la page ouverte
      this.currentMapPage = page;

      // Mettre à jour le titre et le contenu
      this.mapPageTitle.textContent = title;
      this._previousScroll = this.mapPageContent.scrollTop;
      this.mapPageContent.innerHTML = html;

      // Afficher la page secondaire
      this.mapPage.classList.remove('hidden');

      // Synchroniser les ressources
      this.refreshMapResources();

      // Conserver le défilement si on actualise la même page
      this.mapPageContent.scrollTop =
        this._previousMapPage === page
          ? this._previousScroll || 0
          : 0;

      this._previousMapPage = page;
    },

    closeMapPage() {

      // Masquer la page secondaire
      this.mapPage.classList.add('hidden');

      // Vider le contenu
      this.mapPageContent.innerHTML = '';

      this._previousMapPage = null;
      this._previousScroll = 0;

      // Aucune page secondaire ouverte
      this.currentMapPage = null;

      // Actualiser les ressources de la carte
      this.refreshMapResources();
    },


    //page capacité spéciale
    showAbilities() {
      const g = this.app.game;
      let html = '<p class="note">Une seule capacité équipée à la fois.</p>';
      for (const type of (B.abilityOrder || [])) {
        
        // ÉTAT DE DÉBLOCAGE
        const ability = B.abilities[type];
        const unlocked = B.abilityUnlocked(
          type,
          this.app.game.th
        );

        //<div class="grid2"><button class="btn alt" data-act="ability-equip" data-type="${type}">${equipped ? '✓ Équipée' : 'Équiper'}</button>

        const a = B.abilities[type], lvl = g.abilityLevels[type] || 1;
        const equipped = g.selectedAbility === type;
        const max = B.ABILITY_MAX_LEVEL;
        const cost = lvl < max ? B.abilityUpgradeCost(type, lvl) : null;
        html += `<div class="card">
        <h4 class="ability-title">${a.icon || '⚙'} ${a.name} <span class="tag">Nv. ${lvl}/${max}</span></h4>
          <p>${a.desc}</p>
          <p class="note">
          Recharge : ${a.cooldown}s
          ${a.duration ? ` · Durée : ${B.abilityStat(type, lvl, 'duration')}s` : ''}
          ${a.damage !== undefined ? ` · Dégâts : ${B.abilityStat(type, lvl, 'damage')}` : ''}
          ${a.lootMultiplier ? ` · Loot : ${B.abilityStat(type, lvl, 'lootMultiplier')}x` : ''}
          ${a.fireRateMultiplier ? ` · Cadence : ${B.abilityStat(type, lvl, 'fireRateMultiplier')}x` : ''}
          </p>
          
          ${unlocked
            ? `<div class="btn-grp"><button class="btn${equipped ? ' primary' : ''}" data-act="ability-equip" data-type="${type}">${equipped ? '✓ Équipée' : 'Équiper'}</button>`
            : `<span class="tag solo">🔒 Hôtel de ville niv. ${ability.unlockTH}</span>`
          }
          ${!unlocked ? '' : cost ? `<button class="btn" data-act="ability-upgrade" data-type="${type}">Améliorer ${costHtmlAbility(cost, g)}</button>` : '<span class="tag">Niveau max</span>'}</div></div>`;
      }
      this.openMapPage(
        'abilities',
        'Capacités',
        html
      );
    },


    // =====================================
    // PAGE COMMENT JOUER DE LA CARTE
    // =====================================

    showMapHelp() {

      // Afficher le guide du jeu
      const html = guideHtml();

      this.openMapPage(
        'help',
        'Comment jouer',
        html
      );
    },



    
    // =====================================
    // PAGE AIDE ET STATISTIQUES
    // =====================================


    showMapHelp() {

      const app = this.app;

      const account = app.account.stats;
      const session = app.game.sessionStats;

      // Afficher une statistique
      const statRow = (label, key) => `
        <div class="row sp">
          <p>${label}</p>
          <b>
            ${U.fmt(session[key] || 0)}
          </b>
        </div>
      `;
      const statRow2 = (label, key) => `
        <div class="row sp">
          <p>${label}</p>
          <b>
            ${U.fmt(account[key] || 0)}
          </b>
        </div>
      `;

      // Trouver l'unité préférée
      const favoriteName = (map, category) => {

        const favorite = WF.Statistics.favorite(map);

        if (!favorite) return 'Aucune';

        const definitions = category === 'troop'
          ? B.troops
          : B.buildings;

        return definitions[favorite.type]?.name || favorite.type;
      };

      const html = `

        <div class="card">
          <h3>Guide du jeu</h3>

          <p>Bienvenue dans Walking Fortress !</p>

          <p>
            Protège ta forteresse ambulante contre les vagues
            de monstres.
          </p>

          <p>
            Améliore tes troupes, construis des défenses
            et récolte des ressources pour progresser.
          </p>
        </div>

        <div class="card">
          <h3>Commandes</h3>

          <p>Appuie sur un emplacement pour gérer ses bâtiments.</p>

          <p>Maintiens le doigt sur un bâtiment pour afficher sa portée.</p>

          <p>Appuie sur un ennemi pour concentrer les attaques.</p>
        </div>

        <div class="card">
          <h3>Statistiques</h3>
          <br>
          <h4>
            Session actuelle
          </h4>
          <hr>
          <div class="tableau">
            ${statRow('Dégâts infligés', 'damageDealt')}
            ${statRow('Morts', 'deaths')}
            ${statRow('Vagues terminées', 'wavesCompleted')}
            ${statRow('Monstres tués', 'monstersKilled')}
            ${statRow('Troupes perdues', 'troopsLost')}
          </div>

          <br>

          <h4>
           Total du compte
          </h4>
          <hr>
          <div class="tableau">
            ${statRow2('Dégâts infligés', 'damageDealt')}
            ${statRow2('Morts', 'deaths')}
            ${statRow2('Vagues terminées', 'wavesCompleted')}
            ${statRow2('Monstres tués', 'monstersKilled')}
            ${statRow2('Troupes perdues', 'troopsLost')}
          </div>

          <br>

          <h4>
           Cartes préférés
          </h4>
          <hr>
          <div class="tableau">
            <div class="row sp">
              <p>Troupe préférée (actuel)</p>
              <p class="bold">${favoriteName(session.troopDamage, 'troop')}</p>
            </div>

            <div class="row sp">
              <p>Troupe préférée (all-time)</p>
              <p class="bold">${favoriteName(account.troopDamage, 'troop')}</p>
            </div>

            <div class="row sp">
              <p>Bâtiment préféré (actuel)</p>
              <p class="bold">${favoriteName(session.buildingDamage, 'building')}</p>
            </div>

            <div class="row sp">
              <p>Bâtiment préféré (all-time)</p>
              <p class="bold">${favoriteName(account.buildingDamage, 'building')}</p>
            </div>
          </div>

          <br>

          <h4>Hardcore</h4>
          <hr>
          <div class="tableau">
            <div class="row sp">
              <p>Niveau </p>
              <b>${app.account.hardcoreRecords.bestLevel}</b>
            </div>

            <div class="row sp">
              <p>Vagues terminées </p>
              <b>${app.account.hardcoreRecords.mostWaves}</b>
            </div>

            <div class="row sp">
              <p>Monstres éliminés </p>
              <b>${app.account.hardcoreRecords.mostKills}</b>
            </div>

            <div class="row sp">
              <p>Meilleur total de dégâts </p>
              <b>${U.fmt(app.account.hardcoreRecords.bestDamage)}</b>
            </div>
          </div>
        </div>
      `;

      this.openMapPage(
        'help',
        'Comment jouer',
        html
      );
    },


    // PAGE BOUTIQUE
    showMapShop() {
      const html = `
        <div class="card">
          <h3>Boutique</h3>
          <p>Bienvenue dans la boutique de Walking Fortress.</p>
          <p class="note">
            De nouveaux objets et améliorations seront disponibles prochainement.
          </p>
        </div>
      `;
      this.openMapPage(
        'shop',
        'Boutique',
        html
      );
    },

    /** Fenêtre d'un niveau (tap sur la carte) : numéro, nom, région, niveau des monstres. */
    showLevel(n) {

      // Données du joueur
      const g = this.app.game;

      // Meilleur score enregistré pour ce niveau
      const stars = g.levelStars?.[n] || 0;

      // Informations du niveau
      const r = L.regionOf(n);
      const first = L.monsterLevel(n, 1);
      const last = L.monsterLevel(n, 3);

      const done = g.completed[n];
      const final = n >= L.LEVEL_COUNT;


      // =====================================
      // REJOUABILITÉ DU NIVEAU
      // =====================================

      // Un niveau Hardcore terminé ne peut plus être rejoué.
      const replayLocked =
        g.mode === 'hardcore' &&
        !!done;


      $('modal-box').innerHTML = `
        <p class="tiny" style="margin:0">${r.name}</p>
        <h2 style="margin:2px 0">Niveau ${n}</h2>
        <p style="margin:0 0 10px"><b>${L.name(n)}</b></p>

        ${done ? `
        <div class="level-stars">

          ${Array.from({ length: 3 }, (_, i) => `
            <img
              src="visuels/${i < stars ? 'star-full.svg' : 'star-empty.svg'}"
              class="level-star"
              alt="${i < stars ? 'Étoile obtenue' : 'Étoile non obtenue'}"
            >
          `).join('')}

        </div>
      ` : ''}


        <p>Monstres de niveau <b>${first}</b> à <b>${last}</b></p>
        <div class="stack">${replayLocked
        ? `<button class="btn primary off" disabled>
            🔒 Niveau terminé
          </button>`
        : `<button class="btn primary"
            data-act="play"
            data-level="${n}">
            ${done ? 'Rejouer' : 'Jouer'}
          </button>`
      }<button class="btn alt" data-act="closelevel">Fermer</button></div>${done ? '<p class="tiny">Rejoue ce niveau pour récolter des ressources.</p>' : ''}`;
      this._levelShownAt = performance.now();
      this.modal.classList.remove('hidden');
    },
    closeLevel() { this.hideModal(); if (this.mapView) this.mapView.clearSelection(); },

    /* ----------------------------------- HUD ----------------------------------- */
    /** Met à jour le HUD (appelé souvent : on n'écrit dans le DOM que si ça change). */
    updateHud() {
      const app = this.app, g = app.game, b = app.battle, h = this.hud, c = this.cache;
      const set = (k, el, v) => { if (c[k] !== v) { c[k] = v; el.textContent = v; } };
      const hardcore = g.mode === 'hardcore';
      // Masquer la ferraille en Hardcore
      h.scrap.closest('.res')?.classList.toggle(
        'hidden',
        hardcore
      );
      // Mettre à jour les valeurs
      set('scrap', h.scrap, U.fmt(g.stock.scrap));
      set(
        'crystal',
        h.crystal,
        U.fmt(
          hardcore
            ? g.stock.redCrystal
            : g.stock.crystal
        )
      );
      // Modifier l'icône de la monnaie
      const icon = h.crystal.parentElement.querySelector('.ico');
      if (icon) {
        icon.classList.toggle('ico-crystal', !hardcore);
        icon.classList.toggle('ico-redCrystal', hardcore);
      }
      this.updateBossBar(b);
      if (!b) return;
      set('lvl', h.level, `${app.levelNo} · ${L.name(app.levelNo)}`);
      const wave = { prep: 'Préparation', wave: `Vague ${b.wave}`, intermission: `Vague ${b.wave} repoussée`, victory: 'Victoire !', defeat: 'Défaite' }[b.phase];
      set('wave', h.wave, wave);
      const ratio = Math.max(0, b.fort.hp / b.fort.maxHp);
      const w = (ratio * 100).toFixed(0) + '%';
      if (c.hpw !== w) { c.hpw = w; h.fill.style.width = w; h.fill.style.background = ratio < 0.3 ? 'linear-gradient(#f08a7e,#c0392b)' : ratio < 0.6 ? 'linear-gradient(#f4d06f,#d89c2a)' : ''; }
      set('hp', h.hp, `Forteresse ${Math.ceil(b.fort.hp)} / ${b.fort.maxHp}`);
      // bouton principal
      let label, disabled = false;
      if (b.phase === 'prep') label = '▶ Vague 1';
      else if (b.phase === 'intermission') label = `▶ Vague ${b.wave + 1}`;
      else if (b.phase === 'wave') label = `Vitesse ×${app.speed}`;
      else { label = '—'; disabled = true; }
      set('go', h.go, label); h.go.disabled = disabled;
      // Le bouton de capacité (#btn-ability) est géré par App.updateAbilityButton() dans main.js.

      const auto = g.settings.autoCollect
      // if (c.auto !== auto) { c.auto = auto; h.auto.classList.toggle('on', auto); h.auto.textContent = 'Récolte ' + (auto ? 'auto' : 'manuelle'); }
    },

    

    /** Barre de vie du boss : visible uniquement tant qu'un boss est en vie. N'écrit dans le DOM que si ça change. */
    updateBossBar(b) {
      const c = this.cache, boss = b && b.enemies.find((e) => e.isBoss && !e.dead);
      if (!boss) { if (c.boss !== false) { c.boss = false; this.bossBar.classList.add('hidden'); } return; }
      if (c.boss !== true) { c.boss = true; this.bossBar.classList.remove('hidden'); }
      const pct = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100)).toFixed(1) + '%';
      if (c.bossPct !== pct) { c.bossPct = pct; this.bossFill.style.width = pct; this.bossBar.setAttribute('aria-valuenow', Math.round(parseFloat(pct))); }
      const label = `${(boss.def && boss.def.name) || 'Colosse'} · niv. ${boss.level}`;
      if (c.bossLabel !== label) { c.bossLabel = label; this.bossLabel.textContent = label; }
    },




    // =====================================
    // AVERTISSEMENT D'ABANDON HARDCORE
    // =====================================

    showHardcoreQuitWarning() {

      $('modal-box').innerHTML = `
        <h2 class="bad">Abandonner la série ?</h2>

        <p>
          Tu es actuellement dans une vague Hardcore.
        </p>

        <p>
          Si tu quittes maintenant, toute ta progression
          Hardcore sera définitivement perdue.
        </p>

        <div class="stack">

          <button
            class="btn primary"
            data-act="hardcore-cancel">
            Continuer la partie
          </button>

          <button
            class="btn danger"
            data-act="hardcore-confirm">
            Abandonner la série
          </button>

        </div>
      `;

      this._levelShownAt = performance.now();
      this.modal.classList.remove('hidden');
    },




    /* ------------------------------ Résultat / messages ------------------------------ */
    showResult(type, res) {

      const app = this.app;
      const n = app.levelNo;
      const damageTop3 = damageTop3Html(app.battle);

      // Mode actif
      const hardcore = app.mode === 'hardcore';

      // =====================================
      // RÉCOMPENSES SELON LE MODE
      // =====================================

      const gained = hardcore
        ? WF.Economy.convertReward(res.gained, 'hardcore')
        : res.gained;

      const bonus = hardcore
        ? WF.Economy.convertReward(res.bonus || {}, 'hardcore')
        : res.bonus;

      let h;
      if (type === 'victory') {
        const last = n >= L.LEVEL_COUNT;
        h = `<h2>${last ? 'Victoire finale !' : 'Niveau terminé !'}</h2>

          <div class="level-stars">
            ${Array.from({ length: 3 }, (_, i) => `
              <img
                src="visuels/${i < res.stars ? 'star-full.svg' : 'star-empty.svg'}"
                class="level-star"
                alt="${i < res.stars ? 'Étoile obtenue' : 'Étoile non obtenue'}"
              >
            `).join('')}
          </div>

          <p>${last ? 'Le Colosse du Cratère est vaincu. Ta forteresse ambulante est imprenable !' : `${L.name(n)} est sécurisé. La forteresse peut repartir.`}</p>
          <div class="gain">
            ${hardcore ? `
              <span>
                <i class="ico ico-redCrystal"></i>
                +${U.fmt(gained.redCrystal || 0)}
              </span>
            ` : `
              <span>
                <i class="ico ico-scrap"></i>
                +${U.fmt(gained.scrap || 0)}
              </span>
              <span>
                <i class="ico ico-crystal"></i>
                +${U.fmt(gained.crystal || 0)}
              </span>
            `}
          </div>
          <!--<p class="tiny">
            ${hardcore
              ? `Dont bonus de fin de niveau :
                ${U.fmt(bonus.redCrystal || 0)}
                cristaux rouges`
              : `Dont bonus de fin de niveau :
                ${U.fmt(bonus.scrap || 0)} ferraille ·
                ${U.fmt(bonus.crystal || 0)} cristaux`
            }
          </p>-->
          <div class="stack">
            ${last
              ? ''
              : '<button class="btn primary" data-act="next">Niveau suivant →</button>'
            }

            <button class="btn alt" data-act="tomap">
              Carte
            </button>
          </div>
          ${damageTop3}`;

      } else {
        if (app.mode === 'hardcore') {

          // =====================================
          // DÉFAITE HARDCORE
          // =====================================

          h = `
            <h2 class="bad">💀 Série Hardcore terminée</h2>
            <p>
              Ta forteresse a été détruite.
              Retour au niveau 1.
            </p>
            <p class="note">
              Ta progression du mode Normal est conservée.
            </p>
            <div class="stack">
              <button
                class="btn primary"
                data-act="tomap">
                Recommencer une série
              </button>
            </div>
            ${damageTop3}
          `;

        } else {

          // =====================================
          // DÉFAITE NORMALE
          // =====================================
          h = `
            <h2 class="bad">La forteresse est tombée</h2>
            <p>
              Les ressources récoltées sont conservées. Rejoue des niveaux pour améliorer tes défenses.
            </p>
            <div class="gain">
              <span>
                <i class="ico ico-scrap"></i>
                +${U.fmt(res.gained.scrap)}
              </span>
              <span>
                <i class="ico ico-crystal"></i>
                +${U.fmt(res.gained.crystal)}
              </span>
            </div>
            <div class="stack">
              <button class="btn primary" data-act="retry">
                Réessayer
              </button>
              <button class="btn alt" data-act="tomap">
                Carte
              </button>
            </div>
            ${damageTop3}
          `;
        }
      }
      $('modal-box').innerHTML = h;
      this.modal.classList.remove('hidden');
    },
    hideModal() { this.modal.classList.add('hidden'); },

    toast(msg) {
      const el = this.toastEl; el.textContent = msg; el.classList.add('show');
      clearTimeout(this._tt); this._tt = setTimeout(() => el.classList.remove('show'), 3000);
    },

    travelLabel(title, sub) {
      if (!title) { this.travelEl.classList.remove('show'); return; }
      this.travelEl.innerHTML = `<b>${title}</b><span>${sub}</span>`; this.travelEl.classList.add('show');
    },
  };

  // =====================================
  // CONTENUS UTILISÉS PAR LE MENU PAUSE
  // =====================================

  // Guide du jeu
  Screens.guideHtml = guideHtml;

  // Statistiques du niveau actuellement joué
  Screens.levelStatisticsHtml = function () {
    return levelStatisticsHtml(this.app.battle);
  };

  WF.Screens = Screens;

})(window.WF = window.WF || {});