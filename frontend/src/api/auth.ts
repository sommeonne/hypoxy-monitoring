import type {
  AuthConfigDto,
  DemoLoginInput,
  DoctorOptionDto,
  ExchangeCodeInput,
  ReadRegistrationTicketInput,
  RegisterPatientInput,
  RegistrationTicketDto,
  TokenResponse,
} from '@hypoxy/contracts';
import { API_BASE_URL, api } from '@/lib/api-client';

export const authApi = {
  config: () => api.get<AuthConfigDto>('/auth/config'),
  exchangeCode: (input: ExchangeCodeInput) =>
    api.post<TokenResponse>('/auth/exchange', input, { anonymous: true }),
  demoLogin: (input: DemoLoginInput) =>
    api.post<TokenResponse>('/auth/demo', input, { anonymous: true }),
  registrationDoctors: () => api.get<DoctorOptionDto[]>('/auth/registration/doctors'),
  readRegistrationTicket: (input: ReadRegistrationTicketInput) =>
    api.post<RegistrationTicketDto>('/auth/registration/ticket', input, { anonymous: true }),
  register: (input: RegisterPatientInput) =>
    api.post<TokenResponse>('/auth/register', input, { anonymous: true }),
  /** Full-page navigation: Google sends the browser back to `/auth/callback?code=…`. */
  googleSignInUrl: `${API_BASE_URL}/auth/google`,
};
