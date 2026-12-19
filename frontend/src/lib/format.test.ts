import { describe, expect, it } from 'vitest';
import {
  bodyMassIndex,
  formatDate,
  formatDuration,
  formatDurationLong,
  formatNumber,
  pluralize,
} from './format';

describe('format', () => {
  it('formats durations', () => {
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatDurationLong(45)).toBe('45 s');
    expect(formatDurationLong(600)).toBe('10 min');
    expect(formatDurationLong(3900)).toBe('1 h 05 min');
    expect(formatDurationLong(null)).toBe('—');
  });

  it('reads calendar dates as local dates', () => {
    expect(formatDate('1991-04-12')).toBe('12 Apr 1991');
    expect(formatDate('not a date')).toBe('—');
    expect(formatDate(null)).toBe('—');
  });

  it('formats numbers and counts', () => {
    expect(formatNumber(97.456, 1)).toBe('97.5');
    expect(formatNumber(null)).toBe('—');
    expect(formatNumber(Number.NaN)).toBe('—');
    expect(pluralize(1, 'patient')).toBe('1 patient');
    expect(pluralize(3, 'patient')).toBe('3 patients');
  });

  it('computes the body mass index', () => {
    expect(bodyMassIndex(180, 81)).toBe(25);
    expect(bodyMassIndex(0, 81)).toBeNull();
  });
});
