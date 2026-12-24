# Omni Pace

**Live:** https://johnmerston.github.io/omni-pace/ · **Repo:** https://github.com/Johnmerston/omni-pace

![Omni Pace cockpit in the default Titan Blue theme, showing 67 km/h, pace, date, analog clock and live map](docs/screenshot.webp)

A GPS speedometer and navigation map for the phone — built for a 2012 three-cylinder Omni van that doesn't have a working speedo.

- **Top speed bar:** a large fixed **km/h** readout beside a thick, glowing 0–120 bar that fills as speed rises, with scale marks that light up as they are passed. GPS status, a tap-to-reset trip strip (distance, time, average, max) and **START / STOP** live in the same bar.
- **Left panel:** a compact **PACE** card showing how long one kilometre takes (e.g. `2:00 MIN / KM` at 30 km/h, `54 SEC / KM` at 67 km/h), a date bar below it (`FRI · 25 DEC 2026`), and a live dial-only analog clock — a blue cushion-square case, sunburst dial and date window, with no strap. The clock and date follow the device's local time.
- **Map panel:** a clean, north-up vector map that follows your position. While following, the arrow stays pinned at the centre and the map moves beneath it. It's just a map by default — with the arrow and attribution — until you tap the round search button in the bottom-right corner. Search takes a place name or a pasted **Google Maps link**; picking a result calculates a real driving route, draws it on the map with a destination pin and shows turn-by-turn instructions, remaining distance, time, ETA and arrival. Dragging the map pauses follow, drops the arrow to your true position and reveals **RECENTER**. Leaving the route triggers a reroute.
- **Four switchable themes:** the round **THEME** key beside the map cycles **Titan Blue → Crystal Night → Adventure Clay → Cream Retro**. The whole cockpit and the vector map restyle together, mid-route included, and the choice is saved on the device.
- **PWA:** installs to the iPhone Home Screen, keeps the screen awake while tracking, and caches the app shell for offline use. Without a network connection the map panel falls back to a simple placeholder while speed, pace, clock and trip stats keep working. There is no backend and no analytics.

| Titan Blue (default) | Crystal Night |
| --- | --- |
| ![Titan Blue theme](docs/screenshot.webp) | ![Crystal Night theme](docs/theme-crystal.webp) |
| **Adventure Clay** | **Cream Retro** |
| ![Adventure Clay theme](docs/theme-clay.webp) | ![Cream Retro theme](docs/theme-cream.webp) |

| Search a destination | Driving navigation | Portrait layout |
| --- | --- | --- |
| ![Place search panel over the map](docs/search.webp) | ![Route, destination pin and turn banner](docs/navigation.webp) | ![Portrait layout](docs/portrait.webp) |

## Use it

1. Open the GitHub Pages URL on the iPhone in Safari.
2. Tap **Share → Add to Home Screen**, then open **Omni Pace** from the Home Screen.
3. Turn the phone sideways — landscape is the primary layout, with a compact scale for phone-height screens; portrait stacks the map above pace and clock. The layout respects iPhone safe areas (rounded corners and the landscape Dynamic Island) when installed to the Home Screen.
4. Tap **START** and allow location access with **Precise Location** on.
5. **STOP** ends the trip (and any active navigation) but keeps the trip stats visible. Tap the trip strip in the speed bar to reset distance, time, average and max. The round **THEME** key switches themes.

Tracking only runs while the page is open and the screen stays on. Locking the phone or switching apps pauses location updates; current iOS supports Screen Wake Lock so the display can stay awake, but background GPS would need a native app. GPS also needs a clear view of the sky — tunnels, basement car parks and dense tall buildings will make the reading stale or drop out. It is an informational gauge, not a certified speedometer. Set it up parked, mount it securely, and don't tap it while driving.

### Live map and navigation

