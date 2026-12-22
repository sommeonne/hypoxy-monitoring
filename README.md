# Hypoxy Monitor

Real-time monitoring for **interval hypoxic training** sessions. A device streams a patient's
vitals (SpO₂, heart rate, respiratory rate, tidal volume, inhaled O₂) while the doctor watches
live charts, gets critical alerts, and ends the session with an automatic conclusion and a PDF
or Excel report. Patients have their own cabinet with their sessions, results and doctor.

> Portfolio project: event-driven NestJS microservices, a typed contract package shared by the
> backend and the frontend, and a React 19 app with live ECharts.

![Live session: vital tiles, timer and charts with shaded critical zones](docs/screenshots/live-session.png)

| Patient page (doctor)                                         | Patient cabinet                                            |
| ------------------------------------------------------------- | ---------------------------------------------------------- |
| ![Patient page with progress chart](docs/screenshots/doctor-patient.png) | ![Patient cabinet overview](docs/screenshots/patient-cabinet.png) |

| Dark mode                                                     | Phone                                                      |
| ------------------------------------------------------------- | ---------------------------------------------------------- |
| ![Live session in dark mode](docs/screenshots/live-session-dark.png) | <img src="docs/screenshots/mobile-session.png" alt="Live session on a phone" width="260"> |

## Roles

| Role          | What they can do                                                                                                                                                                                                                                                                             |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Administrator | Manage doctors and administrators, see and delete any patient, see and cancel any booking, set the slot length and the price, and manage specializations and patient groups.                                                                                                                                                                                                                          |
| Doctor        | Add and edit their own patients in a four-step form, record baseline vitals (a session needs them), set working hours and blocked days, start a session from a booking, run **one live session at a time**, see live vitals and critical alerts, write notes, end the session, download PDF/Excel reports, and email the report to the patient.                                                                                           |
| Patient       | Sign in to the patient cabinet: book a free time of their doctor or cancel a booking, see their live session (read only), past sessions with charts, alerts, conclusions and the doctor's notes, download their PDF and Excel reports, and see their doctor's contact details. A patient either registers by themselves and chooses a doctor, or gets an account from the email the doctor enters. |

## Quick start

Requirements: Docker with Compose.

```bash
cp .env.example .env        # optional: the defaults start a local demo
docker compose up --build
```

Open <http://localhost> and pick a demo account (admin, doctor or patient). Demo mode
(`DEMO_MODE=true`) seeds three patients, six completed sessions with readings, the doctor's
working hours and an upcoming booking.

A session starts from a booking. Sign in as the doctor, open **Schedule** and press **Start
session** next to a booking. If there is none, sign in as the patient and book a time. A demo
server lets the session start before the booked time. Then start the device simulator in a
second terminal:

```bash
npm install
npm run simulate            # signs in as the demo doctor and streams into the live session
```

About once a minute the simulated patient has a short desaturation dip. At an O₂ setting of
10–12 % this crosses the SpO₂ limit, so you see a critical alert. Set `DIP_EVERY_S=0` to turn
the dips off. The simulator waits out gateway restarts and follows the next session after the
current one ends.

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|HTTPS /api, /socket.io| N[nginx + React app]
  N --> G[API gateway<br/>JWT, proxy, Socket.IO]
  G --> U[user-service]
  G --> P[patient-service]
  G --> S[session-service]
  G --> D[device-service]
  G --> A[analysis-service]
  G --> L[alert-service]
  G --> R[report-service]
  D -- measurements --> X[(Redis pub/sub)]
  X --> A
  A -- critical-alerts stream --> L
  L -- alerts --> X
  S -- sessions --> X
  X --> G
  U & P & S & D & L & R --> PG[(PostgreSQL<br/>one database per service)]
```

**A live reading, end to end**

1. The device posts a reading with the doctor's token. device-service stores it in the doctor's
   live session (found through a Redis key) and publishes it.
2. The gateway relays it to the browsers in that session's room, so the chart updates.
3. analysis-service checks it against the critical limits. A new critical value goes to the
   `critical-alerts` Redis stream, with a 30-second cooldown per session and vital, so a value
   that stays critical does not flood the doctor.
4. alert-service consumes the stream with a consumer group, stores the alert once per reading,
   acknowledges the entry, and publishes it. Failed entries are retried, then dropped after five
   tries.
5. The doctor gets a toast with the reason, anywhere in the app.

When the session ends (by the doctor or when the planned time is up), session-service collects
the statistics, asks analysis-service for the conclusion and announces the update to the doctor
and the patient.

**Booking**

session-service owns the working hours, the bookings and the sessions, so the booking is marked
as used in the same transaction that starts the session. A PostgreSQL exclusion constraint makes
two overlapping bookings of one doctor impossible, also when two patients press the button at the
same moment. A patient has one open booking with a doctor: they can book again when the visit is
completed, cancelled or missed. A doctor can start a session from 15 minutes before the booked time until its end.

The price is shown, but nothing is charged: online payment is the next step. The plan is in
[`docs/design`](docs/design/2026-12-22-booking-and-payments.md).

### Packages

| Path                   | What it holds                                                                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/contracts`   | Shared TypeScript types (DTOs, socket events), the vital limits, conclusion rules and the demo data set. Used by every service and the frontend. |
| `packages/nest-common` | Identity headers, the deny-by-default roles guard, the typed service client, Redis, logging, health and service bootstrap.                      |
| `services/*`           | Eight NestJS 11 services. Each owns its database.                                                                                               |
| `frontend`             | React 19, React Router 7, TanStack Query, Tailwind CSS 4, Base UI components, ECharts 6, React Hook Form with Zod.                             |
| `scripts`              | The device simulator.                                                                                                                           |

