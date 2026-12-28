// Colossal Chaos: California Beach, in first person. You crawl up the sand on eight kelp-soled
// arms, eating whatever beachgoers dropped, keeping wet in tide pools, dodging fishermen's casts,
// until you reach the tiki bar for three piña coladas. The sea and pools share one planar
// reflection; the lacquered bar top has its own.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sandTex, rockTex } from './textures.js';
import { makeWater, fbm2 } from './world.js';
import { rnd, ri, pick, clamp, lerp, TAU } from './data.js';

export const LAND_L = 2.5, BAR_Z = -100, HALF_W = 26;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function colored(parts) {
  const gs = parts.map(([g, c, e = 0]) => {
    g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, col = new THREE.Color(c), a = new Float32Array(n * 3), em = new Float32Array(n).fill(e);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(em, 1)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g;
  });
  return mergeGeometries(gs, false);
}
const T = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); if (s !== 1) g.scale(s, s, s); g.translate(x, y, z); return g; };
export function groundAt(x, z) {
  // dry beach rising inland, a gentle slope into the sea behind you, tide pools near the waterline
  let h = z > 4 ? -(z - 4) * 0.12 : Math.min(2.6, 0.12 + (4 - z) * 0.035) + (fbm2(x * 0.08, z * 0.08, 3) - 0.5) * 0.35 * clamp((4 - z) / 10, 0, 1);
  // tide pools: hollows that dip below sea level, so the shared water plane shows through them
  for (const p of POOLS) { const d = Math.hypot(x - p[0], z - p[1]), R = p[2] * 1.35; if (d < R) { const k = 1 - (d / R) ** 2; h = lerp(h, -0.35, k * k * (3 - 2 * k)); } }
  return h;
}
const POOLS = [[-9, -6, 3], [8, -14, 3.5], [-4, -30, 2.6], [12, -44, 3], [-13, -58, 2.8], [2, -72, 2.4]];

/* ---------- food (procedural, vertex-coloured) ---------- */
const FOOD = {
  crab: { n: 'Dungeness crab', len: 0.22, val: 1.2, moves: 1, geo: () => colored([[T(new THREE.SphereGeometry(0.5, 12, 8), 0, 0.15, 0, 0, 0, 0).scale(1, 0.45, 0.75), 0xc8501e], ...[-1, 1].flatMap(s => [[T(new THREE.CylinderGeometry(0.04, 0.03, 0.6), s * 0.55, 0.12, 0.15, 0, 0, s * 1.2), 0xb84018], [T(new THREE.CylinderGeometry(0.04, 0.03, 0.6), s * 0.55, 0.12, -0.15, 0, 0, s * 1.2), 0xb84018], [T(new THREE.SphereGeometry(0.15, 8, 6), s * 0.45, 0.22, 0.45).scale(1, 0.7, 1.2), 0xe0703a]])]) },
  hotdog: { n: 'hot dog', len: 0.2, val: 1.5, geo: () => colored([[T(new THREE.CapsuleGeometry(0.16, 0.7, 4, 10), 0, 0.16, 0, 0, 0, Math.PI / 2), 0xe0b070], [T(new THREE.CapsuleGeometry(0.09, 0.9, 4, 8), 0, 0.3, 0, 0, 0, Math.PI / 2), 0xa83a22], [T(new THREE.BoxGeometry(0.8, 0.02, 0.05), 0, 0.4, 0), 0xf0d020]]) },
  fries: { n: 'fries', len: 0.18, val: 1, geo: () => colored([[T(new THREE.CylinderGeometry(0.3, 0.22, 0.5, 8), 0, 0.25, 0), 0xd82020], ...Array.from({ length: 10 }, (_, i) => [T(new THREE.BoxGeometry(0.06, 0.6, 0.06), Math.cos(i) * 0.15, 0.55, Math.sin(i * 1.7) * 0.15, rnd(-0.2, 0.2), 0, rnd(-0.2, 0.2)), 0xf0c040])]) },
  icecream: { n: 'ice cream', len: 0.16, val: 1, geo: () => colored([[T(new THREE.ConeGeometry(0.22, 0.6, 10), 0, 0.3, 0, Math.PI), 0xc89050], [T(new THREE.SphereGeometry(0.25, 12, 8), 0, 0.7, 0), 0xf8e0e8], [T(new THREE.SphereGeometry(0.2, 12, 8), 0, 0.92, 0), 0x6a3a1e]]) },
  taco: { n: 'fish taco', len: 0.2, val: 1.4, geo: () => colored([[T(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 16, 1, false, 0, Math.PI), 0, 0.3, 0, Math.PI / 2, 0, 0), 0xf0d080], [T(new THREE.BoxGeometry(0.7, 0.2, 0.15), 0, 0.3, 0), 0x6ab040]]) },
  melon: { n: 'watermelon', len: 0.3, val: 1.3, geo: () => colored([[T(new THREE.CylinderGeometry(0.5, 0.5, 0.18, 16, 1, false, 0, Math.PI), 0, 0.25, 0, Math.PI / 2), 0xe83040], [T(new THREE.CylinderGeometry(0.52, 0.52, 0.2, 16, 1, true, 0, Math.PI), 0, 0.25, 0, Math.PI / 2), 0x2a7a2a]]) },
  bucket: { n: 'bait bucket', len: 0.35, val: 3, geo: () => colored([[T(new THREE.CylinderGeometry(0.4, 0.33, 0.7, 14), 0, 0.35, 0), 0xf0f0f0], [T(new THREE.CylinderGeometry(0.37, 0.37, 0.05, 14), 0, 0.66, 0), 0x6a8aa0], ...Array.from({ length: 4 }, (_, i) => [T(new THREE.CapsuleGeometry(0.05, 0.25, 3, 6), Math.cos(i * 2) * 0.12, 0.75, Math.sin(i * 2) * 0.12, 0, i, Math.PI / 2), 0xc0d0d8])]) },
};

