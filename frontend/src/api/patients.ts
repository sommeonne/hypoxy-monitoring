import type {
  BaselineVitals,
  CreateGroupInput,
  GroupDto,
  PatientDto,
  PatientFilters,
  PatientInput,
} from '@hypoxy/contracts';
import { api } from '@/lib/api-client';

export const patientsApi = {
  list: (filters: PatientFilters = {}) =>
    api.get<PatientDto[]>('/patients', {
      cardNumber: filters.cardNumber,
      groupId: filters.groupId,
    }),
  get: (id: string) => api.get<PatientDto>(`/patients/${id}`),
  create: (input: PatientInput) => api.post<PatientDto>('/patients', input),
  update: (id: string, input: PatientInput) => api.put<PatientDto>(`/patients/${id}`, input),
  setBaseline: (id: string, input: BaselineVitals) =>
    api.put<PatientDto>(`/patients/${id}/baseline`, input),
  remove: (id: string) => api.delete(`/patients/${id}`),
};

export const groupsApi = {
  list: () => api.get<GroupDto[]>('/groups'),
  create: (input: CreateGroupInput) => api.post<GroupDto>('/groups', input),
  remove: (id: string) => api.delete(`/groups/${id}`),
};
