import type { Map as MlMap, Marker as MlMarker, StyleSpecification } from 'maplibre-gl';
// MapLibre v6 loads its worker from a sibling file at runtime. Let Vite emit
// that worker as a hashed asset and hand MapLibre its resolved URL so it works
// on GitHub Pages subpaths, in dev, and in the precached PWA shell.
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import {
  applyOmniTheme,
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  MAP_STYLE_URL,
  type ThemeName,
} from './lib/mapStyle';
import type { Signal } from './lib/tracker';

export type MapMode = 'loading' | 'ready' | 'fallback';

export interface MapPosition {
  lat: number | null;
  lon: number | null;
  heading: number | null;
  speedKmh: number;
  signal: Signal | 'error';
}

export interface LiveMapOptions {
  container: HTMLElement;
  northDial: HTMLElement;
  recenterButton: HTMLButtonElement;
  onModeChange: (mode: MapMode) => void;
  onFollowChange: (following: boolean) => void;
}

const FOLLOW_ZOOM = 16.1;
const HEADING_MIN_SPEED_KMH = 5;
const CAMERA_THROTTLE_MS = 650;
const CAMERA_EASE_MS = 750;
const INITIAL_FLY_MS = 1100;
const STYLE_TIMEOUT_MS = 9000;
const LOAD_TIMEOUT_MS = 15000;

const EMPTY_POSITION: MapPosition = {
  lat: null,
  lon: null,
  heading: null,
  speedKmh: 0,
  signal: 'idle',
};

function themeFromDom(): ThemeName {
  const value = document.documentElement.dataset.theme;
  return value === 'clay' || value === 'cream' || value === 'crystal' ? value : 'crystal';
}

/**
 * Live vector map for the right-hand panel.
 *
 * - OpenFreeMap dark vector style, re-coloured to the Omni Pace palette.
 * - Maplibre is loaded lazily so the instrument paints before the map bundle.
 * - The map follows the vehicle (heading-up above 5 km/h). Dragging pauses the
 *   follow; the RECENTER button resumes it.
 * - If the style/tiles cannot load, the old radar placeholder remains visible.
 */
export class LiveMap {
  private readonly options: LiveMapOptions;
  private readonly reduceMotion: boolean;

  private mod: typeof import('maplibre-gl') | null = null;
  private map: MlMap | null = null;
  private marker: MlMarker | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private loadTimer: number | null = null;
  private baseStyle: StyleSpecification | null = null;
  private theme: ThemeName = themeFromDom();
  private appliedTheme: ThemeName | null = null;

  private mode: MapMode = 'loading';
  private ready = false;
  private destroyed = false;

  private latest: MapPosition = { ...EMPTY_POSITION };
  private lastKey = '';
  private hadPosition = false;
  private needsInitialView = true;

  private follow = true;
  private targetBearing = 0;
  private markerHeading = 0;
  private lastCameraAt = -Infinity;
  private followUntil = 0;

  constructor(options: LiveMapOptions) {
    this.options = options;
    this.reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    options.recenterButton.addEventListener('click', () => this.recenter());
    void this.boot();
  }

  /** Feed the latest tracker state. Cheap to call every animation frame. */
  update(next: MapPosition): void {
    this.latest = next;

    const hasPosition = next.lat !== null && next.lon !== null;
    const key = [
      hasPosition ? `${next.lat!.toFixed(6)},${next.lon!.toFixed(6)}` : 'none',
      next.heading !== null ? next.heading.toFixed(1) : '-',
      Math.round(next.speedKmh),
      next.signal,
    ].join('|');

    if (key === this.lastKey) return;
    this.lastKey = key;

    if (this.ready && !this.destroyed) this.applyState();
  }

  /** Return to the neutral city view and hide the vehicle (trip reset while idle). */
  reset(): void {
    this.latest = { ...EMPTY_POSITION };
    this.lastKey = '';
    this.hadPosition = false;
    this.needsInitialView = true;
    this.targetBearing = 0;
    this.markerHeading = 0;

    this.marker?.remove();
    this.marker = null;
    this.setFollow(true);

    if (this.map && this.ready) {
      const duration = this.reduceMotion ? 0 : 750;
      this.map.easeTo({
        center: DEFAULT_MAP_CENTER,
        zoom: DEFAULT_MAP_ZOOM,
        bearing: 0,
        duration,
        essential: true,
      });
      this.lastCameraAt = performance.now();
      this.followUntil = this.lastCameraAt + duration;
    }
  }

