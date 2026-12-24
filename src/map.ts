import type { Feature, LineString } from 'geojson';
import type {
  GeoJSONSource,
  Map as MlMap,
  Marker as MlMarker,
  StyleSpecification,
} from 'maplibre-gl';
// MapLibre v6 loads its worker from a sibling file at runtime. Vite emits the
// worker as a hashed asset; we hand MapLibre that resolved URL so it works on
// GitHub Pages subpaths, in dev and in the precached PWA shell.
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import {
  applyOmniTheme,
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  MAP_STYLE_URL,
  type ThemeName,
} from './lib/mapStyle';
import type { NavigationRoute, PlaceResult } from './lib/navigation';

export type MapMode = 'loading' | 'ready' | 'fallback';
export type MapSignal = 'idle' | 'acquiring' | 'good' | 'stale' | 'lost' | 'error';

export interface MapPosition {
  lat: number | null;
  lon: number | null;
  heading: number | null;
  speedKmh: number;
  signal: MapSignal;
}

export interface LiveMapOptions {
  container: HTMLElement;
  recenterButton: HTMLButtonElement;
  onModeChange: (mode: MapMode) => void;
  onFollowChange: (following: boolean) => void;
}

const FOLLOW_ZOOM = 16.15;
const NAV_ZOOM = 16.45;
const CAMERA_THROTTLE_MS = 600;
const CAMERA_EASE_MS = 700;
const INITIAL_FLY_MS = 1050;
const STYLE_TIMEOUT_MS = 9000;
const LOAD_TIMEOUT_MS = 15000;

const ROUTE_SOURCE = 'omni-route';
const ROUTE_CASING = 'omni-route-casing';
const ROUTE_LINE = 'omni-route-line';

const EMPTY_POSITION: MapPosition = {
  lat: null,
  lon: null,
  heading: null,
  speedKmh: 0,
  signal: 'idle',
};

function themeFromDom(): ThemeName {
  const value = document.documentElement.dataset.theme;
  return value === 'crystal' || value === 'clay' || value === 'cream' || value === 'titan'
    ? value
    : 'titan';
}

function cssColor(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function routeFeature(route: NavigationRoute): Feature<LineString> {
  return {
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates: route.coordinates },
  };
}

function vehicleMarkerMarkup(): string {
  return `
    <span class="vehicle-marker-ring"></span>
    <span class="vehicle-marker-body">
      <svg viewBox="0 0 24 24" focusable="false">
        <path d="M12 2.4 20.2 20.7 12 16.4 3.8 20.7Z" />
      </svg>
    </span>
  `;
}

/**
 * Live vector map for the right-hand panel.
 *
 * - OpenFreeMap dark vector style, recoloured for each of the four themes.
 * - North-up, no rotation. Follows the vehicle; dragging pauses follow and
 *   reveals the recenter button.
 * - Supports a navigation route: route casing/line layers and a destination
 *   pin. Route layers are restored automatically after a theme swap.
 * - Offline / failed style falls back to the built-in radar placeholder.
 */
export class LiveMap {
  private readonly options: LiveMapOptions;
  private readonly reduceMotion: boolean;

  private mod: typeof import('maplibre-gl') | null = null;
  private map: MlMap | null = null;
  private marker: MlMarker | null = null;
  private destMarker: MlMarker | null = null;
  private centerMarker: HTMLElement | null = null;
  private centerMarkerBody: HTMLElement | null = null;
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
  private markerHeading = 0;

  private follow = true;
  private lastCameraAt = -Infinity;
  private followUntil = 0;

  private route: NavigationRoute | null = null;

  constructor(options: LiveMapOptions) {
    this.options = options;
    this.reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    options.recenterButton.addEventListener('click', () => this.recenter());
    this.ensureCenterMarker();
    void this.boot();
  }

  /** Feed the latest GPS state. Cheap to call every frame. */
  updatePosition(next: MapPosition): void {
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

    if (this.ready && !this.destroyed) this.applyPosition();
  }

  /**
   * Draw a route and show its destination pin. By default the camera starts
   * following; pass `follow: false` / `camera: false` for a silent reroute
   * that updates the line without stealing a map the user has panned.
   */
  showRoute(route: NavigationRoute, options: { follow?: boolean; camera?: boolean } = {}): void {
    this.route = route;
    const camera = options.camera !== false;
    if (options.follow !== false) this.setFollow(true);
    if (camera) this.needsInitialView = false;

    const map = this.map;
    if (!map || !this.ready) return;

    this.ensureDestinationMarker(route.destination);
    this.ensureNavLayers();

    if (!camera) return;

    const { lat, lon } = this.latest;
    if (lat !== null && lon !== null) {
      const duration = this.reduceMotion ? 0 : CAMERA_EASE_MS;
      const zoom = Math.max(map.getZoom(), NAV_ZOOM);
      map.easeTo({ center: [lon, lat], zoom, duration, essential: true });
      this.lastCameraAt = performance.now();
      this.followUntil = this.lastCameraAt + duration;
    } else {
      this.fitRoute();
    }
  }

