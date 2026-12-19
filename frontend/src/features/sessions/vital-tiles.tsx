import { VITALS, evaluateVitals, type MeasurementDto, type VitalKey } from '@hypoxy/contracts';
import { Card } from '@/components/ui/card';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const TILE_VITALS = [
  'spo2',
  'heartRate',
  'respiratoryRate',
  'tidalVolume',
  'o2Percentage',
] as const satisfies readonly VitalKey[];

function limitsText(key: VitalKey): string | null {
  const critical = VITALS[key].critical;
  if (!critical) return null;
  const parts: string[] = [];
  if (critical.below !== undefined) parts.push(`below ${String(critical.below)}`);
  if (critical.above !== undefined) parts.push(`above ${String(critical.above)}`);
  return `Critical ${parts.join(' or ')}`;
}

/** The newest reading of each vital. A critical value turns its tile red, and pulses while live. */
export function VitalTiles({
  latest,
  first,
  live = false,
  className,
}: {
  latest: MeasurementDto | null;
  first: MeasurementDto | null;
  live?: boolean;
  className?: string;
}) {
  const critical = new Set(latest ? evaluateVitals(latest).map((anomaly) => anomaly.key) : []);
  const hasTidalVolume = latest?.tidalVolume != null;

  return (
    <div
      className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5', className)}
      aria-live="polite"
    >
      {TILE_VITALS.filter((key) => key !== 'tidalVolume' || hasTidalVolume || !latest).map(
        (key) => {
          const definition = VITALS[key];
          const value = latest?.[key] ?? null;
          const start = first?.[key] ?? null;
          const isCritical = critical.has(key);
          const delta = value != null && start != null && first !== latest ? value - start : null;
          return (
            <Card
              key={key}
              size="sm"
              data-critical={isCritical || undefined}
              className={cn(
                'gap-1 px-3 transition-colors',
                isCritical && 'bg-destructive-container/60 ring-destructive/60',
                isCritical && live && 'motion-safe:animate-pulse',
              )}
              title={limitsText(key) ?? undefined}
            >
              <div className="text-muted-foreground flex items-center justify-between text-[11px] font-semibold">
                <span>{definition.label}</span>
                {isCritical ? <span className="text-destructive">Critical</span> : null}
              </div>
              <div className="flex items-baseline gap-1">
                <span
                  className={cn(
                    'font-brand text-2xl leading-8 font-bold tabular-nums',
                    isCritical && 'text-destructive',
                  )}
                >
                  {formatNumber(value, definition.decimals)}
                </span>
                <span className="text-muted-foreground text-xs">{definition.unit}</span>
              </div>
              <div className="text-muted-foreground text-[11px] tabular-nums">
                {delta == null
                  ? (limitsText(key) ?? 'Set on the device')
                  : `${delta >= 0 ? '+' : '−'}${formatNumber(Math.abs(delta), definition.decimals)} since start`}
              </div>
            </Card>
          );
        },
      )}
    </div>
  );
}
