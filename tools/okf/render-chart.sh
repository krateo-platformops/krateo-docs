#!/usr/bin/env bash
# render-chart.sh <chart dir> <output file> <error file> [helm template arguments...]
# Renders a chart so check.mjs can compare its images. A failure is written to the error file, and
# check.mjs reports it as a problem; this script exits 0 so that "warn" mode never fails a job.
set -uo pipefail
chart=${1%/} out=$2 err=$3; shift 3
: > "$out"; : > "$err"
if [ ! -f "$chart/Chart.yaml" ]; then echo "$chart/Chart.yaml does not exist" > "$err"; exit 0; fi
# Work on a copy, next to the original so that file:// dependencies still resolve.
copy=$(mktemp -d "$(dirname "$chart")/.okf-chart-XXXXXX") || exit 1
log=$(mktemp); trap 'rm -rf "$copy" "$log"' EXIT
cp -R "$chart/." "$copy/" || exit 1
# Until release, Chart.yaml holds placeholders that Helm rejects as versions.
find "$copy" -name Chart.yaml -exec sed -i.bak -e 's/CHART_VERSION/0.0.0/g' -e 's/APP_VERSION/0.0.0/g' {} \; -exec rm -f {}.bak \;
if ! { helm dependency build "$copy" > /dev/null && helm template docs-check "$copy" "$@" > "$out"; } 2> "$log"; then
  { grep -i 'error' "$log" || cat "$log"; } | tail -1 > "$err"
  [ -s "$err" ] || echo "helm failed without a message" > "$err"
fi
