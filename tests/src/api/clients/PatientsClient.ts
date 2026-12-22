import type { PatientFilters, PatientInput } from '@hypoxy/contracts';
import type { ApiResult, Http } from '@api/http';

/** Patient records (`/api/patients`). */
export class PatientsClient {
  constructor(private readonly http: Http) {}

  /** GET /patients: a doctor gets their own patients, an administrator all of them. */
  list(filters: PatientFilters = {}): Promise<ApiResult> {
    return this.http.get('/patients', { ...filters });
  }

  /** GET /patients/me: the record of the signed-in patient. */
  me(): Promise<ApiResult> {
    return this.http.get('/patients/me');
  }

  /** GET /patients/{id} */
  get(id: string): Promise<ApiResult> {
    return this.http.get(`/patients/${id}`);
  }

  /** POST /patients: also creates the patient's sign-in account. */
  create(input: PatientInput): Promise<ApiResult> {
    return this.http.post('/patients', input);
  }

  /** DELETE /patients/{id}: also removes the patient's sign-in account. */
  remove(id: string): Promise<ApiResult> {
    return this.http.delete(`/patients/${id}`);
  }
}
