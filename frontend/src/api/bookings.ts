import type {
  BookingDto,
  BookingSettingsDto,
  BookingSettingsInput,
  CancelBookingInput,
  CreateBookingInput,
  DaySlotsDto,
  PaymentPageDto,
  ScheduleDto,
  WorkingHoursInput,
} from '@hypoxy/contracts';
import { api } from '@/lib/api-client';

export const bookingsApi = {
  settings: () => api.get<BookingSettingsDto>('/bookings/settings'),
  updateSettings: (input: BookingSettingsInput) =>
    api.put<BookingSettingsDto>('/bookings/settings', input),
  /** The next days of the signed-in patient's own doctor. */
  slots: () => api.get<DaySlotsDto[]>('/bookings/slots'),
  /** Own bookings; an administrator gets all of them. */
  list: () => api.get<BookingDto[]>('/bookings'),
  create: (input: CreateBookingInput) => api.post<BookingDto>('/bookings', input),
  cancel: (id: string, input?: CancelBookingInput) =>
    api.put<BookingDto>(`/bookings/${id}/cancel`, input),
  /** The provider's page where the patient pays for a held booking. */
  paymentPage: (id: string) => api.get<PaymentPageDto>(`/bookings/${id}/payment-page`),
  /** Asks the provider for the result now. */
  refreshPayment: (id: string) => api.post<BookingDto>(`/bookings/${id}/payment/refresh`),
};

export const scheduleApi = {
  get: () => api.get<ScheduleDto>('/schedule'),
  replaceHours: (input: WorkingHoursInput) => api.put<ScheduleDto>('/schedule/hours', input),
  blockDay: (date: string) => api.put<ScheduleDto>(`/schedule/blocked-days/${date}`),
  unblockDay: (date: string) => api.delete<ScheduleDto>(`/schedule/blocked-days/${date}`),
};
