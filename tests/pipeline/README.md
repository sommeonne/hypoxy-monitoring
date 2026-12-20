# Test-case pipeline

A text test case goes in. A Playwright test that was linted, run three times and shown to fail
when broken comes out, or a report that says why not.

```bash
cd tests
npm run pipeline -- --dry-run pipeline/cases/*.md       # free: checks the cases and the set-up
npm run pipeline -- pipeline/cases/<name>.md            # paid: starts headless Claude sessions
```

A real run needs the application at `E2E_BASE_URL` (default `http://localhost`) in demo mode,
the `claude` command, and no uncommitted change under `tests/`.

## Case format

```markdown
# Title of the case

Target: ui            (or: api)

## Steps

1. First step
2. Second step

## Expected result

What must be true at the end.
```

The file name becomes the name of the test: lowercase letters, digits and dashes.

## Phases

| # | Phase | Run by | What decides the result |
|---|---|---|---|
| 1 | Intake | script | The case has a title, a target, steps and an expected result |
| 2 | Explore | `test-explorer` agent | Its verdict: `EXECUTABLE`, `MISMATCH` or `BLOCKED` |
| 3 | Generate | `test-generator` agent | A spec exists at `specs/<target>/generated/<name>.spec.ts`, and nothing but it and `src/` changed |
| 4 | Static checks | script | `npx eslint . --max-warnings=0` and `npm run typecheck` |
| 5 | Run | script | The test passes 3 of 3 |
| 6 | Prove it can fail | `test-verifier` agent breaks one action; the script runs the test | The broken test fails, and no `expect` line was touched |
| 7 | Review | `test-reviewer` agent | No `Blocking` findings |
| 8 | Report | script | `pipeline/runs/<name>/report.md` |

Phases 3 to 7 repeat up to three times; each new attempt gets the reason for the rejection.
No agent grades its own work: the script runs the checks and restores the files.

## Verdicts

- `VERIFIED`: the test stays in `specs/<target>/generated/`. Commit it.
- `CASE_MISMATCH`: the application does not do what the case expects. The test is not
  changed to pass and is not added. Decide whether it is a bug (`../KNOWN_ISSUES.md`) or a wrong case.
- `NOT_GENERATED`: the retries ran out, or the explorer could not perform a step. Nothing is added.

For the last two, the script restores `tests/` to the last commit and keeps the rejected
attempt in `pipeline/runs/<name>/`. It never restores a file outside `tests/`: if one changed
during the run, the run stops and names it.

## Models

| Agent | Variable | Default |
|---|---|---|
| `test-generator`, `test-reviewer` | `PIPELINE_MODEL_HARD` | `opus` |
| `test-explorer`, `test-verifier` | `PIPELINE_MODEL_EASY` | `sonnet` |

The values are Claude Code model aliases or full model ids.

## How a session is started

Each agent phase is `claude -p ... --agent <name>` with `tests/` as the working directory and
`--setting-sources project`, so it loads `tests/CLAUDE.md`, the skills, the hooks and the agents
of this workspace and nothing personal. Only the explorer of a UI case gets the Playwright MCP
browser (`.mcp.json`: headless, isolated profile). A tool that is not on the phase's list is
refused. `--dry-run` prints the exact flags.
