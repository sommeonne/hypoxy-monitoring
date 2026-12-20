# Known issues

Found by the end-to-end tests. The policy for `BUG` and `DESIGN` is in `CLAUDE.md`. Take the
next free number for a new entry.

## Bugs

### BUG-01: a specialization name of spaces only is accepted and stored as an empty name

- **Source of the expectation:** the Settings page refuses an empty name with the message
  "Enter a name" (`frontend/src/features/admin/settings-page.tsx`), and the API declares the
  name as `@IsNotEmpty()` (`services/user-service/src/specializations/specializations.controller.ts`).
- **Steps:** as an administrator, send `POST /api/specializations` with the body `{ "name": "   " }`.
- **Expected:** `400`, and no specialization is created.
- **Actual:** `201` with `{ "id": "...", "name": "", "createdAt": "..." }`. `GET
  /api/specializations` then lists a specialization with an empty name.
- **Cause:** `IsNotEmpty` runs before the name is trimmed. The service trims it after
  validation. The staff DTO trims first (`@Transform(trim)`); this DTO does not.
- **Test:** `specs/api/catalog.spec.ts`, "a specialization name of spaces only is refused"
  (`test.fail`, tag `@known-bug`).
- **Checked on:** 2026-12-20, local Docker Compose stack.

## Design issues

### DESIGN-01: the staff form allows longer names than the API

- The form accepts a first name and a last name of up to 80 characters
  (`frontend/src/features/admin/staff-schema.ts`). The API accepts up to 60
  (`services/user-service/src/users/dto/user.dto.ts`).
- **Observed:** `POST /api/users` with a first name of 70 characters answers `400` with
  "firstName must be shorter than or equal to 60 characters". In the form, the user gets the
  server message in the alert, not a message next to the field.
- The contracts do not state a limit, so this is not classed as a bug. No test pins it.
- **Checked on:** 2026-12-20, API call. The form side is read from the code, not run.

### DESIGN-02: the patient search matches the digits of any query in phone numbers

- The search on the doctor's Patients page (`frontend/src/features/patients/patient-filter.ts`)
  first looks for the query in the name, the card number and the email. Then it drops every
  character of the query that is not a digit, and looks for the digits that are left (3 or
  more) in the phone numbers.
- **Observed:** the query `E2E-d3dce3e4` (a card number) also listed Iryna Shevchenko: the
  digits `2334` are in her phone number `+380672223344`. In the same way `HX-1002` matches
  every phone number that has `1002` in it.
- The page promises a search "by name, card, email or phone" and says nothing about mixed
  queries, so this is not classed as a bug. A stricter rule: use the phone match only when
  the query has no letters.
- **Test:** `specs/ui/patients.spec.ts`, "a query with letters and digits also matches the
  digits in a phone number" pins the behaviour as observed.
- **Checked on:** 2026-12-20, local Docker Compose stack.

## Gaps in what the tests can check

### GAP-01: "a doctor sees only their own patients" has no end-to-end test

- Demo mode has one doctor. A doctor that a test creates cannot sign in (sign-in is Google or
  the fixed demo accounts), so no test can hold a patient of another doctor.
- What is covered: a patient cannot read another patient's record, sessions or doctor
  (`specs/api/roles.spec.ts`), and the service unit tests cover the doctor rule.
- **Needed in the application:** a second demo doctor with one patient, or a sign-in for any
  account that works only in demo mode.
