---
name: api-testing
description: Use when writing or editing API tests, API clients, zod schemas, test data or API fixtures for the Hypoxy Monitor gateway (tests/specs/api, tests/src/api, tests/src/data).
---

# API tests with Playwright `request` (Hypoxy Monitor gateway)

Paths are relative to `tests/`. Five layers, one job each:

| Layer | Where | Holds |
|---|---|---|
| Contracts | `../packages/contracts/src` | The DTO and input types. The single source: never copy one |
| Schemas | `src/api/schemas/` | One zod schema per response shape, tied to its contract type |
| Clients | `src/api/clients/` | One method per endpoint; returns the raw result |
| Fixtures | `src/api/fixtures.ts` | Clients per role, data factories with cleanup |
| Specs | `specs/api/*.spec.ts` | Status → schema → field assertions |

## Workflow

1. **Check the endpoint.** Find it in the reference below. If it is not there, read the
   controller in `../services/<service>/src` (roles are in `@Roles(...)`) and make one real
   call; add the result to the reference. Never guess a field, a role or a status.
2. **Write the zod schema** with `contract<Dto>()` (see Schema rules).
3. **Add the client method** following the client contract.
4. **Get test data from a fixture**, never from another test.
5. **Write the spec in this order:** assert the status → parse the body with the schema
   (success responses only) → assert the fields the test is about.
6. **Classify anything odd** with the oracle and bug policy in `CLAUDE.md`.
7. **Prove it can fail** (break the action or the precondition once, confirm the intended
   assertion fails, restore), then run `npx playwright test specs/api/<file> --project=api`.

## Client contract

```ts
export interface ApiResult { status: number; text: string; json: unknown }
```

- Every client method returns `Promise<ApiResult>`. `json` is the parsed body, or `undefined`
  when the body is empty (204) or is not JSON.
- Clients **never assert and never throw on an error status**, so negative tests use the same
  methods.
- A client is a class that takes the shared `Http` helper (`src/api/http.ts`). `Http` adds
  the `/api` prefix and the `Authorization: Bearer <token>` header. Do not call
  `response.json()`: use `toApiResult`.
- Inputs are typed with the contract input types (`CreateStaffUserInput`, `PatientInput`).
  A negative test still fits them: `Role` includes `service`, a group number can be `0`.
- One identity per `Api` object (`createApi(request, { token, headers })`). Register a new
  client in `src/api/clients/index.ts`.

## Schema rules

- One schema per response shape in `src/api/schemas/`, written as
  `export const groupSchema = contract<GroupDto>()(z.strictObject({ ... }))`. `contract`
  stops the compile when the schema and the contract type differ in either direction, and
  the parsed value has the contract type.
- Use `z.strictObject`, so a field the contract does not have is noticed.
- Add no rule the contract does not state (no `min(1)` on a `string`): that is an assumption.
- Parse in the spec, on success paths only: `const user = userSchema.parse(result.json)`.
- Error bodies: `errorMessage(result.json)` from `src/api/schemas/common.ts`.

## Fixture rules

- `adminApi`, `doctorApi`, `patientApi`: clients of the three demo accounts. `anonymousApi`:
  no token. `apiAs({ token, headers })`: any other identity (a forged token, identity headers).
- `tokens`: one access token per role, read from `.auth/tokens.json`. The `setup` project
  (`specs/auth.setup.ts`) writes it and keeps a token that still works.
- `createStaff(overrides?)`, `createPatient(overrides?)`, `createSpecialization(name?)`,
  `createGroup()`: create valid data and delete it after the test. Use them whenever the test
  is not about the create call itself.
- `clinic`: a doctor with working hours and two patients, each with an `api` and a `token`. One
  per worker, for tests that book or start a session. `clinic.freeSlot()` gives a free time to book
  (it cancels the open bookings of both patients: a patient has one at a time) and
  `clinic.book()` a booking. It signs in three times, so a file that uses it sets
  `test.describe.configure({ mode: 'default' })` and runs in one worker. End a session you start.
- `cleanup.staff(result)`, `.patient`, `.specialization`, `.group`: register the record of a
  create call the spec makes itself, because the test is about that call. They do nothing when
  the result holds no id, so call them on a request that is expected to be refused too.
- `freeGroupNumber()`: a number no group has; the group made with it is deleted after the test.
- Test data comes from a builder in `src/data/` with valid defaults and a unique token, so
  parallel tests never share a value. Demo data comes from `src/data/demo.ts`.

