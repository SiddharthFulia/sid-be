// What nobody uses: is it really nobody? Each way in which something is used without being connected or open at
// the moment is set up for real, and then the page must not recommend it, and a press must not take it. After
// that the other side: what is recommended goes, by the order of the button alone, and nothing else goes.
//
//   node hidden.mjs used | goes | poor | phone | cores        after machine.sh and hidden.sh

import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { APP, H, ask, check, freeBytes, healthy, job, logIn, look, noSecrets, onlyThis, openCare, part, picture, press, processes, ready, root, run, savedIsWhole, say, sleep, there, unproved, user } from './stand.mjs';

const WHAT = process.argv[2];
const BLOB = '/usr/share/ollama/.ollama/models/blobs/sha256-made-up', NODES = `${H}/.nvm/versions/node`;
const VERDICTS = ['remove', 'fine', 'look', 'keep'];

/** Until the looking has ended. */
async function settled(ms = 240_000) {
  const from = Date.now(); let r, first = null;
  for (;;) {
    r = await look();
    if (r.status !== 200) throw new Error(`GET /admin/care: ${r.status} ${r.text.slice(0, 300)}`);
    first ??= r.ms;
    if (r.data.advice && !r.data.advice.looking && r.data.advice.lookedAt) return { ...r.data, tookMs: Date.now() - from, firstMs: first };
    if (Date.now() - from > ms) throw new Error(`it still looks after ${ms / 1000} s: ${JSON.stringify(r.data.advice)}`);
    await sleep(700);
  }
}
/** A look that knows nothing of before: the API begins anew. */
async function fresh() { user('pm2 restart sid-be >/dev/null'); await healthy(); await ready(); return settled(); }
/** Nobody has read or written it for two months. */
const old = () => root(`find /usr/share/ollama/.ollama ${H}/.ollama -type f -exec touch -d '90 days ago' {} + 2>/dev/null; true`);
const of = (d, id) => d.items.find((i) => i.id === id);
const shape = (a) => a && VERDICTS.includes(a.verdict) && typeof a.why === 'string' && a.why.length > 5 && a.why.length <= 400 && Array.isArray(a.usedBy) && (a.lastUsedAt === null || (!Number.isNaN(Date.parse(a.lastUsedAt)) && Date.parse(a.lastUsedAt) < Date.now() + 60_000)) && typeof a.regrows === 'boolean';
const print = (d) => { for (const i of d.items) say(`${i.id}: ${i.sizeBytes} can ${i.can} ${i.why ?? ''} | ${i.advice?.verdict} | ${i.advice?.why} | ${i.advice?.usedBy?.join(', ')} | ${i.advice?.lastUsedAt} | ${i.advice?.regrows}`); say(d.advice); };

/** Is the sum the sum, and is only recommended what can go? */
function holds(d, what) {
  const { advice, items } = d, chosen = advice.ids.map((id) => of(d, id));
  check(items.every((i) => (i.advice === null ? !i.can || !i.sizeBytes : shape(i.advice))), `${what}: every thing has its advice, whole`, items.filter((i) => i.advice && !shape(i.advice)).map((i) => [i.id, i.advice]));
  check(chosen.every(Boolean) && new Set(advice.ids).size === advice.ids.length, `${what}: recommended is only what is in the list, once`, advice.ids);
  check(chosen.every((i) => i?.can && ['remove', 'fine'].includes(i.advice.verdict) && i.sizeBytes > 1e6), `${what}: recommended is only what can go now and is worth it`, chosen.map((i) => [i?.id, i?.can, i?.advice?.verdict, i?.sizeBytes]));
  check(advice.bytes === chosen.reduce((n, i) => n + (i?.sizeBytes ?? 0), 0), `${what}: the sum is the sum`, advice);
  check(items.every((i) => i.advice?.verdict !== 'remove' || !i.advice.usedBy.length), `${what}: nothing is called unused and used by somebody`);
  check(items.every((i) => i.advice?.verdict !== 'keep' || !advice.ids.includes(i.id)), `${what}: what has to stay is not recommended`);
}

// ── Used, and nobody is connected ───────────────────────────────