function humanGroup(shirt, shorts, skin, kind) {
  const g = new THREE.Group(), M = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }), sk = M(skin);
  const leg = (s) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.75, 4, 8), M(shorts)); m.position.set(s * 0.12, 0.47, 0); return m; };
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.48, 4, 10), M(shirt)); torso.position.y = 1.2; torso.scale.z = 0.7;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), sk); head.position.y = 1.67;
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 16), M(0xe8d8a0)); hat.position.y = 1.76; const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.12, 12), hat.material); crown.position.y = 1.82;
  g.add(leg(-1), leg(1), torso, head, hat, crown);
  const arm = s => { const p = new THREE.Group(); p.position.set(s * 0.26, 1.42, 0); const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.55, 4, 8), sk); a.position.y = -0.3; p.add(a); g.add(p); return p; };
  g.userData.armL = arm(-1); g.userData.armR = arm(1);
  const tool = kind === 'net'
    ? (() => { const t = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.8), M(0x8a6a3a)); pole.position.y = -0.9; const net = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.02, 6, 16), M(0x303030)); net.position.y = -1.9; const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 6, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x303030, wireframe: true })); mesh.position.y = -1.9; mesh.rotation.x = Math.PI; t.add(pole, net, mesh); return t; })()
    : (() => { const t = new THREE.Group(); const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.02, 3), M(0x202020)); rod.position.y = -1.5; const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10), M(0xb0b0b0)); reel.rotation.z = Math.PI / 2; reel.position.y = -0.3; t.add(rod, reel); return t; })();
  tool.position.y = -0.55; g.userData.armR.add(tool); g.userData.tool = tool;
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}
function palmGeo() {
  const parts = [], segs = 10;
  for (let i = 0; i < segs; i++) { const t = i / segs, g = new THREE.CylinderGeometry(0.17 - t * 0.05, 0.19 - t * 0.05, 0.85, 8); parts.push([T(g, Math.pow(t, 2) * 1.6, 0.42 + i * 0.82, 0, 0, 0, -t * 0.35), i % 2 ? 0x8a6a48 : 0x7a5a3a]); }
  for (let k = 0; k < 9; k++) {
    const f = new THREE.PlaneGeometry(0.45, 3, 1, 8), p = f.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 1.5; p.setZ(i, -y * y * 0.12); p.setX(i, p.getX(i) * Math.sin((y / 3) * Math.PI)); }
    f.translate(0, 1.5, 0); f.rotateX(-1.1); f.rotateY(k * 0.7); f.translate(1.6, 8.3, 0); parts.push([f, k % 2 ? 0x3a7a28 : 0x4a8a30]);
  }
  return colored(parts);
}
function umbrellaGeo(c) {
  return colored([[T(new THREE.CylinderGeometry(0.025, 0.025, 2.3), 0, 1.15, 0), 0xe8e8e8], [T(new THREE.ConeGeometry(1.25, 0.4, 12, 1, true), 0, 2.3, 0), c], [T(new THREE.BoxGeometry(1.8, 0.02, 0.8), 0.6, 0.01, 0.9), c]]);
}
function signTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#3a2210'; x.fillRect(0, 0, 512, 128); x.strokeStyle = '#f0c060'; x.lineWidth = 6; x.strokeRect(6, 6, 500, 116);
  x.fillStyle = '#ffe080'; x.font = 'bold 64px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('PIÑA COLADAS', 256, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function coladaGeo() {
  // hurricane glass: lathe profile
  const pts = [[0.0, 0], [0.18, 0], [0.04, 0.03], [0.03, 0.15], [0.09, 0.22], [0.12, 0.33], [0.08, 0.42], [0.12, 0.55]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 20);
}

