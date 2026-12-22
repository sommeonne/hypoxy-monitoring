#!/usr/bin/env bash
# Stop hook: type-check the e2e workspace when the agent is about to finish.
# Runs here, not after every edit, because the tree is often inconsistent mid-change.
# Does nothing when no file under tests/ differs from the last commit.
# Input:  hook payload as JSON on stdin; stop_hook_active is true when the agent
#         is already continuing because of a stop hook (guards against a loop).
# Output: exit 0 = nothing to say; exit 2 = stderr is fed back and the agent continues.
set -u
. "$(dirname "$0")/lib.sh"

TSC="$NODE_MODULES/.bin/tsc"
command -v node >/dev/null 2>&1 || exit 0   # Node.js not installed: do not block
[ -x "$TSC" ] || exit 0                     # dependencies not installed yet: do not block

[ "$(payload_field stop_hook_active)" = "true" ] && exit 0

cd "$TESTS_DIR" || exit 0
if command -v git >/dev/null 2>&1 && git rev-parse --git-dir >/dev/null 2>&1; then
  [ -n "$(git status --porcelain --untracked-files=all -- . 2>/dev/null)" ] || exit 0
fi

if ! OUTPUT="$("$TSC" -p tsconfig.json --noEmit 2>&1)"; then
  {
    echo "TypeScript errors in tests/. Fix them before finishing:"
    echo "$OUTPUT"
  } >&2
  exit 2
fi
exit 0
