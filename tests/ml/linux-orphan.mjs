// What becomes of a training whose server was killed, as Linux sees it. Only on the branch linux-check.
import fs from 'node:fs';
Object.assign(process.env, { ML_SERVER_RUN_MS: '8000', ML_SCORE_MS: '4000' });
const { browser, close, second, sleep, until } = await import('./stand.mjs');
const say = (...p) => fs.writeSync(1, `${p.join(' ')}\n`);
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch (err) { return err.code; } };
const look = (pid) => { const s = read(`/proc/${pid}/status`), of = (k) => s.match(new RegExp(`^${k}:\\s*(.*)$`, 'm'))?.[1] ?? '-', cpu = read(`/proc/${pid}/stat`).split(') ')[1]?.split(' '); return `state ${of('State')} ppid ${of('PPid')} threads ${of('Threads')} nice ${cpu?.[16]} cpu ${cpu ? Number(cpu[11]) + Number(cpu[12]) : '-'}`; };
say('me', process.pid, 'above me', look(process.ppid));
for (const [name, env, wait] of [['at once', {}, 0], ['at once, low priority', { ML_GIVES_WAY: 'yes' }, 0], ['after three seconds, low priority', { ML_GIVES_WAY: 'yes' }, 3000]]) {
  const other = await second({ env }), me = browser({ base: other.base }), { id } = await me.order({ model: 'test-bad', way: 'hang' });
  await until('it is in the middle of it', async () => (await me.run(id)).startedAt);
  const child = await other.child();
  await sleep(wait);
  say(`== killed ${name}:`, look(child));
  await other.kill();
  const t = performance.now();
  while (fs.existsSync(`/proc/${child}`) && performance.now() - t < 10_000) await sleep(50);
  say(fs.existsSync(`/proc/${child}`) ? `STILL THERE ${look(child)}` : `gone after ${Math.round(performance.now() - t)} ms`);
}
await close();
process.exit();
