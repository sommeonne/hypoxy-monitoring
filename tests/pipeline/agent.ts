import { spawnSync } from 'node:child_process';
import { z } from 'zod';
import { TESTS_DIR } from './shell';

export type AgentName = 'test-explorer' | 'test-generator' | 'test-verifier' | 'test-reviewer';

export interface AgentResult {
  ok: boolean;
  /** The agent's final message. */
  text: string;
  /** The value after "VERDICT:" on the last such line, if any. */
  verdict: string | undefined;
  seconds: number;
  costUsd: number;
  model: string;
}

export interface AgentOptions {
  /** Name of an agent defined in .claude/agents. */
  agent: AgentName;
  prompt: string;
  /** Tools the agent may use without asking. Anything else is denied in headless mode. */
  allowedTools: string[];
  /** Whether file edits are accepted. Read-only phases leave this off. */
  canEdit?: boolean;
  /** Whether the session gets the Playwright MCP browser from .mcp.json. */
  browser?: boolean;
}

/**
 * Which model each agent runs on. The two phases where quality decides the outcome
 * (writing the test, reviewing it) get the stronger model; the two mechanical ones
 * (walking the steps, breaking one action) get the faster one. The names are Claude Code
 * model aliases; set the variables to use other aliases or full model ids.
 */
const HARD = process.env.PIPELINE_MODEL_HARD ?? 'opus';
const EASY = process.env.PIPELINE_MODEL_EASY ?? 'sonnet';

const modelByAgent: Record<AgentName, string> = {
  'test-explorer': EASY,
  'test-generator': HARD,
  'test-verifier': EASY,
  'test-reviewer': HARD,
};

export function modelFor(agent: AgentName): string {
  return modelByAgent[agent];
}

/**
 * The arguments of one headless Claude Code session.
 *
 * - `--setting-sources project`: the session loads this workspace's CLAUDE.md, skills,
 *   hooks and agents, and nothing from the personal setup of whoever runs the pipeline.
 * - `--strict-mcp-config`: only the server named here loads. Only the explorer gets a browser.
 * - `dontAsk`: a tool that is not in `--allowedTools` is refused, not asked for.
 */
export function agentArgs(options: AgentOptions): string[] {
  return [
    '-p',
    options.prompt,
    '--agent',
    options.agent,
    '--model',
    modelFor(options.agent),
    '--output-format',
    'json',
    '--setting-sources',
    'project',
    '--strict-mcp-config',
    ...(options.browser ? ['--mcp-config', '.mcp.json'] : []),
    '--no-session-persistence',
    '--permission-mode',
    options.canEdit ? 'acceptEdits' : 'dontAsk',
    '--allowedTools',
    ...options.allowedTools,
  ];
}

const sessionOutputSchema = z.object({
  result: z.string().optional(),
  is_error: z.boolean().optional(),
  total_cost_usd: z.number().optional(),
});

function parseSessionOutput(stdout: string): z.infer<typeof sessionOutputSchema> | undefined {
  try {
    const parsed = sessionOutputSchema.safeParse(JSON.parse(stdout));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

/** Runs one phase as a separate headless Claude Code session in the e2e workspace. */
export function runAgent(options: AgentOptions): AgentResult {
  const started = Date.now();
  const model = modelFor(options.agent);
  const result = spawnSync('claude', agentArgs(options), {
    cwd: TESTS_DIR,
    encoding: 'utf8',
    timeout: 20 * 60_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  const seconds = (Date.now() - started) / 1000;

  const output = parseSessionOutput(result.stdout);
  if (!output) {
    return {
      ok: false,
      text: `The headless session did not return JSON.\n${result.stdout}\n${result.stderr}`,
      verdict: undefined,
      seconds,
      costUsd: 0,
      model,
    };
  }
  const text = output.result ?? '';
  const verdicts = [...text.matchAll(/^VERDICT:\s*(\S+)/gm)];
  return {
    ok: result.status === 0 && output.is_error !== true,
    text,
    verdict: verdicts.at(-1)?.[1],
    seconds,
    costUsd: output.total_cost_usd ?? 0,
    model,
  };
}
