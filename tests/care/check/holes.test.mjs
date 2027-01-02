// Cases in which the draft of 2 January (care-unused.sh) says `remove` although something uses it, or may.
// Each one is a server as it can be; the first line of each log says what was answered.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { box, MB, KB, BASH } = await import(`${at}/care/box.mjs`);
const { furnish } = await import(`${at}/care/furnished.mjs`);
const DAY = 86_400_000, ago = (d) => new Date(Date.now() - d * DAY);
fs.writeFileSync('read', 'x'); fs.utimesSync('read', ago(50), ago(50)); spawnSync(BASH, ['-c', 'stat read; [[ -f read ]]']);
const KEEPS = Date.now() - fs.statSync('read').atimeMs > 40 * DAY, timed = KEEPS ? {} : { skip: 'only where the time of reading is kept: Linux' };
const disk = (b, how = KEEPS ? 'rw,relatime' : 'rw,noatime') => b.put('/proc/self/mountinfo', `22 1 8:1 / / ${how} - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n`);
const BLOB = '/usr/share/ollama/.ollama/models/blobs/sha256-1';
const age = (b, days) => { for (const p of [BLOB, '/usr/share/ollama/.bashrc', '/usr/local/lib/ollama/libggml.so', '/usr/local/bin/ollama', `${b.home}/.ollama/history`]) fs.utimesSync(b.at(p), ago(days), ago(days)); };
const old = (b, p, days, what = 10 * KB) => { b.put(p, what); fs.utimesSync(b.at(p), ago(days), ago(days)); };
const ask = (b) => { const { out, err } = b.care(['advice']); try { return JSON.parse(out); } catch { throw new Error(`${out}\n${err}`); } };
const say = (b, id, what) => { const all = ask(b), i = all.items.find((x) => x.id === id); console.log(`${what} -> ${i.advice?.verdict ?? 'nothing'}, can ${i.can}: ${i.advice?.why ?? i.why}`); return { i, all }; };
const server = (days = 200) => { const b = furnish(); disk(b); age(b, days); return b; };
const not = (b, id, what) => { const { i } = say(b, id, what); assert.notEqual(i.advice?.verdict, 'remove', i.advice?.why); };

const OLLAMA = {
  'asked two days ago, and the disk keeps no time of reading': [{}, (b) => { age(b, 2); disk(b, 'rw,noatime'); }],
  'its models lie in another folder, and were read yesterday': [timed, (b) => { fs.rmSync(b.at('/usr/share/ollama/.ollama/models'), { recursive: true }); old(b, '/data/models/blobs/sha256-1', 1, MB); b.put('/etc/systemd/system/ollama.service.d/o.conf', '[Service]\nEnvironment="OLLAMA_MODELS=/data/models"\n'); }],
  'a service whose program keeps the address in a second file': [{}, (b) => { b.put('/etc/systemd/system/sum.service', '[Service]\nWorkingDirectory=/opt/sum\nExecStart=/usr/bin/python3 /opt/sum/main.py\n'); b.put('/opt/sum/main.py', 'from client import ask\nask()\n'); b.put('/opt/sum/client.py', 'URL = "http://127.0.0.1:11434"\n'); }],
  'the site has its address under a name of its own': [{}, (b) => { b.put(`${b.app}/.env`, 'PORT=4001\nLLM_URL=http://127.0.0.1:11434/v1\n'); b.put(`${b.app}/services/llm.js`, 'export const ask = () => fetch(`${process.env.LLM_URL}/chat/completions`);\n'); }],
  'the look at the settings of the programs is cut off': [{}, (b) => { b.process(70, ['python3', '/opt/x.py'], { environ: { LLM: 'http://localhost:11434' } }); b.tool('sudo', `[[ $1 == -n ]] && shift\ncase "$*" in *environ*) exit 124 ;; esac\nexec "$@"`); }],
};
for (const [what, [how, plant]] of Object.entries(OLLAMA)) test(`ollama: ${what}`, how, () => { const b = server(); plant(b); not(b, 'ollama', what); });

