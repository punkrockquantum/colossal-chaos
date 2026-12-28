// Headless smoke test for the 3D first-person engine: serves the game, starts every level, then
// plays the core loop through the test hooks (eat, collect, grapple, get hooked by a boat,
// drink at the bar) and fails on any page error.
// Usage: npm test   (needs Playwright with Chromium installed)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
const fail = m => { console.error('FAIL', m); process.exitCode = 1; };

(async () => {
  await new Promise(r => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 320 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });
  await page.goto(`http://localhost:${server.address().port}/`); await page.waitForTimeout(2500);
  const ev = (f, a) => page.evaluate(f, a);
  // aim the camera at something and tap the reticle
  const aimTap = sel => ev(sel => { const g = window.__game, P = g.player, G = g.G, a = new Function('g', 'G', 'return ' + sel)(g, G); if (!a) return false;
    const d = a.pos.clone().sub(P.pos).normalize(); P.pos.copy(a.pos).addScaledVector(d, -(G.lv.land ? 1.2 : G.L * 0.4 + (a.len || 0.3) * 0.3));
    G.tyaw = P.yaw = Math.atan2(-d.x, -d.z); G.tpitch = P.pitch = Math.asin(Math.max(-1, Math.min(1, d.y))); P.setCamera(0); g.tap(innerWidth / 2, innerHeight / 2); return true; }, sel);
  for (let i = 0; i < 6; i++) { await ev(i => window.__game.start(i, 0), i); await page.waitForTimeout(1500); if ((await ev(() => G.state)) !== 'play') fail('level ' + i + ' did not start'); }
  await ev(() => window.__game.start(0, 0));
  const L0 = await ev(() => G.L);
  for (let i = 0; i < 6; i++) { await aimTap("g.fauna.agents.find(a => !a.pred && !a.held && !a.sp.fight && a.len < G.L * 0.8)"); await page.waitForTimeout(3000); }
  if (!((await ev(() => G.L)) > L0)) fail('eating did not grow the squid');
  for (let i = 0; i < 3; i++) { await aimTap('g.world.items.find(it => !it.taken && !it.carry)'); await page.waitForTimeout(5000); }
  if ((await ev(() => G.mats)) < 3) fail('could not collect pearls');
  await ev(() => { const g = window.__game; G.L = g.player.L = 0.8; const a = g.fauna.spawnPredator(g.player, 'sleeper'); a.len = 1.2; });
  await aimTap('g.fauna.agents.find(a => a.pred)'); await page.waitForTimeout(2500);
  if (!(await ev(() => !!G.grip))) fail('strike on a hunter did not start a grapple');
  for (let i = 0; i < 30 && (await ev(() => !!G.grip)); i++) { await ev(() => window.__game.tap(10, 10)); await page.waitForTimeout(300); }
  await ev(() => { G.L = 1; }); await page.waitForTimeout(4000);
  if (!/cleared/.test(await ev(() => document.getElementById('msgCard').textContent))) fail('level did not complete');
  await ev(() => { window.__game.start(4, 0); window.__game.fauna.spawnBoat(window.__game.player); }); await page.waitForTimeout(800);
  await aimTap("g.fauna.agents.find(a => a.state === 'bait')"); await page.waitForTimeout(4000);
  if (!(await ev(() => !!G.hook))) fail('bait did not hook');
  for (let i = 0; i < 40 && (await ev(() => !!G.hook)); i++) { await ev(() => window.__game.tap(10, 10)); await page.waitForTimeout(250); }
  if ((await ev(() => window.__game.fauna.agents.filter(a => a.state === 'hunt').length)) < 1) fail('tearing free did not draw hunters');
  await ev(() => window.__game.start(5, 0)); await page.waitForTimeout(800);
  for (let i = 0; i < 3; i++) { await ev(() => { const g = window.__game, P = g.player, gl = g.land.glasses.find(x => !x.done); if (!gl) return; const gp = gl.obj.getWorldPosition(P.pos.clone()); P.pos.set(gp.x, gp.y + 0.3, -97.8); const d = gp.clone().sub(P.pos).normalize(); G.tyaw = P.yaw = Math.atan2(-d.x, -d.z); G.tpitch = P.pitch = Math.asin(d.y); P.setCamera(0); g.tap(innerWidth / 2, innerHeight / 2); }); await page.waitForTimeout(9000); }
  await page.waitForTimeout(2500);
  if (!/piña coladas/i.test(await ev(() => document.getElementById('msgCard').textContent))) fail('did not win at the bar');
  if (errors.length) fail(errors.slice(0, 5).join('\n'));
  console.log(process.exitCode ? 'FAILED' : 'OK');
  await browser.close(); server.close();
})();
