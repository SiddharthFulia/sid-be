// Memory of the API: quiet, with every thread awake and 200 MB of uploads on top, and after the threads have ended.
//
//   node tests/load/memory.mjs <root of the server> <folder with data, see full.mjs>
import path from 'node:path';
import { start, stop, ask } from './standstill.mjs';
const s = await start({ root: path.resolve(process.argv[2] ?? '.'), data: path.resolve(process.argv[3]) });
const mb = (n) => Math.round(n / 1048576);
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), vault = { authorization: `Bearer ${s.vault}` };
const show = async (name) => { const m = await s.tell({ do: 'memory' }, 'memory'); console.log(`${name}: ${mb(m.rss)} MB, at most ${mb(m.peak)} (heap ${mb(m.heapTotal)}/${mb(m.heapUsed)}, outside ${mb(m.external)}) ${m.sides.map((t) => `${t.module.split('/').slice(-2).join('/')} ${t.heap ? `${mb(t.heap.total_heap_size)}/${mb(t.heap.used_heap_size)}+${mb(t.heap.external_memory ?? 0)}` : ''}`).join(', ')}`); };
const step = async (name, ...asks) => { const got = await Promise.all(asks.map((a) => ask(s, a).catch((err) => ({ status: err.code })))); await wait(500); await show(`${name} (${got.map((g) => g.status).join()})`); };
await wait(1000); await show('quiet');
const pendulum = { L1: 1, L2: 1, m1: 1, m2: 1, g: 9.81 };
await step('physics', { method: 'POST', path: '/api/physics/pendulum/phase', json: { params: pendulum, initials: [{ t1: 1, t2: 1, w1: 0, w2: 0 }] } });
await step('database, visitors', { method: 'GET', path: '/api/rooms/matches/search' }, { method: 'GET', path: '/api/health' });
await step('database, owner', { method: 'GET', path: '/api/admin/db/tables?refresh=1', headers: vault }, { method: 'GET', path: '/api/admin/api-usage', headers: vault });
await step('cities', { method: 'GET', path: '/api/city-graphs/places?q=park&limit=50' });
await step('the largest city', { method: 'GET', path: '/api/city-graphs/bangalore' });
const song = { method: 'POST', path: '/api/audio', json: { kind: 'stt', model: 'whisper-large-v3', audioDataUrl: `data:audio/mpeg;base64,${Buffer.alloc(30e6, 7).toString('base64')}` } };
await step('a body of 40 MB', song);
// More than 200 MB at once is refused (services/limits/atOnce.js), so this is the most there can be.
for (const time of ['', ', again', ', a third time']) await step(`five times 40 MB at once${time}`, song, song, song, song, song);
for (const t of [35, 65, 125, 200]) { await wait(t === 35 ? 35_000 : t === 200 ? 75_000 : t === 65 ? 30_000 : 60_000); await show(`${t} s later`); }
await stop(s); process.exit();
