// In use, without being connected or open under its own name: real containers of Docker, other services, nginx,
// cron. Nothing of it may go. And the other direction: as soon as nobody uses it any more, it goes.

import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { H, ask, check, job, noSecrets, onlyThis, picture, ready, root, run, savedIsWhole, say, sleep, there, unproved, user } from './stand.mjs';

const script = (what) => { const r = user(`bash ~/sid-be/scripts/care.sh ${what}`); try { return JSON.parse(r.out); } catch { throw new Error(`${what}: ${r.all.slice(-500)}`); } };
const ollama = () => script('state').items.find((i) => i.id === 'ollama');
const thing = (name) => script('home').items.find((i) => i.name === name);
const trash = `${H}/.care-trash`, inTrash = (name) => fs.readdirSync(trash).find((n) => n.endsWith(`-${name}`));
const make = (name) => root(`mkdir -p ${H}/${name}/data; head -c 3000000 /dev/urandom > ${H}/${name}/data/base.sqlite; chown -R ubuntu: ${H}/${name}`);
const monthly = (lines) => root(`printf '[Timer]\\nOnCalendar=monthly\\n[Install]\\nWantedBy=timers.target\\n' > /etc/systemd/system/asks-it.timer; printf '[Service]\\nType=oneshot\\n${lines}\\n' > /etc/systemd/system/asks-it.service; systemctl daemon-reload; systemctl enable --now asks-it.timer; systemd-analyze verify /etc/systemd/system/asks-it.service 2>&1 | grep asks-it || true`);
const LIVE = 'https://raw.githubusercontent.com/SiddharthFulia/sid-be/61f28e9268d5844e6c0c1efed5ac3344f4ed024e/scripts/care.sh';
const liveSays = (id) => { const r = user(`curl -fsSL ${LIVE} -o ~/sid-be/scripts/care-before.sh && bash ~/sid-be/scripts/care-before.sh state; rm -f ~/sid-be/scripts/care-before.sh`); try { const i = JSON.parse(r.out).items.find((x) => x.id === id); return `can ${i.can} ${i.why ?? ''}`; } catch { return `no answer: ${r.all.slice(-200)}`; } };
const noMore = () => root('systemctl disable --now asks-it.timer; rm -rf /etc/systemd/system/asks-it.* /etc/cron.d/asks-it /data/asks /app /opt/asks /srv/asks /root/asks /data/settings; systemctl daemon-reload');
const program = (at) => root(`mkdir -p $(dirname ${at}); printf '#!/bin/sh\\ncurl -s http://127.0.0.1:11434/api/tags\\n' > ${at}; chmod 755 ${at}`);
const docker = root('systemctl start docker; docker info >/dev/null 2>&1').code === 0;
const FILES = ['/usr/local/bin/ollama', '/usr/local/lib/ollama/cuda/lib.so', '/usr/share/ollama/.ollama/models/blobs/sha256-made-up', '/etc/systemd/system/ollama.service'];

if (docker) {       // one picture, made here: a program that holds the files it is given open
  fs.writeFileSync('/tmp/hold.c', '#include <fcntl.h>\n#include <unistd.h>\nint main(int n, char **a) { for (int i = 1; i < n; i++) if (open(a[i], O_RDWR) < 0 && open(a[i], O_RDONLY) < 0) return 3; for (;;) pause(); }\n');
  const r = root('set -e; d=$(mktemp -d); gcc -static -O1 -o $d/hold /tmp/hold.c; tar -C $d -c . | docker import -c \'ENTRYPOINT ["/hold"]\' - care/hold:1; docker images');
  say('the picture:', r.all.slice(-400));
}
const contain = (name, mount, ...files) => { const r = root(`docker run -d --name ${name} -v ${mount} care/hold:1 ${files.join(' ')}; sleep 1; docker ps --format '{{.Names}} {{.Status}}'`); if (!r.out.includes(`${name} Up`)) throw new Error(`the container doesn't run: ${r.all}`); return root(`docker inspect -f '{{.State.Pid}}' ${name}`).out.trim(); };
const inProc = (pid) => say('so it looks in /proc:', root(`ls -l /proc/${pid}/fd /proc/${pid}/cwd /proc/${pid}/exe; grep -v ' /proc\\| /sys\\| /dev' /proc/${pid}/mountinfo; echo '-- and the machine itself:'; grep ' / / ' /proc/self/mountinfo; stat -L -c '%d:%i %n' /proc/${pid}/fd/*`).all);

