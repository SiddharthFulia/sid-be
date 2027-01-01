// Stands in for PM2: node fake-pm2.mjs <root of the made-up server> <the arguments of pm2>
// Its programs stand in <root>/pm2.json. As the real one it writes words before the list, and the
// list is full of things that must never leave the server.
import fs from 'node:fs';
import path from 'node:path';

const [root, command] = process.argv.slice(2);
const home = path.join(root, 'home/ubuntu');
const list = JSON.parse(fs.readFileSync(path.join(root, 'pm2.json'), 'utf8'));

if (command === 'jlist') {
  console.log('\n>>>> In-memory PM2 is out-of-date, do:\n>>>> $ pm2 update\n[PM2] words in brackets');
  console.log(JSON.stringify(list.map(({ name, pid, status, restarts, since, memory, cpu, revision, ...more }) => ({
    name, pid, monit: { memory, cpu },
    pm2_env: { status, restart_time: restarts, pm_uptime: since, env: { VAULT_PASSWORD: 'never-show-this' }, GROQ_API_KEY: 'never-show-this', ...(revision && { versioning: { type: 'git', revision } }), ...more },
  }))));
} else if (command === 'flush') {
  for (const f of fs.readdirSync(path.join(home, '.pm2/logs'))) if (list.some((p) => f.startsWith(`${p.name}-`))) fs.truncateSync(path.join(home, '.pm2/logs', f));
  console.log('[PM2] Logs flushed');
} else {
  console.error(`[PM2][ERROR] Command not found: ${command}`);
  process.exitCode = 1;
}