## Example

```ts
test('an email that a staff member already has is refused', async ({ adminApi, cleanup, createStaff }) => {
  const existing = await createStaff();

  const duplicate = await adminApi.users.create(buildStaff({ email: existing.email }));
  cleanup.staff(duplicate); // deletes the account if the server ever accepts the request

  expect(duplicate.status).toBe(409);
  expect(errorMessage(duplicate.json)).toBe(
    `The email ${existing.email} already belongs to another staff member`,
  );
});
```

## Gateway reference

Verified on 2026-12-20 (bookings and starting a session on 2026-12-22) with live calls against the Docker Compose stack. An entry marked
*(code)* is read from the source and was not run: verify it before a test relies on it.
Roles: A = admin, D = doctor, P = patient. "Own" = a doctor's own patients, a patient's own record.

**How the gateway answers**

| Case | Status | Body |
|---|---|---|
| No token, a damaged token, or a token changed after signing | 401 | `{ statusCode: 401, message: "Sign in again: the access token is missing or has expired" }` |
| A role the route does not list | 403 | `{ message: "Your role cannot use this route", error: "Forbidden", statusCode: 403 }` |
| A path no service owns, or a path with an `internal`, `.` or `..` segment (also percent-encoded) | 404 | `{ statusCode: 404, message: "Not found" }` (no `error` field: it comes from the gateway) |
| A record the caller may not see | 404 | `{ message: "<Thing> not found", error: "Not Found", statusCode: 404 }`, the same as a missing record |
| An invalid body, an unknown field, an id that is not a UUID | 400 | `message` is an array of strings |
| A service is restarting *(code)* | 502 | `{ statusCode: 502, message: "The service is unavailable. Try again shortly." }` |
| More than 30 sign-in requests a minute (`/api/auth/*`, not `/api/auth/config`) *(code: `frontend/nginx.conf`)* | 429 | nginx page, not JSON |

Identity headers a client sends are removed by the gateway: they change nothing. Run for
`x-user-id` and `x-user-role`; `x-patient-id` and `x-internal-token` are *(code)*.

**Endpoints**

