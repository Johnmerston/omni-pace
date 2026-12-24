export interface PlaceResult {
  id: string;
  name: string;
  detail: string;
  lat: number;
  lon: number;
}

export interface RouteStep {
  /** Distance from the start of the route to the manoeuvre, in metres. */
  startMeters: number;
  distanceMeters: number;
  durationSeconds: number;
  name: string;
  modifier: string;
  type: string;
  exit: number | null;
  location: [number, number];
  instruction: string;
}

export interface NavigationRoute {
  coordinates: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
  steps: RouteStep[];
  destination: PlaceResult;
}

export interface RouteProgress {
  progressMeters: number;
  remainingMeters: number;
  remainingSeconds: number;
  offRouteMeters: number;
  nextStep: RouteStep | null;
  distanceToNextMeters: number;
  arrived: boolean;
}

export interface LatLonPoint {
  lat: number;
  lon: number;
}

const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';
const OSRM_ROUTE_BASE = 'https://router.project-osrm.org/route/v1/driving/';

interface NominatimResult {
  place_id?: number | string;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
}

interface OsrmStep {
  distance?: number;
  duration?: number;
  name?: string;
  geometry?: { coordinates?: [number, number][] };
  maneuver?: {
    type?: string;
    modifier?: string;
    exit?: number;
    location?: [number, number];
  };
}

interface OsrmResponse {
  code?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
    geometry?: { coordinates?: [number, number][] };
    legs?: Array<{ steps?: OsrmStep[] }>;
  }>;
}

function titleCase(value: string): string {
  return value
    .split(' ')
    .filter(Boolean)
    .map((part) => (part.length > 2 ? part[0].toUpperCase() + part.slice(1) : part.toUpperCase()))
    .join(' ');
}

/**
 * Look up places by free-text query using OpenStreetMap Nominatim.
 * This is a deliberate explicit search (not type-ahead/autocomplete), in line
 * with Nominatim's usage policy.
 */
