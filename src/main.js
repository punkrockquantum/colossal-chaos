// Colossal Chaos: game loop, rules, input and HUD.
import * as THREE from 'three';
import { LV, MAT, CEPH, rnd, ri, pick, clamp, lerp, damp, TAU } from './data.js';
import { World, ARENA } from './world.js';
import { Player } from './player.js';
import { Fauna } from './fauna.js';
import { Land, LAND_L, BAR_Z, HALF_W, groundAt } from './land.js';
import { Post } from './post.js';
import { SPECIES } from './creatures.js';
import { initAudio, setSong, setDanger, setMotion, sfxs, toggleMusic, toggleSound, audio } from './audio.js';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ---------- save ---------- */
const SKEY = 'colossal-chaos-3d';
const save = { invY: 1, bright: 1, reached: 0, won: 0, ceph: 0, quality: matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4 ? 1 : 2 };
try { Object.assign(save, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) {}
const persist = () => { try { localStorage.setItem(SKEY, JSON.stringify(save)); } catch (e) {} };
const cephOpen = i => i === 0 || (i < 5 ? save.reached >= i : save.won > 0);
const startL = i => (i === 0 ? 0.3 : LV[i - 1].target * 1.02);

/* ---------- renderer, scene, systems ---------- */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.01, 1500);
scene.add(camera);
const world = new World(renderer, scene), land = new Land(scene, renderer), fauna = new Fauna(scene), player = new Player(scene, camera), post = new Post(renderer, scene, camera);

/* ---------- particles: blood and ink ---------- */
class FX {
  constructor(n = 900, additive = false) {
    this.n = n; this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.size = new Float32Array(n); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.grow = new Float32Array(n); this.i = 0;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.drift = new Float32Array(n * 3);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uScale: { value: 500 } },
      vertexShader: 'attribute vec4 color; attribute float size; uniform float uScale; varying vec4 vC; void main(){ vC = color; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = clamp(size*uScale/max(-mv.z,0.01), 0.0, 512.0); }',
      fragmentShader: 'varying vec4 vC; void main(){ vec2 d = gl_PointCoord-0.5; float r = length(d); if (r>0.5) discard; float a = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(vC.rgb, vC.a*a); }' });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; scene.add(this.points);
  }
  burst(p, count, color, speed, size, life, grow = 0.5, drift = null) {
    const c = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      const i = this.i = (this.i + 1) % this.n, d = V().randomDirection().multiplyScalar(speed * rnd(0.2, 1));
      this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([d.x, d.y, d.z], i * 3); this.col.set([c.r, c.g, c.b, 0.9], i * 4);
      this.size[i] = size * rnd(0.6, 1.4); this.life[i] = this.max[i] = life * rnd(0.7, 1.3); this.grow[i] = grow; this.drift.set(drift ? [drift.x, drift.y, drift.z] : [0, 0, 0], i * 3);
    }
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.col[i * 4 + 3] = 0; continue; }
      this.life[i] -= dt; const k = Math.exp(-1.6 * dt);
      for (let j = 0; j < 3; j++) { this.vel[i * 3 + j] *= k; this.pos[i * 3 + j] += (this.vel[i * 3 + j] + this.drift[i * 3 + j]) * dt; }
      this.size[i] *= 1 + this.grow[i] * dt; this.col[i * 4 + 3] = 0.85 * clamp(this.life[i] / this.max[i], 0, 1);
    }
    const g = this.points.geometry; g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = g.attributes.size.needsUpdate = true;
    this.mat.uniforms.uScale.value = renderer.domElement.height * 0.5 / Math.tan(camera.fov * Math.PI / 360);
  }
}
const fx = new FX(1400), glow = new FX(500, true);
world.fx = fx;

/* ---------- game state ---------- */
const G = window.G = {
  state: 'menu', lvI: 0, lv: LV[0], ceph: CEPH[save.ceph] || CEPH[0], L: 0.3, hp: 100, en: 100, water: 100, mats: 0, lvT: 0, heat: 0, danger: 0,
  inkT: 0, hurt: 0, shake: 0, jetT: 0, thr: 0.4, predT: 25, whaleT: 60, boatT: 20, spawnT: 0, grip: null, hold: null, strike: null, hook: null, drunk: 0, sip: null,
  tyaw: 0, tpitch: 0, t: 0, bigToast: false, matToast: false,
};
const isLand = () => !!G.lv.land;
const st = () => G.ceph.st;
// Difficulty climbs level by level: the abyss is forgiving, the kelp forest is not.
const CURVE = { k: [0.45, 0.6, 0.75, 0.9, 1.05, 1], grace: [75, 55, 45, 35, 28, 0], ramp: [240, 210, 180, 160, 140, 1], grow: [1.45, 1.3, 1.15, 1.05, 1, 1] };
const diffK = () => CURVE.k[G.lvI];
const reach = () => (isLand() ? LAND_L * 0.75 : G.L * 1.0 * st().reach);

function toast(msg, s = 2.6) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), s * 1000); }

function applyQuality() {
  const pr = Math.min(devicePixelRatio || 1, save.quality > 1 ? 1.25 : 0.9) * dyn.scale;
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); post.setSize(innerWidth, innerHeight, pr);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  post.vol.uniforms.uSteps.value = save.quality > 1 ? 18 : 10;
  renderer.shadowMap.enabled = isLand();
  $('qBtn').textContent = 'Quality: ' + (save.quality > 1 ? 'High' : 'Low');
}
addEventListener('resize', applyQuality);
// Dynamic resolution: watch the frame rate and trade sharpness for smoothness, automatically.
const dyn = { scale: 1, acc: 0, n: 0 };
function governor(rawDt) {
  dyn.acc += rawDt; dyn.n++; if (dyn.acc < 1.5) return;
  const fps = dyn.n / dyn.acc; dyn.acc = 0; dyn.n = 0; let s = dyn.scale;
  if (fps < 42 && s > 0.5) s = Math.max(0.5, s * (fps < 25 ? 0.75 : 0.87)); else if (fps > 57 && s < 1) s = Math.min(1, s * 1.08);
  if (s !== dyn.scale) { dyn.scale = s; applyQuality(); }
}