  /** Switch the vector style palette in place (no camera reset). */
  setTheme(theme: ThemeName): void {
    this.theme = theme;
    if (!this.map || !this.ready || !this.baseStyle || this.appliedTheme === theme) return;
    this.appliedTheme = theme;
    this.map.setStyle(applyOmniTheme(this.baseStyle, theme), { diff: true });
  }

  /** Remove map resources (used on page teardown / tests). */
  destroy(): void {
    this.destroyed = true;
    if (this.loadTimer !== null) window.clearTimeout(this.loadTimer);
    this.resizeObserver?.disconnect();
    this.marker?.remove();
    this.map?.remove();
    this.map = null;
    this.marker = null;
  }

  /* ---------------------------------------------------------------------- */

  private async boot(): Promise<void> {
    try {
      if (!navigator.onLine) {
        this.setMode('fallback');
        return;
      }

      const [baseStyle, mod] = await Promise.all([this.fetchStyle(), import('maplibre-gl')]);
      if (this.destroyed) return;

      this.mod = mod;
      mod.setWorkerUrl(maplibreWorkerUrl);
      this.baseStyle = baseStyle;
      this.appliedTheme = this.theme;
      const style = applyOmniTheme(baseStyle, this.theme);

      const map = new mod.Map({
        container: this.options.container,
        style,
        center: DEFAULT_MAP_CENTER,
        zoom: DEFAULT_MAP_ZOOM,
        bearing: 0,
        pitch: 0,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        maxPitch: 0,
        minZoom: 3,
        maxZoom: 19,
      });
      this.map = map;

      map.touchZoomRotate.disableRotation();
      try {
        map.keyboard.disableRotation();
      } catch {
        // Older builds may not expose keyboard rotation; harmless.
      }

      map.on('load', () => {
        if (this.destroyed) return;
        this.ready = true;
        if (this.loadTimer !== null) {
          window.clearTimeout(this.loadTimer);
          this.loadTimer = null;
        }
        map.resize();
        if (this.baseStyle && this.appliedTheme !== this.theme) {
          this.appliedTheme = this.theme;
          map.setStyle(applyOmniTheme(this.baseStyle, this.theme), { diff: true });
        }
        this.setMode('ready');
        // Re-apply whatever arrived while the map was booting.
        this.lastKey = '';
        this.applyState();
      });

      map.on('rotate', () => this.syncRotation());

      // Only user drags pause the follow camera. Zooming keeps following.
      map.on('dragstart', (event) => {
        if ((event as { originalEvent?: unknown }).originalEvent) this.pauseFollow();
      });

      this.resizeObserver = new ResizeObserver(() => {
        if (this.map) this.map.resize();
      });
      this.resizeObserver.observe(this.options.container);

      this.loadTimer = window.setTimeout(() => {
        if (!this.ready && !this.destroyed) this.setMode('fallback');
      }, LOAD_TIMEOUT_MS);
    } catch {
      if (!this.destroyed) this.setMode('fallback');
    }
  }

