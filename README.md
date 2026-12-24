# Omni Pace

**Live:** https://johnmerston.github.io/omni-pace/ · **Repo:** https://github.com/Johnmerston/omni-pace

![Omni Pace dashboard in landscape, showing 67 km/h, a 54 sec/km pace and a live vector map](docs/screenshot.webp)

A landscape-first GPS speedometer for the phone — built for a 2012 three-cylinder Omni van that doesn't have a working speedo.

- **Outer ring:** speed in **km/h**, 0–120, with a sweeping amber needle and arc.
- **Inner pace disc:** how long **one kilometre takes** at the current speed. At 60 km/h it shows `1:00 MIN / KM`; above 60 km/h it switches to plain seconds, e.g. `54 SEC / KM` at 67 km/h. Lower is faster.
- **Right side — live vector map:** real roads, labels, parks and water from OpenFreeMap rendered with MapLibre GL JS, restyled to match the cockpit. The vehicle marker follows you, the map turns heading-up above 5 km/h, and dragging it reveals a **RECENTER** button. A compass needle, live coordinates, heading, accuracy and map attribution sit over the map.
- **Three switchable themes:** the **THEME** button at the bottom-left cycles **Crystal Night Blue → Adventure Clay → Cream Retro**. The whole cockpit switches — dial, pace disc, panels, buttons, map HUD and the vector map palette itself. Your choice is saved on the device.
- **Trip computer:** distance, time, average speed, max speed, reset.
- **PWA:** installs to the iPhone Home Screen, keeps the screen awake while tracking, and caches the app shell for offline use. Map tiles need a network connection; offline the panel falls back to its radar view while the speedometer keeps working. There is no backend and no analytics.

| Crystal Night Blue | Adventure Clay | Cream Retro |
| --- | --- | --- |
| ![Crystal Night Blue theme](docs/theme-crystal.webp) | ![Adventure Clay theme](docs/theme-clay.webp) | ![Cream Retro theme](docs/theme-cream.webp) |

## Use it

1. Open the GitHub Pages URL on the iPhone in Safari.
2. Tap **Share → Add to Home Screen**, then open **Omni Pace** from the Home Screen.
3. Turn the phone sideways and mount it where you can see it without holding it.
4. Tap **START** and allow location access with **Precise Location** on.
5. **STOP** ends the trip but keeps the stats visible. The circular-arrow button resets them.

Tracking only runs while the page is open and the screen stays on. Locking the phone or switching apps pauses location updates; current iOS supports Screen Wake Lock so the display can stay awake, but background GPS would need a native app. GPS also needs a clear view of the sky — tunnels, basement car parks and dense tall buildings will make the reading stale or drop out. It is an informational gauge, not a certified speedometer. Set it up parked, mount it securely, and don't tap it while driving.

### Live map