/* ---------- levels ---------- */
function buildLevel(i) {
  G.lvI = i; G.lv = LV[i].land ? LV[i] : { ...LV[i], vis: LV[i].vis * G.ceph.st.eye }; const lv = G.lv;
  fx.burst(V(), 0, 0, 0, 0, 0);
  if (lv.land) {
    world.clear(); land.build(save.quality); fauna.reset(lv, world);
    player.L = LAND_L; player.eyeH = 0.9; player.mode = 'walk';
    player.pos.set(0, groundAt(0, 2) + player.eyeH, 2); G.tyaw = player.yaw = 0; G.tpitch = player.pitch = -0.32;
    post.vol.enabled = false; post.bloom.strength = 0.45; post.bloom.threshold = 0.9; renderer.toneMappingExposure = 0.95;
    post.g.uWarp.value = 0; post.g.uAber.value = 0.004; post.g.uVig.value = 0.8; camera.fov = 70; camera.far = 900;
  } else {
    land.clear(); world.build(lv, save.quality); fauna.reset(lv, world);
    player.L = G.L; player.mode = 'swim';
    const y0 = lv.floor != null ? world.floorAt(0, 0) + Math.max(2, G.L * 2) : 0;
    player.pos.set(0, lv.surface != null ? Math.min(y0, lv.surface - 6) : y0, 0); G.tyaw = player.yaw = 0; G.tpitch = player.pitch = -0.05;
    post.vol.enabled = true; const u = post.vol.uniforms;
    u.uSun.value = lv.shafts; u.uSunDir.value.copy(world.sunDir); u.uSunCol.value.copy(world.lightCol).multiplyScalar(1.6 + lv.sun);
    u.uSigma.value = 1.55 / lv.vis * 0.55; u.uMaxD.value = lv.vis * 1.3; u.uLamp.value = lv.sun < 0.3 ? 1.6 * G.ceph.lamp : 0; u.uLampCol.value.set(G.ceph.glow);
    post.bloom.strength = lv.sun < 0.3 ? 0.6 : 0.4; post.bloom.threshold = lv.sun < 0.3 ? 0.8 : 0.95; post.bloom.radius = 0.45;
    renderer.toneMappingExposure = lv.sun < 0.3 ? 1.0 : 1.05;
    post.g.uWarp.value = 1; post.g.uAber.value = 0.012; post.g.uVig.value = 1.05; camera.fov = 72; camera.far = lv.vis * 4;
  }
  post.setGrade(lv.grade); if (!lv.land) post.g.uSat.value *= lv.sun < 0.3 ? 0.55 : 0.8; camera.updateProjectionMatrix();
  player.setCeph(G.ceph); applyQuality();
  queueMicrotask(applyBright);
  player.view = save.view || 'chase'; $('viewBtn').textContent = player.view === 'chase' ? 'Eyes' : 'Body'; player.floorFn = lv.land ? groundAt : (x, z) => world.floorAt(x, z);
  G.ready = false; const done = () => { G.ready = true; const b = document.querySelector('#msgCard .btn'); if (b && b.dataset.wait) { b.disabled = false; b.textContent = b.dataset.wait; } $('loading').classList.add('done'); };
  (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve()).then(done, done);
}
function startLevel(i, keepL) {
  if (!keepL) G.L = startL(i);
  Object.assign(G, { hp: 100, en: 100, water: 100, mats: 0, lvT: 0, heat: 0, danger: 0, inkT: 0, hurt: 0, shake: 0, jetT: 0, predT: CURVE.grace[i] || 25, tutT: 0, tut: 0, spawnT: 0, grip: null, hold: null, strike: null, hook: null, drunk: 0, sip: null, bigToast: false, matToast: false, boatT: 15 });
  G.whaleT = G.lv.whale ? rnd(G.lv.whale[1], G.lv.whale[2]) * 1.6 : 1e9;
  player.strike = player.hold = player.grip = player.battle = null; player.bk = 0; player.camYaw = undefined; $('battle').classList.remove('on'); setSpeed(G.spd ?? 1);
  buildLevel(i);
  G.whaleT = LV[i].whale ? rnd(LV[i].whale[1], LV[i].whale[2]) * 1.6 : 1e9;
  if (!isLand()) for (let k = 0; k < 24; k++) spawnPrey(rnd(1.5 + G.L * 2, G.lv.vis * 0.45));
  setSong(i, isLand());
  save.reached = Math.max(save.reached, i); persist();
  const lv = G.lv;
  showCard(`<p class="k">Level ${i + 1} of ${LV.length} · ${lv.depth}</p><h2>${lv.name}</h2>` + (lv.land
    ? `<p>Your kelp walkers grip the sand. Out of the water your body slumps to about ${LAND_L} m and dries fast.</p><ul><li><b>Goal</b> Crawl up the beach to the tiki bar and drink 3 piña coladas</li><li><b>Stay wet</b> Dip into tide pools before your moisture runs out</li><li><b>Fishermen</b> A red ring marks where a cast will land. Don't be in it. Jet into a fisherman to knock him flat</li><li><b>Eat</b> Tap crabs, hot dogs and fries to heal</li></ul>`
    : `<ul><li><b>Grow to ${fmtL(lv.target)}</b> by eating creatures smaller than you (tap them)</li><li><b>Gather ${lv.need} ${MAT[lv.mat].pl.toLowerCase()}</b>: follow the gold markers</li><li><b>Suit part:</b> ${lv.part}. ${lv.partD}</li><li><b>Tip</b> ${TIPS[i]}</li></ul>`), [['Begin', () => { hideCard(); G.state = 'play'; }]]);
  G.state = 'card';
}
const TIPS = [
  'It is pitch black down here. Your light organs show what is right in front of you; lanternfish give themselves away by their own glow.',
  'Sleeper sharks are slow but huge. Stay quiet and slow and most never notice you.',
  'Sunlight starts to reach you. Prey sees you sooner too: creep up on them.',
  'Open water, nowhere to hide. Ink, then go quiet, to shake a hunter off.',
  'A fish dangling still on a line is bait. Look up: if you can see the line, leave it alone.',
];
function levelDone() {
  sfxs.level(); const lv = G.lv;
  if (lv.land) return win();
  save.reached = Math.max(save.reached, G.lvI + 1); persist();
  showCard(`<p class="k">${lv.name} cleared</p><h2>${lv.part} crafted</h2><p>${lv.partD}</p><p>You are ${fmtL(G.L)} long. ${LV[G.lvI + 1].miles ? `${LV[G.lvI + 1].miles.toLocaleString()} miles to California.` : 'California is right above you.'}</p>`,
    [[`Rise to ${LV[G.lvI + 1].name}`, () => { hideCard(); startLevel(G.lvI + 1, true); }]]);
  G.state = 'card';
}
function win() {
  save.won = (save.won || 0) + 1; persist(); G.state = 'card';
  showCard(`<p class="k">Santa Monica, California</p><h2>Three piña coladas</h2><p>From a 30 cm hatchling 3,000 m down to the bar at the end of the beach. The bartender doesn't even blink.</p><p><b>Unlocked:</b> every cephalopod, including the blue-ringed octopus.</p>`, [['Play again', () => { hideCard(); menu(); }]]);
}
function die(why) {
  if (G.state !== 'play') return;
  G.state = 'dead'; sfxs.die(); G.grip = G.hook = G.hold = G.strike = null; player.grip = player.hold = player.strike = player.battle = null; $('battle').classList.remove('on');
  setTimeout(() => showCard(`<p class="k">${G.lv.name}</p><h2>${why}</h2><p>You reached ${fmtL(G.L)}.</p>`, [['Try again', () => { hideCard(); startLevel(G.lvI, false); }], ['Menu', () => { hideCard(); menu(); }]]), 1400);
}
const fmtL = L => (L < 1 ? Math.round(L * 100) + ' cm' : L.toFixed(L < 10 ? 1 : 0) + ' m');

/* ---------- cards & menu ---------- */
function showCard(html, buttons) {
  const c = $('msgCard'); c.innerHTML = html;
  buttons.forEach(([label, fn], i) => { const b = document.createElement('button'); b.className = 'btn' + (i ? ' alt' : ''); b.type = 'button'; b.textContent = label;
    if (!i && G.ready === false && /Begin|Rise/.test(label)) { b.disabled = true; b.dataset.wait = label; b.textContent = 'Loading…'; } b.onclick = () => { initAudio(); fn(); }; c.appendChild(b); });
  $('msg').classList.add('on'); showHud(false);
}
function hideCard() { $('msg').classList.remove('on'); showHud(true); }
function showHud(on) { for (const id of ['hud', 'ctrl', 'reticle']) $(id).style.display = on ? 'block' : 'none'; $('marks').style.display = on ? 'block' : 'none'; if (!on) { $('tgt').style.display = 'none'; $('struggle').style.display = 'none'; } }
let pickLv = 0;
function menu() {
  G.state = 'menu'; $('title').classList.add('on'); showHud(false);
  const sp = $('species'); sp.innerHTML = '';
  CEPH.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'sp' + (save.ceph === i ? ' on' : ''); b.disabled = !cephOpen(i);
    b.innerHTML = `<b>${c.name}</b>${cephOpen(i) ? c.play.split('.')[0] : i < 5 ? 'Reach ' + LV[i].name : 'Finish the game'}`; b.onclick = () => { save.ceph = i; G.ceph = CEPH[i]; persist(); menu(); }; sp.appendChild(b); });
  const lvs = $('levels'); lvs.innerHTML = ''; pickLv = Math.min(pickLv, save.reached);
  if (save.reached > 0) LV.forEach((l, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'lv' + (pickLv === i ? ' on' : ''); b.disabled = i > save.reached; b.textContent = `${i + 1}. ${l.name}`; b.onclick = () => { pickLv = i; menu(); }; lvs.appendChild(b); });
  $('startBtn').textContent = pickLv ? `Start at ${LV[pickLv].name}` : 'Dive in';
  if (!menu.built || G.lvI !== 0 || isLand()) { G.L = 0.6; buildLevel(0); menu.built = true; }
}
$('startBtn').onclick = () => { initAudio(); $('title').classList.remove('on'); G.ceph = CEPH[save.ceph]; startLevel(pickLv); };
const BRIGHT = [['Dark', 1.2, 4], ['Normal', 1.9, 16], ['Bright', 2.6, 36]];
function applyBright() {
  const b = BRIGHT[save.bright ?? 1], lv = G.lv, deep = lv && !lv.land && lv.sun < 0.3;
  $('bBtn').textContent = 'Brightness: ' + b[0]; if (!lv) return;
  const h = world.lights && world.lights[0]; if (h && !lv.land) { h.userData.base ??= h.intensity; h.intensity = h.userData.base * (deep ? b[2] : Math.sqrt(b[1])); }
  renderer.toneMappingExposure = (lv.land ? 0.95 : deep ? 1.15 : 1.05) * (lv.land ? 1 : deep ? b[1] : Math.sqrt(b[1]));
  post.vol.uniforms.uLamp.value = deep ? 1.6 * G.ceph.lamp / (b[1] * b[1]) : 0;
  if (player.mat) player.mat.userData.u.uRim.value = lv.land ? 0 : (deep ? 0.12 : 0.04) * (save.bright ?? 1) * (player.view === 'chase' ? 1 : 0.4);
}
$('bBtn').onclick = () => { save.bright = ((save.bright ?? 1) + 1) % 3; persist(); applyBright(); };
$('qBtn').onclick = () => { save.quality = save.quality > 1 ? 1 : 2; persist(); applyQuality(); menu.built = false; menu(); };
$('music').onclick = () => { initAudio(); $('music').textContent = toggleMusic() ? 'Music on' : 'Music off'; };
$('sound').onclick = () => { initAudio(); $('sound').textContent = toggleSound() ? 'Sound on' : 'Sound off'; };
$('music').textContent = audio.music ? 'Music on' : 'Music off'; $('sound').textContent = audio.on ? 'Sound on' : 'Sound off';
const invLabel = () => 'Invert Y axis: ' + (save.invY ? 'On' : 'Off');
$('pauseBtn').onclick = () => { if (G.state !== 'play') return; G.state = 'pause'; showCard('<h2>Paused</h2><div class="opts settings"><button id="invBtn" type="button">' + invLabel() + '</button><button id="bBtn2" type="button">' + $('bBtn').textContent + '</button></div>', [['Resume', () => { hideCard(); G.state = 'play'; }], ['Restart level', () => { hideCard(); startLevel(G.lvI, false); }], ['Menu', () => { hideCard(); menu(); }]]); };
document.addEventListener('click', e => {
  if (e.target.id === 'invBtn') { save.invY = save.invY ? 0 : 1; persist(); e.target.textContent = invLabel(); sfxs.click && sfxs.click(); }
  if (e.target.id === 'bBtn2') { $('bBtn').onclick(); e.target.textContent = $('bBtn').textContent; }
});

