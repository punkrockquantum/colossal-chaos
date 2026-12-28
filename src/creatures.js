// Colossal Chaos: procedural sea creatures. Bodies are lofted from real proportions (height and
// width along the length), with fins, eyes, photophores and countershading baked into vertex
// colours, PBR detail maps on top, and a vertex shader that bends the body to swim.
// Model space: nose at +z (z = 0.5), tail toward -z, length 1, back up (+y). Scaled to metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scaleTex, hideTex, skinTex } from './textures.js';
import { clamp } from './data.js';

const col = h => new THREE.Color(h);
// Give a geometry the shared attribute set (colour + glow) so parts can be merged.
function paint(g, color, glow = 0) {
  g = g.index ? g.toNonIndexed() : g;
  const n = g.attributes.position.count, c = new Float32Array(n * 3), gl = new Float32Array(n).fill(glow);
  const p = g.attributes.position;
  for (let i = 0; i < n; i++) { const k = typeof color === 'function' ? color(p.getX(i), p.getY(i), p.getZ(i)) : color; c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(gl, 1));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
// Loft an elliptical cross-section along z. h(s), w(s): full height and width at s (0 = front, 1 = back).
function loft({ z0 = 0.5, z1 = -0.34, rings = 30, rad = 16, h, w, xo = () => 0, yo = () => 0, color, glow = 0, uvLen = 3 }) {
  const pos = [], nor = [], uv = [], idx = [], clr = [];
  for (let i = 0; i <= rings; i++) {
    const s = i / rings, z = z0 + (z1 - z0) * s, hh = Math.max(1e-4, h(s) / 2), ww = Math.max(1e-4, w(s) / 2);
    const ds = 1 / rings, dh = (h(Math.min(1, s + ds)) - h(Math.max(0, s - ds))) / (2 * ds * (z0 - z1)) * 0.5;
    for (let j = 0; j <= rad; j++) {
      const a = (j / rad) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const x = xo(s) + sa * ww, y = yo(s) + ca * hh;
      pos.push(x, y, z);
      const n = new THREE.Vector3(sa / ww, ca / hh, dh / Math.max(hh, 1e-3)).normalize(); nor.push(n.x, n.y, n.z);
      uv.push(s * uvLen, j / rad);
      const k = color(s, ca, sa); clr.push(k.r, k.g, k.b);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < rad; j++) {
    const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  // caps
  const cap = (ring, z, dir) => { const c = pos.length / 3, k = color(ring ? 1 : 0, 0, 0); pos.push(xo(ring ? 1 : 0), yo(ring ? 1 : 0), z); nor.push(0, 0, dir); uv.push(0, 0); clr.push(k.r, k.g, k.b);
    const base = ring * rings * (rad + 1); for (let j = 0; j < rad; j++) dir > 0 ? idx.push(c, base + j, base + j + 1) : idx.push(c, base + j + 1, base + j); };
  cap(0, z0 + 0.004, 1); cap(1, z1 - 0.002, -1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(clr, 3)); g.setIndex(idx);
  const ng = g.toNonIndexed(); ng.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(ng.attributes.position.count).fill(glow), 1));
  return ng;
}
// A flat fin from (z, y) points, placed in the body's mid-plane, optionally rotated about z / y.
function fin(pts, color, { x = 0, y = 0, z = 0, rz = 0, ry = 0, rx = 0, glow = 0 } = {}) {
  const sh = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
  const g = new THREE.ShapeGeometry(sh);
  // shape is in xy; map shape x -> z, shape y -> y
  g.rotateY(-Math.PI / 2);
  if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return paint(g, color, glow);
}
function eye(r, x, y, z, iris = 0x2a2a2a) {
  const g = new THREE.SphereGeometry(r, 12, 10); g.translate(x, y, z);
  return paint(g, (px, py, pz) => (pz - z > r * 0.55 || Math.abs(px - x) > r * 0.6 ? col(0x050505) : col(iris)));
}
function cone(r, h, pos, rot, color, glow = 0) { const g = new THREE.ConeGeometry(r, h, 6); g.rotateX(rot[0]); g.rotateZ(rot[2] || 0); g.translate(...pos); return paint(g, col(color), glow); }
function ball(r, pos, color, glow = 0, seg = 8) { const g = new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)); g.translate(...pos); return paint(g, col(color), glow); }
const merge = parts => mergeGeometries(parts, false);

