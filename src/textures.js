// Procedural PBR texture sets (albedo, normal, roughness), generated once on canvases at start-up.
// Every pattern tiles, so the maps can repeat across big surfaces.
import * as THREE from 'three';

// Tileable value noise: lattice of random values that wraps every `p` cells.
function makeNoise(seed) {
  const perm = new Uint8Array(512), r = mulberry(seed);
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const val = new Float32Array(256).map(() => r());
  const h = (x, y) => val[perm[(perm[x & 255] + y) & 255]];
  const s = t => t * t * (3 - 2 * t);
  return (x, y, p) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const x0 = ((xi % p) + p) % p, y0 = ((yi % p) + p) % p, x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
    const a = h(x0, y0), b = h(x1, y0), c = h(x0, y1), d = h(x1, y1), u = s(xf), v = s(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function fbm(n, x, y, p, oct = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * n(x * f, y * f, p * f); a *= 0.5; f *= 2; } return s; }

const SIZE = 256;
// Build albedo / height / roughness arrays with fn(u, v) -> [r, g, b, height, rough] (0..1 each).
function bake(fn, size = SIZE) {
  const alb = new Uint8ClampedArray(size * size * 4), hgt = new Float32Array(size * size), rgh = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [r, g, b, h, ro] = fn(x / size, y / size), i = y * size + x;
    alb[i * 4] = r * 255; alb[i * 4 + 1] = g * 255; alb[i * 4 + 2] = b * 255; alb[i * 4 + 3] = 255;
    hgt[i] = h; const q = ro * 255; rgh[i * 4] = q; rgh[i * 4 + 1] = q; rgh[i * 4 + 2] = q; rgh[i * 4 + 3] = 255;
  }
  return { alb, hgt, rgh, size };
}
function tex(data, size, srgb) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// Height field to tangent-space normal map (Sobel), wrapping at the edges.
function normalTex(hgt, size, strength) {
  const out = new Uint8ClampedArray(size * size * 4), H = (x, y) => hgt[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
    let nx = -dx * strength, ny = -dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * size + x) * 4; out[i] = (nx * 0.5 + 0.5) * 255; out[i + 1] = (ny * 0.5 + 0.5) * 255; out[i + 2] = (nz * 0.5 + 0.5) * 255; out[i + 3] = 255;
  }
  return tex(out, size, false);
}
function set(b, strength) { return { map: tex(b.alb, b.size, true), normalMap: normalTex(b.hgt, b.size, strength), roughnessMap: tex(b.rgh, b.size, false) }; }
const cache = {};
const once = (k, f) => cache[k] || (cache[k] = f());
const mix = (a, b, t) => a + (b - a) * t;
const c3 = hex => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

