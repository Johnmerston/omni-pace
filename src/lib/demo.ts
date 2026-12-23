import type { RideTracker } from './tracker';
import { clamp } from './pace';

const TICK_MS = 250;
const HEADING_DEG = 72;
const METRES_PER_DEG_LAT = 111_320;

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/** A gentle city / highway loop in km/h. */
function profileSpeedKmh(t: number): number {
  const u = t % 44;
  if (u < 7) return 44 * smoothstep(u / 7);
  if (u < 14) return 44;
  if (u < 20) return 44 + (78 - 44) * smoothstep((u - 14) / 6);
  if (u < 26) return 78;
  if (u < 31) return 78 + (106 - 78) * smoothstep((u - 26) / 5);
  if (u < 36) return 106;
  return 106 * (1 - smoothstep((u - 36) / 8));
}

/**
 * Feeds plausible synthetic GPS fixes through the real RideTracker pipeline.
 * Useful for previewing the instrument cluster on a desk. No network, no maps.
 */
export class DemoDrive {
  private timer: number | null = null;
  private simTime = 0;
  private lat = 12.9716;
  private lon = 77.5946;

  constructor(
    private readonly tracker: RideTracker,
    private readonly fixedSpeedKmh: number | null = null,
  ) {}

  start(): void {
    this.stopTimer();
    this.tracker.start();
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  stop(now = Date.now()): void {
    this.stopTimer();
    this.tracker.stop(now);
  }

  private stopTimer(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private tick(): void {
    const dtSeconds = TICK_MS / 1000;
    this.simTime += dtSeconds;

    const speedKmh =
      this.fixedSpeedKmh === null
        ? profileSpeedKmh(this.simTime)
        : clamp(this.fixedSpeedKmh, 0, 120);
    const speedMs = speedKmh / 3.6;
    const distanceM = speedMs * dtSeconds;

    const headingRad = (HEADING_DEG * Math.PI) / 180;
    const northM = distanceM * Math.cos(headingRad);
    const eastM = distanceM * Math.sin(headingRad);

    this.lat += northM / METRES_PER_DEG_LAT;
    this.lon += eastM / (METRES_PER_DEG_LAT * Math.cos((this.lat * Math.PI) / 180));

    this.tracker.ingest({
      lat: this.lat,
      lon: this.lon,
      accuracy: 3.5,
      speed: speedMs,
      heading: HEADING_DEG,
      timestamp: Date.now(),
    });
  }
}
