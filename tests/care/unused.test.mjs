// What nobody uses (scripts/care-unused.sh): what is recommended, what only the owner can know, and what
// has to stay because something uses it. And that it goes with the same order as everything else.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { BASH, KB, MB, box as empty } from './box.mjs';
import { furnish } from './furnished.mjs';
import { orderIn } from '../../services/care/input.js';

/** With a service manager and a package system of its own: otherwise those of this machine would be asked. */
const box = () => { const b = empty(); for (const n of ['systemctl', 'dpkg', 'dpkg-query', 'apt-get']) b.tool(n, 'exit 0'); return b; };
const DAY = 86_400_000, ago = (days) => new Date(Date.now() - days * DAY);
const advice = (b) => { const { out, err } = b.care(['advice']); try { return JSON.parse(out); } catch { throw new Error(`${out}\n${err}`); } };
const of = (b, id) => advice(b).items.find((i) => i.id === id);
/** A file somebody last read or wrote so many days ago. */
const old = (b, path, days, what = 10 * KB) => { b.put(path, what); fs.utimesSync(b.at(path), ago(days), ago(days)); };
// Bash on Windows changes the time of reading by only looking at a file. There `find` gives the time of writing for it,
// and `read` sets both.
fs.writeFileSync('read', 'x'); fs.utimesSync('read', ago(50), ago(50)); spawnSync(BASH, ['-c', 'stat read; [[ -f read ]]']);
const KEEPS = Date.now() - fs.statSync('read').atimeMs > 40 * DAY;
const read = (b, path, days) => fs.utimesSync(b.at(path), ago(days), KEEPS ? ago(200) : ago(days));
const disk = (b, how = 'rw,relatime') => {
  b.put('/proc/self/mountinfo', `22 1 8:1 / / ${how} - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n`);
  if (!KEEPS) b.put('/bin/find', '#!/usr/bin/env bash\nexec /usr/bin/find "${@//%A@/%T@}"\n', { mode: 0o755 });
};
const said = (job, id) => job.lines.filter((l) => l.step === id).at(-1);
/** What the page has on show, and a press with it: the order is made as the API makes it, which remembers nothing of that. */
const page = (b) => {
  const lookedAt = new Date().toISOString(), { items } = advice(b);
  return { lookedAt, shown: Object.fromEntries(items.map(({ id, advice: a }) => [id, { verdict: a?.verdict ?? null, lastUsedAt: a?.lastUsedAt ?? null }])) };
};
const second = () => Math.floor(Date.now() / 1000);
const press = (b, on, ...ids) => b.job(...orderIn({ kind: 'clean', ids, ...on }).args);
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
  assert.ok(Math.abs(Date.parse(ollama.advice.lastUsedAt) - ago(200)) < DAY / 4);
  assert.match(ollama.advice.why, /^No program, service or timer uses it, and nobody has since \d+ \w+ 20\d\d\.$/);
  assert.equal(by['old-node'].advice.verdict, 'keep');
  for (const id of ['docker-unused', 'old-packages', 'crash-dumps', 'old-models']) assert.deepEqual([by[id].bytes, by[id].can, by[id].advice], [0, false, null], id);
  assert.equal(all.home.length, 1); assert.match(all.home[0].lastUsedAt, /^20.*Z$/);
  assert.deepEqual(b.all(), before);      // it only looks
  // the short look leaves the long ones out
  assert.deepEqual(b.state().items.slice(9).map((i) => i.why), Array(5).fill('It was not looked at yet.'));
});

