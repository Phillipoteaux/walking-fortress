/**
 * main.js — Point d'entrée : état global de l'application, boucle de jeu,
 * gestion des touches (tap sur le canvas) et enchaînement des écrans.
 *
 * États : title -> map -> travel (la forteresse marche) -> battle -> (map | suite)
 */
(function (WF) {
  'use strict';
  const C = WF.Const, L = WF.Levels, U = WF.Utils;
  const $ = (id) => document.getElementById(id);

  const App = {
    account: null, // Données permanentes du compte
    mode: 'normal',
    hardcoreQuitWarning: false,
    state: 'title', game: null, battle: null, travel: null, renderer: null,
    levelNo: 1, speed: 1, selectedSlot: null, time: 0, last: 0, saveT: 0, hinted: false, aimingAbility: false, TARGET_FPS: 45,

    init() {
      // Charger la progression normale au démarrage
      this.mode = 'normal';

      // Charger les statistiques, skins et records permanents
      this.account = WF.Save.loadAccount();

      this.game = new WF.GameState(
        WF.Save.load('normal'),
        'normal'
      );

      // Synchroniser le mode avec GameState
      this.game.mode = this.mode;
      this.renderer = new WF.Renderer($('game'));
      WF.Panels.init(this); WF.Screens.init(this);

      window.addEventListener('resize', () => this.onResize());
      window.addEventListener('pagehide', () => this.save());
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { this.save(); if (this.battle && this.battle.phase === 'wave' && !WF.Panels.isOpen()) WF.Panels.open('pause'); }
      });
      this.bindControls();
      this.onResize();
      WF.Screens.showTitle();
      requestAnimationFrame((ts) => { this.last = ts; this.tick(ts); });
    },

    setState(s) { this.state = s; document.body.dataset.state = s; },

    onResize() {
      this.renderer.resize();
      if (this.state === 'title' || this.state === 'map') this.renderer.setWorld(this.renderer.idealWorld());
    },




    // =====================================
    // SAUVEGARDE SELON LE MODE
    // =====================================

    save() {

      if (!this.game) return;

      // Ne jamais sauvegarder une série Hardcore perdue
      if (
        this.mode === 'hardcore' &&
        this.hardcoreDefeated
      ) {
        return;
      }

      // Sauvegarder la progression du mode actif
      WF.Save.save(
        this.game.toJSON(),
        this.mode
      );
    },

    // =====================================
    // ENREGISTRER UNE STATISTIQUE
    // =====================================

    recordStat(key, amount = 1) {

      // Statistiques de session
      WF.Statistics.add(
        this.game.sessionStats,
        key,
        amount
      );

      // Statistiques permanentes
      WF.Statistics.add(
        this.account.stats,
        key,
        amount
      );

      // Sauvegarder le compte
      WF.Save.saveAccount(this.account);
    },

    // =====================================
    // ENREGISTRER DES DÉGÂTS
    // =====================================

    recordDamage(category, type, damage) {

      if (!Number.isFinite(damage) || damage <= 0) return;

      this.recordStat('damageDealt', damage);

      // Dégâts de la session
      WF.Statistics.addDamage(
        this.game.sessionStats,
        category,
        type,
        damage
      );

      // Dégâts permanents
      WF.Statistics.addDamage(
        this.account.stats,
        category,
        type,
        damage
      );

      WF.Save.saveAccount(this.account);
    },


    toast(m) { WF.Screens.toast(m); },
    resetGame() {

      // Supprimer uniquement la sauvegarde du mode actif
      WF.Save.clear(this.mode);

      // Créer une nouvelle partie dans le bon mode
      this.game = new WF.GameState(null, this.mode);

      // Réinitialiser le combat
      this.battle = null;
      this.travel = null;
      this.aimingAbility = false;
      this.selectedSlot = null;
      this.speed = 1;

      // Réinitialiser l'état de défaite Hardcore
      this.hardcoreDefeated = false;

      // Sauvegarder la nouvelle progression
      this.save();
    },







    // =====================================
    // CHANGEMENT DE MODE
    // =====================================

    switchMode(mode) {

      // Vérifier que le mode existe
      if (!WF.GameModes.exists(mode)) {
        return;
      }

      // Aucun changement nécessaire
      if (mode === this.mode) {
        return;
      }

      // Empêcher le changement pendant un combat
      if (
        this.state === 'battle' ||
        this.state === 'travel'
      ) {
        this.toast(
          'Retourne sur la carte pour changer de mode.'
        );
        return;
      }

      // Sauvegarder la progression actuelle
      this.save();

      // Charger la sauvegarde du nouveau mode
      const data = WF.Save.load(mode);

      // Créer une progression indépendante
      // Le deuxième argument indique le mode à utiliser.
      this.game = new WF.GameState(data, mode);

      // Définir le mode actif
      this.mode = mode;
      this.game.mode = mode;
      // La nouvelle partie n'est pas considérée comme perdue
      this.hardcoreDefeated = false;

      // Nettoyer les données temporaires
      this.battle = null;
      this.travel = null;
      this.aimingAbility = false;
      this.selectedSlot = null;
      this.speed = 1;

      // Afficher la carte correspondante
      WF.Screens.showMap();
    },

    /* ------------------------------- Contrôles ------------------------------- */
    
    bindControls() {
      $('btn-troops').addEventListener('click', () => this.battle && WF.Panels.open('troops'));
      $('btn-town').addEventListener('click', () => this.battle && WF.Panels.open('town'));
      $('btn-pause').addEventListener('click', () => this.battle && WF.Panels.open('pause'));
      // $('btn-auto').addEventListener('click', () => { this.game.settings.autoCollect = !this.game.settings.autoCollect; this.save(); });
      $('btn-go').addEventListener('click', () => {
        const b = this.battle; if (!b) return;
        if (b.phase === 'prep' || b.phase === 'intermission') { WF.Panels.close(); b.startWave(); }
        else if (b.phase === 'wave') this.speed = this.speed === 1 ? 2 : 1;

      });

      // =====================================================
      // CLIC COURT / CLIC PROLONGÉ SUR LE CANVAS
      // =====================================================

      const cv = $('game');
      // Masquer la portée lors d'un clic hors du canvas
      document.addEventListener('pointerdown', (e) => {
        if (e.target !== cv) {
          this.renderer.rangeSlot = null;
        }
      });

      // Activation : bombardement = viser le terrain, autres = effet immédiat.
      $('btn-ability').addEventListener('click', () => {
        const b = this.battle;
        if (
          !b ||
          !['prep', 'wave', 'intermission'].includes(b.phase) ||
          !b.ability ||
          !BAbility() ||
          typeof b.useAbility !== 'function'
        ) return;
        if (b.ability.cooldown > 0) return this.toast('Capacité en recharge');
        const type = this.game.selectedAbility;
        if (type === 'cannon') {
          this.aimingAbility = !this.aimingAbility;
          this.toast(this.aimingAbility ? 'Bombardement : touche la zone ciblée (Échap pour annuler).' : 'Ciblage annulé');
        } else {
          const result = b.useAbility();
          if (!result.ok) this.toast(result.msg);
        }
      });
      const BAbility = () => WF.Balance.abilities?.[this.game.selectedAbility];
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') this.aimingAbility = false;
      });


      let down = null;
      let holdTimer = null;
      let longPress = false;

      // Durée nécessaire pour afficher la portée
      const HOLD_DELAY = 450;

      // Annule le délai du clic prolongé
      const cancelHold = () => {
        clearTimeout(holdTimer);
        holdTimer = null;
      };

      // Début du clic
      cv.addEventListener('pointerdown', (e) => {

        if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;

        cancelHold();

        // Un nouveau clic masque la portée précédente
        this.renderer.rangeSlot = null;

        down = {
          x: e.clientX,
          y: e.clientY,
          pointerId: e.pointerId
        };

        longPress = false;

        // Déclenchement du clic prolongé
        holdTimer = setTimeout(() => {

          if (!down || this.aimingAbility) return;

          // Déterminer la position dans le monde
          const p = this.renderer.toWorld(down.x, down.y);
          const b = this.battle;

          if (
            this.state !== 'battle' ||
            !b ||
            b.phase === 'victory' ||
            b.phase === 'defeat'
          ) return;

          // Rechercher un emplacement de bâtiment
          const slots = b.world.slots;
          for (let i = 0; i < slots.length; i++) {
            const dist = WF.Utils.dist(
              p.x, p.y,
              slots[i].x, slots[i].y
            );
            if (dist < WF.Const.SLOT_RADIUS + 4) {

              // Vérifier qu'un bâtiment existe
              const building = b.buildings.find(
                bd => bd.slot === i
              );

              if (building && building.def.range > 0) {

                // Afficher uniquement la portée
                this.renderer.rangeSlot = i;

                // Empêcher l'ouverture de la modale
                longPress = true;
              }

              break;
            }
          }

        }, HOLD_DELAY);
      });

      // Annuler le clic prolongé si le doigt ou la souris glisse
      cv.addEventListener('pointermove', (e) => {

        if (!down || e.pointerId !== down.pointerId) return;

        const moved = Math.hypot(
          e.clientX - down.x,
          e.clientY - down.y
        );

        if (moved >= 12) {
          cancelHold();
        }
      });

      // Fin du clic
      cv.addEventListener('pointerup', (e) => {

        if (!down || e.pointerId !== down.pointerId) return;

        const moved = Math.hypot(
          e.clientX - down.x,
          e.clientY - down.y
        );

        cancelHold();
        down = null;

        // Clic prolongé : ne pas ouvrir la modale
        if (longPress) {
          longPress = false;
          return;
        }

        // Clic court : comportement habituel
        if (moved < 12) {

          const pos = this.renderer.toWorld(
            e.clientX,
            e.clientY
          );

          // Conserve le délai évitant le conflit
          // entre pointerup et la modale
          setTimeout(() => {
            this.onTap(pos);
          }, 0);
        }
      });

      // Annulation du geste
      cv.addEventListener('pointercancel', () => {
        cancelHold();
        down = null;
        longPress = false;
      });
    },

    onTap(p) {
      if (this.state === 'travel' && this.travel && this.travel.t < this.travel.dur * 0.75) { this.travel.t = this.travel.dur * 0.75; return; }
      const b = this.battle;
      if (this.state !== 'battle' || !b || b.phase === 'victory' || b.phase === 'defeat') return;

      // Le bombardement a priorité sur les ennemis, drops et bâtiments.
      if (this.aimingAbility) {
        const result = b.useAbility(p.x, p.y);
        if (result.ok) this.aimingAbility = false;
        else this.toast(result.msg);
        return;
      }
      // CIBLAGE MANUEL DES ENNEMIS
      let target = null;
      let bestDist = Infinity;
      // Recherche de l'ennemi touché
      for (const e of b.enemies) {
        if (e.dead) continue;
        const dist = U.dist(p.x, p.y, e.x, e.y);
        // Rayon de clic légèrement supérieur à la taille réelle de l'ennemi
        if (dist < e.r + 8 && dist < bestDist) {
          target = e;
          bestDist = dist;
        }
      }
      // Si un ennemi est touché
      if (target) {
        // Cliquer à nouveau sur le même ennemi annule le focus
        b.focusEnemy = b.focusEnemy === target ? null : target;
        return;
      }
      b.focusEnemy = null; // Cliquer ailleurs annule le focus

      // 1) butin au sol -> envoie un récolteur
      let best = null, bd = C.DROP_PICK_RADIUS + 6;
      for (const d of b.drops) { const k = U.dist(p.x, p.y, d.x, d.y); if (k < bd) { bd = k; best = d; } }
      if (best) { if (!b.sendHarvester(best)) this.toast('Aucun récolteur disponible'); return; }
      // 2) emplacement de bâtiment
      const slots = b.world.slots;
      for (let i = 0; i < slots.length; i++) if (U.dist(p.x, p.y, slots[i].x, slots[i].y) < C.SLOT_RADIUS + 4) { WF.Panels.open('slot', i); return; }
      // 3) forteresse (hôtel de ville)
      if (U.dist(p.x, p.y, b.fort.x, b.fort.y) < C.FORT_RADIUS + 8) WF.Panels.open('town');
    },

    /** Après une action de gestion : resynchronise le combat, sauvegarde, rafraîchit. */
    afterEdit(res) {
      if (res && !res.ok) this.toast(res.msg);
      if (this.battle) this.battle.syncAll();
      this.save(); WF.Panels.render(); WF.Screens.updateHud();
    },

    /* --------------------------- Enchaînement des écrans --------------------------- */
    startLevel(n) {
      // INTERDIRE DE REJOUER EN HARDCORE
      if (
        this.mode === 'hardcore' &&
        this.game.completed[n]
      ) {
        this.toast(
          'Ce niveau est déjà terminé en Hardcore.'
        );
        return;
      }


      // Réinitialiser la confirmation d'abandon
      this.hardcoreQuitWarning = false;

      WF.Panels.close(); WF.Screens.hideAll();
      this.levelNo = n; this.battle = null; this.speed = 1; this.aimingAbility = false;
      this.renderer.setWorld(this.renderer.idealWorld());
      const region = L.regionOf(n);
      this.travel = { t: 0, dur: 3.4, region, scroll: 0 };
      this.setState('travel');
      WF.Screens.travelLabel(region.name, `En route vers : ${L.name(n)}`);
    },

    beginBattle() {
      this.travel = null; WF.Screens.travelLabel(null);
      this.battle = new WF.Battle(this.game, this.levelNo, this.renderer.world, (type, res) => this.onBattleEnd(type, res));
      this.setState('battle');
      if (!this.hinted) { this.hinted = true; this.toast('Protège ta forteresse en construisant des défenses et en améliorant tes troupes!'); }
    },





    // =====================================
    // FIN DE COMBAT
    // =====================================

    onBattleEnd(type, res) {
      // MEILLEUR NIVEAU HARDCORE ===============================
      if (
        this.mode === 'hardcore' &&
        type === 'victory'
      ) {
        const records = this.account.hardcoreRecords;

        // Le record correspond au dernier niveau terminé
        records.bestLevelCompleted = Math.max(
          records.bestLevelCompleted || 0,
          this.levelNo
        );

        // Sauvegarde permanente du compte
        WF.Save.saveAccount(this.account);
      }

      
      // RECORDS HARDCORE =============================
      if (this.mode === 'hardcore') {
        const records = this.account.hardcoreRecords;
        const stats = this.game.sessionStats;

        // Plus haut niveau atteint
        records.bestLevel = Math.max(
          records.bestLevel,
          this.levelNo
        );

        // Plus grand nombre de vagues terminées
        records.mostWaves = Math.max(
          records.mostWaves,
          stats.wavesCompleted
        );

        // Plus grand nombre de monstres éliminés
        records.mostKills = Math.max(
          records.mostKills,
          stats.monstersKilled
        );

        // Plus grand total de dégâts
        records.bestDamage = Math.max(
          records.bestDamage,
          stats.damageDealt
        );

        // Sauvegarde permanente
        WF.Save.saveAccount(this.account);
      }

      // Défaite Hardcore
      if (
        type === 'defeat' &&
        this.mode === 'hardcore'
      ) {

        // Marquer la série comme perdue
        this.hardcoreDefeated = true;

        // Supprimer immédiatement la sauvegarde Hardcore
        WF.Save.clear('hardcore');

        // Afficher le résultat de la défaite
        setTimeout(() => {
          WF.Panels.close();
          WF.Screens.showResult(type, res);
        }, 900);

        return;
      }

      // Fonctionnement normal
      this.save();

      setTimeout(() => {

        if (
          this.battle &&
          this.battle.phase === type
        ) {
          WF.Panels.close();
          WF.Screens.showResult(type, res);
        }

      }, type === 'victory' ? 1200 : 900);
    },


    // =====================================
    // RECOMMENCER UNE SÉRIE HARDCORE
    // =====================================

    resetHardcoreRun() {

      // Supprimer uniquement la sauvegarde Hardcore
      WF.Save.clear('hardcore');

      // Réinitialiser également la position de la forteresse Hardcore
      try {
        localStorage.removeItem('wf_map_fort_hardcore');
      } catch (e) {
        // Stockage indisponible
      }

      // Recommencer avec une progression Hardcore vierge
      this.game = new WF.GameState(null, 'hardcore');

      // Conserver le mode Hardcore
      this.mode = 'hardcore';

      // Réinitialiser les données temporaires
      this.battle = null;
      this.travel = null;
      this.aimingAbility = false;
      this.selectedSlot = null;
      this.speed = 1;

      // Autoriser les nouvelles sauvegardes
      this.hardcoreDefeated = false;
      this.hardcoreQuitWarning = false;

      // Enregistrer la nouvelle série
      this.save();
    },


    // =====================================
    // DEMANDER UN REDÉMARRAGE
    // =====================================

    requestRestartLevel() {

      // En Hardcore, recommencer une vague
      // revient à abandonner la série.
      if (
        this.mode === 'hardcore' &&
        this.battle?.phase === 'wave'
      ) {

        WF.Screens.showHardcoreQuitWarning();
        return;
      }

      // Fonctionnement normal
      this.startLevel(this.levelNo);
    },




    // =====================================
    // DEMANDE DE QUITTER UN NIVEAU
    // =====================================

    requestQuitToMap() {

      const b = this.battle;

      // Hardcore : demander confirmation
      // lorsqu'une vague est en cours.
      if (
        this.mode === 'hardcore' &&
        b &&
        b.phase === 'wave'
      ) {

        // Bloquer la simulation pendant la confirmation
        this.hardcoreQuitWarning = true;

        // Afficher la modale d'avertissement
        WF.Screens.showHardcoreQuitWarning();

        return;
      }

      // Mode Normal : quitter directement
      this.quitToMap();
    },



    // =====================================
    // CONFIRMER L'ABANDON HARDCORE
    // =====================================

    confirmHardcoreQuit() {

      // Réinitialiser la série
      this.resetHardcoreRun();

      // Fermer les fenêtres
      WF.Panels.close();
      WF.Screens.hideModal();

      // Retour à la carte
      WF.Screens.showMap();
    },


    quitToMap() {

      // Si la série Hardcore est perdue,
      // réinitialiser avant de revenir à la carte.
      if (
        this.mode === 'hardcore' &&
        this.hardcoreDefeated
      ) {

        this.resetHardcoreRun();

      } else {

        // Sauvegarde normale
        this.save();
      }


      this.hardcoreQuitWarning = false;
      // Nettoyer le combat
      this.aimingAbility = false;
      this.battle = null;
      this.travel = null;

      WF.Screens.travelLabel(null);
      WF.Screens.showMap();
    },

    /* --------------------------- Gestion des capacités --------------------------- */

    updateAbilityButton() {

      const btn = document.getElementById('btn-ability');
      const b = this.battle;

      if (!btn || !b || !b.ability) return;

      // Capacité équipée
      const type = this.game.selectedAbility;
      const cfg = WF.Balance.abilities[type];

      if (!cfg) return;

      // Niveau actuel
      const level = this.game.abilityLevels[type] || 1;

      // Durée totale de la capacité
      const duration = WF.Balance.abilityStat(
        type,
        level,
        'duration'
      );

      const active = Math.max(0, b.ability.active);
      const cooldown = Math.max(0, b.ability.cooldown);

      // =====================================
      // CONTENU DU BOUTON
      // =====================================

      // Créer le contenu une seule fois
      let content = btn.querySelector('.ability-content');

      if (!content) {
        content = document.createElement('span');
        content.className = 'ability-content';

        btn.replaceChildren(content);
      }

      // Modifie le contenu du bouton. L'icône est un SVG (chaîne HTML) :
      // on utilise donc innerHTML, et on mémorise la dernière valeur écrite
      // pour ne toucher au DOM que si elle change (pas à chaque image).
      const setContent = (html) => {
        if (content._html !== html) {
          content._html = html;
          content.innerHTML = html;
        }
      };

      // État de visée du bombardement (pour le style CSS : #btn-ability.aiming)
      btn.classList.toggle('aiming', this.aimingAbility);

      // =====================================
      // 1. CAPACITÉ ACTIVE
      // =====================================

      if (active > 0 && duration > 0) {

        btn.dataset.abilityState = 'active';

        // Progression entre 0 et 1
        const progress = Math.max(
          0,
          Math.min(1, 1 - active / duration)
        );

        // Remplissage circulaire
        btn.style.setProperty(
          '--fill-angle',
          `${progress * 360}deg`
        );

        // Afficher uniquement l'icône
        setContent(cfg.icon);

        btn.disabled = true;

        btn.setAttribute(
          'aria-label',
          `${cfg.name} active`
        );

        return;
      }

      // =====================================
      // 2. RECHARGEMENT
      // =====================================

      if (cooldown > 0) {

        btn.dataset.abilityState = 'cooldown';

        // Secondes restantes
        const seconds = Math.ceil(cooldown);

        // Masquer l'icône
        setContent(`${seconds}s`);

        btn.disabled = true;

        btn.setAttribute(
          'aria-label',
          `${cfg.name} : ${seconds} secondes restantes`
        );

        return;
      }

      // =====================================
      // 3. CAPACITÉ PRÊTE
      // =====================================

      btn.dataset.abilityState = 'ready';

      btn.style.setProperty('--fill-angle', '0deg');

      // Afficher l'icône
      setContent(cfg.icon);

      btn.disabled = ![
        'prep',
        'wave',
        'intermission'
      ].includes(b.phase);

      btn.setAttribute(
        'aria-label',
        `Activer ${cfg.name}`
      );
    },

    /* ---------------------------------- Boucle ---------------------------------- */
    tick(ts) {
      // Durée minimale entre deux images
      const frameDuration = 1000 / this.TARGET_FPS;

      // Temps écoulé depuis la dernière image traitée
      const elapsed = ts - this.last;

      // Éviter de recalculer et redessiner trop souvent
      if (elapsed < frameDuration - 2) {
        requestAnimationFrame((t2) => this.tick(t2));
        return;
      }

      // Temps écoulé en secondes
      const dt = Math.min(
        0.05,
        Math.max(0, elapsed / 1000)
      );

      // Enregistrer le moment de cette image
      this.last = ts;

      // Temps global des animations
      this.time += dt;

      const r = this.renderer;

      if (this.state === 'travel') {
        const tr = this.travel; tr.t += dt;
        const k = tr.t / tr.dur, walkEnd = 0.75;
        let walk = 1, planted = 0, lift = 0, dust = 0, shake = 0;
        if (k < walkEnd) tr.scroll += dt * 110;
        else {                                   // atterrissage : les pattes se posent
          const p = Math.min(1, (k - walkEnd) / (1 - walkEnd));
          walk = 1 - p; planted = p; lift = (1 - p) * 0.6; dust = p > 0.6 ? (p - 0.6) / 0.4 : 0; shake = p > 0.55 && p < 0.8 ? 0.4 : 0;
          tr.scroll += dt * 110 * walk;
        }
        r.drawTravel({ region: tr.region, time: this.time, scroll: tr.scroll, walk, planted, lift, dust, shake, th: this.game.th });
        if (tr.t >= tr.dur) this.beginBattle();

      } else if (this.state === 'battle' && this.battle) {
        const b = this.battle;
        const frozen =
          b.phase === 'wave' &&
          (
            WF.Panels.isOpen() ||
            this.hardcoreQuitWarning
          );   // un panneau ouvert met la vague en pause
        if (!frozen) {
          let sim = dt * (b.phase === 'wave' ? this.speed : 1);
          while (sim > 0) { const step = Math.min(sim, 1 / 30); b.update(step); sim -= step; }
        }
        r.drawBattle(b, { time: this.time, selectedSlot: this.selectedSlot });
        WF.Screens.updateHud();
        this.updateAbilityButton();

      } else if (this.state === 'map') {          // la carte a son propre canvas (worldmap.js)
        // rien à dessiner sur le canvas principal
      } else {                                    // titre : fond animé
        const region = L.regionOf(Math.min(this.game.unlocked, L.LEVEL_COUNT));
        r.drawTravel({ region, time: this.time, scroll: this.time * 45, walk: 1, planted: 0, th: this.game.th });
      }

      this.saveT += dt; if (this.saveT > 5) { this.saveT = 0; this.save(); }
      requestAnimationFrame((t2) => this.tick(t2));
    },
  };

  WF.App = App;
  window.addEventListener('DOMContentLoaded', () => App.init());
})(window.WF = window.WF || {});