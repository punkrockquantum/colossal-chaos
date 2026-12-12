// Bundles index.html, css/ and js/ into one self-contained file you can
// open straight from disk or send to a phone: dist/colossal-squid.html
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
let html = read('index.html');

html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) => `<style>\n${read(href)}</style>`);
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) =>
  // Keep "</script" inside code from closing the tag early.
  `<script>\n${read(src).replace(/<\/script/gi, '<\\/script')}</script>`);

// The single file has no manifest, icons or service worker next to it.
html = html.replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n/g, '');

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', 'colossal-squid.html');
fs.writeFileSync(out, html);
console.log(`Wrote ${path.relative(root, out)} (${(html.length / 1024).toFixed(0)} KB)`);
