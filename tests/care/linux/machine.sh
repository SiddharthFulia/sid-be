#!/usr/bin/env bash
# Makes a fresh test machine of GitHub look like the server this site runs on: the same user and
# folder, Node by nvm, PM2 started by systemd, a remote of its own on the same disk, and made-up
# versions of everything the page "Storage" can clean. Nothing in here is real.
#
#   sudo --preserve-env=GITHUB_ACTIONS bash tests/care/linux/machine.sh <sudo|password> [small]
#
# sudo      the user may become root without a password, as on a fresh cloud machine
# password  the user would have to type one
# small     the home folder lies on a disk of its own of 3 GB, so that it can be filled up
#
# It makes users, services and logs, so it refuses to run anywhere else.
set -euo pipefail
export LC_ALL=C DEBIAN_FRONTEND=noninteractive

[ "${GITHUB_ACTIONS:-}" = true ] && [ "$(id -u)" = 0 ] && [ -n "${SUDO_USER:-}" ] && [ ! -e /home/ubuntu/sid-be ] || { echo 'Only for a fresh test machine of GitHub, with sudo.'; exit 1; }
may=${1:?sudo or password}; size=${2:-}
here=$(cd "$(dirname "$0")" && pwd); checkout=$(cd "$here/../../.." && pwd)
U=ubuntu; H=/home/$U; APP=$H/sid-be; NODE=22.22.2
step() { printf '\n== %s (%ss)\n' "$1" "$SECONDS"; }
as() { sudo -H -u "$U" env -i HOME="$H" USER="$U" LOGNAME="$U" SHELL=/bin/bash LANG=C.UTF-8 PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin bash -c "cd ~; $1"; }
nvm='. ~/.nvm/nvm.sh >/dev/null;'
fill() { mkdir -p "$(dirname "$2")"; head -c "$1" /dev/urandom > "$2"; }     # fill <bytes> <file>

step 'Nothing of the machine itself gets in the way'
# What runs by itself once a day: the timers and what they have started already. Stopping a timer doesn't end its service.
systemctl list-timers --all --no-pager || true
for t in $(systemctl list-units --type=timer --all --plain --no-legend | awk '{print $1}'); do
  s=$(systemctl show -p Unit --value "$t"); systemctl stop "$t" 2>/dev/null || true
  case "$(systemctl is-active "$s" || true)" in active|activating) echo "at work already, ended: $s"; systemctl stop "$s" 2>/dev/null || true ;; esac
done
systemctl stop unattended-upgrades.service 2>/dev/null || true
. /etc/os-release; echo "$PRETTY_NAME $(uname -m), $(nproc) processors, $(df -h --output=avail / | tail -1 | tr -d ' ') free"

step "The user, sudo: $may"
if [ "$size" = small ]; then
  truncate -s 3G /srv/home.img; mkfs.ext4 -q -F /srv/home.img; mkdir -p "$H"; mount -o loop /srv/home.img "$H"
fi
id "$U" >/dev/null 2>&1 || useradd -s /bin/bash -d "$H" "$U"
mkdir -p "$H"; cp -a /etc/skel/. "$H/"; chown -R "$U:$U" "$H"; chmod 750 "$H"
usermod -aG adm,sudo "$U"
rm -f /etc/sudoers.d/90-cloud-init-users
if [ "$may" = sudo ]; then echo "$U ALL=(ALL) NOPASSWD:ALL" > /etc/sudoers.d/90-test; chmod 440 /etc/sudoers.d/90-test; as 'sudo -n true'
else as 'sudo -n true' 2>/dev/null && { echo 'sudo should have asked for a password'; exit 1; }; fi

step 'Node by nvm, and PM2'
as 'test -s ~/.nvm/nvm.sh || git clone -q --depth 1 --branch v0.40.3 https://github.com/nvm-sh/nvm.git ~/.nvm'
as "$nvm nvm install $NODE >/dev/null 2>&1; nvm alias default $NODE >/dev/null; npm i -g pm2@6 --no-audit --no-fund --loglevel=error; node -v; pm2 -v | tail -1"
BIN=$H/.nvm/versions/node/v$NODE/bin; test -x "$BIN/pm2"

step 'The app, with a remote on this machine'
mkdir -p /srv/work /srv/origin.git; chown "$U:$U" /srv/work /srv/origin.git
sudo -u "$SUDO_USER" git -C "$checkout" archive HEAD | sudo -u "$U" tar x -C /srv/work
as 'git config --global user.name test; git config --global user.email test@example.com; git config --global init.defaultBranch main
    git init -q --bare /srv/origin.git; cd /srv/work; git init -q; git add -A; git commit -qm "The version that runs"; git remote add origin /srv/origin.git; git push -q origin main
    git clone -q /srv/origin.git ~/sid-be; git -C ~/sid-be log --oneline -1'

