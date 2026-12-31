// The lines a job writes while it works.

import '../ownFolder.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { db } = await import('../../services/aiVideo/db.js');
const { appendLog, listLogs, listLogsByRender, tagJobsToRender } = await import('../../services/aiVideo/logStore.js');

test('lines of joined films that were kept under "14.0" are found beside the new ones', () => {
  const add = db.prepare("INSERT INTO job_logs (jobId, lane, ts, msg) VALUES (?, 'combine', ?, ?)");
  add.run(14, 1000, 'first'); add.run(14, 1500, 'second'); add.run('14', 2000, 'third'); add.run(14, 3000, 'fourth'); add.run(140, 2500, 'of another film');
  assert.deepEqual(db.prepare('SELECT DISTINCT jobId FROM job_logs ORDER BY jobId').pluck().all(), ['14', '14.0', '140.0']);
  for (const jobId of [14, '14']) {
    const said = (more) => listLogs({ jobId, lane: 'combine', ...more }).map((l) => l.msg);
    assert.deepEqual([said({}), said({ limit: 2 }), said({ sinceTs: 1 }), said({ sinceTs: 1, limit: 3 }), said({ sinceTs: 1500 })], [['first', 'second', 'third', 'fourth'], ['third', 'fourth'], ['first', 'second', 'third', 'fourth'], ['first', 'second', 'third'], ['third', 'fourth']]);
  }
});

test('the number of a film is kept as it is written, and its lines find their render', () => {
  tagJobsToRender('cr_1', ['15']); appendLog(15, 'combine', 'joined'); appendLog('vid_1', 'video', 'a shot', 'cr_1');
  assert.equal(db.prepare("SELECT jobId FROM job_logs WHERE msg = 'joined'").pluck().get(), '15');
  assert.deepEqual(listLogsByRender({ renderId: 'cr_1' }).map((l) => l.msg).sort(), ['a shot', 'joined']);
  assert.deepEqual(listLogs({ jobId: 'vid_1', lane: 'video' }).map((l) => l.msg), ['a shot']);
});
