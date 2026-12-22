# Booking and payments

Status: booking approved by the owner on 2026-12-22 and built. Payments revised the same day
(scope A, "realistic core"), and approved by the owner on 2026-12-22.

## Intent

A patient books a session with their doctor and pays for it before the visit. The owner is a
QA engineer. The feature exists so that they can practise testing an integration with a
third-party payment provider: redirects, webhooks, declines, late and repeated events, refunds.

**Goals**
- A complete booking flow for the patient, the doctor and the administrator.
- A real Stripe test-mode integration, and a stub that can cause each failure on demand.
- A demo that works for everybody without a Stripe account.
- Automated tests at each layer of a third-party integration, including checks that the stub still
  behaves like Stripe.

**Non-goals:** real money, partial refunds started by the app, dispute evidence, load tests, saved cards, invoices, packages of sessions, booking emails,
moving a booking (cancel and book again), a different price or slot length per doctor,
splitting the working day.

**This fails if** real money can move, if two patients can hold the same time, if a patient
pays and gets neither a booking nor a refund, or if the public demo stops working.

## Decided by the owner

- The patient books a free slot from the doctor's working hours and pays to confirm it.
- A cancellation by the patient at least 24 hours before the slot gives a full refund. A later
  one gives no refund. A cancellation by the doctor always gives a full refund.
- Stripe test mode with hosted Checkout. Without a key, demo mode uses a fake payment page.
- Booking is built first, payments second.
- Accepted defaults:
  - An unpaid hold lasts about 30 minutes (33 in practice, see Payments). A payment that
    arrives after it is refunded.
  - One slot length and one price for the clinic, set by the administrator.
  - The doctor sets hours per weekday and can block single days. A day with bookings cannot be
    blocked until they are cancelled.
  - One open booking per patient and doctor (decided 2026-12-22). The patient can book again when
    the session has ended, or the booking is cancelled or missed.
  - Bookings open 14 days ahead. One clinic time zone, Europe/Kyiv. Currency EUR.
  - A session starts only from a paid booking, from 15 minutes before the slot until its end.
    The baseline vitals are still required.
  - A no-show is not refunded. A patient has at most one unpaid hold.

## Approaches

1. **Scheduling in session-service, a new payment-service (chosen).** Starting a session and
   using its booking is one transaction. Only payment-service knows Stripe. session-service grows.
2. **Separate booking and payment services.** Clean names, but a session start becomes a
   transaction across two databases.
3. **One booking and payment service.** The same start problem, and Stripe mixed with scheduling.

An independent architecture review chose 1. The owner approved it.

## Booking (session-service, `scheduling` module)

**Slots** are computed, not stored: the working hours of the day, cut into slots from the start
of the day's range, minus blocked days and taken times. One range per weekday. The last slot
must end inside the range. Local times convert to UTC with the clinic time zone, so
daylight-saving days need tests. A slot can be booked if it starts 1 hour to 14 days from now.
The hour leaves room for the hold to end before the slot starts.

**Settings** (one row): slot length 60 minutes (30, 45, 60 or 90) and price €40.00 (€1 to
€1000, stored in cents). A booking copies its price, start and end. Later changes to settings
or working hours never change an existing booking.

**Booking states**

| State | Meaning | Next |
|---|---|---|
| `held` | waits for payment | `confirmed`, `expired`, `cancelled` |
| `confirmed` | paid | `used`, `cancelled` |
| `used` | a session started from it | |
| `expired` | the hold ended | |
| `cancelled` | with who cancelled, and whether a refund is due | |

A confirmed booking whose slot has passed shows as "Missed". This is computed, not stored.

**Rules**
- A PostgreSQL exclusion constraint on doctor and time range covers `held`, `confirmed` and
  `used`. Each new hold first releases that doctor's expired holds in the same transaction.
- A patient books only with their assigned doctor. The patient lookup uses the patient's own
  identity, because the internal route also returns deleted patients.
- The patient cancels before the slot starts. The refund limit is "24 hours or more". The doctor
  cancels until the slot ends, if no session started from it.
