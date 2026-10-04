#!/bin/sh
# Rebuild the full film from its 5 parts (macOS / Linux).
cd "$(dirname "$0")"
cat CIVIL_ENGINEERING_3D_SHORT.mp4.part0 CIVIL_ENGINEERING_3D_SHORT.mp4.part1 CIVIL_ENGINEERING_3D_SHORT.mp4.part2 > CIVIL_ENGINEERING_3D_SHORT.mp4
echo "Done: CIVIL_ENGINEERING_3D_SHORT.mp4"
