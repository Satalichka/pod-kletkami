#!/bin/sh
# Copies everything the game needs to run into one folder: for publishing as an artifact or hosting anywhere static.
# The game itself needs no build: index.html loads ES modules from src/. Locally just serve the project root:
#   python3 -m http.server 8766 --bind 127.0.0.1   (opening index.html as a file does not work: browsers block modules there)
# Usage: tools/build-site.sh <out-dir>
HERE="$(cd "$(dirname "$0")/.." && pwd)"; OUT="${1:-/tmp/pk-site}"
rm -rf "$OUT"; mkdir -p "$OUT"
cp "$HERE/index.html" "$OUT/"; cp -R "$HERE/src" "$HERE/ui" "$HERE/sprites" "$OUT/"
echo "built $OUT ($(find "$OUT" -type f | wc -l | tr -d ' ') files)"
