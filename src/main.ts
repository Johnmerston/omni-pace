import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/barlow-condensed/latin-500-italic.css';
import '@fontsource/barlow-condensed/latin-800-italic.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';

import { DemoDrive } from './lib/demo';
import type { ThemeName } from './lib/mapStyle';
import {
  fetchDrivingRoute,
  formatRouteDistance,
  isMapLink,
  resolveMapLink,
  routeProgress,
  searchPlaces,
  turnArrowAngle,
  type NavigationRoute,
  type PlaceResult,
  type RouteProgress,
} from './lib/navigation';
import { formatDuration, formatPace, MAX_SPEED_KMH } from './lib/pace';
import { RideTracker, type GeoFix, type Signal, type TrackerSnapshot } from './lib/tracker';
import { LiveMap, type MapMode } from './map';
import { initWatch } from './ui/watch';

type UiSignal = Signal | 'error';

function must<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing required element: ${selector}`);
  return element;
}

/* --------------------------------------------------------------------------
   DOM
   -------------------------------------------------------------------------- */

const app = must<HTMLElement>('#app');
const mapCard = must<HTMLElement>('#mapCard');
const mapFallbackNote = must<HTMLElement>('#mapFallbackNote');
const searchBtn = must<HTMLButtonElement>('#searchBtn');
const recenterBtn = must<HTMLButtonElement>('#recenterBtn');

const startBtn = must<HTMLButtonElement>('#startBtn');
const startLabel = must<HTMLElement>('#startLabel');
const resetBtn = must<HTMLButtonElement>('#resetBtn');

const speedFill = must<HTMLElement>('#speedFill');
const speedValue = must<HTMLElement>('#speedValue');
const speedScale = must<HTMLElement>('#speedScale');

const paceValue = must<HTMLElement>('#paceValue');
const paceUnit = must<HTMLElement>('#paceUnit');
const dateBar = must<HTMLElement>('.date-bar');
const dateDay = must<HTMLElement>('#dateDay');
const dateText = must<HTMLElement>('#dateText');
const statusText = must<HTMLElement>('#statusText');

const statDistance = must<HTMLElement>('#statDistance');
const statTime = must<HTMLElement>('#statTime');
const statAvg = must<HTMLElement>('#statAvg');
const statMax = must<HTMLElement>('#statMax');

const themeBtn = must<HTMLButtonElement>('#themeBtn');
const metaThemeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
const metaStatusBar = document.querySelector<HTMLMetaElement>(
  'meta[name="apple-mobile-web-app-status-bar-style"]',
);

const searchPanel = must<HTMLElement>('#searchPanel');
const placeForm = must<HTMLFormElement>('#placeForm');
const placeInput = must<HTMLInputElement>('#placeInput');
const searchClose = must<HTMLButtonElement>('#searchClose');
const placeStatus = must<HTMLElement>('#placeStatus');
const placeResults = must<HTMLUListElement>('#placeResults');

const navBanner = must<HTMLElement>('#navBanner');
const navInstruction = must<HTMLElement>('#navInstruction');
const navMeta = must<HTMLElement>('#navMeta');
const navExitBtn = must<HTMLButtonElement>('#navExitBtn');

const toast = must<HTMLElement>('#toast');
const toastText = must<HTMLElement>('#toastText');
const toastDemo = must<HTMLButtonElement>('#toastDemo');
const toastClose = must<HTMLButtonElement>('#toastClose');

initWatch(must<HTMLElement>('#watch'));

/* --------------------------------------------------------------------------
   Date bar (device local date)
   -------------------------------------------------------------------------- */

const DAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
const MONTH_NAMES = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

function updateDateBar(): void {
  const now = new Date();
  setText(dateDay, DAY_NAMES[now.getDay()]);
  setText(dateText, `${now.getDate()} ${MONTH_NAMES[now.getMonth()]} ${now.getFullYear()}`);
  dateBar.setAttribute(
    'aria-label',
    `Today: ${now.toLocaleDateString(undefined, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })}`,
  );
}

/* --------------------------------------------------------------------------
   Text helpers + state
   -------------------------------------------------------------------------- */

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

let wakeLock: WakeLockSentinel | null = null;
let displaySpeed = 0;
let lastFrameTime = performance.now();
let toastTimer: number | null = null;

let mapMode: MapMode = 'loading';
let mapFollowing = true;

/* --------------------------------------------------------------------------
   Themes: Titan Blue (default) + three research themes
   -------------------------------------------------------------------------- */

interface ThemeDef {
  id: ThemeName;
  name: string;
  themeColor: string;
  statusBar: 'black-translucent' | 'default';
}

const THEMES: readonly ThemeDef[] = [
  { id: 'titan', name: 'TITAN BLUE', themeColor: '#061127', statusBar: 'black-translucent' },
  { id: 'crystal', name: 'CRYSTAL NIGHT', themeColor: '#040915', statusBar: 'black-translucent' },
  { id: 'clay', name: 'ADVENTURE CLAY', themeColor: '#120a06', statusBar: 'black-translucent' },
  { id: 'cream', name: 'CREAM RETRO', themeColor: '#e9dabd', statusBar: 'default' },
];
const THEME_STORAGE_KEY = 'omni-pace-theme-v2';

function readInitialTheme(): ThemeName {
  const fromDom = document.documentElement.dataset.theme;
  return THEMES.find((theme) => theme.id === fromDom)?.id ?? 'titan';
}

let currentTheme: ThemeName = readInitialTheme();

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

  themeBtn.dataset.theme = def.id;
  const label = `Theme: ${def.name}. Activate to switch to ${next.name}.`;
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
    // Storage disabled: the theme still switches for this visit.
  }
  liveMap.setTheme(next);
}

/* --------------------------------------------------------------------------
   Wake lock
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
  void toast.offsetWidth;
  toast.dataset.kind = kind;
  setText(toastText, message);
  toastDemo.hidden = !demoAction;
  toast.hidden = false;
  toastTimer = duration > 0 ? window.setTimeout(hideToast, duration) : null;
}

toastClose.addEventListener('click', hideToast);

/* --------------------------------------------------------------------------
   Map UI chrome (search, recenter, fallback note)
   -------------------------------------------------------------------------- */

function syncMapUi(): void {
  mapCard.dataset.map = mapMode;
  mapFallbackNote.hidden = mapMode !== 'fallback';
  searchBtn.disabled = mapMode !== 'ready';
  recenterBtn.hidden = !(mapMode === 'ready' && !mapFollowing);
  if (mapMode !== 'ready' && searchOpen) closeSearch();
}

/* --------------------------------------------------------------------------
   Search + navigation
   -------------------------------------------------------------------------- */

interface NavState {
  route: NavigationRoute;
  arrived: boolean;
  offRouteCount: number;
  lastRerouteAt: number;
  rerouting: boolean;
  controller: AbortController | null;
  lastProgress: RouteProgress | null;
}

let searchOpen = false;
let searchController: AbortController | null = null;
let routeController: AbortController | null = null;
let nav: NavState | null = null;
let navBannerKey = '';

function setSearchStatus(message: string, kind: 'info' | 'error' = 'info'): void {
  setText(placeStatus, message);
  placeStatus.dataset.kind = kind;
}

function setSearchLoading(loading: boolean): void {
  searchPanel.dataset.loading = loading ? 'true' : 'false';
  placeInput.setAttribute('aria-busy', loading ? 'true' : 'false');
  searchBtn.setAttribute('aria-busy', loading ? 'true' : 'false');
}

function clearPlaceResults(): void {
  placeResults.replaceChildren();
}

function renderPlaceResults(places: PlaceResult[]): void {
  clearPlaceResults();

  for (const place of places) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'search-result';
    button.setAttribute('role', 'option');

    const name = document.createElement('span');
    name.className = 'sr-name';
    name.textContent = place.name;
    const detail = document.createElement('span');
    detail.className = 'sr-detail';
    detail.textContent = place.detail || `${place.lat.toFixed(4)}, ${place.lon.toFixed(4)}`;

    button.append(name, detail);
    button.addEventListener('click', () => {
      void selectPlace(place);
    });
    li.appendChild(button);
    placeResults.appendChild(li);
  }
}

function openSearch(): void {
  if (mapMode !== 'ready') return;
  searchOpen = true;
  searchPanel.hidden = false;
  searchBtn.setAttribute('aria-expanded', 'true');
  searchBtn.classList.add('is-open');
  window.requestAnimationFrame(() => {
    placeInput.focus({ preventScroll: true });
    placeInput.select();
  });
}

function closeSearch(): void {
  if (!searchOpen && searchPanel.hidden) return;
  searchOpen = false;
  searchPanel.hidden = true;
  searchBtn.setAttribute('aria-expanded', 'false');
  searchBtn.classList.remove('is-open');
  setSearchLoading(false);
  if (searchController) {
    searchController.abort();
    searchController = null;
  }
}

async function runPlaceSearch(): Promise<void> {
  const query = placeInput.value.trim();
  if (query.length < 2) {
    clearPlaceResults();
    setSearchStatus('Type a place or address, or paste a Google Maps link.', 'error');
    placeInput.focus({ preventScroll: true });
    return;
  }

  if (searchController) searchController.abort();
  const controller = new AbortController();
  searchController = controller;
  const link = isMapLink(query);
  let timedOut = false;
  const timer = window.setTimeout(
    () => {
      timedOut = true;
      controller.abort();
    },
    link ? 16000 : 9500,
  );

  clearPlaceResults();
  setSearchLoading(true);
  setSearchStatus(link ? 'Reading Google Maps link…' : 'Searching…');

  const live = tracker.sample(Date.now());
  const near =
    live.lat !== null && live.lon !== null ? { lat: live.lat, lon: live.lon } : undefined;

  try {
    if (link) {
      const place = await resolveMapLink(query, { near, signal: controller.signal });
      if (searchController !== controller) return;
      if (!place) {
        setSearchStatus(
          "Couldn't read a location from that Maps link. Open it, wait for the place to load, then copy the full link or search by name.",
          'error',
        );
        return;
      }
      renderPlaceResults([place]);
      setSearchStatus('Google Maps location found — choose it to start navigation.');
      return;
    }

    const places = await searchPlaces(query, { near, signal: controller.signal });
    if (searchController !== controller) return;
    renderPlaceResults(places);
    if (places.length === 0) {
      setSearchStatus('No places found. Try a landmark, street, area, or paste a Google Maps link.');
    } else {
      setSearchStatus(`${places.length} ${places.length === 1 ? 'place' : 'places'} found — choose a destination.`);
    }
  } catch {
    if (searchController !== controller) return;
    if (controller.signal.aborted && !timedOut) return;
    if (link) {
      setSearchStatus(
        timedOut
          ? 'Reading the Google Maps link timed out. Check your connection and try again.'
          : "Couldn't open that short Maps link. Paste the full google.com/maps link, or search the place by name.",
        'error',
      );
      return;
    }
    setSearchStatus(
      timedOut
        ? 'Search timed out. Check your connection and try again.'
        : 'Search is unavailable right now. Check your connection and try again.',
      'error',
    );
  } finally {
    window.clearTimeout(timer);
    if (searchController === controller) {
      searchController = null;
      setSearchLoading(false);
    }
  }
}

async function selectPlace(place: PlaceResult): Promise<void> {
  const current = tracker.sample(Date.now());
  if (!tracking || current.lat === null || current.lon === null) {
    setSearchStatus('Waiting for your location — tap START, then pick a destination again.', 'error');
    return;
  }

  if (routeController) routeController.abort();
  const controller = new AbortController();
  routeController = controller;
  let timedOut = false;
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 12000);

  setSearchLoading(true);
  setSearchStatus(`Finding a route to ${place.name}…`);

  try {
    const route = await fetchDrivingRoute(
      { lat: current.lat, lon: current.lon },
      place,
      controller.signal,
    );
    if (routeController !== controller) return;
    routeController = null;
    setSearchLoading(false);
    closeSearch();
    beginNavigation(route);
  } catch {
    if (routeController !== controller) return;
    routeController = null;
    setSearchLoading(false);
    if (controller.signal.aborted && !timedOut) return;
    setSearchStatus(
      timedOut
        ? 'Finding a route timed out. Check your connection and try again.'
        : 'Could not find a driving route to that place. Try a nearby landmark.',
      'error',
    );
  } finally {
    window.clearTimeout(timer);
  }
}

function formatEta(remainingSeconds: number): string {
  const arrival = new Date(Date.now() + Math.max(0, remainingSeconds) * 1000);
  return `${String(arrival.getHours()).padStart(2, '0')}:${String(arrival.getMinutes()).padStart(2, '0')}`;
}

function beginNavigation(route: NavigationRoute): void {
  if (nav?.controller) nav.controller.abort();
  liveMap.showRoute(route);
  nav = {
    route,
    arrived: false,
    offRouteCount: 0,
    lastRerouteAt: 0,
    rerouting: false,
    controller: null,
    lastProgress: null,
  };
  navBannerKey = '';
  navBanner.hidden = false;
}

function endNavigation(): void {
  if (routeController) {
    routeController.abort();
    routeController = null;
    setSearchLoading(false);
  }
  if (nav?.controller) nav.controller.abort();
  nav = null;
  navBannerKey = '';
  navBanner.hidden = true;
  liveMap.clearRoute();
}

function setNavBanner(state: {
  instruction: string;
  meta: string;
  angle: number;
  arrived: boolean;
  loading: boolean;
}): void {
  const key = `${state.arrived ? 1 : 0}|${state.loading ? 1 : 0}|${state.angle}|${state.instruction}|${state.meta}`;
  if (key === navBannerKey) return;
  navBannerKey = key;
  setText(navInstruction, state.instruction);
  setText(navMeta, state.meta);
  navBanner.dataset.arrived = state.arrived ? 'true' : 'false';
  navBanner.dataset.loading = state.loading ? 'true' : 'false';
  navBanner.style.setProperty('--turn-angle', `${state.angle}deg`);
}

function renderNavBanner(progress: RouteProgress | null, signal: UiSignal | null): void {
  if (!nav) return;

  if (nav.arrived) {
    const distanceText = progress ? formatRouteDistance(progress.remainingMeters) : '';
    setNavBanner({
      instruction: `Arrived at ${nav.route.destination.name}`,
      meta: `Destination reached${distanceText ? ` · ${distanceText} from pin` : ''} — tap × to finish`,
      angle: 0,
      arrived: true,
      loading: false,
    });
    return;
  }

  if (nav.rerouting) {
    setNavBanner({
      instruction: 'Rerouting…',
      meta: 'Finding a new route from your location',
      angle: 0,
      arrived: false,
      loading: true,
    });
    return;
  }

  const step = progress?.nextStep ?? null;
  const instruction = step?.instruction ?? 'Continue along the route';
  const angle = step && step.type !== 'arrive' && step.type !== 'roundabout' && step.type !== 'rotary'
    ? turnArrowAngle(step.modifier)
    : 0;

  if (!progress) {
    setNavBanner({
      instruction,
      meta: 'Waiting for a GPS fix…',
      angle,
      arrived: false,
      loading: false,
    });
    return;
  }

  let meta: string;
  if (signal && signal !== 'good') {
    meta =
      signal === 'lost'
        ? 'GPS signal lost — navigation paused'
        : signal === 'stale'
          ? 'GPS signal stale — waiting for a fix'
          : 'Waiting for a GPS fix…';
  } else {
    const minutes = Math.max(1, Math.ceil(progress.remainingSeconds / 60));
    const parts: string[] = [];
    if (step && step.type !== 'arrive') {
      parts.push(`in ${formatRouteDistance(progress.distanceToNextMeters)}`);
    }
    parts.push(`${formatRouteDistance(progress.remainingMeters)} left`);
    parts.push(`${minutes} min`);
    parts.push(`ETA ${formatEta(progress.remainingSeconds)}`);
    meta = parts.join(' · ');
  }

  setNavBanner({ instruction, meta, angle, arrived: false, loading: false });
}

async function triggerReroute(state: NavState): Promise<void> {
  if (!nav || nav !== state || state.rerouting) return;
  const snapshot = tracker.sample(Date.now());
  if (snapshot.lat === null || snapshot.lon === null) return;

  const controller = new AbortController();
  state.controller = controller;
  state.rerouting = true;
  state.offRouteCount = 0;
  state.lastRerouteAt = Date.now();
  const timer = window.setTimeout(() => controller.abort(), 11000);

  try {
    const route = await fetchDrivingRoute(
      { lat: snapshot.lat, lon: snapshot.lon },
      state.route.destination,
      controller.signal,
    );
    if (nav !== state || state.controller !== controller) return;
    state.route = route;
    state.rerouting = false;
    state.arrived = false;
    state.lastProgress = null;
    liveMap.showRoute(route, { follow: false, camera: false });
  } catch {
    if (nav !== state || state.controller !== controller) return;
    state.rerouting = false;
  } finally {
    window.clearTimeout(timer);
    if (state.controller === controller) state.controller = null;
    if (nav === state) navBannerKey = '';
  }
}

const OFF_ROUTE_TRIGGER_METERS = 55;

function updateNavigation(snapshot: TrackerSnapshot, signal: UiSignal): void {
  if (!nav) return;
  if (snapshot.lat === null || snapshot.lon === null) {
    renderNavBanner(null, signal);
    return;
  }

  const progress = routeProgress(nav.route, { lat: snapshot.lat, lon: snapshot.lon });
  nav.lastProgress = progress;

  if (!nav.arrived) {
    if (signal === 'good' && !nav.rerouting) {
      if (progress.offRouteMeters > OFF_ROUTE_TRIGGER_METERS) {
        nav.offRouteCount += 1;
        if (nav.offRouteCount >= 2 && Date.now() - nav.lastRerouteAt > 8000) {
          void triggerReroute(nav);
        }
      } else {
        nav.offRouteCount = 0;
      }
    }

    if (signal === 'good' && progress.arrived) {
      nav.arrived = true;
      nav.offRouteCount = 0;
      renderNavBanner(progress, signal);
      return;
    }
  }

  renderNavBanner(progress, signal);
}

searchBtn.addEventListener('click', () => {
  if (searchOpen) closeSearch();
  else openSearch();
});

searchClose.addEventListener('click', () => closeSearch());

placeForm.addEventListener('submit', (event) => {
  event.preventDefault();
  void runPlaceSearch();
});

placeInput.addEventListener('input', () => {
  if (searchController) {
    searchController.abort();
    searchController = null;
    setSearchLoading(false);
  }
  clearPlaceResults();
  setSearchStatus('Press Enter to search, or paste a Google Maps link.');
});

navExitBtn.addEventListener('click', () => endNavigation());

/* --------------------------------------------------------------------------
   Speed bar + trip rendering
   -------------------------------------------------------------------------- */

interface SpeedMark {
  value: number;
  element: HTMLElement;
  lit: boolean;
}

const speedMarks: SpeedMark[] = [];

function buildSpeedScale(): void {
  const fragment = document.createDocumentFragment();
  for (let value = 0; value <= MAX_SPEED_KMH; value += 20) {
    const mark = document.createElement('span');
    mark.className = 'speed-mark';
    mark.style.left = `${(value / MAX_SPEED_KMH) * 100}%`;
    mark.textContent = String(value);
    fragment.appendChild(mark);
    speedMarks.push({ value, element: mark, lit: false });
  }
  speedScale.replaceChildren(fragment);
}

function updateSpeedBar(speedKmh: number): void {
  const fraction = Math.min(1, Math.max(0, speedKmh / MAX_SPEED_KMH));
  const empty = fraction < 0.004;
  speedFill.style.width = `${(fraction * 100).toFixed(2)}%`;
  if (speedFill.classList.contains('is-empty') !== empty) {
    speedFill.classList.toggle('is-empty', empty);
  }

  for (const mark of speedMarks) {
    const lit = speedKmh + 0.35 >= mark.value;
    if (lit !== mark.lit) {
      mark.lit = lit;
      mark.element.classList.toggle('is-lit', lit);
    }
  }
}

/* --------------------------------------------------------------------------
   Tracker control + wake lock / start-stop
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
    timestamp:
      Number.isFinite(position.timestamp) && position.timestamp > 0 ? position.timestamp : Date.now(),
  };

  tracker.ingest(fix);
}

function handleGeoError(error: GeolocationPositionError): void {
  if (!tracking || demoActive) return;

  if (error.code === 1) {
    endRide({ geoBlocked: true });
    showToast(
      'Location is blocked. Allow location for this page with Precise Location on, then tap START again.',
      { kind: 'error', demoAction: true, duration: 0 },
    );
    return;
  }

  // POSITION_UNAVAILABLE or TIMEOUT: keep watching. Only explain the wait
  // while no usable fix has arrived; staleness handles later dropouts.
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
    showToast(
      'This browser cannot provide location. Open the page in Safari on your iPhone, or try the demo.',
      { kind: 'error', demoAction: true, duration: 0 },
    );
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
  const endedDemo = demoActive;
  if (watchId !== null) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }

  if (demoDrive) {
    demoDrive.stop(Date.now());
    demoDrive = null;
  } else {
    tracker.stop(Date.now());
  }

  if (nav) endNavigation();
  demoActive = false;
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

toastDemo.addEventListener('click', () => {
  hideToast();
  if (tracking) endRide();
  demoEnabled = true;
  demoOneShot = true;
  geoBlocked = false;
  startRide();
});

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

  if (event.key === 'Escape') {
    if (searchOpen) {
      event.preventDefault();
      closeSearch();
    }
    return;
  }

  if (
    target &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  ) {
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
  } else if (event.key === '/') {
    event.preventDefault();
    if (searchOpen) closeSearch();
    else openSearch();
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
   Render
   -------------------------------------------------------------------------- */

function getUiSignal(snapshot: TrackerSnapshot): UiSignal {
  if (tracking) return snapshot.signal;
  return geoBlocked ? 'error' : 'idle';
}

function statusLabelFor(signal: UiSignal, snapshot: TrackerSnapshot): string {
  switch (signal) {
    case 'acquiring':
      return 'SEARCHING GPS';
    case 'good': {
      const accuracy =
        snapshot.accuracy !== null ? ` · ±${Math.max(1, Math.round(snapshot.accuracy))}M` : '';
      return `${demoActive ? 'DEMO' : 'GPS LOCK'}${accuracy}`;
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

function qualityFor(
  signal: UiSignal,
  snapshot: TrackerSnapshot,
): 'none' | 'good' | 'fair' | 'poor' {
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

  setText(statusText, statusLabelFor(signal, snapshot));

  updateSpeedBar(displaySpeed);

  const speedLive = signal === 'good' || signal === 'stale';
  setText(
    speedValue,
    signal === 'acquiring' || signal === 'lost' || signal === 'error'
      ? '—'
      : String(Math.max(0, Math.round(displaySpeed))),
  );
  speedValue.classList.toggle(
    'is-three',
    signal !== 'acquiring' && signal !== 'lost' && signal !== 'error' && displaySpeed >= 100,
  );

  const pace = speedLive ? formatPace(displaySpeed) : formatPace(0);
  setText(paceValue, pace.value);
  setText(paceUnit, pace.unit);
  paceValue.classList.toggle('size-md', pace.value.length >= 3 && pace.value.length <= 4);
  paceValue.classList.toggle('size-sm', pace.value.length >= 5);
  paceValue.classList.toggle('under-minute', pace.valid && pace.underMinute);
  paceValue.classList.toggle('is-empty', !pace.valid);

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

  const tau = 0.17;
  displaySpeed += (targetSpeed - displaySpeed) * (1 - Math.exp(-dt / tau));
  if (Math.abs(targetSpeed - displaySpeed) < 0.015) displaySpeed = targetSpeed;

  render(snapshot, signal);
  liveMap.updatePosition({
    lat: snapshot.lat,
    lon: snapshot.lon,
    heading: snapshot.heading,
    speedKmh: snapshot.speedKmh,
    signal,
  });
  updateNavigation(snapshot, signal);

  window.requestAnimationFrame(frame);
}

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */

buildSpeedScale();
updateDateBar();
window.setInterval(updateDateBar, 30000);
applyThemeUI(currentTheme);

const liveMap = new LiveMap({
  container: must<HTMLElement>('#map'),
  recenterButton: recenterBtn,
  onModeChange: (mode) => {
    mapMode = mode;
    syncMapUi();
  },
  onFollowChange: (following) => {
    mapFollowing = following;
    syncMapUi();
  },
});
syncMapUi();
syncStartButton();
themeBtn.addEventListener('click', cycleTheme);

if (demoEnabled) startRide();

window.requestAnimationFrame((now) => {
  lastFrameTime = now;
  frame(now);
});
