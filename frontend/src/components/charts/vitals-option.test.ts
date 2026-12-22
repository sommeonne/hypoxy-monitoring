import { describe, expect, it } from 'vitest';
import { makeMeasurement } from '@/test/fixtures';
import { FALLBACK_CHART_THEME, withAlpha } from './chart-theme';
import type { LineSeriesOption } from './echarts-setup';
import {
  axisExtent,
  buildVitalsOption,
  elapsedPoints,
  visibleVitals,
  vitalsChartLayout,
} from './vitals-option';

const startedAt = '2026-12-01T10:00:00.000Z';
const readings = [
  makeMeasurement({ id: 'a', createdAt: '2026-12-01T10:00:02.000Z', spo2: 96 }),
  makeMeasurement({ id: 'b', createdAt: '2026-12-01T10:00:12.000Z', spo2: 72 }),
];

describe('vitals chart option', () => {
  it('lays out one panel per vital', () => {
    expect(vitalsChartLayout(4, 100, false)).toEqual({
      height: 28 + 400 + 120 + 30,
      tops: [28, 168, 308, 448],
    });
    expect(vitalsChartLayout(3, 100, true).height).toBe(28 + 300 + 80 + 30 + 44);
  });

  it('hides tidal volume when the device does not send it', () => {
    expect(visibleVitals(readings)).toEqual([
      'spo2',
      'heartRate',
      'respiratoryRate',
      'tidalVolume',
    ]);
    expect(visibleVitals(readings.map((r) => ({ ...r, tidalVolume: null })))).toEqual([
      'spo2',
      'heartRate',
      'respiratoryRate',
    ]);
  });

  it('uses seconds since the start on the x axis', () => {
    expect(elapsedPoints(readings, 'spo2', startedAt)).toEqual([
      [2, 96],
      [12, 72],
    ]);
  });

  it('breaks the line where the device sent nothing for a while', () => {
    const withDropout = [
      ...readings,
      makeMeasurement({ id: 'c', createdAt: '2026-12-01T10:01:12.000Z', spo2: 90 }),
    ];
    expect(elapsedPoints(withDropout, 'spo2', startedAt)).toEqual([
      [2, 96],
      [12, 72],
      [42, null],
      [72, 90],
    ]);
  });

  it('widens the axis to fit readings outside the normal range', () => {
    expect(axisExtent('spo2', [96, 72])).toEqual({ min: 70, max: 100 });
    expect(axisExtent('spo2', [62])).toEqual({ min: 60, max: 100 });
    expect(axisExtent('tidalVolume', [1230])).toEqual({ min: 200, max: 1250 });
  });

  it('shades the critical zones and keeps every reading', () => {
    const option = buildVitalsOption(
      { measurements: readings, startedAt, panelHeight: 100, slider: false },
      FALLBACK_CHART_THEME,
    );
    const series = option.series as LineSeriesOption[];
    expect(series).toHaveLength(4);
    const spo2 = series[0];
    expect(spo2?.data).toHaveLength(2);
    expect(spo2?.markArea?.data).toEqual([[{ yAxis: 70 }, { yAxis: 75 }]]);
    const heartRate = series[1];
    expect(heartRate?.markArea?.data).toEqual([[{ yAxis: 150 }, { yAxis: 180 }]]);
  });

  it('stretches the time axis to the planned length of a live session', () => {
    const option = buildVitalsOption(
      {
        measurements: readings,
        startedAt,
        plannedDurationSeconds: 600,
        panelHeight: 100,
        slider: false,
      },
      FALLBACK_CHART_THEME,
    );
    const xAxis = option.xAxis as { max?: number }[];
    expect(xAxis[0]?.max).toBe(600);
  });
});

describe('withAlpha', () => {
  it('turns hex colors into rgba', () => {
    expect(withAlpha('#a70037', 0.1)).toBe('rgba(167, 0, 55, 0.1)');
    expect(withAlpha('oklch(0.5 0.1 20)', 0.1)).toBe('oklch(0.5 0.1 20)');
  });
});