- `StartSessionInput` takes `bookingId` in place of `patientId`. The start locks the booking,
  creates the session and marks the booking `used` in one transaction. `bookingId` is unique
  on sessions, and empty on sessions from before this change.
- A booking can have no payment: seeded ones, and every booking when online payment is off. A
  cancellation of such a booking never starts a refund.
- The administrator sees all bookings and can cancel one, with a full refund, under the same
  limits as the doctor. So an absent doctor does not block the deletion of a patient.
- A patient with a live hold or an upcoming confirmed booking cannot be deleted.
- **Demo mode** lifts only the 15-minute start limit, so a visitor can book, pay and start a
  session at once. The seed adds working hours for the demo doctor and one confirmed booking for
  the demo patient. A job runs at start and every hour, and restores each of them if it is gone, so
  the demo recovers from what visitors do.

## Payments (new payment-service, `payment_db`)

It creates the Checkout Session, receives webhooks, tells session-service the result, and makes
the refunds. session-service decides whether a refund is due.

### Scope of the revision

| Option | Trade-off |
|---|---|
| A. Realistic core (chosen by the owner) | failed refunds, disputes, dashboard refunds, history, daily comparison, contract tests |
| B. A, plus partial refunds and dispute evidence | more money calculations and screens, and it changes the "full refund or none" rule. A possible later step |
| C. The first design with small corrections | fastest, but no practice with disputes, failed refunds or contract tests |

### States

**Payment:** `open`, `paid`, `expired`, `refund_pending`, `refunded`, `refund_failed`.

- An "expired" event never overwrites "paid".
- `refunded` can become `refund_failed`: a bank can return a refund after it looked successful.
- Order comes from the state read from Stripe, never from the `created` time of an event.

**Dispute**, a separate field, because a payment in any paid or refunded state can be disputed:

| Our value | Stripe status | Refund by the app |
|---|---|---|
| `none` | no dispute | allowed |
| `inquiry` | `warning_*` | allowed: a full refund can resolve an inquiry |
| `open` | `needs_response`, `under_review` | waits, and Retry is blocked |
| `won` | `won` | allowed |
| `lost` | `lost`, `prevented` | never: the patient already has the money |

An unknown status counts as `open` and is logged. A later change, such as an appeal, is read again
from Stripe. When a dispute is `lost`, a waiting or failed refund is dropped, the payment goes back
to `paid`, and the patient sees "Returned by your bank". A cancellation after that starts no refund.

### Steps

| Step | How | On failure or repeat |
|---|---|---|
| Pay | session-service commits the hold, then calls payment-service. payment-service saves the payment and the exact request (with its expiry time), then calls Stripe | one payment per booking, with an idempotency key. A timeout is retried with the same key and request for at most 30 seconds, because the page must live at least 30 minutes. After that, or after a 5xx answer, there is no page for the patient: the hold is released and the patient books again. A job looks for the page by the payment id in its metadata and expires it. "Continue payment" opens the page that was created |
| Result | the webhook checks the signature, stores the event and answers 200. A worker reads the current Checkout Session from Stripe, then changes the payment and adds an outbox row in one transaction. The outbox goes to session-service on `/internal` | both the worker and the outbox retry. An event id is processed once, and a repeated change does nothing |
| Return page | asks payment-service, which reads the Checkout Session from Stripe and applies it with the same code as the worker | the webhook and the return page can run at the same time: the booking is confirmed once |
| Mismatch | the amount or currency differs from our record, for a session that is ours | the booking is not confirmed and the hold is released. The amount that was paid is refunded automatically, and the administrator sees the payment marked "needs review". The mark is a flag, not a state, and the administrator can clear it |
| Late payment | session-service answers "rejected" and stores that answer | payment-service refunds; a repeat gets the same answer |
| Decline | the patient tries again on the provider's page | the hold does not change |
| Hold ends | a timer in session-service; the provider's page expires at about the same time | repeat does nothing |
| Cancel a hold | release the slot, expire the page | a payment that wins the race is refunded as late |
| Refund | session-service commits the cancellation, then a job calls payment-service until it answers. The amount is what is not refunded yet. The state is `refunded` only when Stripe reports `succeeded`; until then it is `refund_pending` | a timeout is retried with the same idempotency key. After a 5xx answer, or when the key is older than 23 hours, the job first reads the refunds of the payment from Stripe, and uses a new key only when there is none: Stripe repeats a stored 500 for the same key. When the refund fails or is refused, also later, the state is `refund_failed`, and a retry by the administrator is a new refund with a new key |
| Refund in the Stripe dashboard | the webhook updates the refunded amount. A full one sets `refunded`; a partial one leaves `paid` | the booking does not change |
| Dispute opens | the dispute is stored and the administrator sees it. The booking does not change | a refund that is due waits, because the patient could get the money twice |
| Dispute closes | `won`: a waiting refund continues. `lost`: see States | repeat does nothing |
| Lost webhook | a job asks the provider about payments still open after expiry, and about refunds and disputes still open after one hour. Once a day it also reads the refunds that succeeded in the last 30 days, because a bank can return one that late | |