umask 077
pass=$(openssl rand -hex 12); mark=$(openssl rand -hex 12)
printf 'PASSWORD=%s\nMARK=%s\n' "$pass" "$mark" > /root/care-test
# The line ODD_LINE is one that `source .env` would run as a command. Nothing may ever do that.
cat > "$APP/.env" <<END
PORT=4001
VAULT_PASSWORD=$pass
VAULT_JWT_SECRET=$mark-login
GROQ_API_KEY=$mark-key
RABBITMQ_URL=amqp://127.0.0.1:5673
FACE_SERVICE_URL=http://127.0.0.1:5000
FRONTEND_URL=https://www.example.com
STOCKFISH_PATH=$H/engines/stockfish
CRONS=off
ODD_LINE=a b & touch /tmp/care-sourced
END
chown "$U:$U" "$APP/.env"; umask 022

as "$nvm"' cd ~/sid-be; npm install --omit=dev --no-audit --no-fund --loglevel=error 2>&1 | tail -3'

step 'Two processes that are not in the list of PM2 of the site'
mkdir -p "$APP/python/venv/bin" "$H/other-tool"
ln -s /usr/bin/python3 "$APP/python/venv/bin/python"
cat > "$APP/python/venv/made_up_face.py" <<'END'
import http.server, json
class Face(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body = json.dumps({'ok': True, 'status': 'ok'}).encode()
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', 5000), Face).serve_forever()
END
printf 'import time\nwhile True: time.sleep(60)\n' > "$H/other-tool/tool.py"
chown -R "$U:$U" "$APP/python/venv" "$H/other-tool"

step 'PM2, started by systemd as after a start of the machine'
as "$nvm"' cd ~/sid-be && pm2 start ecosystem.config.cjs >/dev/null && cd python && pm2 start "venv/bin/python venv/made_up_face.py" --name face-service >/dev/null && cd ~/other-tool && pm2 start tool.py --interpreter python3 --name other-tool >/dev/null && pm2 save >/dev/null'
env PATH="$BIN:$PATH" "$BIN/pm2" startup systemd -u "$U" --hp "$H" >/dev/null
env PATH="$BIN:$PATH" HOME=/root PM2_HOME=/root/.pm2 "$BIN/pm2" kill >/dev/null 2>&1 || true
chown -R "$U:$U" "$H/.pm2"
as "$nvm"' pm2 kill >/dev/null'
systemctl restart pm2-ubuntu
for _ in $(seq 60); do curl -fsS -m 2 http://127.0.0.1:4001/api/health >/dev/null 2>&1 && break; sleep 1; done
curl -fsS -m 5 http://127.0.0.1:4001/api/health; echo; curl -fsS -m 5 http://127.0.0.1:5000/; echo
as "$nvm"' pm2 ls --no-color | cut -c1-120'

step 'What visitors saved'
as "$nvm"' cd ~/sid-be && node --input-type=commonjs -e "
  const D = require(\"better-sqlite3\"), d = new D(\"data/sid.db\"); d.pragma(\"busy_timeout = 5000\");
  d.exec(\"CREATE TABLE care_check (n INTEGER PRIMARY KEY, words TEXT)\");
  const put = d.prepare(\"INSERT INTO care_check (words) VALUES (?)\"); d.transaction(() => { for (let n = 0; n < 5000; n += 1) put.run(\"saved \" + n); })(); d.close();"'
for f in data/edit-library/a.mp4 data/realism-library/b.mp4 data/combined-videos/c.mp4 data/splat-cache/d.splat data/ml/keep.bin data/editor/keep.bin data/toolbox/keep.bin data/yt-downloads/e.mp4 uploads/f.png public/generated-videos/g.mp4; do fill 200000 "$APP/$f"; done
up=$APP/data/combine-uploads; mkdir -p "$up"
fill 3000000 "$up/old-1.mp4"; fill 3000000 "$up/old 2.mp4"; fill 3000000 "$up/old-open.mp4"; fill 3000000 "$up/new-1.mp4"; fill 1000 "$up/old-folder/inside.mp4"; ln -s ../../.env "$up/old-link.mp4"
touch -h -d '3 days ago' "$up"/old*; touch -d '3 days ago' "$up/old-folder/inside.mp4"

step 'Caches'
c=$H/.cache
fill 40000000 "$c/pip/http/a/b/one"; fill 1000 "$c/pip/http/with space/two"; fill 1000 "$c/pip/http/closed/three"; fill 1000 "$c/pip/"$'line\nbreak'; fill 1000 "$c/pip/-rf"
mkdir -p "$H/precious/inside"; fill 50000 "$H/precious/inside/keep.bin"; ln -s "$H/precious" "$c/pip/way-out"; ln -s "$H/precious/inside/keep.bin" "$c/pip/http/way-out.bin"
chmod 500 "$c/pip/http/closed"
fill 2000000 "$c/huggingface/hub/model.bin"; fill 2000000 "$c/torch/model.bin"; fill 2000000 "$H/.insightface/models/m.onnx"
mkdir -p "$H/.npm/_logs"; fill 5000000 "$H/.npm/_cacache/content-v2/made-up"; fill 1000 "$H/.npm/_npx/keep/file"; fill 5000000 "$H/.nvm/.cache/made-up"
chown -R "$U:$U" "$APP/data" "$APP/uploads" "$APP/public" "$c" "$H/.npm" "$H/.nvm" "$H/.insightface" "$H/precious"
fill 20000000 /var/cache/apt/archives/made-up_1.0_arm64.deb; fill 1000 /var/cache/apt/archives/partial/made-up_2.0_arm64.deb

step 'Logs'
l=/var/log; mkdir -p "$l/made-up" "$l/made-up/folder.1"
fill 9000000 "$l/made-up/a.log.2.gz"; fill 9000000 "$l/made-up/a.log.1"; fill 1000 "$l/made-up/a.log"; fill 1000 "$l/made-up/folder.1/keep.log"; fill 1000 "$l/made-up/with space.3.gz"; fill 1000 "$l/made-up/"$'line\nbreak.1'; fill 1000 "$l/made-up/-rf.1"
fill 1000 "$l/made-up/open.log.1"; ln -s /etc/hostname "$l/made-up/link.1"; ln -s "$H/precious" "$l/made-up/linked-folder"; fill 1000 "$l/made-up/notes.10"; fill 1000 "$l/made-up/v1.gz.keep"
# about 350 MB of journal
mkdir -p "$l/journal"; systemctl restart systemd-journald
head -c 300000000 /dev/urandom | base64 -w 40000 | systemd-cat -t made-up || true
journalctl --sync; du -sh /var/log/journal 2>/dev/null || true
# PM2 adds the number of the process to the name, sid-be-out-0.log. The other one is from a program it no longer knows.
for f in "$H"/.pm2/logs/sid-be-out*.log "$H/.pm2/logs/long-gone-out.log"; do head -c 3000000 /dev/urandom | base64 >> "$f"; chown "$U:$U" "$f"; done; ls -la "$H/.pm2/logs"

if [ "$size" != small ]; then
  step 'A made-up Ollama'
  bash "$here/ollama.sh"
  step 'Made-up snaps'
  bash "$here/snaps.sh" || echo 'NO SNAPS HERE'
fi

step 'Things in the home folder'
fill 6000000 "$H/old backup.tar"; mkdir -p "$H/project-2024/deep"; fill 5000000 "$H/project-2024/deep/data.bin"; fill 1000 "$H/project-2024/closed/file"; ln -s "$H/precious" "$H/project-2024/way-out"
fill 2000000 "$H/quote'\"back\\slash"; fill 2000000 "$H/line"$'\n'"break"; fill 2000000 "$H/tab"$'\t'"<b>&amp;"; fill 2000000 "$H/"'$(touch care-oops)`touch care-oops`;touch care-oops'; fill 2000000 "$H/-rf"; fill 2000000 "$H/ünï 🦊"; fill 2000000 "$H/"$'not-utf8-\xff\xfe'
fill 2000000 "$H/snap/made-up/file"; fill 2000000 "$H/engines/stockfish"; fill 2000000 "$H/web/index.html"; fill 2000000 "$H/by-unit/tool"; fill 2000000 "$H/by-cron/job.sh"; fill 2000000 "$H/in-use/file"; fill 2000000 "$H/stand-in/file"; ln -s "$H/stand-in" "$H/leads-to-it"; mkdir -p "$H/.hidden-thing"; fill 2000000 "$H/.hidden-thing/file"
chown -R "$U:$U" "$H"/* "$H/.hidden-thing"; chown -h "$U:$U" "$H"/*
chmod 500 "$H/project-2024/closed"
mkdir -p "$H/of-root"; fill 2000000 "$H/of-root/file"; chmod 755 "$H/of-root"                 # stays with root
fallocate -l 64M "$H/swap-of-home"; chmod 600 "$H/swap-of-home"; mkswap "$H/swap-of-home" >/dev/null; swapon "$H/swap-of-home" || echo 'NO SWAP HERE'
mkdir -p "$H/mounted"; mount -t tmpfs -o size=8m tmpfs "$H/mounted"; fill 2000000 "$H/mounted/file"
mkdir -p "$H/holds-a-mount/inner"; mount --bind "$H/precious" "$H/holds-a-mount/inner"; fill 2000000 "$H/holds-a-mount/file"; chown "$U:$U" "$H/holds-a-mount" "$H/holds-a-mount/file"
mkdir -p /etc/nginx/sites-enabled; printf 'server {\n  root %s/web;\n}\n' "$H" > /etc/nginx/sites-enabled/made-up
printf '[Unit]\nDescription=Made up\n[Service]\nExecStart=%s/by-unit/tool --serve\n' "$H" > /etc/systemd/system/made-up.service; systemctl daemon-reload
echo "5 4 1 1 * bash $H/by-cron/job.sh" | crontab -u "$U" - || echo 'NO CRONTAB HERE'
chown -R "$U:$U" "$H/.cache" "$H/.npm"

step 'Ready'
test ! -e /tmp/care-sourced; df -h / "$H" | tail -2
