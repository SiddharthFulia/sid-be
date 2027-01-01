// What a visitor notices who is there in the moment of a restart: matches go on, pages that listen come back.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { connect } from '../rooms/client.mjs';
import { ended, job, sleep, startSmall } from './small.mjs';

let S;
const ROOMS = { ROOMS: 'on', ROOMS_PORT: '0' };
const roomsPid = () => Number(fs.readFileSync(path.join(S.home, 'data', 'rooms.pid'), 'utf8'));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
let started = 0;
const ready = () => { started += 1; return S.until('the rooms', () => S.logs['sid-be'].split('[rooms] ready:').length > started, 60_000); };
before(async () => { S = await startSmall({ port: 4172, broker: false, env: ROOMS }); await S.start(); await ready(); });
after(() => S?.close());

const player = (more) => connect(`ws://127.0.0.1:${S.port}`, { ip: '198.51.100.7', ...more });

test('a match goes on after a restart by force, in which its process could not say a word', async () => {
  const name = `rooms-${job()}`, a = await player({ name: 'Ada' });
  a.send('open', { game: 'tin-tanks', isOpen: true, watch: true, seats: 6, options: {} });
  await a.until(() => a.room && a.token, 8000, 'the room');
  const { id } = a.room;
  const item = await S.until('on the list', async () => (await S.work()).items.find((i) => i.kind === 'match'));
  assert.deepEqual([item.where, item.normal, item.force], ['rooms', 'goes-on', 'goes-on']);
  await S.affected({ job: name, mode: 'force', names: ['sid-be'] });
  const pid = roomsPid(), api = S.children['sid-be'];
  assert.ok(fs.existsSync(path.join(S.home, 'data', 'rooms-running.json')), 'written down before anybody is ended');
  process.kill(pid, 'SIGKILL'); api.kill('SIGKILL');
  await ended(api);
  await S.until('the rooms are gone', () => !alive(pid));
  await S.start(); await ready();
  await S.until('settled', () => S.log(name).at(-1)?.step === 'settled');
  assert.deepEqual(S.log(name).filter((l) => l.id === item.id).map((l) => l.state), ['kept', 'picked-up']);
  assert.match(S.logs['sid-be'].split('[rooms] ready:').at(-1), /, 1 rooms go on/);
  const back = await player({ name: 'Ben' });
  back.send('join', { code: id });
  await back.until(() => back.room?.id === id, 8000, 'the same room');
  for (const p of [a, back]) p.kill();
});

test('a page that listens to its job does not hold the end, and is told to come back', async () => {
  const res = await fetch(`${S.base}/events/job/abc`), read = res.text();
  await sleep(200);
  const { code, ms } = await S.stop();
  assert.equal(code, 0);
  assert.ok(ms < 6000, `${ms} ms`);
  const text = await read;
  assert.match(text, /event: hello/);
  assert.match(text, /retry: 2000\n\n$/);
  await S.start(); await ready();
});

test('a file that comes in slowly does not hold the end either', async () => {
  let go = true;
  const body = new ReadableStream({ async pull(c) { if (!go) { c.close(); return; } c.enqueue(Buffer.alloc(200, 1)); await sleep(50); } });
  const sent = fetch(`${S.base}/sentinel/sessions/x/upload-chunk`, { method: 'POST', body, duplex: 'half', headers: { 'content-type': 'multipart/form-data; boundary=x' } }).then((r) => r.status, () => 'cut');
  await sleep(500);
  const { code, ms } = await S.stop();
  go = false;
  assert.equal(code, 0);
  assert.ok(ms < 5000, `${ms} ms`);
  assert.ok([503, 'cut', 400, 401, 404].includes(await sent));
});
