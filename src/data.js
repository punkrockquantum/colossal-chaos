// Colossal Chaos: game data. Levels, their environments, materials, playable cephalopods.
// Sizes are real-world metres. The squid grows from a 30 cm hatchling to about 13 m, as real
// colossal squid do, so every animal you meet is its true size.

export const TAU = Math.PI * 2;
export const rnd = (a, b) => a + Math.random() * (b - a);
export const ri = (a, b) => Math.floor(rnd(a, b + 1));
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

// Environment fields:
//   water: fog colour; vis: how far you can see (m) before the water swallows everything
//   sun: daylight reaching this depth (0 = none); shafts: light-shaft strength; floor/surface: y of
//   seabed / sea surface relative to the start (null = open water); snow: marine snow density
//   bio: how much bioluminescence; grade: colour grade [lift, gamma, gain, saturation, temperature]
export const LV = [
  { name: 'The Abyss', depth: '3,000 m down', target: 0.9, mat: 'pearl', need: 3, part: 'Pressure Dome',
    partD: 'A glass bubble over your head and eyes, so the drop in pressure up top cannot crush you.',
    water: 0x01060b, vis: 32, sun: 0, shafts: 0, floor: -6, surface: null, snow: 1, bio: 1, miles: 5200, brine: { x: 30, z: -26, r: 11 },
    grade: [[0.0, 0.006, 0.012], [1.05, 1.0, 0.95], [0.95, 1.0, 1.08], 0.85, -0.15],
    prey: [['lantern', 3], ['hatchet', 2], ['shrimp', 2], ['angler', 1], ['rattail', 1], ['atolla', 2], ['squidlet', 1]],
    pred: ['giantsquid', 'sleeper'], whale: [1, 40, 60], ratio: 3.6 },
  { name: 'Midnight Zone', depth: '1,500 m down', target: 2.2, mat: 'brass', need: 4, part: 'Brass Exo-Frame',
    partD: 'Rings of salvaged shipwreck brass that hold your mantle up once there is no water to float in.',
    water: 0x020a14, vis: 36, sun: 0, shafts: 0, floor: -24, surface: null, snow: 1, bio: 0.9, miles: 3900,
    grade: [[0.0, 0.008, 0.018], [1.05, 1.0, 0.95], [0.95, 1.0, 1.06], 0.85, -0.12],
    prey: [['lantern', 3], ['hatchet', 2], ['viper', 1], ['atolla', 2], ['squidlet', 2], ['shrimp', 1]],
    pred: ['giantsquid', 'sleeper'], whale: [1, 34, 52], ratio: 3.2 },
  { name: 'Twilight Zone', depth: '500 m down', target: 4.5, mat: 'silica', need: 4, part: 'Moisture-Seal Visor',
    partD: 'Glass-sponge silica spun into a visor that keeps your giant eyes wet and shades them from the sun.',
    water: 0x062038, vis: 44, sun: 0.12, shafts: 0.25, floor: -30, surface: null, snow: 0.8, bio: 0.5, miles: 2500,
    grade: [[0.0, 0.01, 0.025], [1.0, 1.0, 0.97], [0.95, 1.0, 1.05], 0.9, -0.1],
    prey: [['hake', 2], ['lantern', 2], ['squidlet', 2], ['oarfish', 1], ['atolla', 1]],
    pred: ['sleeper', 'giantsquid', 'blueshark'], whale: [1, 30, 46], ratio: 2.6 },
  { name: 'Open Pacific', depth: '60 m down', target: 8, mat: 'amber', need: 3, part: 'Hydro-Gel Mantle Tank',
    partD: 'Ambergris sealant turns a gel sack into a tank that keeps your gills breathing seawater on land.',
    water: 0x0d4f7a, vis: 80, sun: 1, shafts: 0.8, floor: null, surface: 40, snow: 0.35, bio: 0.1, miles: 1100,
    grade: [[0.0, 0.01, 0.02], [0.98, 1.0, 1.0], [1.0, 1.02, 1.04], 1.05, 0.0],
    prey: [['sardine', 3], ['mackerel', 2], ['tuna', 1], ['mola', 1], ['moon', 1]],
    pred: ['white', 'blueshark', 'giantsquid'], whale: [1, 26, 40], ratio: 2.0 },
  { name: 'California Kelp Forest', depth: '20 m down', target: 13, mat: 'kelp', need: 5, part: 'Tentacle Walkers',
    partD: 'Braided giant-kelp soles for eight arms, so you can stroll up the sand.',
    water: 0x1e6b72, vis: 60, sun: 1.3, shafts: 1, floor: -22, surface: 20, snow: 0.25, bio: 0, miles: 300, kelp: 1,
    grade: [[0.01, 0.015, 0.0], [0.97, 1.0, 1.03], [1.05, 1.03, 0.98], 1.1, 0.12],
    prey: [['anchovy', 3], ['garibaldi', 2], ['sheephead', 1], ['rockfish', 2], ['sealion', 1], ['moon', 1]],
    pred: ['white', 'sevengill'], whale: [1, 26, 40], ratio: 1.5 },
  { name: 'California Beach', depth: 'Dry land, Santa Monica', target: 0, mat: 'colada', need: 3, land: 1, miles: 0,
    grade: [[0.01, 0.0, -0.01], [0.97, 1.0, 1.04], [1.06, 1.02, 0.95], 1.08, 0.25] },
];

