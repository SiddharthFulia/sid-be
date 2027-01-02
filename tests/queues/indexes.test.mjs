// SQLite is asked in the same thread that answers the visitors, so every question of the queues has to find its rows by an
// index, however many there are. CHECK_SQL writes down each sentence that services/queues really says.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Database, person, sleep, stand, vault } from './stand.mjs';

const TABLES = 'messages|message_lines|order_keys|swarm_runs|editor_renders|editor_jobs|toolbox_jobs|ml_runs|enhanced_images|mesh_jobs|audio_jobs|lipsync_jobs|room_jobs|yt_jobs|sessions|jobs';
test('no sentence goes through a whole table, with 30,000 messages and as many of the others', async () => {
  const s = await stand('indexes', { consumer: false, env: { CHECK_SQL: '1', QUEUE_LOOK_MS: '1000' } });
  try {
    const now = Date.now(), many = (sql, n, row) => { const one = s.db.prepare(sql); s.db.transaction(() => { for (let i = 0; i < n; i++) one.run(...row(i)); })(); };
    s.db.pragma('foreign_keys = OFF');
    many("INSERT INTO messages (queue, key, state, attempt, most, queued_at, started_at, finished_at) VALUES (?, ?, ?, 1, 3, ?, ?, ?)", 30_000, (i) => { const st = i < 300 ? 'stopped' : i % 7 ? 'finished' : 'failed'; return [['mesh', 'audio', 'image'][i % 3], `made-up-${i}`, st, now - i, now - i, now - i]; });
    many("INSERT INTO swarm_runs (runId, workspaceId, chatId, userMessageId, status, published, input, createdAt, finishedAt) VALUES (?, 'w', 'c', 'm', ?, 1, '{}', ?, ?)", 10_000, (i) => [`run_${i}`, i % 9 ? 'done' : 'failed', now - i * 1000, now - i * 1000]);
    many("INSERT INTO order_keys (id, content, kind, ref, status, answer, at) VALUES (?, 'c', 'mesh', ?, 200, '{}', ?)", 30_000, (i) => [`key${i}`, `made-up-${i}`, now - i * 4000]);
    s.db.exec('ANALYZE');
    const who = { 'x-client-key': person(1), 'x-real-ip': '203.0.113.9' }, owner = (url) => s.call('GET', `/api/admin/queues${url}`, undefined, vault()).then((r) => assert.equal(r.code, 200, url + r.text));
    const id = (await s.call('POST', '/api/mesh/generate', { prompt: 'a boat', model: 'shap-e' }, who)).data.jobId;
    for (let i = 0; i < 2; i++) await s.call('POST', '/api/mesh/generate', { prompt: 'a boat', model: 'shap-e' }, { ...who, 'idempotency-key': 'the-same-key-twice' });
    for (const queue of ['', 'mesh', 'agents', 'export', 'media', 'tool', 'learning']) for (const state of ['', 'queued', 'failed']) for (const q of ['', 'run_1']) await owner(`/messages?queue=${queue}&state=${state}&q=${q}`);
    await owner('/lines'); for (const queue of ['mesh', 'agents']) await s.call('GET', `/api/orders/${queue}/${queue === 'mesh' ? id : 'run_5'}/log`, undefined, vault());
    const a = (await s.pc('POST', '/claim', { queue: 'mesh', jobId: id, worker: 'w' })).data; await s.pc('POST', '/mesh-progress', { jobId: id, attempt: a.attempt, message: 'on' }); await s.pc('POST', '/mesh-complete', { jobId: id, attempt: a.attempt, glbUrl: 'https://x.test/a.glb' });
    for (const queue of ['mesh', 'agents']) assert.equal((await s.call('POST', `/api/admin/queues/lines/${queue}/empty`, {}, vault())).code, 200);
    const lostOne = (await s.call('POST', '/api/mesh/generate', { prompt: 'a boat', model: 'shap-e' }, { 'x-client-key': person(2), 'x-real-ip': '203.0.113.10' })).data.jobId; await s.until('its message', () => s.broker.depth('mesh_queue') > 0); await s.pc('POST', '/claim', { queue: 'mesh', jobId: lostOne, worker: 'w' }); s.broker.empty();
    for (let i = 0, after = 0; i < 3; i++) after = (await s.pc('POST', '/register', { workerId: 'PC', role: 'local', worker: 'w', holds: [], after })).data.now;
    await sleep(17_000);                                    // one round of the look
    assert.equal(s.db.prepare('SELECT state FROM messages WHERE key = ?').pluck().get(lostOne), 'queued', 'its program does not have it any more');
    const said = fs.readFileSync(path.join(s.home, 'sql.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((q) => /^\s*(SELECT|UPDATE|DELETE|WITH)/i.test(q) && !/sqlite_master/.test(q));
    assert.ok(said.length > 40, `${said.length} sentences`);
    const db = new Database(path.join(s.home, 'data/sid.db'), { readonly: true }), slow = [];
    for (const q of said) {
      const names = Object.fromEntries([...q.matchAll(/[@:$](\w+)/g)].map((m) => [m[1], 1])), places = Array((q.match(/\?/g) ?? []).length).fill(1);
      for (const { detail } of db.prepare(`EXPLAIN QUERY PLAN ${q}`).all(...places, ...(Object.keys(names).length ? [names] : []))) if (new RegExp(`^SCAN (${TABLES}|m|t)\\b`).test(detail)) slow.push(`${detail} <- ${q.replace(/\s+/g, ' ').slice(0, 260)}`);
    }
    db.close(); assert.deepEqual(slow, []);
  } finally { await s.close(); }
}, { timeout: 120_000 });