/* ---------- actions ---------- */
function jet() {
  if (G.state !== 'play') return;
  if (G.grip) return dodge(); if (G.hook) return thrash();
  const cost = 24; if (G.en < cost || G.jetT > 0) return;
  G.en -= cost; G.jetT = isLand() ? 0.5 : 0.6; G.heat = Math.min(1.5, G.heat + 0.35); sfxs.jet();
}
function ink() {
  if (G.state !== 'play' || isLand() || G.en < 30 || G.inkT > 0) return;
  G.en -= 30; G.inkT = 5; G.heat *= 0.35; sfxs.ink();
  fx.burst(V().copy(player.pos).addScaledVector(player.fwd, -G.L * 0.3), 90, 0x0c0705, G.L * 1.2, G.L * 0.5, 6, 0.6);
  for (const a of fauna.agents) if (a.state === 'hunt') { a.state = 'leave'; a.t = 0; }
  toast('Ink! Now go quiet.');
}
function hooks() {
  const g = G.grip; if (!g) return thrash(); if (g.cdH > 0) return;
  const a = g.a, k = (a.id === 'whale' ? 0.7 : a.sp.squid ? 1 : 1.2) * (G.ceph.id === 'colossal' ? 1.3 : 1) * clamp(Math.pow(G.L / a.len, 0.25), 0.6, 1.4);
  hitFoe(7 * st().str * k, 'hooks'); g.cdH = 0.5; sfxs.strike();
}
function crush() {
  const g = G.grip; if (!g) return; if (g.cdC > 0) return;
  const a = g.a, k = clamp(Math.sqrt(G.L / a.len), 0.3, 1.6) * (a.id === 'whale' ? 0.6 : 1);
  hitFoe(17 * st().str * k, 'crush'); if (!G.grip) return; g.cdC = 1.6; sfxs.thrash(); G.shake = Math.min(1.6, G.shake + 0.8);
  if (g.wind > 0 && a.len < G.L * 1.6) { g.wind = 0; g.next = 2; call(`You crush it mid-lunge!`); } else g.next += 0.6;
  player.grip.r = a.len * 0.1;
}
function dodge() {
  const g = G.grip; if (!g) return; if (G.en < 12) return call('Too tired to dodge'); G.en -= 12; sfxs.jet();
  if (g.wind > 0) { g.dodged = true; call('Dodged!'); } G.shake = Math.min(1.5, G.shake + 0.3);
}
function hitFoe(d, kind) {
  const g = G.grip, a = g.a; g.fhp -= d;
  fx.burst(a.pos, kind === 'crush' ? 16 : 8, world.depthM > 30 ? 0x0a2a14 : 0x5a0808, Math.max(a.len * 0.15, G.L * 0.2), G.L * 0.1, 3);
  if (G.lv.bio > 0) glow.burst(a.pos, 4, 0x103870, a.len * 0.6, a.len * 0.05, 1.2, 0);
  if (g.fhp <= 0) endGrapple(true);
}
function call(t) { $('btCall').textContent = t; $('btCall').className = ''; void $('btCall').offsetWidth; $('btCall').className = 'big'; }
function thrash() {
  const g = G.grip || G.hook; if (!g) return;
  const foeLen = g.a ? g.a.len : 1.8;
  g.p += clamp(8 * st().str * Math.sqrt(G.L / foeLen), 2.5, 14); G.shake = Math.min(1.5, G.shake + 0.4); sfxs.thrash();
  if (g.a && !isLand() && G.lv.bio > 0) glow.burst(g.a.pos, 4, 0x103870, g.a.len * 0.8, g.a.len * 0.05, 1.2, 0);
  if (g.a && !isLand()) fx.burst(g.a.pos, 2, G.lv.floor != null && world.depthM > 30 ? 0x0a2a14 : 0x5a0808, G.L * 0.2, G.L * 0.08, 2);
}
function screenRay(x, y) { return V().set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize(); }
// Tap to go: tap a creature, a material or open water and the squid turns and swims there itself.
// If it's already within reach, the tap strikes it.
function tapGo(x, y) {
  if (G.state !== 'play') return;
  if (G.grip) return hooks(); if (G.hook) return thrash();
  const dir = screenRay(x, y), o = camera.position; let tgt = null;
  if (!isLand()) {
    for (const it of world.items) if (!it.taken && !it.carry) { const v = V().subVectors(it.pos, o), d = v.length(); if (v.dot(dir) / d > 0.97) { tgt = { item: it }; break; } }
    if (!tgt) { const a = fauna.pick(o, dir, G.lv.vis * 2); if (a) tgt = { a }; }
  } else { const f = land.pickFood(o, dir, 40); if (f) tgt = { food: f }; }
  const obj = tgt && (tgt.a || tgt.item || tgt.food), pos = obj ? obj.pos : V().copy(o).addScaledVector(dir, isLand() ? 12 : G.lv.vis * 0.4);
  if (obj && pos.distanceTo(player.pos) < reach() + (tgt.a ? tgt.a.len * 0.5 : 0.3)) { G.goal = null; return tapAt(x, y); }
  G.goal = { ...tgt, pt: pos.clone() }; if (G.thr < 0.4) setSpeed(1);
  if (obj) toast(tgt.a ? `Chasing the ${tgt.a.sp.n}` : tgt.item ? `Heading for the ${MAT[G.lv.mat].n.toLowerCase()}` : 'Going for it', 1.2);
}
function goalPos() {
  const g = G.goal; if (!g) return null;
  if (g.a) { if (g.a.held || !fauna.agents.includes(g.a)) return (G.goal = null); return g.a.pos; }
  if (g.item) { if (g.item.taken || g.item.carry) return (G.goal = null); return g.item.pos; }
  if (g.food) { if (g.food.held || !land.food.includes(g.food)) return (G.goal = null); return g.food.pos; }
  if (g.pt.distanceTo(player.pos) < Math.max(G.L, 1)) return (G.goal = null); return g.pt;
}
function tapAt(x, y) {
  if (G.state !== 'play') return;
  if (G.grip) return hooks(); if (G.hook) return thrash();
  if (G.hold || G.strike || G.sip) return;
  const dir = screenRay(x, y), o = camera.position, R = reach() + o.distanceTo(player.pos);
  if (isLand()) {
    const gl = land.pickGlass(o, dir, R); if (gl && Math.abs(player.pos.z - BAR_Z) < 4) { G.sip = { g: gl, t: 0 }; sfxs.slurp(); return; }
    const f = land.pickFood(o, dir, R); if (f) { G.strike = { pt: f.pos.clone().add(V(0, f.len * 0.3, 0)), e: 0, food: f }; sfxs.strike(); return; }
    G.strike = { pt: V().copy(o).addScaledVector(dir, R), e: 0 }; sfxs.strike(); return;
  }
  // materials first: they are what you came for
  for (const it of world.items) { if (it.taken) continue; const v = V().subVectors(it.pos, o), d = v.length(); if (d < R * 1.5 + it.r && v.dot(dir) / d > 0.93) { G.strike = { pt: it.pos.clone(), e: 0, item: it }; sfxs.strike(); return; } }
  const a = fauna.pick(o, dir, R);
  G.strike = { pt: a ? a.pos.clone() : V().copy(o).addScaledVector(dir, R), e: 0, a }; sfxs.strike();
}
// Best thing to grab in front of you: materials first, then food, then foes. Generous cone.
function bestTarget(range = 1) {
  const o = player.pos, f = V().set(0, 0, -1).applyQuaternion(camera.quaternion), R = reach() * range;
  if (isLand()) {
    if (Math.abs(player.pos.z - BAR_Z) < 4) { const gl = land.glasses.find(g => !g.done); if (gl) return { glass: gl, pos: gl.obj.getWorldPosition(V()), d: 1, inR: true }; }
    let best = null, bs = 1e9; for (const fd of land.food) { if (fd.held) continue; const v = V().subVectors(fd.pos, o), d = v.length(), c = v.dot(f) / d; if (d < R + 0.6 && c > 0.72) { const s = (1 - c) * 3 + d / R; if (s < bs) { bs = s; best = fd; } } }
    return best && { food: best, pos: best.pos, d: best.pos.distanceTo(o), inR: best.pos.distanceTo(o) < reach() + 0.6 };
  }
  for (const it of world.items) { if (it.taken || it.carry) continue; const v = V().subVectors(it.pos, o), d = v.length(); if (d < R * 1.6 + it.r && v.dot(f) / d > 0.78) return { item: it, pos: it.pos, d, inR: d < reach() * 1.6 + it.r }; }
  let best = null, bs = 1e9;
  for (const a of fauna.agents) {
    if (a.held) continue; const v = V().subVectors(a.pos, o), d = v.length(), c = v.dot(f) / d; if (d > R + a.len * 0.5 || c < 0.8) continue;
    const s = (1 - c) * 4 + d / R + (edible(a) || a.state === 'bait' ? 0 : 0.6); if (s < bs) { bs = s; best = a; }
  }
  return best && { a: best, pos: best.pos, d: best.pos.distanceTo(o), inR: best.pos.distanceTo(o) < reach() + best.len * 0.5 };
}
// The nearest thing worth fighting: a hunter closing in, or something too big to eat right ahead.
function threat() {
  if (G.state !== 'play' || isLand()) return null;
  let best = null, bd = 1e9;
  for (const a of fauna.agents) {
    if (a.held || a.state === 'bait' || a.boat) continue; const d = a.pos.distanceTo(player.pos);
    const hunting = a.pred && (a.state === 'hunt' || a.state === 'circle') && d < G.lv.vis * 0.9, close = !edible(a) && d < reach() * 1.6 + a.len * 0.5;
    if ((hunting || close) && d < bd) { bd = d; best = a; }
  }
  return best;
}
function attack() {
  if (G.state !== 'play') return; if (G.grip) return hooks(); if (G.hook) return thrash(); if (G.hold || G.strike || G.sip) return;
  const a = G.foe || threat(); if (!a) return;
  if (a.pos.distanceTo(player.pos) < reach() + a.len * 0.5) { G.goal = null; G.strike = { pt: a.pos.clone(), e: 0, a }; sfxs.strike(); }
  else { G.goal = { a, pt: a.pos.clone() }; setSpeed(2); toast(`Charging the ${a.sp.n}`, 1.2); }
}
function grab() {
  if (G.state !== 'play') return; if (G.grip) return hooks(); if (G.hook) return thrash(); if (G.hold || G.strike || G.sip) return;
  const t = bestTarget(1);
  if (!t || !t.inR) { const far = bestTarget(3.5); toast(far ? 'Get closer' : 'Nothing in reach', 0.9); G.strike = { pt: V().copy(player.pos).addScaledVector(player.fwd, reach()), e: 0 }; sfxs.strike(); return; }
  if (t.glass) { G.sip = { g: t.glass, t: 0 }; sfxs.slurp(); return; }
  G.strike = { pt: t.pos.clone(), e: 0, a: t.a, item: t.item, food: t.food }; sfxs.strike();
}
// Collecting a material: your arms bring it in front of your eyes, it glows, then it's stowed.
function carryItem(it) { it.carry = true; G.hold = { item: it, t: 0, dur: 1.4 }; player.hold = { pt: it.obj.position, r: Math.max(it.r, 0.05) * 1.5 }; sfxs.grab(); }
function stowItem(it) {
  const lv = G.lv; world.take(it); G.mats++; sfxs.collect();
  popup(`<b>${MAT[lv.mat].n}</b>${G.mats} of ${lv.need}${G.mats >= lv.need ? ' · ' + lv.part + ' ready' : ''}`);
  glow.burst(it.obj.position, 16, new THREE.Color(MAT[lv.mat].c).multiplyScalar(0.35), Math.max(it.r, 0.1) * 3, Math.max(it.r, 0.05) * 0.4, 1.2, 0);
  if (G.mats >= lv.need && G.L < lv.target && !G.matToast) { G.matToast = true; toast(`All ${MAT[lv.mat].pl.toLowerCase()} found. Now grow to ${fmtL(lv.target)}.`, 3.5); }
}
function popup(html) { const p = $('popup'); p.innerHTML = html; p.classList.remove('on'); void p.offsetWidth; p.classList.add('on'); }
function edible(a) { return !a.pred && !a.sp.fight && a.len <= G.L * 0.85; }
function bitten(a, k) {
  if (G.state !== 'play') return;
  const dmg = clamp(14 * Math.pow(a.len / player.L, 0.6), 5, 38) * k * diffK() / st().armor;
  G.hp -= dmg; G.hurt = 1; G.shake = 1.2; G.heat = Math.min(1.5, G.heat + 0.3); sfxs.hurt();
  fx.burst(V().copy(player.pos).addScaledVector(player.fwd, G.L * 0.3), 30, world.depthM > 30 ? 0x0a2a14 : 0x6a0a0a, G.L * 0.6, G.L * 0.15, 3);
  if (G.hp <= 0) die(`Eaten by a ${a.sp.n}`); else if (dmg > 12) toast(`A ${a.sp.n} bites you!`);
}
function startGrapple(a, mine) {
  if (G.grip || G.hook || G.state !== 'play') return;
  // Battle mode: the camera cuts to the two of you, and it's hooks and crushing against teeth.
  const ratio = a.len / G.L, fmax = clamp(55 * Math.sqrt(ratio), 30, 260);
  G.grip = { a, p: 50, t: 0, fhp: fmax, fmax, next: mine ? 2.2 : 1.2, wind: 0, cdH: 0, cdC: 0, mine };
  a.held = true; G.hold = null; G.goal = null; G.strike = null; player.strike = null; player.hold = null;
  player.grip = { pt: a.pos, r: a.len * 0.18 }; G.heat = Math.min(1.5, G.heat + 0.4); sfxs.roar(); G.shake = 1.4;
  $('btName').textContent = a.sp.n.charAt(0).toUpperCase() + a.sp.n.slice(1);
  $('btCall').textContent = mine ? `You seize the ${a.sp.n}!` : `The ${a.sp.n} attacks!`; $('btCall').className = 'big';
  $('battle').classList.add('on');
  const FACT = { whale: 'Sperm whales hunt colossal squid. Many carry round scars from squid suckers and hooks.', sleeper: 'Sleeper sharks eat colossal squid: their beaks turn up in the sharks\' stomachs.', giantsquid: 'Squid against squid: whoever grips first usually wins.' };
  if (FACT[a.id] && !G['fact' + a.id]) { G['fact' + a.id] = 1; toast(FACT[a.id], 4.5); }
  if (a.id === 'whale') sfxs.click();
}
function endGrapple(won, escaped) {
  const g = G.grip, a = g.a; G.grip = null; player.grip = null; a.held = false; $('battle').classList.remove('on', 'warn'); player.battle = null;
  if (escaped) { a.state = 'leave'; a.t = 0; return; }
  if (won) {
    if (a.len <= G.L * 2.6) { G.hold = { a, t: 0, dur: 1.5 + a.len / G.L, big: true }; a.held = true; player.hold = { pt: a.pos, r: a.len * 0.2 }; toast(`You crush the ${a.sp.n}. Feast!`); }
    else { a.state = 'flee'; a.t = 0; a.patience = 0; G.hp = Math.min(100, G.hp + 15); grow(Math.min(a.len, G.L) * 0.6); toast(`The ${a.sp.n} flees, scarred by your hooks!`, 3); }
  } else { a.state = 'circle'; a.t = 0; }
}
function hookOnBait(a) {
  G.hook = { kind: 'boat', a, p: 35, t: 0 }; a.hooked = true; a.held = true; sfxs.reel();
  $('stTitle').textContent = 'HOOKED! THRASH TO TEAR FREE'; toast('It was bait on a fishing line!');
}
function landHooked(fi) {
  if (G.hook || G.grip) return; G.hook = { kind: 'land', fi, p: 35, t: 0 }; fi.hooked = true; sfxs.reel();
  $('stTitle').textContent = 'HOOKED BY A FISHERMAN! THRASH'; toast('Hooked!');
}
function landHit(dmg, msg) { G.hp -= dmg / st().armor; G.hurt = 1; G.shake = 1; sfxs.hurt(); toast(msg); if (G.hp <= 0) die('Netted on the beach'); }
function grow(len, val = 1) {
  const lv = G.lv, g = 0.3 * CURVE.grow[G.lvI] * Math.pow(Math.min(len / G.L, 1), 0.7) * val * (G.L > lv.target ? 0.3 : 1);
  G.L = Math.min(G.L * (1 + g), lv.target * 1.8); player.L = G.L; G.hp = Math.min(100, G.hp + 6 + 20 * g);
  if (!G.bigToast && G.L >= lv.target) { G.bigToast = true; toast(G.mats >= lv.need ? 'Big enough. Everything is ready.' : `Big enough! Now find the ${MAT[lv.mat].pl.toLowerCase()}.`); }
}
function toggleView() { player.view = player.view === 'chase' ? 'fp' : 'chase'; save.view = player.view; persist(); $('viewBtn').textContent = player.view === 'chase' ? 'Eyes' : 'Body'; applyBright(); }
const SPEEDS = [['Sneak', 0.12], ['Swim', 0.45], ['Sprint', 0.9]];
function setSpeed(i) { G.spd = i; G.thr = SPEEDS[i][1]; $('spdBtn').textContent = SPEEDS[i][0]; }
const game = { get wary() { return 0.55 + 0.45 * diffK(); }, bitten, startGrapple, get inkT() { return G.inkT; }, get state() { return G.state; }, get grip() { return G.grip || G.hook; }, landHooked, landHit };

