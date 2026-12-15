# squids-have-feelings-too

**Colossal: squid to California**: a mobile web game where you are a colossal squid. You hatch 30 cm long in the abyss, eat your way up the food chain, fight off sperm whales, sharks and giant squid, and build a suit that lets you walk out of the sea onto a California beach.

It's plain HTML, CSS and JavaScript drawn on a canvas, with no build step, no dependencies and no image or audio files. All the art is drawn in code and all the sound is synthesized with the Web Audio API.

## Play it online

Once GitHub Pages is switched on (below), the game is live at:

**https://punkrockquantum.github.io/squids-have-feelings-too/**

Open it in any browser. It's an installable web app:

- **iPhone or iPad (Safari):** tap Share, then **Add to Home Screen**.
- **Android (Chrome):** tap the menu, then **Install app** or **Add to Home screen**.
- **Desktop Chrome or Edge:** click the install icon in the address bar.

Installed, it opens full-screen with its own icon. After the first visit it also works offline.

### Switching on GitHub Pages (one time)

1. In the repo on GitHub, go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Go to **Actions → Deploy to GitHub Pages → Run workflow**, or push any commit to `main`.

From then on, every push to `main` redeploys automatically through `.github/workflows/pages.yml`.

GitHub only allows Pages on a **private** repository with a paid plan (Pro, Team or Enterprise). On a free plan, make the repository public first under **Settings → General → Danger Zone → Change visibility**.

## Run it locally

Serve the folder with any static web server:

```sh
python3 -m http.server 8000 --bind 0.0.0.0     # or: npm start
```

- **On this computer:** open http://localhost:8000
- **On your phone:** connect it to the same Wi-Fi and open `http://<your-computer's-local-IP>:8000`. On macOS, `ipconfig getifaddr en0` prints that IP.

Opening `index.html` straight from disk also works in most browsers.

### Single-file version

```sh
npm run build
```

This writes `dist/colossal-squid.html`, one self-contained file with all the CSS and JavaScript inlined. Double-click it to play offline, or send it to your phone and open it there.

## Controls

| Gesture | Action |
| --- | --- |
| Tap | Swim toward where you tapped |
| Double tap | Jet-dash. Dash into a hunter or whale to grab it |
| Tap fast (while grappling) | Squeeze tighter and keep your grip |
| Double tap (while grappling) | Bite with your beak (uses jet) |
| Ability buttons (bottom left) | Your cephalopod's abilities, once unlocked |
| Tap fast (while trapped) | Struggle out of a jig, net or claw. Double tap struggles harder (uses jet) |

## How it plays

