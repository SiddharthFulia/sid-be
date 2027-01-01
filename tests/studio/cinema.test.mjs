// A planned film: whoever has the link looks at it, and only the browser that planned
// it and the owner change it, start it and stop it. What nobody is written down for
// goes on as before, so that no film stops while an older page is still open somewhere.

import { ask, get, vault, worker } from './stand.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

const { db } = await import('../../services/aiVideo/db.js');
const { createCinemaProject, deleteCinemaProject, getCinemaProject } = await import('../../services/aiVideo/cinemaStore.js');
const { getCinemaRender, updateCinemaRender } = await import('../../services/aiVideo/cinemaRenderStore.js');
const { createInflightJob, getInflightJob, setInflightVault } = await import('../../services/aiVideo/storage.js');
const { messageOf, put } = await import('../../services/queues/messages.js');
const { getLocalVideo } = await import('../../services/aiVideo/videoStore.js');
const { noteMaker, makerOf } = await import('../../services/auth/madeBy.js');
const { filmId } = await import('../../services/ffmpeg/filmId.js');
const { createCombine } = await import('../../services/ffmpeg/combineStore.js');

let people = 0;
const browser = () => ({ 'x-client-key': String(people += 1).padStart(48, 'c') });
const NO = 'This film was planned in another browser, and only that browser can change it.';
/** A plan as POST /cinema leaves it. The plan itself is written by a language model, which this test doesn't ask. */
const planned = (who, more = {}) => {
  const plan = createCinemaProject({ masterPrompt: 'a walk home', shotPrompts: ['a street', 'a door'], shotCount: 2, ...more });
  if (who) noteMaker({ headers: who }, 'cinema', plan.projectId);
  return plan.projectId;
};
const CHANGES = (plan, render) => [
  ['PATCH', `/cinema/${plan}`, { shotPrompts: ['another street', 'a door'] }],
  ['POST', `/cinema/${plan}/render`, { provider: 'local' }],
  ['PATCH', `/cinema/render/${render}`, { status: 'rendering', shotJobIds: ['vid_1', null] }],
];

test('a stranger with the link sees the plan, the render and the finished film, and changes nothing', async () => {
  const [ann, bob] = [browser(), browser()]; const plan = planned(ann);
  const { data: { renderId } } = await ask('POST', `/cinema/${plan}/render`, ann, {});
  const film = createCombine({ sources: [], title: 'Home' }); updateCinemaRender(renderId, { combineJobId: film.id });
  const before = [getCinemaProject(plan), getCinemaRender(renderId)];

  for (const who of [bob, {}, { 'x-client-key': 'short' }]) {
    const seen = await get(`/cinema/status/${plan}`, who), render = await get(`/cinema/render/${renderId}`, who);
    assert.deepEqual([seen.masterPrompt, seen.mine, render.mine, render.project.masterPrompt, render.combineJobId], ['a walk home', false, false, 'a walk home', filmId(film.id)]);
    assert.equal((await get(`/cinema/renders?projectId=${plan}`, who)).total, 1);
    for (const [method, url, body] of [...CHANGES(plan, renderId), ['POST', `/cinema/render/${renderId}/resume`], ['POST', `/cinema/render/${renderId}/cancel`]]) {
      const no = await ask(method, url, who, body); assert.deepEqual([no.http, no.code, no.message, no.data], [403, 'NOT_YOURS', NO, null], url);
    }
  }
  // A login that has run out: the page asks for the password again.
  assert.deepEqual([(await ask('PATCH', `/cinema/${plan}`, { ...bob, authorization: 'Bearer old' }, {})).code], ['VAULT_REQUIRED']);
  assert.deepEqual([getCinemaProject(plan), getCinemaRender(renderId)], before);
  assert.ok(!JSON.stringify(await get(`/cinema/status/${plan}`)).includes(makerOf('cinema', plan)));
});

test('the browser that planned it and the owner do all of it', async () => {
  const ann = browser(); const plan = planned(ann);
  const { data: { renderId } } = await ask('POST', `/cinema/${plan}/render`, ann, {});
  for (const who of [ann, vault]) {
    for (const [method, url, body] of CHANGES(plan, renderId)) assert.equal((await ask(method, url, who, body)).http, 200, url);
    assert.deepEqual([(await get(`/cinema/status/${plan}`, who)).mine, (await get(`/cinema/render/${renderId}`, who)).mine], [true, true]);
    assert.equal((await ask('POST', `/cinema/render/${renderId}/resume`, who)).http, 400);   // no shot is done yet
    assert.deepEqual((await ask('POST', `/cinema/render/${renderId}/cancel`, who)).data.renderId, renderId);
    assert.equal(getCinemaRender(renderId).status, 'cancelled');
  }
  assert.equal((await ask('PATCH', `/cinema/${plan}`, ann, { lockedSeed: 7 })).data.mine, true);
});

test('what nobody is written down for works as before, but for stopping it, which stays with the owner', async () => {
  const plan = planned(null);
  for (const who of [{}, browser()]) {
    const { data: { renderId } } = await ask('POST', `/cinema/${plan}/render`, who, {});
    for (const [method, url, body] of CHANGES(plan, renderId)) assert.equal((await ask(method, url, who, body)).http, 200, url);
    assert.equal((await get(`/cinema/status/${plan}`, who)).mine, true);
    assert.equal((await ask('POST', `/cinema/render/${renderId}/cancel`, who)).code, 'VAULT_REQUIRED');
  }
});