/** The site asked it until a version went live `dropped` days ago; its models were last read `read` days ago. */
const dropped = (days, read) => {
  const b = server(), { git } = b.git();
  const commit = (d, words, text) => { b.put(`${b.app}/services/llm.js`, text); git('home/ubuntu/sid-be', `export GIT_AUTHOR_DATE=@${Math.floor(ago(d) / 1000)} GIT_COMMITTER_DATE=@${Math.floor(ago(d) / 1000)}; git add services && git commit -qm ${words}`); };
  commit(days + 5, 'with', "fetch('http://127.0.0.1:11434/api/generate')\n"); commit(days, 'without', 'nothing any more\n'); age(b, read); return b;
};
// Decided by the lead on 2 January: `remove` only when its models were last read at least 60 days ago, whenever the site dropped it.
test('ollama: a service that runs each week, and the site dropped it three days ago', timed, () => {
  const b = dropped(3, 5);
  b.put('/etc/systemd/system/sum.timer', '[Timer]\nOnCalendar=weekly\n'); b.put('/etc/systemd/system/sum.service', '[Service]\nExecStart=/opt/sum/run\n'); b.put('/opt/sum/run', Buffer.from('7f454c460201010000', 'hex'));
  not(b, 'ollama', 'a program of its own each week, last five days ago');
});
for (const [days, read, verdict] of [[3, 3.5, 'look'], [10, 11, 'look'], [10, 4, 'look'], [70, 59, 'look'], [70, 61, 'remove']]) test(`ollama: the site dropped it ${days} days ago, last read ${read} days ago: ${verdict}`, timed, () => {
  const { i } = say(dropped(days, read), 'ollama', `dropped ${days}, read ${read}`); assert.deepEqual([i.advice.verdict, i.can], [verdict, true], i.advice.why);
  assert.ok(i.advice.lastUsedAt, 'the day of the last use is said'); if (verdict === 'look') assert.match(i.advice.why, /It was last used on \d+ \w+ 20\d\d\. .*another computer/);
});
test('ollama: somebody asks it between the recommendation and the press', timed, async () => {
  const b = server(), { advice } = say(b, 'ollama', 'before').i; assert.equal(advice.verdict, 'remove');
  fs.utimesSync(b.at(BLOB), new Date(), ago(200)); say(b, 'ollama', 'after');
  // So the page orders it: what was on show, and the second from which on a use is news.
  const job = await b.job('clean', `ollama:remove:${Math.floor(Date.parse(advice.lastUsedAt) / 1000) + 1}`); console.log('the press:', job.end, job.code, job.lines.at(-1).say, '| its models are there:', b.there(BLOB));
  assert.ok(b.there(BLOB));
});
test('a program from the home folder that keeps it is not named', () => {
  const b = server(); b.put(`${b.home}/my-secret-plan`, 'x'); b.process(70, ['/home/ubuntu/my-secret-plan', '--api', 'http://127.0.0.1:11434']);
  const { all } = say(b, 'ollama', 'a program of the home folder was started with its address'); const state = b.item('ollama'); console.log('the short look:', state.why);
  assert.ok(!JSON.stringify(all).includes('my-secret-plan')); assert.ok(!state.why.includes('my-secret-plan'));
});
test('the home folder: what the look itself reads is not "opened"', timed, () => {
  const b = server(); old(b, `${b.home}/project/run.sh`, 90, 'echo hello\n'); old(b, `${b.home}/project/big.bin`, 90, MB);
  const first = ask(b).home, second = ask(b).home; console.log('the first look:', JSON.stringify(first), 'the second:', JSON.stringify(second));
  for (const h of [...first, ...second]) assert.ok(Date.now() - Date.parse(h.lastUsedAt) > 80 * DAY, h.lastUsedAt);
});

