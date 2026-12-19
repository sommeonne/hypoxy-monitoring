import type {
  AlertDto,
  MeasurementDto,
  SessionDto,
  StartSessionInput,
  UpdateSessionNotesInput,
} from '@hypoxy/contracts';
import { api, apiBlob } from '@/lib/api-client';

export const sessionsApi = {
  /** The signed-in doctor's live sessions (at most one). */
  active: () => api.get<SessionDto[]>('/sessions/active'),
  get: (id: string) => api.get<SessionDto>(`/sessions/${id}`),
  forPatient: (patientId: string) => api.get<SessionDto[]>(`/sessions/patient/${patientId}`),
  start: (input: StartSessionInput) => api.post<SessionDto>('/sessions', input),
  end: (id: string) => api.put<SessionDto>(`/sessions/${id}/end`),
  updateNotes: (id: string, input: UpdateSessionNotesInput) =>
    api.patch<SessionDto>(`/sessions/${id}/notes`, input),
};

export const measurementsApi = {
  /** Readings of a session, oldest first. */
  forSession: (sessionId: string) => api.get<MeasurementDto[]>(`/device/measurements/${sessionId}`),
};

export const alertsApi = {
  forSession: (sessionId: string) => api.get<AlertDto[]>('/alerts', { sessionId }),
};

export type ReportFormat = 'pdf' | 'excel';

/** The reader's time zone, so report dates match the screen. */
const timeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

export const reportsApi = {
  download: (sessionId: string, format: ReportFormat) =>
    apiBlob(`/reports/session/${sessionId}/${format}`, { query: { tz: timeZone() } }),
  email: (sessionId: string) =>
    api.post<undefined>(`/reports/session/${sessionId}/email`, undefined, {
      query: { tz: timeZone() },
    }),
};
