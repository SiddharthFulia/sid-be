// What nobody uses (scripts/care-unused.sh): what is recommended, what only the owner can know, and what
// has to stay because something uses it. And that it goes with the same order as everything else.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { BASH, KB, MB, box } from './box.mjs';
import { furnish } from './furnished.mjs';

const DAY = 86_400_000, ago = (days) => new Date(Date.now() - days * DAY);
const advice = (b) => { const { out, err } = b.care(['advice']); try { return JSON.parse(out); } catch { throw new Error(`${out}\n${err}`); } };
const of = (b, id) => advice(b).items.find((i) => i.id === id);
/** A file somebody last read or wrote so many days ago. */
const old = (b, path, days, what = 10 * KB) => { b.put(path, what); fs.utimesSync(b.at(path), ago(days), ago(days)); };
// Bash on Windows changes the time of reading by only looking at a file. There the disk says that it keeps none,
// and what is about those times runs on Linux alone.
fs.writeFileSync('read', 'x'); fs.utimesSync('read', ago(50), ago(50)); spawnSync(BASH, ['-c', 'stat read; [[ -f read ]]']);
const KEEPS = Date.now() - fs.statSync('read').atimeMs > 40 * DAY, timed = KEEPS ? {} : { skip: 'this computer changes the time of reading by itself' };
const disk = (b, how = KEEPS ? 'rw,relatime' : 'rw,noatime') => b.put('/proc/self/mountinfo', `22 1 8:1 / / ${how} - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n`);
const said = (job, id) => job.lines.filter((l) => l.step === id).at(-1);
const PLACES = ['/usr/share/ollama/.ollama/models/blobs/sha256-1', '/usr/share/ollama/.bashrc', '/usr/local/lib/ollama/libggml.so', '/usr/local/bin/ollama'];
const unused = (b, days = 200) => { disk(b); for (const p of [...PLACES, `${b.home}/.ollama/history`]) fs.utimesSync(b.at(p), ago(days), ago(days)); };

test('a server with something of everything: what it says about each', () => {
  const b = furnish();
  unused(b);
  b.put(`${b.home}/thing/x`, 'x');
  const before = b.all(), all = advice(b), by = Object.fromEntries(all.items.map((i) => [i.id, i]));
  assert.equal(all.rights, 'all');
  for (const id of ['pip-cache', 'npm-cache', 'apt-cache', 'old-logs', 'site-logs', 'old-snaps']) {
    const { verdict, regrows, usedBy, why } = by[id].advice;
    assert.deepEqual([verdict, regrows, usedBy, by[id].can], ['fine', true, [], true], id);
    assert.match(why, /^[A-Z].{20,110}\.$/);
    assert.ok(by[id].bytes > 0, id);
  }
  assert.equal(by.journal.advice, null);      // it is small
  assert.equal(by['join-uploads'].advice.verdict, 'look');      // its table could not be asked
  const { ollama } = by;
  assert.deepEqual([ollama.can, ollama.advice.verdict, ollama.advice.regrows, ollama.advice.usedBy], [true, 'remove', false, []]);
  if (KEEPS) assert.ok(Math.abs(Date.parse(ollama.advice.lastUsedAt) - ago(200)) < 2000);
  assert.match(ollama.advice.why, KEEPS ? /^No program, service or timer uses it, and nobody has since \d+ \w+ 20\d\d\.$/ : /^No program, service or timer on this server uses it\.$/);
  assert.equal(by['old-node'].advice.verdict, 'keep');
  for (const id of ['docker-unused', 'old-packages', 'crash-dumps', 'old-models']) assert.deepEqual([by[id].bytes, by[id].can, by[id].advice], [0, false, null], id);
  if (KEEPS) { assert.equal(all.home.length, 1); assert.match(all.home[0].lastUsedAt, /^20.*Z$/); }
  assert.deepEqual(b.all(), before);      // it only looks
  // the short look leaves the long ones out
  assert.deepEqual(['docker-unused', 'old-node', 'old-packages', 'crash-dumps', 'old-models'].map((id) => b.item(id).why), Array(5).fill('It was not looked at yet.'));
});

