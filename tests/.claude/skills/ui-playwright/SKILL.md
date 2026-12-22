---
name: ui-playwright
description: Use when writing or editing Playwright UI tests, page objects, components or UI fixtures for the Hypoxy Monitor web app (tests/specs/ui, tests/src/ui).
---

# UI tests with Playwright (Hypoxy Monitor)

Paths are relative to `tests/`. Three layers, one job each:

| Layer | Where | Holds |
|---|---|---|
| Page objects and components | `src/ui/pages/` | Locators and user actions |
| Fixtures | `src/ui/fixtures.ts` | Hand page objects, the signed-in role and test data to tests |
| Specs | `specs/ui/*.spec.ts` | The test case: actions and assertions |

UI tests set data up through the API: the UI fixtures extend `src/api/fixtures.ts`, so
`createStaff`, `createPatient`, `createSpecialization`, `createGroup` and `cleanup` are there
(see the `api-testing` skill).

## Workflow

1. **Find the element.** Look it up in the reference below. If it is not there, read the
   component in `../frontend/src` for its role, label and text, or open the page in the
   Playwright MCP browser and take a snapshot. Add what you verify to the reference. Never
   guess a label.
2. **Add or extend the page object** (or component) following the rules below.
3. **Expose it through a fixture** in `src/ui/fixtures.ts`.
4. **Write the spec** following the spec rules.
5. **Prove it can fail.** Break the action or the precondition once (skip the step, act on
   another record), confirm the test fails on the intended assertion, restore. Changing the
   expected value does not count.
6. **Run it:** `npx playwright test specs/ui/<file> --project=ui`.

## Patterns

- **Page object** — one class per page, with a static `path` when the page has a fixed address.
- **Shared component** — a part shown on several pages (`AppShell`, `Toasts`, `ConfirmDialog`).
  A class in `src/ui/pages/components/` whose constructor takes `Page`. A page that shows it
  holds it as a `readonly` field, or a fixture hands it out. No `BasePage`, no inheritance.
- **Repeated component** — a part that repeats (`CatalogList`: one per Settings tab). Its
  constructor takes a root `Locator` and builds its locators inside that root.
- **Rows by a business key** — `row(name)`, `item(label)`: a filter on the visible text or on
  a named button. Never `nth()`.
- **When to extract a component** — only when the part appears on two or more pages or
  repeats. A part used once stays in its page object.
- **Fixtures do the wiring** — specs never call `new`.

## Page object rules

- File `src/ui/pages/<Name>Page.ts`, constructor takes `Page`.
- Locators are `readonly` fields built with `getByRole` or `getByLabel` (an `aria-label` is a
  label). No CSS, no XPath, no `getByText`, `getByPlaceholder` or `getByTitle`: lint refuses
  them. An element with no role and no label needs a `data-testid` in the app: do not add it
  yourself, report it.
- Methods are user actions (`signInAs`, `requestDelete`, `searchFor`). They do not assert.
- The single allowed assertion method is `expectLoaded()`, which checks the page's address
  and its heading. Lint counts it as an assertion, so a spec may end with it.
- `open()` navigates with `page.goto(path)`. Specs never call `page.goto`.

## Spec rules

- Import `test` and `expect` from `@ui/fixtures`, not from `@playwright/test`.
- The title states the expected behaviour: `a staff member is removed after the administrator confirms`.
- Assert with web-first matchers on locators the page object exposes:
  `await expect(staffPage.row(name)).toContainText(email)`. A spec may use `page` only in
  `expect(page).toHaveURL(...)` and `expect(page).toHaveTitle(...)`.
- **Role:** tests start signed out. `test.use({ role: 'admin' })` (or `'doctor'`,
  `'patient'`) starts a file or a `describe` signed in as that demo account: the fixture puts
  the token in the browser's storage before the first page loads. Only `sign-in.spec.ts`
  signs in through the buttons.
- **Another account:** `await signInWith(clinic.patient.token)` before the first page opens, with
  the default `role` (signed out). `clinic` is described in the `api-testing` skill.
- **Data:** create it with a fixture before `open()`. For a record the test makes in the UI,
  register the cleanup first: `cleanup.specializationNamed(name)`, `cleanup.staffWithEmail(email)`;
  `freeGroupNumber()` registers its group itself.
- Expected values come from a source: the record a fixture returned, `src/data/demo.ts`, or
  a value read through the API in the same test. No magic strings for data.
- Never assert a count of a list that other tests or people can change (staff, patients,
  groups, the numbers on tabs). Narrow the list with the search first, or assert one row.
- A known bug is a `test.fail(title, { tag: '@known-bug', annotation: { type: 'issue',
  description: 'BUG-nn' } }, body)` with a `// BUG-nn:` comment and an entry in `KNOWN_ISSUES.md`.

## Example

