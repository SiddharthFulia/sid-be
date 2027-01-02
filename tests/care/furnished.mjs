// A made-up server with something of everything that can be cleaned.
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { KB, MB, box } from './box.mjs';

export const SQLITE = path.dirname(createRequire(import.meta.url).resolve('better-sqlite3/package.json')).replace(/\\/g, '/');
/** The package the script asks for the table of joined films: the real one, without a copy of it. */
export const sqlite = (b) => b.put(`${b.app}/node_modules/better-sqlite3/index.js`, `module.exports = require(${JSON.stringify(SQLITE)});`);

export const LIST = `Name      Version   Rev    Tracking       Publisher   Notes
core20    20240416  2318   latest/stable  canonical✓  base,disabled
core20    20240705  2379   latest/stable  canonical✓  base
lxd       5.0.3     28373  5.0/stable     canonical✓  disabled
lxd       5.0.4     29619  5.0/stable     canonical✓  -
old-tool  1.0       x1     -              -           disabled
`;

export function furnish(options) {
  const b = box(options);
  const { home, app } = b;
  b.pm2();
  sqlite(b);
  b.put(`${home}/.cache/pip/http/a/b`, 3 * MB);
  b.put(`${home}/.npm/_cacache/content-v2/x`, 2 * MB);
  b.put(`${home}/.npm/_logs/one.log`, 'stays');
  b.put(`${home}/.nvm/.cache/bin/node.tar.xz`, MB);
  b.put(`${home}/.nvm/versions/node/v22.22.2/bin/keep`, 'stays');
  b.put(`${home}/.cache/huggingface/model`, 5 * KB);
  b.put(`${home}/.insightface/model`, 5 * KB);
  for (const n of ['sid-be-out', 'sid-be-error', 'face-service-out', 'long-gone-out']) b.put(`${home}/.pm2/logs/${n}.log`, 300 * KB);
  b.put(`${app}/python/venv/lib/keep`, 'stays');
  b.put(`${app}/data/copies/one.db`, 'stays');
  b.put(`${app}/data/ml/models/one`, 'stays');
  b.put(`${app}/data/editor/projects/one`, 'stays');
  b.put(`${app}/data/combine-uploads/old one.mp4`, 2 * MB, { days: 3 });
  b.put(`${app}/data/combine-uploads/new.mp4`, MB);

  b.put('/var/log/syslog', 'now');
  b.put('/var/log/syslog.1', 400 * KB);
  b.put('/var/log/syslog.2.gz', 100 * KB);
  b.put('/var/log/nginx/access log.3.gz', 50 * KB);
  b.put('/var/log/app.10', 'stays: two digits are no old log here');
  b.put('/var/log/journal/abc/system.journal', 900 * KB);
  b.put('/var/cache/apt/archives/one_1.0_arm64.deb', MB);
  b.put('/var/cache/apt/archives/lock', '');
  b.put('/var/lib/snapd/snaps/core20_2318.snap', 600 * KB);
  b.put('/var/lib/snapd/snaps/lxd_28373.snap', 800 * KB);
  b.put('/var/lib/snapd/snaps/old-tool_x1.snap', 'the only one it has');

  b.put('/usr/share/ollama/.ollama/models/blobs/sha256-1', 4 * MB);
  b.put('/usr/share/ollama/.bashrc', '');
  b.put('/usr/local/lib/ollama/libggml.so', MB);
  b.put('/usr/local/bin/ollama', MB);
  b.put(`${home}/.ollama/history`, 'hello');
  b.put('/etc/systemd/system/ollama.service', '[Service]\nExecStart=/usr/local/bin/ollama serve\nUser=ollama\n');
  b.put('/etc/passwd', 'root:x:0:0:root:/root:/bin/bash\nubuntu:x:1000:1000::/home/ubuntu:/bin/bash\nollama:x:998:998::/usr/share/ollama:/bin/false\n');
  b.put('/etc/group', 'ubuntu:x:1000:\nollama:x:998:ubuntu\n');
  b.process(500, ['/usr/local/bin/ollama', 'serve'], { open: ['/usr/share/ollama/.ollama/models/blobs/sha256-1'], exe: '/usr/local/bin/ollama' });
  b.put('/proc/500/cgroup', '0::/system.slice/ollama.service\n');
  b.process(900, ['/sbin/init']);
  b.put('/proc/net/tcp', '  sl  local_address rem_address   st\n');

  const R = b.R;
  // Without these three the machine the tests run on would be asked about its own packages and services.
  b.tool('dpkg', 'exit 0');
  b.tool('dpkg-query', 'exit 1');
  b.tool('apt-get', `if [[ $1 == clean ]]; then rm -f "${R}"/var/cache/apt/archives/*.deb; fi`);
  b.tool('journalctl', `case $1 in --rotate) ;; --vacuum-size=200M) truncate -s 200000 "${R}/var/log/journal/abc/system.journal" ;; *) exit 1 ;; esac`);
  b.tool('snap', `case $1 in list) cat "${R}/snaps" ;; remove) rm -f "${R}/var/lib/snapd/snaps/$2_\${3#--revision=}.snap" ;; esac`);
  b.put('/snaps', LIST);
  b.tool('systemctl', `case "$1 \${2-}" in
  "is-enabled pm2-"*) echo enabled ;;
  "is-enabled --quiet"|"is-active --quiet") [[ -e "${R}/proc/500" ]] ;;
  "stop ollama.service") rm -rf "${R}/proc/500" ;;
  "start ollama.service") mkdir -p "${R}/proc/500" ;;
  esac`);
  b.tool('userdel', `sed -i "/^$1:/d" "${R}/etc/passwd"`);
  b.tool('groupdel', `sed -i "/^$1:/d" "${R}/etc/group"`);
  return b;
}
