/** Vital signs that the device reports with each measurement. */
export const VITAL_KEYS = [
  'spo2',
  'heartRate',
  'respiratoryRate',
  'tidalVolume',
  'o2Percentage',
] as const;
export type VitalKey = (typeof VITAL_KEYS)[number];

export type VitalValues = Partial<Record<VitalKey, number | null>>;

export interface VitalRange {
  /** Values strictly below this are critical. */
  below?: number;
  /** Values strictly above this are critical. */
  above?: number;
}

export interface VitalDefinition {
  key: VitalKey;
  label: string;
  shortLabel: string;
  unit: string;
  /** Range the chart shows when there is no data yet. */
  displayRange: readonly [number, number];
  /** Critical limits. The analysis service raises an alert outside them. */
  critical?: VitalRange;
  decimals: number;
}

export const VITALS: Readonly<Record<VitalKey, VitalDefinition>> = {
  spo2: {
    key: 'spo2',
    label: 'Oxygen saturation',
    shortLabel: 'SpO₂',
    unit: '%',
    displayRange: [70, 100],
    critical: { below: 75 },
    decimals: 1,
  },
  heartRate: {
    key: 'heartRate',
    label: 'Heart rate',
    shortLabel: 'HR',
    unit: 'bpm',
    displayRange: [40, 180],
    critical: { below: 40, above: 150 },
    decimals: 0,
  },
  respiratoryRate: {
    key: 'respiratoryRate',
    label: 'Respiratory rate',
    shortLabel: 'RR',
    unit: '/min',
    displayRange: [8, 40],
    critical: { below: 8, above: 30 },
    decimals: 1,
  },
  tidalVolume: {
    key: 'tidalVolume',
    label: 'Tidal volume',
    shortLabel: 'TV',
    unit: 'mL',
    displayRange: [200, 1000],
    critical: { below: 250, above: 900 },
    decimals: 0,
  },
  o2Percentage: {
    key: 'o2Percentage',
    label: 'Inhaled O₂',
    shortLabel: 'O₂',
    unit: '%',
    displayRange: [8, 22],
    decimals: 1,
  },
};

/** Allowed O₂ concentration for a hypoxic session, in percent. */
export const O2_SETTING_RANGE = { min: 8, max: 22 } as const;

export interface VitalAnomaly {
  key: VitalKey;
  value: number;
  direction: 'below' | 'above';
  limit: number;
  message: string;
}

/** Returns the vitals that are outside their critical limits. */
export function evaluateVitals(values: VitalValues): VitalAnomaly[] {
  const anomalies: VitalAnomaly[] = [];
  for (const key of VITAL_KEYS) {
    const value = values[key];
    const definition = VITALS[key];
    const critical = definition.critical;
    if (value == null || !Number.isFinite(value) || !critical) continue;
    if (critical.below !== undefined && value < critical.below) {
      anomalies.push({
        key,
        value,
        direction: 'below',
        limit: critical.below,
        message: `${definition.label} is critically low: ${formatVital(key, value)}`,
      });
    } else if (critical.above !== undefined && value > critical.above) {
      anomalies.push({
        key,
        value,
        direction: 'above',
        limit: critical.above,
        message: `${definition.label} is critically high: ${formatVital(key, value)}`,
      });
    }
  }
  return anomalies;
}

export function formatVital(key: VitalKey, value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const definition = VITALS[key];
  const unit =
    definition.unit.startsWith('/') || definition.unit === '%'
      ? definition.unit
      : ` ${definition.unit}`;
  return `${value.toFixed(definition.decimals)}${unit}`;
}