  /** Remove route line and destination pin. */
  clearRoute(): void {
    this.route = null;
    this.destMarker?.remove();
    this.destMarker = null;
    const map = this.map;
    if (map) {
      try {
        if (map.getLayer(ROUTE_LINE)) map.removeLayer(ROUTE_LINE);
        if (map.getLayer(ROUTE_CASING)) map.removeLayer(ROUTE_CASING);
        if (map.getSource(ROUTE_SOURCE)) map.removeSource(ROUTE_SOURCE);
      } catch {
        // Style may be mid-swap; the next style load starts clean without a route.
      }
    }
  }

  /** Return to the neutral home map and drop any route (idle trip reset). */
  reset(): void {
    this.clearRoute();
    this.latest = { ...EMPTY_POSITION };
    this.lastKey = '';
    this.hadPosition = false;
    this.needsInitialView = true;
    this.markerHeading = 0;
    this.marker?.remove();
    this.marker = null;
    this.setFollow(true);
    this.syncVehicleMarkers();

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

  /** Switch the vector style palette in place. */
  setTheme(theme: ThemeName): void {
    this.theme = theme;
    if (!this.map || !this.ready || !this.baseStyle || this.appliedTheme === theme) return;
    this.appliedTheme = theme;
    this.map.setStyle(applyOmniTheme(this.baseStyle, theme), { diff: true });
    // Route layers are not part of the base style; the styledata handler puts
    // them back once the diff has been applied.
    this.styleRouteLayers();
  }

  destroy(): void {
    this.destroyed = true;
    if (this.loadTimer !== null) window.clearTimeout(this.loadTimer);
    this.resizeObserver?.disconnect();
    this.marker?.remove();
    this.destMarker?.remove();
    this.centerMarker?.remove();
    this.map?.remove();
    this.map = null;
    this.marker = null;
    this.destMarker = null;
    this.centerMarker = null;
    this.centerMarkerBody = null;
  }

  getMode(): MapMode {
    return this.mode;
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
      this.baseStyle = baseStyle;
      this.appliedTheme = this.theme;
      mod.setWorkerUrl(maplibreWorkerUrl);

      const map = new mod.Map({
        container: this.options.container,
        style: applyOmniTheme(baseStyle, this.theme),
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
        this.lastKey = '';
        this.applyPosition();
        if (this.route) {
          this.ensureDestinationMarker(this.route.destination);
          this.ensureNavLayers();
        }
      });

      // Re-add route layers if a theme diff removed them.
      map.on('styledata', () => {
        if (!this.route || !this.ready || this.destroyed) return;
        window.setTimeout(() => {
          if (!this.route || !this.map || !this.ready || this.destroyed) return;
          if (!this.map.getSource(ROUTE_SOURCE)) this.ensureNavLayers();
          else this.styleRouteLayers();
        }, 0);
      });

      // Only user drags pause follow. Zooming keeps following.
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
    this.syncVehicleMarkers();
    this.options.onFollowChange(following);
  }

  /**
   * While following, the arrow stays pinned to the screen centre and the map
   * moves beneath it. When the user drags the map (follow paused) the arrow
   * drops to the vehicle's true geographic position so it moves with the map.
   */
  private ensureCenterMarker(): void {
    if (this.centerMarker) return;
    const host = this.options.container.parentElement ?? this.options.container;
    const wrap = document.createElement('div');
    wrap.className = 'vehicle-center';
    wrap.hidden = true;
    wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML = `<div class="vehicle-marker">${vehicleMarkerMarkup()}</div>`;
    host.appendChild(wrap);
    this.centerMarker = wrap;
    this.centerMarkerBody = wrap.querySelector<HTMLElement>('.vehicle-marker');
  }

  private syncVehicleMarkers(): void {
    const hasPosition = this.hadPosition && this.latest.lat !== null && this.latest.lon !== null;
    const showCenter = this.follow && hasPosition;
    if (this.centerMarker) this.centerMarker.hidden = !showCenter;
    if (this.centerMarkerBody) {
      this.centerMarkerBody.style.transform = `rotate(${this.markerHeading}deg)`;
    }
    const markerElement = this.marker?.getElement();
    if (markerElement) markerElement.style.display = showCenter ? 'none' : '';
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
    const { lat, lon } = this.latest;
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
      const zoom = map.getZoom();
      const targetZoom =
        zoom < 13.5 || zoom > 18.5 ? Math.max(FOLLOW_ZOOM, this.route ? NAV_ZOOM : FOLLOW_ZOOM) : zoom;
      map.easeTo({
        center: [lon, lat],
        zoom: targetZoom,
        bearing: 0,
        duration,
        essential: true,
      });
    }

    this.lastCameraAt = performance.now();
    this.followUntil = this.lastCameraAt + duration;
  }

