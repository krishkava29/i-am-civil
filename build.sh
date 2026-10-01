#!/usr/bin/env bash
# Rebuilds I AM CIVIL from script.txt: timeline → score → frames → out/I_AM_CIVIL.mp4
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules ] || npm install
node timeline.mjs
python3 music.py
node render.mjs "$@"
