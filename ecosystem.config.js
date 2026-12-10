// PM2 process definition for the HCO production deployment on the VPS.
//
//   nginx (443)  ->  127.0.0.1:3000  hco-web  (Next.js, apps/web)
//   hco-web      ->  127.0.0.1:4040  hco-api  (Express content API, apps/api)
//
// Both bind to loopback only; nginx is the single public entry point.
// Runtime secrets are NOT declared here — each app loads its own env file
// (apps/web/.env, apps/api/.env), generated from the master /root/hco/.env.
//
// Why cluster mode (2 instances each): a redeploy must not drop a request.
// In fork mode `pm2 reload` stops the single process before the replacement is
// listening, so nginx answers 502 for a fraction of a second (measured on
// 2026-10-12: 1 failure in 357 samples during a deploy). In cluster mode PM2
// shares the listening socket across workers and reloads them one at a time,
// so a sibling worker keeps serving while its peer restarts.
//
// Usage:
//   pm2 start ecosystem.config.js && pm2 save
//   pm2 reload ecosystem.config.js   # after a rebuild, rolling and downtime-free
//
// Measured (2026-10-12, ./scripts/probe-uptime.sh against a full ./deploy.sh):
//   fork mode   -> 1 failure / 357 samples (nginx answered 502 briefly)
//   cluster mode-> 0 failures / 426 samples
//
// One caveat: the daemon owns the listening socket, so changing an app's port
// or bind host cannot be applied with `reload` while the old socket is held
// (the new bind fails with EADDRINUSE). For that, `pm2 delete <app>` then
// `pm2 start ecosystem.config.js --only <app>`.
const path = require('path');

const shared = {
  autorestart: true,
  exec_mode: 'cluster',
  instances: 2,
  // Restart a worker (not the app) if one instance leaks; siblings keep serving.
  // 2026-12-10: raised 700M -> 1500M. The old limit was hit under normal load
  // (peak 774MB, both workers recycled within 30s), causing brief 502s on
  // /api/nova. The host has 7.8GB RAM, so 1.5GB per worker is safe.
  max_memory_restart: '1500M',
  kill_timeout: 5000,
  listen_timeout: 8000,
};

module.exports = {
  apps: [
    {
      ...shared,
      name: 'hco-web',
      cwd: path.join(__dirname, 'apps/web'),
      script: path.join(__dirname, 'node_modules/next/dist/bin/next'),
      args: 'start --hostname 127.0.0.1 --port 3000',
      interpreter: 'node',
      env: { NODE_ENV: 'production' },
    },
    {
      ...shared,
      name: 'hco-api',
      cwd: path.join(__dirname, 'apps/api'),
      script: path.join(__dirname, 'apps/api/dist/index.js'),
      interpreter: 'node',
      env: { NODE_ENV: 'production' },
      instances: 2,
      max_memory_restart: '350M',
    },
  ],
};
