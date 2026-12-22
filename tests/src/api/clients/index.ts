import type { APIRequestContext } from '@playwright/test';
import { Http, type Identity } from '@api/http';
import { AuthClient } from './AuthClient';
import { BookingsClient } from './BookingsClient';
import { GatewayClient } from './GatewayClient';
import { GroupsClient } from './GroupsClient';
import { PatientsClient } from './PatientsClient';
import { ScheduleClient } from './ScheduleClient';
import { SessionsClient } from './SessionsClient';
import { SpecializationsClient } from './SpecializationsClient';
import { UsersClient } from './UsersClient';

/** Every API client, all sending as the same identity. */
export interface Api {
  auth: AuthClient;
  users: UsersClient;
  specializations: SpecializationsClient;
  groups: GroupsClient;
  patients: PatientsClient;
  bookings: BookingsClient;
  schedule: ScheduleClient;
  sessions: SessionsClient;
  gateway: GatewayClient;
}

export function createApi(request: APIRequestContext, identity: Identity = {}): Api {
  const http = new Http(request, identity);
  return {
    auth: new AuthClient(http),
    users: new UsersClient(http),
    specializations: new SpecializationsClient(http),
    groups: new GroupsClient(http),
    patients: new PatientsClient(http),
    bookings: new BookingsClient(http),
    schedule: new ScheduleClient(http),
    sessions: new SessionsClient(http),
    gateway: new GatewayClient(http),
  };
}
