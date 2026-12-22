import type { CreateGroupInput } from '@hypoxy/contracts';
import type { ApiResult, Http } from '@api/http';

/** Numbered patient groups (`/api/groups`). */
export class GroupsClient {
  constructor(private readonly http: Http) {}

  /** GET /groups */
  list(): Promise<ApiResult> {
    return this.http.get('/groups');
  }

  /** POST /groups */
  create(input: CreateGroupInput): Promise<ApiResult> {
    return this.http.post('/groups', input);
  }

  /** DELETE /groups/{id} */
  remove(id: string): Promise<ApiResult> {
    return this.http.delete(`/groups/${id}`);
  }
}
