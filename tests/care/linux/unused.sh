#!/usr/bin/env bash
# Things nobody uses on a test machine of GitHub, each beside one of the same kind that somebody does use.
# unused.mjs runs this after machine.sh. Docker, the packages and needrestart are the real ones.
set -euo pipefail
[ "${GITHUB_ACTIONS:-}" = true ] && [ "$(id -u)" = 0 ] || exit 1
export LC_ALL=C DEBIAN_FRONTEND=noninteractive
H=/home/ubuntu; N=$H/.nvm/versions/node
fill() { mkdir -p "$(dirname "$2")"; head -c "$1" /dev/urandom > "$2"; }
# One day for all of them, so that unused.mjs can set the time of reading back to it after it has read them itself.
AGO=$(date -d '90 days ago' +%F); echo "$AGO" > /root/long-ago
old() { find "$@" -print0 | xargs -0 touch -h -d "$AGO"; }

echo '== Node: one a service names, one nobody does'
for v in v18.19.0 v20.11.1; do
  cp -a "$N/v22.22.2" "$N/$v"; rm -rf "$N/$v/lib/node_modules/pm2" "$N/$v"/bin/pm2*; old "$N/$v"
done
printf '[Unit]\nDescription=Names a version of Node\n[Service]\nEnvironment=PATH=%s/v20.11.1/bin:/usr/bin\nExecStart=/bin/sleep infinity\n[Install]\nWantedBy=multi-user.target\n' "$N" > /etc/systemd/system/names-node.service
systemctl daemon-reload; systemctl enable -q --now names-node

echo '== Reports of crashes, and a file that only has the name of one'
fill 5000000 /var/crash/_usr_bin_made-up.1000.crash
{ printf '\177ELF\002\001\001\000\000\000\000\000\000\000\000\000\004\000'; head -c 5000000 /dev/urandom; } > "$H/core.4242"
echo 'the core of it' > "$H/core"
chown ubuntu:ubuntu "$H/core" "$H/core.4242"; old /var/crash "$H/core" "$H/core.4242"

echo '== Models: one forgotten, one that was read today'
for m in forgotten-model read-today; do fill 5000000 "$H/.cache/huggingface/hub/models--org--$m/blobs/one"; done
old "$H/.cache/huggingface/hub/models--org--forgotten-model"; chown -R ubuntu:ubuntu "$H/.cache/huggingface"

echo '== Ollama: nobody has asked it for long'
old /usr/share/ollama/.ollama/models "$H/.ollama"

# Not one with a name like `sl`: that is a language too, and stands in the settings of Apache.
echo '== Packages: one nobody needs, one that cron calls, and needrestart, which would restart services by itself'
apt-get update -q >/dev/null 2>&1 || true
if apt-get install -y -q needrestart cmatrix cowsay >/dev/null 2>&1; then
  mkdir -p /etc/needrestart/conf.d; echo "\$nrconf{restart} = 'a';" > /etc/needrestart/conf.d/care-test.conf
  # What the machine itself no longer needs is looked at by itself later.
  apt-get -s autoremove | awk '$1 == "Remv" { print $2 }' > /root/of-the-machine
  xargs -r apt-mark manual < /root/of-the-machine >/dev/null
  apt-mark auto cmatrix cowsay >/dev/null
  echo '7 7 1 1 * root cowsay hello' > /etc/cron.d/calls-cowsay
  for p in $(apt-get -s autoremove | awk '$1 == "Remv" { print $2 }'); do
    dpkg -L "$p" | while IFS= read -r f; do if [ -f "$f" ]; then touch -d "$AGO" "$f"; fi; done
  done
  apt-get -s autoremove | grep '^Remv' || true
else echo 'NO PACKAGES HERE'; fi

echo '== Docker: an image a stopped container needs, one nobody needs, and a volume'
if systemctl start docker && docker pull -q busybox:1.36 && docker pull -q hello-world; then
  docker create --name stopped busybox:1.36 true; docker volume create precious
  docker run --rm -v precious:/v busybox:1.36 sh -c 'echo saved > /v/keep'
  docker image ls; docker info --format '{{.Driver}}'
else echo 'NO DOCKER HERE'; fi
