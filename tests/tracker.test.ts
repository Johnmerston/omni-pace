import { describe, expect, it } from 'vitest';
import { bearingDegrees, formatCoordinate, haversineMeters } from '../src/lib/geo';
import { RideTracker, type GeoFix } from '../src/lib/tracker';

const BASE = { lat: 12.9716, lon: 77.5946 };

function northOfBase(metres: number): { lat: number; lon: number } {
  return { lat: BASE.lat + metres / 111_195, lon: BASE.lon };
}

function fix(
  timestamp: number,
  metresFromBase: number,
  speedMs: number | null,
  accuracy = 5,
): GeoFix {
  return {
    ...northOfBase(metresFromBase),
    accuracy,
    speed: speedMs,
    heading: 0,
    timestamp,
  };
}

describe('geo helpers', () => {
  it('computes short distances accurately enough for trip stats', () => {
    const d = haversineMeters(BASE, northOfBase(1000));
    expect(d).toBeGreaterThan(999);
    expect(d).toBeLessThan(1001);
    expect(haversineMeters(BASE, BASE)).toBe(0);
  });

  it('computes cardinal bearings', () => {
    expect(bearingDegrees(BASE, northOfBase(100))).toBeCloseTo(0, 3);
    expect(bearingDegrees(BASE, { lat: BASE.lat, lon: BASE.lon + 0.001 })).toBeCloseTo(90, 1);
  });

  it('formats coordinates with hemispheres', () => {
    expect(formatCoordinate(12.9716, 'lat')).toBe('12.97160° N');
    expect(formatCoordinate(-33.8688, 'lat')).toBe('33.86880° S');
    expect(formatCoordinate(77.5946, 'lon')).toBe('77.59460° E');
    expect(formatCoordinate(-0.1276, 'lon')).toBe('0.12760° W');
  });
});

