#!/usr/bin/env bash
#
# HCO production deploy (this VPS).
#
#   nginx :443 -> 127.0.0.1:3000 (pm2: hco-web, Next.js)
#                  -> 127.0.0.1:4040 (pm2: hco-api, Express)
#
# Why the staging dance: `next build` rewrites apps/web/.next in place, while the
# running `next start` process lazily requires route files out of that same
# directory. Building over a live .next therefore makes the live site return 500
# "Cannot find module '.next/server/app/...'" for the whole build window (seen on
# 2026-10-12). So we build into .next-incoming, swap it in, and reload — the only
# gap is the two `mv`s below, not the ~60s build.
#
# Usage:  ./deploy.sh
#
set -euo pipefail

cd "$(dirname "$0")"

WEB="apps/web"
STAGE="$WEB/.next-incoming"
PREVIOUS="$WEB/.next-previous"
LIVE="$WEB/.next"

echo "==> typecheck"
npm run typecheck:web

echo "==> build api"
npm run build:api

echo "==> build web (staged, live site keeps serving)"
rm -rf "$STAGE"
( cd "$WEB" && NEXT_DIST_DIR=.next-incoming npx next build )

echo "==> swap staged build in"
rm -rf "$PREVIOUS"
[ -d "$LIVE" ] && mv "$LIVE" "$PREVIOUS"
mv "$STAGE" "$LIVE"

# Rolling reload: both apps run 2 workers in cluster mode off a socket owned by
# the PM2 daemon, so `reload` restarts one worker at a time and a sibling keeps
# serving. (In fork mode this step produced a brief nginx 502 — see the note in
# ecosystem.config.js.) Do NOT change a service's bind address as part of a
# reload: the daemon still holds the old socket and the new bind fails with
# EADDRINUSE. Delete + start the app instead.
echo "==> reload pm2 (rolling, no downtime)"
pm2 reload ecosystem.config.js --update-env

echo "==> health check"
sleep 5
curl -fsS -m 10 -o /dev/null http://127.0.0.1:3000/ \
  && echo "    web  OK" || { echo "    web  FAILED"; exit 1; }
curl -fsS -m 10 -o /dev/null http://127.0.0.1:4040/health \
  && echo "    api  OK" || { echo "    api  FAILED"; exit 1; }

# Optional proof of availability: ./scripts/probe-uptime.sh 240 against this
# deploy reported 0 failures in 426 samples (2026-10-12).
echo "==> deploy complete (previous build kept at $PREVIOUS for rollback)"
