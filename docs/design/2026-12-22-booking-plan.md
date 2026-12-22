# Booking (phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A patient books a slot with their doctor, and a session starts only from a booking.

**Architecture:** A `scheduling` module in session-service owns working hours, settings and bookings. Slots are computed. PostgreSQL refuses overlapping bookings. Payments come in phase 2, with a plan of their own; until then a booking is confirmed at once.

**Tech Stack:** NestJS 11, TypeORM 0.3, PostgreSQL 17, React 19, TanStack Query, Zod, Playwright.

**Spec:** `docs/design/2026-12-22-booking-and-payments.md`

## Global Constraints

- Slot length 30, 45, 60 or 90 minutes, default 60. Price 100 to 100000 cents, default 4000, EUR.
- Bookable from 1 hour to 14 days ahead. Refund limit: 24 hours or more before the slot.
- Start window: from 15 minutes before the slot until its end. Demo mode lifts only the "15 minutes before" limit.
- Time zone from `CLINIC_TIME_ZONE`, default `Europe/Kyiv`. No new date library: use `Intl`.
- Shapes live in `@hypoxy/contracts` only. No `any`. Every route has `@Roles` and a test for a refused role.
- Somebody else's record answers 404. `npm run check` passes on every commit. No employer names.

## Review Focus

- A daylight-saving day must not give duplicate, overlapping or missing slots (Task 2).
- The slot length changes from 60 to 45 while bookings exist: an overlapping slot shows as taken (Task 2) and is refused (Task 4).
- Two patients press "Book" at the same moment: one gets 201, the other 409 with a clear text (Tasks 4, 10).
- A page left open shows an old slot: the answer is 409, and the list reloads (Task 7).
- The doctor presses "Start session" twice: one session, and the booking is used once (Task 5).

## Interfaces used everywhere (Task 1 creates them in `packages/contracts/src/booking.ts`)

```ts
BookingStatus = { Held:'held', Confirmed:'confirmed', Used:'used', Cancelled:'cancelled', Expired:'expired' }
CancelledBy   = { Patient:'patient', Doctor:'doctor', Admin:'admin' }
SLOT_MINUTES  = [30, 45, 60, 90] as const
interface BookingDto { id; patientId; doctorId; startsAt; endsAt; priceCents: number; status: BookingStatus;
  cancelledBy: CancelledBy | null; sessionId: string | null; createdAt }
interface BookingSettingsInput { slotMinutes: SlotMinutes; priceCents: number }
interface BookingSettingsDto extends BookingSettingsInput { timeZone: string; onlinePayment: boolean }
interface WorkingHours { weekday: 1|2|3|4|5|6|7; from: string; to: string }  // 1 = Monday, 'HH:mm'
interface ScheduleDto { hours: WorkingHours[]; blockedDays: string[] }        // 'YYYY-MM-DD', clinic time
interface SlotDto { startsAt; endsAt; available: boolean }
interface DaySlotsDto { date: string; slots: SlotDto[] }                      // no slots = day off
interface CreateBookingInput { startsAt: IsoDateString }
interface StartSessionInput { bookingId: string; o2Percentage; plannedDurationSeconds? }  // patientId goes away
isRefundable(startsAt, cancelledBy, now): boolean
isMissed(booking, now): boolean
startWindow(booking, { demo: boolean }): { from: Date | null; until: Date }   // from is null in demo mode
```

Routes (all in session-service, new gateway prefixes `/api/bookings`, `/api/schedule`):

| Route | Roles | Answer |
|---|---|---|
| `GET /bookings/settings` | all three | `BookingSettingsDto` |
| `PUT /bookings/settings` | admin | `BookingSettingsDto` |
| `GET /bookings/slots` | patient | `DaySlotsDto[]`, 15 calendar days from today, own doctor |
| `POST /bookings` | patient | 201 `BookingDto`, 409 taken, 422 outside the rules |
| `GET /bookings` | all three | own (patient, doctor) or all (admin), newest slot first |
| `PUT /bookings/:id/cancel` | all three | `BookingDto`, 409 when it can no longer be cancelled |
| `GET /schedule`, `PUT /schedule/hours` | doctor | `ScheduleDto` |
| `PUT` and `DELETE /schedule/blocked-days/:date` | doctor | `ScheduleDto`, 409 when the day has bookings |
| `GET /internal/patients/:id/upcoming-bookings/count` | service | `CountDto` |

---

### Task 1: Contracts

**Files:** Create `packages/contracts/src/booking.ts`, `booking.spec.ts`. Modify `index.ts`. (`StartSessionInput` changes in Task 5.)

