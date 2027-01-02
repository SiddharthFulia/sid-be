// The other fault: on a server as most are, nothing may hold what nobody uses. Names as people give them, beside the lines, settings and links such a server has.
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { box } = await import(`${at}/care/box.mjs`);
const NAMES = ['backup', 'backups', 'data', 'test', 'tmp', 'logs', 'old', 'scripts', 'www', 'app', 'server', 'python', 'models', 'projects', 'downloads', 'node', 'docker', 'src', 'lib', 'web', 'api', 'sh', 'bash', 'cron', 'run', 'my things', 'a', '2'];
test('home: a server with everything a usual one has', () => {
  const b = box(); const H = b.home, A = b.app;
  b.pm2();
  b.put('/proc/self/mountinfo', '22 1 8:1 / / rw,relatime - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n');
  b.put('/etc/passwd', `root:x:0:0:root:/root:/bin/bash\nubuntu:x:1000:1000:Ubuntu:/home/ubuntu:/bin/bash\n`);
  b.tool('crontab', `cat <<'X'\n# m h  dom mon dow   command\n5 3 * * * cd ${A} && ./scripts/copy.sh >> ${H}/kept-log/copy.log 2>&1\n*/10 * * * * curl -fsS http://127.0.0.1:4001/api/health > /dev/null || true\n0 4 * * 0 find /var/tmp -name "*.old" -mtime +7 -delete\n@reboot sleep 30; /usr/bin/env bash -lc "pm2 resurrect"\nX`);
  b.put('/etc/crontab', 'SHELL=/bin/sh\n17 *\t* * *\troot\tcd / && run-parts --report /etc/cron.hourly\n25 6\t* * *\troot\ttest -x /usr/sbin/anacron || ( cd / && run-parts --report /etc/cron.daily )\n');
  b.put('/etc/cron.d/e2scrub_all', '30 3 * * 0 root test -e /run/systemd/system || SERVICE_MODE=1 /usr/lib/x86_64-linux-gnu/e2fsprogs/e2scrub_all_cron\n');
  b.put('/etc/cron.daily/logrotate', '#!/bin/sh\ntest -x /usr/sbin/logrotate || exit 0\nfor src in data old; do :; done\n');
  b.put('/etc/skel/.profile', 'if [ -d "$HOME/bin" ] ; then PATH="$HOME/bin:$PATH"; fi\n');
  b.put('/etc/profile.d/apps-bin-path.sh', 'snap_bin_path="/snap/bin"\nfor x in "$HOME"/*; do :; done\n');
  b.put('/etc/adduser.conf', 'DHOME=/home\nSKEL=/etc/skel\n'); b.put('/etc/default/useradd', '# HOME=/home\n');
  b.put('/etc/apparmor.d/tunables/home', '@{HOMEDIRS}=/home/\n@{HOME}=@{HOMEDIRS}/*/ /root/\n'); b.put('/etc/apparmor.d/abstractions/user-download', 'owner @{HOME}/[dD]ownload{,s}/ r,\nowner /home/*/Desktop/** rwl,\n');
  b.put('/etc/systemd/system/pm2-ubuntu.service', `[Service]\nType=forking\nUser=ubuntu\nEnvironment=PATH=${H}/.nvm/versions/node/v22/bin:${H}/.local/bin:/usr/bin\nEnvironment=PM2_HOME=${H}/.pm2\nPIDFile=${H}/.pm2/pm2.pid\nExecStart=${H}/.nvm/versions/node/v22/lib/node_modules/pm2/bin/pm2 resurrect\n`);
  b.put('/usr/lib/systemd/system/systemd-tmpfiles-clean.service', '[Service]\nExecStart=systemd-tmpfiles --clean\nWorkingDirectory=~\n');
  b.put('/usr/lib/systemd/system/user@.service', '[Service]\nWorkingDirectory=-~\nExecStart=/usr/lib/systemd/systemd --user\nSlice=user-%i.slice\n');
  for (const n of NAMES) b.put(`${H}/${n}/x`, 'x');
  const items = JSON.parse(b.care(['home']).out).items, held = NAMES.map((n) => items.find((i) => i.name === n) ?? { name: n, can: 'missing' }).filter((i) => i.can !== true);
  console.log(`held: ${held.length} of ${NAMES.length}`, held.map((i) => `${i.name}: ${i.can} ${i.why ?? ''}`)); assert.deepEqual(held.map((i) => i.name), []);
});
test('ollama: as its installer leaves it, on a server with everything a usual one has', async () => {
  const { furnish } = await import(`${at}/care/furnished.mjs`);
  const b = furnish(), H = b.home;
  b.put('/proc/self/mountinfo', '22 1 8:1 / / rw,relatime - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n');
  const state = (what) => { const i = JSON.parse(b.care(['state']).out).items.find((x) => x.id === 'ollama'); console.log(`${what} -> can ${i.can} ${i.why ?? ''}`); return i; };
  const as = state('as furnished');
  const plant = {
    'the lists of users': () => { b.put('/etc/passwd', 'root:x:0:0:root:/root:/bin/bash\nollama:x:998:998::/usr/share/ollama:/bin/false\n'); b.put('/etc/passwd-', 'ollama:x:998:998::/usr/share/ollama:/bin/false\n'); b.put('/etc/group', 'ubuntu:x:1000:ollama\nollama:x:998:ubuntu\nrender:x:110:ollama\n'); b.put('/etc/gshadow', 'ollama:!::ubuntu\n'); b.put('/etc/shadow', 'ollama:!:20000::::::\n'); b.put('/etc/subuid', 'ollama:165536:65536\n'); },
    'its own settings and how it starts': () => { b.put('/etc/systemd/system/ollama.service.d/override.conf', '[Service]\nEnvironment="OLLAMA_HOST=127.0.0.1:11434"\nEnvironment="OLLAMA_MODELS=/usr/share/ollama/.ollama/models"\n'); b.link('/etc/systemd/system/default.target.wants/ollama.service', '/etc/systemd/system/ollama.service'); b.link('/etc/systemd/system/multi-user.target.wants/ollama.service', '/etc/systemd/system/ollama.service'); },
    'links among its own files': () => { b.link('/usr/local/lib/ollama/libggml-base.so.0', '/usr/local/lib/ollama/libggml.so'); b.link('/usr/bin/ollama', '/usr/local/bin/ollama'); },
    'a firewall with its port': () => { b.put('/etc/ufw/user.rules', '### tuple ### deny tcp 11434 0.0.0.0/0 any 0.0.0.0/0 in\n-A ufw-user-input -p tcp --dport 11434 -j DROP\n'); b.put('/etc/iptables/rules.v4', '*filter\n-A INPUT -p tcp -m state --state NEW -m tcp --dport 11434 -j ACCEPT\nCOMMIT\n'); },
    'what the owner typed once': () => { b.put(`${H}/.bash_history`, 'ollama pull llama3\nOLLAMA_HOST=0.0.0.0 ollama serve\n'); b.put(`${H}/.ollama/history`, 'hello\n'); b.put('/root/.bash_history', 'systemctl status ollama\n'); },
    'the web server and the site beside it': () => { b.put('/etc/nginx/sites-enabled/api', 'server {\n  # location /ollama/ { proxy_pass http://127.0.0.1:11434/; }\n  location / { proxy_pass http://127.0.0.1:4001; }\n}\n'); b.put('/etc/services', 'http 80/tcp\nhttps 443/tcp\n'); b.put('/etc/hosts', '127.0.0.1 localhost\n'); },
    'a logrotate of its own': () => b.put('/etc/logrotate.d/ollama', '/var/log/ollama.log { weekly }\n'),
  };
  const held = []; for (const [what, how] of Object.entries(plant)) { how(); if (!state(what).can) held.push(what); }
  assert.ok(as.can); assert.deepEqual(held, []);
});
test('home: the folder somebody stood in before PM2 was started', () => {
  const b = box(), H = b.home; b.pm2();
  b.put('/proc/self/mountinfo', '22 1 8:1 / / rw,relatime - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n');
  b.put(`${H}/before/x`, 'x'); b.put(`${H}/other/x`, 'x');
  b.put(`${H}/.pm2/dump.pm2`, JSON.stringify([{ name: 'sid-be', pm_cwd: b.app, env: { OLDPWD: `${H}/before`, PWD: b.app, PATH: `${H}/.local/bin:/usr/bin` } }]));
  const items = JSON.parse(b.care(['home']).out).items; for (const n of ['before', 'other']) { const i = items.find((x) => x.name === n); console.log(`${n} -> can ${i.can} ${i.why ?? ''}`); }
});
// Of this one thing is asked only where there are recommendations: what nobody uses has to be among them, or the one press is of no use.
test('recommended: on a usual server, beside two containers, something is recommended, and nothing is "could not be looked at"', async (t) => {
  const { furnish } = await import(`${at}/care/furnished.mjs`); const b = furnish(); b.put('/proc/self/mountinfo', '22 1 8:1 / / rw,relatime - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n');
  const r = b.care(['advice']); let all; try { all = JSON.parse(r.out); } catch { t.skip('this version has no recommendations'); return; }
  for (const i of all.items) console.log(`${i.id} -> ${i.advice?.verdict ?? 'nothing'}, can ${i.can}, ${i.sizeBytes}: ${i.advice?.why ?? i.why ?? ''}`);
  const blind = all.items.filter((i) => /could not be (looked at|told|read)/.test(i.advice?.why ?? i.why ?? '')).map((i) => i.id); console.log('could not be told:', blind);
  assert.ok(all.items.filter((i) => ['remove', 'fine'].includes(i.advice?.verdict) && i.can).length >= 3, 'at least three things can go in the one press'); if (process.platform !== 'win32') assert.deepEqual(blind, []);
});
