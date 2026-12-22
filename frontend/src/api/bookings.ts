import type {
  BookingDto,
  BookingSettingsDto,
  BookingSettingsInput,
  CreateBookingInput,
  DaySlotsDto,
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
  cancel: (id: string) => api.put<BookingDto>(`/bookings/${id}/cancel`),
};

export const scheduleApi = {
  get: () => api.get<ScheduleDto>('/schedule'),
  replaceHours: (input: WorkingHoursInput) => api.put<ScheduleDto>('/schedule/hours', input),
  blockDay: (date: string) => api.put<ScheduleDto>(`/schedule/blocked-days/${date}`),
  unblockDay: (date: string) => api.delete<ScheduleDto>(`/schedule/blocked-days/${date}`),
};
