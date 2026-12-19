/**
 * simulate.js — Simulation "headless" (Node) pour vérifier l'équilibrage.
 *
 * Charge uniquement la logique du jeu (config, entités, game, battle) et fait
 * jouer un bot simple : il améliore tout ce qu'il peut entre les vagues.
 *
 * Usage :  node tools/simulate.js [nombre_de_parties]
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const ctx = { console, Math };
ctx.window = ctx;
vm.createContext(ctx);
[
  'core/utils', 'config/constants', 'config/balance', 'config/levels',
  'entities/enemy', 'entities/troop', 'entities/building', 'entities/projectile', 'entities/drop',
  'game/game', 'game/battle',
].forEach((f) => vm.runInContext(fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8'), ctx, { filename: f }));
const WF = ctx.WF;
const B = WF.Balance;

/** Stratégie du bot : remplit la forteresse, construit, puis améliore au moins cher. */
function botManage(g, levelNo) {
  const pattern = ['canon', 'canon', 'huile', 'rempart', 'canon', 'huile', 'canon'];
  let guard = 200;
  while (guard-- > 0) {
    let acted = false;
    // 1) hôtel de ville quand on en a besoin pour la région suivante
    const needTh = levelNo >= 7 ? 3 : levelNo >= 4 ? 2 : 1;
    if (g.th < needTh && g.canAfford(g.thCost())) { g.upgradeTH(); acted = true; }
    // 2) effectifs : 40 % lanciers, 40 % arbalétiers, 20 % récolteurs
    const target = { lancier: Math.round(g.capacity() * 0.4), arbaletier: Math.round(g.capacity() * 0.4), recolteur: Math.round(g.capacity() * 0.2) };
    for (const t of B.troopOrder) {
      if (g.troopCounts[t] < target[t] && g.changeTroopCount(t, 1).ok) acted = true;
    }
    // 3) constructions
    for (let i = 0; i < g.slotCount(); i++) if (!g.slots[i] && g.buildAt(i, pattern[i]).ok) acted = true;
    // 4) amélioration la moins chère possible
    const opts = [];
    for (const t of B.troopOrder) if (g.troopLevels[t] < g.maxUnitLevel()) opts.push({ cost: B.troopUpgradeCost(t, g.troopLevels[t]).crystal, res: 'crystal', fn: () => g.upgradeTroop(t) });
    g.slots.forEach((s, i) => { if (s && i < g.slotCount() && s.level < g.maxUnitLevel()) opts.push({ cost: B.buildingUpgradeCost(s.type, s.level).scrap, res: 'scrap', fn: () => g.upgradeBuilding(i) }); });
    opts.sort((a, b) => a.cost - b.cost);
    for (const o of opts) if (g.stock[o.res] >= o.cost) { o.fn(); acted = true; break; }
    if (!acted) break;
  }
}

function playLevel(g, levelNo, world) {
  const b = new WF.Battle(g, levelNo, world);
  const log = { waves: 0, minFort: 1 };
  let guard = 0;
  while (b.phase !== 'victory' && b.phase !== 'defeat' && guard++ < 200000) {
    if (b.phase === 'prep' || b.phase === 'intermission') {
      botManage(g, levelNo); b.syncAll();
      // le bot laisse les récolteurs finir leur ramassage quelques secondes
      for (let i = 0; i < 150; i++) b.update(1 / 30);
      b.startWave();
    }
    b.update(1 / 30);
    log.minFort = Math.min(log.minFort, b.fort.hp / b.fort.maxHp);
  }
  log.waves = b.wave; log.result = b.phase; log.time = b.t; log.killed = b.killed;
  return log;
}

function run(seedIndex) {
  const g = new WF.GameState();
  const world = WF.Const.makeWorld(600);
  const rows = [];
  for (let lvl = 1; lvl <= 10; lvl++) {
    let tries = 0, r;
    do {
      r = playLevel(g, lvl, world); tries++;
      if (r.result === 'victory') break;
      // Défaite : le bot rejoue le niveau précédent pour farmer des ressources
      if (lvl > 1) playLevel(g, lvl - 1, world);
    } while (tries < 8);
    rows.push({ lvl, tries, wavesInLast: r.waves, result: r.result, minFort: r.minFort.toFixed(2), th: g.th, trLv: Object.values(g.troopLevels).join('/'), cnt: Object.values(g.troopCounts).join('/'),  bld: g.slots.map((s) => (s ? s.type[0] + s.level : '-')).join(' '), scrap: Math.floor(g.stock.scrap), cry: Math.floor(g.stock.crystal) });
    if (r.result !== 'victory') break;
  }
  return rows;
}

const runs = parseInt(process.argv[2] || '1', 10);
for (let i = 0; i < runs; i++) {
  console.log(`--- partie ${i + 1} ---`);
  console.table(run(i));
}
