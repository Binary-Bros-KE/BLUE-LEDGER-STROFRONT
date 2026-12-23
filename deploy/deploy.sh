#!/usr/bin/env bash
# Deploy the storefront on the VPS: latest main, clean install, build, zero-downtime pm2 reload.
# Run as evans from anywhere:  bash ~/BLUE-LEDGER-STOREFRONT/deploy/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."
git fetch -q origin
git reset -q --hard origin/main   # .env.local is git-ignored, so it survives
npm ci --no-audit --no-fund
npm run build
pm2 reload blueledger-storefront --update-env
pm2 save >/dev/null
echo "Deployed $(git log --oneline -1)"
