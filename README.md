# colossal-chaos

**Colossal Chaos**: a first-person 3D survival game where you are a colossal squid. You see the deep sea through its eyes, with your own arms and tentacles in front of you. You hatch 30 cm long in the pitch-black abyss, hunt creatures at their real sizes, hide from the things that hunt you, and grow to 13 m. Then you crawl up a California beach past the fishermen to a tiki bar for three piña coladas.

This repo started as a fork of [squids-have-feelings-too](https://github.com/punkrockquantum/squids-have-feelings-too), the top-down 2D version. It has its own engine, saves and offline cache, so both games can be installed side by side.

## Play it online

Once GitHub Pages is on (below), the game is at **https://punkrockquantum.github.io/colossal-chaos/**. That's a separate address from the original game's `/squids-have-feelings-too/`, so the two don't conflict.

It installs as a web app: **Share → Add to Home Screen** on iPhone and iPad, **Install app** on Android Chrome, or the install icon in desktop Chrome and Edge. It needs WebGL 2, which every current phone browser has.

### Switching on GitHub Pages (one time)

1. Go to **Settings → Pages** (https://github.com/punkrockquantum/colossal-chaos/settings/pages).
2. Set **Source** to **GitHub Actions**.
3. Go to **Actions → Deploy to GitHub Pages → Run workflow**, or push to `main`.

After that, every push to `main` redeploys.

## Controls

| Input | Action |
| --- | --- |
| Hold and drag | Chase view: hold your finger where you want to go, measured from the squid on screen. It turns and swims there; further away is faster. The camera swings in behind when you let go, and depth follows food and pearls ahead of you. In Eyes view, drag looks around (Y axis inverted by default; switch in the pause menu) |
| Tap | Tap a fish, a material or open water: your squid turns and swims there by itself. Anything edible in reach is eaten automatically |
| **Body / Eyes** | Chase camera behind your squid (default), or see through its own eyes |
| **Grab** | Snatch whatever is in front of you; it glows when something is in reach. Food and materials in reach are also grabbed automatically |
| **Battle mode** | When something attacks you, or you attack it, the camera cuts to the two of you. **Hooks** tear with your swivelling hooks, **Crush** squeezes with your arms (hits hard, best on animals near your size, can stop a lunge), **Dodge** when it winds up to bite, **Ink** to escape. Beat a small foe and you eat it; drive off a big one, like a sperm whale, and it flees scarred |
| **Attack** | Appears only when there's a threat: a hunter closing in, or something too big to eat right in front of you. Charges and wrestles it |
| Tap fast (wrestling or hooked) | Thrash to win the fight or tear free |
| **Jet** | Burst of speed to escape or catch up. Loud. On land: lunge, which knocks fishermen flat |
| **Sneak / Swim / Sprint** | Slower is quieter, and noise draws hunters |
| **Ink** | Blind the hunters on your trail; then go quiet to lose them |
| Keyboard | WASD or arrows steer, V view, Space grab, F attack, Shift jet, E ink, 1-3 speed, mouse drag to look, Esc pause |

When you aren't steering, your view drifts gently toward nearby food and materials. The first dive shows a few tips. Collected materials are carried up to your eyes and shown before they're stowed. Resolution adjusts itself to keep the frame rate smooth.

The reticle names whatever is in front of you, with its real size and whether you can eat it. Gold markers point to the material you need. Red markers show hunters closing in from where you can't see.

## The game

- **Five sea levels and a beach:** the Abyss (3,000 m), the Midnight Zone, the Twilight Zone, the open Pacific, the California kelp forest, and Santa Monica beach. Each sea level asks you to grow to a target size and gather a material for your land suit: pearls from vent clams by a brine pool, brass from a shipwreck, silica from a glass-sponge reef, ambergris floating near the surface, and giant kelp fibre.
- **Difficulty curve:** the abyss is forgiving: hunters take longer to show up, bite softer, and prey is less wary. Each level gets tougher.
- **Eyesight:** colossal squid have the largest eyes of any animal, so they see furthest in the dark. How far you see depends on your species' eyes, and you can track hunters on their way in from well beyond sight.
- **Stealth and time:** noise comes from speed, jets, fighting and size, and it draws sharks, giant squid and sperm whales. The longer you take on a level, the more hunters find you anyway.
- **Real animals at real sizes:** lanternfish, hatchetfish, anglerfish, viperfish, grenadiers, Atolla and moon jellies, oarfish hanging vertically, hake, sardine and anchovy bait balls, mackerel, bluefin tuna, ocean sunfish, garibaldi, sheephead, rockfish and California sea lions. The hunters are Pacific sleeper, blue, great white and sevengill sharks, giant squid, and sperm whales, which you hear clicking before you see them. Sperm whales ignore you until you're big enough to be worth eating.
- **Fishing boats** in the kelp forest trail live bait on lines. Strike the bait and you're hooked and reeled toward the surface. Tear free and the thrashing brings hunters.
- **Playable cephalopods** unlock as you reach deeper levels: colossal squid, Humboldt squid, giant cuttlefish, mimic octopus, vampire squid, and the blue-ringed octopus (for finishing the game), each with its own arms, skin and strengths.

### Seeing like a squid

- **Light organs:** colossal squid really do have one: a light organ on each eye, always on, thought to light the prey in front of their arms. In the game it is your headlight in the dark ([Te Papa](https://www.tepapa.govt.nz/discover-collections/read-watch-play/colossal-squid/life-and-habits-colossal-squid/bioluminescence)). Humboldt squid and vampire squid glow too. Cuttlefish and octopuses make no light at all, so playing one in the deep means hunting by other animals' glow.
- **Colour vision:** cephalopods are close to colour-blind, so your view is almost monochrome in the deep and muted in the shallows.
- **Light underwater:** red light disappears first, so only your own light shows real colours at depth. Blood looks green down there.

## Rendering

three.js r188 (vendored in `vendor/three`, MIT licence), WebGL 2, no build step.

- **Procedural instancing:** each species is one `InstancedMesh`, with per-fish size, swim phase and tail-beat speed fed to a vertex shader that bends the body. Instancing also draws the kelp forest (each plant reaches from seabed to surface and sways in the current), rocks, glass sponges, vent clams, tubeworms, beach palms, umbrellas, food and suckers.
- **PBR textures:** procedural albedo, normal and roughness maps generated at start-up: wet squid skin with chromatophores, fish scales, shark and whale hide, rippled sand, rock. Materials use `MeshPhysicalMaterial`: clearcoat for wet skin, iridescence on silvery fish, transmission for glass. Cephalopod skin ripples with live "passing cloud" colour waves, and blue rings flare when threatened.
- **Planar reflections:** the underside of the sea surface reflects the world below, with sky showing only inside Snell's window. There is also a mirror-flat brine pool on the abyss floor, the Pacific and tide pools on the beach, and a lacquered bar top.
- **Emissive bloom:** photophores, glowing jellies, lures, bioluminescent plankton that flashes when you rush through it, your light organ, and the bar's string lights.
- **Volumetric light:** a depth-based ray-march adds sun shafts through the water, shadowed by the wave pattern, and the beam of your light organ.
- **Colour grading:** a lift/gamma/gain grade for each level, plus saturation and temperature, split-tone, vignette, an underwater lens wobble and chromatic fringe, and film grain. Damage, ink and drying-out show as overlays.
- **Particles:** marine snow that glitters in your light, fine suspended particulate, black-smoker plumes at the hydrothermal vent, sediment kicked off the seabed, ink clouds, blood, and bioluminescent "burglar alarm" sparks when you fight in the deep.

**Quality: High/Low** on the title screen trades resolution, ray-march steps, reflection resolution and shadows for speed.

## Run it locally

```sh
npm start        # python3 -m http.server 8000, then open http://localhost:8000
npm test         # headless Playwright run through every level and the core loop
npm run build    # bundle and minify into _site/ (what GitHub Pages serves)
```

GitHub Pages must have **Source: GitHub Actions** (Settings, Pages) so it serves the built bundle rather than the raw files.

ES modules need a web server; opening `index.html` from disk won't work. Locally the game runs straight from `src/` with no build. The deploy bundles everything into one minified, cache-busted `game-<sha>.js` (about 200 KB gzipped instead of 2 MB of raw modules) and compiles shaders in parallel behind the level card.

## Code layout

| File | What it does |
| --- | --- |
| `src/main.js` | Game rules, input, HUD, saves, render loop |
| `src/data.js` | Levels and their light and water, materials, cephalopods |
| `src/world.js` | Underwater environments, instanced scenery, water shader, particles |
| `src/player.js` | First-person rig: arms and tentacles, suckers and hooks, light organ |
| `src/creatures.js` | Procedural sea-creature models and the swim shader |
| `src/fauna.js` | Spawning, behaviours, predators, fishing boats |
| `src/land.js` | California beach: food, fishermen, tide pools, tiki bar |
| `src/post.js` | Volumetric light, bloom, tone mapping, colour grading |
| `src/textures.js` | Procedural PBR texture sets |
| `src/audio.js` | Underwater soundscape, generative score, sound effects |