/* ---------- spawning ---------- */
function spawnPrey(near) {
  const lv = G.lv, L = G.L, ws = lv.prey.map(([id, w]) => { const sp = SPECIES[id], m = (sp.len[0] + sp.len[1]) / 2, r = Math.log(m / L) - Math.log(0.3); return w * (0.12 + Math.exp(-(r * r) / 0.9)); });
  let tot = ws.reduce((a, b) => a + b, 0), r = Math.random() * tot, k = 0; while ((r -= ws[k]) > 0 && k < ws.length - 1) k++;
  fauna.spawnGroup(player, lv.prey[k][0], near);
}
function upkeep(dt) {
  const lv = G.lv;
  G.spawnT -= dt;
  if (G.spawnT <= 0) {
    G.spawnT = 0.2; const prey = fauna.agents.filter(a => !a.pred && !a.boat), food = prey.filter(edible).length;
    const near = prey.filter(a => edible(a) && a.pos.distanceTo(player.pos) < lv.vis * 0.6).length;
    if (prey.length < 130 || food < 50 || near < 28) spawnPrey(near < 28 ? rnd(G.L * 2 + 1.5, lv.vis * 0.4) : undefined);
  }
  G.danger = clamp((G.lvT - CURVE.grace[G.lvI] - 20) / CURVE.ramp[G.lvI], 0, 1.5);
  G.predT -= dt * (0.5 + 2.4 * G.heat) * (1 + 1.2 * G.danger) * diffK();
  const hunters = fauna.agents.filter(a => a.pred && a.state === 'hunt').length, cap = 1 + (G.lvI >= 2 && G.danger > 0.9 ? 1 : 0);
  if (G.predT <= 0) { G.predT = rnd(14, 22); if (hunters < cap) { const a = fauna.spawnPredator(player, pick(lv.pred)); if (a && a.len > G.L) toast(`Something big is coming: a ${a.sp.n}.`); } }
  G.whaleT -= dt * (1 + G.danger);
  if (G.whaleT <= 0) { G.whaleT = rnd(lv.whale[1], lv.whale[2]) * 1.5; const w = fauna.spawnPredator(player, 'whale', lv.vis * 1.1); if (w) { sfxs.click(); if (G.L < 1.2) { w.state = 'leave'; toast('Clicking in the dark: a sperm whale passes, too big to care about you.'); } else toast('Sperm whale clicks. It hunts squid like you.'); } }
  if (lv.kelp) { G.boatT -= dt; if (G.boatT <= 0 && fauna.boats.length < 2) { G.boatT = rnd(35, 55); fauna.spawnBoat(player); } }
}