  private applyPosition(): void {
    const map = this.map;
    if (!map) return;

    const { lat, lon, heading, signal } = this.latest;
    const hasPosition = lat !== null && lon !== null;

    if (!hasPosition) {
      if (this.hadPosition) {
        this.needsInitialView = true;
        this.setFollow(true);
      }
      this.hadPosition = false;
      this.marker?.remove();
      this.marker = null;
      this.syncVehicleMarkers();
      return;
    }

    if (!this.hadPosition) {
      this.hadPosition = true;
      this.needsInitialView = true;
      this.setFollow(true);
    }

    this.ensureMarker();
    this.marker?.setLngLat([lon, lat]);
    if (heading !== null) this.markerHeading = heading;
    this.marker?.setRotation(this.markerHeading);
    this.syncVehicleMarkers();

    if (signal !== 'good') return;

    const now = performance.now();
    if (!this.follow || now < this.followUntil) return;

    const center: [number, number] = [lon, lat];

    if (this.needsInitialView) {
      this.needsInitialView = false;
      const duration = this.reduceMotion ? 0 : INITIAL_FLY_MS;
      map.flyTo({
        center,
        zoom: Math.max(map.getZoom(), this.route ? NAV_ZOOM : FOLLOW_ZOOM),
        bearing: 0,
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
    map.easeTo({ center, bearing: 0, duration, essential: true });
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
    element.innerHTML = vehicleMarkerMarkup();

    this.marker = new this.mod.Marker({
      element,
      anchor: 'center',
      rotationAlignment: 'viewport',
    })
      .setLngLat([lon, lat])
      .setRotation(this.markerHeading)
      .addTo(this.map);
  }

  private ensureDestinationMarker(destination: PlaceResult): void {
    if (!this.map || !this.mod) return;
    if (!this.destMarker) {
      const element = document.createElement('div');
      element.className = 'dest-marker';
      element.setAttribute('aria-hidden', 'true');
      element.innerHTML = `
        <span class="dest-marker-pin">
          <svg viewBox="0 0 24 32" focusable="false">
            <path d="M12 1.5C6.2 1.5 1.8 5.9 1.8 11.6c0 7.2 10.2 18.9 10.2 18.9s10.2-11.7 10.2-18.9C22.2 5.9 17.8 1.5 12 1.5Z" />
            <circle cx="12" cy="11.6" r="4.1" />
          </svg>
        </span>
      `;
      this.destMarker = new this.mod.Marker({ element, anchor: 'bottom' }).setLngLat([
        destination.lon,
        destination.lat,
      ]);
    }
    this.destMarker.setLngLat([destination.lon, destination.lat]).addTo(this.map);
  }

  private ensureNavLayers(): void {
    const map = this.map;
    const route = this.route;
    if (!map || !route || !map.isStyleLoaded()) return;

    try {
      let source = map.getSource(ROUTE_SOURCE) as GeoJSONSource | undefined;
      if (!source) {
        map.addSource(ROUTE_SOURCE, { type: 'geojson', data: routeFeature(route) });
        source = map.getSource(ROUTE_SOURCE) as GeoJSONSource | undefined;
        if (!map.getLayer(ROUTE_CASING)) {
          map.addLayer({
            id: ROUTE_CASING,
            type: 'line',
            source: ROUTE_SOURCE,
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': cssColor('--route-casing', '#061127'),
              'line-width': 11,
              'line-opacity': 0.82,
            },
          });
        }
        if (!map.getLayer(ROUTE_LINE)) {
          map.addLayer({
            id: ROUTE_LINE,
            type: 'line',
            source: ROUTE_SOURCE,
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': cssColor('--route-line', '#8df4ff'),
              'line-width': 5.5,
              'line-opacity': 1,
            },
          });
        }
      } else {
        source.setData(routeFeature(route));
        this.styleRouteLayers();
      }
    } catch {
      // Style may still be transitioning; next styledata retries.
    }
  }

  private styleRouteLayers(): void {
    const map = this.map;
    if (!map) return;
    try {
      if (map.getLayer(ROUTE_CASING)) {
        map.setPaintProperty(ROUTE_CASING, 'line-color', cssColor('--route-casing', '#061127'));
      }
      if (map.getLayer(ROUTE_LINE)) {
        map.setPaintProperty(ROUTE_LINE, 'line-color', cssColor('--route-line', '#8df4ff'));
      }
    } catch {
      // Ignore transient style errors.
    }
    if (this.route && !map.getSource(ROUTE_SOURCE) && map.isStyleLoaded()) {
      window.setTimeout(() => {
        if (this.route && this.map) this.ensureNavLayers();
      }, 0);
    }
  }

  private fitRoute(): void {
    const map = this.map;
    const route = this.route;
    if (!map || !route || route.coordinates.length < 2) return;

    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const [lon, lat] of route.coordinates) {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }

    map.fitBounds(
      [
        [minLon, minLat],
        [maxLon, maxLat],
      ],
      {
        padding: { top: 58, bottom: 44, left: 54, right: 44 },
        duration: this.reduceMotion ? 0 : 650,
        maxZoom: NAV_ZOOM,
      },
    );
    this.lastCameraAt = performance.now();
    this.followUntil = this.lastCameraAt + (this.reduceMotion ? 0 : 650);
  }
}
