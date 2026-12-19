/**
 * browser-test.js — Test de fumée dans Chrome headless (Playwright) :
 * charge le jeu en format mobile, joue quelques secondes, prend des captures.
 * Usage : NODE_PATH=/opt/npm-tools/node_modules node tools/browser-test.js
 */
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  const shot = (n) => page.screenshot({ path: `/tmp/shot-${n}.png` });
  await page.waitForTimeout(800); await shot('1-title');
  await page.click('[data-act=map]'); await page.waitForTimeout(400); await shot('2-map');
  await page.click('[data-act=play][data-level="1"]'); await page.waitForTimeout(1800); await shot('3-travel');
  await page.waitForTimeout(2200); await shot('4-prep');
  await page.click('#btn-troops'); await page.waitForTimeout(300); await shot('5-troops');
  await page.click('[data-act=close]');
  await page.mouse.click(180, 300); // zone du jeu
  await page.evaluate(() => WF.Panels.open('slot', 1)); await page.waitForTimeout(300); await shot('6-slot');
  await page.click('[data-act=b-build][data-type=huile]'); await page.waitForTimeout(200);
  await page.evaluate(() => WF.Panels.close());
  await page.click('#btn-go'); await page.waitForTimeout(9000); await shot('7-wave');
  await page.evaluate(() => { WF.App.speed = 2; }); await page.waitForTimeout(15000); await shot('8-wave2');
  console.log('phase', await page.evaluate(() => WF.App.battle.phase + ' wave ' + WF.App.battle.wave));
  console.log(errors.length ? errors.join('\n') : 'AUCUNE ERREUR JS');
  await browser.close();
})();
