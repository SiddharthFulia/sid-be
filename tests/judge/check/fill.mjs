// Puts results into the file of the line until it has so many MB, as if visitors had pressed all that time. It runs in the folder of a stack.
import * as store from '../../../services/judge/store.js';

const [mb, each, ageMs] = process.argv.slice(2).map(Number), many = Math.ceil((mb * 1024) / each), from = Date.now() - ageMs;
const result = { kind: 'program', slug: null, lang: 'js', version: '24', verdict: 'unknown', passed: 0, total: 1, tests: [{ name: 'Input 1', group: 'own', status: 'unknown', ms: 1, output: '0'.repeat(each * 1024) }], stopped: false };
for (let i = 0; i < many; i++) {
  const id = store.newId(), at = from + i;
  store.add({ id, owner: `k:filled${i % 50}`, ip: 'filled', kind: 'program', lang: 'js', version: '24', same: `filled${i}`, guess: 100, queuedAt: at }, { kind: 'program', code: '', tests: [] });
  // Over at once. Should the judge take one in between, it is a program without tests.
  store.endWaiting(id, 'done', null, result, at);
  store.setCounted(id);
  store.setTold(id);
}
store.closeTables();
