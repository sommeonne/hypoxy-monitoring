# Known issues

Found by the end-to-end tests. The policy for `BUG` and `DESIGN` is in `CLAUDE.md`. Take the
next free number for a new entry.

## Bugs

None open.

## Design issues

None open.

## Fixed

- **BUG-01** (fixed 2026-12-20): a specialization name of spaces only was accepted and
  stored as an empty name, because the name was trimmed after the check. The DTO now trims
  first. Test: `specs/api/catalog.spec.ts`, "a specialization name of spaces only is refused".
- **DESIGN-01** (fixed 2026-12-20): the staff form allowed names of 80 characters, the API
  only 60. The form now has the API's limit, so the message shows next to the field.
- **DESIGN-02** (fixed 2026-12-20): the patient search dropped the letters of a query and
  matched the digits that were left in phone numbers, so `HX-1002` also found phones with
  `1002`. The phone is now matched only for a query without letters. Test:
  `specs/ui/patients.spec.ts`, "a query with letters does not match the digits of a phone
  number".

## Gaps in what the tests can check

None open.

- **GAP-01** (closed 2026-12-22): "a doctor sees only their own patients" had no end-to-end
  test, because only the demo accounts could sign in. In demo mode any account can now sign in
  by its email. Test: `specs/api/bookings.spec.ts`, "a doctor does not see the patients of
  another doctor".