/* ---------- per-frame game update ---------- */
function update(dt) {
  G.lvT += dt; G.t += dt; if (G.lvT < 0.1) G.goal = null;
  if (G.lvI === 0 && !save.tut) { // first dive: a few tips, once
    const TUT = [[1, 'Hold your finger where you want to go and the squid swims there. Tap a fish to chase it.'], [8, 'Follow the green Food marker. Food in reach is eaten automatically.'], [14, 'When a hunter comes, ATTACK appears. Fight it, or Jet and Ink to escape.'], [20, 'Gold markers lead to the pearls. Red markers are hunters.'], [27, 'Sneak to stay quiet. Jet and Ink get you out of trouble.']];
    G.tutT += dt; if (G.tut < TUT.length && G.tutT > TUT[G.tut][0]) { toast(TUT[G.tut][1], 5); G.tut++; if (G.tut === TUT.length) { save.tut = 1; persist(); } }
  }
  const s = st(), lv = G.lv, land_ = isLand();
  // look: big bodies turn slowly
  const turnK = (land_ ? 9 : 10 / (1 + G.L * 0.12)) * s.turn;
  G.tpitch = clamp(G.tpitch, -1.35, 1.35);
  const pyaw = player.yaw; player.yaw = damp(player.yaw, G.tyaw, turnK, dt); player.pitch = damp(player.pitch, G.tpitch, turnK, dt);
  player.roll = damp(player.roll, clamp((player.yaw - pyaw) / dt * -0.08, -0.25, 0.25), 4, dt);
  keyLook(dt);
  G.en = Math.min(100, G.en + dt * (12 + (4 - Math.min(G.lvI, 4)) * 2)); G.jetT -= dt; G.inkT -= dt; G.hurt = Math.max(0, G.hurt - dt * 1.3); G.shake = Math.max(0, G.shake - dt * 2.5);
  const fwd = player.look();
  if (land_) updateLand(dt, fwd); else updateSea(dt, fwd);
  // strike: tentacles shoot out, then resolve
  if (G.strike) {
    const k = G.strike; k.e = Math.min(1, k.e + dt / 0.16); if (k.a) k.pt.copy(k.a.pos);
    player.strike = { pt: k.pt, e: k.e };
    if (k.e >= 1 && !k.done) {
      k.done = true; const R = reach() * 1.25;
      if (k.item && !k.item.taken) carryItem(k.item);
      else if (k.food) { G.hold = { food: k.food, t: 0, dur: 0.8 }; k.food.held = true; player.hold = { pt: k.food.pos, r: 0.2 }; sfxs.grab(); }
      else if (k.a && k.a.pos.distanceTo(player.pos) < R) {
        if (k.a.state === 'bait') hookOnBait(k.a);
        else if (edible(k.a)) { G.hold = { a: k.a, t: 0, dur: 0.5 + 2.2 * (k.a.len / G.L) / s.eat }; k.a.held = true; player.hold = { pt: k.a.pos, r: k.a.len * 0.18 }; sfxs.grab(); }
        else startGrapple(k.a, true);
      }
    }
    if (k.done) { k.back = (k.back || 0) + dt; player.strike.e = Math.max(0, 1 - k.back / 0.25); if (k.back > 0.25) { G.strike = null; player.strike = null; } }
  }
  // eating what you hold
  if (G.hold) {
    const h = G.hold, hp = V().set(0, -0.08 * player.L, -0.5 * player.L - (h.a ? h.a.len * 0.35 : h.item ? h.item.r * 2 : 0.2)).applyMatrix4(player.basis);
    if (h.item) { const o = h.item.obj; o.position.lerp(hp, 1 - Math.exp(-6 * dt)); o.rotation.y += dt * 4; o.scale.setScalar(1 + 0.15 * Math.sin(G.t * 10)); }
    if (h.a) { h.a.pos.lerp(hp, 1 - Math.exp(-8 * dt)); h.a.dir.copy(fwd).negate().applyAxisAngle(V(0, 1, 0), Math.sin(G.t * 9) * 0.4); }
    if (h.food) h.food.pos.lerp(hp, 1 - Math.exp(-8 * dt));
    h.t += dt;
    if (h.t >= h.dur) {
      sfxs.eat();
      if (h.a) { if (G.lv.bio > 0) glow.burst(h.a.pos, 10, 0x184a90, h.a.len * 0.6, h.a.len * 0.06, 1.5, 0); grow(h.a.len, h.big ? 1.2 : 1); fx.burst(h.a.pos, 10, world.depthM > 30 ? 0x0a2a14 : 0x5a0a0a, G.L * 0.15, h.a.len * 0.2, 2); fauna.remove(h.a); }
      if (h.item) stowItem(h.item);
      if (h.food) { G.hp = Math.min(100, G.hp + 8 * h.food.f.val); G.water = Math.min(100, G.water + (h.food.kind === 'crab' ? 12 : 4)); land.food.splice(land.food.indexOf(h.food), 1); }
      G.hold = null; player.hold = null;
    }
  }
  // grapple
  if (G.grip) {
    const g = G.grip, a = g.a; g.t += dt; g.cdH -= dt; g.cdC -= dt;
    const pt = V().copy(player.pos).addScaledVector(fwd, a.len * 0.45 + G.L * 0.5).addScaledVector(V(0, 1, 0), -G.L * 0.05);
    player.battle = { foe: a.pos, len: a.len };
    a.pos.lerp(pt, 1 - Math.exp(-5 * dt)); a.dir.copy(fwd).negate().applyAxisAngle(V(0, 1, 0), Math.sin(G.t * 7) * 0.6).normalize(); a.beat = 3;
    player.grip.pt = a.pos;
    const venom = G.ceph.venom ? Math.max(0.3, 1 - g.t / 10) : 1; G.shake = Math.max(G.shake, 0.2);
    player.grip.r = damp(player.grip.r, a.len * 0.18, 3, dt);
    // the foe's attacks: a wind-up you can dodge, then the bite
    if (g.wind > 0) { g.wind -= dt; if (g.wind <= 0) { if (g.dodged) call('It misses!'); else { bitten(a, (a.id === 'whale' ? 0.75 : 0.6) * venom); call(a.id === 'whale' ? 'The whale crunches down!' : `The ${a.sp.n} bites!`); } g.dodged = false; g.next = rnd(2.2, 3.2) / Math.sqrt(diffK()); } }
    else if ((g.next -= dt) <= 0) { g.wind = a.id === 'whale' ? 1.1 : 0.85; call(a.id === 'whale' ? 'Its jaw opens: DODGE!' : 'It lunges: DODGE!'); }
    $('btMe').style.width = clamp(G.hp, 0, 100) + '%'; $('btFoe').style.width = clamp(g.fhp / g.fmax * 100, 0, 100) + '%';
    $('bHook').classList.toggle('cd', g.cdH > 0); $('bCrush').classList.toggle('cd', g.cdC > 0); $('battle').classList.toggle('warn', g.wind > 0);
    if (G.hp <= 0) { G.grip = null; player.grip = null; player.battle = null; a.held = false; $('battle').classList.remove('on'); die(`Killed fighting a ${a.sp.n}`); }
  }
  // hooked
  if (G.hook) {
    const h = G.hook; h.t += dt; h.p -= dt * 9;
    if (h.kind === 'boat') {
      const up = V().copy(h.a.tip).setY(lv.surface).sub(player.pos).normalize(); player.pos.addScaledVector(up, dt * (0.8 + G.L * 0.15));
      h.a.pos.copy(player.pos).addScaledVector(fwd, G.L * 0.25); if (Math.random() < dt * 3) sfxs.reel();
      if (h.p >= 100) { G.hook = null; fauna.remove(h.a); G.heat = 1.5; toast('Torn free! But all that thrashing carried. Hunters are coming.', 3.5); for (let i = 0; i < 2; i++) { const p = fauna.spawnPredator(player, pick(lv.pred), lv.vis * 0.7); if (p) p.patience = 50; } }
      else if (player.pos.y >= lv.surface - G.L * 0.6) { G.hook = null; die('Hauled aboard a fishing boat'); }
    } else {
      const fp = h.fi.g.position, to = V(fp.x - player.pos.x, 0, fp.z - player.pos.z), d = to.length(); player.pos.addScaledVector(to.normalize(), dt * 1.2);
      if (h.p >= 100) { G.hook = null; h.fi.hooked = false; h.fi.state = 'idle'; h.fi.cd = 7; G.heat = 1.5; land.addFood('bucket', fp.x + rnd(-1, 1), fp.z + 1); toast('Free! He dropped his bait bucket.'); }
      else if (d < 1.1) { G.hook = null; die('Reeled in by a fisherman'); }
    }
    h.p = Math.max(h.p, -1); if (G.hook && h.p <= 0) h.p = 0;
  }
  // noise and danger
  const n = (0.06 + 0.55 * G.thr * G.thr + (G.jetT > 0 ? 1 : 0) + (G.grip || G.hook ? 0.5 : 0)) * s.noise * (0.85 + 0.08 * Math.log2(G.L / 0.3 + 1));
  G.heat = damp(G.heat, Math.min(1.5, n), G.heat < n ? 1.5 : 0.25, dt);
  setDanger(clamp(fauna.agents.filter(a => a.state === 'hunt').length * 0.4 + G.danger * 0.3, 0, 1));
  if (G.hp <= 0 && G.state === 'play') die('You bled out');
  // level goals
  if (!land_ && G.state === 'play' && G.mats >= lv.need && G.L >= lv.target && !G.grip && !G.hook) levelDone();
}
function updateSea(dt, fwd) {
  const s = st(), lv = G.lv, L = G.L;
  player.L = L; player.cruise = (L * (0.5 + 2.2 * G.thr) + 0.25) * s.speed * (G.goal ? 1.35 : 1);
  let v = G.grip || G.hook ? 0 : player.cruise; if (G.jetT > 0 && !G.grip) v = L * 4.2 * s.dash;
  player.mode = G.jetT > 0 ? 'jet' : 'swim';
  player.vel.lerp(V().copy(fwd).multiplyScalar(v), 1 - Math.exp(-(G.jetT > 0 ? 5 : 2) * dt));
  player.pos.addScaledVector(player.vel, dt);
  if (world.floorY != null) { const fy = world.floorAt(player.pos.x, player.pos.z) + L * 0.18 + 0.05; if (player.pos.y < fy) { player.pos.y = fy; player.vel.y = Math.max(0, player.vel.y); } }
  if (lv.surface != null && player.pos.y > lv.surface - L * 0.3 && !G.hook) { player.pos.y = lv.surface - L * 0.3; player.vel.y = Math.min(0, player.vel.y); }
  const r = Math.hypot(player.pos.x, player.pos.z); if (r > ARENA) { player.pos.x *= ARENA / r; player.pos.z *= ARENA / r; if (!upkeep.wall) { upkeep.wall = 1; toast('A strong current pushes you back.'); } } else upkeep.wall = 0;
  if (lv.floor == null) player.pos.y = clamp(player.pos.y, -70, lv.surface ?? 70);
  if (world.floorY != null) { const h = player.pos.y - world.floorAt(player.pos.x, player.pos.z), sp = player.vel.length() / L; if (h < L * 0.8 && sp > 1.2 && Math.random() < dt * 12) fx.burst(V().set(player.pos.x, world.floorAt(player.pos.x, player.pos.z) + 0.05, player.pos.z).addScaledVector(player.fwd, L * 0.4), 4, world.depthM > 400 ? 0x1c1a17 : 0x8a8270, L * 0.5, L * 0.12, 4, 0.8); }
  upkeep(dt);
  fauna.update(dt, G.t, player, clamp(G.heat, 0, 1.5), game);
  // touch to pick up materials too
  if (!G.hold && !G.strike) for (const it of world.items) if (!it.taken && !it.carry && it.pos.distanceTo(player.pos) < L * 0.35 + it.r) { carryItem(it); break; }
  setMotion(player.vel.length() / Math.max(L, 0.3));
  if (fauna.agents.some(a => a.id === 'whale' && a.pos.distanceTo(player.pos) < lv.vis * 1.5) && Math.random() < dt * 0.5) sfxs.click();
}
function updateLand(dt, fwd) {
  const s = st(); player.L = LAND_L;
  const flat = V(fwd.x, 0, fwd.z).normalize(); let v = G.hook || G.sip ? 0 : (0.4 + 1.5 * G.thr) * s.speed; if (G.jetT > 0 && !G.hook) v = 5.5;
  player.cruise = v; player.vel.lerp(flat.multiplyScalar(v), 1 - Math.exp(-4 * dt)); player.pos.addScaledVector(player.vel, dt);
  player.pos.x = clamp(player.pos.x, -HALF_W, HALF_W); player.pos.z = clamp(player.pos.z, BAR_Z + 2.2, 14);
  const wet = land.inWater(player.pos), gy = groundAt(player.pos.x, player.pos.z);
  player.pos.y = damp(player.pos.y, Math.max(gy, wet ? -0.35 : gy) + player.eyeH * (wet ? 0.55 : 1), 10, dt);
  player.walk += dt * (0.5 + player.vel.length() * 2.5); player.mode = 'walk';
  G.water = clamp(G.water + (wet ? 35 : -(1.1 + 1.4 * G.thr)) * dt, 0, 100);
  if (wet && !updateLand.wasWet) { sfxs.surf(); toast('Ahh, wet again.', 1.2); } updateLand.wasWet = wet;
  if (G.water <= 0) { G.hp -= dt * 7; if (G.hp <= 0) die('Dried out on the sand'); }
  land.update(dt, G.t, game, player);
  // lunge into a fisherman: knock him flat
  if (G.jetT > 0) for (const fi of land.fishers) if (fi.down <= 0 && Math.hypot(fi.g.position.x - player.pos.x, fi.g.position.z - player.pos.z) < 1.6) { fi.down = 6; fi.state = 'idle'; if (fi.ring) { land.group.remove(fi.ring); fi.ring = null; } land.addFood('bucket', fi.g.position.x + 0.8, fi.g.position.z + 0.6); toast('Knocked flat! He dropped his bait bucket.'); }
  if (G.sip) { G.sip.t += dt; if (G.sip.t > 1.6) { G.sip.g.done = true; G.sip.g.obj.visible = false; G.sip = null; G.drunk++; sfxs.level(); toast(`Piña colada ${G.drunk}/3`); if (G.drunk >= 3) { G.state = 'card'; setTimeout(win, 800); } } }
  if (Math.random() < dt * 0.15) sfxs.gull(); if (Math.random() < dt * 0.08) sfxs.surf();
}