export async function searchPlaces(
  query: string,
  options: { near?: LatLonPoint; signal?: AbortSignal; limit?: number } = {},
): Promise<PlaceResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const params = new URLSearchParams({
    format: 'jsonv2',
    q,
    limit: String(options.limit ?? 6),
    addressdetails: '1',
    dedupe: '1',
  });

  if (options.near) {
    const pad = 0.7;
    const west = options.near.lon - pad;
    const east = options.near.lon + pad;
    const north = options.near.lat + pad * 0.7;
    const south = options.near.lat - pad * 0.7;
    params.set('viewbox', `${west},${north},${east},${south}`);
    params.set('bounded', '0');
  }

  const response = await fetch(`${NOMINATIM_SEARCH_URL}?${params.toString()}`, {
    signal: options.signal,
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`Place search failed (${response.status})`);

  const raw = (await response.json()) as NominatimResult[];
  if (!Array.isArray(raw)) return [];

  const seen = new Set<string>();
  const places: PlaceResult[] = [];

  for (const item of raw) {
    const lat = Number(item.lat);
    const lon = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

    const display = (item.display_name ?? '').trim();
    const name = (item.name ?? '').trim() || display.split(',')[0] || 'Unnamed place';
    const parts = display.split(',').map((part) => part.trim()).filter(Boolean);
    const detailParts = parts[0]?.toLowerCase() === name.toLowerCase() ? parts.slice(1) : parts;
    const detail = titleCase(detailParts.slice(0, 3).join(', '));
    const key = `${name.toLowerCase()}|${lat.toFixed(4)}|${lon.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    places.push({
      id: String(item.place_id ?? key),
      name,
      detail,
      lat,
      lon,
    });
  }

  return places.slice(0, options.limit ?? 6);
}

const SHORT_MAP_HOSTS = new Set(['maps.app.goo.gl', 'goo.gl', 'g.co']);
const MAP_LINK_READER = 'https://r.jina.ai/';

interface MapLinkInfo {
  url: string;
  short: boolean;
  name: string;
  lat: number | null;
  lon: number | null;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function cleanPlaceText(raw: string): string {
  return safeDecode(raw.replace(/\+/g, ' ')).replace(/\s+/g, ' ').trim();
}

function validCoords(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180 &&
    !(lat === 0 && lon === 0)
  );
}

function coordinateFromValue(value: string): [number, number] | null {
  const text = safeDecode(value.replace(/\+/g, ' '));
  const match = text.match(/(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  return validCoords(lat, lon) ? [lat, lon] : null;
}

function trimUrlTail(raw: string): string {
  let value = raw.replace(/[.,;:]+$/g, '');
  while (
    value.endsWith(')') &&
    value.split('(').length < value.split(')').length
  ) {
    value = value.slice(0, -1).replace(/[.,;:]+$/g, '');
  }
  return value;
}

function extractMapUrl(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s<>"']+/i);
  if (match) return trimUrlTail(match[0]);
  const bare = input
    .trim()
    .match(
      /^(?:www\.)?(?:maps\.app\.goo\.gl|goo\.gl|g\.co|maps\.google\.[a-z.]+|(?:www\.)?google\.[a-z.]+\/maps|maps\.apple\.com)\S*$/i,
    );
  return bare ? `https://${trimUrlTail(bare[0])}` : null;
}

function isMapHost(url: URL): boolean {
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (host === 'maps.apple.com') return true;
  if (SHORT_MAP_HOSTS.has(host)) return true;
  if (host === 'maps.google.com' || host.startsWith('maps.google.')) return true;
  if (/^google\.[a-z.]+$/.test(host)) {
    return url.pathname.startsWith('/maps');
  }
  return false;
}

function readMapLink(input: string): MapLinkInfo | null {
  const raw = extractMapUrl(input);
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (!isMapHost(url)) return null;

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (SHORT_MAP_HOSTS.has(host)) {
    return { url: url.href, short: true, name: '', lat: null, lon: null };
  }

  const href = safeDecode(url.href);
  const path = safeDecode(url.pathname);
  let latLon: [number, number] | null = null;

  // Google Maps place data: !3d<lat>!4d<lng> is the pin itself (more exact
  // than the @<lat>,<lng> camera centre that precedes it in the URL).
  const marker = href.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (marker) {
    const lat = Number(marker[1]);
    const lon = Number(marker[2]);
    if (validCoords(lat, lon)) latLon = [lat, lon];
  }
  if (!latLon) {
    const at = href.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if (at) {
      const lat = Number(at[1]);
      const lon = Number(at[2]);
      if (validCoords(lat, lon)) latLon = [lat, lon];
    }
  }
  if (!latLon) {
    for (const key of ['q', 'query', 'll', 'center', 'destination', 'daddr', 'sll', 'saddr']) {
      const value = url.searchParams.get(key);
      if (!value) continue;
      const pair = coordinateFromValue(value);
      if (pair) {
        latLon = pair;
        break;
      }
    }
  }

  let name = '';
  const placeMatch = path.match(/\/maps\/place\/([^/]+)/);
  if (placeMatch) {
    const candidate = cleanPlaceText(placeMatch[1]);
    if (candidate && !/^@?-?\d/.test(candidate)) name = candidate;
  }
  if (!name) {
    const searchMatch = path.match(/\/maps\/search\/([^/]+)/);
    if (searchMatch) {
      const candidate = cleanPlaceText(searchMatch[1]);
      if (candidate && !coordinateFromValue(candidate)) name = candidate;
    }
  }
  if (!name) {
    for (const key of ['q', 'query', 'destination', 'daddr']) {
      const value = url.searchParams.get(key);
      if (!value) continue;
      const text = cleanPlaceText(value);
      const stripped = text
        .replace(/^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*/, '')
        .replace(/^\((.*)\)$/, '$1')
        .trim();
      if (stripped && !/^-?\d/.test(stripped)) {
        name = stripped;
        break;
      }
    }
  }

  return {
    url: url.href,
    short: false,
    name,
    lat: latLon?.[0] ?? null,
    lon: latLon?.[1] ?? null,
  };
}

/** True if the typed text contains a Google Maps / Apple Maps link. */
export function isMapLink(input: string): boolean {
  return readMapLink(input) !== null;
}

/**
 * Parse coordinates and a place name out of a full Google Maps (or Apple
 * Maps) URL. No network request is made. Short links return null.
 */
export function parseMapLink(input: string, fallbackName = ''): PlaceResult | null {
  const info = readMapLink(input);
  if (!info || info.short || info.lat === null || info.lon === null) return null;
  if (!validCoords(info.lat, info.lon)) return null;

  const lat = Number(info.lat.toFixed(6));
  const lon = Number(info.lon.toFixed(6));
  const name = info.name || fallbackName.trim() || 'Shared location';
  const mapsLabel = /apple\.com/i.test(info.url) ? 'Apple Maps link' : 'Google Maps link';
  return {
    id: `map-link:${lat.toFixed(5)},${lon.toFixed(5)}`,
    name,
    detail: `${lat.toFixed(5)}, ${lon.toFixed(5)} · ${mapsLabel}`,
    lat,
    lon,
  };
}

interface MapLinkExpansion {
  url: string;
  title: string;
  lat: number | null;
  lon: number | null;
}

function coordsFromReaderText(text: string): [number, number] | null {
  // Google Maps place pages embed the pin as scaled integers in tile URLs:
  // !4m2!1x110209753!2x769652367 => 11.0209753, 76.9652367.
  for (const match of text.matchAll(/!1x(-?\d+)!2x(-?\d+)/g)) {
    const lat = Number(match[1]) / 1e7;
    const lon = Number(match[2]) / 1e7;
    if (validCoords(lat, lon)) return [lat, lon];
  }
  return null;
}

function readerTitle(text: string): string {
  const heading = text.match(/^#\s+(.+)$/m)?.[1]?.trim();
  if (heading && heading.toLowerCase() !== 'google maps') return heading;
  const title = text.match(/^Title:\s*(.+)$/m)?.[1]?.trim();
  if (title && title.toLowerCase() !== 'google maps' && !/^google maps/i.test(title)) return title;
  return '';
}

async function expandShortMapLink(
  url: string,
  signal?: AbortSignal,
): Promise<MapLinkExpansion> {
  // Google's short-link hosts send no CORS headers, so browsers cannot follow
  // the redirect directly. The Jina reader resolves it server-side and returns
  // the final URL as plain text with CORS enabled.
  const response = await fetch(`${MAP_LINK_READER}${url}`, {
    signal,
    credentials: 'omit',
    headers: { Accept: 'text/plain' },
  });
  if (!response.ok) throw new Error(`Link expansion failed (${response.status})`);

  const text = await response.text();
  const title = readerTitle(text);
  const coords = coordsFromReaderText(text);
  const result: MapLinkExpansion = {
    url,
    title,
    lat: coords?.[0] ?? null,
    lon: coords?.[1] ?? null,
  };

  const finalMatch = text.match(/^Final URL:\s*(\S+)/im) ?? text.match(/^URL Source:\s*(\S+)/im);
  if (finalMatch) {
    const finalUrl = finalMatch[1].trim();
    try {
      const parsed = new URL(finalUrl);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      if (!SHORT_MAP_HOSTS.has(host)) result.url = finalUrl;
    } catch {
      // Fall through to searching the body.
    }
  }

  if (result.url === url) {
    const bodyMatch = text.match(
      /https?:\/\/[^\s)]*google\.[^\s)]*\/maps\/(?:place|search|dir)\/[^\s)]+/i,
    );
    if (bodyMatch) result.url = bodyMatch[0];
  }

  return result;
}

