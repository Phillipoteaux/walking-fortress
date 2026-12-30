/**
 * worldmap.js — Page « carte » : un chemin vertical qui serpente à travers les régions
 */
(function (WF) {
  'use strict';

  const TAU = Math.PI * 2;
  const MAP_W = (WF.Const && WF.Const.W) || 540;
  const RECORD_FLAG = {
    // PLACEMENT ----------------------------------
    offset: 40,         // distance horizontale par rapport au niveau
    lift: 15,           // le drapeau est remonté de ce nombre de pixels par rapport au niveau
    poleX: 8,           // abscisse de la hampe dans le viewBox 92 x 52 (= point d'ancrage)
    anchorY: 25,        // ordonnée du viewBox placée sur le niveau
    angle: 18,         // rotation en degrés

    // TISSU (au repos) ---------------------------
    cloth: {
      x0: 2,            // bord côté hampe
      x1: 47,           // pointe des deux queues
      top: 2.37,        // bord haut
      bottom: 27.96,    // bord bas
      notchX: 41.52,    // creux de la découpe en queue d'aronde
      notchY: 15.17,
    },
    fill: '#9E2020',
    border: '#E0B060',
    borderWidth: 2,

    // HAMPE --------------------------------------
    pole: { path: 'M4 3V52', color: '#3d2817', width: 4 },

    // ICÔNE SUR LE TISSU -------------------------
    icon: {
      text: '🏆',
      font: 'bold 12px Georgia, serif',
      color: '#ffe4a0',
      u: 0.48,          // position sur le tissu : 0 = hampe, 1 = bout
      follow: 0.7,      // 0 = l'icône reste droite, 1 = elle penche avec le tissu
    },

    // VENT ---------------------------------------
    wind: {
      strength: 0.5,      // multiplicateur global : 0 = drapeau figé, 2 = tempête
      amplitude: 3.5,   // hauteur max des ondulations (au bout du tissu)
      waves: 1.5,       // nombre d'ondulations visibles sur la longueur
      speed: 3.5,       // vitesse de défilement des vagues (rad/s) : plus grand = plus nerveux
      flutter: 0.35,    // 0 = vagues régulières ; >0 = tissu plus irrégulier
      stiffness: 1.15,  // >1 = tissu plus rigide près de la hampe
      gust: 0.35,       // force des rafales (variation lente de l'amplitude)
      gustSpeed: 0.8,   // fréquence des rafales (rad/s)
      shading: 0.1,    // contraste des plis (ombres / lumières), 0 = aucun
      segments: 20,     // finesse du tissu (plus = plus lisse, un peu plus coûteux)
    },
  };
  const STEP = 170;        // distance verticale entre deux niveaux
  const TOP_PAD = 360;     // marge en haut (au-dessus du dernier niveau)
  const BOT_PAD = 300;     // marge en bas (sous le niveau 1)
  const BLEND = 200;       // hauteur de la zone de fondu entre deux régions
  const SAMPLES = 28;      // points par tronçon de chemin
  const NODE_R = 23;       // rayon « de base » du médaillon
  const NODE_K = 1.4;      // agrandissement des niveaux (≈ 64 px de diamètre)
  const HIT_R = 44;        // zone de tap (plus large que le dessin : doigts)
  const WALK_SPEED = 65;   // px de carte / seconde
  const FORT_SCALE = 0.28; // taille de la mini-forteresse
  const STAR_IMAGES = {
    full: new Image(),
    empty: new Image()
  };

  // Chemins relatifs à index.html
  STAR_IMAGES.full.src = 'visuels/star-full.svg';
  STAR_IMAGES.empty.src = 'visuels/star-empty.svg';
  const STOP_BEFORE = 64;  // la forteresse s'arrête ce nombre de px AVANT le niveau (pour ne pas cacher le bouton)
  const MON_R = { rampant: 9, brute: 12, cracheur: 9, artilleur: 11, boss: 26 }; // taille des monstres de la carte

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ================================ Géométrie ================================ */
  function catmull(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
    return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) };
  }

  /** Calcule positions des niveaux, chemin lissé (échantillonné) et bandes de régions. */
  function buildLayout() {
    const L = WF.Levels, n = L.LEVEL_COUNT;
    const H = TOP_PAD + (n - 1) * STEP + BOT_PAD;

    // niveaux : zigzag gauche / droite, le niveau 1 en bas
    const nodes = [];
    for (let i = 1; i <= n; i++) {
      const side = i % 2 ? -1 : 1;
      nodes.push({ no: i, x: MAP_W * (0.5 + side * 0.18 + 0.04 * Math.sin(i * 2.3)), y: H - BOT_PAD - (i - 1) * STEP });
    }

    // chemin : spline de Catmull-Rom qui part du bas de la carte
    const ctl = [{ x: MAP_W * 0.5, y: H + 20 }, ...nodes];
    const pts = [];
    for (let s = 0; s < ctl.length - 1; s++) {
      const p0 = ctl[Math.max(0, s - 1)], p1 = ctl[s], p2 = ctl[s + 1], p3 = ctl[Math.min(ctl.length - 1, s + 2)];
      for (let k = s === 0 ? 0 : 1; k <= SAMPLES; k++) pts.push(catmull(p0, p1, p2, p3, k / SAMPLES));
    }
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    // distance (le long du chemin) de chaque niveau : le niveau i est à l'échantillon i*SAMPLES
    const nodeDist = nodes.map((nd) => len[nd.no * SAMPLES]);

    // bandes de régions : région 0 en bas, la dernière en haut ; frontière = milieu entre 2 niveaux
    const regions = L.regions;
    const bands = regions.map((r, ri) => {
      const last = Math.max.apply(null, r.levels);
      const top = ri === regions.length - 1 ? 0 : (nodes[last - 1].y + nodes[last].y) / 2;
      return { region: r, top, bottom: H };
    });
    for (let ri = 1; ri < bands.length; ri++) bands[ri].bottom = bands[ri - 1].top;

    return { n, H, nodes, pts, len, nodeDist, bands, total: len[len.length - 1] };
  }

  function pointAt(lay, d) {
    const { pts, len } = lay;
    d = clamp(d, 0, lay.total);
    let lo = 0, hi = len.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= d) lo = m; else hi = m; }
    const k = len[hi] > len[lo] ? (d - len[lo]) / (len[hi] - len[lo]) : 0;
    return { x: pts[lo].x + (pts[hi].x - pts[lo].x) * k, y: pts[lo].y + (pts[hi].y - pts[lo].y) * k };
  }


  // DIRECTION DU CHEMIN ========================

  function directionAt(lay, dist) {

    // Distance utilisée pour analyser la direction
    // Augmenter cette valeur adoucit les virages
    const lookAhead = 18;

    // Deux positions sur le chemin
    const before = pointAt(lay, dist - lookAhead);
    const after = pointAt(lay, dist + lookAhead);

    // Direction entre ces deux positions
    const dx = after.x - before.x;
    const dy = after.y - before.y;

    // Angle de déplacement
    // + Math.PI / 2 : adapte l'angle au dessin
    // orienté vers le haut de la forteresse
    return Math.atan2(dy, dx) + Math.PI / 2;
  }

  /** Trace (sans stroke) la portion du chemin entre les distances d0 et d1. */
  function tracePath(ctx, lay, d0, d1) {
    const a = pointAt(lay, d0);
    ctx.beginPath(); ctx.moveTo(a.x, a.y);
    for (let i = 0; i < lay.pts.length; i++) if (lay.len[i] > d0 && lay.len[i] < d1) ctx.lineTo(lay.pts[i].x, lay.pts[i].y);
    const b = pointAt(lay, d1); ctx.lineTo(b.x, b.y);
  }

  /* ============================ Fond pré-rendu (statique) ============================ */
  function drawBanner(g, cx, cy, text, w) {
    const h = 28;
    g.fillStyle = '#8a5a22'; g.strokeStyle = '#3a2310'; g.lineWidth = 2;
    for (const s of [-1, 1]) { // queues du ruban
      const x = cx + s * w / 2;
      g.beginPath(); g.moveTo(x, cy - h / 2 + 7); g.lineTo(x + s * 16, cy - h / 2 + 7); g.lineTo(x + s * 8, cy + 7); g.lineTo(x + s * 16, cy + h / 2 + 7); g.lineTo(x, cy + h / 2 + 7); g.closePath(); g.fill(); g.stroke();
    }
    g.fillStyle = '#c98f3b'; g.fillRect(cx - w / 2, cy - h / 2, w, h); g.strokeRect(cx - w / 2, cy - h / 2, w, h);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(cx - w / 2 + 2, cy - h / 2 + 2, w - 4, 6);
    g.font = 'bold 15px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 4; g.strokeStyle = 'rgba(40,24,10,.9)'; g.strokeText(text, cx, cy + 1);
    g.fillStyle = '#fff6dc'; g.fillText(text, cx, cy + 1);
  }

  /** Masque de fondu à bord ondulé : rend le bas du canvas progressivement transparent. */
  function fadeBottom(t, w, h, scale) {
    // le masque est construit à part (destination-in efface tout ce qui est hors de la forme dessinée)
    const mask = makeCanvas(w * scale, h * scale), m = mask.getContext('2d');
    m.scale(scale, scale);
    for (let x = 0; x < w; x += 4) {
      const off = Math.sin(x * 0.021) * 14 + Math.sin(x * 0.067 + 1.3) * 7;
      const y0 = h - BLEND + 20 + off, y1 = h - 20 + off;
      const gr = m.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      m.fillStyle = gr; m.fillRect(x, 0, 4, h);
    }
    t.save(); t.setTransform(1, 0, 0, 1, 0, 0);
    t.globalCompositeOperation = 'destination-in'; t.drawImage(mask, 0, 0);
    t.restore();
  }

  function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }

  function renderBackground(lay, bs) {
    const H = lay.H, bg = makeCanvas(MAP_W * bs, H * bs), g = bg.getContext('2d');
    g.scale(bs, bs);

    // chemin (échantillons) pour écarter les décors du tracé
    const near = [];
    for (let i = 0; i < lay.pts.length; i += 2) near.push(lay.pts[i]);

    // bannières de région (positionnées côté opposé au chemin)
    const banners = lay.bands.map((b, ri) => {
      const y = ri === 0 ? lay.H - 110 : b.bottom - 60;
      let px = MAP_W / 2, best = 1e9;
      for (const p of near) { const d = Math.abs(p.y - y); if (d < best) { best = d; px = p.x; } }
      g.font = 'bold 15px Georgia, serif';
      const w = g.measureText(b.region.name).width + 44;
      const cx = px < MAP_W / 2 ? MAP_W - w / 2 - 22 : w / 2 + 22;
      return { text: b.region.name, cx, cy: y, w };
    });

    // 1) sols : chaque région dessinée avec Scenery, fondue sur sa frontière basse
    lay.bands.forEach((b, ri) => {
      const y0 = Math.max(0, b.top - BLEND / 2), y1 = Math.min(H, b.bottom + BLEND / 2), h = y1 - y0;
      const scene = WF.Scenery.build(b.region, MAP_W, h);
      scene.items = scene.items.filter((it) => {
        if (it.k === 'blot') return true;
        const y = y0 + it.y, r = (it.k === 'pond' || it.k === 'lava') ? 72 : 46;
        for (const p of near) if ((p.x - it.x) ** 2 + (p.y - y) ** 2 < r * r) return false;
        for (const bn of banners) if (Math.abs(it.x - bn.cx) < bn.w / 2 + 24 && Math.abs(y - bn.cy) < 34) return false;
        return true;
      });
      const tmp = makeCanvas(MAP_W * bs, h * bs), t = tmp.getContext('2d');
      t.scale(bs, bs);
      WF.Scenery.draw(t, scene, 0, 0, null);
      if (ri > 0) fadeBottom(t, MAP_W, h, bs);
      g.drawImage(tmp, 0, y0, MAP_W, h);
    });

    // 2) route de terre : bord foulé, terre, centre plus clair, ornières et cailloux
    g.lineCap = 'round'; g.lineJoin = 'round';
    const road = (w, col, dash) => {
      tracePath(g, lay, 0, lay.total); g.strokeStyle = col; g.lineWidth = w;
      if (dash) g.setLineDash(dash); g.stroke(); g.setLineDash([]);
    };
    road(36, 'rgba(60,38,16,.20)');
    road(29, '#7a5530');
    road(24, '#b88d55');
    road(15, '#c9a468');
    road(2.5, 'rgba(110,75,38,.40)', [3, 15]);
    let seed = 12345; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const stones = ['#8a6238', '#d9bd86', '#9a7140', '#e3cb97'];
    for (let i = 0; i < 520; i++) {
      const d = rnd() * lay.total, a = pointAt(lay, d), b = pointAt(lay, d + 2);
      const nx = -(b.y - a.y), ny = b.x - a.x, nl = Math.hypot(nx, ny) || 1, off = (rnd() * 2 - 1) * 13;
      g.fillStyle = stones[(rnd() * stones.length) | 0];
      g.beginPath(); g.ellipse(a.x + nx / nl * off, a.y + ny / nl * off, 0.8 + rnd() * 1.8, 0.6 + rnd() * 1.2, rnd() * 3, 0, TAU); g.fill();
    }

    // 3) bannières
    banners.forEach((bn) => drawBanner(g, bn.cx, bn.cy, bn.text, bn.w));
    lay.banners = banners;
    return bg;
  }

  /** Monstres décoratifs : quelques-uns par région (ceux de sa palette), à l'écart du chemin. */
  function placeMonsters(lay) {
    const near = []; for (let i = 0; i < lay.pts.length; i += 2) near.push(lay.pts[i]);
    const out = [], pool = ['rampant', 'rampant', 'brute', 'cracheur', 'artilleur'];
    lay.bands.forEach((b, ri) => {
      let seed = 777 + b.region.id * 97; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const y0 = Math.max(60, b.top + BLEND / 2 + 20), y1 = Math.min(lay.H - 60, b.bottom - BLEND / 2 - 20);
      const want = [];
      if (ri === lay.bands.length - 1) want.push('boss');                       // le Colosse règne sur le dernier niveau
      const count = Math.max(3, Math.round((y1 - y0) / 170));
      for (let i = 0; i < count; i++) want.push(pool[(rnd() * pool.length) | 0]);
      for (const type of want) {
        const r = MON_R[type], clear = r + 70;
        for (let tries = 0; tries < 60; tries++) {
          const x = 45 + rnd() * (MAP_W - 90), y = type === 'boss' ? 90 + rnd() * 80 : y0 + rnd() * Math.max(1, y1 - y0);
          let ok = true, best = null, bd = 1e9;
          for (const p of near) { const d = Math.hypot(p.x - x, p.y - y); if (d < clear) { ok = false; break; } if (d < bd) { bd = d; best = p; } }
          if (!ok) continue;
          for (const bn of lay.banners || []) if (Math.abs(x - bn.cx) < bn.w / 2 + r + 16 && Math.abs(y - bn.cy) < r + 34) ok = false;
          for (const o of out) if (Math.hypot(o.x - x, o.y - y) < 70) ok = false;
          if (!ok) continue;
          out.push({ type, x, y, r, theme: b.region.theme, ph: rnd() * 6.28, face: Math.atan2(best.y - y, best.x - x) });
          break;
        }
      }
    });
    return out;
  }

  /* ================================== Carte ================================== */
  // =====================================
  // POSITION DE LA FORTERESSE SUR LA CARTE
  // =====================================

  // Une position indépendante pour chaque mode
  const defaultStore = {

    get(mode = 'normal') {

      const key = mode === 'hardcore'
        ? 'wf_map_fort_hardcore'
        : 'wf_map_fort';

      try {
        return +localStorage.getItem(key) || 0;
      } catch (e) {
        return 0;
      }
    },

    set(v, mode = 'normal') {

      const key = mode === 'hardcore'
        ? 'wf_map_fort_hardcore'
        : 'wf_map_fort';

      try {
        localStorage.setItem(key, String(v));
      } catch (e) {
        // Stockage indisponible
      }
    }
  };


  class WorldMap {
    constructor(host, opts) {
      this.host = host; this.opts = opts || {};
      this.store = this.opts.store || defaultStore;
      this.layout = buildLayout();
      this.canvas = document.createElement('canvas');
      Object.assign(this.canvas.style, { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', touchAction: 'none' });
      host.appendChild(this.canvas);
      this.ctx = this.canvas.getContext('2d');
      this.cw = this.ch = 0; this.dpr = 1; this.scale = 1; this.ox = 0; this.bgScale = 0; this.bg = null;
      this.camY = 0; this.vel = 0; this.drag = null; this.followFort = true;
      this.t = 0; this.visible = false; this._last = 0;
      this.unlocked = 1; this.th = 1; this.selected = null; this.completed = null; this.monsters = null; this.shakeNo = 0; this.shakeT = 0;
      this.hardcoreRecord = 0; // Meilleur niveau Hardcore terminé
      this.recordCamTarget = null; // Position cible de la caméra lors d'un clic sur RECORD
      this.recordOffscreen = false; // Indique si le bouton d'accès rapide doit apparaître
      this.popNo = 0; this.popT = 0; this.puffs = []; this.puffAcc = 0;
      this.fort = {
        dist: 0,
        level: 1,
        target: null,
        delay: 0,
        walk: 0,

        // Orientation actuelle de la forteresse (radians)
        angle: 0
      };
      this._loop = (ts) => {
        if (!this.visible) return;
        const dt = this._last ? (ts - this._last) / 1000 : 0.016; this._last = ts;
        this.update(dt);
        this.draw();

        // Actualiser le bouton d'accès au record
        if (this.opts.onViewChange) {
          this.opts.onViewChange();
        }
        this._raf = requestAnimationFrame(this._loop);
      };
      this._bind();
    }

    /* ---------------------------- Cycle de vie ---------------------------- */
    /** o : { unlocked (dernier niveau débloqué), th (niveau de l'hôtel de ville), selected? } */
    show(o) {
      const lay = this.layout;
      // Mode actuellement affiché
      this.mode = o?.mode || 'normal';

      // RÉCUPÉRATION DU RECORD HARDCORE ======================
      this.hardcoreRecord =
        this.mode === 'hardcore'
          ? Math.max(
              0,
              Math.min(
                lay.n,
                Number(o?.hardcoreRecord) || 0
              )
            )
          : 0;

      // Annuler un ancien déplacement automatique
      this.recordCamTarget = null; this.followFort = false;
      this.unlocked = clamp((o && o.unlocked) || 1, 1, lay.n);
      this.th = (o && o.th) || 1;
      this.selected = (o && o.selected) || null;
      this.completed = (o && o.completed) || null;   // { [niveau]: truthy } ; sinon : « terminé » = niveau < unlocked
      this.resize();

      this.levelStars = o.levelStars || {};

      // d'où part la forteresse ? (dernière position mémorisée, jamais au-delà du dernier niveau débloqué)
      // Position enregistrée pour ce mode
      let from = this.store.get(this.mode);

      // Si aucune position n'est enregistrée, placer directement la forteresse au niveau débloqué.
      if (!(from >= 1)) {
        from = this.unlocked;
      }

      // Éviter les positions invalides
      from = clamp(from, 1, this.unlocked);
      const f = this.fort;
      f.level = from;
      f.dist = this._rest(from);
      f.walk = 0;

      // Oriente immédiatement la forteresse
      // dans la direction du chemin au chargement
      f.angle = directionAt(lay, f.dist);
      if (from < this.unlocked) {

        // Nouveau niveau débloqué : suivre la forteresse
        f.target = this._rest(this.unlocked);
        f.delay = 1.0;
        this.followFort = true;

      } else {

        // Forteresse immobile : défilement libre
        f.target = null;
        this.followFort = false;
        this.store.set(from, this.mode);
      }
      this.puffs.length = 0; this.popT = 0;

      const fp = pointAt(lay, f.dist);
      this.camY = this._clampCam(fp.y - (this.ch / this.scale) * 0.6);
      this.vel = 0;
      this.visible = true; this._last = 0;
      cancelAnimationFrame(this._raf);
      this._raf = requestAnimationFrame(this._loop);
    }

    hide() { this.visible = false; cancelAnimationFrame(this._raf); }

    resize() {
      const r = this.host.getBoundingClientRect();
      this.cw = r.width; this.ch = r.height;
      this.dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2.5);
      this.canvas.width = Math.round(this.cw * this.dpr); this.canvas.height = Math.round(this.ch * this.dpr);
      this.scale = Math.min(this.cw / MAP_W, 1.5);
      this.ox = (this.cw - MAP_W * this.scale) / 2;
      const bs = clamp(Math.ceil(this.scale * this.dpr), 1, 2);
      if (bs !== this.bgScale || !this.bg) { this.bgScale = bs; this.bg = renderBackground(this.layout, bs); }
      this.camY = this._clampCam(this.camY);
      if (!this.monsters) this.monsters = placeMonsters(this.layout);
    }

    _clampCam(y) { return clamp(y, 0, Math.max(0, this.layout.H - this.ch / this.scale)); }

    /* ------------------------------ Entrées ------------------------------ */
    _bind() {
      this.recordCamTarget = null;
      const c = this.canvas;
      c.addEventListener('pointerdown', (e) => {
        // Le joueur reprend le contrôle de la caméra
        this.recordCamTarget = null;
        this.followFort = false;

        try { c.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, lastT: performance.now() };
        this.vel = 0;
      });
      c.addEventListener('pointermove', (e) => {
        const d = this.drag; if (!d || d.id !== e.pointerId) return;
        const dy = e.clientY - d.y, now = performance.now(), dt = Math.max(1, now - d.lastT) / 1000;
        d.moved += Math.abs(dy) + Math.abs(e.clientX - d.x);
        d.x = e.clientX; d.y = e.clientY; d.lastT = now;
        this.camY = this._clampCam(this.camY - dy / this.scale);
        this.vel = this.vel * 0.5 + (-dy / this.scale / dt) * 0.5;
      });
      const end = (e) => {
        const d = this.drag; if (!d || d.id !== e.pointerId) return;
        this.drag = null;
        if (e.type === 'pointerup' && d.moved < 8) { this.vel = 0; this._tap(e.clientX, e.clientY); }
        else if (performance.now() - d.lastT > 90) this.vel = 0;
      };
      c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
      c.addEventListener('wheel', (e) => {
        e.preventDefault();

        // Reprendre le contrôle manuel
        this.recordCamTarget = null;
        this.followFort = false;

        // Défilement habituel
        this.camY = this._clampCam(
          this.camY + e.deltaY / this.scale
        );
        this.vel = 0;
      }, { passive: false });
      if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', () => { if (this.visible) this.resize(); });
    }

    clearSelection() { this.selected = null; }

    // VISIBILITÉ DU RECORD ============================
    // Détecte si la caméra est sous le drapeau record (le record est au-dessus de la zone visible)
    isBelowRecord() {
      if (
        this.mode !== 'hardcore' ||
        this.hardcoreRecord <= 0
      ) {
        return false;
      }
      const nd = this.layout.nodes[
        this.hardcoreRecord - 1
      ];
      if (!nd) return false;

      const flagY = nd.y - RECORD_FLAG.lift;
      // Le bouton n'apparaît que quand le haut de la vue est sous le drapeau
      return this.camY > flagY;
    }



    // CENTRER LA CAMÉRA SUR UN NIVEAU ========================
    focusLevel(levelNo) {

      const nd = this.layout.nodes[levelNo - 1];

      if (!nd) return;

      const viewH = this.ch / this.scale;

      // Position cible : niveau au centre de l'écran
      this.recordCamTarget = this._clampCam(
        nd.y - viewH / 2
      );

      // Désactiver le suivi automatique de la forteresse
      this.followFort = false;

      // Arrêter l'inertie
      this.vel = 0;
    }

    _tap(cx, cy) {
      const r = this.canvas.getBoundingClientRect();
      const wx = (cx - r.left - this.ox) / this.scale, wy = (cy - r.top) / this.scale + this.camY;
      let best = null, bd = HIT_R * HIT_R;
      for (const nd of this.layout.nodes) { const d = (nd.x - wx) ** 2 + (nd.y - wy) ** 2; if (d < bd) { bd = d; best = nd; } }
      if (!best) { this.selected = null; return; }
      if (best.no <= this.unlocked) {
        this.selected = best.no;
        if (this.opts.onSelect) this.opts.onSelect(best.no);
      } else {
        this.shakeNo = best.no; this.shakeT = 0.4;
        if (this.opts.onLocked) this.opts.onLocked(best.no);
      }
    }

    /* ------------------------------- Logique ------------------------------- */
    /** Distance sur le chemin où la forteresse se pose pour le niveau n : juste avant son médaillon. */
    _rest(n) { return Math.max(0, this.layout.nodeDist[n - 1] - STOP_BEFORE); }

    _levelAt(d) { let lv = 1; for (let i = 1; i <= this.layout.n; i++) if (this._rest(i) <= d + 0.01) lv = i; return lv; }

    update(dt) {
      dt = Math.min(dt, 0.05); this.t += dt;


      // DÉPLACEMENT AUTOMATIQUE VERS LE RECORD ===========================
      if (
        this.recordCamTarget !== null &&
        !this.drag
      ) {
        const diff = this.recordCamTarget - this.camY;

        // Vitesse de déplacement de la caméra
        const speed = 5;
        this.camY = this._clampCam(
          this.camY + diff * Math.min(1, dt * speed)
        );

        // Arrêter lorsque la cible est atteinte
        if (Math.abs(diff) < 1) {
          this.camY = this.recordCamTarget;
          this.recordCamTarget = null;
        }
        this.vel = 0;
      }




      const f = this.fort, lay = this.layout;

      // ROTATION FLUIDE DE LA FORTERESSE ========================

      // Direction actuelle du chemin
      const targetAngle = directionAt(lay, f.dist);

      // Calcul de la différence angulaire la plus courte
      const diff = Math.atan2(
        Math.sin(targetAngle - f.angle),
        Math.cos(targetAngle - f.angle)
      );

      // Vitesse de rotation
      // 2 = très douce
      // 4 = progressive
      // 6 = plus réactive
      const rotationSpeed = 4;

      // Rotation progressive indépendante du nombre d'images
      f.angle += diff * (1 - Math.exp(-rotationSpeed * dt));

      if (f.target != null) {
        if (f.delay > 0) f.delay -= dt;
        else {
          f.dist = Math.min(f.target, f.dist + WALK_SPEED * dt);
          f.walk = Math.min(1, f.walk + dt * 4);
          const lv = this._levelAt(f.dist);
          if (lv > f.level) { f.level = lv; this.store.set(lv, this.mode); this.popNo = lv; this.popT = 1; }
          this.puffAcc += dt;
          if (this.puffAcc > 0.11) { // poussière derrière les pattes
            this.puffAcc = 0; const p = pointAt(lay, f.dist);
            this.puffs.push({ x: p.x + (Math.random() - 0.5) * 22, y: p.y + 4 + Math.random() * 6, a: 0 });
          }
          if (f.dist >= f.target) { f.target = null; f.level = this.unlocked; this.store.set(this.unlocked, this.mode); }
        }
      } else f.walk = Math.max(0, f.walk - dt * 5);

      for (const p of this.puffs) p.a += dt;
      this.puffs = this.puffs.filter((p) => p.a < 0.7);
      this.popT = Math.max(0, this.popT - dt * 1.6);
      this.shakeT = Math.max(0, this.shakeT - dt);

      // caméra : suit la forteresse pendant sa marche, sinon inertie du doigt
      if (
        this.followFort &&
        this.recordCamTarget === null &&
        f.target != null &&
        f.delay <= 0 &&
        !this.drag
      ) {
        const fp = pointAt(lay, f.dist);
        this.camY = this._clampCam(this.camY + (fp.y - (this.ch / this.scale) * 0.6 - this.camY) * Math.min(1, dt * 3.5));
      } else if (
        this.recordCamTarget === null &&
        !this.drag &&
        Math.abs(this.vel) > 1
      ) {
        const y = this.camY + this.vel * dt, c = this._clampCam(y);
        this.camY = c; this.vel = c !== y ? 0 : this.vel * Math.exp(-4 * dt);
      } else if (!this.drag) this.vel = 0;
    }

    /* -------------------------------- Dessin -------------------------------- */

    // DRAPEAU DU RECORD HARDCORE =========================
    _drawRecordFlag(ctx, nd) {

      // Aucun drapeau en mode Normal
      if (
        this.mode !== 'hardcore' ||
        nd.no !== this.hardcoreRecord
      ) {
        return;
      }

      const F = RECORD_FLAG, C = F.cloth, W = F.wind;
      const t = performance.now() / 1000;   // temps en secondes (animation continue)

      // Niveau à gauche -> drapeau à droite ; niveau à droite -> drapeau à gauche
      const side = nd.x < MAP_W / 2 ? 1 : -1;

      // POSITIONNEMENT ET ORIENTATION DU DRAPEAU
      ctx.save();

      ctx.translate(
        nd.x + side * F.offset,
        nd.y - F.lift
      );

      // Orientation symétrique du drapeau
      if (side < 0) {
        ctx.scale(-1, 1);
      }

      // Même angle des deux côtés : le miroir inverse automatiquement l'inclinaison visuelle.
      ctx.rotate(F.angle * Math.PI / 180);

      // Pivot de la hampe
      ctx.translate(-F.poleX, -F.anchorY);


      // 1) ONDULATION DU TISSU =====================
      // wave(u) = décalage vertical du tissu à la position u (0 = hampe, 1 = bout libre).
      // L'amplitude croît depuis la hampe ; deux vagues superposées donnent un aspect naturel.
      const TAU = Math.PI * 2;
      const gust = 1 + W.gust * Math.sin(t * W.gustSpeed);
      const amp = W.amplitude * W.strength * gust;
      const wave = (u) => {
        const phase = u * W.waves * TAU - t * W.speed;
        const env = Math.pow(u, W.stiffness);
        return amp * env * (Math.sin(phase) + W.flutter * Math.sin(phase * 2.1 + 1.3));
      };

      // Points le long du tissu. La longueur du tissu est conservée : plus il ondule,
      // plus son bout se rapproche de la hampe.
      const n = W.segments, len = C.x1 - C.x0, seg = len / n;
      const xs = [C.x0], dy = [0];
      for (let i = 1; i <= n; i++) {
        dy.push(wave(i / n));
        const d = dy[i] - dy[i - 1];
        xs.push(xs[i - 1] + Math.sqrt(Math.max(0, seg * seg - d * d)));
      }
      const at = (arr, u) => {                     // valeur interpolée à la position u (0..1)
        const f = Math.min(n, Math.max(0, u * n)), i = Math.min(n - 1, Math.floor(f));
        return arr[i] + (arr[i + 1] - arr[i]) * (f - i);
      };


      // 2) FORME DU TISSU ==========================
      const un = (C.notchX - C.x0) / len;          // position de la découpe en queue d'aronde
      const flag = new Path2D();
      flag.moveTo(xs[0], C.top + dy[0]);
      for (let i = 1; i <= n; i++) flag.lineTo(xs[i], C.top + dy[i]);                 // bord haut
      flag.lineTo(at(xs, un), C.notchY + wave(un));                                    // découpe
      flag.lineTo(xs[n], C.bottom + dy[n]);                                            // pointe basse
      for (let i = n - 1; i >= 0; i--) flag.lineTo(xs[i], C.bottom + dy[i]);          // bord bas
      flag.closePath();

      ctx.fillStyle = F.fill;
      ctx.fill(flag);


      // 3) PLIS : ombres et lumières selon la pente du tissu ==========
      if (W.shading > 0) {
        ctx.save();
        ctx.clip(flag);
        for (let i = 0; i < n; i++) {
          const slope = (dy[i + 1] - dy[i]) / seg;
          const a = Math.min(0.28, Math.abs(slope) * W.shading * 3);
          if (a < 0.01) continue;
          ctx.fillStyle = slope > 0 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.7})`;
          const top = C.top - 6 + dy[i], h = C.bottom - C.top + 12;
          ctx.fillRect(xs[i] - 0.3, top, xs[i + 1] - xs[i] + 0.6, h);               // léger recouvrement : pas de couture
        }
        ctx.restore();
      }

      // Bordure dorée
      ctx.strokeStyle = F.border;
      ctx.lineWidth = F.borderWidth;
      ctx.lineJoin = 'round';
      ctx.stroke(flag);


      // 4) ICÔNE : elle suit le tissu ==============
      const I = F.icon, e = 0.02;
      const slope = (wave(Math.min(1, I.u + e)) - wave(Math.max(0, I.u - e))) / (2 * e * len);
      ctx.save();
      ctx.translate(at(xs, I.u), (C.top + C.bottom) / 2 + 0.7 + wave(I.u));
      ctx.rotate(Math.atan(slope) * I.follow);
      ctx.fillStyle = I.color;
      ctx.font = I.font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(I.text, 0, 0);
      ctx.restore();


      // 5) HAMPE ===================================
      ctx.strokeStyle = F.pole.color;
      ctx.lineWidth = F.pole.width;
      ctx.lineCap = 'round';
      ctx.stroke(new Path2D(F.pole.path));

      ctx.restore();
    }





    _drawNode(ctx, nd, shownUnlocked) {
      const isDone = this.completed ? !!this.completed[nd.no] : nd.no < shownUnlocked;
      const st = nd.no > shownUnlocked ? 'locked' : isDone ? 'done' : 'current';
      const t = this.t;
      let sc = 1; if (this.popNo === nd.no && this.popT > 0) sc = 1 + 0.45 * Math.sin(this.popT * Math.PI);
      const sh = this.shakeNo === nd.no && this.shakeT > 0 ? Math.sin(this.shakeT * 60) * 3 * (this.shakeT / 0.4) : 0;
      ctx.save(); ctx.translate(nd.x + sh, nd.y); ctx.scale(sc * NODE_K, sc * NODE_K);

      if (st === 'current') {
        const p = 0.5 + 0.5 * Math.sin(t * 4);
        ctx.fillStyle = `rgba(255,209,102,${0.18 + 0.14 * p})`; ctx.beginPath(); ctx.arc(0, 0, NODE_R + 9 + 3 * p, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(2, 5, NODE_R, NODE_R * 0.8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = st === 'locked' ? 'rgba(40,30,22,.85)' : '#4a3828'; ctx.strokeStyle = '#2b1d14'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, NODE_R, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = st === 'done' ? '#c98f3b' : st === 'current' ? '#ffd166' : 'rgba(95,80,64,.9)';
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, TAU); ctx.fill();
      if (st !== 'locked') { // reflet + rivets dorés (comme les emplacements de combat)
        ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(-4, -8, 9, 4.5, -0.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d6a64d';
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.beginPath(); ctx.arc(Math.cos(a) * 21, Math.sin(a) * 21, 1.3, 0, TAU); ctx.fill(); }
      }
      if (st === 'locked') {
        ctx.fillStyle = '#c9b48a'; ctx.fillRect(-5, -1, 10, 8);
        ctx.strokeStyle = '#c9b48a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -2, 4, Math.PI, 0); ctx.stroke();
      } else {
        ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        ctx.lineWidth = 3.5; ctx.strokeStyle = st === 'done' ? '#5a3a10' : '#8a5a10'; ctx.strokeText(nd.no, 0, 1);
        ctx.fillStyle = '#fff'; ctx.fillText(nd.no, 0, 1);
      }
      if (nd.no === this.layout.n) { // dernier niveau : couronne du Colosse
        ctx.fillStyle = st === 'locked' ? '#8a7a5a' : '#ffd166'; ctx.strokeStyle = '#3a2310'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-10, -26); ctx.lineTo(-10, -37); ctx.lineTo(-5, -31); ctx.lineTo(0, -39); ctx.lineTo(5, -31); ctx.lineTo(10, -37); ctx.lineTo(10, -26); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      if (this.selected === nd.no) {
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.setLineDash([5, 4]); ctx.lineDashOffset = -t * 12;
        ctx.beginPath(); ctx.arc(0, 0, NODE_R + 5, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.restore();
    }

    _drawMonsters(ctx, viewH) {
      const S = WF.Sprites; if (!S || !S.drawEnemy || !this.monsters) return;
      for (const m of this.monsters) {
        if (m.y < this.camY - 60 || m.y > this.camY + viewH + 60) continue;
        S.drawEnemy(ctx, {
          type: m.type, kind: 'enemy', x: m.x, y: m.y + Math.sin(this.t * 2 + m.ph) * 0.8, r: m.r,
          face: m.face + Math.sin(this.t * 0.9 + m.ph) * 0.3, anim: this.t * 0.6 + m.ph,
          atk: 0, flash: 0, hp: 1, maxHp: 1, isBoss: false,
        }, m.theme, this.t);
      }
    }

    draw() {
      if (!this.cw || !this.bg) return;
      const ctx = this.ctx, lay = this.layout, s = this.scale, dpr = this.dpr, f = this.fort, bs = this.bgScale;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#1c120b'; ctx.fillRect(0, 0, this.cw, this.ch);
      const viewH = this.ch / s;
      ctx.setTransform(dpr * s, 0, 0, dpr * s, this.ox * dpr, 0);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, MAP_W, viewH); ctx.clip();
      ctx.translate(0, -this.camY);

      const sh = Math.min(viewH, lay.H - this.camY);
      ctx.drawImage(this.bg, 0, this.camY * bs, MAP_W * bs, sh * bs, 0, this.camY, MAP_W, sh);

      // niveaux « visibles comme débloqués » : pendant la marche, seulement ceux déjà atteints
      const shown = f.target != null ? f.level : this.unlocked;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const walking = f.target != null, lead = walking ? f.dist : lay.nodeDist[shown - 1];
      const dimFrom = lead;
      if (dimFrom < lay.total) { tracePath(ctx, lay, dimFrom, lay.total); ctx.strokeStyle = 'rgba(28,18,11,.42)'; ctx.lineWidth = 29; ctx.stroke(); }
      if (lead > 0) { // portion déjà parcourue : liseré doré
        tracePath(ctx, lay, 0, lead); ctx.strokeStyle = 'rgba(255,209,102,.9)'; ctx.lineWidth = 3.5; ctx.setLineDash([1, 11]); ctx.stroke(); ctx.setLineDash([]);
      }

      this._drawMonsters(ctx, viewH);
      // =====================================
      // AFFICHAGE DES NIVEAUX ET DES ÉTOILES
      // =====================================

      for (const nd of lay.nodes) {

        // Dessiner uniquement les niveaux visibles
        if (nd.y > this.camY - 70 && nd.y < this.camY + viewH + 70) {

          // Dessin habituel du niveau
          this._drawNode(ctx, nd, shown);

          // Drapeau du meilleur niveau Hardcore
          this._drawRecordFlag(ctx, nd);

          // Nombre d'étoiles obtenues
          const stars = this.levelStars?.[nd.no] || 0;

          // Afficher les étoiles uniquement si le niveau
          // possède un score enregistré
          if (stars > 0) {

            ctx.save();

            // =====================================
            // PARAMÈTRES PERSONNALISABLES
            // =====================================

            const starSize = 22;          // Taille des étoiles
            const starSpacing = 20;       // Espacement horizontal
            const starOffsetY = 25;       // Décalage sous le niveau

            // =====================================
            // DESSIN DES TROIS ÉTOILES PERSONNALISÉES
            // =====================================

            for (let i = 0; i < 3; i++) {

              const img = i < stars
                ? STAR_IMAGES.full
                : STAR_IMAGES.empty;

              // Position horizontale
              const x = nd.x + (i - 1) * starSpacing;

              // Position verticale
              // L'étoile centrale est plus basse
              const arcDepth = 4; // Profondeur de l'arc
              const y = nd.y + starOffsetY
                + (i === 1 ? arcDepth : 0);

              // Dessiner uniquement lorsque l'image est chargée
              if (img.complete && img.naturalWidth > 0) {

                ctx.drawImage(
                  img,
                  x - starSize / 2,
                  y - starSize / 2,
                  starSize,
                  starSize
                );
              }
            }

            ctx.restore();
          }
        }
      }

      // poussière + mini-forteresse
      for (const p of this.puffs) {
        const k = p.a / 0.7; ctx.fillStyle = `rgba(230,210,170,${0.5 * (1 - k)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, 3 + k * 7, 0, TAU); ctx.fill();
      }
      const fp = pointAt(lay, f.dist);
      ctx.save();
      // Position de la forteresse sur le chemin
      ctx.translate(fp.x, fp.y - 6);
      // Rotation suivant la direction du chemin
      ctx.rotate(f.angle);
      // Taille de la mini-forteresse
      ctx.scale(FORT_SCALE, FORT_SCALE);
      // Dessin de la forteresse
      WF.FortressDraw.draw(ctx, 0, 0, {
        th: this.th,
        t: this.t,
        walk: f.walk,
        planted: 0,
        hpRatio: 1,
        flash: 0
      });

      ctx.restore();

      ctx.restore();

      // bords sombres (comme le cadre de la carte de Candy Crush)
      for (const right of [0, 1]) {
        const x0 = right ? MAP_W : 0, x1 = right ? MAP_W - 26 : 26;
        const g = ctx.createLinearGradient(x0, 0, x1, 0);
        g.addColorStop(0, 'rgba(28,18,11,.6)'); g.addColorStop(1, 'rgba(28,18,11,0)');
        ctx.fillStyle = g; ctx.fillRect(Math.min(x0, x1), 0, 26, viewH);
      }
    }
  }

  WF.WorldMap = {
    create: (host, opts) => new WorldMap(host, opts),
    layout: buildLayout,
  };
})(window.WF = window.WF || {});
