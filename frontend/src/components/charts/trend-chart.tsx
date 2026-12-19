import type { SessionDto } from '@hypoxy/contracts';
import { useCallback, useMemo } from 'react';
import type { ChartTheme } from './chart-theme';
import { EChart } from './echart';
import { buildTrendOption, trendPoints } from './trend-option';

/** Average and lowest SpO₂ and average heart rate across completed sessions. */
export function TrendChart({
  sessions,
  className,
}: {
  sessions: readonly SessionDto[];
  className?: string;
}) {
  const points = useMemo(() => trendPoints(sessions), [sessions]);
  const option = useCallback((theme: ChartTheme) => buildTrendOption(points, theme), [points]);
  return (
    <EChart
      option={option}
      className={className ?? 'h-64'}
      ariaLabel={`Progress across ${String(points.length)} completed sessions`}
    />
  );
}
