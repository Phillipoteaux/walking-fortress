/**
 * build-single.js — Assemble le jeu en UN SEUL fichier HTML autonome
 * (CSS + tous les scripts inlinés, dans l'ordre de index.html).
 * Pratique pour héberger / partager le jeu facilement.
 *
 * Usage : node tools/build-single.js   ->   dist/walking-fortress.html
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) =>
  `<style>\n${fs.readFileSync(path.join(root, href), 'utf8')}\n</style>`);
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) =>
  `<script>\n${fs.readFileSync(path.join(root, src), 'utf8')}\n</script>`);

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'walking-fortress.html'), html);
console.log('OK -> dist/walking-fortress.html (' + Math.round(html.length / 1024) + ' Ko)');
