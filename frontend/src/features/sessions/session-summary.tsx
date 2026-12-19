import { VITALS, type MetricStats, type SessionSummary } from '@hypoxy/contracts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDurationLong, formatNumber } from '@/lib/format';

const ROWS = [
  { key: 'spo2', stats: (s: SessionSummary) => s.spo2 },
  { key: 'heartRate', stats: (s: SessionSummary) => s.heartRate },
  { key: 'respiratoryRate', stats: (s: SessionSummary) => s.respiratoryRate },
  { key: 'tidalVolume', stats: (s: SessionSummary) => s.tidalVolume },
] as const;

function hasData(stats: MetricStats): boolean {
  return stats.avg != null || stats.min != null || stats.max != null;
}

export function SessionSummaryCard({ summary }: { summary: SessionSummary }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Summary</CardTitle>
        <CardDescription>
          {formatDurationLong(summary.durationSeconds)} · {summary.totalMeasurements} readings ·{' '}
          {summary.alertCount === 0
            ? 'no critical alerts'
            : `${String(summary.alertCount)} critical alerts`}
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-muted-foreground border-b border-border-light text-left text-[11px]">
              <th scope="col" className="py-2 pr-4 font-semibold">
                Vital
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-semibold">
                Average
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-semibold">
                Lowest
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Highest
              </th>
            </tr>
          </thead>
          <tbody>
            {ROWS.filter((row) => hasData(row.stats(summary))).map((row) => {
              const definition = VITALS[row.key];
              const stats = row.stats(summary);
              return (
                <tr key={row.key} className="border-b border-border-light last:border-0">
                  <th scope="row" className="py-2.5 pr-4 text-left font-semibold">
                    {definition.label}{' '}
                    <span className="text-muted-foreground font-normal">{definition.unit}</span>
                  </th>
                  <td className="py-2.5 pr-4 text-right tabular-nums">
                    {formatNumber(stats.avg, definition.decimals)}
                  </td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">
                    {formatNumber(stats.min, definition.decimals)}
                  </td>
                  <td className="py-2.5 text-right tabular-nums">
                    {formatNumber(stats.max, definition.decimals)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