### Security model

- Only nginx is published. The services trust identity headers, so every request to a service
  must also carry a shared internal token (`INTERNAL_API_TOKEN`).
- The gateway removes every identity header a client sends, verifies the JWT and sets the
  identity itself. Tokens can never carry the internal `service` role. `/internal` routes are
  not reachable through the gateway.
- Every route declares its roles. A route without a rule is refused.
- Doctors see only their own patients and sessions; patients see only their own data. Other
  records answer 404, so ids cannot be probed.
- Patient names and contact details are encrypted at rest with AES-256-GCM. Older AES-CBC values
  are still readable.
- Google sign-in returns a one-time code, never the JWT, in the redirect URL.
- Patients register with their Google account, so the email is verified: the Google callback
  hands the registration form a short-lived ticket for that email. A demo server without
  Google lets anyone register with any email, and demo mode lets anyone sign in as any account
  by its email. Never put real data on a demo server. Without Google and without demo mode,
  registration is closed.
- nginx rate-limits the sign-in routes.

## Development

Requirements: Node.js 22 (see `.nvmrc`), npm 10 or later, Docker.

```bash
npm install
docker compose up --build -d      # the backend; the gateway is also on 127.0.0.1:3000
npm run dev:frontend              # Vite on http://localhost:5173 with hot reload
```

| Command             | What it does                                     |
| ------------------- | ------------------------------------------------ |
| `npm run check`     | Type check, lint and test the whole repository.  |
| `npm run typecheck` | Strict TypeScript for every package and service. |
| `npm run lint`      | ESLint (typescript-eslint strict, type-checked). |
| `npm test`          | Jest for the services, Vitest for the frontend.  |
| `npm run build`     | Builds every package.                            |
| `npm run simulate`  | Runs the device simulator.                       |
| `npm run e2e`       | Playwright end-to-end tests (needs the stack).   |

### Testing

| Level       | Where                                   | Run                                   |
| ----------- | --------------------------------------- | ------------------------------------- |
| Unit        | Next to the code (`*.spec.ts`, `*.test.tsx`) | `npm test`                       |
| End-to-end  | [`tests/`](tests) (Playwright, UI and API)   | `npm run e2e` against a running stack |

The end-to-end tests sign in as the demo accounts, so the stack must run with `DEMO_MODE=true`
(the default). Each test creates its own data through the API and deletes it; the demo data is
never changed.

```bash
docker compose up --build -d
npx playwright install chromium      # once
npm run e2e                          # everything; e2e:ui and e2e:api run one project
npm run e2e -- specs/ui/staff.spec.ts --project=ui
E2E_BASE_URL=http://localhost:5173 npm run e2e:ui     # another address
```

- UI tests use page objects and locate elements only by role, label or test id. API tests use
  clients typed with `@hypoxy/contracts` and check every response against a Zod schema that is
  tied to the contract type. ESLint enforces the layers.
- The API suite covers the security model above: missing and forged tokens, the `service` role,
  identity headers sent by a client, `/internal` routes, and role and ownership rules.
- [`tests/KNOWN_ISSUES.md`](tests/KNOWN_ISSUES.md) lists the bugs the tests found. A test for
  an open bug keeps the correct assertion and is marked as expected to fail.
- [`tests/CLAUDE.md`](tests/CLAUDE.md) describes the agent set-up for Claude Code: skills with
  the verified facts about the application, agents that explore a test case, write the test,
  break it once to prove it can fail and review it, and lint and type-check hooks.

GitHub Actions runs `npm run check` and the end-to-end tests on every pull request
([`.github/workflows/ci.yml`](.github/workflows/ci.yml)). A pre-commit hook (Husky and
lint-staged) formats and lints the staged files.

The database schema follows the entities (`DB_SYNCHRONIZE=true`), which suits a demo. After
pulling schema changes, reset the volume with `docker compose down -v`.

### Configuration

Working hours and booking times are in `CLINIC_TIME_ZONE` (default `Europe/Kyiv`).

All settings are in [`.env.example`](.env.example). With `NODE_ENV=production`, the services
refuse to start without `JWT_SECRET`, `ENCRYPTION_KEY` and `INTERNAL_API_TOKEN`. Google sign-in
and SMTP are optional: without Google the sign-in page offers only the demo accounts, and without
SMTP the email action explains that email is not set up.
