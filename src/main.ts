import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/barlow-condensed/latin-500-italic.css';
import '@fontsource/barlow-condensed/latin-800-italic.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';

import { DemoDrive } from './lib/demo';
import { formatCoordinate } from './lib/geo';
import { formatDuration, formatPace } from './lib/pace';
import type { ThemeName } from './lib/mapStyle';
import { RideTracker, type GeoFix, type Signal, type TrackerSnapshot } from './lib/tracker';
import { LiveMap, type MapMode } from './map';
import { initGauge } from './ui/gauge';

type UiSignal = Signal | 'error';

function must<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing required element: ${selector}`);
  return element;
}

const app = must<HTMLElement>('#app');
const gauge = initGauge(must<SVGSVGElement>('.dial'));

const paceValue = must<HTMLElement>('#paceValue');
const paceUnit = must<HTMLElement>('#paceUnit');
const paceNote = must<HTMLElement>('#paceNote');
const speedValue = must<HTMLElement>('#speedValue');
const coordLat = must<HTMLElement>('#coordLat');
const coordLon = must<HTMLElement>('#coordLon');
const headingValue = must<HTMLElement>('#headingValue');
const statusText = must<HTMLElement>('#statusText');
const mapPin = must<HTMLElement>('#mapPin');

const themeBtn = must<HTMLButtonElement>('#themeBtn');
const themeName = must<HTMLElement>('#themeName');
const themeDots = Array.from(must<HTMLElement>('#themeDots').children) as HTMLElement[];
const metaThemeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
const metaStatusBar = document.querySelector<HTMLMetaElement>(
  'meta[name="apple-mobile-web-app-status-bar-style"]',
);

const mapCard = must<HTMLElement>('#mapCard');
const mapModeLabel = must<HTMLElement>('#mapModeLabel');
const mapFallbackNote = must<HTMLElement>('#mapFallbackNote');
const mapHint = must<HTMLElement>('#mapHint');
const mapHintText = must<HTMLElement>('#mapHintText');
const mapNorth = must<HTMLElement>('#mapNorth');
const northDial = must<HTMLElement>('#northDial');
const recenterBtn = must<HTMLButtonElement>('#recenterBtn');

const statDistance = must<HTMLElement>('#statDistance');
const statTime = must<HTMLElement>('#statTime');
const statAvg = must<HTMLElement>('#statAvg');
const statMax = must<HTMLElement>('#statMax');

const startBtn = must<HTMLButtonElement>('#startBtn');
const startLabel = must<HTMLElement>('#startLabel');
const resetBtn = must<HTMLButtonElement>('#resetBtn');

const toast = must<HTMLElement>('#toast');
const toastText = must<HTMLElement>('#toastText');
const toastDemo = must<HTMLButtonElement>('#toastDemo');
const toastClose = must<HTMLButtonElement>('#toastClose');

const textCache = new WeakMap<Element, string>();
function setText(element: Element, text: string): void {
  if (textCache.get(element) !== text) {
    textCache.set(element, text);
    element.textContent = text;
  }
}

const tracker = new RideTracker();

const params = new URLSearchParams(window.location.search);
const demoParam = params.get('demo');
const speedParam = params.get('speed');
const demoSpeed =
  speedParam !== null && speedParam.trim() !== '' && Number.isFinite(Number(speedParam))
    ? Number(speedParam)
    : null;

let tracking = false;
let demoEnabled = demoParam === '1' || demoParam === 'true';
let demoOneShot = false;
let demoActive = false;
let demoDrive: DemoDrive | null = null;
let watchId: number | null = null;
let geoBlocked = false;
let lastGeoNoticeAt = 0;
let mapMode: MapMode = 'loading';
let mapFollowing = true;

interface ThemeDef {
  id: ThemeName;
  name: string;
  themeColor: string;
  statusBar: 'black-translucent' | 'default';
}

const THEMES: readonly ThemeDef[] = [
  { id: 'crystal', name: 'CRYSTAL NIGHT', themeColor: '#040915', statusBar: 'black-translucent' },
  { id: 'clay', name: 'ADVENTURE CLAY', themeColor: '#120a06', statusBar: 'black-translucent' },
  { id: 'cream', name: 'CREAM RETRO', themeColor: '#e9dabd', statusBar: 'default' },
];
const THEME_STORAGE_KEY = 'omni-pace-theme';

function readInitialTheme(): ThemeName {
  const fromDom = document.documentElement.dataset.theme;
  return THEMES.find((theme) => theme.id === fromDom)?.id ?? 'crystal';
}

let currentTheme: ThemeName = readInitialTheme();

let wakeLock: WakeLockSentinel | null = null;
let displaySpeed = 0;
let lastFrameTime = performance.now();
let toastTimer: number | null = null;
let mapPinRotation = '';

/* --------------------------------------------------------------------------
   Wake lock (keeps the screen awake while the instrument is running)
   -------------------------------------------------------------------------- */

async function acquireWakeLock(): Promise<void> {
  try {
    if (!('wakeLock' in navigator) || !navigator.wakeLock) return;
    if (wakeLock && !wakeLock.released) return;
    wakeLock = await navigator.wakeLock.request('screen');
  } catch {
    wakeLock = null;
  }
}

function releaseWakeLock(): void {
  const lock = wakeLock;
  wakeLock = null;
  if (lock) void lock.release().catch(() => undefined);
}

/* --------------------------------------------------------------------------
   Toast
   -------------------------------------------------------------------------- */

interface ToastOptions {
  kind?: 'info' | 'error';
  demoAction?: boolean;
  duration?: number;
}

function hideToast(): void {
  if (toastTimer !== null) {
    window.clearTimeout(toastTimer);
    toastTimer = null;
  }
  toast.hidden = true;
}

function showToast(message: string, options: ToastOptions = {}): void {
  const { kind = 'info', demoAction = false, duration = 7000 } = options;
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toast.hidden = true;
  // Toggling hidden restarts the entry animation on the next display.
  void toast.offsetWidth;
  toast.dataset.kind = kind;
  setText(toastText, message);
  toastDemo.hidden = !demoAction;
  toast.hidden = false;
  toastTimer = duration > 0 ? window.setTimeout(hideToast, duration) : null;
}

toastClose.addEventListener('click', hideToast);
toastDemo.addEventListener('click', () => {
  hideToast();
  if (tracking) endRide();
  demoEnabled = true;
  demoOneShot = true;
  geoBlocked = false;
  startRide();
});

/* --------------------------------------------------------------------------
   Live map + its HUD chrome
   -------------------------------------------------------------------------- */

function syncMapChrome(): void {
  const label = mapMode === 'ready' ? 'LIVE' : mapMode === 'fallback' ? 'OFFLINE' : 'LOADING';
  setText(mapModeLabel, label);
  mapCard.dataset.map = mapMode;
  mapFallbackNote.hidden = mapMode !== 'fallback';
  mapNorth.hidden = mapMode !== 'ready';
  recenterBtn.hidden = !(mapMode === 'ready' && !mapFollowing);
  mapCard.dataset.follow = mapFollowing ? 'true' : 'false';
}

function updateMapHint(snapshot: TrackerSnapshot, signal: UiSignal): void {
  const hasPosition = snapshot.lat !== null && snapshot.lon !== null;
  let hint = '';
  if (!hasPosition) {
    if (signal === 'acquiring') hint = 'SEARCHING FOR GPS';
    else if (signal === 'error') hint = 'LOCATION BLOCKED · TAP START TO RETRY';
    else if (signal === 'idle') hint = 'TAP START TO LOCATE';
  }

  const shouldHide = !(mapMode === 'ready' && hint !== '');
  if (mapHint.hidden !== shouldHide) mapHint.hidden = shouldHide;
  if (hint !== '') setText(mapHintText, hint);
}

function applyThemeUI(theme: ThemeName): void {
  const index = Math.max(
    0,
    THEMES.findIndex((entry) => entry.id === theme),
  );
  const def = THEMES[index];
  const next = THEMES[(index + 1) % THEMES.length];

  currentTheme = def.id;
  document.documentElement.dataset.theme = def.id;
  if (metaThemeColor) metaThemeColor.content = def.themeColor;
  if (metaStatusBar) metaStatusBar.content = def.statusBar;

  setText(themeName, def.name);
  themeDots.forEach((dot, dotIndex) => {
    dot.classList.toggle('is-active', dotIndex === index);
  });
  themeBtn.dataset.theme = def.id;
  const label = `Theme: ${def.name}. Switch to ${next.name}.`;
  themeBtn.setAttribute('aria-label', label);
  themeBtn.title = `${label} (T)`;
}

function cycleTheme(): void {
  const index = Math.max(
    0,
    THEMES.findIndex((entry) => entry.id === currentTheme),
  );
  const next = THEMES[(index + 1) % THEMES.length].id;
  applyThemeUI(next);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Private browsing or storage disabled: the theme still switches for this visit.
  }
  liveMap.setTheme(next);
}

applyThemeUI(currentTheme);

const liveMap = new LiveMap({
  container: must<HTMLElement>('#map'),
  northDial,
  recenterButton: recenterBtn,
  onModeChange: (mode) => {
    mapMode = mode;
    syncMapChrome();
  },
  onFollowChange: (following) => {
    mapFollowing = following;
    syncMapChrome();
  },
});
syncMapChrome();
themeBtn.addEventListener('click', cycleTheme);

/* --------------------------------------------------------------------------
   Start / stop / reset
   -------------------------------------------------------------------------- */

function syncStartButton(): void {
  setText(startLabel, tracking ? 'STOP' : 'START');
  startBtn.dataset.state = tracking ? 'running' : 'idle';
  startBtn.setAttribute('aria-pressed', String(tracking));
  startBtn.setAttribute(
    'aria-label',
    tracking ? 'Stop tracking and keep trip stats' : 'Start tracking',
  );
}

function handlePosition(position: GeolocationPosition): void {
  if (!tracking || demoActive) return;

  const coords = position.coords;
  const speed =
    typeof coords.speed === 'number' && Number.isFinite(coords.speed) && coords.speed >= 0
      ? coords.speed
      : null;
  const heading =
    typeof coords.heading === 'number' &&
    Number.isFinite(coords.heading) &&
    coords.heading >= 0 &&
    coords.heading < 360
      ? coords.heading
      : null;

  const fix: GeoFix = {
    lat: coords.latitude,
    lon: coords.longitude,
    accuracy: coords.accuracy,
    speed,
    heading,
    timestamp: Number.isFinite(position.timestamp) && position.timestamp > 0 ? position.timestamp : Date.now(),
  };

  tracker.ingest(fix);
}

function handleGeoError(error: GeolocationPositionError): void {
  if (!tracking || demoActive) return;

  if (error.code === 1) {
    // Permission denied: stop watching and explain how to recover.
    endRide({ geoBlocked: true });
    showToast(
      'Location is blocked. Allow location for this page with Precise Location on, then tap START again.',
      { kind: 'error', demoAction: true, duration: 0 },
    );
    return;
  }

  // POSITION_UNAVAILABLE or TIMEOUT: keep watching. Only mention it while there
  // has never been a usable fix — once we have one, staleness handles dropouts.
  const now = Date.now();
  const snapshot = tracker.sample(now);
  if (snapshot.signal !== 'acquiring') return;
  if (now - lastGeoNoticeAt > 20000) {
    lastGeoNoticeAt = now;
    showToast('Still searching for GPS. Give the phone a clear view of the sky.', {
      kind: 'info',
      demoAction: true,
      duration: 6500,
    });
  }
}

function startRide(): void {
  if (tracking) return;
  hideToast();
  geoBlocked = false;

  if (demoEnabled) {
    tracking = true;
    demoActive = true;
    demoDrive = new DemoDrive(tracker, demoSpeed);
    demoDrive.start();
    syncStartButton();
    return;
  }

  if (!('geolocation' in navigator)) {
    geoBlocked = true;
    showToast('This browser cannot provide location. Open the page in Safari on your iPhone, or try the demo.', {
      kind: 'error',
      demoAction: true,
      duration: 0,
    });
    syncStartButton();
    return;
  }

  tracking = true;
  demoActive = false;
  tracker.start();
  try {
    watchId = navigator.geolocation.watchPosition(handlePosition, handleGeoError, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 15000,
    });
  } catch {
    tracking = false;
    geoBlocked = true;
    tracker.stop(Date.now());
    watchId = null;
    showToast('Location could not start. Check site permissions, or try the demo.', {
      kind: 'error',
      demoAction: true,
      duration: 0,
    });
    syncStartButton();
    return;
  }
  void acquireWakeLock();
  syncStartButton();
}

function endRide(options: { geoBlocked?: boolean } = {}): void {
  if (!tracking) return;

  tracking = false;
  if (watchId !== null) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }

  const endedDemo = demoActive;
  if (demoDrive) {
    demoDrive.stop(Date.now());
    demoDrive = null;
  } else {
    tracker.stop(Date.now());
  }

  demoActive = false;
  // A demo launched from a GPS error toast is a one-off preview: once stopped,
  // the next START goes back to real GPS.
  if (endedDemo && demoOneShot) {
    demoEnabled = false;
    demoOneShot = false;
  }
  geoBlocked = options.geoBlocked === true;
  releaseWakeLock();
  syncStartButton();
}

startBtn.addEventListener('click', () => {
  if (tracking) endRide();
  else startRide();
});

resetBtn.addEventListener('click', () => {
  if (tracking) {
    tracker.resetTrip(Date.now());
  } else {
    tracker.resetTrip(Date.now());
    geoBlocked = false;
    liveMap.reset();
  }
});

/* --------------------------------------------------------------------------
   Demo shortcuts: ?demo=1 (optional &speed=67), keyboard D for demo, R to reset
   -------------------------------------------------------------------------- */

function toggleDemo(): void {
  const wasEnabled = demoEnabled;
  if (tracking) endRide();
  demoEnabled = !wasEnabled;
  demoOneShot = false;
  hideToast();
  if (demoEnabled) startRide();
}

window.addEventListener('keydown', (event) => {
  const target = event.target as HTMLElement | null;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
    return;
  }

  if (event.code === 'Space') {
    // A focused button handles Space natively.
    if (target && target.tagName === 'BUTTON') return;
    event.preventDefault();
    if (tracking) endRide();
    else startRide();
  } else if (event.key === 'r' || event.key === 'R') {
    if (!resetBtn.disabled) resetBtn.click();
  } else if (event.key === 'd' || event.key === 'D') {
    event.preventDefault();
    toggleDemo();
  } else if (event.key === 't' || event.key === 'T') {
    event.preventDefault();
    cycleTheme();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    const lock = wakeLock;
    wakeLock = null;
    if (lock) void lock.release().catch(() => undefined);
  } else if (tracking && !demoActive) {
    void acquireWakeLock();
  }
});

/* --------------------------------------------------------------------------
   Rendering
   -------------------------------------------------------------------------- */

function getUiSignal(snapshot: TrackerSnapshot): UiSignal {
  if (tracking) return snapshot.signal;
  return geoBlocked ? 'error' : 'idle';
}

function paceNoteFor(signal: UiSignal, hasPace: boolean): string {
  switch (signal) {
    case 'acquiring':
      return 'ACQUIRING GPS';
    case 'good':
      return hasPace ? 'LOWER IS FASTER' : 'AT REST';
    case 'stale':
      return 'SIGNAL STALE';
    case 'lost':
      return 'NO GPS SIGNAL';
    case 'error':
      return 'LOCATION BLOCKED';
    case 'idle':
    default:
      return 'KM/H → TIME PER KM';
  }
}

function statusLabelFor(signal: UiSignal, snapshot: TrackerSnapshot): string {
  switch (signal) {
    case 'acquiring':
      return 'SEARCHING GPS';
    case 'good': {
      const accuracy =
        snapshot.accuracy !== null ? ` · ±${Math.max(1, Math.round(snapshot.accuracy))} M` : '';
      return `${demoActive ? 'DEMO FEED' : 'GPS LOCK'}${accuracy}`;
    }
    case 'stale':
      return 'SIGNAL STALE';
    case 'lost':
      return 'NO SIGNAL';
    case 'error':
      return 'LOCATION BLOCKED';
    case 'idle':
    default:
      return 'STANDBY';
  }
}

function qualityFor(signal: UiSignal, snapshot: TrackerSnapshot): 'none' | 'good' | 'fair' | 'poor' {
  if (signal !== 'good' || snapshot.accuracy === null) return 'none';
  if (snapshot.accuracy <= 12) return 'good';
  if (snapshot.accuracy <= 25) return 'fair';
  return 'poor';
}

function render(snapshot: TrackerSnapshot, signal: UiSignal): void {
  const quality = qualityFor(signal, snapshot);
  if (app.dataset.signal !== signal) app.dataset.signal = signal;
  if (app.dataset.quality !== quality) app.dataset.quality = quality;
  const demoAttr = demoActive && tracking ? 'true' : 'false';
  if (app.dataset.demo !== demoAttr) app.dataset.demo = demoAttr;

  // Pace disc: only show a number when the reading is live (or briefly stale).
  const speedLive = signal === 'good' || signal === 'stale';
  const pace = speedLive ? formatPace(displaySpeed) : formatPace(0);
  setText(paceValue, pace.value);
  setText(paceUnit, pace.unit);
  setText(paceNote, paceNoteFor(signal, pace.valid));

  paceValue.classList.toggle('size-md', pace.value.length >= 3 && pace.value.length <= 4);
  paceValue.classList.toggle('size-sm', pace.value.length >= 5);
  paceValue.classList.toggle('under-minute', pace.valid && pace.underMinute);
  paceValue.classList.toggle('is-empty', !pace.valid);

  // Digital speed pill in the lower gap of the dial.
  if (signal === 'acquiring' || signal === 'lost' || signal === 'error') {
    setText(speedValue, '—');
  } else {
    setText(speedValue, String(Math.max(0, Math.round(displaySpeed))));
  }

  // Map HUD.
  setText(statusText, statusLabelFor(signal, snapshot));
  setText(
    coordLat,
    snapshot.lat !== null ? formatCoordinate(snapshot.lat, 'lat') : '--.-----°',
  );
  setText(
    coordLon,
    snapshot.lon !== null ? formatCoordinate(snapshot.lon, 'lon') : '--.-----°',
  );
  setText(
    headingValue,
    snapshot.heading !== null ? `${String(Math.round(snapshot.heading) % 360).padStart(3, '0')}°` : '---°',
  );

  const rotation = `rotate(${(snapshot.heading ?? 0).toFixed(1)}deg)`;
  if (rotation !== mapPinRotation) {
    mapPinRotation = rotation;
    mapPin.style.transform = rotation;
  }

  // Live vector map (falls back to the radar art if tiles can't load).
  liveMap.update({
    lat: snapshot.lat,
    lon: snapshot.lon,
    heading: snapshot.heading,
    speedKmh: snapshot.speedKmh,
    signal,
  });
  updateMapHint(snapshot, signal);

  // Trip computer.
  setText(statDistance, (snapshot.distanceM / 1000).toFixed(2));
  setText(statTime, formatDuration(snapshot.durationMs));
  setText(statAvg, String(Math.max(0, Math.round(snapshot.avgKmh))));
  setText(statMax, String(Math.max(0, Math.round(snapshot.maxKmh))));

  const hasTripData =
    snapshot.distanceM > 0 || snapshot.durationMs > 0 || snapshot.maxKmh > 0;
  const shouldDisableReset = !tracking && !hasTripData;
  if (resetBtn.disabled !== shouldDisableReset) resetBtn.disabled = shouldDisableReset;
}

function frame(now: number): void {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  const snapshot = tracker.sample(Date.now());
  const signal = getUiSignal(snapshot);
  const targetSpeed = tracking ? snapshot.speedKmh : 0;

  // Needle/arc interpolation on top of the tracker's fix-level smoothing.
  const tau = 0.17;
  displaySpeed += (targetSpeed - displaySpeed) * (1 - Math.exp(-dt / tau));
  if (Math.abs(targetSpeed - displaySpeed) < 0.015) displaySpeed = targetSpeed;

  gauge.setSpeed(displaySpeed);
  render(snapshot, signal);

  window.requestAnimationFrame(frame);
}

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */

syncStartButton();
if (demoEnabled) startRide();
window.requestAnimationFrame((now) => {
  lastFrameTime = now;
  frame(now);
});