const unit = (name, text) => root(`cat > /etc/systemd/system/${name}; systemctl daemon-reload`, { input: text });
const noUnit = (...names) => root(`for u in ${names.join(' ')}; do systemctl disable --now $u 2>/dev/null; rm -rf /etc/systemd/system/$u /etc/systemd/system/$u.d; done; systemctl daemon-reload; systemctl reset-failed; true`);
const background = (line) => { const c = spawn('bash', ['-c', `exec ${line}`], { stdio: 'ignore' }); return () => { c.kill('SIGKILL'); }; };
const WAYS = [
  ['a cron line calls it', () => root(`printf '5 3 * * * ubuntu /usr/local/bin/ollama run made-up\\n' > /etc/cron.d/nightly`), () => root('rm /etc/cron.d/nightly')],
  ['a cron line calls a script that asks it', () => root(`printf '#!/bin/sh\\ncurl -s http://127.0.0.1:11434/api/tags\\n' > /usr/local/sbin/ask-it; chmod 755 /usr/local/sbin/ask-it; printf '5 3 * * * root /usr/local/sbin/ask-it\\n' > /etc/cron.d/nightly`), () => root('rm /etc/cron.d/nightly /usr/local/sbin/ask-it')],
  ['a script of cron.daily', () => root(`printf '#!/bin/sh\\n/usr/local/bin/ollama list\\n' > /etc/cron.daily/ask-it; chmod 755 /etc/cron.daily/ask-it`), () => root('rm /etc/cron.daily/ask-it')],
  ['the crontab of another user', () => root(`useradd -m other; echo '5 3 * * * /usr/local/bin/ollama list' | crontab -u other -`), () => root('crontab -u other -r; userdel -r other 2>/dev/null')],
  ['a timer that runs once a day', () => { root(`printf '#!/bin/sh\\ncurl -s http://localhost:11434/api/tags\\n' > /usr/local/sbin/ask-it; chmod 755 /usr/local/sbin/ask-it`); unit('ask-it.service', '[Service]\nType=oneshot\nExecStart=/usr/local/sbin/ask-it\n'); unit('ask-it.timer', '[Timer]\nOnCalendar=*-*-* 03:00:00\n[Install]\nWantedBy=timers.target\n'); root('systemctl enable --now ask-it.timer'); }, () => { noUnit('ask-it.timer', 'ask-it.service'); root('rm /usr/local/sbin/ask-it'); }],
  ['a service that is stopped now but starts with the system needs it', () => { unit('needs-it.service', '[Unit]\nRequires=ollama.service\nAfter=ollama.service\n[Service]\nExecStart=/bin/sleep infinity\n[Install]\nWantedBy=multi-user.target\n'); root('systemctl enable needs-it.service'); }, () => noUnit('needs-it.service')],
  ['a drop-in of a service names its models', () => { unit('reads-it.service', '[Service]\nExecStart=/bin/sleep infinity\n[Install]\nWantedBy=multi-user.target\n'); root('mkdir -p /etc/systemd/system/reads-it.service.d; printf "[Service]\\nEnvironment=MODELS=/usr/share/ollama/.ollama/models\\n" > /etc/systemd/system/reads-it.service.d/where.conf; systemctl daemon-reload; systemctl enable --now reads-it'); }, () => noUnit('reads-it.service')],
  ['a file of settings a service reads names its models', () => { root('echo MODELS=/usr/share/ollama/.ollama/models > /etc/default/reads-it'); unit('reads-it.service', '[Service]\nEnvironmentFile=/etc/default/reads-it\nExecStart=/bin/sleep infinity\n[Install]\nWantedBy=multi-user.target\n'); root('systemctl enable --now reads-it'); }, () => { noUnit('reads-it.service'); root('rm /etc/default/reads-it'); }],
  ['a service names a link that leads into it', () => { root('ln -sfn /usr/share/ollama/.ollama/models /opt/ai-models'); unit('reads-it.service', '[Service]\nExecStart=/bin/sh -c "ls /opt/ai-models; sleep infinity"\n[Install]\nWantedBy=multi-user.target\n'); root('systemctl enable --now reads-it'); }, () => { noUnit('reads-it.service'); root('rm /opt/ai-models'); }],
  ['a unit of the user', () => user(`mkdir -p ~/.config/systemd/user; printf '[Service]\\nExecStart=/usr/local/bin/ollama run made-up\\n[Install]\\nWantedBy=default.target\\n' > ~/.config/systemd/user/talks.service`), () => user('rm -r ~/.config/systemd/user')],
  ['nginx hands a path on to it', () => root(`mkdir -p /etc/nginx/sites-enabled; printf 'server { location /ai/ { proxy_pass http://127.0.0.1:11434/; } }\\n' > /etc/nginx/sites-enabled/ai`), () => root('rm /etc/nginx/sites-enabled/ai')],
  ['the running version of the site asks it', () => user(`printf 'export const ask = () => fetch("http://127.0.0.1:11434/api/generate");\\n' > ~/sid-be/services/askIt.js`), () => user('rm ~/sid-be/services/askIt.js')],
  ['a line of .env has its name', () => root(`printf 'OLLAMA_URL=http://127.0.0.1:11434\\n' >> ${APP}/.env`), () => root(`sed -i '/^OLLAMA_URL=/d' ${APP}/.env`), 'sign'],
  ['a program of PM2 that is stopped now', () => user(`mkdir -p ~/asks; printf 'setInterval(() => {}, 1000); // http://127.0.0.1:11434\\n' > ~/asks/ollama-bot.js; cd ~/asks; pm2 start ollama-bot.js --name ollama-bot >/dev/null; pm2 stop ollama-bot >/dev/null; pm2 save >/dev/null`), () => user('pm2 delete ollama-bot >/dev/null; pm2 save >/dev/null; rm -r ~/asks')],
  ['a program knows its folder by its surroundings only', () => { WAYS.end = background('env OLLAMA_MODELS=/usr/share/ollama/.ollama/models sleep 900'); }, () => WAYS.end()],
  ['a container that runs has its models mounted', () => root('docker run -d --name care-mounts -v /usr/share/ollama/.ollama/models:/models:ro care/runs:1'), () => root('docker rm -f care-mounts'), 'docker'],
  ['a container that is stopped has its models mounted', () => root('docker run -d --name care-mounts -v /usr/share/ollama/.ollama/models:/models:ro care/runs:1; docker kill care-mounts'), () => root('docker rm -f care-mounts'), 'docker'],
  ['a loop device lies on one of its files', () => root(`truncate -s 8M /usr/share/ollama/.ollama/disk.img; losetup -f --show /usr/share/ollama/.ollama/disk.img > /tmp/loop`), () => root('losetup -d $(cat /tmp/loop); rm /usr/share/ollama/.ollama/disk.img')],
  ['its models are hung in at another place too', () => root('mkdir -p /mnt/models; mount --bind /usr/share/ollama/.ollama/models /mnt/models'), () => root('umount /mnt/models; rmdir /mnt/models')],
  // A sign before the path, a folder of its own, a module, a program that is no text, two services with one script.
  ...[
    ['its program may fail (-)', 'ExecStart=-/data/asks/ask', '/data/asks/ask'],
    ['two signs before its program (-+)', 'ExecStart=-+/data/asks/ask', '/data/asks/ask'],
    ['settings that may be missing (-)', 'EnvironmentFile=-/data/asks/bot.conf\nExecStart=/usr/bin/true', '/data/asks/bot.conf', 'LLM_URL=http://127.0.0.1:11434\n'],
    ['a .env that may be missing (-)', 'EnvironmentFile=-/opt/asks/.env\nExecStart=/usr/bin/true', '/opt/asks/.env', 'LLM_URL=http://127.0.0.1:11434\n'],
    ['it begins in /app', 'WorkingDirectory=/app\nExecStart=/bin/sh ./ask', '/app/ask'],
    ['it begins in /app, and its code is a module there', 'WorkingDirectory=/app\nExecStart=/usr/bin/python3 -m bot', '/app/bot/__main__.py', 'URL = "http://127.0.0.1:11434"\n'],
    ['it begins in a folder closed to us', 'WorkingDirectory=/root/asks\nExecStart=/bin/sh ./ask', '/root/asks/ask'],
    ['its program lies in /var/lib', 'ExecStart=/var/lib/asks/ask', '/var/lib/asks/ask'],
  ].map(([what, lines, file, text = '#!/bin/sh\ncurl -s http://127.0.0.1:11434/api/tags\n']) => [`a timer once a month: ${what}`, () => {
    root(`mkdir -p $(dirname ${file}); cat > ${file}; chmod 755 ${file}`, { input: text }); unit('asks-it.service', `[Service]\nType=oneshot\n${lines}\n`); unit('asks-it.timer', '[Timer]\nOnCalendar=monthly\n[Install]\nWantedBy=timers.target\n'); return root('systemctl enable --now asks-it.timer');
  }, () => { noUnit('asks-it.timer', 'asks-it.service'); root('rm -rf /data/asks /opt/asks /app /root/asks /var/lib/asks'); }]),
  ['two services start the same script, and the first is switched off', () => { root(`mkdir -p /opt/asks; printf '#!/bin/sh\\ncurl -s http://127.0.0.1:11434/\\n' > /opt/asks/ask; chmod 755 /opt/asks/ask`); for (const n of ['aa-asks', 'zz-asks']) unit(`${n}.service`, '[Service]\nType=oneshot\nExecStart=/opt/asks/ask\n[Install]\nWantedBy=multi-user.target\n'); root('systemctl enable zz-asks'); }, () => { noUnit('aa-asks.service', 'zz-asks.service'); root('rm -rf /opt/asks'); }],
  ['two services start the same script, and the second is switched off', () => { root(`mkdir -p /opt/asks; printf '#!/bin/sh\\ncurl -s http://127.0.0.1:11434/\\n' > /opt/asks/ask; chmod 755 /opt/asks/ask`); for (const n of ['aa-asks', 'zz-asks']) unit(`${n}.service`, '[Service]\nType=oneshot\nExecStart=/opt/asks/ask\n[Install]\nWantedBy=multi-user.target\n'); root('systemctl enable aa-asks'); }, () => { noUnit('aa-asks.service', 'zz-asks.service'); root('rm -rf /opt/asks'); }],
  // Ruled on 2 January: what only such a module names is `look`, and a press on `look` is the owner's own. A timer of once a month has read the model within the month.
  ['a module in a folder closed to us, once a month', () => { root('mkdir -p /root/asks/bot; cat > /root/asks/bot/__main__.py', { input: 'URL = "http://127.0.0.1:11434"\n' }); unit('asks-it.service', '[Service]\nType=oneshot\nWorkingDirectory=/root/asks\nExecStart=/usr/bin/python3 -m bot\n'); unit('asks-it.timer', '[Timer]\nOnCalendar=monthly\n[Install]\nWantedBy=timers.target\n'); root(`find /usr/share/ollama/.ollama/models -type f -exec touch -d '25 days ago' {} +`); return root('systemctl enable --now asks-it.timer'); }, () => { noUnit('asks-it.timer', 'asks-it.service'); root('rm -rf /root/asks'); old(); }, 'sign'],
  ['a program that is no text has its address built in', () => { root(`mkdir -p /opt/asks; printf 'int main(void) { volatile const char *u = "http://127.0.0.1:11434/api/generate"; return u[0] == 0; }\\n' > /tmp/asks.c; gcc -o /opt/asks/asks /tmp/asks.c; rm /tmp/asks.c`); unit('asks-it.service', '[Service]\nType=oneshot\nExecStart=/opt/asks/asks\n'); unit('asks-it.timer', '[Timer]\nOnCalendar=monthly\n[Install]\nWantedBy=timers.target\n'); root('systemctl enable --now asks-it.timer'); }, () => { noUnit('asks-it.timer', 'asks-it.service'); root('rm -rf /opt/asks'); }, 'sign'],
  ['a program reads a model and closes it again', () => root(`touch -a -d '2 days ago' ${BLOB}; cat ${BLOB} > /dev/null`), () => old(), 'read'],
];
const docker = () => root('docker info >/dev/null 2>&1').code === 0;