const V = ['v22.22.2', 'v20.11.1', 'v18.19.0'], NVM = '/.nvm/versions/node/';
const nodes = () => { const b = box(); disk(b); b.pm2(); for (const v of V) { old(b, `${b.home}${NVM}${v}/bin/node`, 90, MB); old(b, `${b.home}${NVM}${v}/lib/node_modules/npm/index.js`, 90); } b.put(`${b.home}/.nvm/alias/default`, '22\n'); return b; };
const NODE = {
  'cron: nvm use 18': (b) => b.put('/etc/cron.d/x', '5 3 1 * * ubuntu . ~/.nvm/nvm.sh && nvm use 18 && node /home/ubuntu/job.js\n'),
  'cron: nvm-exec with NODE_VERSION': (b) => b.put('/etc/cron.d/x', '5 3 1 * * ubuntu NODE_VERSION=18 /home/ubuntu/.nvm/nvm-exec node /home/ubuntu/job.js\n'),
  'a script of cron: nvm exec': (b) => { b.put('/etc/cron.d/x', `5 3 1 * * ubuntu ${b.home}/job.sh\n`); b.put(`${b.home}/job.sh`, '#!/bin/bash\n. ~/.nvm/nvm.sh\nnvm exec v18 node job.js\n'); },
  'a service with a star in the path': (b) => b.put('/etc/systemd/system/x.service', `[Service]\nExecStart=/bin/bash -c "exec ${b.home}${NVM}v18*/bin/node x.js"\n`),
  'the disk keeps no time of reading': (b) => disk(b, 'rw,noatime'),
};
// v18 is the one in use. Nobody uses v20, so that one may go, and by a press v18 stays.
for (const [what, plant] of Object.entries(NODE)) test(`node: ${what}`, async () => {
  const b = nodes(); plant(b); const { i } = say(b, 'old-node', what), v18 = `${b.home}${NVM}v18.19.0/bin/node`;
  if (what.startsWith('the disk')) { assert.notEqual(i.advice?.verdict, 'remove'); return; }
  if (i.advice?.verdict === 'remove') assert.ok(!i.advice.why.includes('v18'), i.advice.why);
  const job = await b.job('clean', 'old-node'); console.log('   the press:', job.end, job.lines.at(-1).say, '| v18', b.there(v18), 'v22', b.there(`${b.home}${NVM}v22.22.2/bin/node`));
  if (!i.advice?.why.includes('v18')) assert.ok(b.there(v18), 'the one in use stays');
});

const ID = (c) => `sha256:${c.repeat(64)}`;
const docker = (images) => {
  const b = box(); b.pm2(); disk(b); b.folder('/var/lib/docker/containers'); b.process(40, ['/usr/bin/dockerd', '-H', 'fd://']); b.put('/images', images);
  b.tool('docker', `case "$1 \${2-}" in "ps -aq") echo c1 ;; "inspect --type") echo "${ID('b')}" ;; "image ls") if [[ $3 == -q ]]; then cut -d' ' -f1 "${b.R}/images"; else cat "${b.R}/images"; fi ;; "image inspect") cut -d' ' -f1 "${b.R}/images" | sed 's/$/ ${Math.floor(ago(100) / 1000)}/' ;; "system df") echo "Images|1.5GB (60%)"; echo "Build Cache|0B" ;; "info --format") echo overlay2 ;; esac`);
  return b;
};
const IMAGES = `${ID('a')} postgres ${ID('1')}\n${ID('b')} redis ${ID('2')}`;
const DOCKER = {
  'cron starts it by its full name': (b) => b.put('/etc/cron.d/x', '5 3 1 * * root docker run --rm docker.io/library/postgres:16 pg_dump\n'),
  'a service starts what stands in a compose file beside it': (b) => { b.put('/etc/systemd/system/db.service', '[Service]\nWorkingDirectory=/opt/db\nExecStart=/usr/bin/docker compose up\nExecStop=/usr/bin/docker compose down\n'); b.put('/opt/db/docker-compose.yml', 'services:\n  db:\n    image: postgres:16\n'); },
};
for (const [what, plant] of Object.entries(DOCKER)) test(`docker: ${what}`, () => { const b = docker(IMAGES); plant(b); not(b, 'docker-unused', what); });
test('docker: one from a registry of its own can perhaps not be loaded again', () => not(docker(`${ID('a')} localhost:5000/mine ${ID('1')}\n${ID('b')} redis ${ID('2')}`), 'docker-unused', 'localhost:5000/mine'));

