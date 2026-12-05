#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! command -v npm >/dev/null || ! node -e 'process.exit([20,22,24].includes(Number(process.versions.node.split(".")[0]))?0:1)'; then
  echo "Install Node.js 24 from https://nodejs.org, then open this launcher again."
  read -r -p "Press Return to close. " unused
  exit 1
fi
if ! (cd server && test -f node_modules/.eggdrop-preview-lock && cmp -s package-lock.json node_modules/.eggdrop-preview-lock); then
  echo "Installing the game's dependencies. The first launch needs internet."
  (cd server && npm ci && cp package-lock.json node_modules/.eggdrop-preview-lock) || { read -r -p "Installation failed. Press Return to close. " unused; exit 1; }
fi
exec node preview/start.cjs
