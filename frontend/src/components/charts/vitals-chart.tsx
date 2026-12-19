import type { MeasurementDto } from '@hypoxy/contracts';
import { useCallback } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import type { ChartTheme } from './chart-theme';
import { EChart } from './echart';
import { buildVitalsOption, visibleVitals, vitalsChartLayout } from './vitals-option';

interface VitalsChartProps {
  measurements: readonly MeasurementDto[];
  startedAt: string;
  plannedDurationSeconds?: number | null;
  live: boolean;
}

/** SpO₂, heart rate, respiratory rate and tidal volume on one shared time axis. */
export function VitalsChart({
  measurements,
  startedAt,
  plannedDurationSeconds,
  live,
}: VitalsChartProps) {
  const isMobile = useIsMobile();
  const panelHeight = isMobile ? 92 : 120;
  const slider = !live && !isMobile && measurements.length > 30;
  const layout = vitalsChartLayout(visibleVitals(measurements).length, panelHeight, slider);

  const option = useCallback(
    (theme: ChartTheme) =>
      buildVitalsOption(
        {
          measurements,
          startedAt,
          plannedDurationSeconds: live ? plannedDurationSeconds : null,
          panelHeight,
          slider,
        },
        theme,
      ),
    [measurements, startedAt, plannedDurationSeconds, live, panelHeight, slider],
  );

  return (
    <div style={{ height: layout.height }}>
      <EChart
        option={option}
        notMerge
        className="h-full"
        ariaLabel={`Vital signs over time, ${String(measurements.length)} readings`}
      />
    </div>
  );
}
