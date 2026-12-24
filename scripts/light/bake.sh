#!/bin/sh
# Works out the light of the hall again and writes public/room/light*.
# Needs g++, Python 3 with numpy and Pillow, and a few minutes.
set -e
here=$(cd "$(dirname "$0")" && pwd)
room="$here/../../public/room"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp "$here/chair.mjs" "$work"
(cd "$work" && npm install --silent --no-save --prefix . @gltf-transform/core@4 @gltf-transform/extensions@4 meshoptimizer@1)
node "$work/chair.mjs" "$room/objects.glb" "$work/chair.txt"
g++ -O3 -march=native -ffast-math -fopenmp -o "$work/bake" "$here/bake.cpp"
mkdir "$work/out"
for job in floor1 floor2 walls volume chairs; do "$work/bake" "$work/out" "$work/chair.txt" $job; done
python3 "$here/pack.py" "$work/out" "${1:-$room}"
