#!/usr/bin/env bash
# More for the machine that machine.sh has made: things nobody uses, and beside each of them one that
# looks the same and is used. Everything in here is made up and made here; nothing is downloaded.
#   sudo --preserve-env=GITHUB_ACTIONS bash tests/care/linux/hidden.sh
set -euo pipefail
export LC_ALL=C DEBIAN_FRONTEND=noninteractive
[ "${GITHUB_ACTIONS:-}" = true ] && [ "$(id -u)" = 0 ] || exit 1
U=ubuntu; H=/home/$U
step() { printf '\n== %s (%ss)\n' "$1" "$SECONDS"; }
fill() { mkdir -p "$(dirname "$2")"; head -c "$1" /dev/urandom > "$2"; }

step 'How this disk keeps the time of reading'
grep ' / / ' /proc/self/mountinfo | cut -c1-160

step 'Versions of Node: one nobody uses, one only a cron line names, one only the saved list of PM2 names, one a link leads to'
n=$H/.nvm/versions/node
for v in v16.20.2 v18.20.4 v20.11.1 v21.7.3; do mkdir -p "$n/$v/bin" "$n/$v/lib/node_modules/npm"; cp "$n/v22.22.2/bin/node" "$n/$v/bin/node"; echo '{"name":"npm"}' > "$n/$v/lib/node_modules/npm/package.json"; done
chown -R "$U:$U" "$n"
printf '7 4 * * 0 %s %s/v18.20.4/bin/node /usr/local/share/weekly.js\n' "$U" "$n" > /etc/cron.d/weekly-node
ln -sfn "$n/v21.7.3/bin/node" /usr/local/bin/node21

step 'Packages nobody asked for any more: a small one, one a program runs from, an old kernel and the one that runs after the next start'
deb() {   # name, version, bytes, file
  local d; d=$(mktemp -d); mkdir -p "$d/DEBIAN"; fill "$3" "$d$4"
  printf 'Package: %s\nVersion: %s\nArchitecture: arm64\nMaintainer: test <test@example.com>\nInstalled-Size: %s\nDescription: made up\n' "$1" "$2" "$(( $3 / 1024 ))" > "$d/DEBIAN/control"
  chmod 755 "$d" "$d/DEBIAN"; dpkg-deb -b "$d" /tmp/one.deb >/dev/null; dpkg -i /tmp/one.deb >/dev/null; apt-mark auto "$1" >/dev/null; rm -rf "$d" /tmp/one.deb
}
deb made-up-lib 1.0 6000000 /usr/lib/made-up/lib.so
deb made-up-runs 1.0 6000000 /usr/lib/made-up-runs/data
deb linux-image-5.4.0-1-made-up 5.4.0-1.1 6000000 /boot/vmlinuz-5.4.0-1-made-up
deb linux-image-9.9.0-1-made-up 9.9.0-1.1 6000000 /boot/vmlinuz-9.9.0-1-made-up
cp /bin/sleep /usr/lib/made-up-runs/runs
apt-get -s autoremove | grep -E '^Remv' || true
uname -r; dpkg -l 'linux-image*' | grep '^.i' | awk '{print $2, $3}' || true

step 'Crash dumps, and things that only have that name'
mkdir -p /var/crash; fill 5000000 /var/crash/_usr_bin_made-up.1000.crash
python3 - <<'END'
import os, struct
head = b'\x7fELF\x02\x01\x01' + b'\0' * 9 + struct.pack('<HHI', 4, 183, 1)          # the head of a dump of memory, arm64
for p in ('/home/ubuntu/sid-be/core.4711', '/home/ubuntu/core'): open(p, 'wb').write(head + os.urandom(5_000_000))
open('/home/ubuntu/sid-be/core', 'wb').write(os.urandom(5_000_000))                # no dump, whatever it is called
END
fill 3000000 "$H/core-business/core/notes.txt"; fill 2000000 "$H/sid-be/data/ml/core"
chown -R "$U:$U" "$H/core" "$H/core-business" "$H/sid-be/core" "$H/sid-be/core.4711" "$H/sid-be/data/ml/core"

step 'Models in the caches: one not read for months, one the code names, one read yesterday'
c=$H/.cache/huggingface/hub
model() { local m=$c/models--$1; fill "$2" "$m/blobs/made-up-$3"; mkdir -p "$m/snapshots/abc" "$m/refs"; echo abc > "$m/refs/main"; ln -sfn "../../blobs/made-up-$3" "$m/snapshots/abc/model.safetensors"; }
model someone--forgotten 30000000 1; model someone--named-in-code 20000000 2; model someone--read-yesterday 20000000 3
fill 20000000 "$H/.cache/torch/hub/checkpoints/forgotten.pth"
find "$c" "$H/.cache/torch" -exec touch -h -d '90 days ago' {} +
touch -a -d yesterday "$c/models--someone--read-yesterday/blobs/made-up-3"
chown -hR "$U:$U" "$H/.cache/huggingface" "$H/.cache/torch"

step 'Docker: pictures of a container that runs, of one that was stopped, of one that never ran, and two of none'
if systemctl start docker 2>/dev/null && docker info >/dev/null 2>&1; then
  printf '#include <unistd.h>\nint main(void){for(;;)pause();}\n' > /tmp/w.c; gcc -static -O1 -o /tmp/wait /tmp/w.c
  picture() { local d; d=$(mktemp -d); cp /tmp/wait "$d/wait"; head -c "$2" /dev/urandom > "$d/data"; mkdir "$d/in"; tar -C "$d" -c . | docker import -c 'CMD ["/wait"]' - "$1" >/dev/null; rm -rf "$d"; }
  docker images -a; docker ps -a; docker volume ls
  picture care/runs:1 4000000; picture care/stopped:1 4000000; picture care/created:1 4000000; picture care/nobody:1 40000000; picture care/old:1 10000000; picture care/old:1 10000000      # the first `old` has no name any more
  docker volume create care-kept >/dev/null; docker volume create care-alone >/dev/null
  echo precious > "$(docker volume inspect -f '{{.Mountpoint}}' care-alone)/only-copy"
  docker run -d --name care-runs --restart=no -v care-kept:/in care/runs:1 >/dev/null
  docker run -d --name care-stopped care/stopped:1 >/dev/null; docker kill care-stopped >/dev/null
  docker create --name care-created care/created:1 >/dev/null
  docker ps -a; docker images -a
else echo 'NO DOCKER HERE'; fi

step 'Ready'
systemctl reset-failed 2>/dev/null || true; df -h / | tail -1
