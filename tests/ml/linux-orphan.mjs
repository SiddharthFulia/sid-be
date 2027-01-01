// What becomes of a training whose server was killed, as Linux sees it. Only on the branch linux-check.
import fs from 'node:fs';
Object.assign(process.env, { ML_SERVER_RUN_MS: '8000', ML_SCORE_MS: '4000' });
const { browser, close, second, sleep, until } = await import('./stand.mjs');
const say = (...p) => fs.writeSync(1, `${p.join(' ')}\n`);
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch (err) { return err.code; } };
const look = (pid) => { const s = read(`/proc/${pid}/status`), of = (k) => s.match(new RegExp(`^${k}:\\s*(.*)$`, 'm'))?.[1] ?? '-', cpu = read(`/proc/${pid}/stat`).split(') ')[1]?.split(' '); return `state ${of('State')} ppid ${of('PPid')} threads ${of('Threads')} nice ${cpu?.[16]} cpu ${cpu ? Number(cpu[11]) + Number(cpu[12]) : '-'}`; };
say('me', process.pid, 'above me', look(process.ppid));
const other = await second(), me = browser({ base: other.base }), { id } = await me.order({ model: 'test-bad', way: 'hang' });
await until('it is in the middle of it', async () => (await me.run(id)).startedAt);
const child = await other.child();
say('child', child, look(child), '|', read(`/proc/${child}/cmdline`).replaceAll('\0', ' ').slice(0, 300));
await other.kill();
for (let i = 0; i < 12; i++) {
  const now = look(child), up = now.match(/ppid (\d+)/)?.[1];
  say(i, now, '| parent', up ? read(`/proc/${up}/comm`).trim() : '-');
  if (!fs.existsSync(`/proc/${child}`)) break;
  await sleep(1000);
}
await close();
process.exit();
