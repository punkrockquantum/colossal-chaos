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

## How it plays

- **Grow.** Eat anything smaller than you. The camera pulls back more slowly than you grow, so you visibly fill more of the screen as you get bigger. Every meal makes you bigger and adds a little **Strength**. Creatures with a red ring are bigger than you. Each cleared level gives you a 25% growth spurt.
- **Size has a cost.** The bigger you get, the lower your **Agility**. You turn more slowly, dashes are shorter, slower and use more jet, the jet recharges more slowly, and you're an easier target: hunters strike from further away and their hits land harder.
- **Noise.** Dashing and being big raise the Noise meter. Noise draws sperm whales, sharks and giant squid to you sooner and in greater numbers, and makes them faster and quicker to lunge. The bigger you get, the more hunters can be after you at once: up to 2 in the first level, rising to 6 in the last.
- **Battles.** Hunters stalk you, flash red, then lunge. Dash into one, or into a sperm whale, and you grab on: your eight arms and two tentacles wrap around its body and crush it, while it thrashes, drags you around and bites back. Tap fast to keep your grip and squeeze, and double tap to bite with your beak. If your grip runs out you're shaken loose. Grabbing a whale near its head lands more damage, but its jaws hit much harder. Dashing in mid-lunge lands a counter for extra damage. Smaller prey you simply snatch with your tentacles. Beating something bigger than you feeds you more and raises your **Strength**, which multiplies your damage and reduces the damage you take. If you lose, it's game over and the level restarts from the beginning.
- **Build the suit.** Each level asks you to reach a size and collect a material, which builds one part of your land suit:

| # | Zone | Material | Suit part |
| --- | --- | --- | --- |
| 1 | The Abyss, 3,000 m | Abyssal pearls | Pressure Dome |
| 2 | Midnight Zone, 1,500 m | Shipwreck brass | Brass Exo-Frame |
| 3 | Twilight Zone, 500 m | Glass-sponge silica | Moisture-Seal Visor |
| 4 | Open Pacific, 120 m | Ambergris (also dropped by beaten whales) | Hydro-Gel Mantle Tank |
| 5 | California Kelp Forest, 25 m | Giant kelp fiber | Tentacle Walkers |

Finish level 5 to reach the beach. Progress saves in the browser between levels.

## Code layout

| File | What's in it |
| --- | --- |
| `index.html` | Markup for the HUD, title screen and dialog cards |
| `css/style.css` | Styles |
| `js/core.js` | Canvas setup, math helpers, level, material and species data |
| `js/audio.js` | Web Audio engine: generative music per zone, battle layer, sound effects |
| `js/game.js` | State, saving, UI cards, spawning, input, simulation, whale and predator AI |
| `js/grapple.js` | Grappling battles: grabbing, arm wrapping, squeeze and bite, enemy counter-attacks |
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

The smoke test starts a local server and plays the game on an iPhone-sized viewport at 4× speed using `window.__game`. It fails on any page error, or if the bot can't clear the first level.
