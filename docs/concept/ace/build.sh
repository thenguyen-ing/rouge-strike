#!/bin/sh
# Builds ../ace-demo.html from the game's own modules with patch.mjs on top, in a copy: src/ of the project is not touched.
# build.sh sim [matches] = no page, only the balance numbers.
set -e
here=$(cd "$(dirname "$0")" && pwd); root=$here/../../..; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/docs/concept/duel"; cp -r "$root/src" "$root/style.css" "$root/package.json" "$root/assets" "$tmp/"; cp -r "$here" "$tmp/docs/concept/"; cp "$here"/art/out/*.webp "$tmp/assets/cards/"; cp "$here/../duel/page.html" "$tmp/docs/concept/duel/"
node "$here/patch.mjs" "$tmp"
if [ "$1" = sim ]; then node "$tmp/docs/concept/ace/sim.mjs" "${2:-400}" $3; exit; fi
node "$tmp/docs/concept/ace/build.mjs"; cp "$tmp/docs/concept/ace-demo.html" "$here/../ace-demo.html"
