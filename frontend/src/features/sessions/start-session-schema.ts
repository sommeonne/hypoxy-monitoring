import { MAX_PLANNED_DURATION_SECONDS, O2_SETTING_RANGE } from '@hypoxy/contracts';
import { z } from 'zod';

const MAX_MINUTES = MAX_PLANNED_DURATION_SECONDS / 60;

export const startSessionSchema = z.object({
  o2Percentage: z
    .string()
    .trim()
    .min(1, 'Enter the O₂ concentration')
    .transform(Number)
    .pipe(
      z
        .number('Enter the O₂ concentration as a number')
        .min(O2_SETTING_RANGE.min, `Use at least ${String(O2_SETTING_RANGE.min)} %`)
        .max(O2_SETTING_RANGE.max, `Use at most ${String(O2_SETTING_RANGE.max)} %`),
    ),
  plannedMinutes: z
    .string()
    .trim()
    .transform((value) => (value === '' || value === '0' ? null : Number(value)))
    .pipe(
      z
        .number('Enter the length in minutes')
        .int('Use whole minutes')
        .min(1, 'Use at least 1 minute')
        .max(MAX_MINUTES, `Use at most ${String(MAX_MINUTES)} minutes`)
        .nullable(),
    ),
});

export type StartSessionValues = z.input<typeof startSessionSchema>;
export type StartSessionOutput = z.output<typeof startSessionSchema>;