// Countershading: dark back, pale belly, with an optional pattern function.
function shade(top, belly, pattern) {
  const T = col(top), B = col(belly), tmp = new THREE.Color();
  return (s, ca, sa) => { tmp.copy(B).lerp(T, clamp(ca * 0.8 + 0.55, 0, 1)); if (pattern) pattern(tmp, s, ca, sa); return tmp.clone(); };
}
// Fusiform fish body profile.
const fusi = (H, peduncle = 0.08, blunt = 0.6) => s => H * (Math.pow(Math.sin(Math.PI * clamp(s * 0.95 + 0.03, 0, 1)), blunt) * (1 - 0.6 * s * s) + peduncle * s);

/* ---------- species builders ---------- */
function fish(o) {
  const H = o.H, wr = o.wr ?? 0.5, zt = -0.34, c = shade(o.top, o.belly, o.pattern), fc = col(o.finc ?? o.top);
  const body = loft({ h: fusi(H, o.ped ?? 0.08, o.blunt ?? 0.6), w: s => fusi(H, o.ped ?? 0.08, o.blunt ?? 0.6)(s) * wr, color: c });
  const tH = o.tail ?? H * 0.9, parts = [body];
  const tails = {
    fork: [[0, 0.03], [-0.17, 0.55], [-0.11, 0], [-0.17, -0.55], [0, -0.03]],
    lunate: [[0, 0.03], [-0.12, 0.6], [-0.08, 0.05], [-0.08, -0.05], [-0.12, -0.6], [0, -0.03]],
    round: [[0, 0.06], [-0.1, 0.4], [-0.16, 0.2], [-0.17, 0], [-0.16, -0.2], [-0.1, -0.4], [0, -0.06]],
    shark: [[0, 0.05], [-0.06, 0.35], [-0.2, 0.95], [-0.12, 0.12], [-0.1, -0.05], [-0.12, -0.5], [0, -0.06]],
  };
  if (o.tailShape !== 'none') parts.push(fin(tails[o.tailShape || 'fork'].map(([a, b]) => [a, b * tH]), fc, { z: zt }));
  // dorsal fin(s)
  for (const d of o.dorsal || [[0.3, 0.55, 0.35]]) { const [s0, s1, hd] = d, z0 = 0.5 - s0 * 0.84, z1 = 0.5 - s1 * 0.84, y0 = fusi(H)(s0) * 0.45, y1 = fusi(H)(s1) * 0.45;
    parts.push(fin([[z0, y0 * 0.9], [lerpN(z0, z1, o.dorsalRake ?? 0.55), y0 + hd * H], [z1, y1 * 0.9]], fc)); }
  if (o.anal) { const [s0, s1, hd] = o.anal, z0 = 0.5 - s0 * 0.84, z1 = 0.5 - s1 * 0.84; parts.push(fin([[z0, -fusi(H)(s0) * 0.42], [lerpN(z0, z1, 0.6), -fusi(H)(s0) * 0.42 - hd * H], [z1, -fusi(H)(s1) * 0.42]], fc)); }
  // pectorals
  const pl = o.pect ?? 0.12, ps = 0.24, pz = 0.5 - ps * 0.84, py = -fusi(H)(ps) * 0.15;
  for (const sg of [-1, 1]) parts.push(fin([[pz, 0], [pz - pl, pl * 0.25], [pz - pl * 0.8, -pl * 0.15]], fc, { x: sg * fusi(H)(ps) * wr * 0.45, y: py, rz: sg * (o.pectDroop ?? 0.5) }));
  const er = (o.eye ?? 0.17) * H, ez = 0.5 - 0.09 * (o.eyeBack ?? 1);
  for (const sg of [-1, 1]) parts.push(eye(er, sg * fusi(H)(0.09) * wr * 0.42, H * 0.06, ez, o.iris ?? 0x8a8a6a));
  if (o.photo) for (let i = 0; i < 9; i++) for (const sg of [-1, 1]) { const s = 0.15 + i * 0.075, h = fusi(H)(s); parts.push(ball(H * 0.035, [sg * h * wr * 0.4, -h * 0.38, 0.5 - s * 0.84], o.photo, 1, 5)); }
  if (o.extra) parts.push(...o.extra(H, wr));
  return merge(parts);
}
const lerpN = (a, b, t) => a + (b - a) * t;