const OLLAMA = {
  'its service was started a few days ago': [(b) => { for (const p of [PLACES[2], PLACES[3]]) fs.utimesSync(b.at(p), ago(2), ago(200)); }, 'remove', /^No program, service or timer uses it, and nobody has since/, true],
  'somebody read its models a few days ago': [(b) => fs.utimesSync(b.at(PLACES[0]), ago(3), ago(200)), 'look', /something used it on/, true],
  'the disk does not keep when a file was read': [(b) => { unused(b, 2); disk(b, 'rw,noatime'); }, 'remove', /^No program, service or timer on this server uses it\.$/, true],
  'a script in the home folder names it': [(b) => b.put(`${b.home}/bin/ask.sh`, 'ollama run x\n'), 'look', /a script or a file of settings in the home folder names it/, true],
  'settings of another project name it': [(b) => b.put(`${b.home}/bot/.env`, 'OLLAMA_URL=x\n'), 'look', /a script or a file of settings/, true],
  'the code of the site names it': [(b) => b.put(`${b.app}/services/llm.js`, "fetch('http://127.0.0.1:11434/api/generate')\n"), 'keep', /^The code of the site names it/, false, ['sid-be']],
  'a program has its address among its variables': [(b) => b.process(70, ['python3', '/opt/x.py'], { environ: { LLM: 'http://localhost:11434' } }), 'keep', /^Python3 has its address in its settings/, false, ['python3']],
  'nginx hands requests on to it': [(b) => b.put('/etc/nginx/sites-enabled/ai', 'proxy_pass http://127.0.0.1:11434/;\n'), 'keep', /^nginx hands requests on/, false, ['nginx']],
};
for (const [name, [plant, verdict, why, can, usedBy = []]] of Object.entries(OLLAMA)) test(`Ollama: ${name}`, / days ago$/.test(name) ? timed : {}, () => {
  const b = furnish();
  unused(b);
  plant(b);
  const i = of(b, 'ollama');
  assert.deepEqual([i.advice.verdict, i.can, i.advice.usedBy], [verdict, can, usedBy]);
  assert.match(i.advice.why, why);
  if (name.startsWith('the disk')) assert.equal(i.advice.lastUsedAt, null);
});

test('Ollama: a line in the settings of the site that no code reads is a sign, and only the owner can tell', () => {
  const b = furnish();
  unused(b);
  b.put(`${b.app}/.env`, 'PORT=4001\nWORDS=ollama\n');      // what stands behind the name is not read
  assert.equal(of(b, 'ollama').advice.verdict, 'remove');
  b.put(`${b.app}/.env`, 'PORT=4001\nOLLAMA_URL=http://localhost:11434\n');
  const i = of(b, 'ollama');
  assert.deepEqual([i.can, i.advice.verdict, i.advice.why], [true, 'look', 'No code of the site uses it, but a line in the settings of the site still names it.']);
});

const bot = (b, text, more = {}) => { b.put(`${b.home}/.pm2/dump.pm2`, JSON.stringify([{ name: 'bot', status: 'stopped', pm_exec_path: '/home/ubuntu/bot/index.js', pm_cwd: '/home/ubuntu/bot', ...more }])); b.put(`${b.home}/bot/index.js`, text); };
const COMES_BACK = {
  'the code of another program of PM2': [(b) => { bot(b, "require('./lib/ask')\n"); b.put(`${b.home}/bot/lib/ask.js`, "fetch('http://127.0.0.1:11434/api/generate')\n"); }, 'keep', 'another program of PM2'],
  'settings beside another program of PM2, which are not read': [(b) => { bot(b, "require('dotenv').config()\n"); b.put(`${b.home}/bot/.env`, 'LLM_URL=http://localhost:11434\n'); }, 'look'],
  'the name of a line in them': [(b) => { bot(b, "require('dotenv').config()\n"); b.put(`${b.home}/bot/.env`, 'OLLAMA_URL=x\n'); }, 'keep', 'another program of PM2'],
  'a program cron calls by its name alone': [(b) => { b.put('/etc/cron.d/nightly', '5 3 * * * ubuntu sum-up >/dev/null\n'); b.put('/usr/local/bin/sum-up', '#!/bin/sh\ncurl -s localhost:11434/api/generate\n'); }, 'keep', 'cron'],
  'a script of a script of a script': [(b) => { b.put('/etc/cron.d/nightly', `5 3 * * * ubuntu ${b.home}/jobs/a.sh\n`); b.put(`${b.home}/jobs/a.sh`, '#!/bin/sh\n"$(dirname "$0")/b.sh"\n'); b.put(`${b.home}/jobs/b.sh`, '#!/bin/sh\ncd /opt/deep && ./c.py\n'); b.put('/opt/deep/c.py', 'import ollama\n'); }, 'keep', 'cron'],
};
for (const [name, [plant, verdict, who]] of Object.entries(COMES_BACK)) test(`Ollama: who comes back for it: ${name}`, () => {
  const b = furnish();
  unused(b);
  plant(b);
  const i = of(b, 'ollama');
  assert.deepEqual([i.advice.verdict, i.can, i.advice.usedBy], [verdict, verdict === 'look', who ? [who] : []], i.advice.why);
  assert.doesNotMatch(JSON.stringify(i), /LLM_URL|11434|index\.js/);
});

