import { bearingDegrees, haversineMeters, isValidCoordinate, type LatLon } from './geo';
import { clamp } from './pace';

export interface GeoFix {
  lat: number;
  lon: number;
  /** Horizontal accuracy in metres (68% confidence). */
  accuracy: number;
  /** Doppler speed in m/s when the source provides one. */
  speed: number | null;
  /** Heading in degrees clockwise from north, when available. */
  heading: number | null;
  /** Epoch milliseconds. */
  timestamp: number;
}

export type Signal = 'idle' | 'acquiring' | 'good' | 'stale' | 'lost';

export interface TrackerSnapshot {
  active: boolean;
  signal: Signal;
  speedKmh: number;
  lat: number | null;
  lon: number | null;
  accuracy: number | null;
  heading: number | null;
  distanceM: number;
  durationMs: number;
  avgKmh: number;
  maxKmh: number;
}

/** Fixes with worse horizontal accuracy than this are ignored. */
const MAX_ACCURACY_M = 45;
/** After this long without a fix the reading is flagged stale. */
export const STALE_AFTER_MS = 4500;
/** After this long without a fix the speed is dropped to zero / unknown. */
export const LOST_AFTER_MS = 9000;
/** Sanity cap: 70 m/s = 252 km/h. */
const MAX_SPEED_MS = 70;
const SPEED_SMOOTH_TAU_S = 0.9;
const DISTANCE_SPEED_GATE_MS = 0.6;

/**
 * Turns a stream of GPS fixes into speed, pace-supporting state and trip stats.
 *
 * Design notes:
 * - Prefer the platform's Doppler speed; fall back to displacement / time.
 * - Filter fixes by reported accuracy, smooth speed with an exponential filter.
 * - Accumulate trip distance only from real, accurate, moving steps (no GPS drift).
 * - Track staleness so the UI never pretends a stale reading is live.
 */
export class RideTracker {
  private active = false;
  private signal: Signal = 'idle';
  private speedKmh = 0;
  private targetMs = 0;
  private accuracy: number | null = null;
  private lat: number | null = null;
  private lon: number | null = null;
  private heading: number | null = null;
  private distanceM = 0;
  private durationMs = 0;
  private maxKmh = 0;

  private startedAt: number | null = null;
  private lastFix: GeoFix | null = null;
  private lastGoodAt: number | null = null;
  private skipNextDistance = false;

  /** Begin a fresh trip. */
  start(): void {
    this.active = true;
    this.signal = 'acquiring';
    this.speedKmh = 0;
    this.targetMs = 0;
    this.accuracy = null;
    this.lat = null;
    this.lon = null;
    this.heading = null;
    this.distanceM = 0;
    this.durationMs = 0;
    this.maxKmh = 0;
    this.startedAt = null;
    this.lastFix = null;
    this.lastGoodAt = null;
    this.skipNextDistance = false;
  }

  /** Stop tracking, keeping the completed trip on screen. */
  stop(now: number): void {
    if (!this.active) return;
    if (this.startedAt !== null) {
      this.durationMs = Math.max(0, now - this.startedAt);
    }
    this.active = false;
    this.signal = 'idle';
    this.targetMs = 0;
    this.speedKmh = 0;
    this.lastGoodAt = null;
  }

  /**
   * Reset trip figures. While tracking, the current speed and GPS position are
   * kept and only stats start again; while stopped, everything returns to idle.
   */
  resetTrip(now: number): void {
    this.distanceM = 0;
    this.maxKmh = 0;
    this.durationMs = 0;

    if (this.active) {
      this.startedAt = this.lastGoodAt !== null ? now : null;
      this.skipNextDistance = this.lastFix !== null;
      return;
    }

    this.signal = 'idle';
    this.speedKmh = 0;
    this.targetMs = 0;
    this.accuracy = null;
    this.lat = null;
    this.lon = null;
    this.heading = null;
    this.startedAt = null;
    this.lastFix = null;
    this.lastGoodAt = null;
    this.skipNextDistance = false;
  }

