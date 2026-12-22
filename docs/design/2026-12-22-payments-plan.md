# Payments, step 1: payment-service and the stub

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A patient pays for a booking on a hosted page, and gets a full refund when the rules allow it.

**Architecture:** A new payment-service owns everything about Stripe and talks to session-service through `/internal` routes and an outbox. A `stripe-stub` container answers the same Stripe SDK. session-service holds the slot, decides on refunds, and keeps a copy of the payment state for the screens.

**Tech Stack:** NestJS 11, TypeORM 0.3, PostgreSQL 17, `stripe` 23.4.0 (API `2026-12-16.endive`), React 19, TanStack Query.

**Spec:** `docs/design/2026-12-22-booking-and-payments.md`, item 2 of its "Order". Items 3 and 4 get plans of their own.

## Global Constraints

- **No new tests of any kind.** The owner writes them (decided 2026-12-22). Change an existing test only when it no longer compiles or its set-up needs a new argument, never its expectation.
- `npm run check` and `npm run format:check` pass on every commit.
- The hold lasts 33 minutes, the page 31. The page is created within 20 seconds in total (3 attempts of 6 seconds), because the gateway stops a request after 30.
- EUR, whole cents. Card only through `allowed_payment_method_types`. Adaptive Pricing off.
- Keys: `sk_test_` or `rk_test_`. Any other non-empty key stops the service. Never log a key, a webhook secret or a page URL.
- Shapes live in `@hypoxy/contracts`. No `any`. Every route has a role rule. Somebody else's record answers 404.
- No call to Stripe and no call to another service inside a database transaction.
- No commit without the owner's word. The commit steps apply after the owner approves this plan. No push.

## Review Focus

The owner's tests should start here. No task tests them; the build only has to behave this way.

- The same webhook arrives twice, or with the return page at the same moment: one confirmation, one outbox message.
- A payment lands after the slot was released and given to somebody else: the second patient keeps the slot, the first gets a refund.
- The patient cancels a hold while they pay in another tab: the payment is refunded.
- Stripe answers 500 or nothing on create or refund: no second page can be paid, no second refund is made.
- payment-service is down: "Book and pay" answers 503 and the slot is free again.

## Shared interfaces (Task 1 creates them)

```ts
// packages/contracts/src/payment.ts
PaymentStatus = { Open:'open', Paid:'paid', Expired:'expired', RefundPending:'refund_pending',
  Refunded:'refunded', RefundFailed:'refund_failed' }
PAYMENT_STATUS_LABELS: Record<PaymentStatus, string>
PaymentProvider = { Stripe:'stripe', Stub:'stub' }
HOLD_MS = 33 * 60_000;  PAGE_MS = 31 * 60_000;  PAYMENT_CURRENCY = 'eur'

// packages/contracts/src/booking.ts, added to BookingDto
holdExpiresAt: IsoDateString | null; paymentStatus: PaymentStatus | null; refundDue: boolean

// packages/contracts/src/internal.ts
interface PaymentConfigDto { onlinePayment: boolean }
interface CreatePaymentInput { bookingId: string; amountCents: number; description: string }
interface PaymentPageDto { url: string }
interface PaymentStateInput { paymentId: string; status: PaymentStatus }
interface PaymentStateAnswer { accepted: boolean }
```

| Route | Service, roles | Answer |
|---|---|---|
| `GET /internal/payments/config` | payment, service | `PaymentConfigDto` |
| `POST /internal/payments` | payment, service | 201 `PaymentPageDto`; 503 when there is no page |
| `GET /internal/payments/:bookingId/page` | payment, service | `PaymentPageDto`; 409 when the payment is not `open` |
| `POST /internal/payments/:bookingId/refresh` | payment, service | 204: reads the session from the provider and applies it |
| `POST /internal/payments/:bookingId/expire` | payment, service | 204: expires the page. When it was already paid, applies "paid" |
| `POST /internal/payments/:bookingId/refund` | payment, service | 204, also on a repeat |
| `POST /payments/webhook` | payment, public | 200 stored; 400 bad signature or live mode |
| `POST /internal/bookings/:id/payment-state` | session, service | `PaymentStateAnswer` |
| `GET /bookings/:id/payment-page` | session, patient | `PaymentPageDto` |
| `POST /bookings/:id/payment/refresh` | session, patient | `BookingDto` |