- **Map engine:** [MapLibre GL JS](https://maplibre.org/) 6 with vector tiles and style from [OpenFreeMap](https://openfreemap.org/) — free, no API key, no registration. The fetched `dark` style is recoloured in the browser to match the active theme: cobalt and steel for Titan Blue, deep sapphire for Crystal Night, terracotta dusk for Adventure Clay, or vintage paper for Cream Retro. Switching themes restyles the live map in place without moving the camera and restores any active route.
- **Map behaviour:** the camera follows your position, north-up. On the first fix it eases to your location while the arrow stays fixed at the centre; as new fixes arrive the map slides underneath the arrow instead of letting the arrow drift. Dragging the map pauses follow, reveals **RECENTER** and shows the arrow at its real map position until you recenter. The map itself stays clean: arrow, attribution, search key and, when searching or navigating, the panels you asked for.
- **Search:** the round search button in the map's bottom-right corner opens the place finder. Search is explicit — press Enter or the arrow button (there is no type-ahead/autocomplete). It accepts free text (OpenStreetMap [Nominatim](https://nominatim.org/)) or a pasted **map link**:
  - Full Google Maps URLs (and Apple Maps `ll=` links) are read locally: coordinates come from `!3d/!4d`, `@lat,lng`, or query parameters such as `q=lat,lng`.
  - Google Maps **short links** such as `https://maps.app.goo.gl/…` (also `goo.gl/maps`, `g.co`, with or without `?g_st=…`) are expanded to their final URL through the [Jina reader](https://r.jina.ai/), because Google's short-link hosts do not allow cross-origin redirects in the browser. Coordinates are read from the resolved URL; when the resolved URL only carries a place name (e.g. `maps.google.com?q=CSI+Christ+Church,9th+St,…`), the map pin is read from the place page itself. For example `https://maps.app.goo.gl/7AmXBtULq5hsGDAB9` resolves to Kaniyur Toll Plaza and `https://maps.app.goo.gl/5MbwLSF1QaGHQMV67?g_st=ic` resolves to CSI Christ Church, Coimbatore.
  - Text-only map links fall back to a Nominatim lookup by the place name in the link.
  Selecting a place needs a live GPS position, so tap **START** first if you haven't.
- **Routing:** selecting a result requests a driving route from your current position to that place using the public [OSRM](https://project-osrm.org/) demo server, then draws the route with a destination pin. The banner shows the next manoeuvre, distance to it, remaining distance, remaining time and ETA. Arrival is detected within 25 m of the destination; straying more than ~55 m off the route for a couple of fixes triggers an automatic reroute from your current position. **×** on the banner ends navigation; **STOP** also ends it.
- **Offline / failures:** the placeholder map art appears while MapLibre boots, and returns with `MAP UNAVAILABLE · SPEED & PACE STILL LIVE` if the style or tiles can't load. Search is disabled while the map isn't ready, and speeds, pace, clock and trip stats keep working from GPS. Routing and search also need a network connection.
- **Privacy note:** the app has no backend. Loading the map sends tile, style and glyph requests to `tiles.openfreemap.org`, revealing the map area viewed. Searching sends your typed query (and a coarse viewbox around your position when known) to `nominatim.openstreetmap.org`. Pasting a **short** map link sends that short URL to `r.jina.ai` to resolve the redirect; full map links are parsed on-device without any request. Requesting a route sends your origin and chosen destination coordinates to `router.project-osrm.org`. These are public, best-effort community/demo services with usage policies and no uptime guarantee; heavy use should be pointed at your own endpoints. GPS coordinates are never sent to an app server of ours.
- **Attribution:** the map panel always shows `© OpenFreeMap · © OpenMapTiles · © OpenStreetMap · Route OSRM`, linking to each project; the search panel credits OpenStreetMap Nominatim for text search and r.jina.ai for Google link expansion. Map data © OpenStreetMap contributors, available under the Open Database License.

### Demo mode

Useful for previewing the instrument and navigation without GPS or permission:

- Open `https://<your-site>/?demo=1` for a simulated drive loop around Bengaluru.
- Add `&speed=67` (any 0–120 value) to hold a constant speed for screenshots.
- Add `&theme=crystal` (or `titan`, `clay`, `cream`) to preview a theme directly.
- Search and map links work in demo mode too: for example open `?demo=1&speed=25`, tap the search button and try `Cubbon Park Bengaluru`, a full Google Maps URL, or a short link such as `https://maps.app.goo.gl/7AmXBtULq5hsGDAB9`.
- On desktop: `D` toggles the demo, `Space` starts/stops, `R` resets the trip, `T` cycles themes, `/` opens or closes search and `Esc` closes it.
- If location is blocked, the error toast also offers **TRY DEMO**. That preview is one-off: stop it and the next **START** goes back to real GPS. (The `?demo=1` URL keeps demo mode until you reload without it.)

### Themes

- **Titan Blue** (default) — cobalt and royal blue panels, polished steel highlights, deep blue sunburst watch dial, glowing ice-blue speed track and a cobalt night map. Derived from the SPEEDO layout and a Titan Classique Slim Square blue dial watch.
- **Crystal Night** — deep sapphire glass, icy cyan speed bar, cyan pace accent and a dark blue night map.
- **Adventure Clay** — terracotta dusk, sun-baked orange speed bar, turquoise pace accent, sand-coloured type and warm clay streets with orange highways.
- **Cream Retro** — cream paper backdrop, an espresso speed bar with amber fill, a brass-cased clock, orange accent and a light vintage paper map.

The round **THEME** key beside the map cycles all four; `T` does the same on a keyboard. The choice is stored in `localStorage` under `omni-pace-theme-v2`, and the page's browser/status-bar theme colour follows along. The app icon stays the same across themes.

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
- Speed is smoothed twice: a ~0.9 s exponential filter on fixes, then a ~0.17 s easing in the animation loop that drives the readout, bar and pace.
- The speed bar clamps at the 120 end of the track, while the numeric readout can show a higher speed. Scale markings are 0, 20, 40, 60, 80, 100, 120 km/h.
- Trip distance is accumulated only from moving, accurate steps, with a small gate that rejects GPS drift while stopped.
- No fix for 4.5 s → **SIGNAL STALE** (last reading held and visibly dimmed). No fix for 9 s → **NO SIGNAL** (speed and pace drop to `—`/zero).
- iOS/Android may pause geolocation when the page is in the background. Returning to the app resets staleness once new fixes arrive.

## Design research

The evidence base behind the alternative themes and the clean-map layout is collected in **[docs/research/digital-speedometer-design-research.md](docs/research/digital-speedometer-design-research.md)**: an illustrated study of digital speedometer form, space usage on rectangular phone displays, legibility, palette audits and wireframed layout directions. The default cockpit follows the `SPEEDO.pptx` reference deck and the Titan Classique blue watch; the research themes remain available from the theme key.

## Stack

- Vite 8 + TypeScript, no UI framework.
- HTML/CSS large numeric speed readout with a thick glowing bar; inline SVG dial-only analog clock; CSS custom-property theme system (`data-theme` on `<html>`) with four complete palettes.
- MapLibre GL JS 6, lazy-loaded, with an OpenFreeMap style fetched and recoloured at runtime for each theme. MapLibre's worker is emitted as a hashed asset so it works on GitHub Pages subpaths and in the PWA precache.
- OpenStreetMap Nominatim (explicit place search), Google/Apple Maps link parsing and the public OSRM demo server (driving routes); pure TypeScript helpers for search, map links, route parsing, progress projection, off-route detection and turn instructions.
- `vite-plugin-pwa` (Workbox `autoUpdate`) for offline app shell + manifest.
- Barlow Condensed and JetBrains Mono (bundled locally; no font CDN).
- Vitest unit tests for pace conversion, geo maths, the trip/speed state machine, map-link parsing, route instructions/progress, and all four map palettes.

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
http://localhost:5173/?demo=1&speed=25&theme=titan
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
index.html                  markup: speed bar, pace + date + clock panel, clean map, search/nav overlays, fallback art
src/main.ts                 GPS lifecycle, speed bar, theme cycling, date bar, clock, search + navigation state, toast
src/map.ts                  MapLibre boot, live theme swap, centre-locked arrow/follow camera, route layers
src/style.css               four theme variable sets + cockpit layout, safe areas, thick speed bar, map overlays
src/ui/watch.ts             live SVG analog clock dial (hands, date, case, crown — no strap)
src/lib/navigation.ts       Nominatim search, Google/Apple Maps link parsing, OSRM routing, progress + instructions
src/lib/pace.ts             pace/speed conversion + max speed
src/lib/geo.ts              haversine, bearing, coordinate formatting
src/lib/tracker.ts          speed smoothing, trip stats, staleness state machine
src/lib/demo.ts             synthetic GPS feed for previews
src/lib/mapStyle.ts         OpenFreeMap dark style -> 4 theme palettes (Titan default)
tests/                      Vitest suites (45 tests)
scripts/generate-icons.mjs  vector app icon + PNG sizes
SPEEDO.pptx                 layout reference deck
```
