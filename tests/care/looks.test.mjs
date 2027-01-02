// Without administrator rights each try to get them is a line in the log of the logins. The page is open for hours and
// asks again and again, so its looks must not cost one try each.
process.env.VAULT_PASSWORD = 'the password';
process.env.VAULT_JWT_SECRET = 'for the tests';
process.env.ROOMS = 'off';
process.env.PATIENT_ANSWER_MS = '600000';
await import('../ownFolder.mjs');
const { default: test, after } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { default: fs } = await import('node:fs');
const { default: express } = await import('express');
const { BASH } = await import('./box.mjs');
const { furnish } = await import('./furnished.mjs');

const b = furnish({ sudo: false });
b.git();
b.tool('sudo', `echo "$*" >> "${b.R}/tries"\necho "sudo: a password is required" >&2; exit 1`);
const site = await b.api(), own = process.cwd();
fs.rmSync(b.at(`${b.app}/data/sid.db`), { force: true });      // the made-up one is none
process.chdir(b.at(b.app));
Object.assign(process.env, b.env, { CARE_BASH: BASH });
const { default: admin } = await import('../../routes/admin/index.js');
const { signVaultToken } = await import('../../services/auth/vault.js');
const server = express().use('/api', admin).listen(0, '127.0.0.1');
await new Promise((r) => { server.once('listening', r); });
after(() => { site.close(); server.close(); server.closeAllConnections(); process.chdir(own); });

const tries = () => { try { return fs.readFileSync(b.at('/tries'), 'utf8').split('\n').filter(Boolean); } catch { return []; } };
const look = async () => { const r = await fetch(`http://127.0.0.1:${server.address().port}/api/admin/care`, { headers: { authorization: `Bearer ${signVaultToken()}` } }); return { ...(await r.json()), status: r.status }; };

test('twenty looks at a server without administrator rights try for them three times, not twenty', async () => {
  const first = await look();
  assert.equal(first.status, 200, JSON.stringify(first));
  assert.equal(first.data.root, false);
  for (let i = 1; i < 20; i += 1) assert.equal((await look()).status, 200);      // eslint-disable-line no-await-in-loop
  for (let i = 0; i < 300 && (await look()).data.advice.looking; i += 1) await new Promise((r) => { setTimeout(r, 1000); });      // eslint-disable-line no-await-in-loop
  assert.deepEqual(tries(), ['-n true', '-n true', '-n true'], 'one for what can be cleaned, one for what the site can not see, and one for what nobody uses');
});