const CODE = "URL = 'http://127.0.0.1:11434'\n";
const unit = (b, lines, name = 'bot') => b.put(`/etc/systemd/system/${name}.service`, `[Service]\n${lines}\n`);
const own = (b, line) => {
  b.put('/etc/default/ollama', 'OLLAMA_HOST=127.0.0.1\n');
  b.put('/etc/systemd/system/ollama.service', `[Service]\n${line}\nExecStart=/usr/local/bin/ollama serve\n[Install]\nWantedBy=default.target\n`);
  b.link('/etc/systemd/system/default.target.wants/ollama.service', `${b.R}/etc/systemd/system/ollama.service`);
};
const OLLAMA = {
  'its service was started a few days ago': [(b) => { for (const p of [PLACES[2], PLACES[3]]) read(b, p, 2); }, 'remove', /^No program, service or timer uses it, and nobody has since/, true],
  'somebody read its models a few days ago': [(b) => read(b, PLACES[0], 3), 'look', /^Nothing was found that uses it\. It was last used on \d+ \w+ 20\d\d\. What the server cannot always see: /, true],
  'somebody read its models 59 days ago': [(b) => read(b, PLACES[0], 59), 'look', /It was last used on/, true],
  'somebody read its models 61 days ago': [(b) => read(b, PLACES[0], 61), 'remove', /nobody has since \d+ \w+ 20\d\d\.$/, true],
  'the disk does not keep when a file was read': [(b) => { unused(b, 2); disk(b, 'rw,noatime'); }, 'look', /When it was last used could not be told\. What the server/, true],
  'nobody ever loaded a model': [(b) => { disk(b, 'rw,noatime'); fs.rmSync(b.at('/usr/share/ollama/.ollama/models'), { recursive: true }); fs.rmSync(b.at(`${b.home}/.ollama/history`)); }, 'look', /It has no models where they usually are\. What the server/, true],
  'its models are in another folder': [(b) => b.put('/etc/systemd/system/ollama.service.d/o.conf', '[Service]\nEnvironment="OLLAMA_MODELS=/data/models"\n'), 'look', /its models are in another folder/, true],
  'a service reads the address from a second file': [(b) => { b.put('/etc/systemd/system/sum.service', '[Service]\nWorkingDirectory=/opt/sum\nExecStart=/usr/bin/python3 /opt/sum/main.py\n'); b.put('/opt/sum/main.py', 'from client import ask\n'); b.put('/opt/sum/client.py', 'URL = "http://127.0.0.1:11434"\n'); }, 'keep', /^sum starts a program that names it/, false, ['sum']],
  'the site has an address of a model, and its code reads it': [(b) => { b.put(`${b.app}/.env`, 'PORT=4001\nMAIL_HOST=x\nLLM_URL=http://127.0.0.1:11434/v1\n'); b.put(`${b.app}/services/llm.js`, 'fetch(process.env.LLM_URL)\n'); }, 'look', /the address of a language model in its settings/, true],
  'the look at what programs have ends well and has not said all': [(b) => b.tool('sudo', `[[ $1 == -n ]] && shift\ncase "$*" in *environ*) exit 0 ;; esac\nexec "$@"`), 'look', /could not be looked at/, false],
  'the look at what programs have was cut off': [(b) => b.tool('sudo', `[[ $1 == -n ]] && shift\ncase "$*" in *environ*) exit 124 ;; esac\nexec "$@"`), 'look', /could not be looked at/, false],
  'a script in the home folder names it': [(b) => b.put(`${b.home}/bin/ask.sh`, 'ollama run x\n'), 'look', /a script or a file of settings in the home folder names it\. It was last used on/, true],
  'a script in /opt names it': [(b) => b.put('/opt/tools/ask.sh', 'ollama run x\n'), 'look', /a script or a file of settings in \/opt names it\. /, true],
  'settings of another project name it': [(b) => b.put(`${b.home}/bot/.env`, 'OLLAMA_URL=x\n'), 'keep', /^A line in a file called \.env in the home folder names it, so it stays\.$/, false, ['a file of settings']],
  'a file of settings of the system names it': [(b) => b.put('/etc/default/bot', 'AI=http://127.0.0.1:11434\n'), 'keep', /^\/etc\/default\/bot names it, so it stays\.$/, false, ['a file of settings']],
  'a service is started with settings nobody reads here': [(b) => { b.put('/etc/systemd/system/bot.service', '[Service]\nEnvironmentFile=/opt/bot/.env\nExecStart=/usr/bin/python3 -m bot\n'); b.put('/opt/bot/.env', 'LLM_URL=x\n'); }, 'look', /^bot has settings in a file called \.env, which is not read here/, false],
  'its second file of settings says where its models are': [(b) => { b.put('/etc/systemd/system/ollama.service.d/o.conf', '[Service]\nEnvironmentFile=/etc/ollama/env\n'); b.put('/etc/ollama/env', 'OLLAMA_MODELS=/data/models\n'); }, 'look', /its models are in another folder/, true],
  'its second file of settings is given to somebody else too': [(b) => { for (const n of ['ollama.service.d/o.conf', 'bot.service']) b.put(`/etc/systemd/system/${n}`, '[Service]\nEnvironmentFile=/etc/ai/env\n'); b.put('/etc/ai/env', 'OLLAMA_HOST=127.0.0.1:11434\n'); }, 'keep', /^bot has settings that name it, so it stays\.$/, false, ['bot']],
  'the last of the questions was killed': [(b) => { b.put(`${b.home}/tools/x.sh`, 'true\n'); b.put('/bin/grep', '#!/usr/bin/env bash\ncase " $* " in *" -IliE "*) kill -9 $$ ;; esac\nexec /usr/bin/grep "$@"\n', { mode: 0o755 }); }, 'look', /^Not everything could be looked at, so this is not certain\.$/, true],
  'its own file of settings, and the link that starts it with the server': [(b) => own(b, 'EnvironmentFile=/etc/default/ollama'), 'remove', /nobody has since/, true],
  'its own settings by a pattern say another port, and a service asks that one': [(b) => { own(b, 'EnvironmentFile=-/etc/ollama/*.conf'); b.put('/etc/ollama/port.conf', 'OLLAMA_HOST=127.0.0.1:9999\n'); unit(b, 'ExecStart=/opt/bot/ask'); b.put('/opt/bot/ask', 'curl -s http://127.0.0.1:9999/\n'); }, 'keep', /^bot starts a script that names it/, false, ['bot']],
  'a service begins in /app, and its code is a module there': [(b) => { b.put('/app/bot/__main__.py', CODE); unit(b, 'WorkingDirectory=/app\nExecStart=/usr/bin/python3 -m bot'); }, 'keep', /^bot starts a program that names it/, false, ['bot']],
  'a service begins in /var/lib, and its code is a module there': [(b) => { b.put('/var/lib/bot/bot/__main__.py', CODE); unit(b, 'WorkingDirectory=-/var/lib/bot\nExecStart=/usr/bin/python3 -m bot'); }, 'keep', /^bot starts a program that names it/, false, ['bot']],
  'cron goes to /app and starts a module there': [(b) => { b.put('/app/bot/__main__.py', CODE); b.put('/etc/cron.d/bot', '5 3 1 * * root cd /app && python3 -m bot\n'); }, 'keep', /^A line of cron starts a program that names it/, false, ['cron']],
  'a program of a service that is no text has its address built in': [(b) => { b.put('/opt/bot/bot', Buffer.concat([Buffer.from('7f454c460201010000000000', 'hex'), Buffer.from('\0http://127.0.0.1:11434/api\0')])); unit(b, 'ExecStart=-/opt/bot/bot'); }, 'look', /^\/opt\/bot\/bot, which is started here, seems to have its name or address built in\. It was last/, true],
  'a program of a service has the words for kangaroo and llama side by side, as Node has': [(b) => { b.put('/opt/bot/bot', Buffer.concat([Buffer.from('7f454c460201010000000000', 'hex'), Buffer.from('\0HIPPOPOTAMUSKANGAROOLLAMAPEACOCK\x001143411434\0')])); unit(b, 'ExecStart=-/opt/bot/bot'); }, 'remove', /nobody has since/, true],
  'a program of a service has its name built in, and it came with a package': [(b) => { b.put('/opt/bot/bot', Buffer.concat([Buffer.from('7f454c460201010000000000', 'hex'), Buffer.from('\0ollama\0')])); b.tool('dpkg', `if [[ $* == '-S -- /opt/bot/bot' ]]; then echo 'bot: /opt/bot/bot'; fi`); unit(b, 'ExecStart=-/opt/bot/bot'); }, 'remove', /nobody has since/, true],
  'a service names a program that is not there any more': [(b) => unit(b, 'ExecStart=-/opt/bot/gone'), 'remove', /nobody has since/, true],
  'the look into such programs was cut off': [(b) => { b.put('/opt/bot/bot', Buffer.from('7f454c4602010100000000000068656c6c6f00', 'hex')); unit(b, 'ExecStart=-/opt/bot/bot'); b.put('/bin/grep', '#!/usr/bin/env bash\ncase " $* " in *" -laiZE "*) exit 2 ;; esac\nexec /usr/bin/grep "$@"\n', { mode: 0o755 }); }, 'look', /not every program that is started here could be looked into\./, true],
  'a program of a service that is no text and says nothing of it': [(b) => { b.put('/opt/bot/bot', Buffer.from('7f454c4602010100000000000068656c6c6f00', 'hex')); unit(b, 'ExecStart=-/opt/bot/bot'); }, 'remove', /nobody has since/, true],
  'a service names a path that is put together when it starts': [(b) => unit(b, 'ExecStart=-/opt/%p/run', 'bot@'), 'look', /^Nothing was found that uses it, but bot@ names a path that is only put together when it starts\. /, true],
  'a service names a path by a variable': [(b) => unit(b, 'ExecStart=@${PLACE}/run x'), 'look', /only put together when it starts\. /, true],
  'a service names its own number and the home folder': [(b) => unit(b, 'ExecStart=/usr/bin/true %i $MAINPID ${HOME}/x\nExecStart=%h/x --pid=%t/x'), 'remove', /nobody has since/, true],
  'the code of the site names it': [(b) => b.put(`${b.app}/services/llm.js`, "fetch('http://127.0.0.1:11434/api/generate')\n"), 'keep', /^The code of the site names it/, false, ['sid-be']],
  'a program has its address among its variables': [(b) => b.process(70, ['python3', '/opt/x.py'], { environ: { LLM: 'http://localhost:11434' } }), 'keep', /^python3 has its address in its settings/, false, ['python3']],
  'nginx hands requests on to it': [(b) => b.put('/etc/nginx/sites-enabled/ai', 'proxy_pass http://127.0.0.1:11434/;\n'), 'keep', /^nginx hands requests on/, false, ['nginx']],
};
for (const [name, [plant, verdict, why, can, usedBy = []]] of Object.entries(OLLAMA)) test(`Ollama: ${name}`, () => {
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
  assert.deepEqual([i.can, i.advice.verdict], [true, 'look']);
  assert.match(i.advice.why, /^No code of the site uses it, but a line in the settings of the site still names it\. It was last used on/);
});

