#!/usr/bin/env bash
# Tight availability probe for the loopback content API.
#
#   ./scripts/probe-api.sh <seconds> [url]
#
# Cheap enough to run every 100ms, so a sub-second reload gap shows up.
set -u

DURATION="${1:-60}"
URL="${2:-http://127.0.0.1:4040/health}"

end=$(( $(date +%s%3N) + DURATION * 1000 ))
total=0
bad=0

while [ "$(date +%s%3N)" -lt "$end" ]; do
  ts=$(date +%H:%M:%S.%3N)
  code=$(curl -s -o /dev/null -w '%{http_code}' -m 3 "$URL")
  rc=$?
  total=$(( total + 1 ))
  if [ "$code" != "200" ]; then
    bad=$(( bad + 1 ))
    echo "$ts  API=$code rc=$rc  <-- NOT OK"
  fi
  sleep 0.1
done

echo "---"
echo "samples=$total  failures=$bad"
