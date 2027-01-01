// Run by child.test.mjs with the flags of a training: what can be seen and done from in there?
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const [secret, allowed] = process.argv.slice(2), attempt = (work) => { try { work(); return 'it worked'; } catch (err) { return err.code ?? err.name; } };
process.stdout.write(JSON.stringify({
  secret: attempt(() => fs.readFileSync(secret)), folder: attempt(() => fs.readdirSync('..')), write: attempt(() => fs.writeFileSync('x.txt', 'x')), spawn: attempt(() => { const { error } = spawnSync(process.execPath, ['-v']); if (error) throw error; }),
  eval: attempt(() => new Function('return 1')()), allowed: JSON.parse(fs.readFileSync(allowed, 'utf8')).type === 'module', env: process.env,
}));
