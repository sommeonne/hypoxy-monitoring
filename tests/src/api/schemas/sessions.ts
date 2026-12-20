import { SessionStatus, type MetricStats, type SessionDto } from '@hypoxy/contracts';
import { z } from 'zod';
import { isoDateTime, uuid } from './common';
import { contract } from './contract';

const metricStatsSchema = contract<MetricStats>()(
  z.strictObject({
    avg: z.number().nullable(),
    min: z.number().nullable(),
    max: z.number().nullable(),
  }),
);

export const sessionSchema = contract<SessionDto>()(
  z.strictObject({
    id: uuid,
    patientId: uuid,
    doctorId: uuid,
    status: z.enum(Object.values(SessionStatus)),
    startedAt: isoDateTime,
    endedAt: isoDateTime.nullable(),
    o2Percentage: z.number().nullable(),
    plannedDurationSeconds: z.number().nullable(),
    summary: z
      .strictObject({
        durationSeconds: z.number(),
        totalMeasurements: z.number(),
        alertCount: z.number(),
        spo2: metricStatsSchema,
        heartRate: metricStatsSchema,
        respiratoryRate: metricStatsSchema,
        tidalVolume: metricStatsSchema,
      })
      .nullable(),
    conclusion: z.string().nullable(),
    notes: z.string().nullable(),
    createdAt: isoDateTime,
  }),
);
export const sessionsSchema = z.array(sessionSchema);
