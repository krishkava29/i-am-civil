#!/usr/bin/env bash
# Rebuilds the 3D film: voice-over → timeline → score/mix → 3D frames → CIVIL_ENGINEERING_3D.mp4
#   ./build.sh                  full film (resumable: finished 10 s chunks in out/chunks are kept)
#   ./build.sh --workers=2      two browsers in parallel
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules ] || npm install
python3 -c "import kokoro_onnx, soundfile, scipy" 2>/dev/null || pip install -r requirements.txt
python3 vo.py
python3 score.py
node render.mjs "$@"