function shark(o) {
  const H = o.H ?? 0.19;
  return fish({ ...o, H, wr: 0.85, blunt: 0.45, ped: 0.05, tailShape: 'shark', tail: H * 1.3, eye: 0.08, iris: 0x111111,
    dorsal: [[0.32, 0.46, o.dorsalH ?? 0.9], [0.72, 0.78, 0.25]], anal: [0.72, 0.78, 0.2], pect: o.pect ?? 0.2, pectDroop: 0.25, dorsalRake: 0.75,
    pattern: (c, s, ca, sa) => { if (s > 0.18 && s < 0.27 && Math.abs(sa) > 0.6 && ((s * 90) % 2) < 0.5) c.multiplyScalar(0.45); if (o.spots && Math.sin(s * 140) * Math.sin(ca * 30 + sa * 30) > 0.85) c.multiplyScalar(0.5); } });
}
function whale() {
  const H = 0.19, c = shade(0x3a3633, 0x5a5550), head = s => (s < 0.36 ? H * (0.92 + 0.08 * Math.sin(s * 8)) : H * (0.95 - 0.95 * Math.pow((s - 0.36) / 0.64, 1.3)) + 0.012);
  const parts = [loft({ h: head, w: s => head(s) * (s < 0.36 ? 0.82 : 0.9), yo: s => (s < 0.36 ? 0 : -0.02 * (s - 0.36)), color: c, rings: 40, uvLen: 6 })];
  // narrow lower jaw with teeth under the huge head
  parts.push(loft({ z0: 0.44, z1: 0.18, rings: 10, rad: 10, h: s => 0.018 + 0.01 * s, w: s => 0.035, yo: () => -H * 0.5, color: shade(0xd8d2c8, 0xb8b0a4) }));
  for (let i = 0; i < 12; i++) for (const sg of [-1, 1]) parts.push(cone(0.004, 0.012, [sg * 0.013, -H * 0.5 + 0.014, 0.42 - i * 0.02], [Math.PI, 0, 0], 0xf4f0e8));
  // flukes (horizontal), small pectoral paddles, dorsal hump
  parts.push(fin([[0, 0.01], [-0.06, 0.12], [-0.1, 0.14], [-0.07, 0.02], [-0.07, -0.02], [-0.1, -0.14], [-0.06, -0.12], [0, -0.01]], col(0x34302d), { z: -0.34, rz: Math.PI / 2 }));
  for (const sg of [-1, 1]) parts.push(fin([[0.06, 0], [-0.0, 0.03], [0.02, -0.02]], col(0x3a3633), { x: sg * 0.07, y: -0.06, z: 0.06, rz: sg * 1.2 }));
  parts.push(fin([[-0.02, 0.07], [-0.07, 0.1], [-0.12, 0.06]], col(0x3a3633)));
  for (const sg of [-1, 1]) parts.push(eye(0.006, sg * 0.072, -0.05, 0.16, 0x222222));
  return merge(parts);
}
// Squid (enemy giant squid, young squid): mantle forward (+z), arms trailing (-z).
function squidGeo(skin) {
  const [d, m, l] = skin.map(col), c = (s, ca) => m.clone().lerp(ca > 0 ? d : l, Math.abs(ca) * 0.5);
  const parts = [loft({ z0: 0.5, z1: 0.04, rings: 24, h: s => 0.11 * (0.08 + 0.92 * Math.pow(s, 0.55)), w: s => 0.11 * (0.08 + 0.92 * Math.pow(s, 0.55)), color: c })];
  for (const sg of [-1, 1]) parts.push(fin([[0.5, 0], [0.36, 0.09], [0.26, 0]], m, { rz: sg * Math.PI / 2 }));
  parts.push(ball(0.06, [0, 0, 0.0], skin[1], 0, 12));
  for (const sg of [-1, 1]) parts.push(eye(0.032, sg * 0.05, 0.01, 0.01, 0x9a7a2a));
  for (let j = 0; j < 10; j++) {
    const a = (j / 10) * Math.PI * 2, ten = j === 3 || j === 7, L = ten ? 0.9 : 0.42, sx = Math.cos(a) * 0.03, sy = Math.sin(a) * 0.03, ex = Math.cos(a) * (ten ? 0.04 : 0.07), ey = Math.sin(a) * (ten ? 0.04 : 0.07);
    parts.push(loft({ z0: -0.02, z1: -0.02 - L, rings: 14, rad: 6, h: s => (ten ? (s > 0.8 ? 0.016 : 0.008) : 0.022 * (1 - s * 0.85)), w: s => (ten ? (s > 0.8 ? 0.016 : 0.008) : 0.022 * (1 - s * 0.85)), xo: s => lerpN(sx, ex, s), yo: s => lerpN(sy, ey, s), color: c }));
  }
  return merge(parts);
}
function jellyGeo(bell, glowRing) {
  const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new THREE.Vector2(Math.sin(t * Math.PI * 0.5) * 0.5 * (1 + 0.04 * Math.sin(t * 40)), Math.cos(t * Math.PI * 0.5) * 0.3)); }
  const g = new THREE.LatheGeometry(pts, 24); const parts = [paint(g, col(bell))];
  if (glowRing) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; parts.push(ball(0.025, [Math.cos(a) * 0.45, 0.04, Math.sin(a) * 0.45], glowRing, 1, 5)); }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = 0.46; parts.push(loft({ z0: 0, z1: -0.9, rings: 8, rad: 4, h: () => 0.008, w: () => 0.008, xo: () => Math.cos(a) * r, yo: () => Math.sin(a) * r, color: () => col(bell) }).rotateX(-Math.PI / 2)); }
  return merge(parts);
}

