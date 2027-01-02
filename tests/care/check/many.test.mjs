// A trash with 45 things, emptied as the page does it. The page sends no more than 40 things with their names, and the trash goes as a whole.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const UN = process.env.UN.replace(/\\/g, '/'), at = `file:///${UN}/tests`, PRESS = fileURLToPath(new URL('./press.mjs', import.meta.url));
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { BASH } = await import(`${at}/care/box.mjs`);
const { furnish } = await import(`${at}/care/furnished.mjs`);
for (const one of [false, true]) test(`45 things in the trash, and ${one ? 'one of them was read since' : 'nobody has used one'}`, () => {
  const b = furnish(), then = new Date(Date.now() - 90 * 86_400_000), at45 = (i) => `${b.home}/.care-trash/20261001T000000Z-many-${i}/a`;
  b.put('/proc/self/mountinfo', '22 1 8:1 / / rw,relatime - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n'); if (process.platform === 'win32') b.tool('find', 'exec /usr/bin/find "${@//%A@/%T@}"');
  for (let i = 1; i <= 45; i += 1) { b.put(at45(i), `${i}\n`); fs.utimesSync(b.at(at45(i)), then, then); }
  const plan = path.resolve(`${path.basename(b.root)}-plan.json`), out = path.resolve(`${path.basename(b.root)}-said.json`);
  fs.writeFileSync(plan, JSON.stringify({ touch: one ? [b.at(at45(7))] : [], orders: [{ kind: 'empty-trash' }] }));
  const r = spawnSync(process.execPath, ['--max-old-space-size=300', PRESS, UN, out, plan], { cwd: b.at(b.app), env: { ...process.env, ...b.env, CARE_BASH: BASH, ROOMS: 'off', VAULT_PASSWORD: 'care', VAULT_JWT_SECRET: 'x' }, encoding: 'utf8', timeout: 900_000 });
  assert.ok(fs.existsSync(out), `${r.stdout.slice(-400)} ${r.stderr.slice(-900)}`);
  const said = JSON.parse(fs.readFileSync(out, 'utf8')), left = Array.from({ length: 45 }, (_, i) => i + 1).filter((i) => b.there(at45(i)));
  console.log('on show:', said.home.trash.length, '| the end:', said.done[0].refused ?? said.done[0].last.end, said.done[0].last?.say, '| left:', left);
  assert.equal(said.home.trash.length, 45); assert.deepEqual(left, one ? [7] : []);
});
