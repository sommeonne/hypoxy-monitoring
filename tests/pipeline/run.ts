/**
 * Test-case pipeline: a text test case in, a verified Playwright test out.
 *
 *   npm run pipeline -- pipeline/cases/<name>.md
 *   npm run pipeline -- --dry-run pipeline/cases/<name>.md [more cases]
 *
 * Phases: intake → explore → generate → static checks → run → prove it can fail → review → report.
 * The agent phases are headless Claude Code sessions with `tests/` as their working directory.
 * Every pass/fail decision is made here, by running lint, the type checker and the test itself;
 * no agent grades its own work.
 *
 * `--dry-run` starts no session and changes no file: it checks the case files and the set-up,
 * and prints what each phase would run.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { agentArgs, modelFor, runAgent, type AgentOptions } from './agent';
import { readCase } from './case';
import { writeReport } from './report';
import { TESTS_DIR, run, tail } from './shell';
import type { PhaseRecord, TestCase, Verdict } from './types';

const MAX_GENERATIONS = 3;
const USAGE = 'Usage: npm run pipeline -- [--dry-run] <path to a test case file>';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
// npm runs the script in tests/; INIT_CWD is where the person typed the command.
const invokedFrom = process.env.INIT_CWD ?? process.cwd();
const casePaths = args
  .filter((arg) => !arg.startsWith('--'))
  .map((arg) => resolve(invokedFrom, arg));

if (casePaths.length === 0 || (!dryRun && casePaths.length !== 1)) {
  console.error(USAGE);
  process.exit(2);
}

const inTests = (path: string): string => join(TESTS_DIR, path);
const specPathFor = (testCase: TestCase): string =>
  `specs/${testCase.target}/generated/${testCase.slug}.spec.ts`;

// ------------------------------------------------------------ the agent phases
function explorerOptions(testCase: TestCase): AgentOptions {
  return {
    agent: 'test-explorer',
    browser: testCase.target === 'ui',
    prompt: `Explore this test case in the running application and report what you find.\n\n${testCase.source}`,
    allowedTools: ['Read', 'Grep', 'Glob', 'Bash(curl:*)', 'mcp__playwright__*'],
  };
}

function generatorOptions(
  testCase: TestCase,
  specPath: string,
  exploration: string,
  feedback: string,
): AgentOptions {
  return {
    agent: 'test-generator',
    canEdit: true,
    prompt: [
      `Write the Playwright test for this case at \`${specPath}\`.`,
      `\n## The case\n\n${testCase.source}`,
      `\n## What the explorer found in the running application\n\n${exploration}`,
      feedback ? `\n## Your previous attempt was rejected\n\n${feedback}` : '',
    ].join('\n'),
    allowedTools: [
      'Read',
      'Grep',
      'Glob',
      'Edit',
      'Write',
      'Bash(npm run typecheck:*)',
      'Bash(npx eslint:*)',
      'Bash(npx playwright test:*)',
    ],
  };
}

function verifierOptions(specPath: string): AgentOptions {
  return {
    agent: 'test-verifier',
    canEdit: true,
    prompt: `Break one action in \`${specPath}\` as your instructions describe, then stop. Do not restore it.`,
    allowedTools: ['Read', 'Edit'],
  };
}

function reviewerOptions(testCase: TestCase, files: string[]): AgentOptions {
  return {
    agent: 'test-reviewer',
    prompt: `Changed files to review:\n${files.map((file) => `- ${file}`).join('\n')}\n\nThe test was generated from this case; check that it asserts the expected result as written.\n\n${testCase.source}`,
    allowedTools: ['Read', 'Grep', 'Glob'],
  };
}

// -------------------------------------------------------------------- dry run
if (dryRun) {
  const problems: string[] = [];
  const cases: TestCase[] = [];
  for (const path of casePaths) {
    try {
      cases.push(readCase(path));
    } catch (error) {
      problems.push(error instanceof Error ? error.message : String(error));
    }
  }

  for (const testCase of cases) {
    const specPath = specPathFor(testCase);
    const phases = [
      explorerOptions(testCase),
      generatorOptions(testCase, specPath, '<the report of the explorer>', ''),
      verifierOptions(specPath),
      reviewerOptions(testCase, [specPath]),
    ];
    console.log(`\n${testCase.title}`);
    console.log(`  case    ${testCase.path}`);
    console.log(`  target  ${testCase.target}, ${String(testCase.steps.length)} steps`);
    console.log(
      `  spec    ${specPath}${existsSync(inTests(specPath)) ? ' (exists: a run replaces it)' : ''}`,
    );
    console.log(`  report  pipeline/runs/${testCase.slug}/report.md`);
    for (const options of phases) {
      // Everything but the prompt: `-p <prompt>` are the first two arguments.
      const flags = agentArgs(options).slice(2).join(' ');
      console.log(
        `  ${options.agent} (${modelFor(options.agent)}, prompt of ${String(options.prompt.length)} characters)`,
      );
      console.log(`    claude -p <prompt> ${flags}`);
      if (!existsSync(inTests(`.claude/agents/${options.agent}.md`))) {
        problems.push(`.claude/agents/${options.agent}.md does not exist`);
      }
    }
  }

  try {
    JSON.parse(readFileSync(inTests('.mcp.json'), 'utf8'));
  } catch {
    problems.push('.mcp.json is missing or is not JSON: the explorer gets no browser');
  }
  const cli = run('claude', ['--version']);
  if (!cli.ok) problems.push('the `claude` command is not on PATH');
  const dirty = run('git', ['status', '--porcelain', '--untracked-files=all', '--', '.']).output;
  if (dirty)
    problems.push(
      `the working tree under tests/ is not clean; a real run refuses to start:\n${dirty}`,
    );

  console.log(`\nClaude Code: ${cli.ok ? cli.output : 'not found'}`);
  console.log('Script phases: npx eslint . --max-warnings=0; npm run typecheck;');
  console.log('  npx playwright test <spec> --project=<target> --repeat-each=3 --reporter=line');
  if (problems.length > 0) {
    console.error(
      `\nDry run found ${String(problems.length)} problem(s):\n- ${problems.join('\n- ')}`,
    );
    process.exit(1);
  }
  console.log('\nDry run: no session started, no file changed. No problems found.');
  process.exit(0);
}

// ---------------------------------------------------------------- 1. intake
const records: PhaseRecord[] = [];
const log = (record: PhaseRecord): void => {
  records.push(record);
  const cost =
    record.costUsd === undefined ? '' : `, ${record.model ?? ''} $${record.costUsd.toFixed(2)}`;
  console.log(
    `[${record.phase}${record.attempt > 1 ? ` #${String(record.attempt)}` : ''}] ${record.status} ` +
      `(${record.seconds.toFixed(0)}s${cost}) ${record.note}`,
  );
};

let testCase: TestCase;
try {
  testCase = readCase(casePaths[0] ?? '');
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(2);
}

// The pipeline restores files under tests/ when a case is rejected, so tests/ must start clean.
const dirtyAtStart = run('git', [
  'status',
  '--porcelain',
  '--untracked-files=all',
  '--',
  '.',
]).output;
if (dirtyAtStart) {
  console.error(
    `Commit your changes under tests/ first. The working tree is not clean:\n${dirtyAtStart}`,
  );
  process.exit(2);
}
// Files outside tests/ are never restored: somebody may be working on the application.
const outsideAtStart = changedOutside();

const specPath = specPathFor(testCase);
const runDir = `pipeline/runs/${testCase.slug}`;
rmSync(inTests(runDir), { recursive: true, force: true });
mkdirSync(inTests(runDir), { recursive: true });
log({
  phase: 'intake',
  attempt: 1,
  status: 'passed',
  seconds: 0,
  note: `${String(testCase.steps.length)} steps, target ${testCase.target}`,
});

// --------------------------------------------------------------- 2. explore
const exploration = runAgent(explorerOptions(testCase));
writeFileSync(inTests(`${runDir}/exploration.md`), exploration.text);
const explored = exploration.verdict ?? 'UNKNOWN';
log({
  phase: 'explore',
  attempt: 1,
  status: exploration.ok && explored !== 'UNKNOWN' ? 'passed' : 'failed',
  seconds: exploration.seconds,
  costUsd: exploration.costUsd,
  model: exploration.model,
  note: `the explorer's finding: ${explored}`,
});

// ------------------------------------------------- 3–7. generate and verify
let verdict: Verdict = 'NOT_GENERATED';
let evidence = '';
let feedback = '';

for (let attempt = 1; attempt <= MAX_GENERATIONS && explored !== 'BLOCKED'; attempt++) {
  // 3. generate
  const generated = runAgent(generatorOptions(testCase, specPath, exploration.text, feedback));
  const wroteSpec = existsSync(inTests(specPath));
  log({
    phase: 'generate',
    attempt,
    status: generated.ok && wroteSpec ? 'passed' : 'failed',
    seconds: generated.seconds,
    costUsd: generated.costUsd,
    model: generated.model,
    note: wroteSpec ? specPath : 'no spec file was written',
  });
  if (!wroteSpec) {
    feedback = `No file exists at ${specPath}. Write the spec there.`;
    continue;
  }

  // Scope guard: the generator may add the spec and extend src/. It may not touch existing
  // specs, configuration or the application.
  const outOfScope = changedFiles().filter((file) => file !== specPath && !file.startsWith('src/'));
  if (outOfScope.length > 0) {
    const tracked = outOfScope.filter((file) => isTracked(file));
    if (tracked.length > 0) run('git', ['checkout', '--', ...tracked]);
    log({
      phase: 'scope',
      attempt,
      status: 'failed',
      seconds: 0,
      note: `reverted changes to ${outOfScope.join(', ')}`,
    });
    feedback = `You changed files you must not touch: ${outOfScope.join(', ')}. They were reverted. Change only ${specPath} and files under src/.`;
    continue;
  }
  const outside = changedOutside().filter((line) => !outsideAtStart.includes(line));
  if (outside.length > 0) {
    // Not reverted: the change may be somebody's work in progress. A person must look.
    evidence = `files outside tests/ changed during the run and were left as they are: ${outside.join('; ')}`;
    log({ phase: 'scope', attempt, status: 'failed', seconds: 0, note: evidence });
    break;
  }

  // 4. static checks
  const lint = run('npx', ['eslint', '.', '--max-warnings=0']);
  const types = run('npm', ['run', 'typecheck']);
  const staticOk = lint.ok && types.ok;
  log({
    phase: 'static checks',
    attempt,
    status: staticOk ? 'passed' : 'failed',
    seconds: lint.seconds + types.seconds,
    note: staticOk ? 'lint and typecheck clean' : 'lint or typecheck failed',
  });
  if (!staticOk) {
    feedback = `Lint or typecheck failed:\n\n${tail(lint.ok ? types.output : lint.output)}`;
    continue;
  }

  // 5. run, three times
  const firstRun = runSpec(3);
  log({
    phase: 'run',
    attempt,
    status: firstRun.ok ? 'passed' : 'failed',
    seconds: firstRun.seconds,
    note: firstRun.ok ? 'passed 3 of 3' : failureLine(firstRun.output),
  });
  if (!firstRun.ok) {
    if (explored === 'MISMATCH') {
      // The explorer predicted this: the application does not behave as the case expects.
      // Repairing the test here would mean bending it until it passes.
      verdict = 'CASE_MISMATCH';
      evidence = failureLine(firstRun.output);
      break;
    }
    feedback = `The test failed when run:\n\n${tail(firstRun.output)}`;
    continue;
  }

  // 6. prove it can fail: the verifier breaks one action, the pipeline runs the broken test.
  const original = readFileSync(inTests(specPath), 'utf8');
  const sabotage = runAgent(verifierOptions(specPath));
  const broken = readFileSync(inTests(specPath), 'utf8');
  const touchedAssertion = changedLines(original, broken).some((line) => line.includes('expect'));
  const brokenRun = broken === original || touchedAssertion ? undefined : runSpec(1);
  writeFileSync(inTests(specPath), original); // the pipeline restores the test, not the agent
  const provenNote =
    broken === original
      ? 'the verifier changed nothing'
      : touchedAssertion
        ? 'the verifier changed an assertion, which does not count'
        : brokenRun?.ok
          ? 'the broken test still passed: it cannot fail'
          : `fails when broken: ${failureLine(brokenRun?.output ?? '')}`;
  const proven = brokenRun !== undefined && !brokenRun.ok;
  log({
    phase: 'prove it can fail',
    attempt,
    status: proven ? 'passed' : 'failed',
    seconds: sabotage.seconds + (brokenRun?.seconds ?? 0),
    costUsd: sabotage.costUsd,
    model: sabotage.model,
    note: provenNote,
  });
  if (!proven) {
    feedback = `The test could not be shown to fail (${provenNote}). Its assertions must depend on the actions in the test.`;
    continue;
  }
  const restoredRun = runSpec(1);
  if (!restoredRun.ok) {
    feedback = `After restoring the file the test failed:\n\n${tail(restoredRun.output)}`;
    log({
      phase: 'run after restore',
      attempt,
      status: 'failed',
      seconds: restoredRun.seconds,
      note: failureLine(restoredRun.output),
    });
    continue;
  }
  evidence = provenNote;

  // 7. review by the workspace's read-only reviewer agent
  const review = runAgent(reviewerOptions(testCase, changedFiles()));
  writeFileSync(inTests(`${runDir}/review-${String(attempt)}.md`), review.text);
  const blocking = !review.ok || /^Blocking\s*$/m.test(review.text);
  log({
    phase: 'review',
    attempt,
    status: blocking ? 'failed' : 'passed',
    seconds: review.seconds,
    costUsd: review.costUsd,
    model: review.model,
    note: !review.ok
      ? 'the review session failed'
      : blocking
        ? 'blocking findings'
        : 'no blocking findings',
  });
  if (blocking && attempt < MAX_GENERATIONS) {
    feedback = `The reviewer has blocking findings:\n\n${review.text}`;
    continue;
  }
  if (!blocking) verdict = 'VERIFIED';
  break;
}

// ---------------------------------------------------------------- 8. report
if (verdict !== 'VERIFIED') {
  // A rejected test must not stay in the suite. Keep it with the run for inspection,
  // as a text file so that neither the type checker nor ESLint picks it up.
  if (existsSync(inTests(specPath))) {
    renameSync(inTests(specPath), inTests(`${runDir}/rejected.spec.ts.txt`));
  }
  const tracked = changedFiles().filter((file) => isTracked(file));
  if (tracked.length > 0) run('git', ['checkout', '--', ...tracked]);
  // tests/ was clean at the start, so every untracked file here came from this run.
  run('git', ['clean', '-fdq', '--', 'src', dirname(specPath)]);
}

const reportPath = writeReport({ testCase, verdict, evidence, records, specPath, runDir });
console.log(`\n${verdict} — report: tests/${reportPath}`);
process.exit(verdict === 'VERIFIED' ? 0 : 1);

// ------------------------------------------------------------------ helpers
function runSpec(repeat: number) {
  return run('npx', [
    'playwright',
    'test',
    specPath,
    `--project=${testCase.target}`,
    `--repeat-each=${String(repeat)}`,
    '--reporter=line',
  ]);
}

/** `git status` lines as [path from the repository root, whole line]. */
function statusLines(scope: string): [string, string][] {
  return run('git', ['status', '--porcelain', '--untracked-files=all', '--', scope])
    .output.split('\n')
    .map((line): [string, string] => [
      /^\s*\S{1,2}\s+(.+)$/.exec(line)?.[1]?.trim() ?? '',
      line.trim(),
    ])
    .filter(([file]) => file !== '');
}