- **Hunt like a real colossal squid.** You're a slow ambush predator. Get close to anything smaller than you and your tentacles shoot out, grab it and reel it in. Eating takes time: your arms are busy, you swim at half speed, and a hard hit makes you drop your meal.
- **Grow.** Growth is absurd and uncapped: every meal makes you visibly bigger and adds a little **Strength** (up to ×8), and big kills can add a third to your length at once. Gains only taper far beyond each level's goal, so a run can end with a squid hundreds of metres long. Each cleared level gives a 50% growth spurt.
- **Giants are slow, jets are strong.** As you grow, your cruising speed and turning fall to about a quarter of a hunter's pace, but your jet keeps getting stronger, longer and further (up to ×2.4). Use the jet to catch prey and escape.
- **Size makes you slow.** Compared with your body length, a big squid swims, turns and dashes more slowly than a small one, while hunters keep their pace. Your dash still lasts longer and hits harder as you grow, up to each level's limit.
- **Giant eyes.** The colossal squid has the largest eyes of any animal. You see further into the dark, spot whales by the glow they stir up, and get distance warnings on whales and hunters.
- **Beat big hunters to grow fast.** Beating a hunter or whale grows you and adds strength in proportion to its size.
- **Wounds.** Every hit wounds you. Wounds cut your strength, speed and agility (up to 40% less power and 35% less speed) and loosen your grip in battle. You can see them: pale scars on the mantle, and arms and tentacles torn short with raw stumps. They heal slowly when you avoid fights, faster when you eat or win, and fully at the end of each level.
- **Only big hunters must be fought.** Sharks, rival squid and other hostile species smaller than about 80% of your length are just prey. Bigger ones get a red ring and have to be battled.
- **Abilities.** Each cephalopod unlocks four abilities, one per level from level 2 (see the table below). Their buttons sit bottom left and show their cooldowns.
- **Humans.** Depending on your cephalopod, people join the hunt in later levels. Fishing boats drop glowing jigs, trawl nets sweep across the screen, spearfishing divers aim and fire, and research submersibles blind you with floodlights and grab you with a claw. If you're trapped, tap fast (double tap to struggle harder) to break free.
- **Realistic encounters.** Big predators are a small share of the animals around you, usually one at a time (two at most when you're noisy). Like real predators, they give up if they can't catch you, often swim off after one successful bite, and retreat when badly hurt. Giant squid fights are rare. Sperm whales hunt alone.
- **Never impossible.** Each death on a level makes its hunters and humans 20% weaker (up to 60%) until you clear it.
- **Build the suit.** Each level asks you to reach a size and collect a material, which builds one part of your land suit:

| # | Zone | Material | Suit part |
| --- | --- | --- | --- |
| 1 | The Abyss, 3,000 m | Abyssal pearls | Pressure Dome |
| 2 | Midnight Zone, 1,500 m | Shipwreck brass | Brass Exo-Frame |
| 3 | Twilight Zone, 500 m | Glass-sponge silica | Moisture-Seal Visor |
| 4 | Open Pacific, 120 m | Ambergris (also dropped by beaten whales) | Hydro-Gel Mantle Tank |
| 5 | California Kelp Forest, 25 m | Giant kelp fiber | Tentacle Walkers |

Finish level 5 to reach the beach. Progress saves in the browser between levels.

## Cephalopods

Reaching California unlocks the next cephalopod, one per finished game. Pick it with **Cephalopods** on the title screen. Each one plays differently, based on how the real animal behaves, and each is harder than the last:

| # | Cephalopod | Real behaviour in the game | Abilities (levels 2–5) | Extra enemies |
| --- | --- | --- | --- | --- |
| 1 | Colossal squid | Slow ambush hunter with long hooked tentacles and giant eyes | Ink cloud, Swivel hooks, Photophore flash, Feeding frenzy | — |
| 2 | Humboldt squid | Fast, aggressive pack hunter, thin-skinned, drawn to light | Pack call, Red-white strobe, Sprint jets, Feeding frenzy | Fishing jigs, sea lions |
| 3 | Giant cuttlefish | Slow but agile, master of camouflage, hypnotic colour waves | Camouflage, Passing clouds, Ink decoy, Cuttlebone hover | Spearfishing divers, dolphins |
| 4 | Mimic octopus | No tentacles (short reach), impersonates venomous animals, regrows arms fast | Lionfish mimic, Sea-snake mimic, Ink cloud, Shell den | Trawl nets, moray eels |
| 5 | Vampire squid | Weak fighter that eats drifting marine snow with long filaments | Pineapple posture, Glowing mucus, Decoy arm tip, Oxygen-minimum zone | Research submersibles, anglerfish |
| 6 | Blue-ringed octopus | Tiny and fragile, but every bite and grapple poisons | Warning rings, Full venom sacs, Ink cloud, Shell den | Trawl nets, divers, moray eels |

## Code layout

| File | What's in it |
| --- | --- |
| `index.html` | Markup for the HUD, title screen and dialog cards |
| `css/style.css` | Styles |
| `js/core.js` | Canvas setup, math helpers, level, material and species data |
| `js/audio.js` | Web Audio engine: generative music per zone, battle layer, sound effects |
| `js/game.js` | State, saving, UI cards, spawning, input, simulation, whale and predator AI |
| `js/grapple.js` | Grappling battles: grabbing, arm wrapping, squeeze and bite, enemy counter-attacks |
| `js/species.js` | The six cephalopods, their stats and real-life facts, difficulty scaling, unlocks and the selector |
| `js/abilities.js` | Abilities and defences, wounds and torn arms, tentacle strikes and eating, venom, marine snow, pack-mates |
| `js/humans.js` | Human threats: fishing jigs, trawl nets, spearfishing divers, research submersibles |
| `js/bodies.js` | Drawing the cuttlefish, octopus and vampire squid body plans |
| `js/render.js` | All drawing: background, squid, creatures, whales, materials, HUD, beach ending |
| `js/main.js` | Main loop, title screen, start buttons, test hook |
| `manifest.webmanifest`, `icons/` | Web-app name, colors and home-screen icons |
| `sw.js` | Service worker that caches the game for instant loads and offline play |
| `.github/workflows/pages.yml` | Deploys the game to GitHub Pages on every push to `main` |
| `tools/build.js` | Bundles everything into `dist/colossal-squid.html` |
| `tests/smoke.js` | Headless bot that plays the game and fails on errors |

The scripts are classic (non-module) scripts loaded in order, and they share one global scope.

Most tuning lives in `js/core.js`. The `LV` array sets each level's size target, material, whale timing and darkness. `SP` lists the creature species, and `PRED` lists the hunters each level can send.

## Test

```sh
npm install
npx playwright install chromium
npm test
```

The smoke test starts a local server and plays the game on an iPhone-sized viewport at 4× speed using `window.__game`. Set `CEPH=0`…`5` to play a different cephalopod. It fails on any page error, if prey is never wrapped before being eaten, if damage doesn't wound the squid, or if the bot can't clear the first level.