function placeFromExpansion(
  expanded: MapLinkExpansion,
  venueLabel: string,
): PlaceResult | null {
  const parsed = parseMapLink(expanded.url, expanded.title);
  if (parsed) {
    const longQuery = expanded.url.includes('?q=') || expanded.url.includes('&q=');
    const name =
      expanded.title && longQuery && parsed.name.length > 42 ? expanded.title : parsed.name;
    return { ...parsed, name };
  }

  const info = readMapLink(expanded.url);
  if (expanded.lat !== null && expanded.lon !== null) {
    const lat = Number(expanded.lat.toFixed(6));
    const lon = Number(expanded.lon.toFixed(6));
    const name = expanded.title || info?.name || 'Shared location';
    return {
      id: `map-link:${lat.toFixed(5)},${lon.toFixed(5)}`,
      name,
      detail: `${lat.toFixed(5)}, ${lon.toFixed(5)} · ${venueLabel}`,
      lat,
      lon,
    };
  }
  return null;
}

function withViaLink(place: PlaceResult): PlaceResult {
  return {
    ...place,
    id: `map-link:${place.id}`,
    detail: place.detail ? `${place.detail} · Via Maps link` : 'Via Maps link',
  };
}

/**
 * Turn pasted Google/Apple Maps text into a destination. Full URLs are read
 * locally; short links (maps.app.goo.gl, goo.gl/maps, g.co) are expanded
 * through the Jina reader. Text-only map links fall back to Nominatim.
 */
