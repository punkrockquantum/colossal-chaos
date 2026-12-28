// Colossal Chaos: you, seen from inside. The camera sits at the squid's eye; its arms and
// tentacles are real geometry in the world, lagging behind with water drag when you turn, bundling
// when you jet, shooting out to strike, wrapping prey and grappling foes. Skin has PBR detail maps
// and live chromatophores that ripple colour along the arms the way real cephalopods do.
import * as THREE from 'three';
import { skinTex } from './textures.js';
import { clamp, lerp, TAU, damp } from './data.js';

const N = 22, R = 10; // points per arm, sides of the tube
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function armMaterial(ceph) {
  const t = skinTex(ceph.skin);
  const m = new THREE.MeshPhysicalMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 0.42, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.2, envMapIntensity: 0.35, side: THREE.FrontSide, normalScale: new THREE.Vector2(0.8, 0.8) });
  m.userData.u = { uRim: { value: 0 }, uTime: { value: 0 }, uChroma: { value: 0.5 }, uAlarm: { value: 0 }, uTipGlow: { value: ceph.body === 'vampire' ? 4 : 0 }, uGlowCol: { value: new THREE.Color(ceph.glow) }, uRings: { value: ceph.rings ? 1 : 0 }, uBand: { value: ceph.band ? 1 : 0 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uRim, uTime, uChroma, uAlarm, uTipGlow, uRings, uBand; uniform vec3 uGlowCol;`).replace('#include <map_fragment>', `#include <map_fragment>
      float sA = vMapUv.x / 4.0;
      // passing-cloud display: dark bands of expanded chromatophores travel down the arms
      float wave = sin(vMapUv.x * 9.0 - uTime * 4.0 + sin(vMapUv.y * 6.283) * 1.5);
      diffuseColor.rgb *= 1.0 - uChroma * smoothstep(0.2, 0.9, wave) * 0.45;
      if (uBand > 0.5) diffuseColor.rgb *= 0.35 + 0.65 * step(0.0, sin(sA * 40.0));
      float ringMask = 0.0;
      if (uRings > 0.5) { vec2 g = fract(vec2(sA * 26.0, vMapUv.y * 4.0)) - 0.5; float d = length(g); ringMask = smoothstep(0.32, 0.26, d) - smoothstep(0.22, 0.16, d); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05,0.06,0.1), ringMask * 0.6); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // a faint rim of light so your own body reads against the black water
      float fres = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.5);
      totalEmissiveRadiance += (diffuseColor.rgb * 0.6 + vec3(0.04, 0.06, 0.08)) * uRim * (0.25 + 1.6 * fres);
      totalEmissiveRadiance += uGlowCol * uTipGlow * smoothstep(0.9, 1.0, sA);
      totalEmissiveRadiance += vec3(0.1, 0.45, 1.0) * ringMask * (0.3 + 4.0 * uAlarm);`);
  };
  m.customProgramCacheKey = () => 'arm';
  return m;
}

class Arm {
  constructor(mat, opts) {
    Object.assign(this, opts);
    this.pts = Array.from({ length: N }, V); this.vel = Array.from({ length: N }, V); this.init = false;
    const n = N * (R + 1), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const uv = new Float32Array(n * 2), idx = [];
    for (let i = 0; i < N; i++) for (let j = 0; j <= R; j++) { uv[(i * (R + 1) + j) * 2] = (i / (N - 1)) * 4; uv[(i * (R + 1) + j) * 2 + 1] = j / R; }
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    this.T = Array.from({ length: N }, V); this.Nm = Array.from({ length: N }, V); this.B = Array.from({ length: N }, V); this.rad = new Float32Array(N);
  }
  radiusAt(s, L) {
    const base = this.thick * L;
    if (this.tent) return base * (0.45 + (s > 0.78 ? 0.9 * Math.sin((s - 0.78) / 0.22 * Math.PI) : 0)) * (1 - s * 0.3) + 0.0015 * L;
    return base * (0.12 + 0.88 * Math.pow(1 - s, 0.65)) + 0.0008 * L;
  }
  // Tube along the points, parallel-transport frames so it never twists.
  rebuild(L, inward) {
    const p = this.pts, T = this.T, Nm = this.Nm, B = this.B, pos = this.mesh.geometry.attributes.position.array, nor = this.mesh.geometry.attributes.normal.array;
    for (let i = 0; i < N; i++) T[i].subVectors(p[Math.min(N - 1, i + 1)], p[Math.max(0, i - 1)]).normalize();
    Nm[0].copy(inward).addScaledVector(T[0], -inward.dot(T[0])).normalize();
    for (let i = 1; i < N; i++) { Nm[i].copy(Nm[i - 1]).addScaledVector(T[i], -Nm[i - 1].dot(T[i])).normalize(); }
    const c = V();
    for (let i = 0; i < N; i++) {
      B[i].crossVectors(T[i], Nm[i]); const r = (this.rad[i] = this.radiusAt(i / (N - 1), L));
      for (let j = 0; j <= R; j++) {
        const a = (j / R) * TAU, ca = Math.cos(a), sa = Math.sin(a), k = (i * (R + 1) + j) * 3;
        // squash the oral side flat, where the suckers sit
        const flat = ca > 0 ? 0.7 : 1;
        c.copy(Nm[i]).multiplyScalar(ca * flat).addScaledVector(B[i], sa);
        pos[k] = p[i].x + c.x * r; pos[k + 1] = p[i].y + c.y * r; pos[k + 2] = p[i].z + c.z * r;
        c.normalize(); nor[k] = c.x; nor[k + 1] = c.y; nor[k + 2] = c.z;
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.normal.needsUpdate = true;
  }
}

export class Player {
  constructor(scene, camera) {
    this.scene = scene; this.camera = camera; this.group = new THREE.Group(); scene.add(this.group);
    this.pos = V(); this.vel = V(); this.yaw = 0; this.pitch = 0; this.roll = 0; this.L = 0.3;
    this.basis = new THREE.Matrix4(); this.quat = new THREE.Quaternion(); this.fwd = V();
    this.lamp = new THREE.SpotLight(0xffffff, 0, 20, 0.42, 0.7, 1.6); this.lamp.position.set(0, 0, 0); this.lampTarget = new THREE.Object3D(); this.lamp.target = this.lampTarget;
    this.fill = new THREE.PointLight(0xffffff, 0, 3, 2);
    scene.add(this.lamp, this.lampTarget, this.fill);
    this.mode = 'swim'; this.view = 'fp'; this.strike = null; this.hold = null; this.grip = null; this.t = 0; this.walk = 0;
  }
  setCeph(ceph) {
    for (const a of this.arms || []) { this.group.remove(a.mesh); a.mesh.geometry.dispose(); }
    if (this.suckers) { this.group.remove(this.suckers); this.group.remove(this.hooks); }
    this.ceph = ceph; this.mat = armMaterial(ceph); this.arms = [];
    const b = ceph.body, nArms = 8, hasTent = b === 'squid' || b === 'cuttle' || b === 'vampire';
    const armLen = { squid: 0.32, cuttle: 0.18, octopus: 0.72, vampire: 0.38 }[b] * (ceph.id === 'blue' ? 0.7 : 1);
    const thick = { squid: 0.019, cuttle: 0.022, octopus: 0.024, vampire: 0.017 }[b] * (ceph.id === 'mimic' ? 0.7 : 1);
    // Arms sit in a ring around the mouth; from the eye they spread mostly sideways and down.
    for (let j = 0; j < nArms; j++) {
      const a = Math.PI * 0.5 + (j + 0.5) / nArms * TAU;
      this.arms.push(new Arm(this.mat, { a, len: armLen * (1 - 0.12 * Math.abs(Math.sin(a))), thick, tent: false, j }));
    }
    if (hasTent) for (const sg of [-1, 1]) this.arms.push(new Arm(this.mat, { a: -Math.PI / 2 + sg * 0.35, len: b === 'vampire' ? 0.75 : b === 'cuttle' ? 0.45 : 0.62, thick: b === 'vampire' ? 0.006 : 0.009, tent: true, j: 8 + (sg > 0 ? 1 : 0) }));
    for (const a of this.arms) this.group.add(a.mesh);
    // suckers on every arm (toothed rings), swivelling hooks on a colossal's arms and clubs
    const per = 9, nS = this.arms.length * per;
    this.suckers = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.45, 6, 10), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(ceph.skin[2]).lerp(new THREE.Color(0xf4e8e0), 0.6), roughness: 0.3, clearcoat: 1 }), nS);
    this.suckers.frustumCulled = false; this.group.add(this.suckers);
    this.hooks = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 2.2, 6).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.25, metalness: 0.1 }), this.arms.length * 4);
    this.hooks.frustumCulled = false; this.hooks.visible = ceph.id === 'colossal'; this.group.add(this.hooks);
    this.lamp.color.set(ceph.glow); this.fill.color.set(ceph.glow);
    this.buildBody(ceph);
    for (const a of this.arms) a.init = false;
  }
  look() { this.quat.setFromEuler(new THREE.Euler(this.pitch, this.yaw, this.roll, 'YXZ')); this.fwd.set(0, 0, -1).applyQuaternion(this.quat); return this.fwd; }
  setCamera(shake, land) {
    this.look(); this.basis.compose(this.pos, this.quat, new THREE.Vector3(1, 1, 1));
    const c = this.camera; c.position.copy(this.pos); c.quaternion.copy(this.quat);
    const b = this.battle; this.bk = clamp((this.bk || 0) + (b ? 1 : -1) * 0.06, 0, 1);
    if (b || this.bk > 0) this.battleCam = this.battleCam || new THREE.PerspectiveCamera();
    if (b) { // battle camera: side-on, framing both animals, slowly circling
      const mid = V().addVectors(this.pos, b.foe).multiplyScalar(0.5), ax = V().subVectors(b.foe, this.pos), span = ax.length() + b.len * 0.5 + this.L;
      const side = V(-ax.z, 0, ax.x).normalize(), ang = Math.sin(performance.now() / 4000) * 0.5, cam = this.battleCam;
      side.applyAxisAngle(V(0, 1, 0), ang); cam.position.copy(mid).addScaledVector(side, Math.max(span * 0.9, this.L * 2)).add(V(0, span * 0.22, 0));
      if (this.floorFn) cam.position.y = Math.max(cam.position.y, this.floorFn(cam.position.x, cam.position.z) + 0.3 * this.L);
      cam.up.set(0, 1, 0); cam.lookAt(mid); this.lastMid = mid;
    }
    if (this.view === 'chase') { // behind and above the squid, looking past it
      // The camera keeps its own heading, which follows the squid's lazily, so the view doesn't
      // spin while you steer; it also leans only half as much as the squid dives or climbs.
      const L = land ? this.L * 1.2 : this.L, cy = this.camYaw ?? this.yaw, cp = this.pitch * 0.5;
      const cf = V(-Math.sin(cy) * Math.cos(cp), Math.sin(cp), -Math.cos(cy) * Math.cos(cp)), upv = V(0, 1, 0);
      c.position.addScaledVector(cf, -1.0 * L).addScaledVector(upv, 0.72 * L);
      if (this.floorFn) c.position.y = Math.max(c.position.y, this.floorFn(c.position.x, c.position.z) + 0.15 * L);
      c.up.copy(upv); c.lookAt(V().copy(this.pos).addScaledVector(cf, 0.6 * L));
    }
    if (shake > 0) { c.position.x += (Math.random() - 0.5) * shake * this.L * 0.05; c.position.y += (Math.random() - 0.5) * shake * this.L * 0.05; c.rotateZ((Math.random() - 0.5) * shake * 0.03); }
    if (this.bk > 0 && this.battleCam) { const e = this.bk * this.bk * (3 - 2 * this.bk); c.position.lerp(this.battleCam.position, e); c.quaternion.slerp(this.battleCam.quaternion, e); }
    c.near = Math.max(0.004, this.L * 0.012); c.updateProjectionMatrix(); c.updateMatrixWorld();
    // light organs: a beam ahead, and a soft fill on your own arms
    const lt = V().set(0, 0.02, -1).applyQuaternion(this.quat);
    this.lamp.position.copy(this.pos).addScaledVector(lt, this.L * (this.view === 'chase' ? 0.6 : 0.08)); this.lampTarget.position.copy(this.pos).addScaledVector(lt, 10); this.lampTarget.updateMatrixWorld();
    this.fill.position.copy(V().set(0, this.view === 'chase' ? 0.7 : 0.02, this.view === 'chase' ? -0.1 : -0.12).multiplyScalar(this.L).applyMatrix4(this.basis)); this.fill.distance = this.L * (this.view === 'chase' ? 2.6 : 1.4);
  }
  // Where an arm point wants to be, in the eye's local frame (metres). Squid swim mantle-first:
  // the mantle leads, so at rest the arms trail behind the head. They swing forward to strike,
  // hold and wrestle. On land they walk out in front.
  local(a, s, t, out) {
    const L = this.L, m = this.mode, len = a.len * L, ring = 0.03 * L;
    if (m === 'walk') {
      const cy = -0.15 * L, cz = -0.1 * L, ang = a.a + Math.sin(t * 0.9 + a.j * 1.7) * 0.12 * s;
      const r = ring + s * len * 0.45, ground = -this.eyeH, ph = this.walk * 2 + a.j * 0.785, lift = Math.max(0, Math.sin(ph)) * 0.08 * L, k = s * s;
      out.set(Math.cos(ang) * r * 1.6, lerp(cy + Math.sin(ang) * r * 0.5, ground + lift * s, k), cz - s * len * (0.9 + 0.5 * k) - Math.cos(ph) * 0.06 * L * k);
      return out;
    }
    const jet = m === 'jet', ang = a.a + Math.sin(t * 0.9 + a.j * 1.7) * 0.1 * s;
    const spread = jet ? 0.03 : 0.14 + 0.05 * Math.sin(t * 0.6 + a.j), r = ring + s * len * spread;
    out.set(Math.cos(ang) * r * 1.1, -0.1 * L + Math.sin(ang) * r * 0.8, 0.05 * L + s * len * (jet ? 1.02 : 0.95));
    const w = Math.sin(t * (jet ? 6 : 1.8) + a.j * 1.9 - s * 5) * (jet ? 0.01 : 0.045) * len * s;
    out.x += w * -Math.sin(ang); out.y += w * Math.cos(ang);
    return out;
  }
  // Mantle and fins: what you see of your own body ahead of you (and all of it in chase view).
  buildBody(ceph) {
    if (this.body) { this.group.remove(this.body); this.body.traverse(o => o.geometry && o.geometry.dispose()); }
    // Body plans in units of total length L, measured from the head forward along the mantle.
    // Colossal squid: a broad, barrel-like mantle about half the animal's length, with a pair of
    // short, rounded fins at the very tip that meet in a heart shape, and the largest eyes of any animal.
    const P = {
      colossal: { len: 0.5, rad: 0.115, taper: 2.2, fin: [0.19, 0.135, 'heart'], head: 0.085, eye: 0.042 },
      humboldt: { len: 0.5, rad: 0.075, taper: 1.4, fin: [0.24, 0.09, 'rhomb'], head: 0.06, eye: 0.03 },
      cuttle: { len: 0.32, rad: 0.11, taper: 4, fin: [0.3, 0.035, 'skirt'], head: 0.075, eye: 0.03 },
      vampire: { len: 0.28, rad: 0.1, taper: 3, fin: [0.08, 0.07, 'ear'], head: 0.07, eye: 0.04 },
      octopus: { len: 0.22, rad: 0.11, taper: 3.5, fin: null, head: 0.08, eye: 0.025 },
    }, B = P[ceph.id] || P[ceph.body] || P.colossal;
    const prof = t => B.rad * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)), 0.35) * (1 - Math.pow(t, B.taper)) + 0.004;
    const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector2(Math.max(0.001, prof(t)), t * B.len)); }
    const g = new THREE.LatheGeometry(pts, 28); g.rotateX(-Math.PI / 2); g.scale(1, 0.9, 1);
    const body = new THREE.Group(), mantle = new THREE.Mesh(g, this.mat); mantle.castShadow = true; body.add(mantle);
    const head = new THREE.Mesh(new THREE.SphereGeometry(B.head, 18, 14), this.mat); head.scale.set(1.05, 0.85, 0.9); head.position.set(0, 0, 0.035); body.add(head);
    const eyeM = new THREE.MeshPhysicalMaterial({ color: 0x07070c, roughness: 0.04, clearcoat: 1, emissive: new THREE.Color(ceph.glow), emissiveIntensity: 0.02 });
    for (const sg of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(B.eye, 16, 12), eyeM); e.position.set(sg * B.head * 0.82, B.head * 0.15, 0.04); body.add(e); }
    this.fins = [];
    if (B.fin) for (const sg of [-1, 1]) {
      const [fl, fw, kind] = B.fin, y1 = B.len * 0.99, y0 = kind === 'skirt' ? B.len * 0.05 : kind === 'ear' ? B.len * 0.7 : y1 - fl, sh = new THREE.Shape();
      // outline in (sideways, along the mantle): root along the mantle, rounded outer edge
      sh.moveTo(0, y0);
      if (kind === 'heart') { sh.bezierCurveTo(fw * 0.7, y0 - fl * 0.12, fw * 1.05, y0 + fl * 0.35, fw * 0.8, y0 + fl * 0.7); sh.quadraticCurveTo(fw * 0.45, y1 + fl * 0.02, 0, y1); }
      else if (kind === 'rhomb') { sh.lineTo(fw, y0 + fl * 0.55); sh.lineTo(0, y1); }
      else if (kind === 'ear') { sh.bezierCurveTo(fw, y0, fw * 1.1, y0 + fl, 0, y0 + fl); }
      else { sh.bezierCurveTo(fw, y0, fw, y1, 0, y1); }
      sh.lineTo(0, y0);
      const fg = new THREE.ShapeGeometry(sh, 16); if (sg < 0) { fg.scale(-1, 1, 1); const ix = fg.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t; } } fg.rotateX(-Math.PI / 2);
      const nrm = fg.attributes.normal; for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
      const uv = fg.attributes.uv, ps = fg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.35 + Math.abs(ps.getX(i)) * 3, -ps.getZ(i) * 3); // same skin as the mantle
      const f = new THREE.Mesh(fg, this.mat); this.mat.side = THREE.DoubleSide; body.add(f); this.fins.push([f, sg]);
    }
    this.body = body; this.group.add(body);
  }
  updateBody(t) {
    if (!this.body) return; const L = this.L;
    this.body.visible = this.mode !== 'walk' || this.view === 'chase';
    this.body.position.copy(V().set(0, -0.1 * L, 0.02 * L).applyMatrix4(this.basis)); this.body.quaternion.copy(this.quat); this.body.scale.setScalar(L);
    const flap = this.mode === 'jet' ? 0.02 : 0.08 + 0.18 * Math.sin(t * 2.2);
    for (const [f, sg] of this.fins) f.rotation.z = sg * flap;
  }
  updateArms(dt, t, world) {
    if (!this.arms) return; this.updateBody(t);
    this.t = t; this.mat.userData.u.uTime.value = t;
    const inv = this.basis, tmp = V(), loc = V(), L = this.L, inward = V(), center = V(0, -0.12 * L, -0.25 * L).applyMatrix4(inv);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(), up = V(0, 1, 0); let si = 0, hi = 0;
    for (const a of this.arms) {
      let target = null, ext = 0, wrap = null, wrapR = 0;
      if (a.tent && this.strike) { target = this.strike.pt; ext = this.strike.e; }
      if (this.hold && !a.tent) { wrap = this.hold.pt; wrapR = this.hold.r; }
      if (this.hold && a.tent) { wrap = this.hold.pt; wrapR = this.hold.r * 1.1; }
      if (this.grip) { wrap = this.grip.pt; wrapR = this.grip.r; }
      const root = this.local(a, 0, t, V()).applyMatrix4(inv);
      for (let i = 0; i < N; i++) {
        const s = i / (N - 1); this.local(a, s, t, loc).applyMatrix4(inv);
        if (target) {
          // the tentacles whip out from behind, under the mantle, and forward to the target
          const u = s, ctrl = V().set(a.a > 0 ? 0.12 * L : -0.12 * L, -0.25 * L, -0.15 * L).applyMatrix4(inv), end = V().copy(root).lerp(target, ext);
          tmp.copy(root).multiplyScalar((1 - u) * (1 - u)).addScaledVector(ctrl, 2 * u * (1 - u)).addScaledVector(end, u * u); loc.lerp(tmp, clamp(ext * 1.5, 0, 1));
        }
        if (wrap) {
          // reach out, then coil around the held body
          const k = clamp((s - 0.25) / 0.5, 0, 1), ang = a.a + s * 5 + t * (this.grip ? 3 : 1);
          tmp.set(Math.cos(ang) * wrapR, Math.sin(ang) * wrapR, 0).applyQuaternion(this.quat).add(wrap);
          loc.lerp(tmp, k * (this.grip ? 0.95 : 0.85));
        }
        // water drag: tips lag, roots are fixed to the head
        const p = a.pts[i];
        if (!a.init || i === 0) p.copy(loc);
        else { const k = (this.grip || target ? 30 : 8) + (1 - s) * 45; p.lerp(loc, 1 - Math.exp(-k * dt)); }
        if (world && world.floorY != null) { const fy = world.floorAt(p.x, p.z) + a.thick * L * 0.5; if (p.y < fy) p.y = fy; }
      }
      a.init = true;
      inward.subVectors(center, root).normalize();
      a.rebuild(L, inward);
      // suckers along the oral side, hooks near the tips
      for (let k = 0; k < 9; k++) {
        const i = Math.round(lerp(a.tent ? 15 : 3, N - 2, k / 8)), r = a.rad[i];
        tmp.copy(a.pts[i]).addScaledVector(a.Nm[i], r * 0.72);
        Q.setFromUnitVectors(V(0, 0, 1), a.Nm[i]); S.setScalar(r * (a.tent ? 0.38 : 0.24));
        M.compose(tmp, Q, S); this.suckers.setMatrixAt(si++, M);
      }
      for (let k = 0; k < 4; k++) {
        const i = N - 3 - k * 2, r = a.rad[i];
        tmp.copy(a.pts[i]).addScaledVector(a.Nm[i], r * 0.8); Q.setFromUnitVectors(V(0, 0, 1), V().copy(a.T[i]).negate().addScaledVector(a.Nm[i], 0.6).normalize()); S.setScalar(r * 0.4);
        M.compose(tmp, Q, S); this.hooks.setMatrixAt(hi++, M);
      }
    }
    this.suckers.instanceMatrix.needsUpdate = true; this.hooks.instanceMatrix.needsUpdate = true;
  }
  // Tentacle tip position (for picking up what was struck).
  tip() { const a = this.arms.find(x => x.tent) || this.arms[0]; return a.pts[N - 1]; }
}