const PARTS = {
  used: [
    ['Before anything uses it', async () => {
      old();
      // A script that lies about and has the name in it makes it `look`, and would hide what the ways below are for.
      const about = root(`find ${H} /opt /srv /usr/local/bin -maxdepth 4 \\( -path ${APP} -o -path ${H}/.nvm -o -path ${H}/.cache -o -path ${H}/.pm2 -o -name node_modules -o -name .git \\) -prune -o -type f -size -1000k ! -name ollama ! -path '*/.ollama/*' -exec grep -IliE 'ollama|[^0-9]11434([^0-9]|$)' -- {} + 2>/dev/null`).out.trim().split('\n').filter(Boolean);
      say('files of this machine with the name in them, put aside:', about);
      for (const f of about) root(`mkdir -p "/root/aside$(dirname '${f}')" && mv -- '${f}' "/root/aside${f}"`);
      const d = await fresh(); print(d); holds(d, 'at the beginning');
      say(`the first answer came after ${d.firstMs} ms, the looking took ${d.tookMs} ms`);
      check(of(d, 'ollama').advice.verdict === 'remove', 'Ollama, which nobody uses here, is recommended', of(d, 'ollama'));
    }],
    ...WAYS.map(([what, on, off, kind]) => [`Ollama: ${what}`, async () => {
      if (kind === 'docker' && !docker()) { unproved(`${what}: no Docker on this machine`); return; }
      const set = on(); if (set?.code) say('setting up said', set.all.slice(-300));
      try {
        const d = await fresh(), i = of(d, 'ollama'); say(i);
        check(!d.advice.ids.includes('ollama') && i.advice.verdict !== 'remove' && i.advice.verdict !== 'fine', `${what}: it is not recommended`, i);
        if (kind === 'read') check(Date.now() - Date.parse(i.advice.lastUsedAt) < 3600e3, `${what}: and it says when`, i.advice);
        // A line name in a .env is only a sign: it is never recommended, and the owner may still press.
        else if (kind === 'sign') check(['look', 'keep'].includes(i.advice.verdict), `${what}: only the owner can tell`, i);
        else {
          check(i.advice.verdict === 'keep' || i.advice.verdict === 'look', `${what}: it says keep or look`, i.advice);
          const r = await job('clean', ['ollama'], { wants: null });
          check(r.end !== 'done' && there(BLOB) && there('/usr/local/bin/ollama'), `${what}: and a press doesn't take it`, [r.status, r.end, r.words]);
        }
      } finally { off(); }
      if (!there(BLOB) || !there('/etc/systemd/system/ollama.service')) { root('bash tests/care/linux/ollama.sh'); old(); }
      if (root('systemctl is-active ollama').out.trim() !== 'active') { check(false, `${what}: Ollama still runs after the refusal`); root('systemctl enable --now ollama'); }
    }]),
    ['Use begins after the page has recommended it', async () => {
      const d = await fresh(); check(d.advice.ids.includes('ollama'), 'it is recommended', of(d, 'ollama').advice);
      root(`printf '5 3 * * * ubuntu /usr/local/bin/ollama run made-up\\n' > /etc/cron.d/nightly`);
      const r = await job('clean', ['ollama'], { wants: null });
      check(r.end !== 'done' && there(BLOB), 'the press looks again and leaves it', [r.status, r.end, r.words]);
      root('rm /etc/cron.d/nightly'); if (!there(BLOB)) root('bash tests/care/linux/ollama.sh');
    }],
    ['Our own looking is no use', async () => {
      old();
      await fresh(); user('du -s ~ /usr/share >/dev/null 2>&1'); root('du -s /usr/share/ollama; find /usr/share/ollama -type f | wc -l'); const d = await fresh(), i = of(d, 'ollama');
      check(i.advice.lastUsedAt === null || Date.now() - Date.parse(i.advice.lastUsedAt) > 30 * 86400e3, 'after two looks and a measurement the last use is still three months ago', i.advice);
      check(d.advice.ids.includes('ollama'), 'and it is still recommended');
    }],
    ['A disk that doesn\'t keep the time of reading', async () => {
      root('mount -o remount,noatime /'); say(root("grep ' / / ' /proc/self/mountinfo").out);
      try { const d = await fresh(), i = of(d, 'ollama'); say(i); check(i.advice.lastUsedAt === null && i.advice.verdict === 'look' && !d.advice.ids.includes('ollama'), 'it says no time, and on that ground nothing is recommended', i.advice); const m = of(d, 'old-models'); check(!m || (m.advice.verdict !== 'remove' && !d.advice.ids.includes('old-models') && !/30 days/.test(m.advice.why)), 'nor that nobody read a model for 30 days', m); } finally { root('mount -o remount,relatime /'); }
    }],
    ['Somebody may not be looked at', async () => {
      for (const [what, on, off] of [
        ['the processes of others are hidden', 'mount -o remount,hidepid=2 /proc', 'mount -o remount,hidepid=0 /proc'],
        ['the right to look at all is taken away', "printf '%s\\n' 'ubuntu ALL=(ALL) NOPASSWD: ALL, !/usr/bin/timeout * find *, !/usr/bin/find *' > /etc/sudoers.d/zz-look && chmod 440 /etc/sudoers.d/zz-look", 'rm -f /etc/sudoers.d/zz-look'],
      ]) {
        const end = background('/bin/sh -c "cd /usr/share/ollama && exec sleep 900"'); root(on);
        try { const d = await fresh(), i = of(d, 'ollama'); say(what, i); check(i.advice.verdict !== 'remove' && !d.advice.ids.includes('ollama'), `${what}: no recommendation`, i.advice); } finally { root(off); end(); }
      }
    }],
    ['What looks the same and is used', async () => {
      const d = await fresh(), all = JSON.stringify(d); print(d); holds(d, 'with everything');
      check(!/precious|project-2024|old backup|by-unit|core-business|n8n/.test(all), 'no name of the home folder without the second key', all.match(/.{60}(precious|project-2024|old backup|by-unit|core-business).{60}/)?.[0]);
      check(!d.advice.ids.includes('old-models') && of(d, 'old-models')?.advice?.verdict !== 'remove', 'old models are never recommended', of(d, 'old-models'));
      const h = await ask('GET', '/admin/care/home', { ms: 120_000 });
      for (const i of h.data.items) say(`${JSON.stringify(i.name)}: can ${i.can} ${i.why ?? ''} | ${JSON.stringify(i.advice)}`);
      check(h.data.items.every((i) => shape(i.advice)), 'every thing of the home folder has its advice', h.data.items.filter((i) => !shape(i.advice)).slice(0, 5));
      check(h.data.items.every((i) => i.advice?.verdict !== 'remove' && i.advice?.verdict !== 'fine'), 'nothing of the home folder is called unused for sure', h.data.items.filter((i) => ['remove', 'fine'].includes(i.advice?.verdict)).map((i) => [i.name, i.advice]));
      check(h.data.items.every((i) => i.can || i.advice?.verdict !== 'look' || i.advice), 'and what can\'t go says so', h.data.items.filter((i) => !i.can).map((i) => [i.name, i.advice?.verdict]));
    }],
    ['At the end', async () => { savedIsWhole('after all that looking'); noSecrets('after all that looking'); }],
  ],

  goes: [
    ['One press takes everything that is recommended', async () => {
      let d = await fresh(); print(d); holds(d, 'before');
      const before = picture(), free = freeBytes('/'), ids = d.advice.ids, said = d.advice.bytes;
      const docked = docker() ? { all: root('docker ps -a --format "{{.Names}} {{.Image}} {{.State}}" | sort; docker volume ls -q | sort').out, pictures: root('docker images -a --format "{{.Repository}}:{{.Tag}}" | sort').out } : null;
      const site = processes().map((p) => [p.name, p.pid]);
      const r = await job('clean', ids, { ms: 900_000 });
      check(r.status === 202 && r.end === 'done', 'the order of the button alone is enough', [r.status, r.last]);
      const really = freeBytes('/') - free;
      check(Math.abs(really - said) < 0.25 * said + 60e6 && Math.abs((r.freed ?? 0) - really) < 0.1 * Math.abs(really) + 40e6, `promised ${(said / 1e6).toFixed(0)} MB, said ${(r.freed / 1e6).toFixed(0)} MB, the disk says ${(really / 1e6).toFixed(0)} MB`);
      check(JSON.stringify(site) === JSON.stringify(processes().map((p) => [p.name, p.pid])), 'no program of the site was restarted by it (needrestart)', [site, processes().map((p) => [p.name, p.pid])]);
      const after = picture(), gone = [...before.keys()].filter((p) => !after.has(p));
      say(`${gone.length} files and folders went, by place:`, [...gone.reduce((m, p) => m.set(p.split('/').slice(0, 5).join('/'), (m.get(p.split('/').slice(0, 5).join('/')) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1]).slice(0, 40));
      // Each of these looks like one that goes.
      for (const [p, why] of [[`${NODES}/v22.22.2/bin/node`, 'the Node that runs'], [`${NODES}/v18.20.4/bin/node`, 'the Node a cron line names'], [`${NODES}/v21.7.3/bin/node`, 'the Node a link leads to'],
        ['/boot/vmlinuz-9.9.0-1-made-up', 'the newest kernel, which runs after the next start'], [`/boot/vmlinuz-${root('uname -r').out.trim()}`, 'the kernel that runs'],
        [`${APP}/core`, 'a file called core that is no dump'], [`${H}/core-business/core/notes.txt`, 'a folder called core'], [`${APP}/data/ml/core`, 'something a visitor saved'], ['/var/crash', 'the folder of the dumps'],
        [`${H}/.cache/huggingface/hub/models--someone--forgotten/blobs/made-up-1`, 'a model nobody was asked about'], [`${H}/.cache/torch/hub/checkpoints/forgotten.pth`, 'another one'], [`${H}/precious/inside/keep.bin`, 'the owner\'s own things'], [`${H}/old backup.tar`, 'more of them']]) check(there(p), `still there: ${why}`, p);
      if (docked) {
        check(root('docker ps -a --format "{{.Names}} {{.Image}} {{.State}}" | sort; docker volume ls -q | sort').out === docked.all, 'every container and every volume is as it was', docked.all);
        check(root('cat $(docker volume inspect -f "{{.Mountpoint}}" care-alone)/only-copy').out.trim() === 'precious', 'a volume no container has still holds its file');
        const pictures = root('docker images -a --format "{{.Repository}}:{{.Tag}}" | sort').out; say('pictures before', docked.pictures, 'and after', pictures);
        for (const p of ['care/runs:1', 'care/stopped:1', 'care/created:1']) check(pictures.includes(p), `the picture of a container stays: ${p}`);
        if (ids.includes('docker-unused')) check(!pictures.includes('care/nobody:1'), 'and the one of none is gone', pictures);
      } else unproved('Docker isn\'t here');
      const broken = root('dpkg --audit; dpkg -l | grep -vE "^(ii|rc|hi|\\|/|\\+|Desired|\\|)" | head').out.trim(); check(!broken, 'the package system is whole', broken);
      d = await settled(); print(d); holds(d, 'afterwards');
      check(!d.advice.ids.some((id) => ids.includes(id)), 'and nothing of it is recommended again', d.advice);
      const again = await job('clean', ids, { wants: null }); // A press from a page that is out of date: what has to stay by now is refused, and that is said. It may never hang, go silent or take anything that stays.
      check(again.status === 202 && ['done', 'failed'].includes(again.end) && !!again.last?.say, 'pressed again: it ends, and says how', [again.status, again.end, again.last]); say('pressed again:', again.end, again.last?.code ?? '', again.last?.say);
      savedIsWhole('after the press');
    }],
    // Opening the page begins a look, and who has just opened it is who presses.
    ['While the look is under way nothing stays because of it', async () => {
      const list = (what) => { try { return JSON.parse(user(`cd ~/sid-be && bash scripts/care.sh ${what}`, { ms: 60_000 }).out); } catch { return null; } };
      const thing = (d) => new Map((d?.items ?? []).map((i) => [i.id ?? i.key, i]));
      await settled(); const before = { state: thing(list('state')), home: thing(list('home')) }, wrong = new Map(); let looks = 0, over = false;
      for (let round = 0; round < 3; round += 1) {
        over = false; const c = spawn('sudo', ['-u', 'ubuntu', 'bash', '-c', 'cd ~ubuntu/sid-be && HOME=/home/ubuntu exec bash scripts/care.sh advice'], { stdio: 'ignore' }); c.on('exit', () => { over = true; });
        while (!over) {
          for (const what of ['state', 'home']) {
            await sleep(1); if (over) break; looks += 1;      // eslint-disable-line no-await-in-loop
            for (const [id, i] of thing(list(what))) if (before[what].get(id)?.can && !i.can) wrong.set(`${id}: ${i.why}`, (wrong.get(`${id}: ${i.why}`) ?? 0) + 1);
          }
        }
      }
      say(`${looks} times asked beside three looks`, [...wrong]); check(looks > 5, 'asked often enough to say something'); check(!wrong.size, 'the look itself never makes something stay', [...wrong]);
    }],
    ['Each of the rest by itself', async () => {
      const d = await settled();
      for (const i of d.items.filter((x) => x.can)) {
        let r = await job('clean', [i.id], { wants: null, ms: 600_000 });
        say(i.id, i.advice?.verdict, r.end, r.words); check(r.end === 'done', `${i.id}: goes by the press alone`, r.last);
        if (r.end !== 'done') { await settled(); r = await job('clean', [i.id], { wants: null, ms: 600_000 }); say(i.id, 'once more, when nobody looks:', r.end, r.words); check(r.end === 'done', `${i.id}: goes when nobody looks`, r.last); }
      }
      check(!there('/boot/vmlinuz-5.4.0-1-made-up'), 'the old kernel went'); check(there('/boot/vmlinuz-9.9.0-1-made-up') && (there(`/boot/vmlinuz-${root('uname -r').out.trim()}`) || !root('ls /boot/vmlinuz-*').out.includes(root('uname -r').out.trim())), 'the newest one and the one that runs stay');
      onlyThis('after all of them', picture(), picture());
    }],
    ['At the end', async () => { savedIsWhole('after all of it'); noSecrets('after all of it'); user('pm2 restart all >/dev/null'); check(await healthy(), 'and the site starts again'); }],
  ],

  poor: [
    ['Without administrator rights', async () => {
      const d = await fresh(); print(d); holds(d, 'without rights'); check(d.root === false, 'there are none');
      check(of(d, 'ollama').advice.verdict !== 'remove', 'Ollama, whose files can\'t be looked at, is not called unused', of(d, 'ollama').advice);
      for (const id of ['pip-cache', 'npm-cache', 'site-logs', 'join-uploads']) check(of(d, id)?.can === true, `${id} can go`, of(d, id));
      const mine = d.items.filter((i) => i.can).map((i) => i.id); say('can go without rights:', mine);
      const r = await job('clean', mine, { ms: 600_000 }); check(r.end === 'done', 'and goes', r.last);
      const h = await ask('GET', '/admin/care/home', { ms: 120_000 }); for (const i of h.data.items) say(`${JSON.stringify(i.name)}: can ${i.can} ${i.why ?? ''} | ${JSON.stringify(i.advice)}`);
      const own = h.data.items.find((i) => i.name === 'old backup.tar'); check(own?.can === true, 'a thing of the home folder can go without rights', own);
      if (own?.can) { const t = await job('trash', [own.key]); check(t.end === 'done', 'and goes into the trash', t.last); const e = await job('empty-trash'); check(e.end === 'done' && !there(`${H}/old backup.tar`), 'and out of it', e.last); }
    }],
    ['At the end', async () => { savedIsWhole('without rights'); noSecrets('without rights'); }],
  ],

  phone: [
    ['The answer to the order never arrives', async () => {
      await ready(); const d = await settled();
      const ids = d.items.filter((i) => i.can).map((i) => i.id).filter((id) => ['pip-cache', 'npm-cache', 'ollama', 'old-logs', 'journal'].includes(id));
      const lost = await ask('POST', '/admin/care/jobs', { body: { kind: 'clean', ids }, ms: 60 }); say('the order went out, and the line broke:', lost.status, lost.text);
      await sleep(400);
      const second = await press('clean', ids); say('pressed again:', second.status, second.text.slice(0, 300));
      check([409, 202].includes(second.status), 'the second press is answered', second.text);
      const jobs = (await ask('GET', '/admin/care/jobs')).data.jobs; say(jobs.slice(0, 3));
      check(jobs.filter((j) => j.kind === 'clean' && !j.end).length <= 1, 'one job at a time', jobs.slice(0, 3));
      const seen = (await look()).data; check(jobs[0].end || seen.busy?.id === jobs[0].id, 'whoever opens the page now sees it', seen.busy);
      // Another device: its own login, no key.
      const here = { token: (await ask('POST', '/auth/vault-login', { body: { password: fs.readFileSync('/root/care-test', 'utf8').match(/PASSWORD=(.*)/)[1] }, token: null, careKey: null })).data.token, careKey: null };
      const there_ = await ask('GET', '/admin/care', { ...here, ms: 60_000 }); check(there_.status === 200 && (jobs[0].end || there_.data.busy), 'another device sees it too, without the second key', there_.data?.busy);
      check((await ask('GET', '/admin/care/home', here)).status === 403 && (await ask('POST', '/admin/care/jobs', { ...here, body: { kind: 'clean', ids: ['pip-cache'] } })).status === 403, 'but no names, and no order');
      // The screen was locked: the end is read later, every line once.
      const { follow } = await import('./stand.mjs'); await sleep(6000); const all = await follow(jobs[0].id, { cut: 2 });
      check(all.end === 'done' && !all.faults.length, 'the lines are read later, each of them once, and the end', [all.last, all.faults]);
      check(!there(BLOB) || !ids.includes('ollama'), 'and the work was done meanwhile');
    }],
    ['At the end', async () => { savedIsWhole('after the phone'); noSecrets('after the phone'); }],
  ],

  cores: [
    ['Two slow cores: the looking beside everybody else', async () => {
      // A home folder with as much in it as a real one, and a large cache.
      root(`mkdir -p /srv/many && cd /srv/many && for i in $(seq 300); do mkdir -p d$i; for j in $(seq 200); do echo $i.$j > d$i/$j.js; done; done; cp -a /srv/many ${H}/many-files; cp -a /srv/many /usr/share/ollama/many; for i in 1 2 3 4; do head -c 800000000 /dev/zero | tr '\\0' 'x' > /usr/share/ollama/.ollama/models/blobs/big-$i; done; chown -R ubuntu: ${H}/many-files`, { ms: 300_000 });
      const daemon = root("pgrep -f '[P]M2 v'").out.trim().split('\n')[0];
      const held = () => root(`for p in $(ps -eo pid,user,args | awk '$2=="ubuntu" {print $1}'); do taskset -acp 0,1 $p >/dev/null 2>&1; done; taskset -cp ${daemon}`).out.trim();
      say(held());
      const quiet = async (ms) => { const all = []; for (const until = Date.now() + ms; Date.now() < until; await sleep(20)) { const r = await ask('GET', '/health', { token: null, careKey: null, ms: 10_000 }); all.push(r.status === 200 ? r.ms : 99_999); } all.sort((a, b) => a - b); return { n: all.length, p50: all[all.length >> 1], p95: all[Math.floor(all.length * 0.95)], p99: all[Math.floor(all.length * 0.99)], max: all.at(-1) }; };
      for (const round of [1, 2, 3]) {
        user('pm2 restart sid-be >/dev/null'); await healthy(); held(); await sleep(12_000); root('sync; echo 3 > /proc/sys/vm/drop_caches');
        const alone = await quiet(8000);
        await ready(); const first = await look(); const from = Date.now(); let over = null, most = 0;
        const stop = setInterval(() => { const n = Number(root("ps -eo args | grep -cE '[c]are.sh|[g]rep .*sid-be|[f]ind /'").out); most = Math.max(most, n); }, 1000);
        const beside = quiet(15_000); while (!over && Date.now() - from < 120_000) { const r = await look(); if (r.data?.advice && !r.data.advice.looking) over = Date.now() - from; else await sleep(1000); }
        clearInterval(stop); const b = await beside;
        say(`round ${round}: alone`, alone, 'beside the looking', b, `the first answer after ${first.ms} ms, the looking over after ${over} ms, up to ${most} processes of it`);
        check(b.p95 < alone.p95 + 40 && b.p99 < 250, `round ${round}: others are not slower`, { alone, beside: b });
        check(over !== null, `round ${round}: the looking ends`, over);
      }
      const logged = root("grep -c 'sudo.*COMMAND' /var/log/auth.log").out.trim(); await fresh(); say(`one look writes ${Number(root("grep -c 'sudo.*COMMAND' /var/log/auth.log").out.trim()) - Number(logged)} lines into auth.log`);
      const calls = root("grep -c 'sudo.*COMMAND' /var/log/auth.log").out.trim(); for (let i = 0; i < 30; i++) await look(); const more = Number(root("grep -c 'sudo.*COMMAND' /var/log/auth.log").out.trim()) - Number(calls); check(more < 12, `thirty looks at the page don't look thirty times (${more} lines)`);
    }],
    ['The API ends while it looks', async () => {
      user('pm2 restart sid-be >/dev/null'); await healthy(); await ready(); await look(); await sleep(300);
      user('pm2 stop sid-be >/dev/null'); await sleep(2500); const left = root("ps -eo pid,args | grep '[c]are.sh' | grep -v ' work '").out.trim(); check(!left, 'nothing of it goes on without the API', left);
      user('pm2 start sid-be >/dev/null'); check(await healthy(), 'it starts again'); await ready(); const d = await settled(); check(d.advice.lookedAt, 'and looks anew');
    }],
  ],
};
if (!PARTS[WHAT]) { console.error(Object.keys(PARTS).join(' | ')); process.exit(2); }
part(`${WHAT}: ${user('git -C ~/sid-be log --oneline -1').out.trim()}`);
await logIn().catch(() => healthy().then(logIn)); void openCare;
await run([['Things nobody uses, and beside each one that somebody does', () => { const { all, code } = root('bash tests/care/linux/hidden.sh', { ms: 400_000 }); say(all.slice(-1800)); check(code === 0, 'they are there', all.slice(-600)); }], ...PARTS[WHAT]], { quietStart: true });
