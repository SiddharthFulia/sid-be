#!/usr/bin/env bash
# Two made-up snaps without a program in them: `care-two` in two versions, so the older one is switched
# off, and `care-off`, whose only version somebody switched off on purpose. machine.sh runs this.
set -euo pipefail
[ "${GITHUB_ACTIONS:-}" = true ] && [ "$(id -u)" = 0 ] || exit 1
command -v snap >/dev/null && command -v mksquashfs >/dev/null
make() { # make <name> <version>
  local d; d=$(mktemp -d); mkdir -p "$d/meta"
  printf 'name: %s\nversion: "%s"\nsummary: made up\ndescription: made up\ntype: app\nbase: none\narchitectures: [all]\n' "$1" "$2" > "$d/meta/snap.yaml"
  head -c 3000000 /dev/urandom > "$d/data"; chmod 755 "$d" "$d/meta"
  mksquashfs "$d" "/tmp/$1-$2.snap" -noappend -comp xz -no-fragments -all-root -no-xattrs -quiet -no-progress >/dev/null
  timeout 90 snap install --dangerous "/tmp/$1-$2.snap"; rm -rf "$d" "/tmp/$1-$2.snap"
}
timeout 60 snap wait system seed.loaded
make care-two 1; make care-two 2; make care-off 1
timeout 60 snap disable care-off
snap list --all
