import type {
  CreateSpecializationInput,
  CreateStaffUserInput,
  DoctorProfileDto,
  SpecializationDto,
  StaffRole,
  UpdateStaffUserInput,
  UserDto,
} from '@hypoxy/contracts';
import { api } from '@/lib/api-client';

export const usersApi = {
  me: () => api.get<UserDto>('/users/me'),
  listStaff: (role?: StaffRole) => api.get<UserDto[]>('/users', { role }),
  create: (input: CreateStaffUserInput) => api.post<UserDto>('/users', input),
  update: (id: string, input: UpdateStaffUserInput) => api.patch<UserDto>(`/users/${id}`, input),
  remove: (id: string) => api.delete(`/users/${id}`),
  doctorProfile: (doctorId: string) => api.get<DoctorProfileDto>(`/users/${doctorId}/profile`),
};

export const specializationsApi = {
  list: () => api.get<SpecializationDto[]>('/specializations'),
  create: (input: CreateSpecializationInput) =>
    api.post<SpecializationDto>('/specializations', input),
  remove: (id: string) => api.delete(`/specializations/${id}`),
};
