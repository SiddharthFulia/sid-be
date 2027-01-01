// Stars: the number is right however many press at once, and one person is one star, also when a guest logs in.
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, SLUGS, address, atOnce, browser, close, later, look, one, wrongNumbers } from './stand.mjs';

after(close);
beforeEach(() => later(DAY));                                    // the limits of a day begin anew with each test
const starsOf = async (slug) => (await browser().get('/counts')).data.stars[slug] ?? 0;
const right = () => assert.deepEqual(wrongNumbers(), []);

test('500 people star the same question in the same moment, and the number is 500', async () => {
  const all = await atOnce(Array.from({ length: 500 }, () => [browser(), 'PUT', `/stars/${SLUGS[0]}`]));
  assert.deepEqual([...new Set(all.map((r) => r.http))], [200]);
  // Each heard a number of its own, so nobody was counted twice and nobody was left out.
  assert.deepEqual(all.map((r) => r.data.count).sort((a, b) => a - b), Array.from({ length: 500 }, (_, i) => i + 1));
  assert.equal(await starsOf(SLUGS[0]), 500);
  right();
});

test('pressing twice, also in the same moment, is one star', async () => {
  const me = browser(), both = await Promise.all([me.star(SLUGS[1]), me.star(SLUGS[1]), me.star(SLUGS[1])]);
  assert.deepEqual(both.map((r) => r.data), Array(3).fill({ starred: true, count: 1 }));
  assert.deepEqual((await me.star(SLUGS[1])).data, { starred: true, count: 1 });
  assert.equal(await starsOf(SLUGS[1]), 1);
});

test('200 people who star and take it back in every order end with what they said last', async () => {
  const people = Array.from({ length: 200 }, () => browser());
  for (let round = 0; round < 4; round++) await atOnce(people.map((me, i) => [me, (i + round) % 2 ? 'DELETE' : 'PUT', `/stars/${SLUGS[2]}`]));
  // In the last round those with an odd number starred it.
  assert.equal(await starsOf(SLUGS[2]), 100);
  assert.equal((await people[1].get('/mine')).data.stars.length, 1);
  assert.equal((await people[0].get('/mine')).data.stars.length, 0);
  right();
});

test('taking back a star that was never given is no fault, and the number never falls below zero', async () => {
  const me = browser();
  for (let i = 0; i < 3; i++) assert.deepEqual((await me.star(SLUGS[3], false)).data, { starred: false, count: 0 });
  assert.equal(look('SELECT COUNT(*) AS n FROM algo_marks WHERE question = (SELECT id FROM algo_questions WHERE slug = ?)', SLUGS[3])[0].n, 0);
  right();
});

test('a guest who logs in keeps the star, and starred as both it is one', async () => {
  const pc = browser(), phone = browser();
  await pc.join('starpair');
  await pc.star(SLUGS[4]);
  for (const slug of [SLUGS[4], SLUGS[5]]) await phone.star(slug);
  assert.equal(await starsOf(SLUGS[4]), 2);                      // two until it is known that they are one
  await phone.login('starpair');
  const mine = (await phone.get('/mine')).data.stars.map((s) => s.slug).sort();
  assert.deepEqual(mine, [SLUGS[4], SLUGS[5]].sort());
  assert.equal(await starsOf(SLUGS[4]), 1);
  assert.equal(await starsOf(SLUGS[5]), 1);
  // The same browser logged out is a new guest, with nothing of the account.
  phone.cookie = null;
  assert.deepEqual((await phone.get('/mine')).data, { stars: [], solved: [], tried: [] });
  right();
});

test('the same guest logs in with ten questions at once, and nothing is counted twice', async () => {
  const pc = browser(), guest = browser();
  await pc.join('tenatonce');
  for (const slug of SLUGS.slice(10, 20)) await guest.star(slug);
  guest.cookie = pc.cookie;
  const all = await Promise.all(Array.from({ length: 10 }, (_, i) => (i % 2 ? guest.get('/mine') : guest.star(SLUGS[20 + i]))));
  assert.deepEqual([...new Set(all.map((r) => r.http))], [200]);
  assert.equal((await pc.get('/mine')).data.stars.length, 15);
  for (const slug of SLUGS.slice(10, 20)) assert.equal(await starsOf(slug), 1);
  right();
});

test('from one address a question gets ten new stars a day, and one that is taken back makes room', async () => {
  const from = address(), people = Array.from({ length: 12 }, () => browser({ from }));
  const all = []; for (const me of people) all.push(await me.star(SLUGS[30]));
  assert.deepEqual(all.map((r) => r.http), [...Array(10).fill(200), 429, 429]);
  assert.equal(all[10].code, 'RATE_DAY');
  assert.ok(all[10].retryAfterMs > 0 && all[10].retryAfterMs <= DAY);
  assert.equal((await people[0].star(SLUGS[30])).http, 200, 'a second press isn\'t a new star');
  await people[0].star(SLUGS[30], false);
  assert.equal((await people[10].star(SLUGS[30])).http, 200);
  assert.equal((await people[11].star(SLUGS[31])).http, 200, 'another question has places of its own');
  later(DAY);
  assert.equal((await people[11].star(SLUGS[30])).http, 200);
  right();
});

test('a list that is asked again costs nothing, and a question nobody knows is refused', async () => {
  const me = browser(), first = await me.get('/counts'), etag = first.headers.get('etag');
  assert.ok(etag);
  assert.equal(first.headers.get('cache-control'), 'no-cache');
  const again = { headers: { 'if-none-match': etag, 'cache-control': 'max-age=0' } };      // as a browser asks
  assert.equal((await me.get('/counts', again)).http, 304);
  await me.star(SLUGS[40]);
  assert.equal((await me.get('/counts', again)).http, 200, 'a new number is a new answer');
  for (const slug of ['no-such-question', '__proto__', 'constructor', '%2e%2e']) assert.equal((await me.star(slug)).http, 404, slug);
  // The website can be some minutes ahead of this server. Whoever stars one of its new questions just then reads why it isn't kept.
  assert.match((await me.star('no-such-question')).message, /does not have this question.*try again/);
  assert.equal(one('SELECT COUNT(*) FROM algo_questions'), SLUGS.length);
});

test('nobody gets in beside the door', async () => {
  const me = browser();
  assert.equal((await me.put(`/stars/${SLUGS[41]}`, {}, { headers: { 'x-player': null } })).http, 403);
  assert.equal((await me.put(`/stars/${SLUGS[41]}`, {}, { origin: 'https://elsewhere.example' })).http, 403);
  assert.equal((await me.put(`/stars/${SLUGS[41]}`, {}, { headers: { 'x-client-key': null } })).code, 'CLIENT_KEY');
  assert.equal(await starsOf(SLUGS[41]), 0);
});
