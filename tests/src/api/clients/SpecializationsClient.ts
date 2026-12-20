import type { CreateSpecializationInput } from '@hypoxy/contracts';
import type { ApiResult, Http } from '@api/http';

/** Doctor specializations (`/api/specializations`). */
export class SpecializationsClient {
  constructor(private readonly http: Http) {}

  /** GET /specializations */
  list(): Promise<ApiResult> {
    return this.http.get('/specializations');
  }

  /** POST /specializations */
  create(input: CreateSpecializationInput): Promise<ApiResult> {
    return this.http.post('/specializations', input);
  }

  /** DELETE /specializations/{id} */
  remove(id: string): Promise<ApiResult> {
    return this.http.delete(`/specializations/${id}`);
  }
}
