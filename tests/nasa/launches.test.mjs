import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const HOUR = 3_600_000;
const START = Date.parse('2027-01-10T12:00:00Z');
let now = START;
test.mock.method(Date, 'now', () => now);

// The source: 250 launches, one every ten hours, counted from `now`.
const SOURCE = 'll.thespacedevs.com';
let calls = [];
let refuse = null;      // (nth call) => Response, or nothing to answer normally
let all = [];
const fill = (n = 250) => { all = Array.from({ length: n }, (_, i) => ({ id: `l${i}`, name: `Launch ${i}`, net: new Date(START + (i + 1) * 10 * HOUR).toISOString() })); };
fill();
const busy = (after = 600) => new Response('{}', { status: 429, headers: { 'retry-after': String(after) } });
const json = (x) => new Response(JSON.stringify(x), { headers: { 'content-type': 'application/json' } });
globalThis.fetch = async (address) => {
  const url = new URL(address);
  assert.equal(url.hostname, SOURCE);
  calls.push(url);
  const no = refuse?.(calls.length);
  if (no) return no;
  if (url.pathname.includes('expeditions')) return json({ results: [{ spacestation: { name: 'International Space Station' }, crew: [{ astronaut: { name: 'A. Tester' } }] }] });
  const offset = Number(url.searchParams.get('offset') || 0);
  const limit = Number(url.searchParams.get('limit'));
  return json({ count: all.length, next: offset + limit < all.length ? 'more' : null, previous: null, results: all.slice(offset, offset + limit) });
};

// A module of its own is what a new process has: nothing in memory, the files on disk.
let n = 0;
const start = (name = 'launches') => import(`../../services/${name}.js?start=${++n}`);
const during = async (work) => { calls = []; const got = await work(); return { got, calls: calls.length }; };

test('nothing on disk and the source refuses: one call, then the refusal is passed on without asking', async () => {
  refuse = () => busy();
  const { fetchLaunches, refreshLaunches } = await start();
  const first = await during(() => assert.rejects(fetchLaunches({ limit: '50' }), { status: 429 }));
  assert.equal(first.calls, 1);
  const visitors = await during(async () => {
    for (let i = 0; i < 20; i++) await assert.rejects(fetchLaunches({ limit: '50' }), { status: 429 });
    await refreshLaunches();
  });
  assert.equal(visitors.calls, 0);
  now += 11 * 60_000;
  refuse = null;
  assert.equal((await fetchLaunches({ limit: '50' })).results.length, 50);
});

test('the whole list takes three calls, and visitors cost none', async () => {
  fs.rmSync('data/feeds', { recursive: true, force: true });
  const { fetchLaunches } = await start();
  const many = await during(() => Promise.all(Array.from({ length: 12 }, () => fetchLaunches({ limit: '50' }))));
  assert.equal(many.calls, 3);
  assert.equal(many.got[0].count, 250);
  const seen = [];
  const pages = await during(async () => {
    for (let offset = 0, more = true; more; offset += 50) {
      const part = await fetchLaunches({ limit: '50', offset: String(offset) });
      seen.push(...part.results.map((l) => l.id));
      assert.equal(!!part.previous, offset > 0);
      more = !!part.next;
    }
  });
  assert.equal(pages.calls, 0);
  assert.equal(new Set(seen).size, 250);
  assert.equal(seen.length, 250);
});

test('a new start while the source refuses: the list from disk, with its age', async () => {
  now += 3 * HOUR;
  refuse = () => busy();
  const { fetchLaunches, refreshLaunches } = await start();
  const { got, calls: asked } = await during(() => fetchLaunches({ limit: '50' }));
  assert.equal(asked, 0);
  assert.equal(got.count, 250);
  assert.equal(now - Date.parse(got.as_of), 3 * HOUR);
  assert.equal((await during(refreshLaunches)).calls, 1);
  assert.equal((await fetchLaunches({ limit: '50' })).count, 250);
  refuse = null;
  now += 11 * 60_000;
});

