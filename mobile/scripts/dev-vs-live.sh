#!/usr/bin/env bash
# WHAT ROW DEV HAS THAT THE STORE APP DOES NOT (owner, 2026-12-11: "Is there a
# way for me to keep track of changes that are in dev but not in live?").
#
# Reads the commit of the newest update on each channel (EAS keeps it with
# every update) and lists the app commits between them: in dev (preview),
# not yet live (production). Nothing listed means they match.
#
#   bash scripts/dev-vs-live.sh
set -euo pipefail
cd "$(dirname "$0")/.."
commit_of() {
  local group
  group=$(npx eas-cli@latest update:list --branch "$1" --limit 1 --non-interactive --json 2>/dev/null |
    node -e "const j=JSON.parse(require('fs').readFileSync(0));const a=j.currentPage||j;process.stdout.write(a[0]?.group??'')")
  [ -n "$group" ] || { echo ""; return; }
  npx eas-cli@latest update:view "$group" --json 2>/dev/null |
    node -e "const j=JSON.parse(require('fs').readFileSync(0));process.stdout.write((j[0]||{}).gitCommitHash||'')"
}
dev=$(commit_of preview)
live=$(commit_of production)
echo "dev (preview):     ${dev:0:8}"
echo "live (production): ${live:0:8}"
git fetch -q origin
if [ "$dev" = "$live" ]; then echo "Dev and live are the same code."; exit 0; fi
echo
echo "In dev, not live (app commits):"
git log --oneline "$live..$dev" -- . ':!store' ':!*.md' || true
behind=$(git log --oneline "$dev..$live" -- . 2>/dev/null | wc -l)
[ "$behind" -gt 0 ] && echo && echo "(Live also has $behind app commit(s) dev does not.)"
exit 0
