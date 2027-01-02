// The server dies while people work: in the middle of a training, with others in the line, and in the middle of saving
// and deleting. What was promised goes on, and nothing half done can be reached or stays.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const { browser, bytes, close, second, sleep, until } = await import('./stand.mjs');
after(close);

const count = "const n = (d, sql) => d.prepare(sql).pluck().get(); const own = tables().own;";

test('killed in the middle of a run: it begins once more from its place, the others keep theirs, and a stream goes on without a gap', async () => {
  let server = await second(); const { folder } = server;
  const ada = browser({ base: server.base }), ben = browser({ base: server.base }), cat = browser({ base: server.base });
  const long = await ada.slow({ steps: 40, ms: 30 }), two = await ben.slow({ steps: 2 }), three = await cat.slow({ steps: 2 });
  const ears = ada.listen(long.id); await ada.runs(long.id); await until('a few events', () => ears.of('progress').length >= 2);
  await server.kill(); await ears.done.catch(() => {});
  const last = ears.events.findLast((e) => e.seq).seq;
  server = await second({ folder }); for (const me of [ada, ben, cat]) me.base = server.base;
  const rest = ada.listen(long.id, last), [a, b, c] = [await ada.ends(long.id), await ben.ends(two.id), await cat.ends(three.id)];
  await rest.done;
  assert.deepEqual([a, b, c].map((r) => r.status), ['done', 'done', 'done']);
  assert.ok(a.finishedAt <= b.startedAt && b.finishedAt <= c.startedAt, 'the order changed');
  const all = [...ears.events, ...rest.events].filter((e) => e.seq);
  assert.deepEqual(all.map((e) => e.seq), all.map((_, i) => i + 1));
  assert.deepEqual([rest.of('queued').map((e) => e.why), rest.of('started').map((e) => [e.attempt, e.goesOn])], [['restart'], [[2, false]]]);
  // The curves are those of the second time alone.
  assert.deepEqual([a.curves.loss.length, a.curves.step[0]], [40, 1]);
  await server.stop();
});

test('killed twice in the same run: it ends with a sentence, and the next one has its turn', async () => {
  let server = await second(); const { folder } = server, me = browser({ base: server.base }), you = browser({ base: server.base });
  const { id } = await me.slow({ steps: 1e6, ms: 1 }), next = await you.slow({ steps: 1 });
  for (let i = 0; i < 2; i++) { await me.runs(id); await server.kill(); server = await second({ folder }); me.base = server.base; you.base = server.base; }
  const run = await me.ends(id);
  assert.deepEqual([run.status, run.code], ['failed', 'INTERRUPTED']);
  assert.match(run.error, /start it again/);
  assert.equal((await you.ends(next.id)).status, 'done');
  // An orderly end is no fault of the run: with the next start it just begins again.
  await server.stop();
});

