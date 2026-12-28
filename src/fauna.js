// Colossal Chaos: everything alive that is not you. One InstancedMesh per species (procedural
// instancing: each fish has its own size, swim phase and tail-beat speed fed to the shader), simple
// 3D steering for each behaviour, predators that track your noise, and fishing boats with live bait.
import * as THREE from 'three';
import { SPECIES, kit } from './creatures.js';
import { rnd, ri, pick, clamp, lerp, TAU } from './data.js';
import { ARENA } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3();
let uid = 1;

export class Fauna {
  constructor(scene) {
    this.scene = scene; this.meshes = {}; this.agents = []; this.schools = []; this.boats = [];
    this.lineGeo = new THREE.BufferGeometry(); this.lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(64 * 6), 3));
    this.lines = new THREE.LineSegments(this.lineGeo, new THREE.LineBasicMaterial({ color: 0xd8e8f0, transparent: true, opacity: 0.55 })); this.lines.frustumCulled = false; scene.add(this.lines);
    this.hookMesh = new THREE.InstancedMesh(new THREE.TorusGeometry(0.02, 0.004, 5, 10, Math.PI * 1.4), new THREE.MeshStandardMaterial({ color: 0xc0c8d0, metalness: 1, roughness: 0.15, emissive: 0x405060, emissiveIntensity: 1 }), 64);
    this.hookMesh.frustumCulled = false; scene.add(this.hookMesh);
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.S = V();
  }
  mesh(id) {
    let m = this.meshes[id];
    if (!m) {
      const sp = kit(id), cap = sp.school ? sp.school[1] * 4 : 14, g = sp._geo;
      g.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1));
      g.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(new Float32Array(cap).fill(1), 1));
      m = new THREE.InstancedMesh(g, sp._mat, cap); m.count = 0; m.frustumCulled = false; m.castShadow = !sp.jelly; m.receiveShadow = false;
      this.scene.add(m); this.meshes[id] = m; m.userData.cap = cap;
    }
    return m;
  }
  reset(lv, world) {
    this.lv = lv; this.world = world; this.agents = []; this.schools = []; this.boats.forEach(b => this.scene.remove(b.mesh)); this.boats = [];
    for (const m of Object.values(this.meshes)) m.count = 0;
    if (lv.land) return;
    for (const [id] of lv.prey) this.mesh(id);
    for (const id of lv.pred) this.mesh(id);
    this.mesh('whale');
  }
  yBounds(p, len) {
    const w = this.world, lo = w.floorY != null ? w.floorAt(p.x, p.z) + len * 0.4 + 0.2 : -80, hi = w.surface != null ? w.surface - len * 0.3 - 0.3 : 80;
    return [lo, hi];
  }
  count(id) { return this.agents.reduce((n, a) => n + (a.id === id), 0); }
  // Spawn a group of one species somewhere out in the gloom, beyond what you can see.
  spawnGroup(player, id, near) {
    const sp = SPECIES[id], m = this.mesh(id), free = m.userData.cap - this.count(id); if (free <= 0) return null;
    const vis = this.lv.vis, ang = rnd(0, TAU), d = near ?? rnd(vis * 0.75, vis * 1.25);
    const c = V().set(player.pos.x + Math.cos(ang) * d, player.pos.y + rnd(-0.25, 0.25) * d, player.pos.z + Math.sin(ang) * d);
    const [lo, hi] = this.yBounds(c, 1); c.y = clamp(c.y, lo + 1, hi - 1);
    const n = Math.min(free, sp.school ? ri(...sp.school) : 1), base = rnd(...sp.len);
    const school = n > 1 ? { c: c.clone(), v: V().set(rnd(-1, 1), rnd(-0.1, 0.1), rnd(-1, 1)).normalize(), id, n, flee: 0, R: base * Math.cbrt(n) * (sp.beh === 'ball' ? 1.4 : 2.2), spin: rnd(0.3, 0.7) * (Math.random() < 0.5 ? -1 : 1) } : null;
    if (school) this.schools.push(school);
    const out = [];
    for (let i = 0; i < n; i++) {
      const len = base * rnd(0.85, 1.15), off = school ? V().randomDirection().multiplyScalar(school.R * Math.cbrt(Math.random())) : V();
      off.y *= 0.5;
      const a = { uid: uid++, id, sp, len, pos: c.clone().add(off), vel: V().set(rnd(-1, 1), 0, rnd(-1, 1)).normalize().multiplyScalar(len), dir: V(1, 0, 0), off, school, phase: rnd(0, TAU), beat: 1, hp: 100, state: 'idle', t: rnd(0, 5), wander: V().randomDirection(), pred: !!sp.pred };
      a.dir.copy(a.vel).normalize(); this.agents.push(a); out.push(a);
    }
    return out;
  }
  spawnPredator(player, id, from) {
    const g = this.spawnGroup(player, id, from ?? this.lv.vis * 0.95); if (!g) return null; const a = g[0];
    a.state = 'hunt'; a.t = 0; a.patience = rnd(25, 45); return a;
  }
  remove(a) { const i = this.agents.indexOf(a); if (i >= 0) this.agents.splice(i, 1); if (a.school) a.school.n--; if (a.boat) a.boat.baits = a.boat.baits.filter(b => b !== a); }

  // Fishing boat on the surface, trailing live bait down into the kelp.
  spawnBoat(player) {
    if (this.world.surface == null) return;
    const g = new THREE.Group(), hull = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 7, 6, 12), new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.7 }));
    hull.rotation.z = Math.PI / 2; hull.scale.set(1, 1, 0.55); g.add(hull);
    const keel = new THREE.Mesh(new THREE.BoxGeometry(8, 0.6, 0.2), hull.material); keel.position.y = -0.9; g.add(keel);
    const prop = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.06, 6, 12), new THREE.MeshStandardMaterial({ color: 0x8a7a50, metalness: 1, roughness: 0.3 })); prop.position.set(-4.8, -0.6, 0); prop.rotation.y = Math.PI / 2; g.add(prop);
    const ang = rnd(0, TAU), d = rnd(15, 35); g.position.set(player.pos.x + Math.cos(ang) * d, this.world.surface + 0.3, player.pos.z + Math.sin(ang) * d); g.rotation.y = rnd(0, TAU);
    this.scene.add(g);
    const boat = { mesh: g, baits: [], t: 0, life: rnd(70, 110) }; this.boats.push(boat);
    for (let i = 0; i < 3; i++) {
      const id = this.lv.prey[0][0], sp = SPECIES[id], tip = V().set(rnd(-3, 3), 0, rnd(-1.5, 1.5)).applyAxisAngle(UP, g.rotation.y).add(g.position);
      const depth = rnd(4, Math.min(30, this.world.surface - this.world.floorAt(tip.x, tip.z) - 2));
      const len = Math.max(rnd(...sp.len) * 1.6, player.L * rnd(0.25, 0.4));
      const a = { uid: uid++, id, sp, len, pos: tip.clone().setY(this.world.surface - depth), vel: V(0.1, 0, 0), dir: V(1, 0, 0), off: V(), phase: rnd(0, TAU), beat: 2, hp: 100, state: 'bait', t: 0, wander: V(), boat, tip, depth, pred: false };
      this.agents.push(a); boat.baits.push(a);
    }
  }

  update(dt, t, player, noise, game) {
    const lv = this.lv, vis = lv.vis, L = player.L, tmp = V(), des = V(), toP = V();
    // schools drift as a unit
    for (const s of this.schools) {
      s.v.applyAxisAngle(UP, (Math.random() - 0.5) * dt * 0.6); s.v.y = clamp(s.v.y + (Math.random() - 0.5) * dt * 0.2, -0.3, 0.3); s.v.normalize();
      const sp = SPECIES[s.id], cs = sp.len[1] * (s.flee > 0 ? 5 : 1.1);
      toP.subVectors(s.c, player.pos); const dP = toP.length();
      if (dP < (s.R * 0.5 + L * 1.1) * (0.55 + noise) * game.wary) { s.flee = 1.5; s.v.lerp(toP.normalize(), dt * 3).normalize(); }
      s.flee -= dt; s.c.addScaledVector(s.v, cs * dt);
      const [lo, hi] = this.yBounds(s.c, s.R); if (s.c.y < lo + s.R) s.v.y = Math.abs(s.v.y) + 0.05; if (s.c.y > hi - s.R) s.v.y = -Math.abs(s.v.y) - 0.05; s.c.y = clamp(s.c.y, lo, hi);
    }
    this.schools = this.schools.filter(s => s.n > 0);
    for (const a of [...this.agents]) {
      a.t += dt; const sp = a.sp, len = a.len;
      toP.subVectors(player.pos, a.pos); const dP = toP.length(); toP.divideScalar(dP || 1);
      if (dP > vis * 2.4 && a.state !== 'hunt' && !a.boat && !a.held) { this.remove(a); continue; }
      if (a.held) { a.beat = 3; continue; }
      let speed = len * 1.2, turn = 2.5;
      const beh = sp.pred ? 'pred' : sp.beh;
      if (a.state === 'bait') {
        // twitching on the hook, hanging under the boat
        des.copy(a.tip).setY(lv.surface - a.depth).sub(a.pos); des.x += Math.sin(t * 3 + a.phase) * 0.4; des.z += Math.cos(t * 2.3 + a.phase) * 0.4; speed = len * 2; a.beat = 2.5;
      } else if (beh === 'pred') {
        this.predAI(a, dt, t, player, noise, game, toP, dP, des);
        speed = a.spd; turn = a.turn;
      } else if (a.school) {
        const s = a.school, ang = t * s.spin * (beh === 'ball' ? 1.2 : 0.3);
        tmp.copy(a.off).applyAxisAngle(UP, ang).add(s.c);
        des.subVectors(tmp, a.pos); const dd = des.length();
        speed = Math.min(len * (s.flee > 0 ? 6 : 2.2), dd * 2 + len * 0.8); des.addScaledVector(s.v, len * 0.5); turn = 5; a.beat = s.flee > 0 ? 2.4 : 1.2;
      } else {
        // solitary: wander, flee if you come close (noise makes them notice you sooner)
        const fr = (len * 2 + L * 1.1) * (0.4 + noise * 1.2) * game.wary * (sp.beh === 'drift' || sp.beh === 'drift2' ? 0.4 : 1);
        a.wander.applyAxisAngle(UP, (Math.random() - 0.5) * dt * 1.5); a.wander.y = clamp(a.wander.y + (Math.random() - 0.5) * dt, -0.3, 0.3); a.wander.normalize();
        des.copy(a.wander); speed = len * 0.8; a.beat = 1;
        if (sp.beh === 'drift' || sp.beh === 'drift2') { speed = len * 0.25; des.y += 0.2; }
        if (sp.beh === 'hang') { des.set(0, Math.sin(t * 0.2 + a.phase), 0); speed = len * 0.05; }
        if (sp.beh === 'ambush') { speed = len * 0.15; if (dP < len * 5 && L < len * 2.2 && a.t > 3) { des.copy(toP); speed = len * 7; a.beat = 3; if (dP < len * 0.6 + L * 0.2) { game.bitten(a, 0.5); a.t = 0; a.wander.copy(toP).negate(); } } }
        if (sp.beh === 'play') { tmp.copy(player.pos).addScaledVector(V().set(Math.cos(t * 0.6 + a.phase), Math.sin(t * 0.9) * 0.3, Math.sin(t * 0.6 + a.phase)), 4 + L); des.subVectors(tmp, a.pos); speed = len * 2.5; turn = 4; a.beat = 2; }
        if (dP < fr && sp.beh !== 'play' && sp.beh !== 'ambush' && len < L * 1.6) { des.copy(toP).negate(); speed = len * (sp.beh === 'dart' ? 7 : 4.5); a.beat = 2.6; turn = 6; }
      }
      // steer
      if (des.lengthSq() > 1e-6) { des.normalize(); a.dir.lerp(des, 1 - Math.exp(-turn * dt)).normalize(); }
      if (sp.beh === 'hang') a.dir.set(0.05 * Math.sin(t * 0.3 + a.phase), 1, 0.02).normalize();
      a.vel.lerp(tmp.copy(a.dir).multiplyScalar(speed), 1 - Math.exp(-3 * dt));
      a.pos.addScaledVector(a.vel, dt);
      const [lo, hi] = this.yBounds(a.pos, len); if (a.pos.y < lo) { a.pos.y = lo; a.dir.y = Math.abs(a.dir.y); } if (a.pos.y > hi) { a.pos.y = hi; a.dir.y = -Math.abs(a.dir.y); }
      const r = Math.hypot(a.pos.x, a.pos.z); if (r > ARENA + 30) a.pos.multiplyScalar((ARENA + 30) / r);
    }
    for (const b of this.boats) { b.t += dt; b.mesh.position.y = lv.surface + 0.3 + Math.sin(t * 0.8) * 0.15; b.mesh.rotation.z = Math.sin(t * 0.6) * 0.04; }
    this.boats = this.boats.filter(b => { if (b.t > b.life && !b.baits.some(x => x.hooked)) { this.scene.remove(b.mesh); b.baits.forEach(x => this.remove(x)); return false; } return true; });
    this.render(t);
  }
  predAI(a, dt, t, player, noise, game, toP, dP, des) {
    const L = player.L, len = a.len, sp = a.sp, big = len > L * 2.2;
    const huntSpd = Math.min(len * 2.2, player.cruise * 1.35 + len * 0.2), patrol = len * 0.5;
    a.spd = patrol; a.turn = 1.6; a.beat = 1;
    const lost = game.inkT > 0 && dP > L * 1.5;
    if (a.state === 'hunt') {
      a.patience -= dt * (noise < 0.2 ? 1.8 : 1);
      if (a.patience <= 0 || lost) { a.state = 'leave'; a.t = 0; }
      // intercept: aim where you are going
      des.copy(player.pos).addScaledVector(player.vel, clamp(dP / huntSpd, 0, 1.5)).sub(a.pos);
      a.spd = dP < len * 3 ? huntSpd * 1.25 : huntSpd; a.turn = 2.2; a.beat = 2.2;
      if (dP < len * 0.55 + L * 0.35 && game.state === 'play' && !game.grip) {
        if (big || sp.squid && len > L * 1.4) { game.bitten(a, 1); a.state = 'circle'; a.t = 0; a.wander.copy(toP).negate(); }
        else game.startGrapple(a, false);
      }
    } else if (a.state === 'circle') {
      des.copy(a.wander).addScaledVector(UP, 0.1); a.spd = huntSpd; a.beat = 2;
      if (a.t > rnd(2.5, 4)) { a.state = 'hunt'; a.t = 0; }
    } else if (a.state === 'flee' || a.state === 'leave') {
      des.copy(toP).negate(); a.spd = a.state === 'flee' ? len * 2.5 : len * 0.8; a.beat = a.state === 'flee' ? 2.5 : 1;
    } else {
      a.wander.applyAxisAngle(UP, (Math.random() - 0.5) * dt); des.copy(a.wander);
      // noise carries: a loud squid nearby gets noticed
      if (dP < this.lv.vis * (0.6 + noise * 1.4)) { a.state = 'hunt'; a.t = 0; a.patience = rnd(20, 35); }
    }
  }
  // Nearest creature to a ray (by angle), within reach.
  pick(origin, dir, maxD, filter) {
    let best = null, bs = 1e9; const v = V();
    for (const a of this.agents) {
      if (a.held || (filter && !filter(a))) continue;
      v.subVectors(a.pos, origin); const d = v.length(); if (d > maxD + a.len * 0.5) continue;
      const ang = Math.acos(clamp(v.dot(dir) / d, -1, 1)), tol = Math.atan2(a.len * 0.5, d) + 0.1;
      if (ang < tol) { const s = ang / tol + d / (maxD * 4); if (s < bs) { bs = s; best = a; } }
    }
    return best;
  }
  render(t) {
    const M = this.M, Q = this.Q, S = this.S, by = {};
    for (const a of this.agents) (by[a.id] || (by[a.id] = [])).push(a);
    for (const [id, m] of Object.entries(this.meshes)) {
      const list = by[id] || [], g = m.geometry, ph = g.attributes.aPhase, spd = g.attributes.aSpeed;
      m.count = Math.min(list.length, m.userData.cap); m.material.userData.u.uTime.value = t;
      for (let i = 0; i < m.count; i++) {
        const a = list[i];
        if (a.sp.jelly) Q.setFromEuler(new THREE.Euler(Math.sin(t * 0.3 + a.phase) * 0.15, a.phase, Math.cos(t * 0.27 + a.phase) * 0.15));
        else { M.lookAt(a.dir, ZERO, Math.abs(a.dir.y) > 0.95 ? new THREE.Vector3(0, 0, 1) : UP); Q.setFromRotationMatrix(M); }
        S.setScalar(a.len); M.compose(a.pos, Q, S); m.setMatrixAt(i, M);
        ph.array[i] = a.phase; spd.array[i] = a.beat;
      }
      m.instanceMatrix.needsUpdate = true; ph.needsUpdate = true; spd.needsUpdate = true;
    }
    // fishing lines and hooks
    const lp = this.lineGeo.attributes.position.array; let n = 0, h = 0;
    for (const b of this.boats) for (const a of b.baits) {
      if (n >= 63) break; const top = a.tip.clone().setY(this.lv.surface + 0.4);
      lp.set([top.x, top.y, top.z, a.pos.x, a.pos.y + a.len * 0.05, a.pos.z], n * 6); n++;
      M.compose(V().copy(a.pos).addScaledVector(a.dir, a.len * 0.45), Q.identity(), S.setScalar(Math.max(1, a.len * 4))); this.hookMesh.setMatrixAt(h++, M);
    }
    this.lineGeo.setDrawRange(0, n * 2); this.lineGeo.attributes.position.needsUpdate = true; this.hookMesh.count = h; this.hookMesh.instanceMatrix.needsUpdate = true;
  }
}