`POST /bookings` keeps its answer, `BookingDto`, so existing callers and tests stay valid. The page
then asks for `GET /bookings/:id/payment-page`.

---

### Task 1: Contracts, shared client and gateway

**Files:** create `packages/contracts/src/payment.ts`; modify `packages/contracts/src/{booking,internal,index}.ts`, `packages/nest-common/src/http/{service-client,service-urls}.ts`, `packages/nest-common/src/bootstrap.ts`, `services/api-gateway/src/proxy/{routes,proxy.service}.ts`

**Produces:** the shared interfaces; `PAYMENT_SERVICE_URL` (`http://payment-service:3008`); `BootstrapOptions.keepRawBody?: boolean`; `isPublicPath(path: string, method?: string): boolean`

- [ ] Add the types above. New `BookingDto` fields are filled in `toBookingDto` as `null`, `null`, `false` until Task 5, and in the test fixtures that no longer compile.
- [ ] `upstreamException`: 503 gives `ServiceUnavailableException`, 422 gives `UnprocessableEntityException`. `ServiceClient.post` gets an optional `timeoutMs`.
- [ ] `keepRawBody` passes Nest's own `rawBody: true` with the body parser on. The existing `rawBody` option, which turns parsing off, stays.
- [ ] Gateway: route `/api/payments` to payment-service. Only `POST` on exactly `/api/payments/webhook` is public. `stripe-signature` passes through unchanged.
- [ ] `npm run check` passes. Commit `feat(contracts): payment states and service routes`.

### Task 2: The stub

**Files:** create `services/stripe-stub/` (`package.json`, two tsconfigs and `nest-cli.json` as in session-service, `src/main.ts`, `src/app.module.ts`, `src/store.ts`, `src/idempotency.ts`, `src/api.controller.ts`, `src/page.controller.ts`, `src/control.controller.ts`, `src/webhook-sender.ts`); modify the root `package.json`, both Dockerfiles, `docker-compose.yml`, `frontend/nginx.conf`

**Produces:** Stripe-shaped API on port 12111, the page on `/demo-pay/:sessionId`, control on `/control`

- [ ] `store.ts`: sessions, payment intents, refunds, events and idempotency records in memory, written to `/data/stub.json` after each change (write a temporary file, then rename). Read at start.
- [ ] API: `POST /v1/checkout/sessions`, `GET` one and list (`created[gte]`, `limit`, `starting_after`), `POST .../:id/expire`, `GET /v1/payment_intents/:id`, `POST /v1/refunds`, `GET /v1/refunds` (`payment_intent`), `GET /v1/refunds/:id`. Bodies are form-encoded. Errors use Stripe's `{ error: { type, code, message } }`. An unknown parameter is refused with 400, so a typing error does not pass here and fail at Stripe.
- [ ] Rules as Stripe: `expires_at` at least 30 minutes ahead; expiring a completed session answers 400; a refund above the remaining amount answers 400 `charge_already_refunded` or `amount_too_large`; the same idempotency key with other parameters answers 400 `idempotency_error`; a stored answer, also a 500, is repeated for the same key.
- [ ] Page: plain HTML, the heading "Demo payment. No real money.", amount, buttons with `data-testid` `stub-pay`, `stub-decline`, `stub-back`. Decline shows "Your card was declined." and the page stays open. An expired or paid session shows that text and no buttons.
- [ ] Webhooks go to `STUB_WEBHOOK_URL`, signed with `stripe.webhooks.generateTestHeaderString` and `STUB_WEBHOOK_SECRET`, a fixed local value that payment-service also gets. Retries after 1, 5 and 30 seconds on a non-2xx answer. A timer expires sessions and sends `checkout.session.expired`.
- [ ] Control: `POST /control/next-call` `{ route: 'create'|'refund'|'retrieve', effect: 'error500'|'timeout'|'timeout_after_success' }`; `POST /control/events` `{ mode: 'normal'|'drop'|'hold' }`; `POST /control/events/release` `{ order: 'sent'|'reversed' }`; `POST /control/events/:id/resend`; `GET /control/events`; `POST /control/sessions/:id/pay` `{ amount? }`; `POST /control/refunds/next` `{ result: 'succeeded'|'pending'|'failed' }`; `POST /control/refunds/:id` `{ status: 'succeeded'|'failed' }`; `POST /control/reset`.
- [ ] Compose: `stripe-stub` with volume `stub_data`, published on `127.0.0.1:12111` only. nginx proxies `/demo-pay/` to it and nothing else, so `/v1` and `/control` are not public. `frontend` depends on it.
- [ ] Verify: `docker compose up --build -d --wait`, create a session with `curl` and form data on `127.0.0.1:12111`, open its URL through nginx, press "Pay", and see `complete` and `paid` on `GET`. `http://localhost/control/events` returns the app's page, not the stub.
- [ ] `npm run check` passes. Commit `feat(stripe-stub): a local stand-in for the Stripe API`.