const bot = (b, text, more = {}) => { b.put(`${b.home}/.pm2/dump.pm2`, JSON.stringify([{ name: 'bot', status: 'stopped', pm_exec_path: '/home/ubuntu/bot/index.js', pm_cwd: '/home/ubuntu/bot', ...more }])); b.put(`${b.home}/bot/index.js`, text); };
const COMES_BACK = {
  'the code of another program of PM2': [(b) => { bot(b, "require('./lib/ask')\n"); b.put(`${b.home}/bot/lib/ask.js`, "fetch('http://127.0.0.1:11434/api/generate')\n"); }, 'keep', 'another program of PM2'],
  'settings beside another program of PM2, which are not read': [(b) => { bot(b, "require('dotenv').config()\n"); b.put(`${b.home}/bot/.env`, 'LLM_URL=http://localhost:11434\n'); }, 'look'],
  'the name of a line in them': [(b) => { bot(b, "require('dotenv').config()\n"); b.put(`${b.home}/bot/.env`, 'OLLAMA_URL=x\n'); }, 'keep', 'a file of settings'],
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

test('Ollama: who comes back for it: of two services with the same script of a script, the one that is not switched off', () => {
  const b = furnish();
  unused(b);
  b.put('/opt/bot/ask', '#!/bin/sh\n/opt/bot/more\n');
  b.put('/opt/bot/more', '#!/bin/sh\n/opt/talk/last\n');
  b.put('/opt/talk/last', '#!/bin/sh\ncurl -s localhost:11434/api/generate\n');
  for (const n of ['aa', 'zz']) b.put(`/etc/systemd/system/${n}.service`, '[Service]\nExecStart=/opt/bot/ask\n');
  for (const [off, on] of [['aa.*', 'zz'], ['zz.*', 'aa'], ['*', null]]) {
    b.tool('systemctl', `if [[ "$*" == *" "${off} ]]; then printf 'ActiveState=inactive\\nUnitFileState=disabled\\nWantedBy=\\nRequiredBy=\\nTriggeredBy=\\n'; else printf 'ActiveState=active\\nUnitFileState=enabled\\nWantedBy=multi-user.target\\n'; fi`);
    const { verdict, usedBy, why } = of(b, 'ollama').advice;
    if (on) assert.deepEqual([verdict, usedBy], ['keep', [on]], why); else assert.notEqual(verdict, 'keep', why);
  }
});
test('a program that is not of the system is not named, in the short look neither', () => {
  const b = furnish();
  unused(b);
  b.process(70, ['/home/ubuntu/my-secret-plan', '--api', 'http://127.0.0.1:11434']);
  assert.equal(b.item('ollama').why, 'A program was started with its name, so it stays.');
  assert.doesNotMatch(JSON.stringify(advice(b)), /secret/);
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
  'cron, which picks it with nvm': (b) => b.put('/etc/cron.d/x', '5 3 1 * * ubuntu . ~/.nvm/nvm.sh && nvm use 20 && node job.js\n'),
  'cron, with nvm-exec': (b) => b.put('/etc/cron.d/x', '5 3 1 * * ubuntu NODE_VERSION=20 /home/ubuntu/.nvm/nvm-exec node job.js\n'),
  'a script of cron': (b) => { b.put('/etc/cron.d/x', `5 3 1 * * ubuntu ${b.home}/job.sh\n`); b.put(`${b.home}/job.sh`, '#!/bin/bash\n. ~/.nvm/nvm.sh   # nvm use 18 was here\nnvm exec --silent v20 node job.js\n'); },
  'a star in a service': (b) => b.put('/etc/systemd/system/x.service', `[Service]\nExecStart=/bin/bash -c "exec ${b.home}/.nvm/versions/node/v20*/bin/node x.js"\n`),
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
  b.put(`${b.home}/.bashrc`, 'export NVM_DIR="$HOME/.nvm"\n[ -s "$NVM_DIR/nvm.sh" ] && \\. "$NVM_DIR/nvm.sh"  # This loads nvm\n');      // as nvm itself writes it
  plant(b);
  const job = await b.job('clean', 'old-node');
  assert.equal(job.end, 'done', JSON.stringify(job.lines));
  assert.deepEqual(Object.values(V).map((v) => b.there(`${b.home}/.nvm/versions/node/${v}`)), [true, true, false]);
});
test('Node: a version picked in a way nobody can follow, a script that lies about, and no time of reading', () => {
  const b = box();
  nodes(b);
  b.put('/etc/cron.d/x', '5 3 1 * * ubuntu . ~/.nvm/nvm.sh && nvm use && node job.js\n');
  const no = of(b, 'old-node');
  assert.deepEqual([no.can, no.advice.verdict], [false, 'look'], no.why);
  assert.match(no.why, /all of them stay/);
  b.put('/etc/cron.d/x', '');
  b.put(`${b.home}/tools/run.sh`, 'nvm use 18\n');
  assert.match(of(b, 'old-node').advice.why, /a script picks a version of Node/);
  fs.rmSync(b.at(`${b.home}/tools`), { recursive: true });
  assert.equal(of(b, 'old-node').advice.verdict, 'remove');
  disk(b, 'rw,noatime');
  assert.deepEqual([of(b, 'old-node').can, of(b, 'old-node').advice.verdict], [true, 'look']);
});
test('Node and packages: somebody used one of them a few days ago, so only the owner can tell', () => {
  const b = box(), node = () => of(b, 'old-node').advice;
  nodes(b);
  read(b, `${b.home}/.nvm/versions/node/${V.oldest}/bin/node`, 31);
  assert.equal(node().verdict, 'remove');
  read(b, `${b.home}/.nvm/versions/node/${V.oldest}/bin/node`, 3);
  assert.deepEqual([node().verdict, node().why.replace(/\d+ \w+ 20\d\d/, 'DAY')], ['look', `Nothing that runs uses ${V.oldest}, ${V.other}, but somebody used it on DAY.`]);
  const c = box(); packages(c, { list: ['libold1', 'oldtool'] }); read(c, '/usr/bin/oldtool', 3);      // another one: the Node of the first is no program
  const p = of(c, 'old-packages').advice;
  assert.equal(p.verdict, 'look'); assert.match(p.why, /something of them was used on \d+ \w+ 20\d\d\.$/);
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
const docker = (b, { images = `${ID('a')} postgres ${ID('1')}\n${ID('b')} redis ${ID('2')}`, used = ID('b'), runs = true, driver = 'overlay2', tagged = 100, silent = false } = {}) => {
  b.folder('/var/lib/docker/containers'); fs.utimesSync(b.at('/var/lib/docker/containers'), ago(90), ago(90));
  if (runs) b.process(40, ['/usr/bin/dockerd', '-H', 'fd://']);
  b.put('/images', images); b.put('/unused', '1.5GB (60%)');
  b.tool('docker', `case "$1 \${2-}" in
  "ps -aq") echo c1 ;;
  "inspect --type") echo "${used}" ;;
  "image ls") if [[ $3 == -q ]]; then cut -d' ' -f1 "${b.R}/images"; else cat "${b.R}/images"; fi ;;
  "image inspect") ${silent ? `echo 'template parsing error: map has no entry for key "LastTagTime"' >&2; exit 1` : ''}
    cut -d' ' -f1 "${b.R}/images" | sed 's/$/ ${Math.floor(ago(tagged) / 1000)}/' ;;
  "system df") echo "Images|$(cat "${b.R}/unused")"; echo "Containers|0B (0%)"; echo "Local Volumes|7GB (100%)"; echo "Build Cache|200MB" ;;
  "info --format") if [[ $3 == *RootDir* ]]; then echo /var/lib/docker; else echo ${driver}; fi ;;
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
  'Docker says no time, and its files do not either': [(b) => docker(b, { silent: true }), 'look', /Since when they are here could not be told\.$/],
  'Docker says no time, and its file is old': [(b) => { docker(b, { silent: true }); old(b, `/var/lib/docker/image/overlay2/imagedb/content/sha256/${ID('a').slice(7)}`, 100); }, 'remove', /^No container uses them, not even a stopped one/],
  'Docker says no time, and its file is of this week': [(b) => { docker(b, { silent: true }); old(b, `/var/lib/docker/image/overlay2/imagedb/content/sha256/${ID('a').slice(7)}`, 4); }, 'look', /came to this server on/],
  'cron starts one now and then': [(b) => { docker(b); b.put('/etc/cron.d/x', '5 3 * * * root docker run --rm postgres pg_dump\n'); }, 'keep', /^A line of cron starts one of them/],
  'cron starts one by its full name': [(b) => { docker(b); b.put('/etc/cron.d/x', '5 3 * * * root docker run --rm docker.io/library/postgres:16 pg_dump\n'); }, 'keep', /^A line of cron starts one of them/],
  'a service starts what stands in a file beside it': [(b) => { docker(b); b.put('/etc/systemd/system/db.service', '[Service]\nWorkingDirectory=/opt/db\nExecStart=/usr/bin/docker compose up\n'); b.put('/opt/db/docker-compose.yml', 'services:\n  db:\n    image: postgres:16\n'); }, 'keep', /^db starts one of them/],
  'one came from a place of its own': [(b) => docker(b, { images: `${ID('a')} localhost:5000/mine ${ID('1')}` }), 'look', /perhaps no longer gives it out/],
  'one may be private': [(b) => { docker(b, { images: `${ID('a')} somebody/mine ${ID('1')}` }); b.put(`${b.home}/.docker/config.json`, '{"auths":{"https://index.docker.io/v1/":{"auth":"x"}}}'); }, 'look', /may be private/],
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
  b.tool('dpkg', `case $1 in -L) cat "${b.R}/dpkg/$2" ;; --audit) if [[ -e "${b.R}/half" ]]; then cat "${b.R}/half"; fi ;; esac`);
  b.tool('dpkg-query', `shift 2; for p in "$@"; do if grep -qx -- "$p" "${b.R}/packages"; then echo "installed 2048"; fi; done`);
  b.tool('apt-get', `env | grep -E '^(NEEDRESTART|DEBIAN)' | sort >"${b.R}/apt-env"
sim=; [[ $1 == -s ]] && { sim=yes; shift 3; }
while [[ $1 == -* ]]; do shift; done
case $1 in
  autoremove) sed 's/^/Remv /; s/$/ [1.0]/' "${b.R}/packages" ;;
  remove) shift; for p in "$@"; do if [[ -n $sim ]]; then echo "Remv $p [1.0]"; else sed -i "/^$p\\$/d" "${b.R}/packages"; fi; done; ${more} ;;
esac`);
};
test('packages: old kernels go first and the one that runs stays, then what else nobody needs, and no service is restarted', async () => {
  const b = box(); b.pm2(); packages(b);
  const i = of(b, 'old-packages');
  assert.deepEqual([i.can, i.bytes, i.advice.verdict], [true, 2048 * 1024, 'remove'], i.why);
  const job = await press(b, page(b), 'old-packages');
  assert.equal(job.end, 'done', JSON.stringify(job.lines));
  assert.deepEqual(fs.readFileSync(b.at('/packages'), 'utf8').split('\n'), ['linux-image-5.15.0-1047-oracle', 'libold1', 'oldtool', '']);
  const rest = of(b, 'old-packages');      // a program may load one of these by its name: only the owner can tell
  assert.deepEqual([rest.can, rest.bytes, rest.advice.verdict], [true, 2 * 2048 * 1024, 'look'], rest.why);
  assert.equal((await b.job('clean', 'old-packages')).end, 'done');
  assert.equal(fs.readFileSync(b.at('/packages'), 'utf8'), 'linux-image-5.15.0-1047-oracle\n');
  const last = b.calls().findLast((c) => c.startsWith('apt-get'));
  assert.ok(b.calls().some((c) => /^apt-get -y -q remove (?!.*1047)/.test(c)), last);
  assert.match(fs.readFileSync(b.at('/apt-env'), 'utf8'), /^NEEDRESTART_SUSPEND=1$/m);      // else it restarts services by itself
});
test('packages: the kernel the next start was told to take stays, and a number there is a doubt', () => {
  const b = box(); b.pm2(); packages(b, { list: ['linux-image-5.15.0-1040-oracle'] });
  b.put('/etc/default/grub', 'GRUB_DEFAULT="Advanced options for Ubuntu>Ubuntu, with Linux 5.15.0-1040-oracle"\n');
  assert.deepEqual([of(b, 'old-packages').can, of(b, 'old-packages').bytes], [false, 0]);
  b.put('/etc/default/grub', 'GRUB_DEFAULT="1>2"\n');
  assert.equal(of(b, 'old-packages').advice.verdict, 'look');
  b.put('/etc/default/grub', 'GRUB_DEFAULT=0\n');
  assert.equal(of(b, 'old-packages').advice.verdict, 'remove');
});
/** The head of a program that needs one library. */
const elf = (name) => {
  const e = Buffer.alloc(0x200); e.write('7f454c46020101', 0, 'hex'); e.writeBigUInt64LE(64n, 32); e.writeUInt16LE(56, 54); e.writeUInt16LE(2, 56);
  for (const [o, kind, where, n] of [[64, 1, 0, 0x200], [120, 2, 0x100, 64]]) { e.writeUInt32LE(kind, o); for (const [at, v] of [[8, where], [16, where], [32, n]]) e.writeBigUInt64LE(BigInt(v), o + at); }
  [[1, 1], [5, 0x180], [10, name.length + 2], [0, 0]].forEach(([tag, v], i) => { e.writeBigInt64LE(BigInt(tag), 0x100 + i * 16); e.writeBigUInt64LE(BigInt(v), 0x108 + i * 16); });
  e.write(name, 0x181); return e;
};
const PACKAGES = {
  'a program among the packages of the site needs its library': [(b) => b.put(`${b.app}/node_modules/some-static/tool`, elf('libold.so.1'), { mode: 0o755 }), /libold1/],
  'a program runs one': [(b) => b.process(70, ['oldtool'], { exe: '/usr/bin/oldtool' }), /oldtool/],
  'a program has a library loaded': [(b) => { b.process(70, ['x']); b.link('/proc/70/map_files/1-2', `${b.R}/usr/lib/aarch64-linux-gnu/libold.so.1`); }, /libold1/],
  'the code of the site calls one': [(b) => b.put(`${b.app}/services/x.js`, "spawn('oldtool', ['-x'])\n"), /oldtool/],
  'cron calls one': [(b) => b.put('/etc/cron.d/x', '5 3 * * * root oldtool -x\n'), /oldtool/],
};
for (const [name, [plant, which]] of Object.entries(PACKAGES)) test(`packages: one stays because ${name}`, async () => {
  const b = box(); b.pm2(); packages(b, { list: ['libold1', 'oldtool'] }); plant(b);
  const job = await b.job('clean', 'old-packages');
  assert.equal(job.end, 'done', JSON.stringify(job.lines));
  assert.match(fs.readFileSync(b.at('/packages'), 'utf8'), which);
  assert.equal(fs.readFileSync(b.at('/packages'), 'utf8').trim().split('\n').length, 1);
});
test('packages: what would go with one stays, and what that depends on too, and the rest goes', async () => {
  const b = box(); b.pm2(); packages(b, { list: ['libold1', 'oldtool'] });
  const asks = fs.readFileSync(b.at('/bin/apt-get'), 'utf8'), says = fs.readFileSync(b.at('/bin/dpkg-query'), 'utf8');
  b.put('/bin/apt-get', asks.replace('remove) shift;', 'remove) shift; [[ " $* " == *" libold1 "* ]] && echo "Remv nginx [1.0]";'), { mode: 0o755 });
  b.put('/bin/dpkg-query', says.replace('shift 2;', 'if [[ $2 == *Depends* ]]; then echo "libc6 (>= 2.34), libold1 (>= 1:1.0) | libnew1"; exit 0; fi; shift 2;'), { mode: 0o755 });
  const i = of(b, 'old-packages');
  assert.deepEqual([i.can, i.advice.verdict, i.bytes], [true, 'look', 2 * MB], i.why);
  assert.equal((await b.job('clean', 'old-packages')).end, 'done');
  assert.equal(fs.readFileSync(b.at('/packages'), 'utf8').trim(), 'libold1');
});
test('packages: a folder of an old kernel is named by somebody', () => {
  const b = box(); b.pm2(); packages(b);
  b.put('/usr/lib/modules/5.15.0-1040-oracle/extra/x.ko', 'x');
  assert.equal(of(b, 'old-packages').can, true);
  b.put('/etc/default/backup', 'FOLDERS=/usr/lib/modules/5.15.0-1040-oracle/extra\n');
  const i = of(b, 'old-packages');
  assert.deepEqual([i.can, i.why], [false, 'Something on this server still names or uses a folder of an old kernel, so it stays.']);
});
test('packages: half installed, more than was asked, and at work: nothing goes', () => {
  const b = box(); b.pm2(); packages(b, { more: '[[ -n $sim ]] && echo "Remv nginx [1.0]"' });
  b.process(69, ['apt-get', '-s', 'autoremove']);          // somebody only asks what it would do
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
test('models: only those no code names and nobody read for 30 days, and only to look at', async () => {
  const b = box(); b.pm2(); disk(b);
  const hub = `${b.home}/.cache/huggingface/hub`;
  old(b, `${hub}/models--org--forgotten-model/blobs/1`, 60, MB);
  old(b, `${hub}/models--org--named-model/blobs/1`, 60, MB);
  old(b, `${hub}/models--org--read-model/blobs/1`, 5, MB);
  b.put(`${b.app}/python/x.py`, "load('org/Named-Model')\n");
  const i = of(b, 'old-models');
  assert.deepEqual([i.can, i.advice.verdict], [true, 'look'], i.why);
  b.put('/etc/cron.d/x', `5 3 * * * root ls ${b.home}/.cache/huggingface\n`);
  assert.equal(of(b, 'old-models').why, 'Something on this server uses them or names where they lie, so they stay. /etc/cron.d/x names it.');
  fs.rmSync(b.at('/etc/cron.d/x'));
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
const AFTER = 'It was used after this page has shown it, so it stays. Look at it again, then you can press again.';
const model = (b) => `${b.home}/.cache/huggingface/hub/models--org--forgotten-model/blobs/1`;
const pm2 = (plant) => { const b = box(); b.pm2(); disk(b); plant(b); return b; };
const filled = (days = 200) => { const b = furnish(); unused(b, days); return b; };
/** What it is, a server that has it, the advice for it, and how somebody uses it. */
const USED = {
  'Ollama, which is recommended': ['ollama', () => filled(), 'remove', (b) => read(b, PLACES[0], 0)],
  'Ollama, which a script names': ['ollama', () => { const b = filled(); b.put('/opt/tools/ask.sh', 'ollama run x\n'); return b; }, 'look', (b) => read(b, PLACES[0], 0)],
  'Ollama, used a few days ago': ['ollama', () => filled(5), 'look', (b) => read(b, PLACES[0], 0)],
  'Ollama on a disk that keeps no time of reading, and it got one more model': ['ollama', () => { const b = filled(); disk(b, 'rw,noatime'); return b; }, 'look', (b) => b.put('/usr/share/ollama/.ollama/models/blobs/sha256-2', MB)],
  'versions of Node with programs of their own': ['old-node', () => pm2((b) => { nodes(b); old(b, `${b.home}/.nvm/versions/node/${V.oldest}/lib/node_modules/pm2/index.js`, 90); }), 'look', (b) => read(b, `${b.home}/.nvm/versions/node/${V.oldest}/bin/node`, 0)],
  'packages that nothing was found to use': ['old-packages', () => pm2((b) => packages(b, { list: ['libold1', 'oldtool'] })), 'look', (b) => read(b, '/usr/bin/oldtool', 0)],
  'a library of theirs that a program has loaded': ['old-packages', () => pm2((b) => packages(b, { list: ['libold1', 'oldtool'] })), 'look', (b) => read(b, '/usr/lib/aarch64-linux-gnu/libold.so.1', 0)],
  'images, and one came since': ['docker-unused', () => pm2((b) => docker(b, { tagged: 4 })), 'look', (b) => docker(b, { tagged: 0 })],
  'images, and a container ran with one and left nothing behind': ['docker-unused', () => pm2((b) => docker(b)), 'remove', (b) => { const one = b.at('/var/lib/docker/containers/c2'); fs.mkdirSync(one); fs.rmdirSync(one); }],
  'crash reports, and there was one more crash': ['crash-dumps', () => pm2((b) => old(b, '/var/crash/two.crash', 2)), 'look', (b) => old(b, '/var/crash/three.crash', 0.011)],      // one of the last ten minutes may still be written, and stays anyway
  'the copies of pip': ['pip-cache', () => { const b = filled(); old(b, `${b.home}/.cache/pip/http/a/b`, 9); return b; }, 'fine', (b) => read(b, `${b.home}/.cache/pip/http/a/b`, 0)],
  'the copies of npm': ['npm-cache', () => { const b = filled(); for (const p of ['.npm/_cacache/content-v2/x', '.nvm/.cache/bin/node.tar.xz']) old(b, `${b.home}/${p}`, 9); return b; }, 'fine', (b) => read(b, `${b.home}/.npm/_cacache/content-v2/x`, 0)],
};
for (const [name, [id, make, verdict, use]] of Object.entries(USED)) test(`used after the page has shown it: ${name}`, async () => {
  const b = make(), on = page(b);
  assert.equal(on.shown[id].verdict, verdict, JSON.stringify(on.shown[id]));
  use(b);
  const before = b.all(), no = await press(b, on, id);
  assert.deepEqual([no.end, no.code, no.used, no.freedBytes], ['failed', 'NOT_DONE', true, 0], JSON.stringify(no.lines));
  assert.deepEqual([said(no, id).say, said(no, id).ok, said(no, id).used], [AFTER, false, true]);
  assert.deepEqual(b.all(), before);
  // The next press knows of it, and then it is the word of the owner. A use in the same second as the look counts as later.
  // A timer may end a millisecond before its time, so the clock itself is asked.
  for (const used = second(); second() === used;) await new Promise((r) => { setTimeout(r, 20); });
  const yes = await press(b, page(b), id);
  assert.deepEqual([said(yes, id).ok, yes.end], [true, 'done'], JSON.stringify(yes.lines));
});
test('used after the page has shown it: a model nobody had read for long stays by itself', async () => {
  const b = pm2((s) => old(s, model(s), 60, MB)), on = page(b);
  assert.equal(on.shown['old-models'].verdict, 'look');
  read(b, model(b), 0);
  const no = await press(b, on, 'old-models');
  assert.deepEqual([no.end, no.used, said(no, 'old-models').say], ['failed', true, 'Somebody read them in the last 30 days.']);
  assert.ok(b.there(model(b)));
});
test('used in the very second in which the page looked: it stays, and a second later it is no news any more', async () => {
  const b = filled(), file = b.at(`${b.home}/.cache/pip/http/a/b`), at = Math.floor(ago(1) / 1000);
  b.put(`${b.home}/.cache/pip/http/a/b`, 9); fs.utimesSync(file, at, at);
  const on = (ms) => ({ lookedAt: new Date(at * 1000 + ms).toISOString(), shown: { 'pip-cache': { verdict: 'fine', lastUsedAt: null } } });
  for (const ms of [-1, 0, 999]) assert.equal(said(await press(b, on(ms), 'pip-cache'), 'pip-cache').say, AFTER, `${ms} ms`);
  assert.equal((await press(b, on(1000), 'pip-cache')).end, 'done');
});
test('pressed with what the page has shown, and nobody used anything: it goes, one alone and several at once', async () => {
  const b = filled(3), on = page(b);      // three days ago, and the page has said so
  assert.equal((await press(b, on, 'ollama')).end, 'done');
  const all = await press(b, on, 'pip-cache', 'old-logs', 'npm-cache', 'apt-cache', 'ollama');
  assert.deepEqual([all.end, all.lines[0].ids], ['done', ['pip-cache', 'old-logs', 'npm-cache', 'apt-cache', 'ollama']], JSON.stringify(all.lines));
  assert.ok(!b.there(PLACES[0]) && !b.there('/var/log/syslog.1'));
});
test('of several things one was used after the page has shown it: nothing of them goes, and only that one is named', async () => {
  const b = filled(), on = page(b);
  read(b, PLACES[0], 0);
  const before = b.all(), job = await press(b, on, 'old-logs', 'ollama');
  assert.deepEqual([job.end, job.code, job.used, job.freedBytes], ['failed', 'NOT_DONE', true, 0], JSON.stringify(job.lines));
  assert.deepEqual([said(job, 'old-logs'), said(job, 'ollama').say], [undefined, AFTER]);
  assert.deepEqual(b.all(), before);
});
test('the advice became stricter after the page has shown it, or it had none yet: it stays, and says what is different', async () => {
  const b = filled(), on = page(b);
  assert.equal(on.shown.ollama.verdict, 'remove');
  b.put('/opt/tools/ask.sh', 'ollama run x\n');
  const no = await press(b, on, 'ollama');
  assert.deepEqual([no.code, no.used], ['NOT_DONE', true]);
  assert.match(said(no, 'ollama').say, /^Something has changed since this page has shown it\. Nothing that runs by itself uses it, but a script or a file of settings in \/opt names it\./);
  const none = await press(b, { ...on, shown: { ollama: { verdict: null, lastUsedAt: null } } }, 'ollama');
  assert.match(said(none, 'ollama').say, /^This page had no advice for it yet\. Nothing that runs/);
  assert.ok(PLACES.every((p) => b.there(p)));
  assert.equal((await press(b, page(b), 'ollama')).end, 'done');
});
test('when it was last used can no longer be told: it stays, unless the page has said that nobody knows', async () => {
  const b = filled(3), on = page(b);
  b.put('/bin/find', '#!/usr/bin/env bash\ncase "$*" in *"%A@ %T@"*) exit 124 ;; esac\nexec /usr/bin/find "$@"\n', { mode: 0o755 });
  const no = await press(b, on, 'ollama');
  assert.deepEqual([no.code, no.used, said(no, 'ollama').say], ['NOT_DONE', undefined, 'When it was last used could not be told just now, so it stays.']);
  const now = page(b);
  assert.deepEqual([now.shown.ollama.verdict, now.shown.ollama.lastUsedAt], ['look', null]);
  assert.equal((await press(b, now, 'ollama')).end, 'done');
});
// The time of reading is how the advice knows a use, so a look may not open what it judges. Windows can't tell that: there it
// counts what `grep` was asked to open. A program that a unit names is opened, which is known.
test('a program of Python in the list of PM2 does not make /usr/bin its folder, and its own folder is still read', () => {
  const b = filled(90), files = ['/usr/bin/python3', '/usr/bin/oldtool', '/usr/lib/aarch64-linux-gnu/libold.so.1', PLACES[0]];
  bot(b, 'print(1)\n', { pm_exec_path: '/usr/bin/python3' });
  for (const p of files) old(b, p, 90, '\x7fELF\0\x01 a program\n');
  b.tool('grep', 'exec /usr/bin/grep "$@"');
  const open = (c) => { const given = c.slice(c.lastIndexOf(' -- ') + 4).split(' '); return files.filter((f) => given.some((p) => p === b.R + f || (/^grep -\w*r/.test(c) && `${b.R}${f}`.startsWith(`${p}/`)))); };
  for (const look of ['state', 'advice']) {
    b.care([look]);
    if (KEEPS) assert.deepEqual(files.map((p) => Math.round((Date.now() - fs.statSync(b.at(p)).atimeMs) / DAY)), files.map(() => 90), look);
    assert.deepEqual([...new Set(b.calls().filter((c) => c.startsWith('grep ')).flatMap(open))], [], look);
  }
  assert.equal(of(b, 'ollama').advice.verdict, 'remove');
  b.put(`${b.home}/bot/lib/ask.py`, "ask('http://127.0.0.1:11434/api/generate')\n");
  const i = of(b, 'ollama');
  assert.deepEqual([i.can, i.advice.verdict, i.advice.usedBy], [false, 'keep', ['another program of PM2']]);
});
test('packages: that somebody read or wrote their settings and units is no use of them', () => {
  const b = pm2((s) => packages(s, { list: ['libold1', 'oldtool'] }));
  b.tool('systemctl', "printf 'ActiveState=inactive\\nUnitFileState=disabled\\nWantedBy=\\nRequiredBy=\\nTriggeredBy=\\n'");
  b.put('/dpkg/oldtool', '/.\n/usr\n/usr/bin/oldtool\n/lib/systemd/system/oldtool.service\n/usr/lib/systemd/system/oldtool.timer\n/etc/oldtool.conf\n');
  for (const p of ['/lib/systemd/system/oldtool.service', '/usr/lib/systemd/system/oldtool.timer', '/etc/oldtool.conf']) b.put(p, 'a = 1\n');
  const days = () => { const i = of(b, 'old-packages'); return [i.can, i.advice.verdict, Math.round((Date.now() - Date.parse(i.advice.lastUsedAt)) / DAY)]; };
  assert.deepEqual(days(), [true, 'look', 90]);
  read(b, '/usr/bin/oldtool', 3);
  assert.deepEqual(days(), [true, 'look', 3]);
});
test('images: when a container last ran can not be told, so the press takes none', async () => {
  const b = pm2((s) => docker(s)), on = page(b);
  fs.rmdirSync(b.at('/var/lib/docker/containers'));
  const no = await press(b, on, 'docker-unused');
  assert.deepEqual([no.code, no.used, said(no, 'docker-unused').say], ['NOT_DONE', undefined, 'When it was last used could not be told just now, so it stays.']);
  assert.deepEqual(b.calls().filter((c) => /^docker .*\bprune\b/.test(c)), []);
});
test('the site measures the disk, which names every large folder and uses none', () => {
  const b = pm2((s) => old(s, model(s), 60, MB)), can = () => { const i = of(b, 'old-models'); return [i.can, i.why]; };
  const own = /'-x', '-0', '-a', '-d1', '-B1', '--', \.\.\.paths\]/.exec(fs.readFileSync(new URL('../../services/admin/diskUsage.js', import.meta.url), 'utf8'));
  assert.ok(own && fs.readFileSync(b.at(`${b.app}/scripts/care.sh`), 'utf8').includes("MEASURES='du -x -0 -a -d1 -B1 -- '"), 'both say the same');
  b.process(70, ['du', '-x', '-0', '-a', '-d1', '-B1', '--', `${b.home}/.cache/huggingface`, `${b.home}/.cache`]);
  assert.deepEqual(can(), [true, null]);
  b.process(71, ['rsync', '-a', `${b.home}/.cache/huggingface`, '/mnt']);
  const [now, why] = can();
  assert.equal(now, false); assert.match(why, /^Something on this server uses them or names where they lie, so they stay\. A program that runs names it\.$/);
});
test('what an order says of the page, and one that says nothing of it', () => {
  const at = '2026-12-01T10:00:00.500Z', s = Date.parse('2026-12-01T10:00:00Z') / 1000, key = 'a'.repeat(24), used = '2026-08-01T00:00:00.000Z', u = Date.parse(used) / 1000;
  const args = (kind, ids, more) => orderIn({ kind, ids, ...more }).args;
  assert.deepEqual(args('clean', ['ollama', 'pip-cache', 'journal'], { lookedAt: at, shown: { ollama: { verdict: 'remove', lastUsedAt: used }, 'pip-cache': { verdict: 'fine', lastUsedAt: null } } }),
    ['clean', `ollama:remove:${u + 1}`, `pip-cache:fine:${s}:unknown`, `journal:none:${s}:unknown`]);
  assert.deepEqual(args('clean', ['ollama'], { lookedAt: at }), ['clean', `ollama:any:${s}`]);
  assert.deepEqual(args('clean', ['ollama'], { lookedAt: at, shown: { ollama: { verdict: 'look', lastUsedAt: '2099-01-01T00:00:00.000Z' } } }), ['clean', `ollama:look:${s}`]);      // a file from the future
  assert.deepEqual(args('trash', [key], { lookedAt: at, shown: { [key]: { verdict: 'look', lastUsedAt: used } } }), ['trash', `${key}:look:${u + 1}`]);
  const many = Object.fromEntries(Array.from({ length: 45 }, (_, i) => [String(i).padStart(24, '0'), { verdict: 'look', lastUsedAt: used }]));
  for (const shown of [undefined, many]) assert.deepEqual(args('empty-trash', [], { lookedAt: at, shown }), ['empty-trash', `all:any:${s}`]);
  assert.deepEqual(args('untrash', [key], {}), ['untrash', key]);
  for (const [kind, ids] of [['clean', ['ollama']], ['trash', [key]], ['empty-trash', []]]) assert.throws(() => args(kind, ids, {}), { code: 'OLD_LOOK', status: 400 }, kind);
  const good = { verdict: 'look', lastUsedAt: null };
  for (const more of [{ lookedAt: 'now' }, { lookedAt: 1 }, { lookedAt: new Date(Date.now() + 120_000).toISOString() }, { lookedAt: at, shown: [] }, { lookedAt: at, shown: 'x' }, { lookedAt: at, shown: { ollama: 'remove' } },
    { lookedAt: at, shown: { ollama: { ...good, verdict: 'yes' } } }, { lookedAt: at, shown: { ollama: { ...good, lastUsedAt: 'long ago' } } }]) assert.throws(() => args('clean', ['ollama'], more), { code: 'VALIDATION' }, JSON.stringify(more));
});
test('a fault in the look at one thing leaves the others', () => {
  const b = furnish();
  const part = `${b.app}/scripts/care-unused.sh`;
  b.put(part, fs.readFileSync(b.at(part), 'utf8').replace(/^look_old_node\(\) \{$/m, 'look_old_node() {\n  local -A of=(); local no=\'\'; of["$no"]=1'));
  const all = Object.fromEntries(advice(b).items.map((i) => [i.id, i]));
  assert.deepEqual([all['old-node'].can, all['old-node'].advice.verdict, all['pip-cache'].advice.verdict, all.ollama.can], [false, 'look', 'fine', true]);
});
test('the two parts of the script have no function of the same name', () => {
  const of = (name) => [...fs.readFileSync(new URL(`../../scripts/${name}.sh`, import.meta.url), 'utf8').matchAll(/^([a-z_0-9]+)\(\)/gm)].map((m) => m[1]);
  const first = new Set(of('care')); assert.ok(first.size > 100);
  assert.deepEqual(of('care-unused').filter((n) => first.has(n)), []);
});

test('one look at a time, and without this part the rest still works', async () => {
  const b = furnish();
  b.tool('crontab', 'sleep 6');                            // it asks this on its way, so it can't be over too soon
  const first = b.spawn(['advice']);
  let out = '', ended = false; first.stdout.on('data', (d) => { out += d; });
  const over = new Promise((r) => { first.on('close', () => { ended = true; r(); }); });
  await new Promise((r) => { setTimeout(r, 2500); });
  const second = b.care(['advice']);
  assert.deepEqual([second.out.trim(), second.code ?? second.status], ['', 75]);
  // Whoever presses a button meanwhile waits until the look is over, and is told so.
  const waits = await b.job('clean', 'pip-cache');
  assert.deepEqual([waits.end, ended, waits.lines.some((l) => /goes on when that has ended/.test(l.say))], ['done', true, true]);
  await over;
  b.tool('crontab', 'exit 0');
  assert.ok(JSON.parse(out).items.length);
  const part = fs.readFileSync(b.at(`${b.app}/scripts/care-unused.sh`), 'utf8');
  for (const broken of [null, 'this is ( not bash\n', part.slice(0, part.indexOf('\nweigh_old_models()'))]) {
    if (broken === null) fs.rmSync(b.at(`${b.app}/scripts/care-unused.sh`)); else b.put(`${b.app}/scripts/care-unused.sh`, broken);
    const items = Object.fromEntries(b.state().items.map((i) => [i.id, i]));
    assert.deepEqual([items['npm-cache'].can, items.ollama.can, items.ollama.why], [true, false, 'Who uses it could not be looked at, so it stays.']);
    for (const id of ['docker-unused', 'old-node', 'old-packages', 'crash-dumps', 'old-models']) assert.deepEqual([items[id].can, items[id].why], [false, 'It could not be looked at.'], id);
  }
  const job = await b.job('clean', 'npm-cache');
  assert.equal(job.end, 'done');
});
