#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js is not installed."
  echo "Download and install Node.js LTS from https://nodejs.org"
  exit 1
fi

if [ ! -d "node_modules/ws" ]; then
  echo "Installing required packages..."
  npm install
fi

echo "Starting Deal or No Deal server..."
node server.js
