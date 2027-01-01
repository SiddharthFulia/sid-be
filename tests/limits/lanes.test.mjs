// What a visitor's orders cost others has a limit for each address (services/limits/lanes.js).
// The owner and the PC with the graphics card are not counted, and an open route that takes
// something in has a limit or stands below with the reason why not.
import { ask, make, vault, worker, PHOTO } from '../studio/stand.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { sleep } from '../editor/stack.mjs';
import routes from '../../routes/index.js';
import { LANES, laneLimit, limitLane } from '../../services/limits/lanes.js';
import { db } from '../../services/aiVideo/db.js';

const HOUR = 3_600_000;
// The windows begin on the clock. A test that would run across an edge waits for it.
beforeEach(async () => { const left = HOUR - (Date.now() % HOUR); if (left < 20_000) await sleep(left + 50); db.prepare('DELETE FROM swarm_rate').run(); });

const all = [];
(function walk(router) {
  for (const { route, handle } of router.stack) {
    if (route) for (const s of new Set(route.stack.map((x) => x.method))) all.push({ at: `${s.toUpperCase()} ${route.path}`, steps: route.stack.filter((x) => x.method === s).map((x) => x.handle) });
    else if (handle?.stack) walk(handle);
  }
}(routes));

// Open and without a counter of their own in front, and why.
const REASONS = {
  'the engine thinks five seconds at most, and a page looks at a whole game with many questions': ['POST /chess/best-move', 'POST /chess/analyze', 'POST /chess/play', 'POST /chess/variant/play'],
  'a game that is there already changes, nothing new is written down': ['POST /chess/matches/:id/join', 'POST /chess/matches/:id/move', 'POST /chess/matches/:id/resign', 'POST /chess/matches/:id/takeback/request', 'POST /chess/matches/:id/takeback/accept', 'POST /chess/matches/:id/takeback/decline'],
  'only reckons, with a limit for how much': ['POST /chess/openings/identify', 'POST /physics/pendulum/simulate', 'POST /physics/pendulum/phase', 'POST /physics/pendulum/lyapunov', 'POST /chernobyl/simulate', 'POST /chernobyl/scenario/az5'],
  'counts in its controller, once the request is complete': ['POST /generate-image', 'POST /code/run', 'POST /games/board', 'POST /games/like', 'POST /games/played', 'POST /auth/vault-login'],
  'counts before its body is read, and every press once more (services/judge/limits.js)': ['POST /judge/runs'],
  'changes a line of its own, or stops something': ['PATCH /cinema/:projectId', 'PATCH /cinema/render/:renderId', 'POST /cinema/render/:renderId/cancel', 'PATCH /qr-saves/:id', 'POST /sentinel/sessions/:id/stop'],
  'a piece of a video, for which a session was counted': ['POST /sentinel/sessions/:id/upload-chunk'],
  'its agents say for themselves who may ask': ['POST /agents/:id'],
};
const FAMILIES = /^\w+ \/(gpu-worker|chats|memory|messages|documents|runs|media|projects|renders|jobs|work|help|player|ml|algo)\b/;       // the PC, and what counts for itself: agent chat, video editor, tools, accounts of players, machine learning, algorithms

test('every open route that takes something in has a limit, or a reason why not', () => {
  const counted = new Set(['countVisitor', 'limitAssist']), closed = new Set(['requireVault', 'requireWorkerHmac']);
  const open = all.filter(({ at, steps }) => /^(POST|PUT|PATCH)/.test(at) && !FAMILIES.test(at) && !steps.some((s) => counted.has(s.name) || closed.has(s.name))).map(({ at }) => at);
  assert.deepEqual(open.sort(), Object.values(REASONS).flat().sort());
});

test('each lane counts on a route, and the owner is known before', () => {
  const used = all.filter(({ steps }) => steps.some((s) => s.lane));
  assert.deepEqual([...new Set(used.map(({ steps }) => steps.find((s) => s.lane).lane))].sort(), Object.keys(LANES).sort());
  for (const { at, steps } of used) assert.ok(at === 'POST /yt-dl' || steps.findIndex((s) => s.name === 'maybeVault') < steps.findIndex((s) => s.lane) && steps[0].name === 'maybeVault', at);   // /yt-dl asks for all its routes at once
});

/** One request to the step of a lane, without a server around it. */
const knock = async (step, ip, more = {}) => {
  let answer = 'in';
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(code) { this.code = code; return this; }, json(body) { answer = { ...body, http: this.code, retry: this.headers['Retry-After'] }; return this; } };
  await step({ headers: { 'x-real-ip': ip }, socket: { remoteAddress: '127.0.0.1' }, readableEnded: true, ...more }, res, () => {});
  return answer;
};

