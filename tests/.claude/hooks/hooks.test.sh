#!/usr/bin/env bash
# Tests for the agent hooks. Run from anywhere: bash tests/.claude/hooks/hooks.test.sh
# Each case pipes a hook payload into a hook and checks the exit code
# (0 = nothing to say, 2 = feed stderr back to the agent).
set -u

HOOKS="$(cd "$(dirname "$0")" && pwd -P)"
TESTS="$(cd "$HOOKS/../.." && pwd -P)"
REPO="$(cd "$TESTS/.." && pwd -P)"

LINT="$HOOKS/lint-edited.sh"
TYPECHECK="$HOOKS/typecheck.sh"

CLEAN="$TESTS/specs/ui/hook-probe-clean.spec.ts"
BAD="$TESTS/specs/ui/hook-probe-bad.spec.ts"
SPACED="$TESTS/specs/ui/hook probe spaced.spec.ts"
NO_AWAIT="$TESTS/specs/ui/hook-probe-no-await.spec.ts"
LAYERS="$TESTS/specs/ui/hook-probe-layers.spec.ts"
TEXT_LOCATOR="$TESTS/src/ui/pages/HookProbePage.ts"
TYPE_ERR="$TESTS/src/hook-probe-type-error.ts"
STDERR_FILE="$(mktemp)"
OUTSIDE_DIR="$(mktemp -d)"
OUTSIDE="$OUTSIDE_DIR/outside.spec.ts"   # a real, bad file that is not in the repository
IN_REPO="$REPO/scripts/hook-probe.ts"    # a bad file in the repository, outside tests/

cleanup() {
  rm -f "$CLEAN" "$BAD" "$SPACED" "$NO_AWAIT" "$LAYERS" "$TEXT_LOCATOR" "$TYPE_ERR" "$IN_REPO" "$STDERR_FILE"
  rm -rf "$OUTSIDE_DIR"
}
trap cleanup EXIT

cat > "$CLEAN" <<'TS'
import { expect, test } from '@ui/fixtures';

test('clean probe', async ({ page }) => {
  await expect(page).toHaveURL(/.*/);
});
TS

cat > "$BAD" <<'TS'
import { expect, test } from '@ui/fixtures';

test('bad probe', async ({ page }) => {
  await page.waitForTimeout(1);
  await expect(page).toHaveURL(/.*/);
});
TS
cp "$BAD" "$SPACED"
cp "$BAD" "$OUTSIDE"
cp "$BAD" "$IN_REPO"

cat > "$NO_AWAIT" <<'TS'
import { expect, test } from '@ui/fixtures';

test('missing await probe', async ({ loginPage, page }) => {
  loginPage.open();
  await expect(page).toHaveURL(/.*/);
});
TS

cat > "$LAYERS" <<'TS'
import { expect, test } from '@ui/fixtures';

test('layering probe', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Add' })).toBeVisible();
});
TS

cat > "$TEXT_LOCATOR" <<'TS'
import type { Locator, Page } from '@playwright/test';

export class HookProbePage {
  readonly note: Locator;

  constructor(page: Page) {
    this.note = page.getByText('A note');
  }
}
TS

failures=0

# run_case <name> <hook> <payload> <expected exit> [<text expected in stderr>]
run_case() {
  local name="$1" hook="$2" payload="$3" want="$4" grep_for="${5:-}"
  local got
  printf '%s' "$payload" | bash "$hook" 2>"$STDERR_FILE" >/dev/null
  got=$?
  if [ "$got" -ne "$want" ]; then
    echo "FAIL $name (exit $got, expected $want)"; failures=$((failures + 1)); return
  fi
  if [ -n "$grep_for" ] && ! grep -q "$grep_for" "$STDERR_FILE"; then
    echo "FAIL $name (stderr lacks '$grep_for')"; failures=$((failures + 1)); return
  fi
  echo "ok   $name"
}

payload() { printf '{"tool_name":"Edit","tool_input":{"file_path":"%s"}}' "$1"; }

# The hooks must work from both start directories: tests/ and the repository root.
for START in "$TESTS" "$REPO"; do
  cd "$START" || exit 1
  export CLAUDE_PROJECT_DIR="$START"
  echo "--- session started in $START"

  run_case "1 lint: clean spec"                 "$LINT" "$(payload "$CLEAN")" 0
  run_case "2 lint: waitForTimeout"             "$LINT" "$(payload "$BAD")" 2 "no-wait-for-timeout"
  run_case "3 lint: missing await"              "$LINT" "$(payload "$NO_AWAIT")" 2 "no-floating-promises"
  run_case "4 lint: locator built in a spec"    "$LINT" "$(payload "$LAYERS")" 2 "Specs must not build locators"
  run_case "5 lint: text locator in a page"     "$LINT" "$(payload "$TEXT_LOCATOR")" 2 "role, a label or a test id"
  run_case "6 lint: path with spaces"           "$LINT" "$(payload "$SPACED")" 2 "no-wait-for-timeout"
  run_case "7 lint: not a TypeScript file"      "$LINT" "$(payload "$TESTS/CLAUDE.md")" 0
  run_case "8 lint: file outside the repo"      "$LINT" "$(payload "$OUTSIDE")" 0
  run_case "9 lint: file outside tests/"        "$LINT" "$(payload "$IN_REPO")" 0
  run_case "10 lint: file does not exist"       "$LINT" "$(payload "$TESTS/specs/ui/missing.spec.ts")" 0
  run_case "11 lint: empty payload"             "$LINT" "{}" 0
  HOOK_NODE_MODULES=/nonexistent \
  run_case "12 lint: node_modules missing"      "$LINT" "$(payload "$BAD")" 0
done

# Keep the tree type-clean for the typecheck cases: the probes above are lint errors only,
# but the page-object probe is an unused class and the specs are not needed any more.
rm -f "$BAD" "$SPACED" "$NO_AWAIT" "$LAYERS" "$TEXT_LOCATOR" "$IN_REPO"

for START in "$TESTS" "$REPO"; do
  cd "$START" || exit 1
  export CLAUDE_PROJECT_DIR="$START"
  echo "--- session started in $START"

  rm -f "$TYPE_ERR"
  run_case "13 typecheck: clean tree"           "$TYPECHECK" '{"stop_hook_active":false}' 0
  printf "export const n: number = 'x';\n" > "$TYPE_ERR"
  run_case "14 typecheck: type error"           "$TYPECHECK" '{"stop_hook_active":false}' 2 "TS2322"
  run_case "15 typecheck: already continuing"   "$TYPECHECK" '{"stop_hook_active":true}' 0
  HOOK_NODE_MODULES=/nonexistent \
  run_case "16 typecheck: node_modules missing" "$TYPECHECK" '{"stop_hook_active":false}' 0
done

if [ "$failures" -gt 0 ]; then
  echo "$failures case(s) failed"; exit 1
fi
echo "all hook cases passed"
