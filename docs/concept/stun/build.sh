#!/bin/sh
# Builds ../stun-demo.html from the game's own modules with changes.patch on top, in a copy: src/ of the project is not touched.
# To take the rules into the game: git apply docs/concept/stun/changes.patch (and give the key in save.js a new number).
set -e
here=$(cd "$(dirname "$0")" && pwd); root=$here/../../..; tmp=$(mktemp -d)
mkdir -p "$tmp/docs/concept"; cp -r "$root/src" "$root/assets" "$root/style.css" "$tmp/"; cp -r "$here" "$here/../duel" "$tmp/docs/concept/"
cd "$tmp"; git init -q .; git apply docs/concept/stun/changes.patch
node docs/concept/stun/build.mjs; cp docs/concept/stun-demo.html "$here/../stun-demo.html"
