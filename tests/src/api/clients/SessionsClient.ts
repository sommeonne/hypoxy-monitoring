import type { ApiResult, Http } from '@api/http';

/**
 * Sessions (`/api/sessions`), read only. Starting and ending a session is not covered yet:
 * the start rules are being reworked.
 */
export class SessionsClient {
  constructor(private readonly http: Http) {}

  /** GET /sessions/me: the sessions of the signed-in patient. */
  mine(): Promise<ApiResult> {
    return this.http.get('/sessions/me');
  }

  /** GET /sessions/patient/{patientId} */
  forPatient(patientId: string): Promise<ApiResult> {
    return this.http.get(`/sessions/patient/${patientId}`);
  }

  /** GET /sessions/{id} */
  get(id: string): Promise<ApiResult> {
    return this.http.get(`/sessions/${id}`);
  }
}