```ts
// src/ui/pages/StaffPage.ts (excerpt)
row(name: string): Locator {
  return this.rows.filter({ hasText: name });
}

async requestDelete(name: string): Promise<void> {
  await this.openActions(name);
  await this.deleteItem.click();
}

// specs/ui/staff.spec.ts
test.use({ role: 'admin' });

test('a staff member is removed after the administrator confirms', async ({ staffPage, toasts, createStaff }) => {
  const doctor = await createStaff();
  const name = fullName(doctor);
  await staffPage.open();

  await staffPage.requestDelete(name);
  await expect(staffPage.confirmDialog.title).toHaveText(`Remove ${name}?`);
  await staffPage.confirmDialog.confirm('Remove');

  await expect(toasts.withText(`${name} removed`)).toBeVisible();
  await expect(staffPage.row(name)).toHaveCount(0);
});
```

## Application reference

Verified on 2026-12-20 (bookings on 2026-12-22) with the Playwright test runner against the Docker Compose stack
(Desktop Chrome, 1280×720). Source of the texts: `../frontend/src`. An entry marked *(code)*
is read from the source and was not run: verify it before a test relies on it.

**Test ids.** The app has none. Playwright's default attribute is `data-testid`; when the
app gets test ids in another attribute, set `use.testIdAttribute` in `playwright.config.ts`
and `--test-id-attribute` in `.mcp.json`.

**Session.** The access token is in `localStorage` under `hypoxy.accessToken`. Signing out
removes it. The browser tab title is `<Page title> · Hypoxy Monitor`.

**Routes**

| Path | Role | Page (h1) | Page object |
|---|---|---|---|
| `/login` | signed out | no heading; title `Sign in · Hypoxy Monitor` | `LoginPage` |
| `/register` | signed out | patient self-registration *(code)*. Not verified yet | |
| `/` | any | goes to the home page of the role | `AppShell.open()` |
| `/admin/staff` | admin (home) | `Staff` | `StaffPage` |
| `/admin/patients` | admin | `Patients` | `AdminPatientsPage` |
| `/admin/settings`, `/admin/settings/specializations`, `/admin/settings/groups` | admin | `Settings` | `SettingsPage` |
| `/admin/settings/booking` | admin | `Settings` | not covered yet |
| `/admin/bookings` | admin | `Bookings` | not covered yet |
| `/patients` | doctor (home) | `Patients` | `PatientsPage` |
| `/patients/{id}` | doctor | the patient's full name | `PatientDetailPage` |
| `/schedule` | doctor | `Schedule` | `SchedulePage` |
| `/sessions/{id}` | doctor | not covered yet | |
| `/me` | patient (home) | `Good morning\|afternoon\|evening, <first name>` | `CabinetPage` |
| `/me/bookings` | patient | `My bookings` | `MyBookingsPage` |
| `/me/bookings/new` | patient | `Book a session` | `BookPage` |
| `/me/sessions` | patient | `My sessions` | `CabinetPage` |
| `/me/profile` | patient | `Profile and doctor` | `CabinetPage` |
| `/me/sessions/{id}` | patient | not covered yet | |
| any other path | signed in | `This page flatlined`; link `Back to the home page` | `NotFoundPage` |

- A signed-out visitor is sent to `/login`; after sign-in they get the page they asked for.
- A page of another role sends the user to their own home page.
- `/admin/settings` keeps its address and shows the first tab. An unknown section goes to
  `/admin/settings/specializations`. Choosing a tab changes the address.

**Sign-in page.** One `button` per demo account inside `main` › `listitem`. Its text is
`<name><role label><description>`: `Alex Morgan` / `Administrator`, `Dr. Olena Kovalenko` /
`Doctor`, `Taras Melnyk` / `Patient`. The Google link shows only when Google is set up *(code)*.

**App shell (every page after sign-in)**

- Sidebar links (`link`, exact name → `href`): admin `Staff` → `/admin/staff`, `Patients` →
  `/admin/patients`, `Bookings` → `/admin/bookings`, `Settings` → `/admin/settings`; doctor
  `Patients` → `/patients`, `Schedule` → `/schedule`; patient `Overview` → `/me`,
  `My bookings` → `/me/bookings`, `My sessions` → `/me/sessions`, `Profile and doctor` → `/me/profile`.
- `button` `Account menu` opens a `menu` with the name, the email and the role label
  (`Administrator`, `Doctor`, `Patient`) and the `menuitem` `Sign out` (a patient also has
  `My profile` *(code)*).
- Toasts have the role `status`. They hide after a few seconds: assert them right after the action.
- Confirmation dialogs have the role `alertdialog`, a `heading` and two buttons: `Cancel`
  and the confirming one.

**Staff (`/admin/staff`)**

- `button` `Add staff member`; search field with the label `Search staff`; `table` `Staff`
  with the columns Name (with the email), Role, Specialization, Added; filter tabs `All <n>`,
  `Doctors <n>`, `Admins <n>` *(code)*.
- Each row has a `button` `Actions for <full name>` that opens a `menu` with `Edit` and `Delete`.
  `Delete` is disabled for the administrator's own row.
- Add form: `dialog` `Add staff member` with the fields `First name`, `Last name`, `Email`,
  the selects `Role` (default `Doctor`) and `Specialization` *(code)*, and the buttons `Cancel`
  *(code)* and `Add`. A server refusal shows in an `alert` inside the dialog.