export class Land {
  constructor(scene, renderer) { this.scene = scene; this.r = renderer; this.group = new THREE.Group(); scene.add(this.group); this.reflectors = []; }
  clear() { for (const o of [...this.group.children]) { this.group.remove(o); o.traverse(c => { if (c.geometry) c.geometry.dispose(); }); } for (const r of this.reflectors) r.dispose(); this.reflectors = []; for (const l of this.lights || []) this.scene.remove(l); this.lights = []; }
  build(quality) {
    this.clear(); const G = this.group, sc = this.scene;
    sc.background = new THREE.Color(0x8ac8f0); sc.fog = new THREE.Fog(0xcfe4f0, 40, 260);
    // sky dome with sun
    const sun = new THREE.Vector3(-0.35, 0.42, 0.84).normalize(); this.sunDir = sun;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSun: { value: sun } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position.z = gl_Position.w*0.9999; }',
      fragmentShader: `uniform vec3 uSun; varying vec3 vD; void main(){ float y = max(vD.y, 0.0); vec3 c = mix(vec3(0.95,0.85,0.75), vec3(0.25,0.5,0.9), pow(y, 0.45)); float s = max(dot(vD, uSun), 0.0);
        c += vec3(1.0,0.8,0.5) * pow(s, 8.0) * 0.6 + vec3(1.0,0.95,0.85) * pow(s, 900.0) * 30.0; if (vD.y < 0.0) c = vec3(0.6,0.7,0.75); gl_FragColor = vec4(c, 1.0); }` }));
    G.add(sky);
    const pm = new THREE.PMREMGenerator(this.r), es = new THREE.Scene(); es.add(sky.clone()); sc.environment = pm.fromScene(es, 0.02).texture; sc.environmentIntensity = 0.7;
    const hemi = new THREE.HemisphereLight(0xbfe0ff, 0xd8c098, 0.9), dir = new THREE.DirectionalLight(0xfff0d8, 3.2); dir.position.copy(sun).multiplyScalar(80);
    if (quality > 0) { dir.castShadow = true; dir.shadow.mapSize.set(quality > 1 ? 1024 : 512, quality > 1 ? 1024 : 512); const c = dir.shadow.camera; c.left = c.bottom = -30; c.right = c.top = 30; c.far = 200; dir.shadow.bias = -0.0004; dir.shadow.normalBias = 0.05; }
    sc.add(hemi, dir, dir.target); this.lights = [hemi, dir, dir.target]; this.dir = dir;
    // sand
    const st = sandTex('beach'), g = new THREE.PlaneGeometry(140, 260, 160, 300); g.rotateX(-Math.PI / 2); g.translate(0, 0, -60);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundAt(p.getX(i), p.getZ(i)));
    g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 140 / 4, uv.getY(i) * 260 / 4);
    const sandM = new THREE.MeshStandardMaterial({ ...st, roughness: 1, normalScale: new THREE.Vector2(1.5, 1.5) });
    // wet sand darkens and turns glossy near the waterline and the pools
    sandM.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = position.y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat wet = smoothstep(0.25, -0.05, vH); roughnessFactor = mix(roughnessFactor, 0.12, wet); diffuseColor.rgb *= mix(1.0, 0.55, wet);');
    };
    const sand = new THREE.Mesh(g, sandM); sand.receiveShadow = true; G.add(sand);
    // the Pacific and the tide pools: one planar-reflection water plane at sea level
    const water = makeWater(700, { y: -0.04, up: true, mode: 2, res: quality > 1 ? 512 : 256, sky: 0xbfe0ff, deep: 0x1a5a6a, fog: 0.004, fogCol: 0xcfe4f0, refl: 1, scale: 1.5 });
    G.add(water); this.reflectors.push(water); this.water = water;
    // instanced props: palms, umbrellas and towels, rocks
    const inst = (geo, mat, list) => { const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(); list.forEach(([x, z, s, r], i) => { M.compose(V().set(x, groundAt(x, z), z), Q.setFromEuler(new THREE.Euler(0, r, 0)), S.setScalar(s)); m.setMatrixAt(i, M); }); m.castShadow = m.receiveShadow = true; G.add(m); return m; };
    const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
    inst(palmGeo(), vc, Array.from({ length: 26 }, () => [pick([-1, 1]) * rnd(15, 32), rnd(-120, -8), rnd(0.8, 1.2), rnd(0, TAU)]));
    for (const c of [0xe83a3a, 0x2a7ad8, 0xf0c020, 0x3ab07a]) inst(umbrellaGeo(c), vc, Array.from({ length: 6 }, () => [rnd(-HALF_W + 3, HALF_W - 3), rnd(-88, -10), 1, rnd(0, TAU)]));
    inst(new THREE.DodecahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ ...rockTex(), roughness: 0.85 }), Array.from({ length: 30 }, () => { const a = pick(POOLS); return [a[0] + rnd(-4, 4), a[1] + rnd(-4, 4), rnd(0.2, 0.7), rnd(0, TAU)]; }));
    // lifeguard tower
    const tw = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.8 }); const hut = new THREE.Mesh(new THREE.BoxGeometry(3, 2.2, 2.6), new THREE.MeshStandardMaterial({ color: 0x4ab0e0, roughness: 0.6 })); hut.position.y = 3.6; tw.add(hut);
    for (const [x, z] of [[-1.2, -1], [1.2, -1], [-1.2, 1], [1.2, 1]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.6, 0.15), wood); l.position.set(x, 1.3, z); tw.add(l); }
    tw.position.set(14, groundAt(14, -36), -36); tw.traverse(m => m.isMesh && (m.castShadow = true)); G.add(tw);
    this.buildBar(G, quality);
    // food: one instanced mesh per kind
    this.food = []; this.foodMesh = {}; const foodM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
    for (const [k, f] of Object.entries(FOOD)) { const m = new THREE.InstancedMesh(f.geo(), foodM, 40); m.count = 0; m.castShadow = true; m.frustumCulled = false; G.add(m); this.foodMesh[k] = m; }
    for (let i = 0; i < 80; i++) this.addFood(pick(['crab', 'crab', 'hotdog', 'fries', 'icecream', 'taco', 'melon']), rnd(-HALF_W + 2, HALF_W - 2), rnd(-92, -2));
    // fishermen
    this.fishers = []; this.lineGeo = new THREE.BufferGeometry(); this.lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 6), 3));
    G.add(new THREE.LineSegments(this.lineGeo, new THREE.LineBasicMaterial({ color: 0xf0f0f0 })));
    for (let i = 0; i < 8; i++) this.addFisher(rnd(-HALF_W + 4, HALF_W - 4), -12 - i * 10 + rnd(-3, 3), i % 3 === 2 ? 'net' : 'rod');
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide });
    this.hydrate = 100; this.drunk = 0; this.sipping = null; this.extraT = 25;
    return this;
  }
  buildBar(G, quality) {
    const bar = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ ...rockTex(), color: 0x8a5a30, roughness: 0.7 }), bamboo = new THREE.MeshStandardMaterial({ color: 0xc8a860, roughness: 0.6 });
    const front = new THREE.Mesh(new THREE.BoxGeometry(8, 1.1, 1), wood); front.position.set(0, 0.55, 0); bar.add(front);
    for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 8), bamboo); b.position.set(-3.8 + i * 0.69, 0.55, 0.52); bar.add(b); }
    for (const x of [-3.6, 3.6]) for (const z of [-2.5, 0.3]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 8), bamboo); post.position.set(x, 1.8, z); bar.add(post); }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.4, 1.8, 4, 1, true), new THREE.MeshStandardMaterial({ color: 0xb89a58, roughness: 1, side: THREE.DoubleSide })); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.65); roof.position.set(0, 4.3, -1.1); bar.add(roof);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshStandardMaterial({ map: signTex(), emissive: 0xffffff, emissiveMap: signTex(), emissiveIntensity: 0.6 })); sign.position.set(0, 3.25, 0.4); bar.add(sign);
    // string lights: emissive bulbs that bloom
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffd080, emissive: 0xffb050, emissiveIntensity: 2 }), 24), M = new THREE.Matrix4();
    for (let i = 0; i < 24; i++) { const t = i / 23; M.makeTranslation(-3.6 + t * 7.2, 3.5 - Math.sin(t * Math.PI) * 0.4, 0.4); bulbs.setMatrixAt(i, M); } bar.add(bulbs);
    // lacquered bar top: a planar mirror
    const top = makeWater(0, { y: 1.12, up: true, mode: 1, circle: false, res: quality > 1 ? 256 : 128, sky: 0x000000, deep: 0x3a1a08, fog: 0.004, fogCol: 0xcfe4f0, refl: 0.65 });
    top.geometry.dispose(); top.geometry = new THREE.PlaneGeometry(8.2, 1.2); top.material.uniforms.uScale.value = 0.0; bar.add(top); this.reflectors.push(top);
    // three piña coladas waiting
    this.glasses = [];
    const glassM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.3, clearcoat: 1 }), drinkM = new THREE.MeshPhysicalMaterial({ color: 0xfff4d8, roughness: 0.6, sheen: 1 });
    for (let i = 0; i < 3; i++) {
      const gl = new THREE.Group(); gl.add(new THREE.Mesh(coladaGeo(), glassM)); const drink = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.04, 0.38, 14), drinkM); drink.position.y = 0.32; gl.add(drink);
      const pine = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 10, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xf8d040 })); pine.position.set(0.1, 0.55, 0); pine.rotation.x = Math.PI / 2; gl.add(pine);
      const umb = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.06, 8), new THREE.MeshStandardMaterial({ color: [0xff4080, 0x40c0ff, 0x80ff40][i], side: THREE.DoubleSide })); umb.position.set(-0.05, 0.72, 0); umb.rotation.z = 0.4; gl.add(umb);
      gl.position.set(-1.6 + i * 1.6, 1.13, 0.1); gl.scale.setScalar(1.6); bar.add(gl); this.glasses.push({ obj: gl, done: false });
    }
    bar.position.set(0, groundAt(0, BAR_Z), BAR_Z); bar.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    G.add(bar); this.bar = bar;
  }
  addFood(kind, x, z) { const f = FOOD[kind]; this.food.push({ kind, f, pos: V().set(x, groundAt(x, z), z), rot: rnd(0, TAU), len: f.len * rnd(0.9, 1.3), dir: rnd(0, TAU), t: 0 }); }
  addFisher(x, z, kind) {
    const g = humanGroup(pick([0xd84040, 0x3a6ab0, 0xf0f0f0, 0x6a8a3a, 0xe8a030]), pick([0x2a3a5a, 0x5a4a3a, 0x3a3a3a]), pick([0xe0b090, 0xa87050, 0x6a4028, 0xf0c8a8]), kind);
    g.position.set(x, groundAt(x, z), z); this.group.add(g);
    this.fishers.push({ g, kind, t: rnd(0, 4), state: 'idle', cd: rnd(2, 5), lure: V(), from: V(), target: V(), ring: null, down: 0 });
  }
  tip(fi) { return V().set(0, -3.1, 0).applyMatrix4(fi.g.userData.tool.matrixWorld); }
  update(dt, t, game, player) {
    this.water.material.uniforms.uTime.value = t;
    if (this.dir) { this.dir.target.position.set(player.pos.x, 0, player.pos.z - 8); this.dir.position.copy(this.dir.target.position).addScaledVector(this.sunDir, 80); }
    // food: crabs scuttle sideways and flee
    for (const f of this.food) {
      if (f.held) continue; f.t += dt;
      if (f.f.moves) { const d = Math.hypot(f.pos.x - player.pos.x, f.pos.z - player.pos.z); if (d < 4) f.dir = Math.atan2(f.pos.z - player.pos.z, f.pos.x - player.pos.x); else f.dir += (Math.random() - 0.5) * dt * 2;
        const sp = d < 4 ? 1.3 : 0.25; f.pos.x = clamp(f.pos.x + Math.cos(f.dir) * sp * dt, -HALF_W, HALF_W); f.pos.z += Math.sin(f.dir) * sp * dt; f.pos.y = groundAt(f.pos.x, f.pos.z); f.rot = f.dir + Math.PI / 2; }
    }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(), by = {};
    for (const f of this.food) (by[f.kind] || (by[f.kind] = [])).push(f);
    for (const [k, m] of Object.entries(this.foodMesh)) { const l = by[k] || []; m.count = Math.min(40, l.length); for (let i = 0; i < m.count; i++) { const f = l[i]; M.compose(f.pos, Q.setFromEuler(new THREE.Euler(0, f.rot + (k === 'crab' ? Math.sin(t * 20) * 0.05 : 0), 0)), S.setScalar(f.len)); m.setMatrixAt(i, M); } m.instanceMatrix.needsUpdate = true; }
    // fishermen
    this.extraT -= dt; if (this.extraT <= 0 && this.fishers.length < 14) { this.extraT = 22; this.addFisher(clamp(player.pos.x + rnd(-14, 14), -HALF_W + 3, HALF_W - 3), player.pos.z - rnd(14, 26), Math.random() < 0.35 ? 'net' : 'rod'); }
    const lp = this.lineGeo.attributes.position.array; let n = 0;
    for (const fi of this.fishers) {
      fi.t += dt; const g = fi.g, aR = g.userData.armR, d = Math.hypot(g.position.x - player.pos.x, g.position.z - player.pos.z);
      if (fi.down > 0) { fi.down -= dt; g.rotation.x = lerp(g.rotation.x, -Math.PI / 2, dt * 6); g.position.y = groundAt(g.position.x, g.position.z) + 0.2; continue; }
      g.rotation.x = lerp(g.rotation.x, 0, dt * 4); g.position.y = groundAt(g.position.x, g.position.z);
      g.rotation.y = lerp(g.rotation.y, Math.atan2(player.pos.x - g.position.x, player.pos.z - g.position.z), dt * (d < 18 ? 2 : 0.3));
      g.userData.armL.rotation.x = Math.sin(t * 1.3 + fi.t) * 0.1;
      if (fi.kind === 'net') {
        aR.rotation.x = fi.state === 'swing' ? lerp(-2.2, 0.6, clamp(fi.t / 0.5, 0, 1)) : -0.4 + Math.sin(t * 2) * 0.05;
        if (fi.state === 'swing' && fi.t > 0.4) { fi.state = 'idle'; fi.cd = 2.5; if (d < 2.8 && game.state === 'play') game.landHit(11, 'A netter swats you'); }
        fi.cd -= dt; if (fi.state === 'idle' && d < 3 && fi.cd <= 0) { fi.state = 'swing'; fi.t = 0; }
        if (d < 12 && d > 2.2) { const k = dt * 1.1 / d; g.position.x += (player.pos.x - g.position.x) * k; g.position.z += (player.pos.z - g.position.z) * k; }
        continue;
      }
      // rod: wind up, cast at where you are (a red ring marks it), line lands, hook if you are inside
      fi.cd -= dt;
      if (fi.state === 'idle') { aR.rotation.x = -0.6 + Math.sin(t + fi.t) * 0.05; if (fi.cd <= 0 && d < 16) { fi.state = 'wind'; fi.t = 0; fi.target.set(player.pos.x + player.vel.x * 0.8, 0, player.pos.z + player.vel.z * 0.8); fi.target.y = groundAt(fi.target.x, fi.target.z) + 0.02;
          fi.ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.25, 32), this.ringMat); fi.ring.rotation.x = -Math.PI / 2; fi.ring.position.copy(fi.target); this.group.add(fi.ring); } }
      else if (fi.state === 'wind') { aR.rotation.x = lerp(-0.6, -2.8, clamp(fi.t / 0.8, 0, 1)); if (fi.t > 0.8) { fi.state = 'cast'; fi.t = 0; fi.from.copy(this.tip(fi)); } }
      else if (fi.state === 'cast') {
        aR.rotation.x = lerp(-2.8, -0.8, clamp(fi.t / 0.25, 0, 1)); const k = clamp(fi.t / 1.1, 0, 1);
        fi.lure.lerpVectors(fi.from, fi.target, k); fi.lure.y += Math.sin(k * Math.PI) * 5;
        if (k >= 1) { fi.state = 'line'; fi.t = 0; if (fi.ring) { this.group.remove(fi.ring); fi.ring = null; }
          if (Math.hypot(player.pos.x - fi.target.x, player.pos.z - fi.target.z) < 1.25 + LAND_L * 0.15 && game.state === 'play') game.landHooked(fi); }
      } else if (fi.state === 'line') { if (fi.t > 1.6 && !fi.hooked) { fi.state = 'idle'; fi.cd = rnd(3, 6); } }
      if (fi.ring) fi.ring.material.opacity = 0.4 + 0.4 * Math.sin(t * 12);
      if ((fi.state === 'cast' || fi.state === 'line') && n < 15) { const a = this.tip(fi), b = fi.hooked ? player.pos.clone().add(V(0, -0.5, 0)) : fi.lure; lp.set([a.x, a.y, a.z, b.x, b.y, b.z], n * 6); n++; }
    }
    this.lineGeo.setDrawRange(0, n * 2); this.lineGeo.attributes.position.needsUpdate = true;
  }
  pickFood(origin, dir, reach) {
    let best = null, bs = 1e9; const v = V();
    for (const f of this.food) { if (f.held) continue; v.subVectors(f.pos, origin); const d = v.length(); if (d > reach + 1) continue; const ang = Math.acos(clamp(v.dot(dir) / d, -1, 1)); if (ang < 0.45 && ang + d * 0.05 < bs) { bs = ang + d * 0.05; best = f; } }
    return best;
  }
  pickGlass(origin, dir, reach) { for (const g of this.glasses) { if (g.done) continue; const p = g.obj.getWorldPosition(V()), v = p.clone().sub(origin), d = v.length(); if (d < reach + 1.5 && v.dot(dir) / d > 0.85) return g; } return null; }
  inWater(p) { return groundAt(p.x, p.z) < -0.03; }
}
