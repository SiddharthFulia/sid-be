// A test ends nobody but its own (tests/endItself.mjs): a number out of a file can be somebody else's by now.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { askToEnd, endOurs, taken } from '../endItself.mjs';

const until = async (fn, ms = 30_000) => { for (const end = Date.now() + ms; ; await new Promise((r) => { setTimeout(r, 30); })) { if (fn()) return; if (Date.now() > end) throw new Error('timed out'); } };
// The parent writes the number of its child into a file. The child hears nothing, and lives on without its parent.
fs.writeFileSync('hangs.mjs', 'setTimeout(() => {}, 180_000); process.on("SIGTERM", () => {});');
fs.writeFileSync('hears.mjs', `import { endWhenAsked } from ${JSON.stringify(new URL('../endItself.mjs', import.meta.url).href)}; endWhenAsked(process.cwd()); setTimeout(() => {}, 180_000); process.send('up');`);
fs.writeFileSync('parent.mjs', `import { spawn } from 'node:child_process'; import fs from 'node:fs';
  const child = spawn(process.execPath, ['hangs.mjs'], { detached: true, stdio: 'ignore', windowsHide: true }); child.unref(); fs.writeFileSync('child.part', String(child.pid)); fs.renameSync('child.part', 'child');`);

test('ended by a number: ours, and nobody else', async () => {
  const from = Date.now(), parent = spawn(process.execPath, ['parent.mjs'], { stdio: 'ignore' });
  await new Promise((r) => { parent.once('exit', r); });
  const pid = Number(fs.readFileSync('child', 'utf8')), ours = { parent: parent.pid, life: { from, to: Date.now() }, script: 'hangs.mjs', folder: process.cwd() };
  assert.ok(taken(pid));
  assert.equal(endOurs(pid, { ...ours, script: 'rooms.js' }), 'somebody else', 'other words');
  if (process.platform === 'win32') {
    assert.equal(endOurs(pid, { ...ours, life: { from: from - 9000, to: from - 1 } }), 'somebody else', 'began when our parent was gone');
    assert.throws(() => endOurs(pid, { ...ours, parent: process.pid }), new RegExp(`process ${pid} .*nobody was ended`), 'of another parent');
    assert.throws(() => endOurs(pid, { ...ours, life: { from: Date.now(), to: Date.now() } }), /nobody was ended/, 'older than our parent');
  } else assert.equal(endOurs(pid, { ...ours, folder: '/' }), 'somebody else', 'in another folder');
  for (const wrong of [0, 1, -1, NaN]) assert.throws(() => endOurs(wrong, ours), /no numbers/);
  assert.ok(taken(pid), 'nobody was ended so far');
  assert.equal(endOurs(pid, ours), 'ended');
  await until(() => !taken(pid));
  assert.equal(endOurs(pid, ours), 'gone');
});

test('asked to end: who has the number and watches the folder', async () => {
  const child = spawn(process.execPath, ['hears.mjs'], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'] }), gone = new Promise((r) => { child.once('exit', r); });
  await new Promise((r) => { child.once('message', r); });
  fs.mkdirSync('other');
  askToEnd(process.cwd(), process.pid); askToEnd('other', child.pid);
  await new Promise((r) => { setTimeout(r, 300); });
  assert.equal(child.exitCode ?? child.signalCode, null);
  askToEnd(process.cwd(), child.pid);
  await gone;
  assert.ok(!fs.existsSync(`end-${child.pid}`), 'the order is gone with it');
});
