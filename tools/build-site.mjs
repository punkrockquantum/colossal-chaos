// Builds the deployable site into _site/: bundles src/ and the parts of three.js it uses into
// one minified game.js (about a fifth of the size of the raw modules), copies the static files,
// and writes a service worker that caches exactly those files.
// Usage: npm i --no-save esbuild && node tools/build-site.mjs [build-id]
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), OUT = path.join(ROOT, '_site');
const id = process.argv[2] || Date.now().toString(36);
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
await build({
  entryPoints: [path.join(ROOT, 'src/main.js')], bundle: true, minify: true, format: 'esm', target: 'es2020',
  outfile: path.join(OUT, `game-${id}.js`), legalComments: 'eof',
  alias: { three: path.join(ROOT, 'vendor/three/three.module.js') },
  plugins: [{ name: 'addons', setup(b) { b.onResolve({ filter: /^three\/addons\// }, a => ({ path: path.join(ROOT, 'vendor/three/addons', a.path.slice('three/addons/'.length)) })); } }],
});
for (const f of ['manifest.webmanifest', 'css', 'icons']) fs.cpSync(path.join(ROOT, f), path.join(OUT, f), { recursive: true });
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/<script type="importmap">.*?<\/script>\n?/s, '').replace('src="src/main.js"', `src="game-${id}.js"`)
  .replace('</head>', `<link rel="modulepreload" href="game-${id}.js">\n</head>`);
fs.writeFileSync(path.join(OUT, 'index.html'), html);
const shell = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', `game-${id}.js`, ...fs.readdirSync(path.join(OUT, 'icons')).map(f => 'icons/' + f)];
let sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').replace('__BUILD__', id).replace(/const SHELL = \[.*?\];/s, 'const SHELL = ' + JSON.stringify(shell) + ';');
fs.writeFileSync(path.join(OUT, 'sw.js'), sw); fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
const kb = f => (fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0) + ' KB';
console.log('built _site:', `game-${id}.js`, kb(`game-${id}.js`));
