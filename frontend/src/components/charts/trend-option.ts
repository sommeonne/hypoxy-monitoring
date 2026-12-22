import { SessionStatus, type SessionDto } from '@hypoxy/contracts';
import { formatShortDate } from '@/lib/format';
import type { ChartTheme } from './chart-theme';
import type { ChartOption } from './echarts-setup';

export interface TrendPoint {
  sessionId: string;
  label: string;
  avgSpo2: number | null;
  minSpo2: number | null;
  avgHeartRate: number | null;
}

/** Completed sessions with a summary, oldest first. */
export function trendPoints(sessions: readonly SessionDto[]): TrendPoint[] {
  return sessions
    .filter((session) => session.status === SessionStatus.Completed && session.summary)
    .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime())
    .map((session) => ({
      sessionId: session.id,
      label: formatShortDate(session.startedAt),
      avgSpo2: session.summary?.spo2.avg ?? null,
      minSpo2: session.summary?.spo2.min ?? null,
      avgHeartRate: session.summary?.heartRate.avg ?? null,
    }));
}

const round = (value: number | null): number | null =>
  value == null ? null : Math.round(value * 10) / 10;

export function buildTrendOption(points: readonly TrendPoint[], theme: ChartTheme): ChartOption {
  const [primary, secondary, , , accent] = theme.series;
  return {
    animationDuration: 400,
    textStyle: { fontFamily: theme.fontFamily, color: theme.text },
    legend: {
      bottom: 0,
      left: 'center',
      icon: 'roundRect',
      itemWidth: 12,
      itemHeight: 4,
      textStyle: { color: theme.mutedText },
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: theme.surface,
      borderColor: theme.axis,
      textStyle: { color: theme.text, fontSize: 12 },
    },
    grid: { left: 40, right: 44, top: 32, bottom: 56 },
    xAxis: {
      type: 'category',
      data: points.map((point) => point.label),
      axisLine: { lineStyle: { color: theme.axis } },
      axisTick: { show: false },
      axisLabel: { color: theme.mutedText, hideOverlap: true },
    },
    yAxis: [
      {
        type: 'value',
        name: 'SpO₂, %',
        min: (value) => Math.max(0, Math.floor((value.min - 5) / 10) * 10),
        max: 100,
        nameTextStyle: { color: theme.mutedText, fontSize: 11, align: 'left' },
        axisLabel: { color: theme.mutedText, fontSize: 11 },
        splitLine: { lineStyle: { color: theme.grid } },
      },
      {
        type: 'value',
        name: 'HR, bpm',
        min: (value) => Math.max(0, Math.floor((value.min - 10) / 10) * 10),
        nameTextStyle: { color: theme.mutedText, fontSize: 11, align: 'right' },
        axisLabel: { color: theme.mutedText, fontSize: 11 },
        splitLine: { show: false },
      },
    ],
    series: [
      {
        type: 'line',
        name: 'Average SpO₂',
        data: points.map((point) => round(point.avgSpo2)),
        yAxisIndex: 0,
        symbolSize: 7,
        lineStyle: { width: 2, color: primary },
        itemStyle: { color: primary },
        tooltip: { valueFormatter: (value) => (value == null ? '—' : `${String(value)} %`) },
      },
      {
        type: 'line',
        name: 'Lowest SpO₂',
        data: points.map((point) => round(point.minSpo2)),
        yAxisIndex: 0,
        symbolSize: 5,
        lineStyle: { width: 1.5, type: 'dashed', color: accent },
        itemStyle: { color: accent },
        tooltip: { valueFormatter: (value) => (value == null ? '—' : `${String(value)} %`) },
      },
      {
        type: 'line',
        name: 'Average heart rate',
        data: points.map((point) => round(point.avgHeartRate)),
        yAxisIndex: 1,
        symbolSize: 7,
        lineStyle: { width: 2, color: secondary },
        itemStyle: { color: secondary },
        tooltip: { valueFormatter: (value) => (value == null ? '—' : `${String(value)} bpm`) },
      },
    ],
  };
}
