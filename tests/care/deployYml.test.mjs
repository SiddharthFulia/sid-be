// The deploy of GitHub takes the lock of scripts/care.sh, and nothing about it can stop a deploy for good.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { box } from './box.mjs';

const yml = fs.readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8').replaceAll('\r', '');
const script = /\n {10}script: \|\n((?: {12}.*\n|\n)+)/.exec(yml)[1].replace(/^ {12}/gm, '');
const lock = /\n(if command -v flock[\s\S]*?\nfi)\n/.exec(script)[1];
// one second instead of six minutes, and a word once it goes on
const words = `set -e\ncd "$R/home/ubuntu/sid-be"\n${lock.replace('-w 360', '-w 1')}\n${script.includes('set -e') ? 'echo goes on' : ''}`;
const run = (b, path = '$R/bin:/usr/bin:/bin') => { try { return b.sh(`PATH="${path}"; ${words}`); } catch (err) { return err.message; } };
const held = (b) => b.sh('cd "$R/home/ubuntu/sid-be" && mkdir -p data/care && PATH="$R/bin:$PATH" && { exec 9>>data/care/lock; flock -n 9; ( for i in {1..300}; do [[ -e "$R/let-go" ]] && exit; sleep 0.1; done ) >/dev/null 2>&1 & } && disown');

test('it waits for a job from the settings, but not for one that hangs', () => {
  const b = box();
  assert.match(run(b), /goes on/);
  b.put(`${b.app}/data/care/at-work.20200101T000000000Z-clean-00000000`);
  assert.match(run(b), /goes on/);
  assert.ok(!b.there(`${b.app}/data/care/at-work.20200101T000000000Z-clean-00000000`));      // of a job that died
  held(b);
  assert.match(run(b), /^(?![\s\S]*goes on)/);
  const hour = new Date(Date.now() - 61 * 60_000);
  fs.utimesSync(b.at(`${b.app}/data/care/lock`), hour, hour);
  assert.match(run(b), /goes on/);
  b.put('/let-go');
});

test('without flock, and without the folder, it goes on as before', () => {
  const b = box({ flock: false });
  if (process.platform === 'win32') assert.match(run(b), /goes on/);
  b.put(`${b.app}/data/care`, 'a file where the folder should be');
  fs.rmSync(b.at(`${b.app}/data/care`), { force: true });
  b.put(`${b.app}/data/care`, 'x');
  assert.match(run(b), /goes on/);
});

test('what runs decides, not how PM2 ends', async () => {
  const end = `set -e\ncd "$R/home/ubuntu/sid-be"\n${script.slice(script.indexOf('pm2 startOrRestart')).replace('sleep 16', 'sleep 1')}`;
  for (const [how, good] of [['', true], ['late', true], ['falls', false], ['dead', false]]) {
    const b = box();
    b.pm2();
    const api = await b.api();      // eslint-disable-line no-await-in-loop
    b.put(`${b.app}/behaviour.txt`, how);
    b.put(`${b.app}/data/care/deploying`, 'x');
    if (how === 'late') fs.writeFileSync(b.at('/pm2.json'), JSON.stringify(b.programs().map((p) => (p.name === 'sid-be-consumer' ? { ...p, status: 'waiting restart', wait: 1 } : p))));
    // not spawnSync: the made-up API lives in this process
    const code = await new Promise((done) => { b.bash(`PATH="$R/bin:/usr/bin:/bin"\n${end}`).once('exit', done); });      // eslint-disable-line no-await-in-loop
    assert.deepEqual([code === 0, b.calls().includes('pm2 save'), b.there(`${b.app}/data/care/deploying`)], [good, good, !good], how);
    api.close(); api.closeAllConnections();
  }
});

test('with too little room it stops before anything is changed', () => {
  const room = /\n(if \[ "\$\(df[\s\S]*?fi)\n/.exec(script)[1];
  assert.ok(script.indexOf(room) < script.indexOf('git fetch'));
  const b = box();
  for (const [free, good] of [[511999, false], [7000000, true]]) {
    b.tool('df', `printf 'Filesystem 1024-blocks Used Available Capacity Mounted\\n/dev/root 100 50 ${free} 50%% /\\n'`);
    let said; try { said = b.sh(`PATH="$R/bin:$PATH"; set -e; ${room}\necho goes on`); } catch { said = ''; }
    assert.equal(/goes on/.test(said), good, String(free));
  }
});

test('nobody who lives on gets the lock, and the action reads each line whole', () => {
  for (const line of script.split('\n').filter((l) => /^(pm2|git fetch|bash)|; pm2/.test(l))) assert.match(line, / 9>&-( \|\| \{| \|\| true; \})?$/);
  assert.ok(!script.includes(','));
  assert.ok(!/SSH_KEY|ubuntu@|\d+\.\d+\.\d+\.\d+/.test(script));
});
