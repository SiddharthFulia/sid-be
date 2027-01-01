// A result so large that a thread writes it (settleLarge): what the others say in the meantime.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const { db } = await import('../../services/aiVideo/db.js');
const { looking, writing } = await import('../../services/database/threads.js');
const { createMeshJob, deleteMeshJob, finishMeshJob, getMeshBlob, updateMeshJob } = await import('../../services/aiVideo/meshStore.js');
const { claim, messageOf, put, settle, settleLarge } = await import('../../services/queues/messages.js');
const { Pieces } = await import('../../helpers/pieces.js');
after(async () => { await writing.end(); await looking.end(); });

function begun() {
  const { jobId } = createMeshJob({ prompt: 'a boat', model: 'shap-e' });
  put('mesh', jobId); return { jobId, attempt: claim('mesh', jobId, 'pc').attempt };
}
const file = (n) => { const all = new Pieces(); all.add(Buffer.alloc(1000, n)); return all.end(); };
const end = ({ jobId, attempt }, n) => settleLarge('mesh', jobId, attempt, () => finishMeshJob(jobId, file(n), { status: 'completed', bytes: 1000 }));
const inFile = async (jobId) => (await getMeshBlob(jobId))?.buffer[0] ?? null;
const row = (jobId) => db.prepare('SELECT status FROM mesh_jobs WHERE jobId = ?').pluck().get(jobId);

test('two results in the same moment: one counts, and its file is the one that stays', async () => {
  const job = begun(), [one, two] = await Promise.all([end(job, 1), end(job, 2)]);
  assert.deepEqual([one.taken, two.taken, two.there, await inFile(job.jobId)], [true, false, true, 1]);
  assert.equal(messageOf('mesh', job.jobId).state, 'finished');
  assert.deepEqual([(await end(job, 3)).taken, await inFile(job.jobId)], [false, 1]);
});

test('only the newest attempt may send one', async () => {
  const job = begun(); db.prepare("UPDATE messages SET until = 1 WHERE queue = 'mesh' AND key = ?").run(job.jobId);
  const again = claim('mesh', job.jobId, 'another'); assert.equal(again.attempt, job.attempt + 1);
  assert.deepEqual([(await end(job, 1)).taken, await inFile(job.jobId), row(job.jobId)], [false, null, 'processing']);
  assert.deepEqual([(await end({ ...job, attempt: again.attempt }, 2)).taken, await inFile(job.jobId)], [true, 2]);
});

test('stopped or deleted while the thread writes: it stays so', async () => {
  const stopped = begun(), a = settleLarge('mesh', stopped.jobId, stopped.attempt, () => {
    settle('mesh', stopped.jobId, { attempt: stopped.attempt, state: 'stopped' }, () => updateMeshJob(stopped.jobId, { status: 'cancelled' }));
    return finishMeshJob(stopped.jobId, file(1), { status: 'completed' });
  });
  assert.deepEqual([(await a).taken, row(stopped.jobId), await inFile(stopped.jobId), messageOf('mesh', stopped.jobId).state], [false, 'cancelled', null, 'stopped']);
  const gone = begun(), b = await settleLarge('mesh', gone.jobId, gone.attempt, () => { deleteMeshJob(gone.jobId); return finishMeshJob(gone.jobId, file(1), { status: 'completed' }); });
  assert.deepEqual([b.taken, b.there], [false, false]);
});
