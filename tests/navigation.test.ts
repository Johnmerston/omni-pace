import { describe, expect, it, vi } from 'vitest';
import {
  formatRouteDistance,
  instructionFor,
  isMapLink,
  parseMapLink,
  resolveMapLink,
  routeProgress,
  turnArrowAngle,
  type NavigationRoute,
  type RouteStep,
} from '../src/lib/navigation';

const LAT = 12.9716;
const LON = 77.5946;
const METRES_PER_DEG_LAT = 110_540;
const METRES_PER_DEG_LON = 111_320 * Math.cos((LAT * Math.PI) / 180);

function step(partial: Partial<RouteStep> & { startMeters: number }): RouteStep {
  return {
    distanceMeters: 0,
    durationSeconds: 0,
    name: '',
    modifier: 'straight',
    type: 'continue',
    exit: null,
    location: [LON, LAT],
    instruction: 'Continue',
    ...partial,
  };
}

function straightRoute(distanceMeters = 1000): NavigationRoute {
  const dLon = distanceMeters / METRES_PER_DEG_LON;
  return {
    coordinates: [
      [LON, LAT],
      [LON + dLon / 2, LAT],
      [LON + dLon, LAT],
    ],
    distanceMeters,
    durationSeconds: 60,
    steps: [
      step({ startMeters: 0, type: 'depart', distanceMeters: 400, name: 'Main Road' }),
      step({
        startMeters: 400,
        type: 'turn',
        modifier: 'right',
        distanceMeters: 600,
        name: 'Side Street',
        instruction: 'Turn right onto Side Street',
      }),
      step({
        startMeters: 1000,
        type: 'arrive',
        distanceMeters: 0,
        instruction: 'Arrive at destination',
      }),
    ],
    destination: { id: 'dest', name: 'Destination', detail: 'Bengaluru', lat: LAT, lon: LON + dLon },
  };
}

describe('instructionFor', () => {
  it('describes departures, simple turns and arrivals', () => {
    expect(instructionFor('depart', 'straight', 'Main Road')).toBe('Start on Main Road');
    expect(instructionFor('depart', 'straight', '')).toBe('Start your route');
    expect(instructionFor('turn', 'right', 'Side Street')).toBe('Turn right onto Side Street');
    expect(instructionFor('turn', 'uturn', '')).toBe('Make a U-turn');
    expect(instructionFor('arrive', 'straight', '')).toBe('Arrive at destination');
  });

  it('describes roundabouts, forks and merges with the exit number', () => {
    expect(instructionFor('roundabout', 'right', 'Ring Road', 3)).toBe(
      'At the roundabout, take the 3rd exit onto Ring Road',
    );
    expect(instructionFor('roundabout', 'right', '', 1)).toBe(
      'At the roundabout, take the 1st exit',
    );
    expect(instructionFor('fork', 'slight left', 'Old Mill Lane')).toBe(
      'Keep left onto Old Mill Lane',
    );
    expect(instructionFor('merge', 'straight', 'Highway 1')).toBe('Merge onto Highway 1');
    expect(instructionFor('continue', 'straight', '')).toBe('Continue straight');
  });
});

describe('routeProgress', () => {
  it('starts at zero progress and points at the first upcoming manoeuvre', () => {
    const progress = routeProgress(straightRoute(), { lat: LAT, lon: LON });
    expect(progress.progressMeters).toBeCloseTo(0, 1);
    expect(progress.remainingMeters).toBeCloseTo(1000, 1);
    expect(progress.remainingSeconds).toBeCloseTo(60, 1);
    expect(progress.offRouteMeters).toBeLessThan(1);
    expect(progress.nextStep?.type).toBe('turn');
    expect(progress.distanceToNextMeters).toBeCloseTo(400, 1);
    expect(progress.arrived).toBe(false);
  });

  it('tracks progress along the polyline and advances to the next step', () => {
    const route = straightRoute();
    const halfway = 500 / METRES_PER_DEG_LON;
    const progress = routeProgress(route, { lat: LAT, lon: LON + halfway });
    expect(progress.progressMeters).toBeCloseTo(500, 0);
    expect(progress.remainingMeters).toBeCloseTo(500, 0);
    expect(progress.remainingSeconds).toBeCloseTo(30, 0);
    expect(progress.nextStep?.type).toBe('arrive');
    expect(progress.distanceToNextMeters).toBeCloseTo(500, 0);
    expect(progress.arrived).toBe(false);
  });

  it('reports off-route distance when the position leaves the line', () => {
    const progress = routeProgress(straightRoute(), {
      lat: LAT + 30 / METRES_PER_DEG_LAT,
      lon: LON,
    });
    expect(progress.offRouteMeters).toBeGreaterThan(29);
    expect(progress.offRouteMeters).toBeLessThan(31);
    expect(progress.progressMeters).toBeLessThan(1);
  });

  it('marks arrival within 25 m of the destination', () => {
    const route = straightRoute();
    const end = route.coordinates[route.coordinates.length - 1];
    const progress = routeProgress(route, { lat: end[1], lon: end[0] });
    expect(progress.progressMeters).toBeCloseTo(1000, 0);
    expect(progress.remainingMeters).toBeLessThan(0.5);
    expect(progress.arrived).toBe(true);
    expect(progress.nextStep?.type).toBe('arrive');
  });

  it('handles a degenerate route without throwing', () => {
    const route: NavigationRoute = {
      ...straightRoute(),
      coordinates: [[LON, LAT]],
    };
    const progress = routeProgress(route, { lat: LAT, lon: LON });
    expect(progress.progressMeters).toBe(0);
    expect(progress.remainingMeters).toBe(1000);
    expect(progress.arrived).toBe(false);
  });
});

