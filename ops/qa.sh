#!/usr/bin/env bash
# Runs existing Qiting tests; no model calls.
set -uo pipefail
mkdir -p artifacts
fail=0
run() {
  local name="$1"; shift
  printf '%s\n' "$name"
  local code=0
  timeout 12m "$@" >"artifacts/$name.log" 2>&1 || code=$?
  printf '%s\t%s\n' "$name" "$code" >>artifacts/results.tsv
  if [[ "$code" != 0 ]]; then fail=1; tail -n 20 "artifacts/$name.log"; fi
}
: > artifacts/results.tsv
run assets python3 ops/materialize-assets.py
if [[ "$fail" == 0 ]]; then run build npm run build; fi
if [[ "$fail" == 0 ]]; then
  run simulation npm run check
  run browser npm test
  run smoke npm run smoke
  run living npm run qa:living
  run display npm run qa:display
  run seasons npm run qa:seasons
  run acting npm run qa:acting
  run migration node migration-test.cjs
  run upgrade node upgrade-test.cjs
  run stage node stage-photo-test.cjs
  run preview node feature-smoke.cjs
  run walk node camera-walk.cjs
  run camera node camera-test.cjs
  run triage python3 ops/test_triage.py
fi
# Existing scripts write screenshots into /tmp.
for f in /tmp/review3*.png /tmp/mobile31.png; do [[ ! -f "$f" ]] || cp "$f" artifacts/; done
exit "$fail"
