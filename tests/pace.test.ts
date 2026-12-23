import { describe, expect, it } from 'vitest';
import {
  DIAL_START_ANGLE,
  formatDuration,
  formatPace,
  MAX_SPEED_KMH,
  MIN_PACE_SPEED_KMH,
  speedToAngle,
} from '../src/lib/pace';

describe('formatPace', () => {
  it('shows minutes and seconds at and below 60 km/h', () => {
    expect(formatPace(60)).toEqual({
      value: '1:00',
      unit: 'MIN / KM',
      valid: true,
      underMinute: false,
    });
    expect(formatPace(30)).toMatchObject({ value: '2:00', unit: 'MIN / KM', valid: true });
    expect(formatPace(40)).toMatchObject({ value: '1:30', unit: 'MIN / KM', valid: true });
    expect(formatPace(50)).toMatchObject({ value: '1:12', unit: 'MIN / KM', valid: true });
    expect(formatPace(20)).toMatchObject({ value: '3:00', unit: 'MIN / KM', valid: true });
  });

  it('switches to plain seconds once the pace drops under one minute', () => {
    expect(formatPace(61)).toMatchObject({
      value: '59',
      unit: 'SEC / KM',
      valid: true,
      underMinute: true,
    });
    expect(formatPace(80)).toMatchObject({ value: '45', unit: 'SEC / KM', underMinute: true });
    expect(formatPace(100)).toMatchObject({ value: '36', unit: 'SEC / KM', underMinute: true });
    expect(formatPace(120)).toMatchObject({ value: '30', unit: 'SEC / KM', underMinute: true });
  });

  it('does not show seconds for a pace that rounds up to a full minute', () => {
    // 3600 / 60.5 = 59.504... -> rounds to 60 seconds, which is 1:00.
    expect(formatPace(60.5)).toMatchObject({
      value: '1:00',
      unit: 'MIN / KM',
      underMinute: false,
    });
  });

  it('is empty at rest and below the minimum meaningful speed', () => {
    expect(formatPace(0)).toMatchObject({ value: '—', valid: false });
    expect(formatPace(MIN_PACE_SPEED_KMH - 0.01)).toMatchObject({ value: '—', valid: false });
    expect(formatPace(Number.NaN)).toMatchObject({ value: '—', valid: false });
  });

  it('has a finite pace at the minimum speed', () => {
    expect(formatPace(MIN_PACE_SPEED_KMH)).toMatchObject({ value: '24:00', valid: true });
  });
});

describe('speedToAngle', () => {
  it('maps 0, half and full scale to the 270 degree dial sweep', () => {
    expect(speedToAngle(0)).toBe(DIAL_START_ANGLE);
    expect(speedToAngle(MAX_SPEED_KMH / 2)).toBe(270);
    expect(speedToAngle(MAX_SPEED_KMH)).toBe(405);
  });

  it('clamps out-of-range values', () => {
    expect(speedToAngle(-10)).toBe(DIAL_START_ANGLE);
    expect(speedToAngle(500)).toBe(405);
  });
});

describe('formatDuration', () => {
  it('formats mm:ss below an hour and h:mm:ss above it', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(59_999)).toBe('00:59');
    expect(formatDuration(60_000)).toBe('01:00');
    expect(formatDuration(3_661_000)).toBe('1:01:01');
    expect(formatDuration(-500)).toBe('00:00');
  });
});
