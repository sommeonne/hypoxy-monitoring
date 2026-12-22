import type { WorkingHoursInput } from '@hypoxy/contracts';
import type { ApiResult, Http } from '@api/http';

/** The signed-in doctor's working hours and blocked days (`/api/schedule`). */
export class ScheduleClient {
  constructor(private readonly http: Http) {}

  /** GET /schedule */
  get(): Promise<ApiResult> {
    return this.http.get('/schedule');
  }

  /** PUT /schedule/hours: replaces all working days. */
  replaceHours(input: WorkingHoursInput): Promise<ApiResult> {
    return this.http.put('/schedule/hours', input);
  }

  /** PUT /schedule/blocked-days/{date} */
  blockDay(date: string): Promise<ApiResult> {
    return this.http.put(`/schedule/blocked-days/${date}`);
  }

  /** DELETE /schedule/blocked-days/{date} */
  unblockDay(date: string): Promise<ApiResult> {
    return this.http.delete(`/schedule/blocked-days/${date}`);
  }
}