const packages = (files) => {
  const b = box(); b.pm2(); disk(b); b.put('/packages', `${Object.keys(files).join('\n')}\n`);
  for (const [p, list] of Object.entries(files)) { b.put(`/dpkg/${p}`, `/.\n/usr\n${list.join('\n')}\n`); for (const f of list) old(b, f, 90); }
  b.put('/boot/vmlinuz-5.15.0-1080-oracle', 'the newest'); b.tool('uname', 'echo 5.15.0-1080-oracle');
  b.tool('dpkg', `case $1 in -L) cat "${b.R}/dpkg/$2" ;; esac`); b.tool('dpkg-query', `shift 2; for p in "$@"; do echo "installed 2048"; done`);
  b.tool('apt-get', `shift 3; while [[ $1 == -* ]]; do shift; done; case $1 in autoremove) sed 's/^/Remv /; s/$/ [1.0]/' "${b.R}/packages" ;; remove) shift; for p in "$@"; do echo "Remv $p [1.0]"; done ;; esac`);
  return b;
};
const PACKAGES = {
  'a module of Python that the site loads': [{ 'python3-yaml': ['/usr/lib/python3/dist-packages/yaml/__init__.py'] }, (b) => b.put(`${b.app}/python/x.py`, 'import yaml\n')],
  'a font the site writes into videos': [{ 'fonts-dejavu-core': ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'] }, (b) => b.put(`${b.app}/services/x.js`, "const FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';\n")],
  'a library that a program beside the packages of the site needs': [{ libold1: ['/usr/lib/aarch64-linux-gnu/libold.so.1'] }, (b) => b.put(`${b.app}/node_modules/some-static/tool`, elf('libold.so.1'), { mode: 0o755 })],
  'the kernel the next start takes, by the settings of the loader': [{ 'linux-image-5.15.0-1040-oracle': ['/boot/vmlinuz-5.15.0-1040-oracle'] }, (b) => b.put('/etc/default/grub', 'GRUB_DEFAULT="Advanced options for Ubuntu>Ubuntu, with Linux 5.15.0-1040-oracle"\n')],
};
/** The head of a program that needs one library. */
function elf(name) {
  const b = Buffer.alloc(0x200); b.write('7f454c46020101', 0, 'hex'); b.writeUInt16LE(3, 16); b.writeUInt16LE(183, 18); b.writeBigUInt64LE(64n, 32); b.writeUInt16LE(56, 54); b.writeUInt16LE(2, 56);
  const head = (o, kind, at_, n) => { b.writeUInt32LE(kind, o); b.writeBigUInt64LE(BigInt(at_), o + 8); b.writeBigUInt64LE(BigInt(at_), o + 16); b.writeBigUInt64LE(BigInt(n), o + 32); b.writeBigUInt64LE(BigInt(n), o + 40); };
  head(64, 1, 0, 0x200); head(120, 2, 0x100, 64);
  [[1, 1], [5, 0x180], [10, name.length + 2], [0, 0]].forEach(([t, v], i) => { b.writeBigInt64LE(BigInt(t), 0x100 + i * 16); b.writeBigUInt64LE(BigInt(v), 0x108 + i * 16); });
  b.write(name, 0x181); return b;
}
for (const [what, [files, plant]] of Object.entries(PACKAGES)) test(`packages: ${what}`, () => { const b = packages(files); plant(b); not(b, 'old-packages', what); });
// The same with a name the draft does look at: else the one above proves nothing.
test('packages: the head made here is read', () => { const b = packages({ libold1: ['/usr/lib/aarch64-linux-gnu/libold.so.1'] }); b.put(`${b.app}/node_modules/some/x.node`, elf('libold.so.1')); const { i } = say(b, 'old-packages', 'a .node file needs it'); assert.equal(i.can, false); });

// ── Found on the real machine on 2 January: a use that only a script lying about hid ──
// None of these says the word "ollama" where it is written.
const QUIET = {
  'another service reads a file of settings with its folder': (b) => { b.put('/etc/default/reads-it', 'MODELS=/usr/share/ollama/.ollama/models\n'); b.put('/etc/systemd/system/reads-it.service', '[Service]\nEnvironmentFile=/etc/default/reads-it\nExecStart=/bin/sleep infinity\n'); },
  'another service reads a file of settings with its address': (b) => { b.put('/etc/chat/conf.yaml', 'llm:\n  base: http://127.0.0.1:11434/v1\n'); b.put('/etc/systemd/system/chat.service', '[Service]\nExecStart=/usr/bin/chat --config /etc/chat/conf.yaml\n'); },
  'a service names a link that leads into it': (b) => { b.link('/opt/ai-models', `${b.R}/usr/share/ollama/.ollama/models`); b.put('/etc/systemd/system/reads-it.service', '[Service]\nExecStart=/bin/sh -c "ls /opt/ai-models; sleep infinity"\n'); },
  'a line of cron names a link that leads into it': (b) => { b.link('/srv/blobs', `${b.R}/usr/share/ollama/.ollama/models/blobs`); b.put('/etc/cron.d/x', '5 3 1 * * root tar cf /mnt/b.tar /srv/blobs/\n'); },
  'a loop device lies on one of its files': (b) => { old(b, '/usr/share/ollama/.ollama/disk.img', 200, MB); b.put('/sys/block/loop3/loop/backing_file', '/usr/share/ollama/.ollama/disk.img\n'); },
  'its models are hung in at another place, and a service names that': (b) => { b.put('/proc/self/mountinfo', `22 1 8:1 / / ${KEEPS ? 'rw,relatime' : 'rw,noatime'} - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n24 22 8:1 /usr/share/ollama/.ollama/models /mnt/models rw - ext4 x rw\n25 22 8:1 ${b.R}/usr/share/ollama/.ollama/models /mnt/models rw - ext4 x rw\n`); b.put('/etc/systemd/system/reads-it.service', '[Service]\nExecStart=/usr/bin/serve /mnt/models\n'); },
  'its models are hung in at another place, and a program has one open there': (b) => { b.put('/proc/self/mountinfo', `22 1 8:1 / / ${KEEPS ? 'rw,relatime' : 'rw,noatime'} - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n24 22 8:1 /usr/share/ollama/.ollama/models /mnt/models rw - ext4 x rw\n25 22 8:1 ${b.R}/usr/share/ollama/.ollama/models /mnt/models rw - ext4 x rw\n`); b.process(70, ['python3', '/opt/x.py'], { open: ['/mnt/models/blobs/sha256-1'] }); },
};
for (const [what, plant] of Object.entries(QUIET)) test(`ollama, quietly: ${what}`, () => { const b = server(); plant(b); const i = b.item('ollama'); console.log(`${what} -> can ${i.can} ${i.why ?? ''}`); assert.equal(i.can, false, 'a press would take it'); });

// The page that is opened begins a look, and the look asks apt what it would remove. Who presses meanwhile is no reason to refuse.
const APT = {
  'the look asks apt what it would remove': [['apt-get', '-s', '-o', 'Debug::NoLocking=1', 'autoremove'], true],
  'the same through sudo': [['sudo', '-n', 'timeout', '60', 'apt-get', '-s', '-o', 'Debug::NoLocking=1', 'autoremove'], true],
  'apt loads something': [['apt-get', 'install', '-y', 'x'], false],
  'the updates of the night': [['/usr/bin/python3', '/usr/bin/unattended-upgrade'], false],
};
for (const [what, [words, can]] of Object.entries(APT)) test(`apt: ${what}`, () => { const b = furnish(); disk(b); b.process(900, words); const i = b.item('apt-cache'); console.log(`${what} -> can ${i.can} ${i.why ?? ''}`); assert.equal(i.can, can, i.why); });

// The list of kernels is sorted by a program. When that dies, the newest one must not go with the old ones.
test('packages: the sorting of the kernels dies', { ...(process.platform === 'linux' ? {} : { skip: 'only on Linux' }) }, async () => {
  const b = packages({ 'linux-image-5.15.0-1040-oracle': ['/boot/vmlinuz-5.15.0-1040-oracle'], 'linux-image-5.15.0-1099-oracle': ['/boot/vmlinuz-5.15.0-1099-oracle'] });
  const all = say(b, 'old-packages', 'an old one and the newest').i; assert.equal(all.advice.verdict, 'remove'); const bytes = all.sizeBytes ?? all.bytes;
  b.tool('sort', '[[ "$*" == *-V* ]] && exit 137\nexec /usr/bin/sort "$@"');
  const { i } = say(b, 'old-packages', 'sort is killed'); console.log('   sizes', bytes, i.sizeBytes ?? i.bytes);
  assert.ok(!i.can || (i.sizeBytes ?? i.bytes) === bytes, 'the newest kernel would go too');
});

// ── Read in 74bb55d5 ──
test('ollama: its models lie in another folder, and only a file of settings of its service says so', () => {
  const b = server(); fs.rmSync(b.at('/usr/share/ollama/.ollama/models'), { recursive: true, force: true }); old(b, '/data/models/blobs/sha256-1', 1, MB);
  b.put('/etc/default/ollama', 'OLLAMA_MODELS=/data/models\n'); b.put('/etc/systemd/system/ollama.service.d/o.conf', '[Service]\nEnvironmentFile=-/etc/default/ollama\n');
  not(b, 'ollama', 'OLLAMA_MODELS in a file its service reads');
});
// What looks for links and for projects is cut off, as when the home folder is large and the disk slow. v18 is in use by it.
const CUT = {
  'a link from elsewhere leads to it': (b) => b.link('/usr/local/bin/node18', `${b.home}${NVM}v18.19.0/bin/node`),
  'a project asks for it': (b) => b.put(`${b.home}/project/.nvmrc`, '18\n'),
};
for (const [what, plant] of Object.entries(CUT)) test(`node: ${what}, and the search is cut off`, () => {
  const b = nodes(); plant(b); const whole = say(b, 'old-node', what).i; assert.ok(!whole.advice?.why.includes('v18'), 'seen when nothing is cut off');
  b.tool('timeout', `if [[ "$*" == *find*-maxdepth\\ 3* ]]; then exit 124; fi\nexec /usr/bin/timeout "$@"`);
  const { i } = say(b, 'old-node', 'cut off'); assert.ok(!i.can || !i.advice?.why.includes('v18'), i.advice?.why);
});
test('node: only the list of PM2 names it, for a program that is stopped, and grep dies over that list', () => {
  const b = nodes(); b.put(`${b.home}/.pm2/dump.pm2`, JSON.stringify([{ name: 'bot', status: 'stopped', pm_exec_path: '/home/ubuntu/bot/index.js', pm_cwd: '/home/ubuntu/bot', exec_interpreter: `${b.home}${NVM}v18.19.0/bin/node` }]));
  const whole = say(b, 'old-node', 'the list names v18').i; assert.ok(!whole.advice?.why.includes('v18'), 'seen when nothing dies');
  b.tool('grep', `if [[ "$1" == -aoE ]]; then exit 137; fi\nexec /usr/bin/grep "$@"`);
  const { i } = say(b, 'old-node', 'grep is killed'); assert.ok(!i.can || !i.advice?.why.includes('v18'), i.advice?.why);
});
