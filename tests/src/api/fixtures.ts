import { test as base } from '@playwright/test';
import type {
  CreateStaffUserInput,
  GroupDto,
  PatientDto,
  PatientInput,
  SpecializationDto,
  UserDto,
} from '@hypoxy/contracts';
import { z } from 'zod';
import { createApi, type Api } from '@api/clients';
import { withClinic, type Clinic } from '@api/clinic';
import type { ApiResult, Identity } from '@api/http';
import { groupsSchema, groupSchema, patientSchema } from '@api/schemas/patients';
import {
  specializationSchema,
  specializationsSchema,
  userSchema,
  usersSchema,
} from '@api/schemas/users';
import { loadTokens, type RoleTokens } from '@api/tokens';
import { groupNumberFor, uniqueSpecializationName } from '@data/catalog';
import { buildPatient } from '@data/patients';
import { buildStaff } from '@data/staff';

/**
 * Registers what a test created, so it is deleted after the test whether it passed or not.
 * The methods that take an `ApiResult` do nothing when the result holds no id, so they are
 * safe to call on a request that is expected to be refused.
 */
export interface Cleanup {
  staff: (created: ApiResult | UserDto) => void;
  patient: (created: ApiResult | PatientDto) => void;
  specialization: (created: ApiResult | SpecializationDto) => void;
  group: (created: ApiResult | GroupDto) => void;
  /** For data made through the UI, where the test never sees the id. */
  staffWithEmail: (email: string) => void;
  specializationNamed: (name: string) => void;
  groupNumbered: (number: number) => void;
}

interface ApiWorkerFixtures {
  /** One access token per role, from the `setup` project. */
  tokens: RoleTokens;
  /** A doctor with two patients of this worker, for tests that book or start sessions. */
  clinic: Clinic;
}

export interface ApiFixtures {
  /** API clients that send as the demo administrator, doctor or patient. */
  adminApi: Api;
  doctorApi: Api;
  patientApi: Api;
  /** API clients that send no token. */
  anonymousApi: Api;
  /** API clients for any other identity: a forged token, extra headers. */
  apiAs: (identity: Identity) => Api;
  cleanup: Cleanup;
  /** Creates a staff member (a doctor unless told otherwise) and deletes it after the test. */
  createStaff: (overrides?: Partial<CreateStaffUserInput>) => Promise<UserDto>;
  /** Creates a patient of the demo doctor and deletes it after the test. */
  createPatient: (overrides?: Partial<PatientInput>) => Promise<PatientDto>;
  /** Creates a specialization and deletes it after the test. */
  createSpecialization: (name?: string) => Promise<SpecializationDto>;
  /** Creates a group with a free number and deletes it after the test. */
  createGroup: () => Promise<GroupDto>;
  /** A group number that no group has now. The group a test makes with it is cleaned up. */
  freeGroupNumber: () => Promise<number>;
}

/** Setup helpers fail with the server's answer, not with a schema error. */
function answered(action: string, result: ApiResult): string {
  return `${action} answered ${result.status} ${result.text}`;
}

function parsed<T>(schema: z.ZodType<T>, action: string, result: ApiResult): T {
  const data = schema.safeParse(result.json);
  if (!data.success) throw new Error(answered(`Setup: ${action}`, result));
  return data.data;
}

/** Loose on purpose: a record the server stored in a broken shape must still be deleted. */
const withId = z.looseObject({ id: z.uuid() });

function idOf(created: ApiResult | { id: string }): string | undefined {
  const candidate = 'status' in created && 'json' in created ? created.json : created;
  const result = withId.safeParse(candidate);
  return result.success ? result.data.id : undefined;
}

const GROUP_NUMBER_TRIES = 20;