- [ ] Write failing tests: a patient's cancellation is refundable at exactly 24 h and not at 24 h minus 1 ms; the doctor's and the admin's always are; only a `confirmed` booking whose `endsAt` has passed is missed; `startWindow` gives 15 minutes before the slot, and `from: null` in demo mode.
- [ ] Run `npm test -w @hypoxy/contracts`, expect a missing module. Implement. Expect a pass.
- [ ] Commit `feat(contracts): booking types and rules`.

### Task 2: Slots

**Files:** Create `services/session-service/src/scheduling/clinic-time.ts`, `slots.ts` and a spec for each.

**Produces:** `zonedToUtc(date: string, time: string, timeZone: string): Date`, `localDate(at: Date, timeZone: string): string`, `weekdayOf(date: string): Weekday`, and `daySlots(input: { now: Date; timeZone: string; slotMinutes: number; schedule: ScheduleDto; busy: readonly { startsAt: Date; endsAt: Date }[] }): DaySlotsDto[]`.

Convert the start and end of the day's range to UTC, then step by elapsed minutes. A local time that does not exist moves forward.

- [ ] Write failing tests in `Europe/Kyiv`: 09:00 is 07:00Z on 2026-12-29 and 06:00Z on 2027-07-01; hours 09:00–12:30 with 60 minutes give 3 slots; hours 00:00–06:00 give 5 slots on 2027-03-28 and 7 on 2027-10-31, with no overlap; a blocked day and a day without hours give no slots; a slot 59 minutes ahead is unavailable, 60 minutes ahead is available; more than 14 days ahead is unavailable; a 45-minute slot that overlaps a 60-minute booking is unavailable, and one that only touches it is available.
- [ ] Run, expect a failure. Implement. Expect a pass. Commit `feat(session-service): clinic time and slot calculation`.

### Task 3: Settings and schedule

**Files:** Create in `scheduling/`: `booking-settings.entity.ts` (one row, id 1), `working-hours.entity.ts` (unique doctor and weekday), `blocked-day.entity.ts` (unique doctor and date), `schedule.service.ts`, `schedule.controller.ts`, `dto/schedule.dto.ts`, `scheduling.module.ts`, specs. Modify `app.module.ts`, `services/api-gateway/src/proxy/routes.ts` and its spec, `docker-compose.yml`, `.env.example`.

**Produces:** `ScheduleService.settings()`, `updateSettings(input)`, `schedule(doctorId)`, `replaceHours(doctorId, hours)`, `blockDay(doctorId, date)`, `unblockDay(doctorId, date)`.

- [ ] Write failing tests: the defaults are 60 and 4000; the DTO refuses 50 minutes, 99 and 100001 cents, `to` not after `from`, the same weekday twice, `24:00`, and `2027-02-30`; blocking a day with a `held` or `confirmed` booking gives 409; blocking twice is not an error; the gateway routes both prefixes.
- [ ] Run, expect a failure. Implement. Expect a pass. Commit `feat(session-service): working hours, blocked days and booking settings`.

### Task 4: Bookings

**Files:** Create in `scheduling/`: `booking.entity.ts`, `bookings.service.ts`, `bookings.controller.ts`, `dto/booking.dto.ts`, specs. Modify `internal/internal.controller.ts`.

**Produces:** `BookingsService.slots(patient)`, `create(patient, input)`, `list(user)`, `cancel(id, user)`, `countUpcomingForPatient(patientId)`, and `toBookingDto(booking)`.

The entity has every `BookingDto` field and this constraint. Error code `23P01` becomes 409 "This time is already taken. Choose another one."

```ts
@Exclusion('XCL_bookings_doctor_time', `USING gist ("doctorId" WITH =, tstzrange("startsAt", "endsAt") WITH &&) WHERE ("status" IN ('held', 'confirmed', 'used'))`)
```

- [ ] Write failing tests: `create` reads the patient with the patient's own identity (`GET /patients/:id`) and copies the price and end time; a start that is not a slot gives 422; a taken one gives 409; `23P01` gives 409; the patient cannot cancel after the slot starts, the doctor and the admin can until it ends; a `used` or `cancelled` booking gives 409; another patient's or doctor's booking gives 404; the count covers `held` and `confirmed` bookings that have not ended.
- [ ] Run, expect a failure. Implement. Expect a pass.
- [ ] Rebuild the service and check on the real database: the constraint exists, a second overlapping insert fails, and a restart does not change the schema.
- [ ] Commit `feat(session-service): bookings without double booking`.

### Task 5: Start from a booking

**Files:** Modify `packages/contracts/src/sessions.ts`, `sessions.service.ts`, `session.entity.ts` (nullable unique `bookingId`), `dto/session.dto.ts`, their specs, and `patients.service.ts` with its spec.