### Task 3: payment-service, creating the page

**Files:** create `services/payment-service/` with `src/{main,app.module}.ts`, `src/provider/{provider.config,stripe.provider}.ts`, `src/payments/{payment.entity,installation.entity,payments.service,internal.controller,payments.module}.ts`; modify the root `package.json`, both Dockerfiles, `docker-compose.yml`, `docker/postgres/init.sql`, `.env.example`

**Produces:**

```ts
type ProviderConfig = { kind: 'stripe' | 'stub'; client: Stripe; webhookSecret: string } | { kind: 'none' }
readProviderConfig(config: ConfigService): ProviderConfig
PaymentsService.create(input: CreatePaymentInput): Promise<PaymentPageDto>
PaymentsService.page(bookingId: string): Promise<PaymentPageDto>
PaymentsService.expire(bookingId: string): Promise<void>
```

`payments`: `id`, `bookingId` (unique), `provider`, `accountId`, `status`, `amountCents`, `currency`, `idempotencyKey`, `request` (jsonb), `sessionId` (unique, null), `pageUrl` (null), `paymentIntentId` (null), `paidCents` (default 0), `needsReview` (default false), `createdAt`, `expiresAt`. `installation`: one row, a random uuid.

- [ ] `readProviderConfig` follows the table "Provider choice at start-up" of the spec. `PAYMENTS_ENABLED=false` gives `none` in every case. `STRIPE_WEBHOOK_SECRET` is required with a real key. The stub uses the same SDK with `host`, `port` and `protocol`. `maxNetworkRetries: 0`: the service owns the retries. `accountId` comes from `GET /v1/account` for Stripe and is `stub` for the stub.
- [ ] `create`: save the payment with its full request and key `checkout:<paymentId>`, then call the provider. A timeout or connection error repeats the same request. A 5xx, or the end of 20 seconds, answers 503 and sets `expired`; Task 6 cleans up at the provider. A repeat for the same booking returns the stored page.
- [ ] The request has `mode`, `line_items` with inline price, `allowed_payment_method_types: ['card']`, `adaptive_pricing: { enabled: false }`, `expires_at` now + 31 minutes, metadata `paymentId` and `installationId` on the session and in `payment_intent_data`, `success_url` `${FRONTEND_URL}/me/bookings/<bookingId>/payment` and `cancel_url` `${FRONTEND_URL}/me/bookings`.
- [ ] Compose does not pass `STRIPE_SECRET_KEY` or `STRIPE_WEBHOOK_SECRET` yet: the owner's `.env` already has a key, and the Stripe CLI comes with item 4 of the "Order". Until then the stack always uses the stub.
- [ ] Compose: `payment-service` on port 3008, `DB_NAME: payment_db`, a one-shot `postgres-init` container that runs `init.sql` with `psql` on every start (the script is safe to repeat), so an existing volume also gets `payment_db`.
- [ ] Verify on an existing volume: the service is healthy; `POST /internal/payments` from inside the network returns a page URL; a repeat returns the same URL; `docker compose run --rm -e STRIPE_SECRET_KEY=sk_live_x payment-service` stops with a clear text that does not contain the key.
- [ ] `npm run check` passes. Commit `feat(payment-service): create a hosted payment page`.

### Task 4: payment-service, results and refunds

**Files:** create `src/webhook/{webhook.controller,webhook-event.entity,webhook.worker}.ts`, `src/outbox/{outbox.entity,outbox.worker}.ts`, `src/refunds/{refund.entity,refunds.service}.ts`, `src/common/poller.ts`; modify `payments.service.ts`, `internal.controller.ts`

**Produces:**