export const MAT = {
  pearl: { n: 'Abyssal pearl', pl: 'Pearls', c: 0xe8f4ff },
  brass: { n: 'Shipwreck brass', pl: 'Brass', c: 0xf0b84a },
  silica: { n: 'Glass-sponge silica', pl: 'Silica', c: 0x9ff3ff },
  amber: { n: 'Ambergris', pl: 'Ambergris', c: 0xf3dca0 },
  kelp: { n: 'Giant kelp fiber', pl: 'Kelp fiber', c: 0xb6e04e },
  colada: { n: 'Piña colada', pl: 'Piña coladas', c: 0xfff1c0 },
};

// Playable cephalopods. st values multiply the colossal squid's: speed, dash, turn, armor (damage
// taken is divided by it), str (damage dealt), reach, eat (eating speed), eye (how far you see),
// noise. arm: skin colour [dark, mid, light] as hex; body: squid, cuttle, octopus or vampire.
export const CEPH = [
  { id: 'colossal', lamp: 1, name: 'Colossal squid', sci: 'Mesonychoteuthis hamiltoni', body: 'squid', diff: 0,
    skin: [0x3a0c08, 0x9a3224, 0xe07a5e], glow: 0x7fd6ff,
    fact: 'The heaviest invertebrate alive, with the largest eyes of any animal. A slow ambush hunter, it waits, then shoots out two tentacles armed with swivelling hooks.',
    play: 'Slow and heavy. Your hooked tentacles strike prey at long range, and your giant eyes see further into the dark.',
    st: { speed: 1, dash: 1, turn: 1, armor: 1, str: 1, reach: 1.15, eat: 1, eye: 1.4, noise: 1 } },
  { id: 'humboldt', lamp: 0.6, name: 'Humboldt squid', sci: 'Dosidicus gigas', body: 'squid', diff: 1,
    skin: [0x4a0a04, 0xc23a1e, 0xff8a60], glow: 0xff8a50,
    fact: '"Red devils" hunt in packs, flashing red and white to signal each other. Fast, aggressive and drawn to light.',
    play: 'Fast and aggressive but thin-skinned.',
    st: { speed: 1.3, dash: 1.2, turn: 1.2, armor: 0.85, str: 0.95, reach: 0.85, eat: 1.4, eye: 1.1, noise: 1.2 } },
  { id: 'cuttle', lamp: 0, name: 'Giant cuttlefish', sci: 'Sepia apama', body: 'cuttle', diff: 2,
    skin: [0x4a3a2a, 0x9c8468, 0xe8d8bc], glow: 0xc0ffe0,
    fact: 'A master of disguise: millions of colour cells let it vanish against the background. It hovers on a rippling fin skirt.',
    play: 'Agile but slow, with short arms.',
    st: { speed: 0.85, dash: 0.9, turn: 1.5, armor: 0.95, str: 0.9, reach: 0.8, eat: 1.1, eye: 1.2, noise: 0.8 } },
  { id: 'mimic', lamp: 0, name: 'Mimic octopus', sci: 'Thaumoctopus mimicus', body: 'octopus', diff: 3,
    skin: [0x2e2012, 0x8a6a48, 0xf0e4d0], glow: 0xffe0a0, band: 1,
    fact: 'It impersonates venomous animals like lionfish and sea snakes. Eight arms and no tentacles.',
    play: 'No long tentacles, so you grab with your arms. Weaker, but regrows quickly.',
    st: { speed: 0.8, dash: 0.85, turn: 1.3, armor: 0.9, str: 0.85, reach: 0.7, eat: 1, eye: 1, noise: 0.9 } },
  { id: 'vampire', lamp: 0.35, name: 'Vampire squid', sci: 'Vampyroteuthis infernalis', body: 'vampire', diff: 4,
    skin: [0x12040a, 0x4a0e1a, 0x8a2a3a], glow: 0x6ab0ff,
    fact: 'Neither squid nor octopus, it lives in the oxygen-poor deep with webbed arms and glowing arm tips.',
    play: 'A weak fighter with webbed arms and long sticky filaments.',
    st: { speed: 0.9, dash: 0.9, turn: 1.1, armor: 1.1, str: 0.7, reach: 1.3, eat: 0.85, eye: 1.5, noise: 0.7 } },
  { id: 'blue', lamp: 0, name: 'Blue-ringed octopus', sci: 'Hapalochlaena lunulata', body: 'octopus', diff: 5,
    skin: [0x4a3808, 0xc8a040, 0xf4e0a0], glow: 0x40a0ff, rings: 1,
    fact: 'Small enough to sit in your palm, with venom over 1,000 times deadlier than cyanide. Its blue rings blaze in warning.',
    play: 'Fragile, but every grapple poisons, so even huge hunters slowly die.', venom: 1,
    st: { speed: 0.9, dash: 1, turn: 1.3, armor: 0.7, str: 0.75, reach: 0.65, eat: 1, eye: 0.9, noise: 0.8 } },
];