Stripe needs at least 30 minutes for a page, so the page gets 31 and the hold ends 2 minutes later.

**Checkout Session:** `mode: payment`, hosted page, inline price, `allowed_payment_method_types`
with `card` only (Stripe removed `payment_method_types` here in API version 2026-09-30), Adaptive
Pricing off so the patient always pays the EUR amount, and the payment id and the
installation id in the metadata of the session and of its PaymentIntent. The API version is pinned.

**Installation id:** a random id, made once and kept in `payment_db`. Several installations and the
nightly run can use one sandbox. Events and objects with another id, or with none, are ignored.

**Webhook events:** `checkout.session.completed`, `checkout.session.expired`, `refund.created`,
`refund.updated`, `refund.failed`, `charge.dispute.created`, `charge.dispute.closed`. A completed
session counts as paid only when its `payment_status` is `paid`. Events that are not ours are
stored as ignored.

**Webhook route:** `POST /api/payments/webhook`. The gateway makes this one path public, for POST
only. payment-service checks the signature on the raw body.

**History:** each change of a payment adds one row that is never edited: old and new state, cause
(patient, doctor, administrator, webhook, return page, job), Stripe id, time.

**Daily comparison:** a job compares the payments, refunds and disputes of the last three days with
the provider and stores each difference: missing here (it has our installation id, but we
do not know it), missing there, or a different amount or state. It changes nothing. The administrator can also run it.

**Provider choice at start-up**

| Key | Demo mode | Result |
|---|---|---|
| `sk_test_` or `rk_test_` (restricted) | any | Stripe |
| none | on | the stub |
| none | off | no online payment: a booking is confirmed at once, and the page says so |
| any other | any | the service refuses to start |

Events with `livemode: true` are refused too.

Each payment stores its provider and account. The jobs handle only payments of the provider that is
active. After a change of the provider, the other payments keep their state, a refund that is due
waits, and the administrator sees "provider not connected".

**Keys:** `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in `.env`, never in git, logs or an
answer to the browser. A Compose profile runs the Stripe CLI, which forwards webhooks and supplies
the webhook secret.

## The stub

A small `stripe-stub` container that answers the few Stripe API calls payment-service makes.
payment-service uses the same Stripe SDK for both; only the host differs.

- A payment page with "Pay" and "Decline", clearly marked as a demo, reached through nginx.
- It signs its webhooks as Stripe does.
- It refuses a repeated idempotency key with a different request, and repeats a stored 500 for the
  same key, as Stripe does.
- Its data survives a restart, so the public demo keeps its open pages and refunds.
- It knows the few Stripe test payment methods that the contract tests use.
- A control API, bound to localhost only, lets a test repeat, delay, drop or reorder an event,
  make the next API call fail or time out, make a refund stay pending or fail later, open and close
  a dispute, refund as if from the dashboard, and return a wrong amount.

## Screens

- **Patient:** a "Book" page and a "My bookings" list with Pay, Continue payment and Cancel. The
  cancel dialog says before the click whether there is a refund. The return page waits for the
  confirmed state, because the redirect can arrive before the webhook. A cancelled booking shows
  "Refund in progress" until the refund is done, also while a failed one waits for a retry. An
  expired booking with a late payment shows the same.

```
Book a session with Olena Kovalenko
 Mon 28   Tue 29   Wed 30
 [09:00]  [09:00]  day off
 [10:00]   taken
 Tue 29, 10:00 · 60 min · €40.00     [Book and pay]