- Texts: toast `<full name> can now sign in`; dialog title `Remove <full name>?` with the
  button `Remove`; toast `<full name> removed`; error `The email <email> already belongs to
  another staff member`.

**Settings (`/admin/settings/...`)**

- Tabs (`tab`): `Specializations <n>`, `Patient groups <n>`, `Booking`. Each has a `tabpanel` with the
  same name. Only the chosen panel is in the page.
- Specializations panel: field `New specialization`, `button` `Add specialization`, one
  `listitem` per item with a `button` `Delete <name>`.
- Groups panel: field `New group`, `button` `Add group`, items `Group <n>` with a `button`
  `Delete Group <n>`.
- A validation message is the accessible description of the field: `Enter a name`,
  `Use at most 80 characters` *(code)*, `This specialization already exists` (letter case ignored),
  `Enter a whole number from 1 to 999`, `This group already exists`.
- Texts: toasts `Specialization added`, `Specialization deleted`, `Group added`,
  `Group deleted`; dialog title `Delete <label>?` with the button `Delete`.

**Patients of the clinic (`/admin/patients`)**

- Search field `Search patients`; `table` `Patients` with the columns Patient (with the
  email), Card, Doctor (the doctor's full name), Age.
- Row `button` `Actions for <full name>` → `menuitem` `Delete` → dialog `Delete <full name>?`
  with the button `Delete patient` → toast `<full name> deleted`.

**Patients of the doctor (`/patients`, `/patients/{id}`)**

- List: search field `Search patients` (name, card, email or phone; it is kept in `?q=` *(code)*);
  `table` `Patients`; a click on a row opens `/patients/{id}`.
- Detail: h1 = full name. The profile card is a list of `term` / `definition` pairs in this
  order: Card number, Group (`Group <n>` or `No group`), Date of birth, Gender, Height
  (`<n> cm`), Weight, Phone, Email, Address, then the baseline vitals. `table` `Sessions`.
- A patient that does not exist (or, *(code)*, belongs to another doctor): an `alert` with
  `Could not load the patient` and `Patient not found`.
- **Do not test yet:** the buttons `Add patient`, `Edit`, `Add baseline vitals` and
  `Start session` on this page, and their dialogs.

**Bookings** (times are in the clinic's time zone, `Tue 29 Dec, 10:00`: use `src/data/clinic-time.ts`)

- `/me/bookings/new`: `group` `Days` with one `button` per day (`<day> <n> free`, `Full` or
  `Day off`); `group` `Times on <day>` with one `button` per time (a taken one is disabled and
  is named `<time>, taken`); `region` `Your booking`; `button` `Book this time`. A refusal shows
  in an `alert`.
- With an open booking `/me/bookings/new` shows `You already have a booking` in place of the times,
  and `/me/bookings` has no link `Book a session`.
- `/me/bookings`: tables `Upcoming` and `Past`. `button` `Cancel <time>` → dialog `Cancel this
  booking?` with the buttons `Keep it` and `Cancel booking` → toast `Booking cancelled`.
- `/schedule`: table `Upcoming bookings` with `Start session` → `dialog` `Start a session`; one
  `checkbox` per weekday with the fields `<weekday> from` and `<weekday> to`; `button` `Save
  hours` → toast `Working hours saved`; field `Day to block` and `button` `Block day` *(code)*.

**Patient cabinet (`/me...`)**

- Profile: the card `Your card` has the same `definition` list as the doctor's view. The
  doctor card has a `link` `Write` with `href="mailto:<doctor email>"`.
- Sessions: `table` `Sessions`, one row per session of the patient.

**Not reachable with a role or a label (a test id is needed)** *(code)*

- The sidebar as a whole (to list all its links at once).
- The doctor's name and specialization on the patient's doctor card (plain paragraphs).
- The stat cards on the patient overview.
- The sign-in card title `Sign in`.

## Anti-patterns

| Do not | Do instead |
|---|---|
| `page.waitForTimeout(...)` or any sleep | A web-first assertion on the element you are waiting for |
| `nth(2)` to pick a row | `row(name)` / `item(label)` |
| A locator, `page.goto` or `request` in a spec | A page object method, a fixture, an API client |
| `getByText('Saved')` in a page object | `getByRole('status')`, `getByRole('alert')`, a heading, a label |
| Signing in through the buttons in every test | `test.use({ role })` |
| A test that needs another test to run first | Set the state up in the test or a fixture |
| `expect(staffPage.rows).toHaveCount(3)` on the whole list | Search first, or assert the one row |
| Data made in the UI with no cleanup registered | `cleanup.*Named(...)` before the action |
| Changing the demo accounts or records | Create your own record with an `E2E` name |
| `test.only`, `test.skip` left in | Remove before finishing (`forbidOnly` fails CI) |
| A label that is not in the reference | Verify it in the source or the MCP browser and add it |
| Weakening an assertion because the app misbehaves | Follow the bug policy in `CLAUDE.md` |
