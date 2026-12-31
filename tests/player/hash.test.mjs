// The hashes as they really are: what they cost, and that the time of an answer
// doesn't tell who has an account.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.REAL_HASHES = 'yes';
const { PASS, browser, close, db, player, visitor } = await import('./stand.mjs');
const passwords = await import('../../services/player/passwords.js');
test.after(close);

test('a hash is slow on purpose, has a salt of its own, and the cost stands beside it', async () => {
  const from = performance.now(), one = await passwords.hashPassword(PASS, visitor), took = performance.now() - from, two = await passwords.hashPassword(PASS, visitor);
  assert.equal(one.passCost, 'scrypt:32768:8:3');
  assert.deepEqual([one.passHash.length, one.passSalt.length], [32, 16]);
  assert.notDeepEqual(one.passHash, two.passHash); assert.notDeepEqual(one.passSalt, two.passSalt);
  assert.ok(took > 40, `${took} ms`);
  assert.equal(await passwords.isPassword(PASS, one, visitor), true);
  assert.equal(await passwords.isPassword(`${PASS} `, one, visitor), false);
  const cheaper = { ...await passwords.hashPassword(PASS, visitor) };
  assert.equal(await passwords.isPassword(PASS, { ...cheaper, passCost: 'scrypt:16384:8:1' }, visitor), false, 'the cost is part of it');
});

test('the time of an answer doesn\'t tell whether an ID exists', async () => {
  const ada = await player(), there = [], nobody = [];
  for (let i = 0; i < 9; i++) for (const [id, list] of [[ada.id, there], ['nobody.here', nobody]]) { const from = performance.now(); assert.equal((await browser().login(id, `not this one ${i}`)).http, 401); list.push(performance.now() - from); }
  const middle = (l) => l.sort((a, b) => a - b)[4];
  assert.ok(Math.min(middle(there), middle(nobody)) > 40);
  // Wide enough for a busy computer; without the second hash the two would be a hundredfold apart.
  assert.ok(middle(there) / middle(nobody) < 1.6 && middle(nobody) / middle(there) < 1.6, `${middle(there)} and ${middle(nobody)} ms`);
});

test('codes: no two alike, letters that can\'t be mixed up, and only a hash in the table', async () => {
  const all = new Set(Array.from({ length: 2000 }, () => passwords.newCode().code));
  assert.equal(all.size, 2000); for (const code of all) assert.doesNotMatch(code, /[01OIL]/);
  const ada = await player(), row = db.prepare('SELECT s.* FROM player_secrets s JOIN player_accounts a ON a.id = s.playerId WHERE a.handle = ?').get(ada.id);
  assert.deepEqual(Object.keys(row), ['playerId', 'passHash', 'passSalt', 'passCost', 'codeHash']);
  assert.ok(!JSON.stringify(row).includes(ada.code));
});