/* ---------- swim shader ---------- */
// Adds: lateral or vertical body wave (stronger toward the tail), jelly pulsing, and glow from aGlow.
export function swimMaterial(opts, swim) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, ...opts });
  m.userData.u = { uTime: { value: 0 }, uAmp: { value: swim.amp ?? 0.06 }, uK: { value: swim.k ?? 9 }, uFreq: { value: swim.freq ?? 6 }, uAxis: { value: swim.axis ?? 0 }, uMode: { value: swim.mode ?? 0 }, uPhase: { value: 0 }, uSpeed: { value: 1 }, uGlowColor: { value: col(swim.glow ?? 0x60c8ff) }, uGlowInt: { value: swim.glowInt ?? 3 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      uniform float uTime,uAmp,uK,uFreq,uAxis,uMode,uPhase,uSpeed; attribute float aGlow; varying float vGlow;
      #ifdef USE_INSTANCING
      attribute float aPhase; attribute float aSpeed;
      #endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = uPhase, sp = uSpeed;
      #ifdef USE_INSTANCING
      ph = aPhase; sp = aSpeed;
      #endif
      vGlow = aGlow;
      float tt = uTime * uFreq * sp + ph;
      if (uMode < 0.5) {
        float b = clamp((0.5 - position.z) / 0.95, 0.0, 1.4);
        float w = sin(position.z * uK + tt) * uAmp * (0.08 + b * b) * (0.6 + 0.4 * sp);
        if (uAxis < 0.5) transformed.x += w; else transformed.y += w;
      } else {
        float p = sin(tt);
        float bell = step(-0.02, position.y);
        transformed.xz *= 1.0 + mix(0.0, 0.12 * p, bell) - 0.05 * p * (1.0 - bell);
        transformed.y += bell * 0.04 * p;
        transformed.x += (1.0 - bell) * sin(position.y * 6.0 - tt * 0.7) * 0.06 * -position.y;
      }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uGlowColor; uniform float uGlowInt, uTime; varying float vGlow;`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += uGlowColor * vGlow * uGlowInt * 0.3 * (0.75 + 0.25 * sin(uTime * 2.3 + vGlow * 7.0));`);
  };
  m.customProgramCacheKey = () => 'swim';
  return m;
}