```ts
PaymentsService.syncSession(sessionId: string): Promise<void>   // read from the provider, then apply
PaymentsService.refresh(bookingId: string): Promise<void>
RefundsService.request(bookingId: string): Promise<void>
RefundsService.syncRefund(refundId: string): Promise<void>
class Poller { constructor(name: string, everyMs: number, run: () => Promise<void>) }  // never overlaps itself, logs errors
```

- [ ] Webhook: check the signature on the raw body with the SDK, refuse `livemode`, insert the event (primary key: event id, a conflict is a normal repeat), answer 200. Nothing else in the request.
- [ ] Worker, every second: take one unprocessed event with `FOR UPDATE SKIP LOCKED` semantics but without holding the lock during the provider call (a `lockedUntil` column of 60 seconds). `checkout.session.*` calls `syncSession`, `refund.*` calls `syncRefund`. Without our `installationId` it is marked `ignored`. After an error: again after 5 s, 30 s, 2 min, then every 10 min.
- [ ] `syncSession`: lock the payment row, compare and change. `complete` with `payment_status: 'paid'` sets `paid`, also from `expired`. `expired` changes only `open`. An amount or currency that differs sets `paid`, `paidCents` and `needsReview`, and requests a refund instead of a confirmation. Every change adds an outbox row in the same transaction. No change adds nothing.
- [ ] Outbox worker, every second, oldest first per booking: `POST /internal/bookings/:id/payment-state`. `accepted: false` for `paid` calls `RefundsService.request`. Retries as the webhook worker.
- [ ] `request`: only from `paid`; every other state is a normal repeat. One transaction sets `refund_pending`, adds a refund row (`amountCents` = `paidCents`, key `refund:<refundId>`) and an outbox row. A poller sends it. A timeout repeats the same key. After a 5xx, or when the key is older than 23 hours, it first lists the refunds of the payment intent and takes the one whose metadata has our `refundId`; only when there is none does it use a new key.
- [ ] Refund states: `succeeded` sets `refunded`; `pending` and `requires_action` stay `refund_pending`; `failed`, `canceled` or a refusal set `refund_failed`, also from `refunded`. `charge_already_refunded` is not a failure: it reads the refunds and applies them.
- [ ] Verify with the control API: pay, resend the event three times, and see one `paid` outbox row. Set `timeout_after_success` on a refund and see one refund at the stub. A forged signature answers 400.
- [ ] `npm run check` passes. Commit `feat(payment-service): webhooks, outbox and refunds`.

### Task 5: session-service, holds and refunds

**Files:** create `services/session-service/src/scheduling/{payments.client,booking-payments.service,booking-payments.job}.ts`; modify `booking.entity.ts`, `bookings.service.ts`, `bookings.controller.ts`, `schedule.service.ts`, `scheduling.module.ts`, `src/internal/internal.controller.ts`, `src/demo/demo-schedule.job.ts`, `docker-compose.yml`, `.github/workflows/ci.yml`

**Produces:** new columns `holdExpiresAt`, `paymentStatus`, `refundDue` (default false), `refundRequestedAt`; the session-service routes of the table

- [ ] `PaymentsClient.onlinePayment()` asks payment-service and keeps the answer for 60 seconds. When it cannot ask and has no answer, `GET /bookings/settings` says `false` and `POST /bookings` answers 503, so nobody gets a free booking by accident.
- [ ] `create`: with online payment, first release this doctor's holds that ended (same transaction, after the calendar lock), save `held` with `holdExpiresAt` now + 33 minutes and commit. Then ask for the page. On any error set `expired`, call `expire` later through the job, and answer 503 "The payment page is not available. The time was not booked. Try again."
- [ ] `book()`, which the demo job uses, still confirms at once and has no payment.
- [ ] `payment-state` locks the booking and always stores `paymentStatus`. `paid` on `held` sets `confirmed` and answers `accepted: true`, also when the hold time has passed but the slot was not released. `paid` on `confirmed` or `used` answers `true`. `paid` on `expired` or `cancelled` answers `false`, sets no `refundDue` (payment-service refunds by itself), and gives the same answer on a repeat. `expired` on `held` sets `expired`. Other states answer `true`.
- [ ] `cancel`: a `held` booking is cancelled and its page expired. A `confirmed` booking with `paymentStatus: 'paid'` sets `refundDue` to `isRefundable(startsAt, cancelledBy)`. No payment, no refund.
- [ ] Job, every 10 seconds: release holds that ended; expire the pages of released and cancelled holds; for `refundDue` without `refundRequestedAt`, call `refund`, then set it. Each part repeats safely.
- [ ] `ci.yml`: set `PAYMENTS_ENABLED: 'false'` for the end-to-end job, with a comment. The existing booking tests expect a confirmed booking at once, and the owner's payment tests will decide how CI runs both modes. Compose passes the variable with the default `true`.
- [ ] Verify with `PAYMENTS_ENABLED=false`: `npm run e2e` passes. With the default: book, pay on the stub, and the booking is `confirmed`; cancel it more than 24 hours before the slot, and the payment is `refunded`.
- [ ] `npm run check` passes. Commit `feat(session-service): hold a slot until it is paid`.