describe('RideTracker', () => {
  it('starts in the acquiring state and waits for a fix', () => {
    const tracker = new RideTracker();
    tracker.start();
    const snap = tracker.sample(1000);
    expect(snap).toMatchObject({ active: true, signal: 'acquiring', speedKmh: 0, durationMs: 0 });
    expect(snap.distanceM).toBe(0);
  });

  it('turns a steady 60 km/h drive into speed, pace-supporting data and distance', () => {
    const tracker = new RideTracker();
    tracker.start();

    expect(tracker.ingest(fix(1000, 0, 60 / 3.6))).toBe(true);
    let snap = tracker.sample(1000);
    expect(snap.signal).toBe('good');
    expect(snap.speedKmh).toBeCloseTo(60, 3);
    expect(snap.durationMs).toBe(0);
    expect(snap.lat).toBeCloseTo(BASE.lat, 5);
    expect(snap.lon).toBeCloseTo(BASE.lon, 5);

    expect(tracker.ingest(fix(2000, 16.6667, 60 / 3.6))).toBe(true);
    snap = tracker.sample(2000);
    expect(snap.speedKmh).toBeCloseTo(60, 2);
    expect(snap.distanceM).toBeCloseTo(16.667, 2);
    expect(snap.durationMs).toBe(1000);
    expect(snap.avgKmh).toBeCloseTo(60, 1);
    expect(snap.maxKmh).toBeCloseTo(60, 2);
    expect(snap.heading).toBe(0);
  });

  it('ignores GPS drift while stopped', () => {
    const tracker = new RideTracker();
    tracker.start();
    tracker.ingest(fix(1000, 0, 0));
    tracker.ingest(fix(2000, 3, 0)); // 3 m of drift, still reporting 0 m/s
    tracker.ingest(fix(3000, 1, 0));
    const snap = tracker.sample(3000);
    expect(snap.distanceM).toBe(0);
    expect(snap.speedKmh).toBe(0);
    expect(snap.maxKmh).toBe(0);
  });

  it('rejects poor-accuracy fixes', () => {
    const tracker = new RideTracker();
    tracker.start();
    expect(tracker.ingest(fix(1000, 0, 10, 80))).toBe(false);
    expect(tracker.sample(1000).signal).toBe('acquiring');
    expect(tracker.sample(1000).lat).toBeNull();
  });

  it('falls back to displacement-derived speed when Doppler speed is missing', () => {
    const tracker = new RideTracker();
    tracker.start();
    tracker.ingest(fix(1000, 0, null));
    tracker.ingest(fix(2000, 10, null));
    tracker.ingest(fix(3000, 20, null));
    const snap = tracker.sample(3000);
    expect(snap.signal).toBe('good');
    expect(snap.speedKmh).toBeCloseTo(36, 0);
    expect(snap.distanceM).toBeCloseTo(20, 0);
  });

  it('flags stale data, then drops speed after a long dropout and recovers on a new fix', () => {
    const tracker = new RideTracker();
    tracker.start();
    tracker.ingest(fix(1000, 0, 60 / 3.6));
    tracker.ingest(fix(2000, 16.6667, 60 / 3.6));

    const staleSnap = tracker.sample(7000);
    expect(staleSnap.signal).toBe('stale');
    expect(staleSnap.speedKmh).toBeCloseTo(60, 5);
    expect(tracker.sample(8000).signal).toBe('stale');
    expect(tracker.sample(12000)).toMatchObject({ signal: 'lost', speedKmh: 0 });

    tracker.ingest(fix(13000, 200, 60 / 3.6));
    const snap = tracker.sample(13000);
    expect(snap.signal).toBe('good');
    expect(snap.speedKmh).toBeGreaterThan(55);
  });

  it('fills the gap on the next fix when only displacement is available', () => {
    const tracker = new RideTracker();
    tracker.start();
    tracker.ingest(fix(1000, 0, null));
    tracker.ingest(fix(2000, 10, null));
    let snap = tracker.sample(2000);
    expect(snap.speedKmh).toBeCloseTo(36, 0);
    // Graceful recovery after lost state still snaps speed to the measured value.
    snap = tracker.sample(12000);
    expect(snap.signal).toBe('lost');
    tracker.ingest(fix(13000, 10 + 10 * 10.5, null));
    snap = tracker.sample(13000);
    expect(snap.speedKmh).toBeGreaterThan(30);
  });

  it('keeps the completed trip after stop and freezes the timer', () => {
    const tracker = new RideTracker();
    tracker.start();
    tracker.ingest(fix(1000, 0, 60 / 3.6));
    tracker.ingest(fix(3000, 33.3333, 60 / 3.6));
    tracker.stop(4000);
    let snap = tracker.sample(9000);
    expect(snap.active).toBe(false);
    expect(snap.signal).toBe('idle');
    expect(snap.speedKmh).toBe(0);
    expect(snap.durationMs).toBe(3000);
    expect(snap.distanceM).toBeGreaterThan(33);
    snap = tracker.sample(15000);
    expect(snap.durationMs).toBe(3000);
  });

  it('resets trip figures while active without dropping live speed', () => {
    const tracker = new RideTracker();
    tracker.start();
    tracker.ingest(fix(1000, 0, 60 / 3.6));
    tracker.ingest(fix(2000, 16.6667, 60 / 3.6));

    tracker.resetTrip(2500);
    let snap = tracker.sample(2500);
    expect(snap).toMatchObject({ active: true, signal: 'good', durationMs: 0, maxKmh: 0 });
    expect(snap.distanceM).toBe(0);
    expect(snap.speedKmh).toBeCloseTo(60, 1);

    // First fix after reset is a new distance baseline, not a counted step.
    tracker.ingest(fix(3000, 33.3333, 60 / 3.6));
    snap = tracker.sample(3000);
    expect(snap.distanceM).toBe(0);
    expect(snap.durationMs).toBe(500);

    tracker.ingest(fix(4000, 50, 60 / 3.6));
    snap = tracker.sample(4000);
    expect(snap.distanceM).toBeGreaterThan(16);
    expect(snap.maxKmh).toBeCloseTo(60, 1);
  });
});