export async function resolveMapLink(
  input: string,
  options: { near?: LatLonPoint; signal?: AbortSignal } = {},
): Promise<PlaceResult | null> {
  const info = readMapLink(input);
  if (!info) return null;

  const trySearch = async (terms: (string | null | undefined)[]): Promise<PlaceResult | null> => {
    const unique = [
      ...new Set(terms.filter((term): term is string => !!term && term.trim().length > 1)),
    ];
    for (const term of unique) {
      const results = await searchPlaces(term, {
        near: options.near,
        signal: options.signal,
        limit: 1,
      });
      if (results[0]) return withViaLink(results[0]);
    }
    return null;
  };

  if (!info.short) {
    const direct = parseMapLink(input);
    if (direct) return direct;

    // Text-only map links (e.g. maps.google.com?q=Place+Name&ftid=...) have no
    // coordinates in the URL. Read the place page for its map pin first; if
    // that fails, fall back to a Nominatim lookup by name.
    let expanded: MapLinkExpansion | null = null;
    if (/google\./i.test(info.url)) {
      try {
        expanded = await expandShortMapLink(info.url, options.signal);
      } catch {
        expanded = null;
      }
    }
    if (expanded) {
      const fromReader = placeFromExpansion(expanded, 'Google Maps link');
      if (fromReader) return fromReader;
    }
    return trySearch([expanded?.title, expanded && readMapLink(expanded.url)?.name, info.name]);
  }

  const expanded = await expandShortMapLink(info.url, options.signal);
  const fromReader = placeFromExpansion(expanded, 'Google Maps link');
  if (fromReader) return fromReader;

  const expandedInfo = readMapLink(expanded.url);
  return trySearch([expanded.title, expandedInfo?.name]);
}

const DIRECTION_WORDS: Record<string, string> = {
  left: 'left',
  right: 'right',
  'slight left': 'slightly left',
  'slight right': 'slightly right',
  'sharp left': 'sharp left',
  'sharp right': 'sharp right',
  straight: 'straight',
  uturn: 'around',
};

function directionWord(modifier: string): string {
  return DIRECTION_WORDS[modifier] ?? modifier ?? '';
}

function sideWord(modifier: string): string {
  if (modifier.includes('left')) return 'left';
  if (modifier.includes('right')) return 'right';
  return 'straight';
}