for (const [lane, { most, all: together, perDay, minutes, what }] of Object.entries(LANES)) test(`${lane}: ${laneLimit(lane)}`, async () => {
  if (minutes < 60) { const left = minutes * 60_000 - (Date.now() % (minutes * 60_000)); if (left < 12_000) await sleep(left + 50); }
  const step = limitLane(lane), ada = '198.18.200.1';
  for (let i = 0; i < most; i += 1) assert.equal(await knock(step, ada), 'in', `number ${i + 1}`);
  const no = await knock(step, ada);
  assert.deepEqual([no.http, no.code, no.status, no.data], [429, 'RATE_LIMIT', false, null]);
  assert.match(no.message, new RegExp(`^At most ${most.toLocaleString('en-US')} ${what} in (a minute|10 minutes|an hour)\\. Try again in (a minute|\\d+ minutes|an hour)\\.$`));
  assert.ok(no.retry > 0 && no.retry <= minutes * 60);
  assert.equal(await knock(step, '198.18.200.2'), 'in', 'the next visitor is let in');
  for (const more of [{ vault: true }, { headers: { 'x-real-ip': ada, ...worker } }]) assert.equal(await knock(step, ada, more), 'in');
  if (together) {
    let person = 0, last;
    for (let i = most + 1; i <= together; i += 1) { person += 1; last = await knock(step, `198.19.${person >> 8}.${person & 255}`); if (last !== 'in') break; }
    assert.match(last.message, /^Many people are using this right now\. Try again in /); assert.equal(await knock(step, ada, { vault: true }), 'in');
  }
  if (perDay) {
    db.prepare("UPDATE swarm_rate SET count = ? WHERE bucket LIKE ? AND count = ?").run(perDay, `lane:${lane}:day:%`, most);
    db.prepare('DELETE FROM swarm_rate WHERE bucket NOT LIKE ?').run('%:day:%');
    assert.match((await knock(step, ada)).message, new RegExp(`^At most ${perDay} ${what} in a day\\. Try again in (\\d+ (hours|minutes)|an hour|a minute|a day)\\.$`));
  }
});

test('the work of this server has no limit for everybody together: many who use up their share leave the next one theirs', async () => {
  for (const lane of ['joinUpload', 'join', 'editUpload', 'edit', 'keep']) {
    assert.equal(LANES[lane].all, undefined, lane);
    const step = limitLane(lane), { most } = LANES[lane];
    for (let person = 1; person <= 12; person += 1) { for (let i = 0; i < most; i += 1) assert.equal(await knock(step, `198.18.210.${person}`), 'in', lane); assert.equal((await knock(step, `198.18.210.${person}`)).http, 429); }
    assert.equal(await knock(step, '198.18.210.99'), 'in', lane);
  }
  const PC_AND_OTHERS = ['video', 'picture', 'lipsync', 'audio', 'model', 'room', 'film', 'download', 'camera', 'cameraStart', 'listen', 'music', 'startPicture', 'tattoo', 'faces', 'things'];
  for (const lane of PC_AND_OTHERS) assert.ok(LANES[lane].all > LANES[lane].most, lane);
});

test('over HTTP: the twenty-first video of an hour is not written down and wakes nobody', async () => {
  const from = { 'x-real-ip': '198.18.201.1' }, order = { prompt: 'a cat walks', provider: 'local', silentWake: true }, jobs = () => db.prepare('SELECT COUNT(*) FROM jobs').pluck().get();
  for (let i = 0; i < 20; i += 1) await make('/ai-video/generate', order, from);
  const before = jobs(), no = await ask('POST', '/ai-video/generate', from, { ...order, silentWake: false });
  assert.deepEqual([no.http, no.code, jobs()], [429, 'RATE_LIMIT', before]);
  assert.equal((await ask('POST', '/ai-video/generate', { ...from, ...vault }, order)).http, 200);
  assert.equal((await ask('POST', '/ai-video/generate', {}, order)).http, 200);
  assert.equal((await ask('POST', '/image-enhance', from, { dataUrl: PHOTO, prompt: 'a cat walks', engine: 'atelier', workflow: 'sdxl-polish' })).http, 200, 'pictures have a counter of their own');
});

test('a text to speak is a text: nothing else gets as far as the day\'s allowance', async () => {
  for (const text of [5, ['a'], { length: 1 }, '', '   ', null]) assert.equal((await ask('POST', '/tts', {}, { text })).http, 400, JSON.stringify(text));
  const long = await ask('POST', '/tts', {}, { text: 'x'.repeat(201) }); assert.deepEqual([long.http, long.message], [400, 'The text is too long. 200 characters is the most.']);
});
