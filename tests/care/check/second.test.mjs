// The server counts in whole seconds. Something was written in second X and nobody can say when it was last used: a page
// that looked in the same second may not delete it, one that looked a second later may.
import fs from 'node:fs';
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { MB } = await import(`${at}/care/box.mjs`);
const { furnish } = await import(`${at}/care/furnished.mjs`);
const NEW = '/usr/share/ollama/.ollama/models/blobs/sha256-2';
for (const [later, goes] of [[0, false], [1, true]]) test(`written in second X, the page looked in second X + ${later}: it ${goes ? 'goes' : 'stays'}`, async () => {
  const b = furnish(); b.put('/proc/self/mountinfo', '22 1 8:1 / / rw,noatime - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n');
  const x = Math.floor(Date.now() / 1000) - 600, old = new Date((x - 90 * 86400) * 1000);
  const age = () => { for (const p of ['/usr/share/ollama/.ollama/models/blobs/sha256-1', `${b.home}/.ollama/history`]) fs.utimesSync(b.at(p), old, old); fs.utimesSync(b.at(NEW), new Date(x * 1000 + 400), new Date(x * 1000 + 400)); };
  // Windows takes a listed file for a read one.
  b.tool('find', 'exec /usr/bin/find "${@//%A@/%T@}"'); b.put(NEW, MB); age();
  const job = await b.job('clean', `ollama:look:${x + later}:unknown`); console.log(`X + ${later}:`, job.end, job.lines.at(-2).say);
  assert.equal(!b.there(NEW), goes, JSON.stringify(job.lines));
});
