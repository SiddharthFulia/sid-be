// The room in which programs of visitors run, as scripts/care.sh orders it from scripts/judge-setup.sh.
// In here that one is a stand-in: it notes what it hears and does what the file `judge` says.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { box, sleep } from './box.mjs';
import { orderIn } from '../../services/care/input.js';
import { ORDERS, clock, tools } from '../../services/care/judge.js';

const SETUP = `#!/bin/bash
TOOLS='
gcc15|small all|C and C++: GCC 15.2|640|ubuntu|see below|66
rust|all|Rust 1.101.0|420|https://static.example.org/rustc.tar.xz|sha256:00|102
'
top=$HOME/../..
printf '%s\\n' "$*" >>"$top/judge-calls"
if [[ $1 == state ]]; then cat "$top/judge-state"; exit; fi
exec 9>"$top/judge-lock"                         # the real one has a lock of its own by this number
. "$top/judge"
`;
function room(does = "echo '[1/2] C and C++: GCC 15.2: 66 MB to load'") {
  const b = box();
  b.put(`${b.app}/scripts/judge-setup.sh`, SETUP);
  b.does = (words) => b.put('/judge', `${words}\n`);
  b.does(does);
  b.heard = () => { try { return fs.readFileSync(b.at('/judge-calls'), 'utf8').trim().split('\n'); } catch { return []; } };
  return b;
}

test('it only hears words from the list, and only the setup of this version', () => {
  const b = room();
  for (const words of [[], ['clock', 'small'], ['install', 'small', 'https://example.org'], ['install', '../x'], ['install', 'rust;id'], ['install', 'python'], ['plan', '--help'], ['switch', 'on'], ['help'], ['check', 'gcc15'], ['undo', 'all'], ['state'], ['install', ''], ['install', 'TOOLS']]) {
    const { code, refused } = b.start('judge', ...words);
    assert.deepEqual([code, typeof refused], [64, 'string'], words.join(' '));
  }
  assert.deepEqual(b.heard(), []);
  const none = box();
  assert.equal(none.start('judge', 'plan').refused, 'This version of the site has no room for programs yet.');
  assert.deepEqual(JSON.parse(none.care(['judge']).out), { judge: null });

  // What a request may say. \`clock\` is none of it.
  for (const ids of [...ORDERS.map((o) => [o]), ['plan', 'small'], ['install', 'gcc15', 'rust']]) assert.deepEqual(orderIn({ kind: 'judge', ids }).args, ['judge', ...ids]);
  for (const ids of [[], ['clock'], ['check', 'small'], ['install', '-x'], ['install', 'A'], ['install', 'a/b'], ['small']]) assert.throws(() => orderIn({ kind: 'judge', ids }), { status: 400 }, ids.join(' '));
});

const REAL = process.env.JUDGE_SETUP || fileURLToPath(new URL('../../scripts/judge-setup.sh', import.meta.url));
test('the page, this script and the real setup know the same tools', { skip: !fs.existsSync(REAL) && 'it is not in this version' }, async () => {
  const b = room(), own = process.cwd();
  const real = fs.readFileSync(REAL, 'utf8').replaceAll('\r\n', '\n');
  // Its list and nothing else of it: here it must not set up anything.
  const list = real.slice(real.indexOf("TOOLS='"), real.indexOf("\n'", real.indexOf("TOOLS='")) + 3);
  b.put(`${b.app}/scripts/judge-setup.sh`, `${list}\nprintf '%s\\n' "$*" >>"$HOME/../../judge-calls"\n`);
  let known;
  process.chdir(b.at(b.app));
  try { known = await tools(); } finally { process.chdir(own); }
  const ids = list.split('\n').filter((l) => l.split('|').length === 7).map((l) => l.split('|')[0]);
  assert.ok(ids.length > 10);
  assert.deepEqual(known.map((t) => t.id), ids);
  assert.ok(known.every((t) => t.bytes > 0 && t.sets.includes('all')));
  for (const word of ['plan', 'install', 'check', 'look', 'renew', 'switch on', 'undo', 'clock', 'state']) assert.ok(real.includes(`#   bash scripts/judge-setup.sh ${word} `), word);
  assert.equal((await b.job('judge', 'install', ...ids)).end, 'done');
  assert.deepEqual(b.heard(), [`install ${ids.join(' ')}`]);
});