export const test = base.extend<ApiFixtures, ApiWorkerFixtures>({
  tokens: [
    async ({}, use) => {
      await use(loadTokens());
    },
    { scope: 'worker' },
  ],

  clinic: [
    async ({ playwright, tokens }, use, workerInfo) => {
      const request = await playwright.request.newContext({
        baseURL: workerInfo.project.use.baseURL,
      });
      await withClinic(request, createApi(request, { token: tokens.admin }), use);
      await request.dispose();
    },
    { scope: 'worker' },
  ],

  adminApi: async ({ request, tokens }, use) => {
    await use(createApi(request, { token: tokens.admin }));
  },
  doctorApi: async ({ request, tokens }, use) => {
    await use(createApi(request, { token: tokens.doctor }));
  },
  patientApi: async ({ request, tokens }, use) => {
    await use(createApi(request, { token: tokens.patient }));
  },
  anonymousApi: async ({ request }, use) => {
    await use(createApi(request));
  },
  apiAs: async ({ request }, use) => {
    await use((identity) => createApi(request, identity));
  },

  cleanup: async ({ adminApi, doctorApi }, use) => {
    const staffIds = new Set<string>();
    const patientIds = new Set<string>();
    const specializationIds = new Set<string>();
    const groupIds = new Set<string>();
    const staffEmails = new Set<string>();
    const specializationNames = new Set<string>();
    const groupNumbers = new Set<number>();
    const add = (ids: Set<string>, created: ApiResult | { id: string }): void => {
      const id = idOf(created);
      if (id) ids.add(id);
    };

    await use({
      staff: (created) => {
        add(staffIds, created);
      },
      patient: (created) => {
        add(patientIds, created);
      },
      specialization: (created) => {
        add(specializationIds, created);
      },
      group: (created) => {
        add(groupIds, created);
      },
      staffWithEmail: (email) => staffEmails.add(email.toLowerCase()),
      specializationNamed: (name) => specializationNames.add(name.toLowerCase()),
      groupNumbered: (number) => groupNumbers.add(number),
    });

    // Find what the UI created. A list that cannot be read is reported with the failures.
    const failures: string[] = [];
    if (staffEmails.size > 0) {
      const list = await adminApi.users.list();
      const users = usersSchema.safeParse(list.json);
      if (!users.success) failures.push(answered('GET /users', list));
      for (const user of users.data ?? []) if (staffEmails.has(user.email)) staffIds.add(user.id);
    }
    if (specializationNames.size > 0) {
      const list = await adminApi.specializations.list();
      const items = specializationsSchema.safeParse(list.json);
      if (!items.success) failures.push(answered('GET /specializations', list));
      for (const item of items.data ?? []) {
        if (specializationNames.has(item.name.toLowerCase())) specializationIds.add(item.id);
      }
    }
    if (groupNumbers.size > 0) {
      const list = await adminApi.groups.list();
      const groups = groupsSchema.safeParse(list.json);
      if (!groups.success) failures.push(answered('GET /groups', list));
      for (const group of groups.data ?? [])
        if (groupNumbers.has(group.number)) groupIds.add(group.id);
    }

    // Patients first: a doctor who still has patients cannot be deleted.
    // Try every record before failing, so one bad delete does not leave the rest behind.
    const removals: [string, Set<string>, (id: string) => Promise<ApiResult>][] = [
      ['/patients', patientIds, (id) => doctorApi.patients.remove(id)],
      ['/users', staffIds, (id) => adminApi.users.remove(id)],
      ['/groups', groupIds, (id) => adminApi.groups.remove(id)],
      ['/specializations', specializationIds, (id) => adminApi.specializations.remove(id)],
    ];
    for (const [path, ids, remove] of removals) {
      for (const id of ids) {
        const removed = await remove(id);
        // 204 = deleted now; 404 = the test already deleted it.
        if (![204, 404].includes(removed.status)) {
          failures.push(answered(`DELETE ${path}/${id}`, removed));
        }
      }
    }
    if (failures.length > 0) throw new Error(`Cleanup failed: ${failures.join('; ')}`);
  },

  createStaff: async ({ adminApi, cleanup }, use) => {
    await use(async (overrides = {}) => {
      const result = await adminApi.users.create(buildStaff(overrides));
      cleanup.staff(result);
      return parsed(userSchema, 'POST /users', result);
    });
  },

  createPatient: async ({ doctorApi, cleanup }, use) => {
    await use(async (overrides = {}) => {
      const result = await doctorApi.patients.create(buildPatient(overrides));
      cleanup.patient(result);
      return parsed(patientSchema, 'POST /patients', result);
    });
  },

  createSpecialization: async ({ adminApi, cleanup }, use) => {
    await use(async (name = uniqueSpecializationName()) => {
      const result = await adminApi.specializations.create({ name });
      cleanup.specialization(result);
      return parsed(specializationSchema, 'POST /specializations', result);
    });
  },

  freeGroupNumber: async ({ adminApi, cleanup }, use, testInfo) => {
    const handedOut = new Set<number>();
    await use(async () => {
      const list = await adminApi.groups.list();
      const taken = new Set(parsed(groupsSchema, 'GET /groups', list).map((group) => group.number));
      for (let attempt = 0; attempt < GROUP_NUMBER_TRIES; attempt++) {
        const number = groupNumberFor(testInfo.parallelIndex);
        if (taken.has(number) || handedOut.has(number)) continue;
        handedOut.add(number);
        cleanup.groupNumbered(number);
        return number;
      }
      throw new Error(`Setup: no free group number after ${GROUP_NUMBER_TRIES} tries`);
    });
  },

  createGroup: async ({ adminApi, cleanup, freeGroupNumber }, use) => {
    await use(async () => {
      const result = await adminApi.groups.create({ number: await freeGroupNumber() });
      cleanup.group(result);
      return parsed(groupSchema, 'POST /groups', result);
    });
  },
});

export { expect } from '@playwright/test';
