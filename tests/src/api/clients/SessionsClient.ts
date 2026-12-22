import type { StartSessionInput } from '@hypoxy/contracts';
import type { ApiResult, Http } from '@api/http';

/** Sessions (`/api/sessions`). */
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

  /** GET /sessions/active: the live sessions of the signed-in doctor. */
  active(): Promise<ApiResult> {
    return this.http.get('/sessions/active');
  }

  /** POST /sessions */
  start(input: StartSessionInput): Promise<ApiResult> {
    return this.http.post('/sessions', input);
  }

  /** PUT /sessions/{id}/end */
  end(id: string): Promise<ApiResult> {
    return this.http.put(`/sessions/${id}/end`);
  }

  /** GET /sessions/{id} */
  get(id: string): Promise<ApiResult> {
    return this.http.get(`/sessions/${id}`);
  }
}
