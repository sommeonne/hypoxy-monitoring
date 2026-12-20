#!/usr/bin/env bash
# Shared by the hooks. They find the repository from their own location, not from
# $CLAUDE_PROJECT_DIR: that variable is the directory the session started in, which is
# tests/ in one case and the repository root in the other.

HOOKS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
TESTS_DIR="$(cd "$HOOKS_DIR/../.." && pwd -P)"
REPO_ROOT="$(cd "$TESTS_DIR/.." && pwd -P)"
NODE_MODULES="${HOOK_NODE_MODULES:-$REPO_ROOT/node_modules}"

# Prints one field of the JSON payload on stdin, or nothing. Usage: payload_field tool_input file_path
payload_field() {
  node -e '
    let raw = "";
    process.stdin.on("data", (chunk) => (raw += chunk));
    process.stdin.on("end", () => {
      try {
        let value = JSON.parse(raw);
        for (const key of process.argv.slice(1)) value = value?.[key];
        if (value !== undefined && value !== null) process.stdout.write(String(value));
      } catch { /* not JSON: print nothing */ }
    });
  ' "$@" 2>/dev/null
}