test('killed again and again while people save and delete: whatever is answered is true, and nothing half done stays', async () => {
  let server = await second(); const { folder } = server, X = Float64Array.from({ length: 30_000 }, (_, i) => i + 0.5), columns = [{ name: 'a', kind: 'number' }, { name: 'b', kind: 'number' }, { name: 'c', kind: 'number' }];
  const body = bytes({ columns, name: 'x' }, X), saved = new Set(), deleted = new Set(), people = Array.from({ length: 6 }, () => ({ me: browser(), ids: [] }));
  for (let round = 0; round < 4; round++) {
    let dead = false; const before = deleted.size;
    const work = people.map(async (p) => {
      p.me.base = server.base;
      while (!dead) {
        try {
          const a = await p.me.post('/datasets', body);
          if (a.http === 201) { saved.add(a.data.dataset.id); p.ids.push(a.data.dataset.id); }
          if (p.ids.length > 2) { const id = p.ids.shift(); saved.delete(id); const d = await p.me.del(`/datasets/${id}`); if (d.http === 200 || d.http === 404) deleted.add(id); }
        } catch { /* the server is gone */ }
      }
    });
    await until('people save and delete', () => deleted.size >= before + 2, 30_000); await sleep(round * 25);   // on a full computer too, and each time in another moment
    await server.kill(); dead = true; await Promise.all(work);
    server = await second({ folder });
    // What is in the lists has its numbers, and what was answered is there or gone as it was said.
    for (const p of people) {
      p.me.base = server.base;
      const list = (await p.me.get('/datasets?limit=50')).data.items.map((d) => d.id);
      for (const id of list) { assert.equal((await p.me.get(`/datasets/${id}/rows`)).buf.length, body.length); assert.ok(!deleted.has(id), 'deleted, and there again'); }
      for (const id of p.ids) assert.ok(list.includes(id), 'saved, and not there');
      p.ids = list;
    }
  }
  assert.ok(deleted.size > 5, `${deleted.size} deleted`);
  // Ten minutes later, when nothing can be in the making any more: both files say the same.
  await server.in("db.prepare('UPDATE ml_gone SET due = 0').run()");
  await server.stop(); server = await second({ folder });
  const left = await until('both files agree', async () => { const n = await server.in(`${count} return { lines: n(db, 'SELECT COUNT(*) FROM ml_datasets'), numbers: n(own, 'SELECT COUNT(*) FROM rows'), gone: n(db, 'SELECT COUNT(*) FROM ml_gone'), both: [n(db, 'PRAGMA integrity_check'), n(own, 'PRAGMA integrity_check')] }`); return n.gone === 0 && n; });
  assert.deepEqual([left.numbers, left.both], [left.lines, ['ok', 'ok']]);
  await server.stop();
});

test('a new version without a good copy of the database is off, and as soon as there is one it takes up what was at work', async () => {
  let server = await second(); const { folder } = server, me = browser({ base: server.base }), you = browser({ base: server.base });
  const long = await me.slow({ steps: 40, ms: 30 }), next = await you.slow({ steps: 2 });
  await me.runs(long.id); await server.kill();
  // The table as it was before this version.
  const db = new Database(path.join(folder, 'data/sid.db')); db.exec('ALTER TABLE ml_runs DROP COLUMN auto; ALTER TABLE ml_runs DROP COLUMN moves; ALTER TABLE ml_runs DROP COLUMN starts'); db.close();
  server = await second({ folder, env: { COPIES: 'on' } }); me.base = server.base; you.base = server.base;
  assert.deepEqual([(await me.get('/status')).data.server.on, (await me.get(`/runs/${long.id}`)).code], [false, 'NOT_AVAILABLE']);
  // The copy that is made a minute after the start.
  const copies = path.join(folder, 'data/copies'), name = `sid-${new Date().toISOString().replace(/[:.]/g, '-')}-start`;
  fs.mkdirSync(copies); fs.writeFileSync(path.join(copies, `${name}.db`), 'x'); fs.writeFileSync(path.join(copies, 'notes'), JSON.stringify({ name, bytes: 1, writeMs: 1, checkMs: 1 }));
  const [a, b] = [await me.ends(long.id), await you.ends(next.id)], ears = me.listen(long.id); await ears.done;
  assert.deepEqual([a.status, b.status, ears.of('queued').map((e) => e.why), ears.of('started').length], ['done', 'done', ['new', 'restart'], 2]);
  assert.ok(a.finishedAt <= b.startedAt, 'the order changed');
  await server.stop();
});

test('a run that was told to stop does not begin anew when the server ends in these seconds', async () => {
  for (const how of ['kill', 'stop']) {
    let server = await second(); const { folder } = server, me = browser({ base: server.base }), { id } = await me.order({ model: 'test-bad', way: 'hang' });
    await until('it works', () => server.in('return lanes.server.jobs[0]?.written > 0'));
    assert.equal((await me.post(`/runs/${id}/stop`)).data.run.stopping, true);
    await server[how]();
    server = await second({ folder }); me.base = server.base;
    const run = await me.ends(id, 2000), ears = me.listen(id); await ears.done;
    assert.deepEqual([run.status, run.stopping, ears.of('started').length, ears.events.at(-1).type], ['stopped', false, 1, 'run.stopped'], how);
    await server.stop();
  }
});
