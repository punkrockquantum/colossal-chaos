// Colossal Chaos: Web Audio. Everything is heard as if under water: a low-passed ocean bed, your
// own heartbeat and jet, sperm-whale echolocation clicks, a slow generative score per depth, and
// on land, surf, gulls and a steel-drum bar tune.
const KEY = 'colossal-chaos-3d-audio';
let AC = null, master, sfx, mus, wet, bed, bedF, beat = 0, nextT = 0, song = 0, step = 0, danger = 0, land = false, timer;
export const audio = { on: true, music: true };
try { Object.assign(audio, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const mf = n => 440 * 2 ** ((n - 69) / 12);
const SONGS = [
  { bpm: 44, root: 33, prog: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -2, 3]], scale: [0, 3, 5, 7, 10], mel: 0.15, cut: 380 },
  { bpm: 48, root: 35, prog: [[0, 3, 7], [1, 5, 8], [-4, 0, 3], [-2, 2, 7]], scale: [0, 1, 3, 5, 7, 8, 10], mel: 0.18, cut: 500 },
  { bpm: 54, root: 38, prog: [[0, 3, 7], [-4, 0, 3], [-7, -3, 0], [-2, 2, 5]], scale: [0, 2, 3, 5, 7, 8, 10], mel: 0.24, cut: 800 },
  { bpm: 62, root: 40, prog: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], scale: [0, 2, 4, 7, 9], mel: 0.3, cut: 1300 },
  { bpm: 70, root: 43, prog: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]], scale: [0, 2, 4, 7, 9], mel: 0.35, cut: 1800 },
  { bpm: 96, root: 48, prog: [[0, 4, 7], [5, 9, 12], [-3, 0, 4], [7, 11, 14]], scale: [0, 2, 4, 7, 9], mel: 0.55, cut: 3000, steel: 1 },
];
export function initAudio() {
  if (AC) { if (AC.state !== 'running') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = 0.9;
    const comp = AC.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; master.connect(comp); comp.connect(AC.destination);
    sfx = AC.createGain(); sfx.gain.value = audio.on ? 0.8 : 0; mus = AC.createGain(); mus.gain.value = audio.music ? 0.45 : 0;
    // "under water": everything goes through a low-pass with a long, dark echo
    const under = AC.createBiquadFilter(); under.type = 'lowpass'; under.frequency.value = 2400; sfx.connect(under); mus.connect(under); under.connect(master);
    wet = AC.createDelay(1.5); wet.delayTime.value = 0.42; const fb = AC.createGain(); fb.gain.value = 0.42; const wl = AC.createBiquadFilter(); wl.type = 'lowpass'; wl.frequency.value = 900;
    wet.connect(wl); wl.connect(fb); fb.connect(wet); wl.connect(under);
    audio.under = under;
    // ocean bed: brown noise, slowly breathing
    const len = AC.sampleRate * 3, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0); let v = 0;
    for (let i = 0; i < len; i++) { v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 3.5; }
    audio.noiseBuf = buf;
    bed = AC.createBufferSource(); bed.buffer = buf; bed.loop = true; bedF = AC.createBiquadFilter(); bedF.type = 'lowpass'; bedF.frequency.value = 300; audio.bedG = AC.createGain(); audio.bedG.gain.value = 0.35;
    bed.connect(bedF); bedF.connect(audio.bedG); audio.bedG.connect(sfx); bed.start();
    nextT = AC.currentTime + 0.1; timer = setInterval(sched, 50);
  } catch (e) { AC = null; }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify({ on: audio.on, music: audio.music })); } catch (e) {} }
