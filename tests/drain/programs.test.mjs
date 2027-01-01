// The programs that the server starts for its work: they give way to its answers, and none outlives it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { endPrograms, program } from '../../services/care/work/programs.js';

const words = (child) => new Promise((done, fail) => { let out = ''; child.stdout.on('data', (d) => { out += d; }); child.once('error', fail); child.once('close', () => done(out.trim())); });

test('on Linux they have the low priority of the editor, and the number is that of the program itself', { skip: process.platform !== 'linux' && 'only Linux' }, async () => {
  const child = program(process.execPath, ['-p', 'process.pid + " " + require("os").getPriority()']);
  assert.equal(await words(child), `${child.pid} 15`);
});

test('at the end of the server they end with it, and no new one begins', async () => {
  const child = program(process.execPath, ['-e', 'console.log("up"); setTimeout(() => {}, 60_000)']), gone = new Promise((r) => { child.once('exit', (code, signal) => r(signal)); });
  await new Promise((r) => { child.stdout.once('data', r); });
  endPrograms();
  assert.equal(await gone, 'SIGKILL');
  assert.throws(() => program(process.execPath, ['-v']), /restarting/);
});