| Request | Roles | Success | Notes |
|---|---|---|---|
| `GET /auth/config` | public | 200 `AuthConfigDto` | `demoAccounts` equals `DEMO_ACCOUNTS` from the contracts. `registration` is `open` on a demo stack without Google |
| `POST /auth/demo` `{ role }` or `{ email }` | public | 200 `{ accessToken }` | The seeded account of the role, or any account by its email. Both together → 400. An unknown email → 404. `role: "service"` → 400. Rate-limited |
| `POST /auth/exchange` `{ code }` | public | 200 `{ accessToken }` | An unknown code → 401. A valid code needs Google sign-in *(code)* |
| `GET /users/me` | A D P | 200 `UserDto` | |
| `GET /users?role=` | A | 200 `UserDto[]` | Doctors and administrators only; `role=patient` → 400 |
| `POST /users` | A | 201 `UserDto` | A taken email → 409 `The email <email> already belongs to another staff member` (or `a patient` *(code)*). Names up to 60 characters; the staff form has the same limit |
| `PATCH /users/{id}` | A | 200 `UserDto` | Only the fields sent change |
| `DELETE /users/{id}` | A | 204 | Own account → 400 `You cannot delete your own account`. A doctor with patients → 409 *(code)*. A patient account → 404 |
| `GET /users/{id}/profile` | D P | 200 `DoctorProfileDto` | A patient gets only their own doctor; another doctor → 404 |
| `GET /specializations` | A D | 200 `SpecializationDto[]` | Sorted by name *(code)* |
| `POST /specializations` `{ name }` | A | 201 | The same name in another letter case or with spaces around → 409 `Specialization "<name>" already exists`. Spaces only → 400 (was BUG-01, fixed) |
| `DELETE /specializations/{id}` | A | 204 | Doctors keep their accounts; their `specialization` becomes `null` |
| `GET /groups` | A D | 200 `GroupDto[]` | Sorted by number *(code)* |
| `POST /groups` `{ number }` | A | 201 | A whole number from 1 to 999, else 400. A used number → 409 `Group <n> already exists` |
| `DELETE /groups/{id}` | A | 204 | |
| `GET /patients?cardNumber=&groupId=` | A D | 200 `PatientDto[]` | A doctor gets own patients, an administrator all. `cardNumber` matches a part *(code; run with a whole number)* |
| `POST /patients` | D | 201 `PatientDto` | Also creates the patient's sign-in account. Use `createPatient` for set-up |
| `GET /patients/me` | P | 200 `PatientDto` | |
| `GET /patients/{id}` | A D P | 200 `PatientDto` | Not own → 404 `Patient not found` |
| `DELETE /patients/{id}` | A D | 204 | Also removes the sign-in account. A live session → 409. An upcoming booking → 409 `Cancel the upcoming bookings before you delete this patient` |
| `GET /sessions/me` | P | 200 `SessionDto[]` | |
| `GET /sessions/patient/{patientId}` | D P | 200 `SessionDto[]` | Not own → 404 |
| `GET /sessions/{id}` | D P | 200 `SessionDto` | Not own → 404. An administrator → 403 |
| `GET /sessions/active` | D | 200 `SessionDto[]` | The doctor's live sessions; `[]` when there is none |
| `POST /sessions` `{ bookingId, o2Percentage }` | D | 201 `SessionDto` | The booking becomes `used`. Used before → 409 `A session already started from this booking`. A second live session → 409. Not own → 404 `Booking not found`. In demo mode the 15-minute limit is off |
| `PUT /sessions/{id}/end` | D | 200 `SessionDto` | |
| `GET /bookings` | A D P | 200 `BookingDto[]` | Own bookings; an administrator gets all |
| `GET /bookings/slots` | P | 200 `DaySlotsDto[]` | The free times of the patient's doctor, for 14 days |
| `POST /bookings` `{ startsAt, endsAt, priceCents }` | P | 201 `BookingDto` | Another end or price than now → 409 `The price or the length has changed. Check the new details and book again.` Taken → 409 `This time is already taken. Choose another one.` An open booking or a live session of this patient → 409. Not a slot → 422 `The doctor has no slot at this time` |
| `PUT /bookings/{id}/cancel` | A D P | 200 `BookingDto` | Not own → 404. Already closed → 409 |
| `GET /bookings/settings` | A D P | 200 `BookingSettingsDto` | |
| `PUT /bookings/settings` | A | 200 | Shared by the stack: do not change it in a test |
| `GET /schedule`, `PUT /schedule/hours` | D | 200 `ScheduleDto` | |
| `PUT`, `DELETE /schedule/blocked-days/{date}` | D | 200 `ScheduleDto` | A day with bookings → 409 `This day has bookings. Cancel them before you block it.` |

Not verified yet: `/auth/registration/*` (patient self-registration), `PUT /patients/{id}/baseline`,
`PATCH /sessions/{id}/notes`, `/device`, `/analysis`, `/alerts`, `/reports`.

**Facts to rely on**

- Demo accounts and records have fixed ids: `DEMO_USERS`, `DEMO_PATIENTS`, `DEMO_GROUPS`,
  `DEMO_SPECIALIZATION` in the contracts; use them through `src/data/demo.ts`. Seeded session
  `n` has the id `00000000-0000-4000-8000-0000000002<nn>`; session 5 belongs to the second
  demo patient.
- The stack is shared. Other people add sessions and patients to the demo accounts: never
  assert a total count of a list, only that it holds or lacks the record of the test.
- All three demo patients belong to the one demo doctor. For a second doctor use `clinic`.
- Dates are ISO strings; ids are UUIDs.

## Anti-patterns

| Do not | Do instead |
|---|---|
| A hand-written interface for a response | The contract type, and `contract<Dto>()` for the schema |
| `response.json()` on a response that may be empty or an nginx page | `toApiResult` |
| `expect(body).toEqual(wholeObject)` when the test is about two fields | Schema parse + `toMatchObject` on those fields |
| An id shared between tests or stored at module level | A `create*` fixture per test |
| A test that leaves its record behind | A `create*` fixture, or `cleanup.*` right after the call |
| `expect(status).toBeTruthy()` / `toBeLessThan(500)` | The exact status, documented or observed |
| A negative test that sends valid data or the wrong role | Change exactly one thing that makes the request invalid |
| A "forbidden" test with no proof that the record exists | First read it as the role that may (see `roles.spec.ts`) |
| `POST /auth/demo` in a fixture | The `tokens` or the `clinic` fixture |
| Changing or deleting demo data | Create your own record with an `E2E` name |
| Asserting inside a client, or throwing on 4xx/5xx | Return `ApiResult`; assert in the spec |