describe('map links', () => {
  it('recognises Google Maps short, full and Apple Maps links', () => {
    expect(isMapLink('https://maps.app.goo.gl/7AmXBtULq5hsGDAB9')).toBe(true);
    expect(isMapLink('paste this https://www.google.com/maps/place/Foo/@12.97,77.59,17z')).toBe(true);
    expect(isMapLink('maps.google.co.in/maps/place/Foo/@12.97,77.59,17z')).toBe(true);
    expect(isMapLink('https://maps.apple.com/?ll=12.97,77.59&q=Cubbon')).toBe(true);
    expect(isMapLink('MG Road Bengaluru')).toBe(false);
    expect(isMapLink('https://example.com/maps/place/Foo')).toBe(false);
  });

  it('extracts the place pin and name from a full Google Maps URL', () => {
    const url =
      'https://www.google.com/maps/place/Kaniyur+Toll+Plaza/@11.095197,77.1488242,17z/data=!3m1!4b1!4m6!3m5!1s0x3ba8ffa71f9f66d7:0xdc452e4bfd0aabdc!8m2!3d11.0951917!4d77.1513991!16s%2Fg%2F11bwh5dk4k?entry=tts';
    const place = parseMapLink(url);
    expect(place).not.toBeNull();
    expect(place?.name).toBe('Kaniyur Toll Plaza');
    expect(place?.lat).toBeCloseTo(11.0951917, 6);
    expect(place?.lon).toBeCloseTo(77.1513991, 6);
    expect(place?.detail).toContain('Google Maps link');
  });

  it('falls back to the @lat,lng camera centre when there is no pin', () => {
    const place = parseMapLink('https://www.google.com/maps/@12.9716,77.5946,15z');
    expect(place?.lat).toBeCloseTo(12.9716, 5);
    expect(place?.lon).toBeCloseTo(77.5946, 5);
    expect(place?.name).toBe('Shared location');
  });

  it('reads query-string coordinates and labels', () => {
    const pinned = parseMapLink('https://www.google.com/maps/search/?api=1&query=12.9716,77.5946');
    expect(pinned?.lat).toBeCloseTo(12.9716, 5);
    expect(pinned?.lon).toBeCloseTo(77.5946, 5);

    const labelled = parseMapLink(
      'https://maps.google.com/?q=12.9716,77.5946+(Cubbon+Park)',
      'Fallback',
    );
    expect(labelled?.name).toBe('Cubbon Park');
    expect(labelled?.lat).toBeCloseTo(12.9716, 5);
  });

  it('does not try to parse coordinates out of a short link', () => {
    expect(parseMapLink('https://maps.app.goo.gl/7AmXBtULq5hsGDAB9')).toBeNull();
  });

  it('resolves a short link whose final URL has only a text query (CSI Christ Church)', async () => {
    const readerBody = `Title: Google Maps

URL Source: https://maps.app.goo.gl/5MbwLSF1QaGHQMV67?g_st=ic

Final URL: https://maps.google.com?q=CSI+Christ+Church,+9th+St,+Tatabad,+Coimbatore,+Tamil+Nadu+641012&ftid=0x3ba858563cf7840b:0x9f3eb790c0e71c8d&entry=gps

![Image 6](https://www.google.com/maps/vt/pb=!1m4!1m3!1i17!2i93557!3i61497!2m3!1e0!2sm!3i807575558!2m2!1e2!2sspotlit!3m8!2sen!3sus!5e1105!12m4!1e68!2m2!1sset!2sRoadmap!27m16!299174093m15!14m14!1m8!1m2!1y4298782971738424331!2y11474810732926147725!2s%2Fg%2F1v4prf8x!4m2!1x110209753!2x769652367!15sgcid%3Aprotestant_church)

# CSI Christ Church

9th St, Tatabad, Coimbatore, Tamil Nadu 641012, India
`;
    const fetchMock = vi.fn(async (_input: string | URL | Request) => new Response(readerBody, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const place = await resolveMapLink('https://maps.app.goo.gl/5MbwLSF1QaGHQMV67?g_st=ic');
      expect(place).not.toBeNull();
      expect(place?.name).toBe('CSI Christ Church');
      expect(place?.lat).toBeCloseTo(11.0209753, 6);
      expect(place?.lon).toBeCloseTo(76.9652367, 6);
      expect(place?.detail).toContain('Google Maps link');
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(String(fetchMock.mock.calls[0][0])).toContain(
        'https://r.jina.ai/https://maps.app.goo.gl/5MbwLSF1QaGHQMV67?g_st=ic',
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('formatting helpers', () => {
  it('formats route distances at the right precision', () => {
    expect(formatRouteDistance(0)).toBe('0 m');
    expect(formatRouteDistance(-10)).toBe('0 m');
    expect(formatRouteDistance(3)).toBe('5 m');
    expect(formatRouteDistance(78)).toBe('80 m');
    expect(formatRouteDistance(432)).toBe('430 m');
    expect(formatRouteDistance(1740)).toBe('1.7 km');
    expect(formatRouteDistance(12_400)).toBe('12 km');
  });

  it('maps OSRM modifiers to clockwise arrow angles', () => {
    expect(turnArrowAngle('straight')).toBe(0);
    expect(turnArrowAngle('slight right')).toBe(45);
    expect(turnArrowAngle('right')).toBe(90);
    expect(turnArrowAngle('sharp right')).toBe(135);
    expect(turnArrowAngle('uturn')).toBe(180);
    expect(turnArrowAngle('sharp left')).toBe(-135);
    expect(turnArrowAngle('left')).toBe(-90);
    expect(turnArrowAngle('slight left')).toBe(-45);
  });
});