test('Ollama: the site itself used it until a version went live', timed, () => {
  const b = furnish();
  const { git } = b.git();
  const at = (days, words, text) => { b.put(`${b.app}/services/llm.js`, text); git('home/ubuntu/sid-be', `export GIT_AUTHOR_DATE=@${Math.floor(ago(days) / 1000)} GIT_COMMITTER_DATE=@${Math.floor(ago(days) / 1000)}; git add services && git commit -qm ${words}`); };
  at(20, 'with', "fetch('http://127.0.0.1:11434/api/generate')\n");
  at(5, 'without', 'nothing any more\n');
  unused(b, 5.5);
  const i = of(b, 'ollama');
  assert.deepEqual([i.advice.verdict, i.can], ['remove', true], i.advice.why);
  assert.match(i.advice.why, /^The site itself used it until /);
  fs.utimesSync(b.at(PLACES[0]), ago(1), ago(200));      // read after that: somebody else
  assert.equal(of(b, 'ollama').advice.verdict, 'look');
});

test('Ollama without administrator rights: its models go through itself, the program stays', async () => {
  let models = [{ name: 'llama3:latest', size: 3 * MB }, { name: 'org/small:1b', size: MB }], busy = [];
  const asked = [], server = http.createServer((req, res) => {
    let body = ''; req.on('data', (d) => { body += d; }).on('end', () => {
      asked.push(`${req.method} ${req.url}`);
      if (req.method === 'DELETE') { const { model } = JSON.parse(body); models = models.filter((m) => m.name !== model); res.end(); return; }
      res.end(JSON.stringify({ models: req.url === '/api/ps' ? busy : models.map((m) => ({ ...m, model: m.name, digest: 'x', details: { families: ['llama'] } })) }));
    });
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  try {
    const b = furnish({ sudo: false });
    unused(b);
    b.put('/etc/systemd/system/ollama.service', `[Service]\nEnvironment="OLLAMA_HOST=127.0.0.1:${server.address().port}"\nExecStart=/usr/local/bin/ollama serve\n`);
    const ask = () => new Promise((done) => { const c = b.spawn(['advice']); let out = ''; c.stdout.on('data', (d) => { out += d; }); c.on('close', () => done(JSON.parse(out))); });
    const all = await ask(), i = all.items.find((x) => x.id === 'ollama');
    assert.equal(all.rights, 'own');
    assert.deepEqual([i.can, i.bytes, i.advice.verdict], [true, 4 * MB, 'look'], i.why);
    busy = [{ name: 'llama3:latest' }];
    const now = (await ask()).items.find((x) => x.id === 'ollama');
    assert.deepEqual([now.can, now.advice.verdict], [false, 'keep']);
    busy = [];
    const job = await b.job('clean', 'ollama');
    assert.equal(job.end, 'done', JSON.stringify(job.lines));
    assert.equal(said(job, 'ollama').bytes, 4 * MB);
    assert.deepEqual(asked.filter((a) => a.startsWith('DELETE')).length, 2);
    assert.ok(PLACES.every((p) => b.there(p)));
  } finally { server.close(); server.closeAllConnections(); }
});

// ── Node.js ─────────────────────────────────────────────────────

const V = { used: 'v22.22.2', other: 'v20.11.1', oldest: 'v18.19.0' };
const nodes = (b) => {
  disk(b);
  b.pm2();
  for (const v of Object.values(V)) { old(b, `${b.home}/.nvm/versions/node/${v}/bin/node`, 90, MB); old(b, `${b.home}/.nvm/versions/node/${v}/lib/node_modules/npm/index.js`, 90); }
  b.put(`${b.home}/.nvm/alias/default`, 'lts/*\n'); b.put(`${b.home}/.nvm/alias/lts/jod`, 'v22.22.2\n');
  b.sh('printf "lts/jod\\n" >"$R/home/ubuntu/.nvm/alias/lts/*" 2>/dev/null || true');
  if (!b.sh('ls "$R/home/ubuntu/.nvm/alias/lts"').includes('*')) b.put(`${b.home}/.nvm/alias/default`, 'lts/jod\n');      // Windows has no such names
};
const NODE = {
  'the saved list of PM2': (b) => b.put(`${b.home}/.pm2/dump.pm2`, JSON.stringify([{ name: 'x', exec_interpreter: `${b.home}/.nvm/versions/node/${V.other}/bin/node` }])),
  'a process': (b) => b.process(70, ['node', 'x.js'], { exe: `${b.home}/.nvm/versions/node/${V.other}/bin/node` }),
  'a service': (b) => b.put('/etc/systemd/system/x.service', `[Service]\nEnvironment=PATH=${b.home}/.nvm/versions/node/${V.other}/bin:/usr/bin\n`),
  'a line of cron': (b) => b.put('/etc/cron.d/x', `5 3 * * * ubuntu ${b.home}/.nvm/versions/node/${V.other}/bin/node x.js\n`),
  'a shell': (b) => b.put(`${b.home}/.bashrc`, `export PATH=$HOME/.nvm/versions/node/${V.other}/bin:$PATH\n`),
  'a project that wants it': (b) => b.put(`${b.home}/thing/.nvmrc`, '20\n'),
  'a link from elsewhere': (b) => b.link('/usr/local/bin/node', `${b.R}${b.home.startsWith(b.R) ? b.home.slice(b.R.length) : b.home}/.nvm/versions/node/${V.other}/bin/node`),
};
test('Node: the versions nobody uses go, the usual one stays', async () => {
  const b = box();
  nodes(b);
  const i = of(b, 'old-node');
  assert.deepEqual([i.can, i.advice.verdict], [true, 'remove'], i.why);
  assert.match(i.advice.why, /uses v18\.19\.0, v20\.11\.1, and|uses v18\.19\.0, v20\.11\.1\./);
  assert.ok(i.bytes >= 2 * MB);
  const job = await b.job('clean', 'old-node');
  assert.equal(job.end, 'done', JSON.stringify(job.lines));
  assert.deepEqual(Object.values(V).map((v) => b.there(`${b.home}/.nvm/versions/node/${v}`)), [true, false, false]);
  assert.equal(of(b, 'old-node').advice.verdict, 'keep');
});
for (const [name, plant] of Object.entries(NODE)) test(`Node: a version stays because of ${name}`, async () => {
  const b = box();
  nodes(b);
  plant(b);
  const job = await b.job('clean', 'old-node');
  assert.equal(job.end, 'done', JSON.stringify(job.lines));
  assert.deepEqual(Object.values(V).map((v) => b.there(`${b.home}/.nvm/versions/node/${v}`)), [true, true, false]);
});
test('Node: programs installed with it, a name nobody can follow, and the only one', () => {
  const b = box();
  nodes(b);
  b.put(`${b.home}/.nvm/versions/node/${V.oldest}/lib/node_modules/pm2/index.js`, 'x');
  assert.equal(of(b, 'old-node').advice.verdict, 'look');
  b.put(`${b.home}/.nvm/alias/default`, 'mine\n');
  const no = of(b, 'old-node');
  assert.deepEqual([no.can, no.advice.verdict], [false, 'look']);
  assert.match(no.why, /could not be read, so all of them stay/);
  fs.rmSync(b.at(`${b.home}/.nvm/alias/default`));
  for (const v of [V.used, V.other]) fs.rmSync(b.at(`${b.home}/.nvm/versions/node/${v}`), { recursive: true });
  assert.deepEqual([of(b, 'old-node').can, of(b, 'old-node').advice.verdict], [false, 'keep']);
});

// ── Docker ──────────────────────────────────────────────────────

const ID = (c) => `sha256:${c.repeat(64)}`;
const docker = (b, { images = `${ID('a')} postgres ${ID('1')}\n${ID('b')} redis ${ID('2')}`, used = ID('b'), runs = true, driver = 'overlay2', tagged = 100 } = {}) => {
  b.folder('/var/lib/docker/containers');
  if (runs) b.process(40, ['/usr/bin/dockerd', '-H', 'fd://']);
  b.put('/images', images); b.put('/unused', '1.5GB (60%)');
  b.tool('docker', `case "$1 \${2-}" in
  "ps -aq") echo c1 ;;
  "inspect --type") echo "${used}" ;;
  "image ls") if [[ $3 == -q ]]; then cut -d' ' -f1 "${b.R}/images"; else cat "${b.R}/images"; fi ;;
  "image inspect") cut -d' ' -f1 "${b.R}/images" | sed 's/$/ ${Math.floor(ago(tagged) / 1000)}/' ;;
  "system df") echo "Images|$(cat "${b.R}/unused")"; echo "Containers|0B (0%)"; echo "Local Volumes|7GB (100%)"; echo "Build Cache|200MB" ;;
  "info --format") echo ${driver} ;;
  "image prune") echo "0B" >"${b.R}/unused" ;;
  esac`);
};
test('Docker: a daemon that sleeps is not woken', () => {
  const b = box(); b.pm2(); docker(b, { runs: false });
  const i = of(b, 'docker-unused');
  assert.deepEqual([i.can, i.advice.verdict], [false, 'look']);
  assert.match(i.why, /switched off/);
  assert.deepEqual(b.calls().filter((c) => c.startsWith('docker')), []);
});
test('Docker: images without a container go, and never a volume', async () => {
  const b = box(); b.pm2(); docker(b);
  const i = of(b, 'docker-unused');
  assert.deepEqual([i.can, i.bytes, i.advice.verdict], [true, 1_700_000_000, 'remove'], i.why);
  const job = await b.job('clean', 'docker-unused');
  assert.equal(said(job, 'docker-unused').ok, true);
  const calls = b.calls().filter((c) => /^docker .*\b(prune|rm|rmi|volume)\b/.test(c));
  assert.deepEqual(calls, ['docker image prune --all --force', 'docker builder prune --all --force']);
});
const DOCKER = {
  'one was built here': [(b) => docker(b, { images: `${ID('a')} mine <none>` }), 'look', /built on this server/],
  'one came a few days ago': [(b) => docker(b, { tagged: 4 }), 'look', /came to this server on/],
  'its store says nothing about that': [(b) => docker(b, { driver: 'overlayfs' }), 'look', /could not be told/],
  'cron starts one now and then': [(b) => { docker(b); b.put('/etc/cron.d/x', '5 3 * * * root docker run --rm postgres pg_dump\n'); }, 'keep', /^A line of cron starts one of them/],
  'a build is under way': [(b) => { docker(b); b.process(41, ['docker', 'build', '.']); }, 'keep', /at work right now/],
};
for (const [name, [plant, verdict, why]] of Object.entries(DOCKER)) test(`Docker: ${name}`, () => {
  const b = box(); b.pm2(); plant(b);
  const i = of(b, 'docker-unused');
  assert.deepEqual([i.advice?.verdict, i.can], [verdict, verdict !== 'keep'], i.why);
  assert.match(i.advice.why, why);
});

// ── Packages ────────────────────────────────────────────────────

const FILES = {
  'linux-image-5.15.0-1040-oracle': ['/boot/vmlinuz-5.15.0-1040-oracle'],
  'linux-image-5.15.0-1047-oracle': ['/boot/vmlinuz-5.15.0-1047-oracle'],
  libold1: ['/usr/lib/aarch64-linux-gnu/libold.so.1'],
  oldtool: ['/usr/bin/oldtool'],
};
const packages = (b, { list = Object.keys(FILES), more = '' } = {}) => {
  disk(b);
  b.put('/packages', `${list.join('\n')}\n`);
  for (const [p, files] of Object.entries(FILES)) { b.put(`/dpkg/${p}`, `/.\n/usr\n${files.join('\n')}\n`); for (const f of files) old(b, f, 90); }
  b.put('/boot/vmlinuz-5.15.0-1080-oracle', 'the newest');
  b.tool('uname', 'echo 5.15.0-1047-oracle');
  b.tool('dpkg', `case $1 in -L) cat "${b.R}/dpkg/$2" ;; --audit) cat "${b.R}/half" 2>/dev/null ;; esac`);
  b.tool('dpkg-query', `shift 2; for p in "$@"; do if grep -qx -- "$p" "${b.R}/packages"; then echo "installed 2048"; fi; done`);
  b.tool('apt-get', `env | grep -E '^(NEEDRESTART|DEBIAN)' | sort >"${b.R}/apt-env"
sim=; [[ $1 == -s ]] && { sim=yes; shift 3; }
while [[ $1 == -* ]]; do shift; done
case $1 in
  autoremove) sed 's/^/Remv /; s/$/ [1.0]/' "${b.R}/packages" ;;
  remove) shift; for p in "$@"; do if [[ -n $sim ]]; then echo "Remv $p [1.0]"; else sed -i "/^$p\\$/d" "${b.R}/packages"; fi; done; ${more} ;;
esac`);
};
test('packages: what Ubuntu no longer needs goes, the kernel that runs stays, and no service is restarted', async () => {
  const b = box(); b.pm2(); packages(b);
  const i = of(b, 'old-packages');
  assert.deepEqual([i.can, i.bytes, i.advice.verdict], [true, 3 * 2048 * 1024, 'remove'], i.why);
  const job = await b.job('clean', 'old-packages');
  assert.equal(job.end, 'done', JSON.stringify(job.lines));
  assert.equal(fs.readFileSync(b.at('/packages'), 'utf8'), 'linux-image-5.15.0-1047-oracle\n');
  const last = b.calls().findLast((c) => c.startsWith('apt-get'));
  assert.ok(b.calls().some((c) => /^apt-get -y -q remove (?!.*1047)/.test(c)), last);
  assert.match(fs.readFileSync(b.at('/apt-env'), 'utf8'), /^NEEDRESTART_SUSPEND=1$/m);      // else it restarts services by itself
});
const PACKAGES = {
  'a program runs one': [(b) => b.process(70, ['oldtool'], { exe: '/usr/bin/oldtool' }), /oldtool/],
  'a program has a library loaded': [(b) => { b.process(70, ['x']); b.link('/proc/70/map_files/1-2', `${b.R}/usr/lib/aarch64-linux-gnu/libold.so.1`); }, /libold1/],
  'the code of the site calls one': [(b) => b.put(`${b.app}/services/x.js`, "spawn('oldtool', ['-x'])\n"), /oldtool/],
  'cron calls one': [(b) => b.put('/etc/cron.d/x', '5 3 * * * root oldtool -x\n'), /oldtool/],
};
for (const [name, [plant, which]] of Object.entries(PACKAGES)) test(`packages: one stays because ${name}`, async () => {
  const b = box(); b.pm2(); packages(b); plant(b);
  const job = await b.job('clean', 'old-packages');
  assert.equal(job.end, 'done', JSON.stringify(job.lines));
  assert.match(fs.readFileSync(b.at('/packages'), 'utf8'), which);
  assert.doesNotMatch(fs.readFileSync(b.at('/packages'), 'utf8'), /1040/);
});
test('packages: half installed, more than was asked, and at work: nothing goes', () => {
  const b = box(); b.pm2(); packages(b, { more: '[[ -n $sim ]] && echo "Remv nginx [1.0]"' });
  assert.match(of(b, 'old-packages').why, /still needed would go with them/);
  b.put('/half', 'nginx is half installed\n');
  assert.match(of(b, 'old-packages').why, /half installed/);
  b.process(70, ['/usr/bin/dpkg', '--configure', '-a']);
  const i = of(b, 'old-packages');
  assert.deepEqual([i.can, i.advice.verdict, i.advice.usedBy], [false, 'keep', ['the package system']]);
});

// ── Crash reports and models ────────────────────────────────────

const CORE = Buffer.concat([Buffer.from('7f454c46020101000000000000000000', 'hex'), Buffer.from('0400', 'hex'), Buffer.alloc(MB)]);
test('crash reports: only real ones, not the newest without a word', async () => {
  const b = box(); b.pm2(); disk(b);
  old(b, '/var/crash/_usr_bin_x.1000.crash', 60, MB);
  old(b, `${b.home}/core.1234`, 60, CORE);
  old(b, `${b.app}/core`, 60, 'the core of something, as text');
  old(b, `${b.home}/core`, 60, Buffer.concat([CORE.subarray(0, 16), Buffer.from('0300', 'hex')]));      // a library of that name
  const i = of(b, 'crash-dumps');
  assert.deepEqual([i.can, i.advice.verdict], [true, 'remove'], i.why);
  assert.match(i.advice.why, /the last crash was on/);
  assert.equal((await b.job('clean', 'crash-dumps')).end, 'done');
  assert.deepEqual(['/var/crash/_usr_bin_x.1000.crash', `${b.home}/core.1234`, `${b.app}/core`, `${b.home}/core`].map((p) => b.there(p)), [false, false, true, true]);
  old(b, '/var/crash/two.crash', 2);
  assert.equal(of(b, 'crash-dumps').advice.verdict, 'look');
});
test('models: only those no code names and nobody read for 30 days, and only to look at', timed, async () => {
  const b = box(); b.pm2(); disk(b);
  const hub = `${b.home}/.cache/huggingface/hub`;
  old(b, `${hub}/models--org--forgotten-model/blobs/1`, 60, MB);
  old(b, `${hub}/models--org--named-model/blobs/1`, 60, MB);
  old(b, `${hub}/models--org--read-model/blobs/1`, 5, MB);
  b.put(`${b.app}/python/x.py`, "load('org/Named-Model')\n");
  const i = of(b, 'old-models');
  assert.deepEqual([i.can, i.advice.verdict], [true, 'look'], i.why);
  disk(b, 'rw,noatime');
  assert.deepEqual([of(b, 'old-models').can, (await b.job('clean', 'old-models')).end], [false, 'failed']);
  disk(b);
  assert.equal((await b.job('clean', 'old-models')).end, 'done');
  assert.deepEqual(['forgotten', 'named', 'read'].map((n) => b.there(`${hub}/models--org--${n}-model`)), [false, true, true]);
});

// ── The order itself ────────────────────────────────────────────

test('something began to use it since it was recommended: it stays, and the job says that this was why', async () => {
  const b = furnish();
  unused(b);
  assert.equal(of(b, 'ollama').advice.verdict, 'remove');
  b.put('/etc/nginx/sites-enabled/ai', 'proxy_pass http://127.0.0.1:11434/;\n');
  const job = await b.job('clean', 'ollama');
  assert.deepEqual([job.end, job.code, job.lines.at(-1).used, said(job, 'ollama').used, said(job, 'ollama').ok], ['failed', 'NOT_DONE', true, true, false]);
  const both = await b.job('clean', 'ollama', 'old-logs');
  assert.deepEqual([both.code, both.lines.at(-1).used], ['NOT_ALL', true]);
});
test('one look at a time, and without this part the rest still works', async () => {
  const b = furnish();
  const first = b.spawn(['advice']);
  let out = ''; first.stdout.on('data', (d) => { out += d; });
  const over = new Promise((r) => { first.on('close', r); });
  await new Promise((r) => { setTimeout(r, 2500); });
  const second = b.care(['advice']);
  assert.deepEqual([second.out.trim(), second.code ?? second.status], ['', 75]);
  await over;
  assert.ok(JSON.parse(out).items.length);
  const part = fs.readFileSync(b.at(`${b.app}/scripts/care-unused.sh`), 'utf8');
  for (const broken of [null, 'this is ( not bash\n', part.slice(0, part.indexOf('\njudge_old_models()'))]) {
    if (broken === null) fs.rmSync(b.at(`${b.app}/scripts/care-unused.sh`)); else b.put(`${b.app}/scripts/care-unused.sh`, broken);
    const items = Object.fromEntries(b.state().items.map((i) => [i.id, i]));
    assert.deepEqual([items['pip-cache'].can, items.ollama.can, items.ollama.why], [true, false, 'Who uses it could not be looked at, so it stays.']);
    for (const id of ['docker-unused', 'old-node', 'old-packages', 'crash-dumps', 'old-models']) assert.deepEqual([items[id].can, items[id].why], [false, 'It could not be looked at.'], id);
  }
  const job = await b.job('clean', 'pip-cache');
  assert.equal(job.end, 'done');
});