test('a job like any other: its lines, its end, and nobody works beside it', async () => {
  const b = room();
  b.does(`echo "  to come   gcc15"
echo "could not be loaded: https://static.example.org/long/way/rustc.tar.xz?x=1, twice http://ports.example.org/a"
printf 'in %s/.sid-judge and %s/data\\033[31m red\\n' "$HOME" "$PWD"
head -c 500 /dev/zero | tr '\\0' x; echo
touch "$top/begun"; while [[ ! -e $top/go-on ]]; do sleep 0.1; done
printf 'the last one, without an end'`);
  const { job } = b.start('judge', 'install', 'small', 'rust');
  for (let i = 0; i < 600 && !b.there('/begun'); i++) await sleep(100);      // eslint-disable-line no-await-in-loop
  for (const other of [['clean', 'pip-cache'], ['deploy'], ['restart', 'all'], ['judge', 'check']]) assert.deepEqual([b.start(...other).busy], [job], other.join(' '));
  b.put('/go-on');
  let end;
  for (let i = 0; i < 600 && !end; i++) { await sleep(100); end = b.lines(job).find((l) => l.end); }      // eslint-disable-line no-await-in-loop
  assert.deepEqual([end.end, end.code, end.say], ['done', null, 'The room is ready.']);
  const [first, ...lines] = b.lines(job), says = lines.filter((l) => l.step).map((l) => l.say);
  assert.deepEqual([first.kind, first.ids, first.say], ['judge', ['install', 'small', 'rust'], 'The room for programs is put in place. This can take half an hour.']);
  assert.deepEqual(says, ['to come   gcc15', 'could not be loaded: static.example.org twice ports.example.org', 'in ~/.sid-judge and ~/sid-be/data [31m red', 'x'.repeat(300), 'the last one, without an end']);
  assert.deepEqual(b.heard(), ['install small rust']);
});

test('each of its ends has words of its own, and its last word is the one that counts', async () => {
  const b = room();
  for (const [order, does, end, code, say] of [
    [['plan'], 'exit 0', 'done', null, 'That is what would come. Nothing was changed.'],
    [['switch-on'], 'exit 0', 'done', null, 'The room is renewed once a day from now on.'],
    [['check'], "echo 'STOP: the network is open' >&2; exit 2", 'failed', 'WALL', 'the network is open'],
    [['install', 'all'], "echo 'STOP: That leaves only 900 MB free on the disk, 2000 MB have to stay free. Nothing was changed.'; exit 4", 'failed', 'NO_ROOM', 'That leaves only 900 MB free on the disk, 2000 MB have to stay free. Nothing was changed.'],
    [['renew'], 'exit 5', 'failed', 'NOT_READY', 'The setup is running already.'],
    [['undo'], 'echo rc 0; echo care rc 0; exit 1', 'failed', 'NOT_DONE', 'It did not work. The lines above say more.'],
  ]) {
    b.does(does);
    const job = await b.job('judge', ...order);      // eslint-disable-line no-await-in-loop
    assert.deepEqual([job.end, job.code, job.say], [end, code, say], order.join(' '));
  }
  assert.deepEqual(b.heard(), ['plan', 'switch on', 'check', 'install all', 'renew', 'undo']);

  // Without administrator rights that is the first thing it says, before it begins.
  b.put('/no-sudo');
  b.does('echo begins');
  const without = await b.job('judge', 'plan');
  assert.match(without.lines[1].say, /^The site has no administrator rights here\./);
  assert.equal(without.lines[2].say, 'begins');

  // One that talks without an end doesn't fill the log.
  b.does('for i in {1..450}; do echo "line $i"; done');
  const long = await b.job('judge', 'look');
  assert.deepEqual([long.end, long.lines.filter((l) => l.step === 'judge').length], ['done', 401]);
  assert.equal(long.lines.filter((l) => l.step === 'judge').at(-1).say, 'It says more than is kept here.');
});

test('what is there, and the clock that only renews when its owner wants it', async () => {
  const b = room();
  const says = () => JSON.parse(b.care(['judge']).out).judge;
  b.put('/judge-state', '{"ready":true,"daily":false,"lookedDays":3}\n');
  assert.deepEqual(says(), { root: true, state: { ready: true, daily: false, lookedDays: 3 } });
  for (const broken of ['', 'bash: no such file', '{"ready":true}\n{"ready":false}']) { b.put('/judge-state', broken); assert.equal(says().state, null, broken); }

  const own = process.cwd(), was = { ...process.env }, asked = [];
  const start = (answer) => async (order) => { asked.push(order); return answer.shift(); };
  process.chdir(b.at(b.app));
  Object.assign(process.env, b.env, { CARE_BASH: (await import('./box.mjs')).BASH });
  try {
    for (const state of ['{"ready":true,"daily":false}', '{"ready":false}', '']) { b.put('/judge-state', state); assert.equal(await clock(start([])), null); }      // eslint-disable-line no-await-in-loop
    assert.deepEqual(asked, []);
    b.put('/judge-state', '{"ready":true,"daily":true}');
    const answers = [{ busy: { id: 'x' } }, { job: { id: 'y' } }];
    assert.equal(await clock(start(answers), { pause: 50 }), null);
    for (let i = 0; i < 600 && answers.length; i++) await sleep(100);      // eslint-disable-line no-await-in-loop
    assert.deepEqual(asked, [{ args: ['judge', 'clock'] }, { args: ['judge', 'clock'] }]);
  } finally { process.chdir(own); for (const k of Object.keys(process.env)) if (!(k in was)) delete process.env[k]; Object.assign(process.env, was); }
  b.does('echo nothing newer');
  assert.equal((await b.job('judge', 'clock')).say, 'The room is up to date.');
});
