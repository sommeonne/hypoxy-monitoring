# End-to-end tests

Playwright + TypeScript tests for the running application. This file holds the rules for work
in `tests/`. The repository rules (type safety, git, the security model) are in `../CLAUDE.md`.

- UI: project `ui`, specs in `specs/ui`, code in `src/ui`.
- API: project `api`, specs in `specs/api`, code in `src/api`. Requests go to the gateway
  through nginx, under `/api`.
- Target: `E2E_BASE_URL`, default `http://localhost` (the Docker Compose stack). The stack must
  run with `DEMO_MODE=true`: the tests sign in as the seeded demo accounts.

## Commands

Run them in `tests/`. From the repository root, add `-w @hypoxy/e2e`, or use `npm run e2e`.

- `npm run e2e` — everything. `npm run e2e:ui`, `npm run e2e:api` — one project.
- `npx playwright test specs/ui/staff.spec.ts --project=ui` — one file. Add `-g "title"` for one test.
- `npm run typecheck`, `npx eslint . --max-warnings=0`, `npx prettier --check .`.
- `bash .claude/hooks/hooks.test.sh` — tests for the hooks themselves.

## Skills (load before you touch the code)

- Before you read or change anything in `specs/ui` or `src/ui`, load the `ui-playwright` skill.
- Before you read or change anything in `specs/api` or `src/api`, load the `api-testing` skill.

The skills hold the workflow, the patterns and the verified facts about the application. This
file holds only what applies to both.

## Rules

- **Locators:** `getByRole` and `getByLabel`. `getByTestId` when an element has no role and no
  label. No CSS, no XPath, no text or placeholder locators: lint refuses them.
- **Waiting:** web-first `expect` assertions only. No `waitForTimeout`, no sleeps, no `networkidle`.
- **Layers:** specs never build locators, never call `page.goto` and never use `request`. UI
  goes through page objects, API goes through clients. Lint catches the usual forms; the
  reviewer checks the rest.
- **Types:** request and response types come from `@hypoxy/contracts`. Do not write a second
  interface for a DTO. A zod schema is tied to its contract type with `contract<Dto>()`.
- **Data:** every test creates what it needs through the API in a fixture, and the fixture
  deletes it. No test depends on another. Names of created data start with `E2E`.
- **Demo data is read only:** never change or delete the seeded accounts, patients, sessions,
  group 1, group 2 or the `Sports medicine` specialization. Other people use the same stack.
- **Sign-in:** tests take their access token from the `setup` project. Do not call
  `POST /api/auth/demo` in a fixture: nginx allows 30 sign-in requests a minute. The one
  exception is the `clinic` fixture (a doctor with two patients per worker), for booking tests.
- **Facts:** never invent a label, a message, a route, a status or a field. Look it up in the
  skill's reference, in `../frontend/src` or `../services/*/src`, or in the running app. Add
  what you verify to the skill's reference.
- **App code:** do not edit `../frontend`, `../services` or `../packages` to make a test
  possible. If an element needs a test id, say so in your report.
- **Not covered yet:** the patient form wizard, patient self-registration and the rule that a
  session needs the baseline vitals. Verify their facts before you add them to a skill.
- **Lint and types run automatically:** ESLint after each edit of a file here, `tsc` when you
  finish. Fix what they report. An `eslint-disable` comment needs a reason on the same line.

## Oracle and bug policy

The oracle is, in this order: `../CLAUDE.md` (the security model and the booking rules),
`../packages/contracts/src` (types, limits, labels, the demo data set) and the rule the
application itself states in its interface (a validation message, a label). An expectation you
cannot trace to one of them is your assumption, not a requirement.

- **BUG** — the behaviour contradicts a statement you can quote from the oracle. Keep the
  correct assertion. Mark the test `test.fail(title, { tag: '@known-bug', annotation: { type:
  'issue', description: 'BUG-nn' } }, body)` with a `// BUG-nn: ...` comment, and add a report
  to `KNOWN_ISSUES.md` (ID, title, source of the expectation, steps, expected, actual, evidence).
- **DESIGN** — questionable behaviour that the oracle does not cover. Assert the behaviour as
  observed, with a `// DESIGN-nn: ...` comment, and list it in `KNOWN_ISSUES.md`. No
  `test.fail()`. Never assert as "expected" a status the server does not return and the
  oracle never promised.
- A status that is simply how the API works (a record of another user answers 404, not 403) may
  be asserted when `../CLAUDE.md` states it; otherwise add an `// observed` comment.
- **Unsure which:** ask. Do not choose the option that makes the test green.
- Never delete or weaken an assertion to make a test pass.

## When a test fails

Find the root cause first, then act on which kind it is:

1. **Test bug** — fix the test.
2. **Environment** — the stack is restarting (502, connection refused) or the sign-in limit
   answered 429. Wait and run again. Say so in the report; do not hide it with retries or
   longer timeouts.
3. **Product bug** — apply the bug policy above.

## Prove the test can fail

For every test with a non-trivial assertion: break the action or the precondition once (skip
the step, act on another record, send as another role), confirm the test fails on the intended
assertion, restore it, and put the failure line in your report. Changing the expected value
does not count. If a test cannot be made to fail, it proves nothing: remove it or say why.

## Automating a test case

You, the main session, run the steps and keep the files. The agents load only when Claude Code
starts in `tests/`.

1. **Explore:** give the case to `test-explorer`. It walks the steps in the running app,
   read-only, and ends with `EXECUTABLE`, `MISMATCH` or `BLOCKED`. Stop on anything but
   `EXECUTABLE` and report what differs.
2. **Write:** give the case, the explorer's report and the spec path to `test-generator`.
3. **Check:** run lint, the type check and the new spec. On a failure, give the reason back to
   `test-generator`. Do not change the expectation yourself.
4. **Break:** keep a copy of the spec, then let `test-verifier` break one action. Run the spec:
   it must fail on the intended assertion. Put the copy back and run the spec again: it must
   pass.
5. **Review:** run `test-reviewer` on the changed files and fix the Blocking findings.

## Definition of done

Do not report work as done without the output of:

1. `npx playwright test --project=<ui|api> --repeat-each=3` — all green, run once at the end.
2. `npm run typecheck`, `npx eslint . --max-warnings=0` and `npx prettier --check .` — clean.
3. The `test-reviewer` agent run on the changed files — Blocking findings fixed, the rest answered.

Report what you ran and what it printed. "Should pass" is not a result.

## Where Claude Code loads this from

This directory is a complete Claude Code project: `CLAUDE.md`, `.claude/settings.json` (hooks
and permissions), `.claude/agents`, `.claude/skills` and `.mcp.json`. Start Claude Code here
(`cd tests && claude`) for test work: then all of it loads, and so does `../CLAUDE.md`.

From the repository root, this file and the two skills load when a file under `tests/` is
first read, and the root `.claude/settings.json` runs the same two hooks. The agents and the
Playwright MCP server do not load from the root.
