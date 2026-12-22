# Booking and payments

Status: approved by the owner on 2026-12-22.

## Intent

A patient books a session with their doctor and pays for it before the visit. The owner is a
QA engineer. The feature exists so that they can practise testing an integration with a
third-party payment provider: redirects, webhooks, declines, late and repeated events, refunds.

**Goals**
- A complete booking flow for the patient, the doctor and the administrator.
- A real Stripe test-mode integration, and a stub that can cause each failure on demand.
- A demo that works for everybody without a Stripe account.

**Non-goals:** real money, saved cards, invoices, packages of sessions, booking emails,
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

**Payment states:** `open`, `paid`, `expired`, `refund_pending`, `refunded`, `refund_failed`.
An "expired" event never overwrites "paid".

| Step | How | On failure or repeat |
|---|---|---|
| Pay | session-service commits the hold, then calls payment-service | one payment per booking, with an idempotency key. If no page comes back, also after a timeout, the hold is released and the patient books again. "Continue payment" opens the page that was created |
| Result | webhook, stored with an outbox row in one transaction, answered 200, then sent to session-service on `/internal` | retried until session-service answers; an event id is processed once |
| Late payment | session-service answers "rejected" and stores that answer | payment-service refunds; a repeat gets the same answer |
| Decline | the patient tries again on the provider's page | the hold does not change |
| Hold ends | a timer in session-service; the provider's page expires at about the same time | repeat does nothing |
| Cancel a hold | release the slot, expire the page | a payment that wins the race is refunded as late |
| Refund | session-service commits the cancellation, then a job calls payment-service until it answers | one full refund per payment; look for an existing refund before a retry. When the provider refuses it, the state is `refund_failed` and the administrator can retry |
| Lost webhook | a job asks the provider about payments still open after expiry | |

Stripe needs at least 30 minutes for a page, so the page gets 31 and the hold ends 2 minutes later.

A refund that somebody starts in the Stripe dashboard is outside the app: it is logged, and the
booking does not change.

**Webhook route:** `POST /api/payments/webhook`. The gateway makes this one path public, for POST
only. payment-service checks the signature on the raw body.

**Provider choice at start-up**

| Key | Demo mode | Result |
|---|---|---|
| `sk_test_` | any | Stripe |
| none | on | the stub |
| none | off | no online payment: a booking is confirmed at once, and the page says so |
| any other | any | the service refuses to start |

Events with `livemode: true` are refused too.

**Keys:** `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in `.env`, never in git. A Compose
profile runs the Stripe CLI, which forwards webhooks and supplies the webhook secret.

## The stub

A small `stripe-stub` container that answers the few Stripe API calls payment-service makes.
payment-service uses the same Stripe SDK for both; only the host differs.

- A payment page with "Pay" and "Decline", clearly marked as a demo, reached through nginx.
- It signs its webhooks as Stripe does.
- A control API, bound to localhost only, lets a test repeat, delay, drop or reorder an event,
  and make the next API call fail or time out.

## Screens

- **Patient:** a "Book" page and a "My bookings" list with Pay, Continue payment and Cancel. The
  cancel dialog says before the click whether there is a refund. The return page waits for the
  confirmed state, because the redirect can arrive before the webhook. A cancelled booking shows
  "Refund in progress" until the refund is done, also while a failed one waits for a retry.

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
  "Bookings" page with the payment state, Cancel, and Retry for a failed refund.
- Times show in the clinic time zone, and the page names it.

## Tests

- Unit: slots (both daylight-saving days, changed slot length), the 24-hour limit, each state
  change, out-of-order events, signature checks.
- API end-to-end: two patients for one slot, repeated, late, dropped and forged events, refunds,
  and access for each role.
- UI end-to-end: book and pay, decline then pay, cancel with and without a refund.
- Tests need their own doctors and patients. In demo mode only, `POST /api/auth/demo` also accepts
  the email of an existing account. This also closes GAP-01 in `tests/KNOWN_ISSUES.md`.
- By hand with a real test key: the Stripe page, 3-D Secure, a decline, and that an app refund
  shows in the dashboard.

## Left to the builder

Endpoint names, table layout, retry intervals, error texts, component structure. Also: 503 must
pass through the service client; `payment_db` must be created for an existing Postgres volume; and
the lists of services in Compose, the Dockerfile and `package.json` need the new entries.

## Order

0. Separate fix: a session cannot start for a deleted patient.
1. Booking without online payment: a booking is confirmed at once.
2. payment-service and the stub, then holds, refunds and the lost-webhook job.
3. Stripe test mode with the owner's key, tested by hand.
