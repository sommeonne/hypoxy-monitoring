import { WEEKDAYS, type WorkingHours, type WorkingHoursInput } from '@hypoxy/contracts';
import { z } from 'zod';

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter a time');

const daySchema = z
  .object({ works: z.boolean(), from: z.string(), to: z.string() })
  .superRefine((day, context) => {
    if (!day.works) return;
    for (const field of ['from', 'to'] as const) {
      if (!clock.safeParse(day[field]).success) {
        context.addIssue({ code: 'custom', path: [field], message: 'Enter a time' });
        return;
      }
    }
    if (day.to <= day.from) {
      context.addIssue({
        code: 'custom',
        path: ['to'],
        message: 'The end must be after the start',
      });
    }
  });

/** One entry per weekday, Monday first. */
export const workingHoursSchema = z.object({ days: z.array(daySchema).length(WEEKDAYS.length) });
export type WorkingHoursValues = z.infer<typeof workingHoursSchema>;

export function toWorkingHoursValues(hours: readonly WorkingHours[]): WorkingHoursValues {
  return {
    days: WEEKDAYS.map((weekday) => {
      const day = hours.find((entry) => entry.weekday === weekday);
      return { works: day !== undefined, from: day?.from ?? '09:00', to: day?.to ?? '17:00' };
    }),
  };
}

export function toWorkingHoursInput({ days }: WorkingHoursValues): WorkingHoursInput {
  return {
    hours: WEEKDAYS.flatMap((weekday, index) => {
      const day = days[index];
      return day?.works ? [{ weekday, from: day.from, to: day.to }] : [];
    }),
  };
}
