// The hashes as they really are, and what they cost. That a login takes one of them,
// whoever asks, is in accounts.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.REAL_HASHES = 'yes';
const { PASS, close, db, player, visitor } = await import('./stand.mjs');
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

test('codes: no two alike, letters that can\'t be mixed up, and only a hash in the table', async () => {
  const all = new Set(Array.from({ length: 2000 }, () => passwords.newCode().code));
  assert.equal(all.size, 2000); for (const code of all) assert.doesNotMatch(code, /[01OIL]/);
  const ada = await player(), row = db.prepare('SELECT s.* FROM player_secrets s JOIN player_accounts a ON a.id = s.playerId WHERE a.handle = ?').get(ada.id);
  assert.deepEqual(Object.keys(row), ['playerId', 'passHash', 'passSalt', 'passCost', 'codeHash']);
  assert.ok(!JSON.stringify(row).includes(ada.code));
});

test('the hashes don\'t take the threads that read files for the others: a thread of their own, two at once, as from crypto.scrypt()', async () => {
  const { sides } = await import('../../helpers/side.js'), crypto = await import('node:crypto');
  const names = Array.from({ length: 4 }, (_, i) => `${PASS} ${i} ä`), ways = names.map((_, i) => ({ ...visitor, ip: `198.51.100.${i}` }));
  const all = names.map((p, i) => passwords.hashPassword(p, ways[i]));
  await new Promise((r) => { setImmediate(r); });
  assert.equal(sides().filter((s) => s.module.endsWith('player/hash.js')).length, 2);
  for (const [i, { passHash, passSalt }] of (await Promise.all(all)).entries()) assert.deepEqual(passHash, crypto.scryptSync(names[i].normalize('NFC'), passSalt, 32, { N: 32768, r: 8, p: 3, maxmem: 2 ** 28 }));
});