- [ ] Write failing tests: a start copies patient and doctor from the booking; the booking becomes `used` with the `sessionId` in the same transaction, which locks the booking row; another doctor's booking gives 404; `cancelled` or `used` gives 409; 16 minutes early gives 422, 15 minutes early works, and any time before the slot works in demo mode; after the end gives 422; missing baselines still give 422; deleting a patient with an upcoming booking gives 409 "Cancel the upcoming bookings before you delete this patient".
- [ ] Run, expect a failure. Implement. Expect a pass.
- [ ] Commit together with Task 8 if typecheck of the frontend needs it: `feat: start a session from a booking`.

### Task 6: Demo mode

**Files:** Create `services/session-service/src/demo/demo-schedule.job.ts` and its spec. Modify `demo.module.ts`, and the demo sign-in in `services/user-service/src/auth` with its DTO and spec, and `packages/contracts/src/auth.ts`.

- [ ] Write failing tests: the job runs at start and every hour; it restores hours (every day 08:00–20:00) only when the demo doctor has none; it adds a confirmed booking for the demo patient in the next free slot only when no upcoming one exists; it does nothing outside demo mode; `POST /auth/demo` accepts `{ email }` or `{ role }`, not both; an unknown email gives 404; outside demo mode both are refused as today.
- [ ] Run, expect a failure. Implement. Expect a pass. Commit `feat: demo schedule and demo sign-in by email`.

### Task 7: Patient screens

**Files:** Create `frontend/src/api/bookings.ts`, `lib/clinic-time.ts`, `features/bookings/{queries.ts,book-page.tsx,my-bookings-page.tsx,booking-status-badge.tsx,cancel-booking-dialog.tsx}` and tests. Modify `routes.tsx` (`/me/book`, `/me/bookings`), `nav-config.ts`, `query-keys.ts`, the cabinet overview (next booking).

- [ ] Write failing tests: days and slots show in the clinic time zone with a browser in another zone; taken slots are disabled; the summary shows date, time, length and price; booking opens "My bookings" with a toast; a 409 shows the message and reloads the slots; the page says that no online payment is needed; cancel asks first; a past confirmed booking shows "Missed".
- [ ] Run, expect a failure. Implement. Expect a pass. Check at 1280 and 390 px. Commit `feat(frontend): book a session and see my bookings`.

### Task 8: Doctor screens

**Files:** Create `features/bookings/schedule-page.tsx`, `working-hours-form.tsx`, `blocked-days-card.tsx` and tests. Modify `start-session-dialog.tsx` (new prop `booking: BookingDto`), `patient-detail-page.tsx`, `routes.tsx` (`/schedule`), `nav-config.ts`.

- [ ] Write failing tests: upcoming bookings show patient names with Start session and Cancel; the start sends `bookingId`; the patient page picks the earliest booking that can start now, and otherwise says when the next one starts or that there is none; the baseline step still comes first; hours refuse an end before the start and keep an unsaved-changes guard; a refused day block shows the server's message.
- [ ] Run, expect a failure. Implement. Expect a pass. Check at 1280 and 390 px. Commit `feat(frontend): doctor schedule and start from a booking`.

### Task 9: Administrator screens

**Files:** Create `features/bookings/admin-bookings-page.tsx`, `features/admin/booking-settings-form.tsx` and tests. Modify `settings-page.tsx` (section `booking`), `routes.tsx` (`/admin/bookings`), `nav-config.ts`.

- [ ] Write failing tests: the form shows euros and sends cents (`40.50` to `4050`), and refuses `0.99` and `1000.01`; the list shows patient, doctor, time, price and status; the admin can cancel an upcoming booking and not a used one.
- [ ] Run, expect a failure. Implement. Expect a pass. Commit `feat(frontend): booking settings and list for the administrator`.

### Task 10: End-to-end tests and documents

**Files:** Create `tests/src/api/clients/BookingsClient.ts`, `ScheduleClient.ts`, `schemas/bookings.ts`, page objects, `specs/api/bookings.spec.ts`, `specs/ui/booking.spec.ts`. Modify fixtures, both skills, `tests/CLAUDE.md`, `tests/KNOWN_ISSUES.md` (GAP-01), `README.md` (roles, quick start, architecture, configuration), `CLAUDE.md`.

Load the `api-testing` and `ui-playwright` skills first. Each worker creates and signs in its own doctor and patients once, because sign-in allows 30 requests a minute.

- [ ] API tests: two patients book one slot at the same time (one 201, one 409); each role is refused where the table says so; one doctor cannot see another's patients or bookings; cancelling frees the slot; a session starts from a booking once; a patient with a booking cannot be deleted.
- [ ] UI tests: book, see it and cancel it; the doctor sets hours, sees the booking and starts the session.
- [ ] Break each test once to prove that it can fail. Run `npm run e2e -- --repeat-each=3`, `npm run check` and `npm run format:check`.
- [ ] Follow the README quick start by hand with the simulator. Commit `test(tests): cover booking` and `docs: booking`.
