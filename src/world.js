// Colossal Chaos: the underwater world. Light, fog and colour absorption per depth, a seabed with
// PBR sand and rocks, instanced kelp, glass sponges and clams, marine snow and bioluminescent
// plankton, and planar-reflection water (the underside of the sea surface and an abyssal brine pool).
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { sandTex, rockTex, causticTex, waveNormals } from './textures.js';
import { rnd, ri, pick, clamp, TAU, MAT } from './data.js';

function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm2(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); a *= 0.5; f *= 2.03; } return s; }
export const ARENA = 190; // metres from the origin before the current pushes you back

// Light under water loses red first, then green. Softened Beer-Lambert per channel.
export function absorb(depth) { return new THREE.Color(Math.exp(-depth * 0.055), Math.exp(-depth * 0.018), Math.exp(-depth * 0.011)); }

/* ---------- water surface / brine pool shader for Reflector ---------- */
const WaterShader = {
  name: 'PlanarWater',
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    tWave: { value: null }, uTime: { value: 0 }, uSky: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMode: { value: 0 }, uFog: { value: 0.02 }, uFogCol: { value: new THREE.Color() },
    uRadius: { value: 1e9 }, uCenter: { value: new THREE.Vector3() }, uRefl: { value: 1 }, uScale: { value: 1 },
  },
  vertexShader: `
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main(){ vUv = textureMatrix * vec4(position,1.0); vWorld = (modelMatrix*vec4(position,1.0)).xyz;
      gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `
    uniform vec3 color, uSky, uDeep, uSunDir, uFogCol, uCenter; uniform sampler2D tDiffuse, tWave; uniform float uTime, uMode, uFog, uRadius, uRefl, uScale;
    varying vec4 vUv; varying vec3 vWorld;
    #include <logdepthbuf_pars_fragment>
    void main(){
      #include <logdepthbuf_fragment>
      vec2 p = vWorld.xz * uScale;
      vec3 n1 = texture2D(tWave, p*0.045 + vec2(uTime*0.013, uTime*0.008)).xyz*2.0-1.0;
      vec3 n2 = texture2D(tWave, p*0.11 - vec2(uTime*0.021, -uTime*0.017)).xyz*2.0-1.0;
      vec3 n = normalize(vec3((n1.x+n2.x)*0.5, 4.0, (n1.y+n2.y)*0.5));
      vec4 uv = vUv; uv.xy += n.xz * 0.12 * uv.w;
      vec3 refl = texture2DProj(tDiffuse, uv).rgb * color;
      vec3 V = normalize(vWorld - cameraPosition);
      float dist = length(vWorld - cameraPosition);
      vec3 col;
      if (uMode < 0.5) {
        // seen from below: total internal reflection outside Snell's window (48.6 degrees), sky inside it
        float c = abs(V.y) + n.x*0.06 + n.z*0.04;
        float win = smoothstep(0.62, 0.72, c);
        float sun = pow(max(dot(normalize(V + vec3(n.x,0.0,n.z)*0.25), uSunDir), 0.0), 60.0);
        vec3 sky = uSky * (1.2 + 0.8*c) + vec3(1.0,0.95,0.8)*sun*8.0;
        col = mix(refl*uRefl + uDeep*(1.0-uRefl), sky, win);
      } else {
        // seen from above (brine pool, tide pool, sea): Fresnel between transmitted colour and reflection
        float fr = 0.04 + 0.96*pow(1.0 - abs(V.y), 5.0);
        col = mix(uDeep, refl, clamp(fr*uRefl + 0.25, 0.0, 1.0));
        float sun = pow(max(dot(reflect(V, n), uSunDir), 0.0), 300.0);
        col += vec3(1.0,0.95,0.85)*sun*6.0*step(1.5, uMode);
        float edge = length(vWorld.xz - uCenter.xz);
        if (edge > uRadius) discard;
        col += uSky * smoothstep(uRadius*0.85, uRadius, edge) * (0.5 + 0.5*sin(edge*6.0 - uTime*2.0)) * 0.4;
      }
      float f = 1.0 - exp(-pow(dist*uFog, 2.0));
      gl_FragColor = vec4(mix(col, uFogCol, f), 1.0);
    }`,
};
export function makeWater(size, { y, up, mode, res = 512, sky, deep, fog, fogCol, radius, center, refl = 1, segs = 1, circle, scale = 1 }) {
  const geo = circle ? new THREE.CircleGeometry(radius, 48) : new THREE.PlaneGeometry(size, size, segs, segs);
  const r = new Reflector(geo, { textureWidth: res, textureHeight: res, clipBias: 0.003, shader: WaterShader, color: 0xffffff });
  r.rotation.x = up ? -Math.PI / 2 : Math.PI / 2;
  r.position.y = y; if (center) { r.position.x = center.x; r.position.z = center.z; }
  const u = r.material.uniforms;
  u.tWave.value = waveNormals(); u.uMode.value = mode; u.uSky.value.set(sky); u.uDeep.value.set(deep); u.uFog.value = fog; u.uFogCol.value.set(fogCol);
  u.uRadius.value = radius ?? 1e9; if (center) u.uCenter.value.copy(center); u.uRefl.value = refl; u.uScale.value = scale;
  return r;
}

/* ---------- small shader helpers ---------- */
// Caustics: bright animated network projected from above onto any lit surface in shallow water.
function addCaustics(mat, U) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vec4 wpp = vec4(transformed,1.0);
      #ifdef USE_INSTANCING
      wpp = instanceMatrix * wpp;
      #endif
      vWp = (modelMatrix * wpp).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform sampler2D tCaus; uniform float uCaus, uTime; uniform vec3 uCausCol;').replace('#include <opaque_fragment>', `
      float ca = texture2D(tCaus, vWp.xz*0.11 + vec2(uTime*0.02, uTime*0.013)).r * texture2D(tCaus, vWp.xz*0.07 - vec2(uTime*0.017,-uTime*0.01)).r;
      outgoingLight += diffuseColor.rgb * uCausCol * ca * uCaus * 3.0 * clamp(vNormal.y*0.5+0.6, 0.0, 1.0);
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'caus';
}
function swayKelp(mat, U) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uCurrent;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip = instanceMatrix[3].xyz; float hgt = length(instanceMatrix[1].xyz);
      float ph = ip.x*0.13 + ip.z*0.17;
      float s = position.y * position.y;
      transformed.x += (sin(uTime*0.55 + ph + position.y*2.5) * 1.6 + uCurrent*2.5) * s * 20.0 / hgt;
      transformed.z += cos(uTime*0.43 + ph*1.3 + position.y*3.1) * 1.1 * s * 20.0 / hgt;
      transformed.x += sin(uTime*2.1 + position.y*40.0 + ph) * 0.04 * abs(position.x) * 10.0;`);
  };
  mat.customProgramCacheKey = () => 'kelp';
}

/* ---------- geometry builders ---------- */
function kelpGeo() {
  // giant kelp (Macrocystis): a thin stipe to the surface, a gas bladder and a long blade at every node
  const parts = [], stipe = new THREE.CylinderGeometry(0.012, 0.02, 1, 5, 20, true); stipe.translate(0, 0.5, 0); parts.push(stipe);
  const blade = (y, a, len) => {
    const g = new THREE.PlaneGeometry(0.16, len, 1, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = (p.getY(i) / len) + 0.5; p.setX(i, p.getX(i) * (0.4 + Math.sin(t * Math.PI) * 0.9) + Math.sin(t * 14) * 0.015); p.setZ(i, Math.sin(t * 9 + a) * 0.03); }
    g.translate(0, len / 2, 0); g.rotateZ(-0.7 - Math.random() * 0.5); g.rotateY(a); g.scale(1, 1 / 30, 1); g.translate(0, y, 0); return g;
  };
  for (let i = 0; i < 34; i++) { const y = 0.03 + i / 34 * 0.95, a = i * 2.4; parts.push(blade(y, a, 0.7 + Math.random() * 0.5)); const b = new THREE.SphereGeometry(0.025, 5, 4); b.scale(1, 1 / 30 * 1.4, 1); b.translate(Math.cos(a) * 0.02, y, Math.sin(a) * 0.02); parts.push(b); }
  // canopy spread at the surface
  for (let i = 0; i < 12; i++) { const g = new THREE.PlaneGeometry(0.18, 1.4, 1, 4); g.rotateX(-Math.PI / 2); g.translate(0, 0, 0.7); g.rotateY(i * 0.52); g.translate(0, 0.995, 0); parts.push(g); }
  return mergeAll(parts);
}
function mergeAll(parts) {
  const ps = parts.map(g => (g.index ? g.toNonIndexed() : g));
  let n = 0; ps.forEach(g => (n += g.attributes.position.count));
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of ps) { g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
function rockGeo(seed) {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.7 + 0.6 * fbm2(v.x * 1.7 + seed, v.y * 1.7 + v.z * 1.3, 4); v.multiplyScalar(k); v.y *= 0.6; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
// Venus' flower basket glass sponge: a lattice vase of silica, cut out with alphaTest.
function latticeTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#fff'; x.lineWidth = 3;
  for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16, 128); x.stroke(); x.beginPath(); x.moveTo(0, i * 16); x.lineTo(128, i * 16); x.stroke(); }
  x.lineWidth = 1.5; for (let i = -8; i <= 8; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16 + 128, 128); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 3); return t;
}
function spongeGeo() {
  const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector2(0.12 + 0.13 * Math.sin(t * Math.PI * 0.9) + 0.05 * t, t)); }
  return new THREE.LatheGeometry(pts, 20);
}
function clamGeo() {
  // giant vent clam: two ribbed valves, slightly open
  const half = (up) => { const g = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x); p.setY(i, p.getY(i) * 0.35 * (1 + 0.04 * Math.sin(a * 22))); p.setX(i, x * 1.4); }
    if (!up) g.rotateX(Math.PI); g.rotateZ(up ? 0.25 : 0); g.translate(0, up ? 0.06 : 0, 0); return g; };
  return mergeAll([half(true), half(false)]);
}
function hullGeo() {
  // wreck: an open lofted hull with ribs, broken toward the stern
  const parts = [], L = 34;
  const hs = new THREE.CylinderGeometry(1, 1, L, 24, 30, true, Math.PI / 2, Math.PI), p = hs.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / L + 0.5, taper = Math.sin(clamp(y, 0, 1) * Math.PI) ** 0.4; p.setX(i, p.getX(i) * 4.2 * taper); p.setZ(i, p.getZ(i) * 3.4 * taper - 0.6); }
  hs.rotateX(Math.PI / 2); parts.push(hs);
  for (let i = 0; i < 11; i++) { const r = new THREE.TorusGeometry(3.6, 0.12, 4, 16, Math.PI); r.rotateZ(Math.PI); r.scale(1.15, 0.95, 1); r.translate(0, -0.2, -L / 2 + 3 + i * 2.8); parts.push(r); }
  const mast = new THREE.CylinderGeometry(0.25, 0.35, 16, 8); mast.rotateZ(1.1); mast.translate(4, 3, 4); parts.push(mast);
  return mergeAll(parts);
}
function ventGeo() {
  const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(1.6 * (1 - t) ** 1.4 + 0.25 + 0.15 * Math.sin(t * 20), t * 9)); }
  return new THREE.LatheGeometry(pts, 14);
}

/* ---------- particles: marine snow and bioluminescent plankton ---------- */
function particles(n, { color, size, box, opacity, additive, glow }) {
  const pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = rnd(-box, box); pos[i * 3 + 1] = rnd(-box, box); pos[i * 3 + 2] = rnd(-box, box); seed[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: box * 2 }, uSize: { value: size }, uScale: { value: 400 }, uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uGlow: { value: glow ? 1 : 0 }, uAgit: { value: 0 }, uVel: { value: new THREE.Vector3() }, uLampDir: { value: new THREE.Vector3(0, 0, -1) }, uLampCol: { value: new THREE.Color(0) }, uLampR: { value: 6 }, uAmb: { value: 1 } },
    vertexShader: `attribute float aSeed; uniform float uTime, uBox, uSize, uScale, uGlow, uAgit, uLampR, uAmb; uniform vec3 uCam, uVel, uLampDir, uLampCol, uColor; varying float vA; varying float vF; varying vec3 vC;
      void main(){ vec3 p = position; p.y -= uTime*0.03*(0.4+aSeed) * (1.0-uGlow); p.x += sin(uTime*0.21 + aSeed*40.0)*0.3; p.z += cos(uTime*0.17 + aSeed*30.0)*0.3;
        p = uCam + mod(p - uCam + uBox*0.5, uBox) - uBox*0.5;
        vec4 mv = viewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv; float d = max(-mv.z, 0.001);
        float flash = 0.0;
        if (uGlow > 0.5) { float near = length(p - uCam); flash = uAgit * smoothstep(uBox*0.25, 0.0, near) + 0.15*pow(max(sin(uTime*(0.5+aSeed*2.0)+aSeed*60.0),0.0), 30.0); }
        vF = flash;
        vec3 lv = p - uCam; float ld = length(lv); float cone = smoothstep(0.82, 0.97, dot(lv/max(ld,1e-3), uLampDir));
        vC = uColor * uAmb + uLampCol * cone / (1.0 + ld*ld/(uLampR*uLampR)) * (0.6 + 0.4*sin(uTime*3.0 + aSeed*90.0));
        gl_PointSize = clamp(uSize*(0.4+aSeed)*uScale/d * (1.0 + flash*1.5), 1.0, 64.0);
        vA = clamp(1.0 - d/(uBox*0.5), 0.0, 1.0) * smoothstep(0.0, 0.15, d); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity, uGlow; varying float vA; varying float vF; varying vec3 vC;
      void main(){ float r = length(gl_PointCoord-0.5); if (r>0.5) discard; float a = (1.0-r*2.0);
        if (uGlow > 0.5) gl_FragColor = vec4(uColor * (vF*6.0) * a*a, 1.0) * vA;
        else gl_FragColor = vec4(vC, a * vA * uOpacity); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
}

/* ---------- the world ---------- */
export class World {
  constructor(renderer, scene) {
    this.r = renderer; this.scene = scene; this.pmrem = new THREE.PMREMGenerator(renderer);
    this.group = new THREE.Group(); scene.add(this.group); this.U = { uTime: { value: 0 }, uCurrent: { value: 0 }, tCaus: { value: causticTex() }, uCaus: { value: 0 }, uCausCol: { value: new THREE.Color() } };
    this.items = []; this.reflectors = []; this.quality = 1;
  }
  clear() {
    for (const o of [...this.group.children]) { this.group.remove(o); o.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material && !c.material.userData.keep) { (Array.isArray(c.material) ? c.material : [c.material]).forEach(m => m.dispose()); } }); }
    for (const r of this.reflectors) r.dispose(); this.reflectors = []; this.items = [];
    if (this.env) { this.env.dispose(); this.env = null; }
    for (const l of this.lights || []) this.scene.remove(l); this.lights = [];
  }
  floorAt(x, z) { return this.floorY == null ? -1e9 : this.floorY + this.hf(x, z); }
  hf(x, z) { return (fbm2(x * 0.02, z * 0.02, 5) - 0.5) * this.relief + (fbm2(x * 0.15 + 9, z * 0.15, 2) - 0.5) * 0.6; }
  makeEnv(top, bottom, horizon) {
    const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(bottom) }, h: { value: new THREE.Color(horizon) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 a,b,h; varying vec3 vP; void main(){ float y = vP.y; vec3 c = y > 0.0 ? mix(h, a, pow(y, 0.6)) : mix(h, b, pow(-y, 0.5)); gl_FragColor = vec4(c, 1.0); }' });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m));
    this.env = this.pmrem.fromScene(s, 0.02); m.dispose(); return this.env.texture;
  }

  build(lv, quality = 1) {
    this.clear(); this.lv = lv; this.quality = quality; this.smoker = null;
    const sc = this.scene, depthM = parseInt(lv.depth.replace(/[^0-9]/g, '')) || 10;
    this.depthM = depthM;
    const water = new THREE.Color(lv.water);
    sc.background = water.clone(); sc.fog = new THREE.FogExp2(water, 1.55 / lv.vis);
    const light = absorb(depthM), sun = lv.sun;
    this.lightCol = light; this.surface = lv.surface; this.floorY = lv.floor; this.relief = lv.kelp ? 4 : 6;
    sc.environment = this.makeEnv(water.clone().lerp(light, 0.5).multiplyScalar(1 + sun * 3), water.clone().multiplyScalar(0.3), water.clone().multiplyScalar(1.4));
    sc.environmentIntensity = sun < 0.3 ? 0.015 + sun * 0.3 : 0.25 + sun * 0.6;
    const hemi = new THREE.HemisphereLight(light.clone().multiplyScalar(0.6 + sun), water.clone().multiplyScalar(0.4), sun < 0.3 ? 0.004 + sun * 0.4 : 0.05 + sun * 0.9);
    const dir = new THREE.DirectionalLight(light.clone().lerp(new THREE.Color(1, 0.97, 0.9), 0.35), sun * 3.2);
    this.sunDir = new THREE.Vector3(0.25, 1, 0.15).normalize(); dir.position.copy(this.sunDir).multiplyScalar(60);
    if (quality > 1 && sun > 0.5) { dir.castShadow = true; dir.shadow.mapSize.set(2048, 2048); const c = dir.shadow.camera; c.left = c.bottom = -35; c.right = c.top = 35; c.near = 1; c.far = 160; dir.shadow.bias = -0.0005; dir.shadow.normalBias = 0.04; }
    sc.add(hemi, dir, dir.target); this.lights = [hemi, dir, dir.target]; this.dir = dir;
    this.U.uCaus.value = lv.surface != null ? clamp(sun * (1 - depthM / 70), 0, 1) : 0; this.U.uCausCol.value.copy(light);

    const G = this.group, tex = {};
    // seabed
    if (lv.floor != null) {
      const st = sandTex(depthM > 400 ? 'abyss' : 'sea'), seg = quality > 1 ? 220 : 140, size = 520;
      const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, this.hf(p.getX(i), p.getZ(i)));
      if (lv.brine) for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i) - lv.brine.x, p.getZ(i) - lv.brine.z); if (d < lv.brine.r * 1.5) p.setY(i, p.getY(i) - 1.6 * (1 - Math.pow(d / (lv.brine.r * 1.5), 4))); }
      g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * size / 6, uv.getY(i) * size / 6);
      const m = new THREE.MeshStandardMaterial({ ...st, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.2, 1.2), color: depthM > 400 ? 0x9a9690 : 0xffffff });
      addCaustics(m, this.U);
      const mesh = new THREE.Mesh(g, m); mesh.position.y = lv.floor; mesh.receiveShadow = true; G.add(mesh);
      // instanced rocks
      const rt = rockTex(), rm = new THREE.MeshStandardMaterial({ ...rt, roughness: 0.9, color: depthM > 400 ? 0x6a6660 : 0x9a9488 }); addCaustics(rm, this.U);
      const nRocks = lv.kelp ? 90 : 60, rocks = new THREE.InstancedMesh(rockGeo(3.1), rm, nRocks), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3();
      for (let i = 0; i < nRocks; i++) { const x = rnd(-200, 200), z = rnd(-200, 200), s = Math.random() < 0.15 ? rnd(3, 9) : rnd(0.3, 2.2); P.set(x, this.floorAt(x, z) - s * 0.2, z); Q.setFromEuler(new THREE.Euler(rnd(-0.3, 0.3), rnd(0, TAU), rnd(-0.3, 0.3))); S.set(s * rnd(0.8, 1.4), s, s * rnd(0.8, 1.4)); M.compose(P, Q, S); rocks.setMatrixAt(i, M); }
      rocks.castShadow = rocks.receiveShadow = true; G.add(rocks);
    }
    // sea surface seen from below, with planar reflection of everything under it
    if (lv.surface != null) {
      const w = makeWater(700, { y: lv.surface, up: false, mode: 0, res: quality > 1 ? 1024 : 512, sky: light.clone().lerp(new THREE.Color(0xbfe6ff), 0.5).multiplyScalar(2.2), deep: water.clone().multiplyScalar(0.8), fog: 1.55 / lv.vis * 0.55, fogCol: water, refl: 0.85 });
      G.add(w); this.reflectors.push(w); this.surfaceMesh = w;
    }
    // giant kelp forest, instanced: each plant reaches from the seabed to the surface
    if (lv.kelp) {
      const km = new THREE.MeshStandardMaterial({ color: 0x8a6a1e, roughness: 0.55, metalness: 0, side: THREE.DoubleSide, emissive: 0x2a2208, emissiveIntensity: 0.4 });
      swayKelp(km, this.U); km.userData.keep = false;
      const n = quality > 1 ? 600 : 380, kelp = new THREE.InstancedMesh(kelpGeo(), km, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
      this.kelpPts = [];
      for (let i = 0; i < n; i++) {
        let x, z; do { const a = rnd(0, TAU), r = 6 + Math.sqrt(Math.random()) * 150; x = Math.cos(a) * r; z = Math.sin(a) * r; } while (Math.hypot(x, z) < 6);
        if (fbm2(x * 0.03, z * 0.03, 3) < 0.36) { i--; continue; }
        const fy = this.floorAt(x, z), h = lv.surface - fy; P.set(x, fy, z); Q.setFromEuler(new THREE.Euler(0, rnd(0, TAU), 0)); S.set(rnd(1.5, 2.6), h, rnd(1.5, 2.6)); M.compose(P, Q, S); kelp.setMatrixAt(i, M); this.kelpPts.push([x, z]);
      }
      kelp.castShadow = true; kelp.frustumCulled = false; G.add(kelp);
    }
    // marine snow and bioluminescent plankton around the camera
    this.snow = particles(quality > 1 ? 2600 : 1600, { color: light.clone().lerp(new THREE.Color(0xd8d0c0), 0.6), size: 0.03, box: 14, opacity: 0.35 + 0.4 * lv.snow });
    this.snow.material.uniforms.uAmb.value = sun < 0.3 ? 0.04 + sun : 1;
    // fine suspended particulate: a second, denser haze of tiny specks
    this.dust = particles(quality > 1 ? 3000 : 1800, { color: light.clone().lerp(new THREE.Color(0xb8c0c0), 0.5), size: 0.008, box: 6, opacity: 0.5 });
    this.dust.material.uniforms.uAmb.value = sun < 0.3 ? 0.03 : 0.8;
    G.add(this.snow, this.dust);
    this.plankton = lv.bio > 0 ? particles(1400, { color: 0x3aa8ff, size: 0.045, box: 10, opacity: 1, additive: true, glow: true }) : null;
    if (this.plankton) G.add(this.plankton);
    this.buildSet(lv, quality);
    return this;
  }

  // Level-specific set pieces and the collectible material.
  buildSet(lv, quality) {
    const G = this.group, mat = lv.mat, mc = new THREE.Color(MAT[mat].c), count = lv.need + 3;
    const glowMat = (c, i = 4) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.2, metalness: 0.1 });
    const place = (x, z, y) => new THREE.Vector3(x, y ?? this.floorAt(x, z), z);
    const ring = (rMin, rMax) => { const a = rnd(0, TAU), r = rnd(rMin, rMax); return [Math.cos(a) * r, Math.sin(a) * r]; };
    if (mat === 'pearl') {
      // brine pool: a lake of heavy brine on the seabed, mirror-like; vent clams and tubeworms around it
      const bc = new THREE.Vector3(lv.brine.x, 0, lv.brine.z), br = lv.brine.r, fy = this.floorAt(bc.x, bc.z) - 1.2; bc.y = fy;
      const pool = makeWater(0, { y: fy, up: true, mode: 1, circle: true, radius: br, center: bc, res: quality > 1 ? 1024 : 512, sky: 0x3a6a7a, deep: 0x020608, fog: 1.55 / lv.vis, fogCol: lv.water, refl: 1, scale: 3 });
      G.add(pool); this.reflectors.push(pool);
      const vent = new THREE.Mesh(ventGeo(), new THREE.MeshStandardMaterial({ ...rockTex(), color: 0x3a3430, roughness: 0.95 })); vent.position.set(bc.x + 16, this.floorAt(bc.x + 16, bc.z + 4) - 0.5, bc.z + 4); G.add(vent);
      const shim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.2, 10, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x506070, transparent: true, opacity: 0.08, depthWrite: false })); shim.position.copy(vent.position).add(new THREE.Vector3(0, 13, 0)); G.add(shim);
      this.smoker = { pos: vent.position.clone().add(new THREE.Vector3(0, 9, 0)), t: 0 };
      // tubeworm field: instanced white tubes with red plumes (Riftia)
      const tw = new THREE.InstancedMesh(mergeAll([new THREE.CylinderGeometry(0.03, 0.04, 1, 5).translate(0, 0.5, 0), new THREE.SphereGeometry(0.07, 6, 5).translate(0, 1.02, 0)]), new THREE.MeshStandardMaterial({ color: 0xe8e0d4, roughness: 0.6 }), 260);
      const cols = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
      for (let i = 0; i < 260; i++) { const a = rnd(0, TAU), r = rnd(0.5, 5), x = vent.position.x + Math.cos(a) * r, z = vent.position.z + Math.sin(a) * r, h = rnd(0.5, 2); M.compose(place(x, z), Q.setFromEuler(new THREE.Euler(rnd(-0.2, 0.2), 0, rnd(-0.2, 0.2))), S.set(1, h, 1)); tw.setMatrixAt(i, M); tw.setColorAt(i, cols.set(i % 3 ? 0xf0ece4 : 0xd8203a)); }
      G.add(tw);
      // clams: most closed, some open with a glowing pearl
      const clamM = new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.5, metalness: 0 }), cg = clamGeo();
      const nClam = 40, clams = new THREE.InstancedMesh(cg, clamM, nClam);
      for (let i = 0; i < nClam; i++) { const a = rnd(0, TAU), r = rnd(br * 0.9, br * 2.6), x = bc.x + Math.cos(a) * r, z = bc.z + Math.sin(a) * r, s = rnd(0.12, 0.22); M.compose(place(x, z), Q.setFromEuler(new THREE.Euler(0, rnd(0, TAU), 0)), S.set(s, s, s)); clams.setMatrixAt(i, M); }
      G.add(clams);
      for (let i = 0; i < count; i++) { const [x, z] = i < 3 ? [bc.x + Math.cos(i * 2) * br * 1.3, bc.z + Math.sin(i * 2) * br * 1.3] : ring(25, 120); this.addItem(mat, place(x, z).add(new THREE.Vector3(0, 0.08, 0)), 0.05, glowMat(mc, 3), 'clam'); }
    } else if (mat === 'brass') {
      const hull = new THREE.Mesh(hullGeo(), new THREE.MeshStandardMaterial({ ...rockTex(), color: 0x5a3a22, metalness: 0.6, roughness: 0.75 })); const wx = -24, wz = -30;
      hull.position.set(wx, this.floorAt(wx, wz) + 1.2, wz); hull.rotation.set(0.1, 0.6, 0.35); G.add(hull); this.wreck = hull.position;
      const debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.08, 0.25), new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.9 }), 120), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
      for (let i = 0; i < 120; i++) { const [x, z] = ring(2, 30); M.compose(place(wx + x, wz + z), Q.setFromEuler(new THREE.Euler(rnd(-0.2, 0.2), rnd(0, TAU), rnd(-0.2, 0.2))), S.set(rnd(0.5, 3), 1, 1)); debris.setMatrixAt(i, M); }
      G.add(debris);
      const porthole = () => mergeAll([new THREE.TorusGeometry(0.16, 0.04, 8, 20), new THREE.CircleGeometry(0.13, 16)]);
      const brassM = new THREE.MeshStandardMaterial({ color: 0xd8a040, metalness: 1, roughness: 0.3, emissive: 0x6a4010, emissiveIntensity: 1.8 });
      for (let i = 0; i < count; i++) { const [x, z] = i < 4 ? ring(4, 18) : ring(30, 120); const p = i < 4 ? place(wx + x, wz + z) : place(x, z); p.y += 0.12; this.addItem(mat, p, 0.2, brassM, porthole()); }
    } else if (mat === 'silica') {
      // glass sponge reef on a seamount: instanced Venus' flower baskets
      const lt = latticeTex(), sm = new THREE.MeshStandardMaterial({ color: 0xd0f4ff, alphaMap: lt, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.15, metalness: 0, emissive: 0x1a5060, emissiveIntensity: 0.6, transparent: false });
      const n = 220, sp = new THREE.InstancedMesh(spongeGeo(), sm, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
      for (let i = 0; i < n; i++) { const [x, z] = ring(0, 150), s = rnd(0.5, 1.8); M.compose(place(x, z), Q.setFromEuler(new THREE.Euler(rnd(-0.15, 0.15), rnd(0, TAU), rnd(-0.15, 0.15))), S.set(s, s * rnd(1.2, 2.2), s)); sp.setMatrixAt(i, M); }
      G.add(sp);
      const glassM = new THREE.MeshPhysicalMaterial({ color: 0xc0f8ff, emissive: 0x60e0ff, emissiveIntensity: 3, roughness: 0.05, transmission: 0.6, thickness: 0.2, alphaMap: lt, alphaTest: 0.5, side: THREE.DoubleSide });
      for (let i = 0; i < count; i++) { const [x, z] = ring(12, 130); const g = spongeGeo(); g.scale(0.5, 0.8, 0.5); this.addItem(mat, place(x, z), 0.4, glassM, g); }
    } else if (mat === 'amber') {
      // ambergris floats near the surface: waxy grey lumps
      const am = new THREE.MeshStandardMaterial({ color: 0xbcae90, roughness: 0.8, emissive: 0x8a7a50, emissiveIntensity: 1.6 });
      for (let i = 0; i < count; i++) { const [x, z] = ring(15, 140); const g = rockGeo(i); g.scale(0.25, 0.3, 0.3); this.addItem(mat, new THREE.Vector3(x, (lv.surface ?? 0) - rnd(0.6, 8), z), 0.3, am, g); }
    } else if (mat === 'kelp') {
      const km = new THREE.MeshStandardMaterial({ color: 0xc8f060, emissive: 0x88c020, emissiveIntensity: 2.2, roughness: 0.5, side: THREE.DoubleSide });
      for (let i = 0; i < count; i++) { const k = pick(this.kelpPts || [[0, 0]]); const x = k[0] + rnd(-0.6, 0.6), z = k[1] + rnd(-0.6, 0.6); const g = new THREE.TorusKnotGeometry(0.18, 0.05, 40, 6, 2, 3); this.addItem(mat, place(x, z).add(new THREE.Vector3(0, rnd(1, 12), 0)), 0.3, km, g); }
    }
  }
  addItem(kind, pos, r, mat, geo) {
    let obj;
    if (geo === 'clam') {
      obj = new THREE.Group(); const c = new THREE.Mesh(clamGeo(), new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.35 })); c.scale.setScalar(0.25); c.rotation.z = 0.3; obj.add(c);
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0xf4f8ff, emissive: 0xbfd8ff, emissiveIntensity: 2.5, roughness: 0.1, iridescence: 1, clearcoat: 1 })); pearl.position.y = 0.05; obj.add(pearl);
    } else obj = new THREE.Mesh(geo, mat);
    obj.position.copy(pos); obj.rotation.y = rnd(0, TAU);
    const halo = new THREE.PointLight(MAT[kind].c, 2, 6, 2); halo.position.y = 0.3; obj.add(halo);
    this.group.add(obj); this.items.push({ kind, pos: pos.clone(), r: Math.max(r, 0.3), obj, taken: false, bob: rnd(0, TAU) });
  }
  nearestItem(p) { let best = null, bd = 1e9; for (const it of this.items) { if (it.taken) continue; const d = it.pos.distanceTo(p); if (d < bd) { bd = d; best = it; } } return best ? { it: best, d: bd } : null; }
  take(it) { it.taken = true; this.group.remove(it.obj); }

  update(dt, t, cam, speed, size) {
    this.U.uTime.value = t; this.U.uCurrent.value = Math.sin(t * 0.07) * 0.3;
    for (const p of [this.snow, this.dust, this.plankton]) if (p) { const u = p.material.uniforms; u.uTime.value = t; u.uCam.value.copy(cam.position); u.uScale.value = this.r.domElement.height * 0.5 / Math.tan(cam.fov * Math.PI / 360); u.uAgit.value = clamp(speed, 0, 3); const b = (p === this.dust ? 3 : 6) + size * (p === this.dust ? 1 : 2.5); u.uBox.value = b * 2; if (this.lamp) { u.uLampDir.value.copy(this.lamp.dir); u.uLampCol.value.copy(this.lamp.col); u.uLampR.value = this.lamp.r; } }
    for (const r of this.reflectors) r.material.uniforms.uTime.value = t;
    if (this.dir) { this.dir.target.position.set(cam.position.x, cam.position.y - 10, cam.position.z); this.dir.position.copy(this.dir.target.position).addScaledVector(this.sunDir, 60); }
    if (this.smoker && this.fx) { this.smoker.t -= dt; if (this.smoker.t <= 0) { this.smoker.t = 0.06; this.fx.burst(this.smoker.pos, 2, 0x0e0c0a, 0.4, 0.6, 9, 0.35, new THREE.Vector3(0, 1.1, 0)); } }
    for (const it of this.items) if (!it.taken) { it.obj.rotation.y += dt * 0.4; if (this.lv.mat === 'amber') it.obj.position.y = it.pos.y + Math.sin(t * 0.8 + it.bob) * 0.15; }
  }
}