  private async fetchStyle(): Promise<StyleSpecification> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), STYLE_TIMEOUT_MS);
    try {
      const response = await fetch(MAP_STYLE_URL, {
        signal: controller.signal,
        mode: 'cors',
        credentials: 'omit',
      });
      if (!response.ok) throw new Error(`Map style request failed: ${response.status}`);
      return (await response.json()) as StyleSpecification;
    } finally {
      window.clearTimeout(timer);
    }
  }

  private setMode(mode: MapMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.options.onModeChange(mode);
  }

  private setFollow(following: boolean): void {
    if (this.follow === following) return;
    this.follow = following;
    this.options.onFollowChange(following);
  }

  private pauseFollow(): void {
    this.needsInitialView = false;
    this.setFollow(false);
  }

  private recenter(): void {
    this.setFollow(true);
    const map = this.map;
    if (!map || !this.ready) return;

    this.needsInitialView = false;
    const { lat, lon, heading, speedKmh } = this.latest;
    const duration = this.reduceMotion ? 0 : 650;

    if (lat === null || lon === null) {
      map.easeTo({
        center: DEFAULT_MAP_CENTER,
        zoom: DEFAULT_MAP_ZOOM,
        bearing: 0,
        duration,
        essential: true,
      });
    } else {
      if (heading !== null && speedKmh >= HEADING_MIN_SPEED_KMH) this.targetBearing = heading;
      const zoom = map.getZoom();
      const zoomTarget = zoom < 13.5 || zoom > 18.5 ? FOLLOW_ZOOM : zoom;
      map.easeTo({
        center: [lon, lat],
        zoom: zoomTarget,
        bearing: this.targetBearing,
        duration,
        essential: true,
      });
    }

    this.lastCameraAt = performance.now();
    this.followUntil = this.lastCameraAt + duration;
  }

  private applyState(): void {
    const map = this.map;
    if (!map) return;

    const { lat, lon, heading, speedKmh, signal } = this.latest;
    const hasPosition = lat !== null && lon !== null;

    if (!hasPosition) {
      if (this.hadPosition) {
        // A new trip just started: get ready to fly to the next fix.
        this.needsInitialView = true;
        this.targetBearing = 0;
        this.markerHeading = 0;
        this.setFollow(true);
      }
      this.hadPosition = false;
      this.marker?.remove();
      this.marker = null;
      return;
    }

    if (!this.hadPosition) {
      this.hadPosition = true;
      this.needsInitialView = true;
      this.targetBearing = heading ?? 0;
      this.markerHeading = heading ?? 0;
      this.setFollow(true);
    }

    this.ensureMarker();
    this.marker?.setLngLat([lon, lat]);

    if (heading !== null) this.markerHeading = heading;
    this.syncRotation();

    const movingEnough = speedKmh >= HEADING_MIN_SPEED_KMH;
    if (heading !== null && movingEnough) this.targetBearing = heading;

    // Camera only chases fresh fixes. Marker/heading still update on stale reads.
    if (signal !== 'good') return;

    const now = performance.now();
    if (!this.follow || now < this.followUntil) return;

    const center: [number, number] = [lon, lat];
    const bearing = this.targetBearing;

    if (this.needsInitialView) {
      this.needsInitialView = false;
      const duration = this.reduceMotion ? 0 : INITIAL_FLY_MS;
      map.flyTo({
        center,
        zoom: Math.max(map.getZoom(), FOLLOW_ZOOM),
        bearing,
        duration,
        essential: true,
        curve: 1.25,
      });
      this.lastCameraAt = now;
      this.followUntil = now + duration;
      return;
    }

    if (now - this.lastCameraAt < CAMERA_THROTTLE_MS) return;

    const duration = this.reduceMotion ? 0 : CAMERA_EASE_MS;
    map.easeTo({
      center,
      bearing,
      duration,
      essential: true,
    });
    this.lastCameraAt = now;
    this.followUntil = now + duration;
  }

  private ensureMarker(): void {
    if (this.marker || !this.map || !this.mod) return;
    const { lat, lon } = this.latest;
    if (lat === null || lon === null) return;

    const element = document.createElement('div');
    element.className = 'vehicle-marker';
    element.setAttribute('aria-hidden', 'true');
    element.innerHTML = `
      <span class="vehicle-marker-ring"></span>
      <span class="vehicle-marker-body">
        <svg viewBox="0 0 24 24" focusable="false">
          <path d="M12 2.4 20.2 20.7 12 16.4 3.8 20.7Z" />
        </svg>
      </span>
    `;

    this.marker = new this.mod.Marker({
      element,
      anchor: 'center',
      rotationAlignment: 'viewport',
    })
      .setLngLat([lon, lat])
      .addTo(this.map);

    this.syncRotation();
  }

  /** Keep the vehicle arrow and compass needle aligned as the camera rotates. */
  private syncRotation(): void {
    const map = this.map;
    if (!map) return;
    const bearing = map.getBearing();
    this.options.northDial.style.transform = `rotate(${(-bearing).toFixed(2)}deg)`;
    this.marker?.setRotation(this.markerHeading - bearing);
  }
}