function ordinal(value: number): string {
  const n = Math.max(1, Math.round(value));
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/** Convert one OSRM step into a short, glanceable instruction. */
export function instructionFor(
  type: string,
  modifier: string,
  name: string,
  exit: number | null = null,
): string {
  const road = name.trim();
  const onto = road ? ` onto ${road}` : '';
  const dir = directionWord(modifier);

  switch (type) {
    case 'depart':
      return road ? `Start on ${road}` : 'Start your route';
    case 'arrive':
      return 'Arrive at destination';
    case 'turn':
      return dir === 'around' ? `Make a U-turn${onto}` : `Turn ${dir}${onto}`;
    case 'new name':
    case 'continue':
      return road ? `Continue onto ${road}` : 'Continue straight';
    case 'merge':
      return dir === 'straight' ? `Merge${onto}` : `Merge ${dir}${onto}`;
    case 'fork':
      return road
        ? `Keep ${sideWord(modifier)}${onto}`
        : `Keep ${sideWord(modifier)} at the fork`;
    case 'end of road':
      return `At the end of the road, turn ${dir}${onto}`;
    case 'roundabout':
    case 'rotary':
      return `At the roundabout, take the ${ordinal(exit ?? 1)} exit${onto}`;
    case 'roundabout turn':
      return `At the roundabout, turn ${dir}${onto}`;
    case 'exit roundabout':
    case 'exit rotary':
      return `Exit the roundabout${onto}`;
    case 'use lane':
      return road ? `Keep ${sideWord(modifier)} onto ${road}` : `Keep ${sideWord(modifier)}`;
    case 'notification':
      return road ? `Continue on ${road}` : 'Continue along the route';
    default:
      return road ? `Continue on ${road}` : 'Continue along the route';
  }
}

/**
 * Compute route progress by projecting the current position onto the route
 * polyline. Returns distance along the route, distance off the route and the
 * next manoeuvre. Geometry is local-equirectangular metres around the current
 * latitude — accurate enough at city scale and cheap to run on every fix.
 */
export function routeProgress(route: NavigationRoute, position: LatLonPoint): RouteProgress {
  const coords = route.coordinates;
  if (coords.length < 2) {
    return {
      progressMeters: 0,
      remainingMeters: Math.max(0, route.distanceMeters),
      remainingSeconds: route.durationSeconds,
      offRouteMeters: 0,
      nextStep: route.steps[route.steps.length - 1] ?? null,
      distanceToNextMeters: Math.max(0, route.distanceMeters),
      arrived: false,
    };
  }

  const latRef = (position.lat * Math.PI) / 180;
  const metresPerDegLat = 110_540;
  const metresPerDegLon = 111_320 * Math.cos(latRef);
  const px = position.lon * metresPerDegLon;
  const py = position.lat * metresPerDegLat;

  let along = 0;
  let bestDistance = Infinity;
  let bestAlong = 0;

  for (let i = 0; i < coords.length - 1; i++) {
    const a = coords[i];
    const b = coords[i + 1];
    const ax = a[0] * metresPerDegLon;
    const ay = a[1] * metresPerDegLat;
    const bx = b[0] * metresPerDegLon;
    const by = b[1] * metresPerDegLat;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const segmentLength = Math.sqrt(len2);
    if (segmentLength === 0) continue;

    const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / len2));
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    const d = Math.hypot(px - cx, py - cy);
    if (d < bestDistance) {
      bestDistance = d;
      bestAlong = along + t * segmentLength;
    }
    along += segmentLength;
  }

  const progressMeters = Math.min(Math.max(0, route.distanceMeters), bestAlong);
  const remainingMeters = Math.max(0, route.distanceMeters - progressMeters);
  const ratio = route.distanceMeters > 0 ? remainingMeters / route.distanceMeters : 0;
  const remainingSeconds = route.durationSeconds * Math.min(1, Math.max(0, ratio));

  let nextStep: RouteStep | null = null;
  for (const step of route.steps) {
    if (step.startMeters > progressMeters + 1.5) {
      nextStep = step;
      break;
    }
  }
  if (!nextStep) nextStep = route.steps[route.steps.length - 1] ?? null;

  const arrived = remainingMeters <= 25 || (nextStep?.type === 'arrive' && remainingMeters <= 45);
  const distanceToNextMeters = nextStep
    ? Math.max(0, nextStep.startMeters - progressMeters)
    : remainingMeters;

  return {
    progressMeters,
    remainingMeters,
    remainingSeconds,
    offRouteMeters: Number.isFinite(bestDistance) ? bestDistance : 0,
    nextStep,
    distanceToNextMeters,
    arrived,
  };
}

