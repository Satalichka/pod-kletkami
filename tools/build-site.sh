#!/bin/sh
# Wraps pod-kletkami.html into a full HTML page with src/, sprites/ and ui/ next to it, for local testing and publishing.
# Usage: tools/build-site.sh <out-dir>   then: cd <out-dir> && python3 -m http.server 8766 --bind 127.0.0.1
HERE="$(cd "$(dirname "$0")/.." && pwd)"; OUT="${1:-/tmp/pk-site}"; mkdir -p "$OUT"
{ printf '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>\n'; cat "$HERE/pod-kletkami.html"; printf '\n</body></html>\n'; } > "$OUT/index.html"
rm -rf "$OUT/src" "$OUT/sprites" "$OUT/ui"; cp -R "$HERE/src" "$HERE/sprites" "$HERE/ui" "$OUT/"
echo "built $OUT"
