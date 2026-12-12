#!/usr/bin/env bash
# ONE PUBLISH, EVERY PHONE, THE SAME CODE (owner, 2026-12-11: "if I update
# something on the prod version, it should definitely be updated on the dev
# version as well ... Android should just mimic all these changes for preview
# and production ... make sure they're on the exact same build").
#
# One commit of main, stamped, to all four:
#   preview     iOS and Android: ROW Dev and the internal Android build;
#   production  iOS and Android: the App Store app and the Play testers' build.
#
# DEV FIRST, WHEN HE SAYS SO (owner, 2026-12-11: "This is something where we
# can publish to just the dev first, and then we'll move to live"): --dev
# publishes to preview alone, both platforms. Then `bash scripts/dev-vs-live.sh`
# lists what dev has that live does not, and a plain run of this script, from
# that same commit or a later one, makes it live.
#
# (Until 2026-12-11 production iOS was left out: it held the build in App
# Review. The App Store approved it; build 8 takes updates like the rest.)
#
# Run from mobile/ on a clean checkout of main, one publish at a time, with
# no .env.local present (it would point the update at a laptop).
#
#   bash scripts/ota.sh "What changed"         all four
#   bash scripts/ota.sh --dev "What changed"   ROW Dev (preview) only
set -euo pipefail
dev_only=false
if [ "${1:-}" = "--dev" ]; then dev_only=true; shift; fi
msg="${1:?say what changed}"
cd "$(dirname "$0")/.."
if [ -e .env.local ]; then echo "ota: remove mobile/.env.local first" >&2; exit 1; fi
npx eas-cli@latest update --channel preview --environment preview --message "$msg" --non-interactive
if [ "$dev_only" = true ]; then echo "ota: dev only; live is unchanged (scripts/dev-vs-live.sh shows the gap)"; exit 0; fi
npx eas-cli@latest update --channel production --environment production --message "$msg" --non-interactive
