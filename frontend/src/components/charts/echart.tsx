import { init, type EChartsType } from 'echarts/core';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { readChartTheme, type ChartTheme } from './chart-theme';
import './echarts-setup';
import type { ChartOption } from './echarts-setup';

interface EChartProps {
  /** Builds the option from the current theme, so the chart follows light and dark mode. */
  option: (theme: ChartTheme) => ChartOption;
  className?: string;
  /** Accessible summary of what the chart shows. */
  ariaLabel: string;
  /** Replace the option instead of merging it (use when series can disappear). */
  notMerge?: boolean;
}

/** Hook that re-reads the chart theme when the `dark` class on <html> changes. */
function useChartTheme(): ChartTheme {
  const [theme, setTheme] = useState(readChartTheme);
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setTheme(readChartTheme());
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => {
      observer.disconnect();
    };
  }, []);
  return theme;
}

/** A thin React wrapper around a tree-shaken ECharts instance. */
export function EChart({ option, className, ariaLabel, notMerge = false }: EChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<EChartsType | null>(null);
  const theme = useChartTheme();

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const chart = init(container, null, { renderer: 'canvas' });
    chartRef.current = chart;
    const observer = new ResizeObserver(() => {
      chart.resize();
    });
    observer.observe(container);
    return () => {
      observer.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    chartRef.current?.setOption(option(theme), { notMerge, lazyUpdate: true });
  }, [option, theme, notMerge]);

  return (
    <div ref={containerRef} role="img" aria-label={ariaLabel} className={cn('w-full', className)} />
  );
}
