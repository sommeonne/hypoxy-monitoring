import type { CreateStaffUserInput, StaffRole, UpdateStaffUserInput } from '@hypoxy/contracts';
import type { ApiResult, Http } from '@api/http';

/** Accounts (`/api/users`). Staff management is for administrators. */
export class UsersClient {
  constructor(private readonly http: Http) {}

  /** GET /users/me: the signed-in account. */
  me(): Promise<ApiResult> {
    return this.http.get('/users/me');
  }

  /** GET /users: doctors and administrators, optionally one role. */
  list(role?: StaffRole): Promise<ApiResult> {
    return this.http.get('/users', role ? { role } : undefined);
  }

  /** POST /users */
  create(input: CreateStaffUserInput): Promise<ApiResult> {
    return this.http.post('/users', input);
  }

  /** PATCH /users/{id} */
  update(id: string, input: UpdateStaffUserInput): Promise<ApiResult> {
    return this.http.patch(`/users/${id}`, input);
  }

  /** DELETE /users/{id} */
  remove(id: string): Promise<ApiResult> {
    return this.http.delete(`/users/${id}`);
  }

  /** GET /users/{id}/profile: what a patient or a doctor sees about a doctor. */
  doctorProfile(id: string): Promise<ApiResult> {
    return this.http.get(`/users/${id}/profile`);
  }
}
