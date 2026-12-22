# Hypoxy Monitor

Real-time monitoring of interval hypoxic training sessions: nine NestJS 11 services behind an
API gateway, Redis pub/sub and streams, PostgreSQL (one database per service), and a React 19
app for administrators, doctors and patients. An npm workspaces monorepo, TypeScript strict.

`README.md` has a short product description. `.env.example` has the configuration.
This file has the rules for changing the code.

## Commands

Node.js 22 (`.nvmrc`), npm 10 or later. Run from the repository root.

```bash
npm ci                               # install; do not use another package manager
npm run check                        # typecheck + lint + unit tests. Run it before you finish
npm run typecheck | lint | test      # the three parts of check
npm run format:check                 # Prettier; `npm run format` fixes
npm test -w @hypoxy/user-service -- users.service   # one workspace, one test file
docker compose up --build -d         # the whole stack on http://localhost (demo mode)
npm run dev:frontend                 # Vite on :5173 against that stack
npm run e2e                          # Playwright against the running stack (not part of check)
                                     # start that stack with PAYMENTS_ENABLED=false
```

`npm run check` does not need Docker. `npm run e2e` does: see `tests/CLAUDE.md`.

## Map

| Path | Holds |
|---|---|
| `packages/contracts` | DTO and input types, socket events, roles, vital limits, conclusion rules, the demo data set. No runtime dependencies |
| `packages/nest-common` | Identity headers, the roles guard, the typed service client, Redis, logging, health, `bootstrap.ts` |
| `services/api-gateway` | The only public service: verifies the JWT, sets the identity headers, proxies, Socket.IO |
| `services/user-service` | Accounts, sign-in (Google, demo), specializations |
| `services/patient-service` | Patients (encrypted personal data), patient groups |
| `services/session-service` | Sessions: start, end, notes, statistics. Working hours, blocked days and bookings (`src/scheduling`) |
| `services/payment-service` | Payments and refunds: the payment page, webhooks, the outbox, recovery of lost events |
| `services/stripe-stub` | A local stand-in for the Stripe API, with a payment page and a control API for tests. Never for production |
| `services/device-service` | Readings from the device |
| `services/analysis-service`, `alert-service`, `report-service` | Critical values and conclusions; alerts; PDF, Excel and email |
| `frontend` | React 19, React Router 7, TanStack Query, Tailwind 4, Base UI, React Hook Form + Zod; `nginx.conf` |
| `tests` | Playwright end-to-end tests (UI and API) and their agent set-up |
| `scripts` | The device simulator |

A service is `controller → service → TypeORM entity`. Services call each other only through
the typed service client and `/internal` routes, or through Redis.

## Security model (do not weaken)

- Only nginx is published. A service trusts the identity headers, so every request to a
  service must carry the shared `INTERNAL_API_TOKEN`.
- The gateway removes identity headers that a client sends, verifies the JWT and sets the
  identity itself. A token never carries the `service` role. `/internal` routes are not
  reachable through the gateway.
- Deny by default: every route declares its roles with `@Roles(...)`. A route without a rule
  is refused. A new route needs its roles and a test for a role that must not pass.
- A doctor sees only their own patients and sessions; a patient sees only their own data.
  Scope every query by the caller. A record of somebody else answers 404, not 403.
- Patient names and contact details are encrypted at rest. Never log them, and never log a
  token or a secret.
- A patient registers with a verified Google email (a short-lived ticket). Registration with
  any email is open only on a demo server without Google.
- Sign-in routes are rate-limited in nginx. Google sign-in puts a one-time code in the
  redirect URL, never the JWT.

## Bookings

- A session starts only from a confirmed booking, and a booking starts one session.
- A patient has one open booking with a doctor. The next one waits until the session has ended,
  or the booking is cancelled or missed.
- The database refuses overlapping bookings (an exclusion constraint). Do not replace it with a
  check in the code.
- Inside a transaction pass its `manager` on. A second connection there empties the pool under load.
- Store UTC. Show and calculate slots in the clinic's time zone (`CLINIC_TIME_ZONE`).

## Payments

- `session-service` decides: whether a payment is accepted, and whether money goes back.
  `payment-service` moves the money. Nobody else calls the provider.
- A booking is `held` until it is paid. The return page and its address prove nothing: only the
  state read from the provider confirms a booking.
- A webhook is a hint. Store the event, answer 200, then read the object from the provider and
  apply it. Events come twice, late, in the wrong order, or not at all.
- No provider call and no service call inside a database transaction. A message to
  `session-service` goes through the outbox, in the same transaction as the change.
- A timeout or a 5xx is not a "no". Repeat with the same idempotency key. Look at what the
  provider has before you use a new key.
- Money that arrives for a booking that is over goes back in full. So does a wrong amount.
- Refund rule: 24 hours or more before the visit, or when the clinic cancels (`isRefundable`).
- Send the provider no names, contacts or medical data. Put only our ids in the metadata.
- Demo mode uses the stub. `PAYMENTS_ENABLED=false` turns online payment off, and a booking is
  then confirmed at once. Compose passes no Stripe key yet.
- The control API of the stub (`http://127.0.0.1:12111/control`) pays, declines, holds, drops and
  repeats events, and fails the next call. It is open on this computer only.

## Type safety

- `@hypoxy/contracts` is the single source of every DTO, input type, role and socket event.
  Change the contract first; never declare a second shape for the same data in a service, in
  the frontend or in a test.
- No `any`. No `as` cast where a type guard, a schema (Zod, class-validator) or a narrower
  type works. `as const` and `satisfies` are fine. A cast that stays needs a comment with the reason.
- Data from outside (HTTP bodies, query strings, `localStorage`, environment variables, Redis
  messages) is validated before it is typed.
- No `eslint-disable` and no `@ts-expect-error` without a reason on the same line.
- Use the enums and label maps from the contracts (`UserRole.Doctor`, `ROLE_LABELS`), not
  string literals.

## Tests

- Unit tests sit next to the code: `*.spec.ts` (Jest) in services and packages, `*.test.ts(x)`
  (Vitest, Testing Library) in the frontend.
- A change of behaviour comes with a test that fails without the change.
- An access rule is tested for the role that may and for one that may not.
- End-to-end tests are a separate workspace with its own rules: read `tests/CLAUDE.md` before
  you read or change anything under `tests/`. For test work, start Claude Code in `tests/`:
  its agents and its browser tools load only from there.

## Code style

Prettier and ESLint (typescript-eslint strict and type-checked, zero warnings) decide the
style. A pre-commit hook (Husky, lint-staged) runs both on the staged files.

## Git

- Conventional commits with the workspace as the scope and no ticket number:
  `feat(frontend): sub-tabs on the admin Settings page`, `fix(patient-service): ...`,
  `chore(tests): ...`, `docs: ...`. Imperative or descriptive, lower case, no full stop.
- One logical change in one commit. `npm run check` passes on every commit.
- Never commit `.env`, a token or a key. The repository is public.
- Do not use `--no-verify`, and do not push or open a pull request unless asked.
