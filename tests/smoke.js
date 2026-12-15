// Headless smoke test: serves the game, plays it with a simple bot on a
// phone-sized viewport at 4x speed, and fails on any page error or if the
// bot cannot clear the first level.
// Usage: npm test            (needs Playwright with Chromium installed)
//        TICKS=1200 npm test (play longer)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const TICKS = Number(process.env.TICKS || 500);
const CEPH = Number(process.env.CEPH || 0);   // which cephalopod to play (0 = colossal squid)

const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ ...devices['iPhone 13'] })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });

  await page.goto(url);
  await page.evaluate(i => { localStorage.clear(); __game.setCeph(i); }, CEPH);
  await page.tap('#startBtn');
  await page.click('#msgCard .btn');
  await page.evaluate(() => { __game.spd = 4; });

  let levelsCleared = 0, deaths = 0;
  for (let tick = 0; tick < TICKS && !errors.length; tick++) {
    const st = await page.evaluate(() => {
      const g = __game, s = g.sq;
      if (g.state !== 'play') return g.state;
      if (g.holding) window.__held = (window.__held || 0) + 1;
      if (g.isLand) {
        // Land: stay wet, dodge hooks, snack on the way, head for the bar.
        const L = g.land, U = L.U;
        if (g.trapped) { for (let i = 0; i < 3; i++) g.tap(); return 'play'; }
        for (const c of L.casts) if (Math.hypot(c.tx - s.x, c.ty - s.y) < c.r * 2.2) { g.steer(Math.atan2(s.y - c.ty, s.x - c.tx), s.en > 40); return 'play'; }
        let t = null, bd = 3 * U;
        if (L.hyd < 40) { bd = 1e9; for (const p of L.pools) { const d = Math.hypot(p.x * U - s.x, p.y * U - s.y); if (d < bd) { bd = d; t = { x: p.x * U, y: p.y * U }; } } }
        if (!t) for (const f of L.food) { const d = Math.hypot(f.x * U - s.x, f.y * U - s.y); if (d < bd && f.y * U < s.y + U) { bd = d; t = { x: f.x * U, y: f.y * U }; } }
        if (!t) t = { x: 0, y: -62.4 * U };
        s.thr = .8; g.steer(Math.atan2(t.y - s.y, t.x - s.x), false); return 'play';
      }
      s.thr = s.hp < 50 ? .45 : .75;
      if (g.trapped) { for (let i = 0; i < 3; i++) g.tap(); if (Math.random() < .3) g.steer(0, true); return 'play'; }
      if (g.grabbing) { for (let i = 0; i < 3; i++) g.tap(); if (Math.random() < .2) g.steer(0, true); if (g.level >= 4 && s.hp < 60) g.use('frenzy'); if (s.hp < 30) g.use('ink'); return 'play'; }
      const threats = [...g.whales, ...g.creatures.filter(c => c.pred)];
      for (const w of threats) {
        const d = Math.hypot(w.x - s.x, w.y - s.y);
        if (['windup', 'charge', 'lunge'].includes(w.st) && d < w.len * 1.6) {
          const a = Math.atan2(w.y - s.y, w.x - s.x);
          for (const id of g.abilities) g.use(id);
          // Counter when healthy, otherwise dodge sideways.
          g.steer(s.hp > 50 && Math.random() < .5 ? a : a + Math.PI / 2, true); return 'play';
        }
      }
      let tgt = null, bd = Infinity;
      for (const c of g.creatures) if (c.len < s.L * .8) { const d = Math.hypot(c.x - s.x, c.y - s.y); if (d < bd) { bd = d; tgt = c; } }
      const grown = s.L >= g.target;
      for (const m of g.mats) { const d = Math.hypot(m.x - s.x, m.y - s.y); if (grown || d < bd * 2 || !tgt) { bd = d; tgt = m; } }
      if (tgt) g.steer(Math.atan2(tgt.y - s.y, tgt.x - s.x), bd < s.L * 1.2 && s.en > 70 && Math.random() < .3);
      return 'play';
    });
    if (st === 'done' || st === 'dead' || st === 'win') {
      if (st === 'done' || st === 'win') console.log(await page.evaluate(() => `level ${__game.level} reached: size ${__game.sq.L.toFixed(2)} m, strength x${__game.sq.str.toFixed(2)}, wounds ${Math.round(__game.sq.inj * 100)}%, prey wrapped ${window.__held ? 'yes' : 'no'}`));
      if (st === 'done') levelsCleared++;
      if (st === 'dead') deaths++;
      if (st === 'win') { levelsCleared++; break; }
      await page.click('#msgCard .btn');
      if (st === 'done') { await page.waitForTimeout(100); await page.click('#msgCard .btn'); }
      await page.evaluate(() => { __game.spd = 4; });
    }
    await page.waitForTimeout(100);
  }
  const held = await page.evaluate(() => window.__held || 0);
  // Injuries must weaken the squid and show as torn arms.
  const inj = await page.evaluate(() => { const g = __game; if (g.state !== 'play') return null; for (let i = 0; i < 4; i++) g.hurt(25); return { inj: g.sq.inj, cut: Math.max(...g.sq.arms.map(a => a.cut)) }; });
  await browser.close();
  server.close();

  console.log(`levels cleared: ${levelsCleared}, deaths: ${deaths}`);
  if (errors.length) { console.error('Page errors:\n' + errors.join('\n')); process.exit(1); }
  if (!held) { console.error('Prey was never wrapped before being eaten'); process.exit(1); }
  if (inj && !(inj.inj > 0 && inj.cut > 0)) { console.error('Damage did not injure the squid'); process.exit(1); }
  if (!levelsCleared) { console.error('Bot did not clear the first level'); process.exit(1); }
  console.log('OK');
})().catch(e => { console.error(e); process.exit(1); });