```

- **Doctor:** a "Schedule" page with upcoming bookings (Start session, Cancel), working hours and
  blocked days. The patient page keeps "Start session"; it uses that patient's booking that can
  start now, or explains why there is none.
- **Administrator:** a "Booking" sub-tab in Settings with the slot length and the price, and a
  "Bookings" page with the payment state, the dispute, "needs review", the payment history, Cancel,
  and Retry for a failed refund. The same page lists the differences of the daily comparison.
- Times show in the clinic time zone, and the page names it.

## Tests

The owner writes all tests for payments, after the build (decided 2026-12-22). The build delivers what
they need: the stub, its control API and stable test ids. The table is the target.

Stripe protects its Checkout page against automated tests, so no automated test opens it.

| Layer | When | Checks |
|---|---|---|
| Unit | each PR | slots (both daylight-saving days, changed slot length), the 24-hour limit, each state change, signature checks |
| API, with the stub | each PR | two patients for one slot; repeated, late, dropped, reordered and forged events; timeouts and retries; amount mismatch; refunds that wait or fail later; dashboard refunds; disputes; the daily comparison; access for each role |
| UI, with the stub | each PR | book and pay, decline then pay, cancel with and without a refund, retry of a failed refund |
| Contract | each PR on the stub; nightly and by hand on the Stripe sandbox | the same checks on both, so a stub that differs from Stripe is found: create, read and expire a session, idempotency, payment, refund, failed refund, dispute, and the shape and signature of events |
| By hand | before a release | the real Checkout page, 3-D Secure, a decline, and that an app refund shows in the dashboard |

- The contract checks pay with Stripe test payment methods through the API (`pm_card_visa`,
  `pm_card_visa_chargeDeclined`, `pm_card_pendingRefund`, `pm_card_refundFail`,
  `pm_card_createDispute`). A paid Checkout Session comes from `stripe trigger` in the Stripe CLI.
- A new charge is not yet in the available balance of the sandbox, so a normal refund can stay
  pending. The successful refund check uses `pm_card_bypassPending`.
- The nightly run uses a GitHub secret with a sandbox key. Pull requests never get the key. It
  makes few calls, one after the other, because the sandbox has strict rate limits. It waits
  for slow results by polling with a time limit, never with a fixed sleep.
- Tests need their own doctors and patients. In demo mode only, `POST /api/auth/demo` also accepts
  the email of an existing account. This also closes GAP-01 in `tests/KNOWN_ISSUES.md`.

## Calls made while writing, not by the owner

- An amount mismatch is refunded automatically and marked for review.
- An inquiry does not block a refund; an open dispute does.
- Restricted keys are accepted, because real projects use the smallest permissions.
- Payments stay with the provider that took them.
- One sandbox can be shared, separated by an installation id.

## Left to the builder

Endpoint names, table layout, retry intervals, error texts, component structure. Also: 503 must
pass through the service client; `payment_db` must be created for an existing Postgres volume; and
the lists of services in Compose, the Dockerfile and `package.json` need the new entries.

## Order

0. Separate fix: a session cannot start for a deleted patient.
1. Booking without online payment: a booking is confirmed at once.
2. payment-service and the stub, then holds, refunds and the lost-webhook job.
3. Failed refunds, dashboard refunds, disputes, the payment history and the daily comparison.
4. The Stripe sandbox with the owner's key: the Compose profile and the checks by hand. The contract
   tests and the nightly run belong to the owner's test work.