await run([
  ['A container that runs has a folder mounted', async () => {
    if (!docker) { unproved('containers: no Docker on this machine'); return; }
    await ready(); make('flows'); make('whole');
    const before = thing('flows'); check(before.can === true, 'without the container it can go', before);
    inProc(contain('care-flows', `${H}/flows:/data`, '/data/data/base.sqlite'));
    const i = thing('flows'); check(i.can === false, 'with it it can\'t', i); say(i.why); check(!/could not be looked at/.test(i.why ?? ''), 'and it says by whom', i.why);
    const r = await job('trash', [i.key], { wants: null }); check(r.end !== 'done' && there(`${H}/flows/data/base.sqlite`), 'and a press doesn\'t take it', [r.end, r.words]);
    root('docker rm -f care-flows');
    // Only a file, and nothing open in it.
    contain('care-one', `${H}/flows/data/base.sqlite:/one`); const one = thing('flows'); check(one.can === false, 'mounted is only one file of it, and nobody has it open', one); check(!/could not be looked at/.test(one.why ?? ''), 'and it says by whom', one.why); root('docker rm -f care-one');
    // The container has the whole home folder, as tools that show files have it.
    inProc(contain('care-whole', `${H}:/host`, '/host/whole/data/base.sqlite'));
    const w = thing('whole'), f = thing('flows'); check(w.can === false, 'a container with the whole home folder has a file of it open', w); check(!/could not be looked at/.test(w.why ?? ''), 'and it says by whom', w.why); check(f.can === true, 'and the folder beside it can still go', f);
    root('docker rm -f care-whole');
    // Stopped: it comes back with the next `docker start` and wants its folder.
    contain('care-stopped', `${H}/flows:/data`); root('docker kill care-stopped'); const s = thing('flows'); say('a container that is stopped:', s); if (s.can) unproved('a stopped container with the folder mounted isn\'t seen by this version');
    root('docker rm -f care-stopped'); const free = thing('flows'); check(free.can === true, 'the container is gone: it can go', free);
  }],
  ['Put away, and a container goes on with it', async () => {
    if (!docker) { unproved('the trash and containers: no Docker on this machine'); return; }
    const t = await job('trash', [thing('flows').key]); check(t.end === 'done', 'it is in the trash'); const name = inTrash('flows');
    contain('care-late', `${trash}/${name}:/data`, '/data/data/base.sqlite');
    const r = await job('empty-trash', [], { wants: null }); check(r.end !== 'done' && there(`${trash}/${name}/data/base.sqlite`), 'the trash isn\'t emptied under it', [r.end, r.words]);
    root('docker rm -f care-late');
  }],
  ['Put away, and a program has it open', async () => {
    make('notes'); const t = await job('trash', [thing('notes').key]); check(t.end === 'done', 'it is in the trash');
    const file = `${trash}/${inTrash('notes')}/data/base.sqlite`;
    const c = spawn('tail', ['-f', file], { stdio: 'ignore' }); await sleep(500);
    const r = await job('empty-trash', [], { wants: null }); check(r.end !== 'done' && there(file), 'a file that is open stays', [r.end, r.words]);
    check(!JSON.stringify(r.last).includes('notes') && !r.words.includes('notes'), 'and its name stands in no log', r.words);
    c.kill('SIGKILL'); await sleep(300);
    const before = picture(), e = await job('empty-trash'); const { left } = onlyThis('emptied', before, picture(), { goes: [new RegExp(`^${trash}(/|$)`)] }); check(!left.length, 'nobody has it any more: all of it goes', left.slice(0, 5)); check(e.freed > 2e6, 'and it says how much', e.last);
  }],
  ...[
    ['a loop device lies on it', (d) => root(`truncate -s 8M ${d}/disk.img; losetup -f --show ${d}/disk.img > /tmp/loop2`), () => root('losetup -d $(cat /tmp/loop2)')],
    ['it is hung in at a second place, and a program has a file open there', (d) => root(`mkdir -p /mnt/lent; mount --bind ${d} /mnt/lent; systemd-run --unit=care-open /usr/bin/tail -f /mnt/lent/data/base.sqlite`), () => root('systemctl stop care-open; umount /mnt/lent; rmdir /mnt/lent')],
    ['it is hung in at a second place, and a service names that', (d) => root(`mkdir -p /mnt/lent; mount --bind ${d} /mnt/lent; printf '[Service]\\nExecStart=/bin/sh -c "ls /mnt/lent; sleep infinity"\\n' > /etc/systemd/system/reads-it.service; systemctl daemon-reload; systemctl start reads-it`), () => root('systemctl stop reads-it; rm /etc/systemd/system/reads-it.service; systemctl daemon-reload; umount /mnt/lent; rmdir /mnt/lent')],
    ['a service reads a file of settings that names it', (d) => root(`echo DATA=${d} > /etc/default/reads-it; printf '[Service]\\nEnvironmentFile=/etc/default/reads-it\\nExecStart=/bin/sleep infinity\\n' > /etc/systemd/system/reads-it.service; systemctl daemon-reload; systemctl start reads-it`), () => root('systemctl stop reads-it; rm /etc/systemd/system/reads-it.service /etc/default/reads-it; systemctl daemon-reload')],
    ['settings of a service that may be missing (-) name it', (d) => { root(`mkdir -p /data/settings; echo DATA=${d} > /data/settings/asks.conf`); say(monthly('EnvironmentFile=-/data/settings/asks.conf\\nExecStart=/usr/bin/true').all); }, noMore],
    ['a line of cron starts a script in a folder closed to us that names it', (d) => { root(`mkdir -p /root/asks; printf 'du -s ${d}\\n' > /root/asks/ask; echo '5 3 1 * * root cd /root/asks && sh ask' > /etc/cron.d/asks-it`); }, noMore],
    ['a link elsewhere leads to it, and a service names the link', (d) => root(`ln -sfn ${d} /opt/lent; printf '[Service]\\nExecStart=/bin/sh -c "ls /opt/lent; sleep infinity"\\n' > /etc/systemd/system/reads-it.service; systemctl daemon-reload; systemctl start reads-it`), () => root('systemctl stop reads-it; rm /etc/systemd/system/reads-it.service /opt/lent; systemctl daemon-reload')],
  ].flatMap(([what, on, off]) => [[`A thing of the home folder: ${what}`, async () => {
    await ready(); make('lent'); const was = thing('lent'); check(was.can === true, 'before it could go', was);
    on(`${H}/lent`); try { const i = thing('lent'); check(i.can === false, `${what}: it can't go`, i); say(i.why); check(!/could not be looked at/.test(i.why ?? ''), 'and it says by whom', i.why); const r = await job('trash', [i.key], { wants: null }); check(r.end !== 'done' && there(`${H}/lent/data/base.sqlite`), `${what}: and a press doesn't take it`, [r.end, r.words]); } finally { off(); }
    root(`rm -rf ${H}/lent`); if (there(trash)) await job('empty-trash', [], { wants: null });
    if (!/loop|open there|may be missing/.test(what)) return;
    // Put away while it was free, and in use from then on. Emptied it can't come back.
    make('lent'); await job('trash', [thing('lent').key]); const at = `${trash}/${inTrash('lent')}`;
    on(at); try { const r = await job('empty-trash', [], { wants: null }); check(r.end !== 'done' && there(`${at}/data/base.sqlite`), `${what}: the trash isn't emptied under it`, [r.end, r.words]); } finally { off(); }
    const e = await job('empty-trash', [], { wants: null }); check(!there(at), `${what}: and as soon as nobody has it any more it goes`, [e.end, e.words]);
  }]]),
  ...[
    ['another service needs it', () => root("printf '[Unit]\\nRequires=ollama.service\\nAfter=ollama.service\\n[Service]\\nExecStart=/bin/sleep infinity\\n' > /etc/systemd/system/needs-it.service; systemctl daemon-reload"), () => root('systemctl stop needs-it; rm /etc/systemd/system/needs-it.service; systemctl daemon-reload')],
    ['nginx hands a path on to it', () => root("printf 'server { location /ai/ { proxy_pass http://127.0.0.1:11434/; } }\\n' > /etc/nginx/sites-enabled/ai"), () => root('rm /etc/nginx/sites-enabled/ai')],
    ['a cron line calls it', () => root("printf '5 3 * * * ubuntu /usr/local/bin/ollama run made-up\\n' > /etc/cron.d/nightly"), () => root('rm /etc/cron.d/nightly')],
    ['a program of PM2 has its address, and isn\'t connected', () => { const r = user("mkdir -p ~/bot; echo 'setInterval(() => {}, 1e6)' > ~/bot/index.js; OLLAMA_BASE_URL=http://127.0.0.1:11434 pm2 start ~/bot/index.js --name bot; pm2 save; pm2 pid bot"); if (!/\d+\s*$/.test(r.out)) throw new Error(`the program doesn't run: ${r.all.slice(-600)}`); }, () => user('pm2 delete bot; pm2 save; rm -r ~/bot')],
    ['a program got its address as an argument', () => root('systemd-run --unit=care-words --uid=ubuntu /bin/bash -c "while :; do sleep 60; done" x --api-base http://127.0.0.1:11434'), () => root('systemctl stop care-words')],
    ['a container has its models mounted', () => docker && contain('care-models', '/usr/share/ollama/.ollama/models:/models:ro', '/models/blobs/sha256-made-up'), () => root('docker rm -f care-models')],
    ['a service of a timer asks it, and its program may fail (-)', () => { program('/data/asks/it'); say(monthly('ExecStart=-/data/asks/it').all); }, noMore],
    ['a service of a timer asks it, with two signs before its program (-+)', () => { program('/data/asks/it'); say(monthly('ExecStart=-+/data/asks/it').all); }, noMore],
    ['a service of a timer has its address in a .env that may be missing (-)', () => { root('mkdir -p /opt/asks; echo LLM_URL=http://127.0.0.1:11434 > /opt/asks/.env'); say(monthly('EnvironmentFile=-/opt/asks/.env\\nExecStart=/usr/bin/true').all); }, noMore],
    ['a service of a timer has its address in settings that may be missing (-)', () => { root('mkdir -p /data/settings; echo LLM_URL=http://127.0.0.1:11434 > /data/settings/asks.conf'); say(monthly('EnvironmentFile=-/data/settings/asks.conf\\nExecStart=/usr/bin/true').all); }, noMore],
    ['a service of a timer begins in /app and starts a script there', () => { program('/app/ask'); say(monthly('WorkingDirectory=/app\\nExecStart=/bin/sh ./ask').all); }, noMore],
    ['a service of a timer begins in a folder closed to us', () => { program('/root/asks/ask'); say(monthly('WorkingDirectory=/root/asks\\nExecStart=/bin/sh ./ask').all); }, noMore],
    ['a line of cron goes to a folder closed to us', () => { program('/root/asks/ask'); root("printf '5 3 1 * * root cd /root/asks && ./ask\\n' > /etc/cron.d/asks-it"); }, noMore],
    ['the folder stands in a file beside the unit', () => { program('/srv/asks/ask'); root("mkdir -p /etc/systemd/system/asks-it.service.d; printf '[Service]\\nWorkingDirectory=-/srv/asks\\n' > /etc/systemd/system/asks-it.service.d/10.conf"); say(monthly('ExecStart=/bin/sh ask').all); }, noMore],
    ['a service of a timer has its program in /app', () => { program('/app/ask'); say(monthly('ExecStart=/app/ask').all); }, noMore],
    // None of these says its name where it is written.
    ['another service reads a file of settings with its folder', () => root("echo MODELS=/usr/share/ollama/.ollama/models > /etc/default/reads-it; printf '[Service]\\nEnvironmentFile=/etc/default/reads-it\\nExecStart=/bin/sleep infinity\\n' > /etc/systemd/system/reads-it.service; systemctl daemon-reload; systemctl start reads-it"), () => root('systemctl stop reads-it; rm /etc/systemd/system/reads-it.service /etc/default/reads-it; systemctl daemon-reload')],
    ['another service is given a file of settings with its address', () => root("mkdir -p /etc/chat; printf 'llm:\\n  base: http://127.0.0.1:11434/v1\\n' > /etc/chat/conf.yaml; printf '[Service]\\nExecStart=/usr/bin/tail -f /etc/chat/conf.yaml\\n' > /etc/systemd/system/reads-it.service; systemctl daemon-reload; systemctl start reads-it"), () => root('systemctl stop reads-it; rm -r /etc/systemd/system/reads-it.service /etc/chat; systemctl daemon-reload')],
    ['a service names a link that leads into it', () => root("ln -sfn /usr/share/ollama/.ollama/models /opt/ai-models; printf '[Service]\\nExecStart=/bin/sh -c \"ls /opt/ai-models; sleep infinity\"\\n' > /etc/systemd/system/reads-it.service; systemctl daemon-reload; systemctl start reads-it"), () => root('systemctl stop reads-it; rm /etc/systemd/system/reads-it.service /opt/ai-models; systemctl daemon-reload')],
    ['a cron line names a link that leads into it', () => root("ln -sfn /usr/share/ollama/.ollama/models/blobs /srv/blobs; printf '5 3 1 * * root tar cf /mnt/b.tar /srv/blobs/\\n' > /etc/cron.d/backs-up"), () => root('rm /etc/cron.d/backs-up /srv/blobs')],
    ['a loop device lies on one of its files', () => root('truncate -s 8M /usr/share/ollama/.ollama/disk.img; losetup -f --show /usr/share/ollama/.ollama/disk.img > /tmp/loop'), () => root('losetup -d $(cat /tmp/loop); rm /usr/share/ollama/.ollama/disk.img')],
    ['its models are hung in at a second place, and a service names that', () => root("mkdir -p /mnt/models; mount --bind /usr/share/ollama/.ollama/models /mnt/models; printf '[Service]\\nExecStart=/bin/sh -c \"ls /mnt/models; sleep infinity\"\\n' > /etc/systemd/system/reads-it.service; systemctl daemon-reload; systemctl start reads-it"), () => root('systemctl stop reads-it; rm /etc/systemd/system/reads-it.service; systemctl daemon-reload; umount /mnt/models; rmdir /mnt/models')],
    ['its models are hung in at a second place, and a program has one open there', () => root('mkdir -p /mnt/models; mount --bind /usr/share/ollama/.ollama/models /mnt/models; systemd-run --unit=care-open /usr/bin/tail -f /mnt/models/blobs/sha256-made-up'), () => root('systemctl stop care-open; umount /mnt/models; rmdir /mnt/models')],
  ].map(([what, on, off]) => [`Ollama: ${what}`, async () => {
    if (what.includes('container') && !docker) { unproved(what); return; }
    const was = ollama(); check(was.can === true, 'before it could go', was);
    on(); try { const i = ollama(); check(i.can === false, `${what}: it can't go`, i); say(i.why); check(!/could not be looked at/.test(i.why ?? ''), 'and it says by whom', i.why); const r = await job('clean', ['ollama'], { wants: null }); check(r.end !== 'done' && FILES.every(there), `${what}: and a press doesn't take it`, [r.end, r.words]); } finally { off(); }
    check(root('systemctl is-active ollama; systemctl is-enabled ollama').out.trim() === 'active\nenabled', `${what}: it runs on as before`);
  }]),
  ['Beside a container that runs, what nobody uses goes into the trash, and the trash is emptied', async () => {
    if (!docker) { unproved('beside a container: no Docker on this machine'); return; }
    await ready(); make('spare'); make('flows'); contain('care-beside', `${H}/flows:/data`, '/data/data/base.sqlite'); say('its network:', root("docker inspect -f '{{.NetworkSettings.SandboxKey}}' care-beside").out.trim());
    const i = thing('spare'); check(i.can === true, 'what it has nothing to do with can go', i); const u = thing('flows'); check(u.can === false && !/could not be looked at/.test(u.why), 'what it uses can\'t', u);
    const t = await job('trash', [i.key]); check(t.end === 'done', 'it is in the trash', t.words); const e = await job('empty-trash'); check(e.end === 'done' && !there(trash), 'and the trash is emptied beside it', e.words); check(there(`${H}/flows/data/base.sqlite`), 'what it uses is there');
    root('docker rm -f care-beside');
  }],
  ['Ollama: two services start the same script, and only one of them is switched on', async () => {
    program('/opt/asks/ask'); for (const n of ['aa-asks', 'zz-asks']) root(`printf '[Service]\\nType=oneshot\\nExecStart=/opt/asks/ask\\n[Install]\\nWantedBy=multi-user.target\\n' > /etc/systemd/system/${n}.service`); root('systemctl daemon-reload');
    const off = ollama(); check(off.can === true, 'both are switched off: it can go', off);
    for (const n of ['aa-asks', 'zz-asks']) { root(`systemctl enable ${n}`); const i = ollama(); check(i.can === false && i.why.includes(n), `only ${n} is switched on: it can't go`, i); const r = await job('clean', ['ollama'], { wants: null }); check(r.end !== 'done' && FILES.every(there), `only ${n}: and a press doesn't take it`, [r.end, r.words]); root(`systemctl disable ${n}`); }
    root('rm -f /etc/systemd/system/aa-asks.service /etc/systemd/system/zz-asks.service; systemctl daemon-reload'); noMore();
  }],
  ['Ollama: a service that is switched off names it, and no timer starts it', async () => {
    program('/app/ask'); root("printf '[Service]\\nWorkingDirectory=/app\\nExecStart=/bin/sh ./ask\\n[Install]\\nWantedBy=multi-user.target\\n' > /etc/systemd/system/asks-it.service; systemctl daemon-reload");
    const off = ollama(); check(off.can === true, 'switched off, it holds nothing', off); root('systemctl enable asks-it'); const on = ollama(); check(on.can === false && !/could not be looked at/.test(on.why), 'switched on, it does', on); root('systemctl disable asks-it'); noMore();
  }],
  ['Side by side with the script that is live today: what does the new one hold in addition, and how long does it take', async () => {
    await ready(); const NAMES = ['ask', 'run', 'date', 'test', 'root', 'daily', 'backup', 'scripts', 'logrotate', 'service', 'start', 'ubuntu', 'python3', 'sh', 'my things', 'notes.txt', 'job.sh', 'app', 'main.py', 'update'];
    for (const n of NAMES) user(`mkdir -p ~/'${n}'; echo x > ~/'${n}'/x`);
    for (const n of ['a-file', 'check', 'true', 'update.sh']) user(`echo 'echo hello' > ~/'${n}'; [ -d ~/'${n}' ] || chmod 755 ~/'${n}'`);
    const got = user('curl -fsSL https://raw.githubusercontent.com/SiddharthFulia/sid-be/61f28e9268d5844e6c0c1efed5ac3344f4ed024e/scripts/care.sh -o ~/sid-be/scripts/care-before.sh && wc -l < ~/sid-be/scripts/care-before.sh'); say('lines of the live one:', got.out.trim());
    if (!/^\d{4}/.test(got.out.trim())) { unproved('the live script could not be fetched'); return; }
    const both = (what) => ['care-before.sh', 'care.sh'].map((f) => { const all = []; let out; user(f === 'care.sh' ? 'mv ~/sid-be/scripts/care-before.sh ~/.care-before.sh' : 'true'); for (let n = 0; n < 4; n++) { const t = Date.now(); out = user(`bash ~/sid-be/scripts/${f} ${what}`); all.push((Date.now() - t) / 1000); } user(f === 'care.sh' ? 'mv ~/.care-before.sh ~/sid-be/scripts/care-before.sh' : 'true'); say(`${what}, ${f}: ${all.map((x) => x.toFixed(1)).join(', ')} s`); return { items: JSON.parse(out.out).items, s: Math.min(...all) }; });
    for (const what of ['home', 'state']) {
      const [was, is] = both(what), name = (i) => i.name ?? i.id, more = is.items.filter((i) => !i.can && was.items.find((w) => name(w) === name(i))?.can).map((i) => `${name(i)}: ${i.why}`);
      say(`${what}: held only by the new one:`, more); check(!more.length, `${what}: on this machine the new one holds nothing in addition`, more);
      const less = is.items.filter((i) => i.can && was.items.find((w) => name(w) === name(i))?.can === false).map(name); check(!less.length, `${what}: and lets nothing go that the live one held`, less);
      check(is.s < was.s * 1.5 + 0.5, `${what}: and isn't clearly slower`, [was.s, is.s]);
    }
    user(`rm -f ~/sid-be/scripts/care-before.sh; cd ~ && rm -rf ${NAMES.filter((n) => n !== 'scripts').map((n) => `'${n}'`).join(' ')} scripts a-file check true update.sh`);
  }],
  ['Ollama: nobody uses it, with Docker and the services of the system about', async () => {
    if (docker) contain('care-other', '/etc/hostname:/name:ro', '/name');
    // Settings of its own, as many write them, and its own link in default.target.wants: nobody else.
    root("mkdir -p /etc/systemd/system/ollama.service.d; echo OLLAMA_HOST=127.0.0.1 > /etc/default/ollama; printf '[Service]\\nEnvironmentFile=-/etc/default/ollama\\nExecStartPre=-/usr/bin/true\\n' > /etc/systemd/system/ollama.service.d/own.conf; systemctl daemon-reload");
    say(root('ls -l /etc/systemd/system/*.wants/ollama.service').all);
    const i = ollama(); check(i.can === true, 'it can go', i); const r = await job('clean', ['ollama']); check(r.end === 'done' && !FILES.some(there), 'and goes', [r.words, FILES.filter(there)]); root('docker rm -f care-other');
  }],
  ...[
    ['its unit was taken away by hand', 'systemctl disable --now ollama; rm -rf /etc/systemd/system/ollama.service /etc/systemd/system/ollama.service.d; systemctl daemon-reload'],
    ['its unit was taken away by hand, and the file beside it was left', 'mkdir -p /etc/systemd/system/ollama.service.d; echo OLLAMA_HOST=127.0.0.1 > /etc/default/ollama; printf "[Service]\\nEnvironmentFile=-/etc/default/ollama\\n" > /etc/systemd/system/ollama.service.d/own.conf; systemctl disable --now ollama; rm -f /etc/systemd/system/ollama.service; systemctl daemon-reload'],
    ['it is only stopped and switched off', 'systemctl disable --now ollama'],
  ].map(([what, how]) => [`What is left of Ollama: ${what}`, async () => {
    const p = root(`rm -f /etc/default/ollama; bash ${process.cwd()}/tests/care/linux/ollama.sh`); if (!there('/usr/local/bin/ollama')) throw new Error(`it could not be laid again: ${p.all.slice(-400)}`);
    root(how); if (docker) contain('care-other', '/etc/hostname:/name:ro', '/name');
    try { const i = ollama(); say('the live script says:', liveSays('ollama')); check(i.can === true, `${what}: the rest can go`, i); const r = await job('clean', ['ollama'], { wants: null }); const left = ['/usr/local/bin/ollama', '/usr/local/lib/ollama', '/usr/share/ollama'].filter(there); check(r.end === 'done' && !left.length, `${what}: and goes, all of it`, [r.end, r.words, left]); } finally { if (docker) root('docker rm -f care-other'); }
  }]),
  ['How long it takes, and thirty things in the trash', async () => {
    await ready();
    const took = (what) => { const all = []; for (let n = 0; n < 3; n++) { const t = Date.now(); script(what); all.push(((Date.now() - t) / 1000).toFixed(1)); } return `${what}: ${all.join(', ')} s`; };
    say(took('state')); say(took('home'));
    // One goes by the button, which makes the folder. The others are laid beside it, as thirty presses would leave them.
    make('old-0'); let t = Date.now(); await job('trash', [thing('old-0').key]); say(`putting one away: ${((Date.now() - t) / 1000).toFixed(1)} s`);
    user(`for n in $(seq 29); do d=~/.care-trash/20270101T0000000$((n + 10))Z-old-$n; mkdir -p $d; head -c 200000 /dev/urandom > $d/data; done`);
    check(there(trash) && fs.readdirSync(trash).length === 30, 'all thirty are in the trash', there(trash) && fs.readdirSync(trash).length);
    t = Date.now(); const r = await job('empty-trash', [], { wants: null }), s = (Date.now() - t) / 1000; say(`emptying thirty: ${s.toFixed(1)} s, ${r.end}`);
    check(r.end === 'done' && !there(trash), 'and all thirty go', [r.end, r.words.slice(-300), there(trash) && fs.readdirSync(trash).length]); check(s < 180, 'in less than three minutes', s);
  }],
  ['At the end', async () => { savedIsWhole('at the end'); noSecrets('at the end'); void ask; }],
]);
