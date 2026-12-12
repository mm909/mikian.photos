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
# (Until 2026-12-11 production iOS was left out: it held the build in App
# Review. The App Store approved it; build 8 takes updates like the rest.)
#
# Run from mobile/ on a clean checkout of main, one publish at a time, with
# no .env.local present (it would point the update at a laptop).
#
#   bash scripts/ota.sh "What changed"
set -euo pipefail
msg="${1:?say what changed}"
cd "$(dirname "$0")/.."
if [ -e .env.local ]; then echo "ota: remove mobile/.env.local first" >&2; exit 1; fi
npx eas-cli@latest update --channel preview --environment preview --message "$msg" --non-interactive
npx eas-cli@latest update --channel production --environment production --message "$msg" --non-interactive
