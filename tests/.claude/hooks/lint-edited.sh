#!/usr/bin/env bash
# PostToolUse hook (Edit|Write): lint the one file under tests/ that the agent just changed.
# Input:  hook payload as JSON on stdin; the file is tool_input.file_path.
# Output: exit 0 = nothing to say; exit 2 = stderr is fed back to the agent.
set -u
. "$(dirname "$0")/lib.sh"

ESLINT="$NODE_MODULES/.bin/eslint"
command -v node >/dev/null 2>&1 || exit 0   # Node.js not installed: do not block
[ -x "$ESLINT" ] || exit 0                  # dependencies not installed yet: do not block

FILE="$(payload_field tool_input file_path)"
[ -n "$FILE" ] || exit 0
case "$FILE" in *.ts|*.mts|*.mjs) ;; *) exit 0 ;; esac
[ -f "$FILE" ] || exit 0

FILE_DIR="$(cd "$(dirname "$FILE")" 2>/dev/null && pwd -P)" || exit 0
case "$FILE_DIR/" in "$TESTS_DIR"/*) ;; *) exit 0 ;; esac   # only the e2e workspace
REL="${FILE_DIR#"$REPO_ROOT"/}/$(basename "$FILE")"

# ESLint runs from the repository root: the one eslint.config.mjs is there.
cd "$REPO_ROOT" || exit 0
if ! OUTPUT="$("$ESLINT" --no-warn-ignored --max-warnings=0 "$REL" 2>&1)"; then
  {
    echo "ESLint failed for $REL. Fix these before continuing:"
    echo "$OUTPUT"
  } >&2
  exit 2
fi
exit 0