  /** Feed one fix. Returns true when the fix was accepted. */
  ingest(fix: GeoFix): boolean {
    if (!this.active) return false;
    if (!isValidCoordinate(fix.lat, fix.lon)) return false;
    if (!Number.isFinite(fix.accuracy) || fix.accuracy <= 0 || fix.accuracy > MAX_ACCURACY_M) {
      return false;
    }

    const prev = this.lastFix;
    if (prev && fix.timestamp <= prev.timestamp) return false;

    const rawDt = prev ? (fix.timestamp - prev.timestamp) / 1000 : 0;
    const step = prev ? haversineMeters(prev, fix) : 0;

    let dopplerMs: number | null = null;
    if (fix.speed !== null && Number.isFinite(fix.speed) && fix.speed >= 0) {
      dopplerMs = clamp(fix.speed, 0, MAX_SPEED_MS);
    }

    let derivedMs: number | null = null;
    if (
      prev &&
      rawDt > 0.15 &&
      rawDt <= 30 &&
      fix.accuracy <= 30 &&
      prev.accuracy <= 30
    ) {
      const candidate = step / rawDt;
      if (Number.isFinite(candidate) && candidate <= MAX_SPEED_MS) derivedMs = candidate;
    }

    const measuredMs = dopplerMs ?? derivedMs;
    let rawMs = measuredMs;

    if (rawMs === null) {
      // No usable speed from this fix: hold the previous target.
      rawMs = this.targetMs;
    }

    if (dopplerMs === null && derivedMs !== null && this.targetMs > 0) {
      // Displacement-derived speed is prone to GPS spikes. Soft-clip implausible
      // upward jumps so a single bad fix cannot slam the needle to the limit.
      const dt = clamp(rawDt, 0.15, 2.5);
      const maxRise = 8 * dt + 4;
      if (rawMs > this.targetMs + maxRise) rawMs = this.targetMs + maxRise;
    }

    if (this.lastGoodAt === null || (this.targetMs === 0 && rawMs > 0)) {
      // First real reading (or first reading after a dropout): take it directly.
      // The UI still eases the needle, so the dashboard never snaps visually.
      this.targetMs = rawMs;
    } else {
      const alpha = 1 - Math.exp(-clamp(rawDt, 0.15, 2.5) / SPEED_SMOOTH_TAU_S);
      this.targetMs += (rawMs - this.targetMs) * alpha;
    }
    if (this.targetMs < 0.25 && rawMs < 0.4) this.targetMs = 0;
    this.targetMs = clamp(this.targetMs, 0, MAX_SPEED_MS);
    this.speedKmh = this.targetMs * 3.6;
    this.maxKmh = Math.max(this.maxKmh, this.speedKmh);

    if (prev && rawDt > 0.15 && rawDt <= 30) {
      if (this.skipNextDistance) {
        this.skipNextDistance = false;
      } else {
        const gateM = clamp(Math.min(fix.accuracy, prev.accuracy) * 0.25, 0.8, 4);
        const speedGate = measuredMs ?? 0;
        if (step >= gateM && speedGate > DISTANCE_SPEED_GATE_MS) {
          this.distanceM += step;
        }
      }
    } else if (this.skipNextDistance && prev) {
      this.skipNextDistance = false;
    }

    if (fix.heading !== null && Number.isFinite(fix.heading) && fix.heading >= 0 && fix.heading < 360) {
      this.heading = fix.heading;
    } else if (prev && step > 2 && rawDt > 0.2) {
      this.heading = bearingDegrees(prev as LatLon, fix);
    }

    this.lastFix = fix;
    this.lastGoodAt = fix.timestamp;
    this.accuracy = fix.accuracy;
    this.lat = fix.lat;
    this.lon = fix.lon;
    if (this.startedAt === null) this.startedAt = fix.timestamp;
    this.signal = 'good';
    this.durationMs = Math.max(0, fix.timestamp - this.startedAt);

    return true;
  }

  /** Refresh time-based state (timer + staleness) and return a snapshot. */
  sample(now: number): TrackerSnapshot {
    if (this.active) {
      if (this.startedAt !== null) {
        this.durationMs = Math.max(0, now - this.startedAt);
      }

      if (this.lastGoodAt === null) {
        this.signal = 'acquiring';
      } else {
        const age = now - this.lastGoodAt;
        if (age > LOST_AFTER_MS) {
          this.signal = 'lost';
          this.targetMs = 0;
          this.speedKmh = 0;
        } else if (age > STALE_AFTER_MS) {
          this.signal = 'stale';
        } else if (this.signal !== 'good') {
          this.signal = 'good';
        }
      }
    }

    const avgKmh =
      this.durationMs > 0 ? (this.distanceM / (this.durationMs / 1000)) * 3.6 : 0;

    return {
      active: this.active,
      signal: this.signal,
      speedKmh: this.speedKmh,
      lat: this.lat,
      lon: this.lon,
      accuracy: this.accuracy,
      heading: this.heading,
      distanceM: this.distanceM,
      durationMs: this.durationMs,
      avgKmh,
      maxKmh: this.maxKmh,
    };
  }
}