/* ---------- input ----------
   Touch: drag anywhere to look and steer (you swim where you look); tap to strike what you tapped.
   Mouse: drag anywhere to look, click to strike. Buttons: Grab, Jet, Ink, speed. */
const pts = new Map(); let lastInput = 0;
canvas.addEventListener('pointerdown', e => {
  initAudio(); try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  lastInput = performance.now();
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false });
});
canvas.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 9) p.moved = true;
  if (p.moved && (G.state === 'menu' || (G.state === 'play' && player.view !== 'chase'))) { const k = 0.005 * (camera.fov / 72); G.tyaw -= dx * k; G.tpitch += (save.invY && G.state === 'play' ? 1 : -1) * dy * k; lastInput = performance.now(); }
});
const up = e => {
  const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (!p || p.moved || performance.now() - p.t > 350) return;
  tapGo(e.clientX, e.clientY);
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
for (const [id, fn] of [['bHook', hooks], ['bCrush', crush], ['bDodge', dodge], ['bInk', () => { if (!G.grip) return; if (G.en < 30 || G.inkT > 0) return call('No ink left yet'); const a = G.grip.a; endGrapple(false, true); ink(); G.jetT = 0.6; toast(`You ink the ${a.sp.n} and escape!`); }], ['viewBtn', toggleView], ['grabBtn', grab], ['atkBtn', attack], ['jetBtn', jet], ['inkBtn', ink], ['spdBtn', () => setSpeed((G.spd + 1) % 3)]]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); initAudio(); fn(); });
const keys = {};
addEventListener('keydown', e => {
  if (keys[e.code]) return; keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); grab(); }
  if (e.code === 'KeyF') attack();
  if (G.grip && e.code === 'KeyC') crush(); if (G.grip && e.code === 'KeyQ') $('bInk').dispatchEvent(new Event('pointerdown'));
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') jet();
  if (e.code === 'KeyE' || e.code === 'KeyQ') ink();
  if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') setSpeed(+e.code.slice(-1) - 1);
  if (e.code === 'KeyV') toggleView();
  if (e.code === 'Escape') $('pauseBtn').onclick();
});
addEventListener('keyup', e => { keys[e.code] = false; });
// Steering: keys turn at a steady rate; letting go levels you out and gently helps aim.
// Chase view, touch or mouse: hold a finger where you want to go, measured from the squid on screen.
// The squid turns and swims that way; further from the squid is faster.
function steerTouch(dt) {
  let p = null; for (const q of pts.values()) if (q.moved || performance.now() - q.t > 220) { p = q; break; }
  if (!p || player.view !== 'chase' || G.state !== 'play' || G.grip || G.hook) { if (G.steering) { G.steering = false; setSpeed(G.spd); } return false; }
  const sp = V().copy(player.pos).project(camera), sx = (sp.x + 1) / 2 * innerWidth, sy = (1 - sp.y) / 2 * innerHeight;
  const ox = p.x - sx, oy = p.y - sy, m = Math.hypot(ox, oy), R = Math.min(innerWidth, innerHeight) * 0.3;
  G.goal = null; lastInput = performance.now(); G.steering = true;
  if (m < 18) { G.thr = 0.05; return true; }
  const r = V(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize(), f = V(0, 0, -1).applyQuaternion(camera.quaternion).setY(0).normalize();
  const d = r.multiplyScalar(ox).addScaledVector(f, -oy), ty = Math.atan2(-d.x, -d.z);
  let dy = ty - G.tyaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); G.tyaw += dy;
  G.thr = 0.15 + 0.8 * clamp(m / R, 0, 1);
  // depth looks after itself: tilt toward food or materials in the direction you're heading
  let tp = isLand() ? -0.32 : 0;
  if (!isLand()) { let best = null, bd = 1e9; const hd = V(-Math.sin(ty), 0, -Math.cos(ty));
    for (const it of world.items) if (!it.taken && !it.carry) { const v = V().subVectors(it.pos, player.pos), dd = v.length(); if (dd < G.lv.vis && V(v.x, 0, v.z).normalize().dot(hd) > 0.8 && dd < bd) { bd = dd; best = it.pos; } }
    if (!best) for (const a of fauna.agents) if (!a.held && edible(a) && a.state !== 'bait') { const v = V().subVectors(a.pos, player.pos), dd = v.length(); if (dd < G.lv.vis * 0.6 && V(v.x, 0, v.z).normalize().dot(hd) > 0.85 && dd < bd) { bd = dd; best = a.pos; } }
    if (best) tp = clamp(Math.asin(clamp((best.y - player.pos.y) / Math.max(bd, 1e-3), -1, 1)), -1.1, 1.1);
  }
  G.tpitch += (tp - G.tpitch) * Math.min(1, dt * 2.5);
  return true;
}
function keyLook(dt) {
  const steering = steerTouch(dt);
  { const dy = Math.atan2(Math.sin(player.yaw - (player.camYaw ?? player.yaw)), Math.cos(player.yaw - (player.camYaw ?? player.yaw))); player.camYaw = (player.camYaw ?? player.yaw) + dy * Math.min(1, dt * (steering ? 0.7 : G.grip ? 0 : 2.2)); }
  if (steering) return;
  let sx = 0, sy = 0;
  if (keys.ArrowLeft || keys.KeyA) sx -= 1; if (keys.ArrowRight || keys.KeyD) sx += 1;
  if (keys.ArrowUp || keys.KeyW) sy -= 1; if (keys.ArrowDown || keys.KeyS) sy += 1;
  const busy = sx || sy || pts.size; if (busy) lastInput = performance.now();
  const rate = (isLand() ? 1.9 : 1.7 / (1 + G.L * 0.05)) * st().turn;
  G.tyaw -= sx * Math.abs(sx) ** 0.5 * rate * dt; G.tpitch -= (save.invY ? -1 : 1) * sy * Math.abs(sy) ** 0.5 * rate * 0.8 * dt;
  if (busy) G.goal = null;
  // auto-eat: anything edible in reach gets caught without pressing Grab
  G.autoT = (G.autoT || 0) - dt;
  if (G.state === 'play' && G.autoT <= 0 && !G.hold && !G.strike && !G.sip && !G.grip && !G.hook) {
    const t = bestTarget(1); if (t && t.inR && (t.item || t.food || t.glass || (t.a && edible(t.a) && t.a.state !== 'bait'))) { grab(); G.autoT = 0.4; }
    else if (!isLand()) { // anything edible close by, in front or to the side
      let best = null, bd = 1e9; const f = player.fwd;
      for (const a of fauna.agents) { if (a.held || a.state === 'bait' || !edible(a)) continue; const v = V().subVectors(a.pos, player.pos), d = v.length(); if (d < reach() * 0.9 + a.len * 0.5 && v.dot(f) > -0.2 * d && d < bd) { bd = d; best = a; } }
      if (best) { G.strike = { pt: best.pos.clone(), e: 0, a: best }; sfxs.strike(); G.autoT = 0.4; }
    }
  }
  if (G.goal && G.goal.a && !edible(G.goal.a) && !G.strike && !G.hold && G.goal.a.pos.distanceTo(player.pos) < reach() + G.goal.a.len * 0.5) { const a = G.goal.a; G.goal = null; G.strike = { pt: a.pos.clone(), e: 0, a }; sfxs.strike(); }
  const gp = G.state === 'play' && !G.grip && !G.hook && goalPos();
  if (gp) {
    const d = V().subVectors(gp, player.pos).normalize(), ty = Math.atan2(-d.x, -d.z), tp = isLand() ? -0.32 : Math.asin(clamp(d.y, -1, 1));
    let dy = ty - G.tyaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); G.tyaw += clamp(dy, -2, 2) * Math.min(1, dt * 3); G.tpitch += (tp - G.tpitch) * Math.min(1, dt * 3);
    return;
  }
  const idle = (performance.now() - lastInput) / 1000;
  if (G.state === 'play' && !G.grip && !G.hook && idle > 0.4) {
    const t = bestTarget(3); // aim assist: drift toward food or the material you need
    if (t && (t.item || t.food || t.glass || (t.a && (edible(t.a) || t.a.state === 'bait')))) {
      const d = V().subVectors(t.pos, player.pos).normalize(), ty = Math.atan2(-d.x, -d.z), tp = Math.asin(clamp(d.y, -1, 1));
      let dy = ty - G.tyaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); G.tyaw += clamp(dy, -1, 1) * Math.min(1, dt * 1.2); G.tpitch += (tp - G.tpitch) * Math.min(1, dt * 1.2);
    } else if (idle > 1.2) G.tpitch = damp(G.tpitch, isLand() ? -0.32 : 0, 0.6, dt);
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') $('pauseBtn').onclick(); });

