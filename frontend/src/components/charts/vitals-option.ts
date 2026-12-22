import { VITALS, formatDuration, type MeasurementDto, type VitalKey } from '@hypoxy/contracts';
import type { ChartTheme } from './chart-theme';
import type { ChartOption, LineSeriesOption } from './echarts-setup';

export const CHART_VITALS = [
  'spo2',
  'heartRate',
  'respiratoryRate',
  'tidalVolume',
] as const satisfies readonly VitalKey[];
export type ChartVital = (typeof CHART_VITALS)[number];

const TOP = 28;
const GAP = 40;
const AXIS_SPACE = 30;
const SLIDER_SPACE = 44;

export interface VitalsLayout {
  height: number;
  tops: number[];
}

export function vitalsChartLayout(
  panels: number,
  panelHeight: number,
  slider: boolean,
): VitalsLayout {
  const tops = Array.from({ length: panels }, (_, index) => TOP + index * (panelHeight + GAP));
  const height =
    TOP +
    panels * panelHeight +
    Math.max(0, panels - 1) * GAP +
    AXIS_SPACE +
    (slider ? SLIDER_SPACE : 0);
  return { height, tops };
}

/** The vitals with at least one reading. Tidal volume is optional on some devices. */
export function visibleVitals(measurements: readonly MeasurementDto[]): ChartVital[] {
  return CHART_VITALS.filter(
    (key) =>
      key !== 'tidalVolume' || measurements.some((measurement) => measurement.tidalVolume != null),
  );
}

interface Extent {
  min: number;
  max: number;
}

/** Axis range: the vital's normal display range, widened to fit the data. */
export function axisExtent(key: ChartVital, values: readonly number[]): Extent {
  const [displayMin, displayMax] = VITALS[key].displayRange;
  let min = displayMin;
  let max = displayMax;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  const step = key === 'tidalVolume' ? 50 : 5;
  return { min: Math.floor(min / step) * step, max: Math.ceil(max / step) * step };
}

/** Readings further apart than this are a device dropout: the line breaks there. */
export const READING_GAP_SECONDS = 15;

/**
 * `[seconds since start, value]` points. When readings are more than READING_GAP_SECONDS
 * apart, a null point goes between them, so the chart shows the dropout as a gap and does
 * not draw a straight line through time without data.
 */
export function elapsedPoints(
  measurements: readonly MeasurementDto[],
  key: ChartVital,
  startedAt: string,
): [number, number | null][] {
  const start = new Date(startedAt).getTime();
  const points: [number, number | null][] = [];
  let previous: number | null = null;
  for (const measurement of measurements) {
    const elapsed = Math.max(
      0,
      Math.round((new Date(measurement.createdAt).getTime() - start) / 1000),
    );
    if (previous !== null && elapsed - previous > READING_GAP_SECONDS) {
      points.push([Math.round((previous + elapsed) / 2), null]);
    }
    points.push([elapsed, measurement[key]]);
    previous = elapsed;
  }
  return points;
}

function tooltipValue(key: ChartVital, value: unknown): string {
  const raw = Array.isArray(value) ? (value as unknown[])[1] : value;
  const number = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(number)) return '—';
  const definition = VITALS[key];
  return `${number.toFixed(definition.decimals)} ${definition.unit}`;
}

export interface VitalsOptionInput {
  measurements: readonly MeasurementDto[];
  startedAt: string;
  /** Stretch the time axis to the planned length while the session runs. */
  plannedDurationSeconds?: number | null;
  panelHeight: number;
  slider: boolean;
}