/* ---------- catalog ---------- */
// len: real size range (m). beh: school | ball | solo | ambush | cruise | drift | hang | play | dart.
// food: growth value multiplier. pred: is a hunter. fight: must be grappled even when small.
const S = scaleTex(), Hs = hideTex('shark'), Hw = hideTex('whale');
const fishMat = (o = {}) => ({ map: S.map, normalMap: S.normalMap, roughnessMap: S.roughnessMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.45, metalness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.25, ...o });
const silver = o => fishMat({ metalness: 0.55, roughness: 0.3, iridescence: 0.6, iridescenceIOR: 1.6, ...o });
export const SPECIES = {
  lantern: { n: 'lanternfish', len: [0.05, 0.14], beh: 'school', school: [8, 18], geo: () => fish({ H: 0.22, top: 0x1c2a38, belly: 0x9aaab8, eye: 0.3, photo: 0x40b8ff }), mat: silver({ metalness: 0.4 }), swim: { glow: 0x40b8ff, glowInt: 4 } },
  hatchet: { n: 'hatchetfish', len: [0.04, 0.11], beh: 'school', school: [6, 14], geo: () => fish({ H: 0.55, wr: 0.22, top: 0x4a5664, belly: 0xe2eaf2, eye: 0.22, photo: 0x6aa8ff, tailShape: 'fork', blunt: 0.9 }), mat: silver({ metalness: 0.85, roughness: 0.18 }), swim: { glow: 0x6aa8ff, glowInt: 3 } },
  shrimp: { n: 'deep-sea shrimp', len: [0.06, 0.2], beh: 'dart', school: [3, 7], geo: () => fish({ H: 0.18, wr: 0.7, top: 0xd0402a, belly: 0xff8a6a, eye: 0.15, tailShape: 'round', tail: 0.18, dorsal: [], pect: 0.02, extra: H => [loft({ z0: 0.5, z1: 1.2, rings: 6, rad: 4, h: () => 0.006, w: () => 0.006, xo: s => 0.02 + s * 0.08, yo: s => s * 0.1, color: () => col(0xff9070) })] }), mat: fishMat({ roughness: 0.35, transmission: 0, clearcoat: 1 }), swim: { glow: 0x3aa0ff, glowInt: 0, amp: 0.03 } },
  angler: { n: 'anglerfish', len: [0.15, 0.6], beh: 'ambush', geo: () => fish({ H: 0.55, wr: 0.75, top: 0x2a201a, belly: 0x3a2c22, blunt: 0.35, eye: 0.06, tailShape: 'round', dorsal: [[0.55, 0.7, 0.2]], extra: H => [loft({ z0: 0.38, z1: 0.62, rings: 8, rad: 4, h: () => 0.012, w: () => 0.012, yo: s => 0.25 + s * 0.12, color: () => col(0x3a2a20) }), ball(0.04, [0, 0.38, 0.64], 0xb0fff0, 1, 8), ...Array.from({ length: 10 }, (_, i) => cone(0.008, 0.06, [Math.sin(i) * 0.12, -0.04 + (i % 2) * 0.08, 0.5], [Math.PI / 2 * (i % 2 ? 1 : -1), 0, 0], 0xe8e0d0))] }), mat: fishMat({ roughness: 0.6, clearcoat: 0.8 }), swim: { glow: 0xb0fff0, glowInt: 6, amp: 0.04 } },
  rattail: { n: 'grenadier', len: [0.4, 1.2], beh: 'cruise', geo: () => fish({ H: 0.17, wr: 0.7, top: 0x5a554c, belly: 0x9a9284, blunt: 0.4, ped: 0.0, tailShape: 'none', eye: 0.28, dorsal: [[0.18, 0.3, 0.4]], anal: [0.35, 0.98, 0.1] }), mat: fishMat({ roughness: 0.5 }), swim: { amp: 0.09, k: 12 } },
  atolla: { n: 'Atolla jellyfish', len: [0.1, 0.3], beh: 'drift', jelly: 1, geo: () => jellyGeo(0x8a0c18, 0x3a90ff), mat: { roughness: 0.25, transparent: true, opacity: 0.85, clearcoat: 1, sheen: 1, sheenColor: col(0xff4060), depthWrite: false }, swim: { mode: 1, freq: 2.2, glow: 0x3a90ff, glowInt: 5 } },
  moon: { n: 'moon jelly', len: [0.15, 0.4], beh: 'drift', jelly: 1, geo: () => jellyGeo(0xcfe0ff, 0), mat: { roughness: 0.1, transparent: true, opacity: 0.35, clearcoat: 1, depthWrite: false, emissive: col(0x223344) }, swim: { mode: 1, freq: 1.6 } },
  squidlet: { n: 'young squid', len: [0.2, 1.2], beh: 'dart', geo: () => squidGeo([0x5a1a10, 0xc85a42, 0xf0a080]), mat: fishMat({ map: skinTex([0x5a1a10, 0xc85a42, 0xf0a080]).map, normalMap: null, roughness: 0.35, clearcoat: 1 }), swim: { amp: 0.05, k: 8, freq: 4 } },
  viper: { n: 'viperfish', len: [0.15, 0.35], beh: 'ambush', geo: () => fish({ H: 0.12, wr: 0.6, top: 0x141a22, belly: 0x2a3848, eye: 0.3, photo: 0x5ac8ff, dorsal: [[0.12, 0.16, 0.9]], extra: H => Array.from({ length: 6 }, (_, i) => cone(0.004, 0.07, [(i % 2 ? 1 : -1) * 0.015, -0.03 + (i < 3 ? 0.06 : 0), 0.48], [Math.PI * (i < 3 ? 1 : 0), 0, 0], 0xf0f4f4)) }), mat: fishMat({ metalness: 0.3 }), swim: { glow: 0x5ac8ff, glowInt: 4 } },
  hake: { n: 'Pacific hake', len: [0.4, 1.0], beh: 'school', school: [3, 7], geo: () => fish({ H: 0.17, top: 0x5a6470, belly: 0xd0d4d8, eye: 0.24, dorsal: [[0.22, 0.3, 0.5], [0.4, 0.9, 0.25]], anal: [0.42, 0.9, 0.2] }), mat: silver(), swim: {} },
  oarfish: { n: 'oarfish', len: [2.5, 7], beh: 'hang', geo: () => fish({ H: 0.05, wr: 0.22, top: 0xc0c8d0, belly: 0xe8eef2, blunt: 0.3, ped: 0.0, tailShape: 'none', eye: 0.4, pect: 0.02, dorsal: [[0.02, 0.98, 0.5]], finc: 0xe0303a, dorsalRake: 0.5 }), mat: silver({ metalness: 0.7 }), swim: { amp: 0.08, k: 22, freq: 2 } },
  sardine: { n: 'Pacific sardine', len: [0.12, 0.24], beh: 'ball', school: [40, 90], geo: () => fish({ H: 0.2, top: 0x1e4a68, belly: 0xeef3f6, eye: 0.22, pattern: (c, s, ca) => { if (ca > 0.1 && ca < 0.4 && Math.sin(s * 60) > 0.7) c.multiplyScalar(0.4); } }), mat: silver(), swim: { freq: 9 } },
  anchovy: { n: 'northern anchovy', len: [0.08, 0.17], beh: 'ball', school: [40, 100], geo: () => fish({ H: 0.16, top: 0x3a6a8a, belly: 0xf0f4f6, eye: 0.24, pattern: (c, s, ca) => { if (Math.abs(ca) < 0.12) c.lerp(col(0xc8d8e0), 0.7); } }), mat: silver(), swim: { freq: 10 } },
  mackerel: { n: 'Pacific mackerel', len: [0.25, 0.45], beh: 'school', school: [8, 20], geo: () => fish({ H: 0.18, top: 0x1c5a6a, belly: 0xe8f0f0, eye: 0.2, dorsal: [[0.28, 0.4, 0.4], [0.55, 0.65, 0.2]], anal: [0.58, 0.68, 0.15], pattern: (c, s, ca) => { if (ca > 0.2 && Math.sin(s * 70 + ca * 18) > 0.4) c.lerp(col(0x0a1e24), 0.8); } }), mat: silver(), swim: { freq: 8 } },
  tuna: { n: 'bluefin tuna', len: [1, 2.6], beh: 'cruise', geo: () => fish({ H: 0.26, wr: 0.75, top: 0x0e2238, belly: 0xdde2e6, eye: 0.12, tailShape: 'lunate', tail: 0.32, ped: 0.03, dorsal: [[0.28, 0.38, 0.45], [0.48, 0.56, 0.35]], anal: [0.5, 0.58, 0.3], pect: 0.18, extra: H => Array.from({ length: 8 }, (_, i) => cone(0.006, 0.02, [0, (i % 2 ? 1 : -1) * 0.04 * (1 - i / 16), 0.5 - (0.62 + i * 0.04) * 0.84], [i % 2 ? 0 : Math.PI, 0, 0], 0xf0d020)) }), mat: silver({ metalness: 0.7, roughness: 0.22 }), swim: { amp: 0.035, k: 10, freq: 7 } },
  mola: { n: 'ocean sunfish', len: [1.2, 3], beh: 'drift2', geo: () => fish({ H: 0.85, wr: 0.28, top: 0x7a8892, belly: 0xc6ced2, blunt: 0.9, ped: 0.4, tailShape: 'round', tail: 0.5, dorsal: [[0.55, 0.75, 0.7]], anal: [0.55, 0.75, 0.7], eye: 0.05, pect: 0.08 }), mat: fishMat({ roughness: 0.6 }), swim: { amp: 0.02, freq: 2 } },
  garibaldi: { n: 'garibaldi', len: [0.15, 0.35], beh: 'solo', geo: () => fish({ H: 0.38, wr: 0.45, top: 0xff5a08, belly: 0xff9020, finc: 0xff5a08, tailShape: 'round', eye: 0.16, dorsal: [[0.25, 0.85, 0.25]], anal: [0.55, 0.85, 0.2] }), mat: fishMat({ roughness: 0.35 }), swim: { freq: 5 } },
  sheephead: { n: 'California sheephead', len: [0.4, 0.9], beh: 'cruise', geo: () => fish({ H: 0.32, wr: 0.45, top: 0x1a1414, belly: 0x241818, tailShape: 'round', eye: 0.12, dorsal: [[0.25, 0.85, 0.2]], pattern: (c, s, ca) => { if (s > 0.3 && s < 0.72) c.set(0xd8405a).multiplyScalar(0.6 + 0.4 * ca * ca); if (s < 0.1 && ca < 0) c.set(0xf4f0ea); } }), mat: fishMat(), swim: {} },
  rockfish: { n: 'vermilion rockfish', len: [0.2, 0.6], beh: 'ambush', geo: () => fish({ H: 0.32, wr: 0.5, top: 0xa0301e, belly: 0xe89a78, finc: 0xc0402a, eye: 0.22, tailShape: 'round', dorsal: [[0.2, 0.55, 0.45], [0.55, 0.8, 0.3]], dorsalRake: 0.3 }), mat: fishMat(), swim: { amp: 0.04 } },
  sealion: { n: 'California sea lion', len: [1.5, 2.4], beh: 'play', fight: 1, geo: () => fish({ H: 0.22, wr: 0.9, top: 0x4a3020, belly: 0x8a6a4a, finc: 0x2a1a10, blunt: 0.5, tailShape: 'lunate', tail: 0.18, dorsal: [], pect: 0.28, pectDroop: 0.9, eye: 0.1, iris: 0x111111 }), mat: fishMat({ map: Hs.map, normalMap: Hs.normalMap, roughness: 0.4, clearcoat: 1 }), swim: { axis: 1, amp: 0.05, k: 6, freq: 4 } },
  // hunters
  sleeper: { n: 'Pacific sleeper shark', len: [3, 7], pred: 1, geo: () => shark({ top: 0x2a2d31, belly: 0x3e4348, dorsalH: 0.3, pect: 0.14 }), mat: fishMat({ map: Hs.map, normalMap: Hs.normalMap, roughnessMap: Hs.roughnessMap, roughness: 0.55, clearcoat: 0.3 }), swim: { amp: 0.05, k: 7, freq: 2.5 } },
  blueshark: { n: 'blue shark', len: [2, 3.8], pred: 1, geo: () => shark({ H: 0.15, top: 0x1c3a8a, belly: 0xe8eef6, pect: 0.3 }), mat: fishMat({ map: Hs.map, normalMap: Hs.normalMap, roughness: 0.45, clearcoat: 0.5 }), swim: { amp: 0.05, k: 7, freq: 3.5 } },
  white: { n: 'great white shark', len: [3.5, 6.4], pred: 1, geo: () => shark({ H: 0.21, top: 0x4e5a64, belly: 0xf2f4f4 }), mat: fishMat({ map: Hs.map, normalMap: Hs.normalMap, roughnessMap: Hs.roughnessMap, roughness: 0.5, clearcoat: 0.4 }), swim: { amp: 0.045, k: 7, freq: 3 } },
  sevengill: { n: 'broadnose sevengill shark', len: [1.5, 3], pred: 1, geo: () => shark({ H: 0.17, top: 0x5a564c, belly: 0xb8b2a6, spots: 1, dorsalH: 0.5 }), mat: fishMat({ map: Hs.map, normalMap: Hs.normalMap, roughness: 0.5 }), swim: { amp: 0.05, k: 7, freq: 3 } },
  giantsquid: { n: 'giant squid', len: [4, 13], pred: 1, squid: 1, geo: () => squidGeo([0x3a0a18, 0x8a2840, 0xd06a7a]), mat: fishMat({ map: skinTex([0x3a0a18, 0x8a2840, 0xd06a7a]).map, normalMap: skinTex([0x3a0a18, 0x8a2840, 0xd06a7a]).normalMap, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.2 }), swim: { amp: 0.07, k: 7, freq: 2.5 } },
  whale: { n: 'sperm whale', len: [11, 18], pred: 1, geo: whale, mat: fishMat({ map: Hw.map, normalMap: Hw.normalMap, roughnessMap: Hw.roughnessMap, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.4 }), swim: { axis: 1, amp: 0.05, k: 5, freq: 1.4 } },
};
// Lazily built geometry + material for a species.
export function kit(id) {
  const sp = SPECIES[id];
  if (!sp._geo) { sp._geo = sp.geo(); sp._geo.computeBoundingSphere(); sp._mat = swimMaterial(sp.mat, sp.swim); }
  return sp;
}
