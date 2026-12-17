#!/bin/sh
set -eu

cd /workspace/website
npm run dev -- --hostname 0.0.0.0 --port 3000 &
website_pid=$!

cd /workspace/backoffice
npm run dev -- --hostname 0.0.0.0 --port 3001 &
backoffice_pid=$!

stop_apps() {
  kill "$website_pid" "$backoffice_pid" 2>/dev/null || true
  wait "$website_pid" "$backoffice_pid" 2>/dev/null || true
}

trap stop_apps INT TERM

# If either app exits, stop the other one and propagate its exit status.
set +e
wait -n "$website_pid" "$backoffice_pid"
status=$?
set -e
stop_apps
exit "$status"