export function buildVitalsOption(input: VitalsOptionInput, theme: ChartTheme): ChartOption {
  const { measurements, startedAt, plannedDurationSeconds, panelHeight, slider } = input;
  const vitals = visibleVitals(measurements);
  const layout = vitalsChartLayout(vitals.length, panelHeight, slider);
  const lastElapsed = elapsedPoints(measurements.slice(-1), 'spo2', startedAt)[0]?.[0] ?? 0;
  const xMax = plannedDurationSeconds
    ? Math.max(plannedDurationSeconds, lastElapsed)
    : Math.max(lastElapsed, 60);
  const axisIndexes = vitals.map((_, index) => index);
  const formatAxisSeconds = (value: number): string => formatDuration(value);

  const series: LineSeriesOption[] = vitals.map((key, index) => {
    const definition = VITALS[key];
    const points = elapsedPoints(measurements, key, startedAt);
    const values = points
      .map((point) => point[1])
      .filter((value): value is number => value != null);
    const extent = axisExtent(key, values);
    const color = theme.series[index % theme.series.length] ?? theme.series[0];
    const { below, above } = definition.critical ?? {};
    const areas: [{ yAxis: number }, { yAxis: number }][] = [];
    if (below !== undefined && below > extent.min)
      areas.push([{ yAxis: extent.min }, { yAxis: below }]);
    if (above !== undefined && above < extent.max)
      areas.push([{ yAxis: above }, { yAxis: extent.max }]);
    const limits = [below, above].filter((limit): limit is number => limit !== undefined);

    return {
      type: 'line',
      name: definition.shortLabel,
      id: key,
      xAxisIndex: index,
      yAxisIndex: index,
      data: points,
      encode: { x: 0, y: 1, tooltip: [1] },
      showSymbol: false,
      symbolSize: 5,
      connectNulls: false,
      sampling: 'lttb',
      animation: false,
      lineStyle: { width: 2, color },
      itemStyle: { color },
      tooltip: { valueFormatter: (value) => tooltipValue(key, value) },
      markArea: areas.length
        ? { silent: true, itemStyle: { color: theme.criticalArea }, data: areas }
        : undefined,
      markLine: limits.length
        ? {
            silent: true,
            symbol: 'none',
            label: { show: false },
            lineStyle: { color: theme.critical, type: 'dashed', width: 1, opacity: 0.6 },
            data: limits.map((limit) => ({ yAxis: limit })),
          }
        : undefined,
    };
  });

  return {
    animation: false,
    textStyle: { fontFamily: theme.fontFamily, color: theme.text },
    axisPointer: { link: [{ xAxisIndex: 'all' }], lineStyle: { color: theme.mutedText } },
    tooltip: {
      trigger: 'axis',
      backgroundColor: theme.surface,
      borderColor: theme.axis,
      textStyle: { color: theme.text, fontSize: 12 },
      axisPointer: {
        type: 'line',
        label: { formatter: (params) => formatAxisSeconds(Number(params.value)) },
      },
    },
    grid: vitals.map((_, index) => ({
      left: 52,
      right: 16,
      top: layout.tops[index] ?? 0,
      height: panelHeight,
    })),
    xAxis: vitals.map((_, index) => ({
      type: 'value',
      gridIndex: index,
      min: 0,
      max: xMax,
      axisLine: { lineStyle: { color: theme.axis } },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: {
        show: index === vitals.length - 1,
        color: theme.mutedText,
        formatter: formatAxisSeconds,
        hideOverlap: true,
      },
    })),
    yAxis: vitals.map((key, index) => {
      const definition = VITALS[key];
      const values = elapsedPoints(measurements, key, startedAt)
        .map((point) => point[1])
        .filter((value): value is number => value != null);
      const extent = axisExtent(key, values);
      return {
        type: 'value',
        gridIndex: index,
        min: extent.min,
        max: extent.max,
        splitNumber: 3,
        name: `${definition.shortLabel}, ${definition.unit}`,
        nameLocation: 'end',
        nameGap: 10,
        nameTextStyle: { align: 'left', color: theme.mutedText, fontWeight: 600, fontSize: 11 },
        // The range edges come from the clinical limits, not the tick step: hide their labels
        // so they never crowd the nearest tick.
        axisLabel: {
          color: theme.mutedText,
          fontSize: 11,
          showMinLabel: false,
          showMaxLabel: false,
        },
        splitLine: { lineStyle: { color: theme.grid } },
      };
    }),
    dataZoom: [
      { type: 'inside', xAxisIndex: axisIndexes, filterMode: 'none' },
      ...(slider
        ? [
            {
              type: 'slider' as const,
              xAxisIndex: axisIndexes,
              filterMode: 'none' as const,
              bottom: 8,
              height: 22,
              borderColor: theme.axis,
              labelFormatter: (value: number) => formatAxisSeconds(value),
            },
          ]
        : []),
    ],
    series,
  };
}
