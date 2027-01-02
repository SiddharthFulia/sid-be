// N2: an answer of the agents is stopped between its last word and its end. Whoever was told that it is stopped finds it stopped.
// That moment is a few milliseconds long. Here it is stretched to 1.5 s and leaves a mark, or only luck would hit it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { person, sleep, stand, vault } from './stand.mjs';

const SLOW = { file: 'services/swarm/executor.js', from: 'logger.info(`[swarm] ${runId} done in', to: 'console.log(`last word of ${runId}`); await new Promise((r) => { setTimeout(r, 1500); }); logger.info(`[swarm] ${runId} done in' };
process.env.CHECK_BREAK = JSON.stringify([SLOW, ...JSON.parse(process.env.CHECK_BREAK ?? '[]')]);
for (const who of ['the owner', 'the visitor']) test(`N2 ${who} stops an answer in its last moment`, async () => {
  const s = await stand('stopend'), run = (id) => s.db.prepare('SELECT * FROM swarm_runs WHERE runId = ?').get(id);
  const one = async (n, after) => {
    const head = { 'x-workspace-key': person(700 + n), 'x-real-ip': `198.51.100.${n}` }, r = await s.call('POST', '/api/swarm/messages', { text: 'slow please' }, head), id = r.data.run.runId;
    if (after === null) await s.until('it begins', () => run(id).status === 'running'); else { await s.until('its last word', () => s.consumer.log.includes(`last word of ${id}`), 40_000); await sleep(after); }
    const item = async () => (await s.call('GET', `/api/admin/queues/messages?queue=agents&q=${id}`, undefined, vault())).data.items[0];
    const a = who === 'the owner' ? await s.call('POST', `/api/admin/queues/messages/${(await item()).id}/out`, {}, vault()) : await s.call('POST', `/api/swarm/runs/${id}/stop`, {}, head), asked = run(id).stopRequested;
    await s.until('its end', () => !['queued', 'running'].includes(run(id).status), 40_000); await sleep(150);
    return { pressed: after === null ? 'at the beginning' : `${after} ms after its last word`, code: a.code, asked, end: run(id).status, ownerSees: (await item()).state, answers: s.db.prepare("SELECT count(*) n FROM chat_messages WHERE runId = ? AND role = 'assistant'").get(id).n };
  };
  try {
    const all = await Promise.all([null, 0, 300, 600, 900].map((after, i) => one(i + 1, after))); for (const x of all) console.log(`   ${JSON.stringify(x)}`);
    assert.ok(all.every((x) => x.code === 200 && x.asked), 'each press came in time'); assert.deepEqual(all.map((x) => x.end), Array(5).fill('stopped')); assert.ok(all.every((x) => x.ownerSees === 'stopped' && x.answers <= 1));
  } finally { await s.close(); }
}, { timeout: 120_000 });
