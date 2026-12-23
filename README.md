# Omni Pace

![Omni Pace dashboard in landscape, showing 67 km/h and a 54 sec/km pace](docs/screenshot.webp)

A landscape-first GPS speedometer for the phone — built for a 2012 three-cylinder Omni van that doesn't have a working speedo.

- **Outer ring:** speed in **km/h**, 0–120, with a sweeping amber needle and arc.
- **Inner pace disc:** how long **one kilometre takes** at the current speed. At 60 km/h it shows `1:00 MIN / KM`; above 60 km/h it switches to plain seconds, e.g. `54 SEC / KM` at 67 km/h. Lower is faster.
- **Right side:** a live GPS panel with a map placeholder for now (no tile engine yet), showing real coordinates, accuracy, heading and a pulsing position marker.
- **Trip computer:** distance, time, average speed, max speed, reset.
- **PWA:** installs to the iPhone Home Screen, keeps the screen awake while tracking, and caches the app shell for offline use. Everything is computed on the phone; there is no backend and no analytics.

## Use it

1. Open the GitHub Pages URL on the iPhone in Safari.
2. Tap **Share → Add to Home Screen**, then open **Omni Pace** from the Home Screen.
3. Turn the phone sideways and mount it where you can see it without holding it.
4. Tap **START** and allow location access with **Precise Location** on.
5. **STOP** ends the trip but keeps the stats visible. The circular-arrow button resets them.

Tracking only runs while the page is open and the screen stays on. Locking the phone or switching apps pauses location updates; current iOS supports Screen Wake Lock so the display can stay awake, but background GPS would need a native app. GPS also needs a clear view of the sky — tunnels, basement car parks and dense tall buildings will make the reading stale or drop out. It is an informational gauge, not a certified speedometer. Set it up parked, mount it securely, and don't tap it while driving.

### Map status

The right-hand panel is intentionally a **preview placeholder**. The marker, coordinates, heading and accuracy are live GPS data; the road artwork is decorative and does not pan or use your location for tiles yet.

### Demo mode

Useful for previewing the instrument without GPS or permission:

- Open `https://<your-site>/?demo=1` for a simulated drive loop.
- Add `&speed=67` (any 0–120 value) to hold a constant speed for screenshots.
- On desktop: `D` toggles the demo, `Space` starts/stops, `R` resets.
- If location is blocked, the error toast also offers **TRY DEMO**. That preview is one-off: stop it and the next **START** goes back to real GPS. (The `?demo=1` URL keeps demo mode until you reload without it.)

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

## Stack

- Vite 8 + TypeScript, no UI framework.
- SVG dial with HTML/CSS readout overlays.
- `vite-plugin-pwa` (Workbox `autoUpdate`) for offline app shell + manifest.
- Barlow Condensed and JetBrains Mono (bundled locally; no font CDN).
- Vitest unit tests for pace conversion, geo maths and the trip/speed state machine.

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

1. Create a GitHub repository and push this project to its `main` branch.
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) runs tests and builds on every push, then publishes `dist`.
4. Open `https://<username>.github.io/<repo>/` on the iPhone.

Vite is configured with `base: './'` and relative manifest/service-worker paths, so the same build works on a project subpath or a user site. HTTPS (provided by GitHub Pages) is required for geolocation, service workers and wake lock.

## Project layout

```text
index.html                  markup, SVG dial scaffold, decorative map art
src/main.ts                 GPS lifecycle, UI state, buttons, toast, demo hook
src/style.css               cockpit layout, dial/map/trip styling, responsive rules
src/ui/gauge.ts             dial ticks, labels, needle and arc drawing
src/lib/pace.ts             pace/speed conversion + dial angle mapping
src/lib/geo.ts              haversine, bearing, coordinate formatting
src/lib/tracker.ts          speed smoothing, trip stats, staleness state machine
src/lib/demo.ts             synthetic GPS feed for previews
tests/                      Vitest suites
scripts/generate-icons.mjs  vector app icon + PNG sizes
```