/* ---------- HUD ---------- */
const mkPool = [];
function marker(i) { let m = mkPool[i]; if (!m) { m = document.createElement('div'); m.className = 'mk'; $('marks').appendChild(m); mkPool[i] = m; } m.style.display = 'block'; return m; }
function place(m, p, label, cls) {
  const v = p.clone().project(camera), behind = v.z > 1, W = innerWidth, H = innerHeight;
  let x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
  const off = behind || x < 20 || x > W - 20 || y < 120 || y > H - 90;
  if (off) {
    const c = V().subVectors(p, camera.position).applyQuaternion(camera.quaternion.clone().invert());
    let ax = c.x, ay = -c.y; if (behind && Math.abs(ax) < 1e-3) ax = 1e-3; const a = Math.atan2(ay, ax), cx = W / 2, cy = H / 2, rx = W / 2 - 40, ry = H / 2 - 110;
    const t = Math.min(Math.abs(rx / Math.cos(a)), Math.abs(ry / Math.sin(a))); x = cx + Math.cos(a) * t; y = cy + Math.sin(a) * t;
    m.style.setProperty('--r', (a * 180 / Math.PI + 90) + 'deg');
  }
  m.className = 'mk' + (off ? ' edge' : '') + (cls ? ' ' + cls : ''); m.style.left = x + 'px'; m.style.top = y + 'px'; m.textContent = label;
}
let hudT = 0;
function hud(dt) {
  const lv = G.lv, land_ = isLand();
  $('lvl').innerHTML = `${lv.name}<small>${lv.depth} · ${G.ceph.name}</small>`;
  $('hpb').style.width = clamp(G.hp, 0, 100) + '%'; $('enb').style.width = clamp(G.en, 0, 100) + '%';
  $('wtw').style.display = land_ ? 'block' : 'none'; $('wtb').style.width = G.water + '%';
  $('gSize').textContent = land_ ? `Piña coladas ${G.drunk}/3` : `Size ${fmtL(G.L)} / ${fmtL(lv.target)}`; $('gSize').classList.toggle('ok', land_ ? G.drunk >= 3 : G.L >= lv.target);
  $('gMat').textContent = land_ ? `Bar ${Math.max(0, Math.round(player.pos.z - BAR_Z))} m` : `${MAT[lv.mat].pl} ${G.mats}/${lv.need}`; $('gMat').classList.toggle('ok', !land_ && G.mats >= lv.need);
  $('nzb').style.width = clamp(G.heat / 1.2, 0, 1) * 100 + '%'; $('dgb').style.width = clamp(G.danger / 1.2, 0, 1) * 100 + '%';
  $('inkBtn').style.display = land_ ? 'none' : 'block'; $('jetBtn').textContent = land_ ? 'Lunge' : 'Jet';
  const g = G.hook; $('struggle').style.display = g ? 'block' : 'none'; $('ctrl').classList.toggle('battle', !!G.grip); document.body.classList.toggle('battle', !!G.grip); if (g) $('stb').style.width = clamp(g.p, 0, 100) + '%';
  // what is in the reticle (the same target Grab will take)
  let label = '', cls = '';
  if (!g) {
    const tg = bestTarget(3.5);
    if (tg) {
      if (tg.a) { const a = tg.a, tag = a.state === 'bait' ? 'Edible' : a.pred ? (a.len > G.L * 2.2 ? 'Hunter · too big, flee' : 'Hunter · wrestle it') : edible(a) ? 'Edible' : 'Too big · wrestle it'; label = `<b>${a.sp.n}</b>${fmtL(a.len)} · ${tag}`; cls = edible(a) || a.state === 'bait' ? 'on' : 'foe'; }
      else if (tg.item) { label = `<b>${MAT[tg.item.kind].n}</b>Grab it`; cls = 'on'; }
      else if (tg.food) { label = `<b>${tg.food.f.n}</b>Tasty`; cls = 'on'; }
      else if (tg.glass) { label = '<b>Piña colada</b>Grab to drink'; cls = 'on'; }
      if (!tg.inR) { label += ' · get closer'; cls = ''; }
    }
  }
  $('tgt').innerHTML = label; $('tgt').style.display = label ? 'block' : 'none'; $('reticle').className = cls;
  // Attack only appears when there is something to fight
  const foe = g ? null : threat(); G.foe = foe;
  $('atkBtn').style.display = g || foe ? 'block' : 'none'; $('atkBtn').textContent = g ? 'Thrash' : 'Attack';
  $('grabBtn').className = g ? 'foe' : cls === 'on' ? 'ready' : ''; $('grabBtn').textContent = g ? 'Thrash' : 'Grab';
  // markers: nearest materials (or the bar) and hunters you cannot see
  let mi = 0;
  if (land_) place(marker(mi++), V(0, groundAt(0, BAR_Z) + 2.5, BAR_Z), `Bar ${Math.round(player.pos.z - BAR_Z)} m`);
  else {
    const near = world.items.filter(it => !it.taken).map(it => [it, it.pos.distanceTo(player.pos)]).sort((a, b) => a[1] - b[1]).slice(0, 2);
    for (const [it, d] of near) place(marker(mi++), it.pos, `${MAT[it.kind].n} ${Math.round(d)} m`);
    { let fb = null, fd = 1e9; for (const a of fauna.agents) if (!a.pred && !a.held && edible(a)) { const d = a.pos.distanceTo(player.pos); if (d < fd) { fd = d; fb = a; } }
      if (fb && fd > reach() * 1.5) place(marker(mi++), fb.pos, `Food ${Math.round(fd)} m`, 'food'); }
    for (const a of fauna.agents) if (a.pred && a.state === 'hunt' && mi < 6) { const d = a.pos.distanceTo(player.pos); if (d < G.lv.vis * 2.6) place(marker(mi++), a.pos, `${a.sp.n} ${Math.round(d)} m`, 'threat'); }
  }
  for (let i = mi; i < mkPool.length; i++) mkPool[i].style.display = 'none';
}

