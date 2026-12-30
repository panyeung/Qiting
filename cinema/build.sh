#!/usr/bin/env bash
set -euo pipefail
dir="${1:-artifacts/v37}"
mkdir -p "$dir"
g++ -std=c++17 -Wall -O3 cinema/render.cpp -o "$dir/render" -l:libEGL.so.1 -l:libGLESv2.so.2
node cinema/scene.cjs "$dir"
node cinema/sky.cjs "$dir"