export function toggleSound() { audio.on = !audio.on; if (sfx) sfx.gain.value = audio.on ? 0.8 : 0; save(); return audio.on; }
export function toggleMusic() { audio.music = !audio.music; if (mus) mus.gain.value = audio.music ? 0.45 : 0; save(); return audio.music; }
function note(t, f, dur, { type = 'sine', vol = 0.2, slide = 0, bus = sfx, att = 0.01, cut = 0, echo = 0 } = {}) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let n = o; if (cut) { const fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut; o.connect(fl); n = fl; }
  n.connect(g); g.connect(bus); if (echo) { const e = AC.createGain(); e.gain.value = echo; g.connect(e); e.connect(wet); }
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(t, dur, vol, freq, type = 'lowpass', sweep = 0, bus = sfx) {
  const s = AC.createBufferSource(); s.buffer = audio.noiseBuf; const f = AC.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
}
function sched() {
  if (!AC) return;
  const S = SONGS[song], sd = 60 / S.bpm / 2;
  while (nextT < AC.currentTime + 0.2) { play(S, step, nextT, sd); step++; nextT += sd; }
  // heartbeat speeds up with danger
  if (danger > 0.15 && !land) { beat -= 0.05; if (beat <= 0) { const t = AC.currentTime; note(t, 55, 0.18, { vol: 0.25 * danger, slide: 0.6 }); note(t + 0.18, 50, 0.16, { vol: 0.18 * danger, slide: 0.6 }); beat = lerp(1.1, 0.45, danger); } }
}
const lerp = (a, b, t) => a + (b - a) * t;
function play(S, st, t, sd) {
  const bar = Math.floor(st / 8), ch = S.prog[bar % S.prog.length], r = S.root;
  if (st % 8 === 0) for (const n of ch) { note(t, mf(r + 12 + n), sd * 8.5, { type: 'sawtooth', vol: 0.035, att: sd * 3, bus: mus, cut: S.cut }); note(t, mf(r + n), sd * 8, { type: 'sine', vol: 0.05, att: sd * 2, bus: mus }); }
  if (Math.random() < S.mel && st % 2 === 0) { const n = S.scale[Math.floor(Math.random() * S.scale.length)] + 12 * (2 + (Math.random() < 0.3)); note(t, mf(r + n), sd * 3, { type: S.steel ? 'triangle' : 'sine', vol: S.steel ? 0.08 : 0.05, bus: mus, echo: 0.6, att: S.steel ? 0.005 : 0.08 }); }
  if (S.steel && st % 2 === 0) noise(t, 0.05, 0.03, 6000, 'highpass', 0, mus);
  if (song < 3 && Math.random() < 0.01) whaleCall(t);
}
function whaleCall(t) { const f = 200 + Math.random() * 300; note(t, f, 2.5, { type: 'sine', vol: 0.04, slide: 0.6 + Math.random() * 0.8, att: 0.6, echo: 0.8, bus: mus }); }
export function setSong(i, isLand) { song = Math.max(0, Math.min(SONGS.length - 1, i)); step = 0; land = !!isLand; if (AC) { audio.under.frequency.value = land ? 12000 : 2400; bedF.frequency.value = land ? 900 : 300; audio.bedG.gain.value = land ? 0.25 : 0.35; } }
export function setDanger(d) { danger = d; }
export function setMotion(speed) { if (AC && !land) { bedF.frequency.setTargetAtTime(260 + speed * 500, AC.currentTime, 0.2); } }
const ok = () => AC && audio.on;
export const sfxs = {
  jet() { if (!ok()) return; const t = AC.currentTime; noise(t, 0.7, 0.5, 300, 'lowpass', 1400); note(t, 70, 0.4, { vol: 0.2, slide: 0.5 }); },
  strike() { if (!ok()) return; const t = AC.currentTime; noise(t, 0.18, 0.35, 800, 'bandpass', 3000); },
  grab() { if (!ok()) return; const t = AC.currentTime; note(t, 180, 0.12, { type: 'triangle', vol: 0.2, slide: 0.5 }); },
  eat() { if (!ok()) return; const t = AC.currentTime; for (let i = 0; i < 3; i++) noise(t + i * 0.12, 0.08, 0.3, 1200 + Math.random() * 800, 'bandpass'); },
  hurt() { if (!ok()) return; const t = AC.currentTime; note(t, 90, 0.4, { type: 'square', vol: 0.18, slide: 0.4, cut: 600 }); noise(t, 0.35, 0.4, 500); },
  collect() { if (!ok()) return; const t = AC.currentTime; [0, 4, 7, 12].forEach((n, i) => note(t + i * 0.08, mf(76 + n), 0.6, { vol: 0.12, echo: 0.5 })); },
  ink() { if (!ok()) return; const t = AC.currentTime; noise(t, 1.2, 0.4, 200, 'lowpass', 80); },
  click() { if (!ok()) return; const t = AC.currentTime; for (let i = 0; i < 6; i++) noise(t + i * 0.09, 0.015, 0.5, 4000, 'highpass'); },
  roar() { if (!ok()) return; const t = AC.currentTime; note(t, 45, 1.3, { type: 'sawtooth', vol: 0.12, slide: 0.7, cut: 300 }); },
  thrash() { if (!ok()) return; const t = AC.currentTime; noise(t, 0.12, 0.3, 600 + Math.random() * 600, 'bandpass'); },
  reel() { if (!ok()) return; const t = AC.currentTime; for (let i = 0; i < 4; i++) noise(t + i * 0.05, 0.03, 0.2, 3000, 'highpass'); },
  level() { if (!ok()) return; const t = AC.currentTime; [0, 3, 7, 10, 15].forEach((n, i) => note(t + i * 0.15, mf(62 + n), 1.4, { vol: 0.12, echo: 0.7, att: 0.05 })); },
  die() { if (!ok()) return; const t = AC.currentTime; note(t, 120, 2, { vol: 0.2, slide: 0.25, type: 'triangle' }); },
  gull() { if (!ok()) return; const t = AC.currentTime; note(t, 1400, 0.25, { type: 'triangle', vol: 0.05, slide: 0.6 }); note(t + 0.3, 1300, 0.3, { type: 'triangle', vol: 0.04, slide: 0.6 }); },
  surf() { if (!ok()) return; const t = AC.currentTime; noise(t, 3.5, 0.18, 400, 'lowpass', 2500); },
  slurp() { if (!ok()) return; const t = AC.currentTime; noise(t, 0.6, 0.25, 900, 'bandpass', 2500); note(t + 0.5, mf(84), 0.4, { vol: 0.08 }); },
};
