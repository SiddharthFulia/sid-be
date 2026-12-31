// Joined films have running numbers. Nobody gets at other people's by counting: outside,
// a film is known by its number with a signature.

process.env.FILE_LINK_SECRET = '';
import { NOBODY, ask, get, root, vault } from './stand.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const { appendLog } = await import('../../services/aiVideo/logStore.js');
const { createCinemaProject, updateCinemaProject } = await import('../../services/aiVideo/cinemaStore.js');
const { createCinemaRender, getCinemaRender, updateCinemaRender } = await import('../../services/aiVideo/cinemaRenderStore.js');
const { linkSecret } = await import('../../services/auth/linkSecret.js');
const { registerSubscriber } = await import('../../services/events/sseHub.js');
const { createCombine, getCombine, updateCombine } = await import('../../services/ffmpeg/combineStore.js');
const { filmId } = await import('../../services/ffmpeg/filmId.js');

const made = (title, more = {}) => {
  const film = createCombine({ sources: [], title, ...more }), outputPath = path.resolve('data', `${film.id}.mp4`);
  fs.writeFileSync(outputPath, title); appendLog(film.id, 'combine', `${title} is done`);
  return updateCombine(film.id, { status: 'completed', outputPath, fileSize: title.length });
};
const raw = async (method, url, headers = {}, body) => { const r = await fetch(`${root()}${url}`, { method, headers: { ...headers, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) }); return [r.status, await r.text()]; };
const [one, two] = [made('Beach'), made('Sea')];
const NONE = 999_999;

test('the id with its signature opens a film, its file and its lines, and nothing else does', async () => {
  for (const headers of [...NOBODY, vault]) {
    const id = filmId(one.id); assert.match(id, /^\d+-[0-9a-f]{32}$/);
    const row = await get(`/combine/status/${id}`, headers); assert.deepEqual([row.id, row.title], [id, 'Beach']);
    assert.deepEqual(await raw('GET', `/combine/file/${id}`, headers), [200, 'Beach']);
    assert.deepEqual((await get(`/job-logs/combine/${id}`, headers)).logs.map((l) => l.msg), ['Beach is done']);
  }
  const mark = filmId(one.id).split('-')[1];
  const wrong = [one.id, `${one.id}-`, `${one.id}-${'0'.repeat(32)}`, `${one.id}-${mark.slice(1)}`, `${one.id}-${mark}0`, `${one.id}-${mark.toUpperCase().replace(/^\d+$/, 'x')}`, `0${one.id}-${mark}`, `${two.id}-${mark}`, `${one.id}.0`, `${one.id}abc`, `%20${one.id}`, 'NaN'];
  for (const [url, words] of [['/combine/status/', 'combine job not found'], ['/combine/file/', 'combine job not found'], ['/job-logs/combine/', null]]) {
    const never = await raw('GET', url + NONE); if (words) assert.deepEqual([never[0], JSON.parse(never[1]).message], [404, words]);
    for (const headers of NOBODY) for (const id of [...wrong, filmId(NONE)]) assert.deepEqual(await raw('GET', url + id, headers), never, url + id);
    // The owner's old links hold the number alone. A signature that is there has to be right for them too.
    for (const id of wrong.slice(1)) assert.deepEqual(await raw('GET', url + id, vault), never, url + id);
    assert.notDeepEqual(await raw('GET', url + one.id, vault), never);
  }
});

test('a film of the vault stays shut, also under its right id', async () => {
  const ours = made('Ours', { vault: 1 });
  for (const headers of NOBODY) {
    assert.equal((await raw('GET', `/combine/status/${filmId(ours.id)}`, headers))[0], 404);
    assert.equal((await ask('POST', '/combine', headers, { sources: [{ combineId: filmId(ours.id) }, { combineId: filmId(one.id) }] })).message, `combineId ${filmId(ours.id)} not found`);
  }
  assert.equal((await get(`/combine/status/${ours.id}`, vault)).title, 'Ours');
});

test('a film becomes part of a new one by its id, not by its number', async () => {
  const join = (headers, ...ids) => ask('POST', '/combine', headers, { sources: ids.map((combineId) => ({ combineId })), title: 'Both' });
  for (const headers of NOBODY) for (const id of [two.id, `${two.id}-${filmId(one.id).split('-')[1]}`, NONE]) {
    const r = await join(headers, filmId(one.id), id); assert.deepEqual([r.http, r.message], [400, `combineId ${id} not found`]);
  }
  const { jobId } = (await join({}, filmId(one.id), filmId(two.id))).data;
  assert.equal(jobId, filmId(parseInt(jobId, 10))); assert.equal((await get(`/combine/status/${jobId}`)).title, 'Both');
  assert.equal((await join(vault, one.id, two.id)).http, 200);
  const list = (await get('/combine/list?visibility=vault', vault)).items; assert.ok(list.length > 3); for (const film of list) assert.equal(film.id, filmId(parseInt(film.id, 10)));
});