// Cephalopod skin: wet, with chromatophores (pigment sacs) of many sizes that the shader can pulse.
export function skinTex(skin) {
  return once('skin' + skin.join(), () => {
    const n = makeNoise(7), n2 = makeNoise(11), [d, m, l] = skin.map(c3);
    // Stamp chromatophores into a field first (each spot only touches its own few pixels).
    const S = new Float32Array(SIZE * SIZE), r = mulberry(5);
    for (let i = 0; i < 420; i++) {
      const x = r() * SIZE, y = r() * SIZE, rad = (0.004 + r() * r() * 0.02) * SIZE;
      for (let py = Math.floor(y - rad); py <= y + rad; py++) for (let px = Math.floor(x - rad); px <= x + rad; px++) {
        const q = 1 - Math.hypot(px - x, py - y) / rad; if (q <= 0) continue;
        const k = ((py + SIZE) % SIZE) * SIZE + ((px + SIZE) % SIZE); if (q > S[k]) S[k] = q;
      }
    }
    return set(bake((u, v) => {
      const f = fbm(n, u * 8, v * 8, 8, 4);
      const s = S[Math.floor(v * SIZE) * SIZE + Math.floor(u * SIZE)];
      const base = mix(0.35, 0.85, f), t = Math.min(1, s * 1.6);
      const col = [mix(m[0], l[0], base * 0.5), mix(m[1], l[1], base * 0.5), mix(m[2], l[2], base * 0.5)].map((c, k) => mix(c, d[k], t * 0.85));
      const bump = fbm(n2, u * 32, v * 32, 32, 3) * 0.6 + t * 0.4;
      return [...col, bump, 0.32 + 0.25 * (1 - f)];
    }), 2.2);
  });
}
// Fish scales: overlapping scale rows. Colour comes from vertex colours, this adds detail.
export function scaleTex() {
  return once('scale', () => {
    const n = makeNoise(3);
    return set(bake((u, v) => {
      const rows = 24, cy = v * rows, row = Math.floor(cy), cx = u * rows * 1.6 + (row % 2) * 0.5, fx = cx - Math.floor(cx) - 0.5, fy = cy - row;
      const d = Math.hypot(fx * 1.2, fy * 0.9), rim = Math.max(0, Math.min(1, (d - 0.38) * 9));
      const g = 0.78 + 0.22 * fbm(n, u * 16, v * 16, 16, 3) - rim * 0.25;
      return [g, g, g, (1 - d) * 0.7 + rim * 0.1, 0.25 + rim * 0.3];
    }), 1.6);
  });
}
// Fine skin with tiny bumps (sharks: dermal denticles; whales: plus deep wrinkles).
export function hideTex(kind) {
  return once('hide' + kind, () => {
    const n = makeNoise(kind === 'whale' ? 21 : 17), n2 = makeNoise(29);
    return set(bake((u, v) => {
      const fine = fbm(n, u * 64, v * 64, 64, 2), big = fbm(n2, u * 6, v * 6, 6, 4);
      let h = fine * 0.35, g = 0.85 + 0.15 * big;
      if (kind === 'whale') { const w = Math.sin((v * 40 + fbm(n2, u * 4, v * 4, 4, 3) * 6) * Math.PI); h += Math.abs(w) * 0.6; g -= Math.max(0, w) * 0.12; if (fbm(n, u * 3, v * 3, 3, 3) > 0.68) g += 0.25; }
      return [g, g, g, h, kind === 'whale' ? 0.55 : 0.5];
    }), kind === 'whale' ? 3 : 1.4);
  });
}
// Seabed sand with ripples, and dry beach sand.
export function sandTex(kind = 'sea') {
  return once('sand' + kind, () => {
    const n = makeNoise(41), n2 = makeNoise(43);
    const base = kind === 'beach' ? [0.86, 0.76, 0.58] : kind === 'abyss' ? [0.42, 0.4, 0.37] : [0.72, 0.66, 0.52];
    return set(bake((u, v) => {
      const warp = fbm(n2, u * 4, v * 4, 4, 3) * 2.2, rip = 0.5 + 0.5 * Math.sin((u * 18 + warp) * Math.PI * 2);
      const grain = n(u * 200, v * 200, 200), g = 0.85 + 0.15 * fbm(n, u * 10, v * 10, 10, 4) + (grain - 0.5) * 0.18;
      return [base[0] * g, base[1] * g, base[2] * g, rip * 0.5 + grain * 0.3, 0.85 + grain * 0.1];
    }), 2.5);
  });
}
export function rockTex() {
  return once('rock', () => {
    const n = makeNoise(53), n2 = makeNoise(59);
    return set(bake((u, v) => {
      const h = fbm(n, u * 8, v * 8, 8, 6), cr = Math.abs(fbm(n2, u * 5, v * 5, 5, 4) - 0.5) < 0.03 ? -0.3 : 0;
      const g = 0.35 + h * 0.5 + cr, alg = fbm(n2, u * 3, v * 3, 3, 3) > 0.6 ? 1 : 0;
      return [g * (0.9 - alg * 0.2), g * (0.88 + alg * 0.1), g * (0.82 - alg * 0.15), h + cr, 0.8 - h * 0.2];
    }), 3);
  });
}
// Soft caustic pattern for shallow seabeds (projected and animated in the shader).
export function causticTex() {
  return once('caustic', () => {
    const n = makeNoise(71), size = 256, d = new Uint8ClampedArray(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size, w = fbm(n, u * 6, v * 6, 6, 3);
      const c = Math.pow(1 - Math.abs(Math.sin((w * 6 + u * 2) * Math.PI)), 6) + Math.pow(1 - Math.abs(Math.sin((w * 5 + v * 2.5) * Math.PI)), 6);
      const q = Math.min(255, c * 160), i = (y * size + x) * 4; d[i] = d[i + 1] = d[i + 2] = q; d[i + 3] = 255;
    }
    return tex(d, size, false);
  });
}
// Ripple normals for the sea surface.
export function waveNormals() { return once('waves', () => { const n = makeNoise(83); return normalTex(bake((u, v) => [0, 0, 0, fbm(n, u * 8, v * 8, 8, 5), 0]).hgt, SIZE, 3); }); }