- **Engine:** [MapLibre GL JS](https://maplibre.org/) 6 with vector tiles and style from [OpenFreeMap](https://openfreemap.org/) — free, no API key, no registration. The fetched `dark` style is recoloured in the browser to match the active theme: icy sapphire for Crystal Night, terracotta dusk for Adventure Clay, or a vintage paper map for Cream Retro. Switching themes re-styles the live map in place without moving the camera.
- **Behaviour:** on the first fix the camera flies to your position at zoom 16.1. While following, the camera chases new fixes and turns heading-up once you're moving above 5 km/h. Dragging the map pauses following and shows **RECENTER**; zooming (pinch or wheel) keeps following. The compass needle shows where north is.
- **Offline / failures:** the placeholder radar art appears while MapLibre boots, and returns with `MAP TILES UNAVAILABLE · GPS STILL LIVE` if the style or tiles can't load. Speed, pace, trip stats and coordinates keep working from GPS; tile requests just fail silently. The map tag reads `LOADING`, `LIVE` or `OFFLINE`.
- **Privacy note:** the app has no backend, but loading the live map necessarily sends tile, style and glyph requests to `tiles.openfreemap.org` from your phone. Those requests reveal the map area being viewed (roughly your location) to that service, as any online map does. GPS coordinates themselves are never sent to an app server.
- **Attribution:** the map panel always shows `© OpenFreeMap · © OpenMapTiles · OpenStreetMap`, linking to each project. Map data © OpenStreetMap contributors, available under the Open Database License.

### Demo mode

Useful for previewing the instrument without GPS or permission:

- Open `https://<your-site>/?demo=1` for a simulated drive loop.
- Add `&speed=67` (any 0–120 value) to hold a constant speed for screenshots.
- Add `&theme=clay` or `&theme=cream` (or `crystal`) to preview a theme directly.
- On desktop: `D` toggles the demo, `Space` starts/stops, `R` resets, `T` cycles themes.
- If location is blocked, the error toast also offers **TRY DEMO**. That preview is one-off: stop it and the next **START** goes back to real GPS. (The `?demo=1` URL keeps demo mode until you reload without it.)

### Themes

- **Crystal Night Blue** (default) — deep sapphire glass, ice-blue speed arc, icy cyan pace disc, violet hot-zone numerals and a blue night map.
- **Adventure Clay** — terracotta dusk, sun-baked orange speed arc, turquoise pace accent, sand-coloured type and warm clay streets with orange highways.
- **Cream Retro** — cream paper backdrop, espresso dial markings, mustard-to-red speed arc, dark espresso pace disc with teal readout and a light vintage paper map.

The bottom-left **THEME** button cycles all three and stores the choice in `localStorage` under `omni-pace-theme`. The page's browser/status-bar theme colour follows along. The app icon stays the same across themes.

Demo coordinates start at Bengaluru and are synthetic.

## Pace examples

| Speed | Readout | Unit |
|---:|---:|---|
| 20 km/h | `3:00` | `MIN / KM` |
| 30 km/h | `2:00` | `MIN / KM` |
| 45 km/h | `1:20` | `MIN / KM` |
| 60 km/h | `1:00` | `MIN / KM` |
| 67 km/h | `54` | `SEC / KM` |
| 80 km/h | `45` | `SEC / KM` |
| 100 km/h | `36` | `SEC / KM` |
| 120 km/h | `30` | `SEC / KM` |

Formula: `pace (min/km) = 60 / speed (km/h)`. At standstill, or below 2.5 km/h, pace shows `—`.

## How the GPS reading works

- `navigator.geolocation.watchPosition` with high accuracy and no cached positions.
- Fixes worse than ±45 m horizontal accuracy are ignored; a ±12 m / ±25 m threshold drives the green / amber / red GPS status.
- Speed prefers the platform's Doppler speed (`coords.speed`) and falls back to displacement over time. Displacement-derived spikes are soft-clipped.
- Speed is smoothed twice: a ~0.9 s exponential filter on fixes, then a ~0.17 s needle interpolation in the animation loop.
- The needle is always clamped to the 0–120 dial, while the digital pill can show a higher speed. The dial's 100–120 zone is coloured as a hot zone purely for looks.
- Trip distance is accumulated only from moving, accurate steps, with a small gate that rejects GPS drift while stopped.
- No fix for 4.5 s → **SIGNAL STALE** (last reading held and visibly dimmed). No fix for 9 s → **NO SIGNAL** (speed and pace drop to `—`/zero).
- iOS/Android may pause geolocation when the page is in the background. Returning to the app resets staleness once new fixes arrive.

## Design research

Before the next visual redesign, the evidence base is collected in **[docs/research/digital-speedometer-design-research.md](docs/research/digital-speedometer-design-research.md)**: an illustrated study of digital speedometer form, space usage on rectangular phone displays, legibility, three-theme palette audit, reference displays and four wireframed layout directions. Its recommendation is to move the default landscape view from a circular dial to either a **twin speed/pace readout + full-height map** or a **wide ribbon arc + pace band**, keeping the current dial as an optional Classic mode.

## Stack

- Vite 8 + TypeScript, no UI framework.
- SVG dial with HTML/CSS readout overlays.
- CSS custom-property theme system (`data-theme` on `<html>`) with three complete palettes; per-theme SVG gradient stops and fallback-map tinting.
- MapLibre GL JS 6, lazy-loaded, plus an OpenFreeMap style fetched and restyled at runtime for each theme. MapLibre's worker is emitted as a hashed asset so it works on GitHub Pages subpaths and in the PWA precache.
- `vite-plugin-pwa` (Workbox `autoUpdate`) for offline app shell + manifest.
- Barlow Condensed and JetBrains Mono (bundled locally; no font CDN).
- Vitest unit tests for pace conversion, geo maths, the trip/speed state machine and all three map palettes.

## Develop

Requires Node 20.19+ or 22.12+.

```bash
npm install
npm run dev       # http://localhost:5173
npm test
npm run build
npm run preview   # http://localhost:4173
npm run icons     # regenerate public/icon.svg + public/icons/*.png
```

Useful test URLs:

```text
http://localhost:5173/?demo=1
http://localhost:5173/?demo=1&speed=30
http://localhost:5173/?demo=1&speed=67
http://localhost:5173/?demo=1&speed=112
```

## Deploy to GitHub Pages

This repo is already wired for Pages at https://johnmerston.github.io/omni-pace/: every push to `main` runs tests, builds and deploys via `.github/workflows/deploy.yml`.

To deploy a copy from scratch:

1. Create a GitHub repository and push this project to its `main` branch.
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. The workflow publishes `dist`; open `https://<username>.github.io/<repo>/` on the iPhone.

Vite is configured with `base: './'` and relative manifest/service-worker paths, so the same build works on a project subpath or a user site. HTTPS (provided by GitHub Pages) is required for geolocation, service workers and wake lock.

## Project layout

```text
index.html                  markup, SVG dial scaffold, fallback radar map art
src/main.ts                 GPS lifecycle, theme cycling, buttons, toast, map chrome
src/map.ts                  MapLibre boot, live theme swap, follow camera, marker
src/style.css               theme variables (Crystal/Clay/Cream) + cockpit layout
src/ui/gauge.ts             dial ticks, labels, needle and arc drawing
src/lib/pace.ts             pace/speed conversion + dial angle mapping
src/lib/geo.ts              haversine, bearing, coordinate formatting
src/lib/tracker.ts          speed smoothing, trip stats, staleness state machine
src/lib/demo.ts             synthetic GPS feed for previews
src/lib/mapStyle.ts         OpenFreeMap dark style -> 3 theme palettes
tests/                      Vitest suites (28 tests)
scripts/generate-icons.mjs  vector app icon + PNG sizes
```
