/** Colors for charts, read from the design tokens so charts follow light and dark mode. */
export interface ChartTheme {
  series: [string, string, string, string, string];
  text: string;
  mutedText: string;
  grid: string;
  axis: string;
  critical: string;
  criticalArea: string;
  surface: string;
  fontFamily: string;
}

export const FALLBACK_CHART_THEME: ChartTheme = {
  series: ['#006a66', '#226bbe', '#2f9d83', '#d0a135', '#a7255f'],
  text: '#1b1c1c',
  mutedText: '#6b7280',
  grid: '#e5e7eb',
  axis: '#d1d5db',
  critical: '#a70037',
  criticalArea: 'rgba(167, 0, 55, 0.08)',
  surface: '#ffffff',
  fontFamily: '"Open Sans Variable", "Open Sans", system-ui, sans-serif',
};

function cssVar(styles: CSSStyleDeclaration, name: string, fallback: string): string {
  const value = styles.getPropertyValue(name).trim();
  return value || fallback;
}

/** Makes a translucent version of a hex color; returns other formats unchanged. */
export function withAlpha(color: string, alpha: number): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!hex?.[1]) return color;
  const value = Number.parseInt(hex[1], 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${String(r)}, ${String(g)}, ${String(b)}, ${String(alpha)})`;
}

export function readChartTheme(element: Element = document.documentElement): ChartTheme {
  const styles = getComputedStyle(element);
  const f = FALLBACK_CHART_THEME;
  const critical = cssVar(styles, '--destructive', f.critical);
  return {
    series: [
      cssVar(styles, '--chart-1', f.series[0]),
      cssVar(styles, '--chart-2', f.series[1]),
      cssVar(styles, '--chart-3', f.series[2]),
      cssVar(styles, '--chart-4', f.series[3]),
      cssVar(styles, '--chart-5', f.series[4]),
    ],
    text: cssVar(styles, '--foreground', f.text),
    mutedText: cssVar(styles, '--muted-foreground', f.mutedText),
    grid: cssVar(styles, '--border-light', f.grid),
    axis: cssVar(styles, '--border', f.axis),
    critical,
    criticalArea: withAlpha(critical, 0.09),
    surface: cssVar(styles, '--popover', f.surface),
    fontFamily: f.fontFamily,
  };
}
