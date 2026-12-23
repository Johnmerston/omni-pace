export const MAX_SPEED_KMH = 120;
export const DIAL_START_ANGLE = 135;
export const DIAL_SWEEP_ANGLE = 270;
/** Below this the pace number becomes meaningless (and painfully jumpy). */
export const MIN_PACE_SPEED_KMH = 2.5;

export interface PaceReadout {
  /** Display string, e.g. "1:00", "48" or "—". */
  value: string;
  /** "MIN / KM" or "SEC / KM". */
  unit: 'MIN / KM' | 'SEC / KM';
  /** True when there is a usable pace value. */
  valid: boolean;
  /** True when pace is under one minute and therefore shown in seconds. */
  underMinute: boolean;
}

/**
 * Convert speed (km/h) into the time it takes to cover one kilometre.
 *
 *   pace (minutes) = 60 / speed (km/h)
 *
 * At 60 km/h the pace is 1:00 min/km. Above 60 km/h the remaining time drops
 * under a minute, so the readout switches to plain seconds (e.g. 48 SEC/KM).
 */
export function formatPace(speedKmh: number): PaceReadout {
  if (!Number.isFinite(speedKmh) || speedKmh < MIN_PACE_SPEED_KMH) {
    return { value: '—', unit: 'MIN / KM', valid: false, underMinute: false };
  }

  const totalSeconds = Math.round(3600 / speedKmh);

  if (totalSeconds < 60) {
    return {
      value: String(totalSeconds),
      unit: 'SEC / KM',
      valid: true,
      underMinute: true,
    };
  }

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return {
    value: `${minutes}:${String(seconds).padStart(2, '0')}`,
    unit: 'MIN / KM',
    valid: true,
    underMinute: false,
  };
}

export function speedToAngle(speedKmh: number): number {
  const fraction = clamp(speedKmh / MAX_SPEED_KMH, 0, 1);
  return DIAL_START_ANGLE + fraction * DIAL_SWEEP_ANGLE;
}

export function formatDuration(durationMs: number): string {
  const totalSeconds = Math.floor(Math.max(0, durationMs) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
