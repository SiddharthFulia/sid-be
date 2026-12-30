import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SHARED, hashes } from '../../scripts/share-rooms.mjs';

test('shared.json fits the files, so the website can tell that its copy is the same', () => {
  const kept = JSON.parse(fs.readFileSync(path.join(SHARED, 'shared.json'), 'utf8'));
  assert.deepEqual(kept, hashes(SHARED), 'run: node scripts/share-rooms.mjs <folder of the website>');
});

test('the rules need nothing but each other and chess.js, no clock and no chance of their own', () => {
  for (const file of Object.keys(hashes(SHARED))) {
    const text = fs.readFileSync(path.join(SHARED, file), 'utf8').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
    for (const [, from] of text.matchAll(/from\s+['"]([^'"]+)['"]/g)) assert.ok(from.startsWith('.') || from === 'chess.js', `${file} imports ${from}`);
    if (!file.startsWith('games/') && !file.startsWith('engines/')) continue;
    // The searches of the computer players stop at a time; what they choose is judged by the rules like any move.
    const world = file.startsWith('engines/') ? text.replaceAll('performance.now()', '') : text.replaceAll('performance.now() + THINK_MS', '');
    assert.doesNotMatch(world, /\b(Date|performance|document|window|process)\b\s*[.(]/, `${file} asks the world outside`);
    if (file.startsWith('games/')) assert.doesNotMatch(text, /Math\.(random|sin|cos|tan|atan2?|hypot|pow|exp|log)\b/, `${file}: math.js has one with the same bits everywhere`);
  }
});