/** Paths under tests/ that differ from the last commit, new files included, relative to tests/. */
function changedFiles(): string[] {
  const prefix = run('git', ['rev-parse', '--show-prefix']).output;
  return statusLines('.')
    .map(([file]) => (file.startsWith(prefix) ? file.slice(prefix.length) : file))
    .filter((file) => !file.startsWith('pipeline/runs/'));
}

/** `git status` lines of files outside tests/. */
function changedOutside(): string[] {
  return statusLines(':(top)')
    .filter(([file]) => !file.startsWith(run('git', ['rev-parse', '--show-prefix']).output))
    .map(([, line]) => line);
}

function isTracked(file: string): boolean {
  return run('git', ['ls-files', '--error-unmatch', '--', file]).ok;
}

/** Lines present in one version and not the other. */
function changedLines(before: string, after: string): string[] {
  const a = before.split('\n');
  const b = after.split('\n');
  return [...a.filter((line) => !b.includes(line)), ...b.filter((line) => !a.includes(line))];
}

/** The first assertion or error line of a Playwright run, for the report. */
function failureLine(output: string): string {
  const lines = output.split('\n').map((line) => line.trim());
  const start = lines.findIndex((line) => line.startsWith('Error:'));
  if (start === -1) return lines.findLast(Boolean) ?? 'no output';
  const detail = lines
    .slice(start + 1, start + 12)
    .filter((line) => /^(Expected|Received|[-+] )/.test(line));
  return [lines[start], ...detail.slice(0, 2)].join(' | ').slice(0, 300);
}