test('the film studio keeps the number and says the id, so a shared page plays its film', async () => {
  const plan = createCinemaProject({ masterPrompt: 'a walk', shotPrompts: ['a street', 'a door'], shotCount: 2 });
  const render = createCinemaRender({ projectId: plan.projectId, shotCount: 2 }), heard = [];
  for (const id of [plan.projectId, render.renderId]) registerSubscriber(id, { write: (text) => heard.push(text), on() {}, end() {} });
  // What the server's own chain writes, and what the rows from before hold.
  const link = `/api/combine/file/${one.id}`;
  updateCinemaRender(render.renderId, { status: 'completed', combineJobId: one.id, finalDownloadHref: link }); updateCinemaProject(plan.projectId, { status: 'completed', outputUrl: link });
  appendLog(one.id, 'combine', 'Joining', render.renderId);
  const [id, open] = [filmId(one.id), `/api/combine/file/${filmId(one.id)}`];
  assert.deepEqual([getCinemaRender(render.renderId).combineJobId, getCinemaRender(render.renderId).finalDownloadHref], [one.id, link]);

  const row = await get(`/cinema/render/${render.renderId}`);
  assert.deepEqual([row.combineJobId, row.finalDownloadHref, row.project.outputUrl], [id, open, open]);
  assert.equal((await get(`/cinema/status/${plan.projectId}`)).outputUrl, open);
  const listed = (await get(`/cinema/renders?projectId=${plan.projectId}`)).items[0]; assert.deepEqual([listed.combineJobId, listed.finalDownloadHref], [id, open]);
  assert.deepEqual((await get(`/cinema/render/${render.renderId}/logs`)).logs.map((l) => [l.jobId, l.shotIndex]), [[id, -1]]);
  assert.equal((await get('/cinema/list', vault)).items.find((p) => p.projectId === plan.projectId).outputUrl, open);
  assert.equal((await get('/cinema/disk-stats', vault)).perRender.find((r) => r.renderId === render.renderId).combineId, id);
  assert.ok(heard.join('').includes(id)); assert.doesNotMatch(heard.join(''), new RegExp(`"combineJobId":${one.id}\\b|file/${one.id}"`));
  assert.deepEqual(await raw('GET', open.slice(4)), [200, 'Beach']);
});

test('nobody has a number signed by writing it into a render or a plan of their own', async () => {
  const plan = createCinemaProject({ masterPrompt: 'mine', shotPrompts: ['a', 'b'], shotCount: 2 }), render = createCinemaRender({ projectId: plan.projectId, shotCount: 2 });
  const [film, link] = [`/cinema/render/${render.renderId}`, (id) => `/api/combine/file/${id}`];
  for (const headers of NOBODY) for (const id of [two.id, `${two.id}`, `${two.id}-${'0'.repeat(32)}`, [two.id], { n: two.id }]) {
    const a = (await ask('PATCH', film, headers, { combineJobId: id, finalDownloadHref: link(id) })).data; assert.deepEqual([a.combineJobId, a.finalDownloadHref], [null, null], `${id}`);
    assert.equal((await ask('PATCH', `/cinema/${plan.projectId}`, headers, { outputUrl: link(id) })).data.outputUrl, null, `${id}`);
  }
  for (const [headers, id] of [[{}, filmId(two.id)], [vault, two.id]]) {
    const a = (await ask('PATCH', film, headers, { combineJobId: id, finalDownloadHref: link(id) })).data; assert.deepEqual([a.combineJobId, a.finalDownloadHref], [filmId(two.id), link(filmId(two.id))]);
    assert.equal(getCinemaRender(render.renderId).combineJobId, two.id);
  }
  // Another address, and a change that says nothing about the film, go on as before.
  const cloud = 'https://res.cloudinary.com/test/v.mp4';
  assert.equal((await ask('PATCH', `/cinema/${plan.projectId}`, {}, { outputUrl: cloud })).data.outputUrl, cloud);
  assert.equal((await ask('PATCH', film, {}, { status: 'rendering', phase: 'rendering', error: null })).data.combineJobId, filmId(two.id));
});

test('without a secret in the environment the server makes its own and never signs with nothing', () => {
  assert.ok(linkSecret().length >= 64); assert.equal(fs.readFileSync(path.resolve('data', 'link-secret'), 'utf8').trim(), linkSecret());
  for (const secret of ['', 'undefined', 'null']) assert.notEqual(filmId(1), `1-${crypto.createHmac('sha256', secret).update('combine:1').digest('hex').slice(0, 32)}`);
  assert.equal(getCombine(null), null);
});