/** Fetch a driving route between two points from the public OSRM demo server. */
export async function fetchDrivingRoute(
  origin: LatLonPoint,
  destination: PlaceResult,
  signal?: AbortSignal,
): Promise<NavigationRoute> {
  const url =
    `${OSRM_ROUTE_BASE}${origin.lon},${origin.lat};${destination.lon},${destination.lat}` +
    '?overview=full&geometries=geojson&steps=true&alternatives=false';

  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Route request failed (${response.status})`);

  const data = (await response.json()) as OsrmResponse;
  const first = data.routes?.[0];
  if (data.code !== 'Ok' || !first) throw new Error('No driving route found');

  const coordinates = first.geometry?.coordinates ?? [];
  const rawSteps = first.legs?.[0]?.steps ?? [];
  if (coordinates.length < 2 || rawSteps.length === 0) throw new Error('Route has no geometry');

  let cumulative = 0;
  const steps: RouteStep[] = rawSteps.map((raw, index) => {
    const type = raw.maneuver?.type ?? (index === rawSteps.length - 1 ? 'arrive' : 'continue');
    const modifier = raw.maneuver?.modifier ?? 'straight';
    const name = (raw.name ?? '').trim();
    const exit = typeof raw.maneuver?.exit === 'number' ? raw.maneuver.exit : null;
    const location = raw.maneuver?.location ?? coordinates[Math.min(index, coordinates.length - 1)];
    const step: RouteStep = {
      startMeters: cumulative,
      distanceMeters: Math.max(0, Number(raw.distance) || 0),
      durationSeconds: Math.max(0, Number(raw.duration) || 0),
      name,
      modifier,
      type,
      exit,
      location: [location[0], location[1]],
      instruction: instructionFor(type, modifier, name, exit),
    };
    cumulative += step.distanceMeters;
    return step;
  });

  return {
    coordinates,
    distanceMeters: Math.max(0, Number(first.distance) || cumulative),
    durationSeconds: Math.max(0, Number(first.duration) || steps.reduce((sum, step) => sum + step.durationSeconds, 0)),
    steps,
    destination,
  };
}

/** Human-friendly route distance / countdown value. */
export function formatRouteDistance(metres: number): string {
  if (!Number.isFinite(metres) || metres <= 0) return '0 m';
  if (metres >= 1000) {
    const km = metres / 1000;
    return `${km >= 10 ? km.toFixed(0) : km.toFixed(1)} km`;
  }
  if (metres >= 100) return `${Math.round(metres / 10) * 10} m`;
  return `${Math.max(5, Math.round(metres / 5) * 5)} m`;
}

/** Rotation (degrees, clockwise) for an upward-pointing arrow icon. */
export function turnArrowAngle(modifier: string): number {
  switch (modifier) {
    case 'uturn':
      return 180;
    case 'sharp left':
      return -135;
    case 'left':
      return -90;
    case 'slight left':
      return -45;
    case 'sharp right':
      return 135;
    case 'right':
      return 90;
    case 'slight right':
      return 45;
    default:
      return 0;
  }
}