### Task 6: Recovery

**Files:** create `services/payment-service/src/recovery/recovery.job.ts`

- [ ] Every minute: payments still `open` 30 seconds after `expiresAt` call `syncSession`, so a paid booking is found before its hold ends. Refunds still pending after one hour, checked at most once an hour, call `syncRefund`.
- [ ] Every minute: a payment without `sessionId` lists the provider's sessions created from 1 minute before to 5 minutes after it, matches the metadata, stores the id, and expires the session if it is open, or applies it if it is paid. It stops looking 1 hour after `expiresAt`.
- [ ] Once a day: refunds that succeeded in the last 30 days call `syncRefund`.
- [ ] Only payments with the active provider and account are handled.
- [ ] Verify: with `/control/events` on `drop`, pay, set `expiresAt` 4 minutes back in the database, and the booking follows within a minute: confirmed when still held, refunded when released.
- [ ] `npm run check` passes. Commit `feat(payment-service): recover lost events`.

### Task 7: Screens

**Files:** create `frontend/src/features/bookings/payment-return-page.tsx`; modify `frontend/src/api/bookings.ts`, `frontend/src/app/routes.tsx`, `frontend/src/features/bookings/{book-page,my-bookings-page,bookings-table,booking-status-badge,booking-rules,cancel-booking-dialog,queries}.tsx`

- [ ] Book page: with online payment the button reads "Book and pay". After the booking it asks for the page and leaves with `window.location.assign`. Without online payment nothing changes.
- [ ] My bookings: a `held` booking shows "Pay until HH:mm" in the clinic time zone and a "Continue payment" button.
- [ ] Return page, route `/me/bookings/:bookingId/payment`: calls `refresh` once, then reads the bookings every 2 seconds for at most 30. It shows "Payment received. Your booking is confirmed.", or "This time was released before the payment arrived. You get a full refund.", or after 30 seconds "We are still waiting for the payment provider. You can close this page." It never says "paid" from the URL alone.
- [ ] Payment text next to the status: "Refund in progress" for `refund_pending`, `refund_failed`, and `refundDue` before the first answer, also on an expired booking; "Refunded" for `refunded`. The administrator sees `PAYMENT_STATUS_LABELS` instead.
- [ ] Cancel dialog: for a paid booking, "You get a full refund of €40.00." or "It is less than 24 hours before the visit, so there is no refund.", with the real price, from `isRefundable`.
- [ ] Test ids for the owner: `book-and-pay`, `continue-payment`, `payment-return-status`, `booking-payment-status`, `cancel-refund-note`.
- [ ] Verify in the browser as the demo patient (cancel the seeded booking first): decline then pay, continue a payment from "My bookings", cancel with a refund. Check light and dark mode and a phone width.
- [ ] `npm run check` passes. Commit `feat(frontend): pay for a booking`.

### Task 8: Documentation and the final check

- [ ] `CLAUDE.md`: the two new services in the map, the number of services, and a "Payments" section with the rules of "Global Constraints" that stay true, the control API and `PAYMENTS_ENABLED`. `README.md`: one sentence. `.env.example`: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `PAYMENTS_ENABLED`.
- [ ] Repeat the five lines of "Review Focus" by hand with the control API, and write the result of each in the report to the owner.
- [ ] `git grep -nE '(sk|rk)_test_[0-9A-Za-z]{10,}'` finds nothing.
- [ ] Commit `docs: payments`.
