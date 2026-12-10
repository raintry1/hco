#!/usr/bin/env bash
# Availability probe used to verify that a deploy causes no downtime.
#
#   ./scripts/probe-uptime.sh <seconds> [url]
#
# Hits the public site and the content API every 500ms and records HTTP codes
# plus wall-clock timestamps to stdout. Any non-2xx/3xx line marks an outage.
set -u

DURATION="${1:-120}"
BASE="${2:-https://hackerscolony.com}"

end=$(( $(date +%s) + DURATION ))
total=0
bad=0

while [ "$(date +%s)" -lt "$end" ]; do
  ts=$(date +%H:%M:%S.%3N)
  # curl already prints 000 (and exits non-zero) when it cannot connect.
  web=$(curl -s -o /dev/null -w '%{http_code}' -m 5 "$BASE/")
  api=$(curl -s -o /dev/null -w '%{http_code}' -m 5 http://127.0.0.1:4040/health)
  total=$(( total + 1 ))
  if [ "$web" != "200" ] || [ "$api" != "200" ]; then
    bad=$(( bad + 1 ))
    echo "$ts  WEB=$web  API=$api  <-- NOT OK"
  fi
  sleep 0.5
done

echo "---"
echo "samples=$total  failures=$bad"
