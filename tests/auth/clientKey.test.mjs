import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { ownerHash } from '../../services/auth/clientKey.js';

const key = 'a1'.repeat(24);

test('downloads made before today still belong to their browser', () => {
  assert.equal(ownerHash('ytdl', key), crypto.createHash('sha256').update(`ytdl:${key}`).digest('hex'));
});

test('the same key is somebody else in another part', () => assert.notEqual(ownerHash('chess', key), ownerHash('ytdl', key)));

test('what is no key has no owner', () => {
  for (const no of [undefined, null, '', 'x'.repeat(23), 'x'.repeat(101), `${key} `, `${key}\n`, `${key}, ${key}`, [key], { length: 48 }]) assert.equal(ownerHash('chess', no), null);
});