test('a plan of the vault is not there for anybody else, whoever made it', async () => {
  const ann = browser(); const plan = planned(ann, { vault: 1 });
  for (const [method, url, body] of CHANGES(plan, 'none')) assert.equal((await ask(method, url, ann, body)).http, 404, url);
});

test('a browser that stops its film takes no shot of anybody out of the queue, the owner does', async () => {
  const ann = browser(); const plan = planned(ann);
  const { data: { renderId } } = await ask('POST', `/cinema/${plan}/render`, ann, {});
  const { videoId } = await createInflightJob({ prompt: 'of somebody else', provider: 'local', status: 'queued' });
  await ask('PATCH', `/cinema/render/${renderId}`, ann, { shotJobIds: [videoId, null] });
  assert.deepEqual((await ask('POST', `/cinema/render/${renderId}/cancel`, ann)).data.cancelledShotJobs, []);
  assert.equal((await getInflightJob(videoId)).status, 'queued');
  assert.deepEqual((await ask('POST', `/cinema/render/${renderId}/cancel`, vault)).data.cancelledShotJobs, [videoId]);
  assert.equal(await getInflightJob(videoId), null);
});
test('the shot the PC is at when its film is stopped is not lost: it comes to the finished videos', async () => {
  const plan = planned(null), { data: { renderId } } = await ask('POST', `/cinema/${plan}/render`, {}, {});
  const { videoId } = await createInflightJob({ prompt: 'a boat', provider: 'local', status: 'processing' });
  await ask('PATCH', `/cinema/render/${renderId}`, vault, { shotJobIds: [videoId] });
  assert.deepEqual((await ask('POST', `/cinema/render/${renderId}/cancel`, vault)).data.cancelledShotJobs, []);
  const r = await ask('POST', '/gpu-worker/job-complete', worker, { jobId: videoId, videoUrl: 'https://res.cloudinary.com/test/boat.mp4', caption: 'A boat' });
  assert.equal(r.http, 200, r.message); assert.notEqual(r.data.taken, false); assert.equal(getLocalVideo(videoId)?.videoUrl, 'https://res.cloudinary.com/test/boat.mp4');
});

test('a shot that the owner takes out of the line, by itself or with all of them, ends its film in plain words', async () => {
  for (const whole of [false, true]) {
    const plan = planned(null), { data: { renderId } } = await ask('POST', `/cinema/${plan}/render`, {}, {}), { videoId } = await createInflightJob({ prompt: 'a boat', provider: 'local', status: 'queued' });
    await ask('PATCH', `/cinema/render/${renderId}`, vault, { shotJobIds: [videoId] });
    if (whole) assert.ok((await ask('POST', '/admin/queues/lines/video/empty', vault)).data.out >= 1);
    else { put('video', videoId, { jobId: videoId }); assert.equal((await ask('POST', `/admin/queues/messages/${messageOf('video', videoId).id}/out`, vault)).http, 200); }
    await new Promise((r) => { setTimeout(r, 100); });
    assert.equal((await getInflightJob(videoId)).status, 'failed'); const film = getCinemaRender(renderId); assert.equal(film.status, 'failed'); assert.match(film.error, /Shot 1 failed: The owner of this site took this out/);
  }
});
test('a video of the vault doesn\'t get into a visitor\'s film by its id', async () => {
  const ann = browser(); const plan = planned(ann);
  const { videoId } = await createInflightJob({ prompt: 'private', provider: 'local' }); await setInflightVault([videoId], true);
  const { data: { renderId } } = await ask('POST', `/cinema/${plan}/render`, ann, {});
  const ids = [videoId, 'vid_mine'];
  assert.deepEqual((await ask('PATCH', `/cinema/${plan}`, ann, { shotJobIds: ids })).data.shotJobIds, [null, 'vid_mine']);
  assert.deepEqual((await ask('PATCH', `/cinema/render/${renderId}`, ann, { shotJobIds: ids })).data.shotJobIds, [null, 'vid_mine']);
  assert.deepEqual((await ask('PATCH', `/cinema/render/${renderId}`, vault, { shotJobIds: ids })).data.shotJobIds, ids);
});

test('what went wrong is told without a place on the disk', async () => {
  const plan = planned(null); const { data: { renderId } } = await ask('POST', `/cinema/${plan}/render`, {}, {});
  updateCinemaRender(renderId, { status: 'failed', error: `Combine: ${path.join(process.cwd(), 'data', 'film.mp4')} is missing` });
  assert.equal((await get(`/cinema/render/${renderId}`)).error, 'Combine: a clip is missing');
  assert.equal((await get(`/cinema/renders?projectId=${plan}`)).items[0].error, 'Combine: a clip is missing');
  assert.match((await get(`/cinema/render/${renderId}`, vault)).error, /film\.mp4/);
});

test('with the plan its line in the table goes', async () => {
  const [a, b] = [planned(browser()), planned(browser())];
  deleteCinemaProject(a); await ask('POST', '/cinema/bulk', vault, { action: 'delete', ids: [b] });
  assert.equal(db.prepare('SELECT COUNT(*) FROM made_by WHERE id IN (?, ?)').pluck().get(a, b), 0);
  assert.equal((await ask('PATCH', `/cinema/${a}`, worker, {})).http, 404);
});
