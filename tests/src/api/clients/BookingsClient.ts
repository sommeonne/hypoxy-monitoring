import type { BookingSettingsInput, CreateBookingInput } from '@hypoxy/contracts';
import type { ApiResult, Http } from '@api/http';

/** Bookings, free times and the booking settings (`/api/bookings`). */
export class BookingsClient {
  constructor(private readonly http: Http) {}

  /** GET /bookings: own bookings; an administrator gets all of them. */
  list(): Promise<ApiResult> {
    return this.http.get('/bookings');
  }

  /** GET /bookings/slots: the next days of the signed-in patient's doctor. */
  slots(): Promise<ApiResult> {
    return this.http.get('/bookings/slots');
  }

  /** POST /bookings */
  create(input: CreateBookingInput): Promise<ApiResult> {
    return this.http.post('/bookings', input);
  }

  /** PUT /bookings/{id}/cancel */
  cancel(id: string): Promise<ApiResult> {
    return this.http.put(`/bookings/${id}/cancel`);
  }

  /** GET /bookings/settings */
  settings(): Promise<ApiResult> {
    return this.http.get('/bookings/settings');
  }

  /** PUT /bookings/settings. The settings are shared by the whole stack. */
  updateSettings(input: BookingSettingsInput): Promise<ApiResult> {
    return this.http.put('/bookings/settings', input);
  }
}