test('one call an hour, the whole list every six hours, however often the clock looks', async () => {
  const { fetchLaunches, refreshLaunches } = await start();
  await refreshLaunches();
  const day = await during(async () => { for (let i = 0; i < 24 * 12; i++) { now += 5 * 60_000; await refreshLaunches(); } });
  assert.ok(day.calls <= 24 + 4 * 2, `${day.calls} calls in a day`);
  // a launch that moved to an earlier day is there once, new ones come in
  all = [{ id: 'new', name: 'New', net: new Date(now + HOUR).toISOString() }, { ...all[200], net: new Date(now + 2 * HOUR).toISOString() }, ...all.filter((l, i) => i !== 200 && Date.parse(l.net) > now)];
  now += HOUR;
  await refreshLaunches();
  const { results } = await fetchLaunches({ limit: '100' });
  assert.equal(results[0].id, 'new');
  assert.equal(results[0].pictures, null);
  const ids = [];
  for (let o = 0; o < 300; o += 100) ids.push(...(await fetchLaunches({ limit: '100', offset: String(o) })).results.map((l) => l.id));
  assert.equal(ids.filter((id) => id === 'l200').length, 1);
  assert.equal(new Set(ids).size, ids.length);
});

test('a round that breaks off keeps what it got and the older rest', async () => {
  fs.rmSync('data/feeds', { recursive: true, force: true });
  now = START; fill();
  await (await start()).refreshLaunches();
  now += 7 * HOUR;
  refuse = (nth) => nth === 2 && busy(1200);
  const { fetchLaunches, refreshLaunches } = await start();
  assert.equal((await during(refreshLaunches)).calls, 2);
  refuse = null;
  assert.equal((await fetchLaunches({ limit: '10' })).count, 250);
  now += 10 * 60_000;
  assert.equal((await during(refreshLaunches)).calls, 0); // told to wait 20 minutes
  now += 11 * 60_000;
  assert.equal((await during(refreshLaunches)).calls, 3);
});

test('launches that are long over are left out of an old list', async () => {
  now = START + 100 * HOUR;
  refuse = () => busy();
  const { fetchLaunches } = await start();
  const { results, count } = await fetchLaunches({ limit: '100' });
  assert.ok(results.every((l) => Date.parse(l.net) >= now - 24 * HOUR));
  assert.equal(count, 250 - 7);
  refuse = null;
});

test('strange numbers in the address are harmless, a broken file counts as none', async () => {
  now = START;
  fs.writeFileSync('data/feeds/launches.json', '{"ts":1,"value":{"list":[{"id"');
  const { fetchLaunches } = await start();
  for (const bad of ['-1', '1e3', 'abc', '5&limit=100', '9999999', ['1', '2']]) {
    const part = await fetchLaunches({ limit: bad, offset: bad });
    assert.equal(part.results.length, 10);
    assert.equal(part.previous, null);
  }
  assert.equal((await fetchLaunches({ limit: '99999' })).results.length, 100);
  assert.deepEqual((await fetchLaunches({ limit: '50', offset: '5000' })).results, []);
});

test('the crew: kept over a restart, and a source that refuses is left alone for five minutes', async () => {
  now = START;
  const { fetchCrew } = await start('spaceFeeds');
  assert.equal((await fetchCrew()).number, 1);
  now += 7 * HOUR;
  refuse = () => busy();
  const later = await start('spaceFeeds');
  const { got, calls: asked } = await during(async () => { for (let i = 0; i < 9; i++) await later.fetchCrew(); return later.fetchCrew(); });
  assert.equal(asked, 1);
  assert.equal(got.people[0].name, 'A. Tester');
  assert.equal(got.as_of, new Date(START).toISOString());
  fs.rmSync('data/feeds/crew.json');
  const none = await start('spaceFeeds');
  assert.equal((await during(async () => { for (let i = 0; i < 9; i++) await assert.rejects(none.fetchCrew(), { status: 429 }); })).calls, 1);
  refuse = null;
  now += 6 * 60_000;
  assert.equal((await none.fetchCrew()).number, 1);
});