/* ---------- loop ---------- */
let last = performance.now(), t = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (G.state === 'play' || G.state === 'menu') governor(Math.min(0.25, (now - last) / 1000));
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  if (G.state === 'play') { update(dt); hudT -= dt; if (hudT <= 0) { hudT = 0.05; hud(dt); } }
  else if (G.state === 'menu') { G.tyaw += dt * 0.05; player.yaw = damp(player.yaw, G.tyaw, 3, dt); player.pitch = damp(player.pitch, G.tpitch, 3, dt); player.look(); player.pos.addScaledVector(player.fwd, dt * 0.15); fauna.update(dt, t, player, 0.1, { ...game, get state() { return 'menu'; } }); if (Math.random() < dt) upkeepMenu(); }
  else if (G.state === 'dead') { G.hurt = Math.min(1, G.hurt + dt); }
  player.setCamera(G.shake, isLand());
  player.updateArms(dt, t, isLand() ? null : world);
  if (!isLand()) { world.update(dt, t, camera, player.vel.length() / Math.max(G.L, 0.3) * 0.6 + (G.jetT > 0 ? 1 : 0), G.L); const u = post.vol.uniforms; u.uLampDir.value.set(0, -0.1, -1).applyQuaternion(player.quat).normalize(); u.uLampRange.value = 4 + G.L * 3; if (G.lv.surface == null) u.uSurf.value = player.pos.y + 25; else u.uSurf.value = G.lv.surface; }
  const lv = G.lv, deep = !lv.land && lv.sun < 0.3;
  player.lamp.intensity = deep ? 7 * (1 + G.L * 2) * G.ceph.lamp / BRIGHT[save.bright ?? 1][1] : 0; player.lamp.distance = (lv.vis || 30) * 1.3; player.fill.intensity = (deep ? (player.view === 'chase' ? 0.09 : 0.03) : 0.008) / BRIGHT[save.bright ?? 1][1] * Math.max(player.L, 0.3) ** 2 * 10;
  fx.update(dt); glow.update(dt);
  world.lamp = deep && G.ceph.lamp > 0 ? { dir: post.vol.uniforms.uLampDir.value, col: new THREE.Color(G.ceph.glow).multiplyScalar(1.4), r: 3 + G.L * 2.5 } : null;
  const gu = post.g; gu.uHurt.value = G.hurt; gu.uInk.value = clamp((G.inkT - 3.5) / 1.5, 0, 1) * 0.85; gu.uDry.value = isLand() ? clamp(1 - G.water / 35, 0, 1) : 0;
  gu.uFade.value = G.state === 'dead' ? clamp(gu.uFade.value + dt * 0.6, 0, 0.85) : Math.max(0, gu.uFade.value - dt * 2);
  gu.uFlash.value = G.jetT > 0 ? 0.015 : 0;
  post.render(dt, t);
}
function upkeepMenu() { if (fauna.agents.length < 40) spawnPrey(rnd(3, G.lv.vis * 0.6)); }

/* ---------- boot ---------- */
applyQuality(); menu();
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__game = {
  G, fauna, world, land, player, camera, post, start: (i = 0, c = 0) => { save.ceph = c; G.ceph = CEPH[c]; $('title').classList.remove('on'); startLevel(i); hideCard(); G.state = 'play'; },
  tap: tapAt, jet, ink, levelDone, win: () => { G.lvI = LV.length - 1; G.lv = LV[G.lvI]; levelDone(); }, renderer,
};
