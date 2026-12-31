// What is kept: characters and matches. The tables come into an older database without
// touching anything in it, no question reads a whole table, the ceilings hold, and
// rooms that can't save run on.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';
import { MOST, SQL, playTables } from '../../services/rooms/tables.js';
import { cleanLook } from '../../services/rooms/shared/look.js';
import { chars, closeStore, openStore, saveChar } from '../../services/rooms/store.js';
import { sleep, startServer, twoIn } from './server.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const mod = (file) => JSON.stringify(pathToFileURL(path.join(root, file)).href);
const OURS = /^(play_|idx_play_|(idx_)?game_(likes|counts|days))/; // the second ones count what is played, see services/games/countTables.js
const memory = () => { const db = new Database(':memory:'); db.pragma('foreign_keys = ON'); return db; };
const key = (n) => { const b = Buffer.alloc(32); b.writeUInt32BE(n); return b; };
const match = (more = {}) => ({ game: 'chess', options: { clock: '5+3' }, isOpen: true, startedAt: Date.now() - 60_000, seconds: 60, winner: 0, note: 'Ben gave up.',
  players: [{ seat: 0, name: 'Ada', bot: 0, place: 1, score: 1 }, { seat: 1, name: 'Ben', bot: 0, place: 2, score: 0 }], ...more });

const look = (file) => {
  const db = new Database(file);
  const objects = db.prepare('SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name').all();
  const rows = Object.fromEntries(objects.filter((o) => o.type === 'table' && !/_fts/.test(o.name)).map(({ name }) => [name, JSON.stringify(db.prepare(`SELECT * FROM "${name}"`).all())]));
  db.close();
  return { objects, rows };
};

test('an older database keeps every table and every row, and a second start changes nothing', () => {
  const old = path.resolve('old'), file = path.join(old, 'data/sid.db');
  fs.mkdirSync(path.join(old, 'data'), { recursive: true });
  const made = ['services/aiVideo/db.js', 'services/swarm/runs.js', 'services/chess/puzzleStore.js', 'services/toolbox/schema.js', 'services/editor/schema.js'].filter((f) => fs.existsSync(path.join(root, f)));
  const { status, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', made.map((f) => `await import(${mod(f)});`).join('')], { cwd: old, encoding: 'utf8', env: { ...process.env, NODE_ENV: 'test', CRONS: 'off' } });
  assert.equal(status, 0, stderr);
  const db = new Database(file); db.pragma('foreign_keys = OFF');
  let filled = 0;
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%\\_fts%' ESCAPE '\\'").all()) {
    const columns = db.prepare(`PRAGMA table_info("${name}")`).all().filter((c) => c.notnull || c.pk);
    try {
      for (const n of [1, 2]) db.prepare(`INSERT INTO "${name}" (${columns.map((c) => `"${c.name}"`)}) VALUES (${columns.map(() => '?')})`).run(columns.map((c) => (/INT|REAL|NUM/i.test(c.type) ? n : `old ${n}`)));
      filled++;
    } catch { /* a table with rules of its own stays empty */ }
  }
  db.close();
  assert.ok(filled > 25, `only ${filled} tables could be filled`);
  const before = look(file);
  assert.ok(!before.objects.some((o) => OURS.test(o.name)));
  const start = () => { const d = new Database(file); playTables(d); d.close(); };
  start();
  const after = look(file);
  const others = ({ objects, rows }) => [objects.filter((o) => !OURS.test(o.tbl_name)), Object.entries(rows).filter(([name]) => !OURS.test(name))];
  assert.deepEqual(others(after), others(before));
  assert.deepEqual(after.objects.filter((o) => OURS.test(o.tbl_name) && o.sql).map((o) => o.name).sort(), ['game_counts', 'game_days', 'game_likes', 'idx_game_likes_who', 'idx_play_characters_old', 'idx_play_characters_one', 'idx_play_matches_game', 'idx_play_matches_new', 'idx_play_players_bare', 'idx_play_players_named', 'play_characters', 'play_hours', 'play_load', 'play_matches', 'play_players']);
  start();
  assert.deepEqual(look(file), after);
});

test('the hardest ten seconds of an hour: the harder ones stay, oldest first, for two years, and a month of them at a time', () => {
  const t = playTables(new Database(':memory:'));
  const put = (day, hour, hardness, live) => t.saveLoad({ day, hour, live, people: 9, load: 0.2, late99: 1.5, longest: 6, rate: 64, memory: 7e7, hardness });
  put('2026-12-31', 14, 0.5, 3); put('2026-12-31', 14, 0.7, 4); put('2026-12-31', 14, 0.6, 5);
  put('2026-12-31', 9, 0.1, 1); put('2026-12-30', 23, 0.1, 2);
  assert.deepEqual(t.days('2026-12-31', '2026-12-31').hard, [
    { hour: '2026-12-31T09:00:00Z', live: 1, people: 9, load: 0.2, late99: 1.5, longest: 6, rate: 64, memory: 7e7 },
    { hour: '2026-12-31T14:00:00Z', live: 4, people: 9, load: 0.2, late99: 1.5, longest: 6, rate: 64, memory: 7e7 },
  ]);
  put('2028-12-31', 0, 0.1, 1);
  const hours = (from, to) => t.days(from, to).hard.map((h) => h.hour);
  assert.deepEqual([hours('2000-01-01', '2026-12-31'), hours('2000-01-01', '2028-12-31')], [['2026-12-31T09:00:00Z', '2026-12-31T14:00:00Z'], ['2028-12-31T00:00:00Z']]);
  put('2028-12-01', 5, 0.1, 1); put('2028-11-30', 5, 0.1, 1);
  assert.deepEqual(hours('2028-01-01', '2028-12-31'), ['2028-12-01T05:00:00Z', '2028-12-31T00:00:00Z'], 'the last 31 days of a year');
  assert.deepEqual(hours('2028-12-02', '2028-12-31'), ['2028-12-31T00:00:00Z'], 'no more than was asked for');
});

test('characters: eight places for a browser, nobody sees those of others', () => {
  const t = playTables(memory());
  for (let slot = 0; slot < 8; slot++) t.saveChar(key(1), { slot, name: `Ada ${slot}`, look: { top: slot } });
  assert.equal(t.chars(key(1)).length, 8);
  assert.deepEqual(t.saveChar(key(1), { slot: 3, name: 'New', look: {} })[3], { slot: 3, name: 'New', look: {} });
  assert.throws(() => t.saveChar(key(1), { slot: 8, name: 'Nine', look: {} }));
  assert.deepEqual(t.chars(key(2)), []);
  assert.equal(t.dropChar(key(2), 0).length, 0);
  assert.equal(t.dropChar(key(1), 0).length, 7);
  assert.deepEqual(t.forget(key(1)), []);
  assert.deepEqual(t.chars(key(1)), []);
});

test('nobody can push out the characters of others: so many new ones an hour, and at the ceiling none', (c) => {
  c.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 31) });
  const hours = (n) => c.mock.timers.tick(n * 3_600_000), ben = { slot: 0, name: 'Ben', look: {} };
  let n = 0;
  const many = (t, count, from) => { let saved = 0; for (let i = 0; i < count; i++) { try { t.saveChar(key(++n), ben, from); saved++; } catch (err) { assert.match(err.message, /new characters/); assert.equal(err.name, 'Refused'); } } return saved; };

  let t = playTables(memory());
  assert.deepEqual([many(t, 100, 'a'), many(t, 100, 'b'), many(t, 100, 'a')], [40, 40, 0], 'each address has its own');
  hours(0.5);
  assert.equal(many(t, 100, 'a'), 20, 'they come back evenly');
  assert.equal(t.saveChar(key(1), { ...ben, name: 'Changed' }, 'a')[0].name, 'Changed', 'changing one costs nothing');
  hours(2);
  assert.equal(many(t, 1500, null), 1000, 'without an address all have one together');
  assert.equal(many(t, 1, 'c'), 0);

  t = playTables(memory(), { ...MOST, characters: 20 });
  t.saveChar(key(1_000_000), ben, 'v');
  assert.equal(many(t, 30, 'a'), 19);
  assert.equal(t.chars(key(1_000_000)).length, 1, 'the oldest is still there');
  assert.equal(t.saveChar(key(1_000_000), { ...ben, name: 'Vera' }, 'v')[0].name, 'Vera', 'who has one can change it');
  hours(24 * 100); t.used(key(1_000_000)); hours(24 * 100);
  assert.equal(many(t, 30, 'b'), 19, 'what nobody used for half a year makes room');
  assert.equal(t.chars(key(1_000_000)).length, 1, 'used in the meantime');
});

test('matches: newest first, by game, day and name; a name can be taken out; the oldest go', async () => {
  const db = memory(), t = playTables(db, { characters: 10, matches: 60 });
  for (let i = 0; i < 70; i++) t.saveMatch(match({ game: i % 2 ? 'chess' : 'reversi', seconds: i }));
  assert.equal(db.prepare('SELECT COUNT(*) FROM play_matches').pluck().get(), 60);
  assert.equal(db.prepare('SELECT COUNT(*) FROM play_players').pluck().get(), 120, 'their players went with them');
  const first = t.matches({});
  assert.deepEqual([first.more, first.matches.length, first.matches[0].seconds], [true, 50, 69]);
  assert.deepEqual([t.matches({ offset: 50 }).more, t.matches({ offset: 50 }).matches.length], [false, 10]);
  const { createdAt, id, startedAt, ...rest } = first.matches[0];
  assert.deepEqual(rest, { game: 'chess', options: { clock: '5+3' }, isOpen: true, seconds: 69, seats: 2, people: 2, winner: 0, note: 'Ben gave up.', players: match().players });
  assert.ok(first.matches.every((m, i, all) => !i || m.createdAt <= all[i - 1].createdAt));
  assert.equal(t.matches({ game: 'reversi' }).matches.length, 30);
  const today = new Date().toISOString().slice(0, 10);
  assert.equal(t.matches({ day: today }).matches.length, 50);
  assert.equal(t.matches({ day: '2020-01-01' }).matches.length, 0);
  t.saveMatch(match({ players: [{ seat: 0, name: 'Zoë_1', bot: 0, place: 1, score: 1 }, { seat: 1, name: 'Zora', bot: 1, place: 2, score: 0 }], note: 'Zoë_1 is the last one here.' }));
  assert.equal(t.matches({ name: 'zo' }).matches.length, 1, 'computers are not found by name');
  assert.equal(t.matches({ name: '%' }).matches.length, 0);
  assert.equal(t.matches({ name: 'ada', game: 'reversi' }).matches.length, 29);
  assert.equal(await t.removeName('zoë_1'), 1);
  const [gone] = t.matches({}).matches;
  assert.deepEqual([gone.players[0].name, gone.players[1].name, gone.note], ['Player', 'Zora', 'Player is the last one here.']);
  assert.ok(await t.removeName('ben') >= 59);
  assert.equal(t.matches({ name: 'ben' }).matches.length, 0);
  assert.ok(!t.matches({}).matches.some((m) => /Ben/.test(m.note)));
  // The owner types what they read: other letters big, a joiner missing, something invisible copied along.
  for (const [name, typed] of [['Иван', 'ИВАН'], ['علی\u200cرضا', 'علیرضا'], ['Élodie', 'e\u0301lodie '], ['Zed', 'Ze\ufe0fd']]) {
    const d = memory(), one = playTables(d);
    one.saveMatch(match({ players: [{ seat: 0, name, bot: 0, place: 1, score: 1 }, { seat: 1, name: 'Ben', bot: 0, place: 2, score: 0 }], note: `${name} gave up.` }));
    assert.equal(one.matches({ name: typed.trim() }).matches.length, 1, typed);
    assert.equal(await one.removeName(typed), 1, typed);
    assert.deepEqual([one.matches({}).matches[0].players[0].name, one.matches({}).matches[0].note, await one.removeName('player'), await one.removeName('')], ['Player', 'Player gave up.', 0, 0]);
    assert.equal(one.matches({ name: 'player' }).matches.length, 0, 'nobody of that name');
  }
  const d = memory(), one = playTables(d);
  one.saveMatch(match({ players: [{ seat: 0, name: 'Ada', bot: 0, place: 1, score: 1 }, { seat: 1, name: 'Ada Lace', bot: 0, place: 2, score: 0 }], note: 'Ada Lace gave up.' }));
  assert.equal(await one.removeName('Ada'), 1);
  assert.equal(one.matches({}).matches[0].note, 'Ada Lace gave up.', 'somebody else');
  const { days, hours } = t.days(today, today);
  assert.deepEqual(days.find((d) => d.game === 'chess'), { day: today, game: 'chess', matches: 36, people: 71, seconds: Array.from({ length: 35 }, (_, i) => 2 * i + 1).reduce((a, b) => a + b) + 60 });
  assert.equal(hours.reduce((a, b) => a + b), 71);
});

test('names in matches older than 90 days go, a few at a time, and nothing else', (c) => {
  c.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 31) });
  const db = memory(), t = playTables(db), days = (n) => c.mock.timers.tick(n * 86_400_000), three = (note) => match({ note, players: [{ seat: 0, name: 'Ada', bot: 0, place: 1, score: 1 }, { seat: 1, name: 'Ada Lace', bot: 0, place: 2, score: 0 }, { seat: 2, name: 'Computer', bot: 2, place: 3, score: 0 }] });
  for (const note of ['Ada Lace gave up.', 'Computer gave up.', 'Time ran out.']) t.saveMatch(three(note));
  for (let i = 0; i < 200; i++) t.saveMatch(match());
  days(89); t.saveMatch(three('Ada left the table.'));
  assert.equal(t.oldNames(), 0, 'not yet');
  days(2);
  const took = []; do took.push(t.oldNames()); while (took.at(-1));
  assert.deepEqual(took, [100, 100, 100, 100, 6, 0]);
  const all = [t.matches({}), t.matches({ offset: 50 }), t.matches({ offset: 200 })].flatMap((m) => m.matches), names = (m) => m.players.map((p) => p.name);
  assert.deepEqual([names(all[0]), all[0].note], [['Ada', 'Ada Lace', 'Computer'], 'Ada left the table.'], 'the new one stays as it is');
  assert.deepEqual(all.slice(-3).map((m) => [names(m), m.note]), ['Time ran out.', 'Computer gave up.', 'Player gave up.'].map((note) => [['Player', 'Player', 'Computer'], note]));
  assert.ok(all.slice(1).every((m) => !/Ada|Ben/.test(JSON.stringify([m.players, m.note]))));
  assert.equal(t.matches({ name: 'ada' }).matches.length, 1);
});

test('with 200,000 matches no question reads a whole table, and taking out a name lets others have their turn', async () => {
  const db = memory(), t = playTables(db);
  db.transaction(() => {
    const m = db.prepare("INSERT INTO play_matches (game, options, isOpen, startedAt, seconds, seats, people, winner, note, createdAt) VALUES (?, '{}', 1, ?, 60, 2, 2, 0, '', ?)");
    const p = db.prepare('INSERT INTO play_players (matchId, seat, name, bare, bot, place, score) VALUES (?, ?, ?, ?, 0, 1, 0)');
    const h = db.prepare('INSERT OR IGNORE INTO play_hours VALUES (?, ?, ?, 1, 2, 60)'), c = db.prepare("INSERT INTO play_characters (keyHash, slot, name, look, createdAt, updatedAt) VALUES (?, 0, 'Ada', '{}', ?, ?)");
    for (let i = 0; i < 200_000; i++) {
      const at = new Date(1.75e12 + i * 100_000).toISOString(), game = ['chess', 'reversi', 'thin-floor', 'glass-hockey'][i % 4];
      m.run(game, at, at);
      for (const seat of [0, 1]) { const name = `Name ${(i * 7 + seat) % 5000}`; p.run(i + 1, seat, name, name.toLowerCase()); }
      h.run(at.slice(0, 10), Number(at.slice(11, 13)), game);
      if (i % 5 === 0) c.run(key(i), at, at);
    }
  })();
  db.exec('ANALYZE');
  const words = { from: '2025-07-01', to: '2025-07-01~', game: 'chess', name: 'name 12', nameTo: 'name 12~', bare: 'name 12', limit: 51, offset: 0, matchId: 5, key: key(1), slot: 1, look: '{}', at: '2026-01-01', day: '2026-01-01', hour: 5, people: 2, seconds: 1, options: '{}', isOpen: 1, startedAt: '2026', seats: 2, winner: 0, note: '', seat: 5, bot: 0, place: 1, score: 1 };
  for (const [name, sql] of Object.entries(SQL)) {
    const named = [...new Set([...sql.matchAll(/@(\w+)/g)].map((x) => x[1]))], marks = (sql.match(/\?/g) || []).length;
    const plan = db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...(marks ? Array(marks).fill(1) : [Object.fromEntries(named.map((k) => [k, words[k]]))])).map((r) => r.detail);
    if (process.env.SHOW_PLANS) console.log(`${name}: ${plan.join(' | ')}`);
    const whole = plan.filter((step) => /^SCAN|TEMP B-TREE/.test(step));
    // The first goes along an index and stops at its LIMIT, the others add up the days that were asked for.
    const short = { withNames: /^SCAN play_players USING INDEX idx_play_players_named$/, days: /^USE TEMP B-TREE FOR GROUP BY$/, hours: /^USE TEMP B-TREE FOR GROUP BY$/ };
    assert.deepEqual(whole.filter((step) => !short[name]?.test(step)), [], `${name}: ${plan.join(' | ')}`);
  }
  const time = (what) => { const all = []; for (let i = 0; i < 9; i++) { const from = performance.now(); what(i); all.push(performance.now() - from); } return all.sort((a, b) => a - b)[4]; };
  const ms = { save: time(() => t.saveMatch(match())), newest: time(() => t.matches({})), game: time(() => t.matches({ game: 'chess' })), name: time((i) => t.matches({ name: `Name ${i + 100}` })), days: time(() => t.days('2025-06-01', '2026-06-01')), chars: time((i) => t.chars(key(i * 5))), char: time((i) => t.saveChar(key(9_000_000 + i), { slot: 0, name: 'New', look: {} })) };
  if (process.env.SHOW_PLANS) console.log(ms);
  for (const [name, n] of Object.entries(ms)) assert.ok(n < 150, `${name}: ${n} ms`);

  db.exec("UPDATE play_players SET name = 'Troll', bare = 'troll' WHERE seat = 0 AND matchId BETWEEN 1001 AND 51000");
  let turns = 0, longest = 0, last = performance.now(), on = true;
  const turn = () => { const at = performance.now(); longest = Math.max(longest, at - last); last = at; turns++; if (on) setImmediate(turn); };
  setImmediate(turn);
  assert.equal(await t.removeName('troll'), 50_000);
  on = false;
  if (process.env.SHOW_PLANS) console.log({ turns, longest });
  assert.ok(turns >= 400, `${turns} turns`);
});

test('the rooms take old names out by themselves', async () => {
  const cwd = path.resolve('old'), file = path.join(cwd, 'data/sid.db');
  fs.mkdirSync(path.join(cwd, 'data'), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL'); db.pragma('foreign_keys = ON');
  const t = playTables(db);
  for (let i = 0; i < 260; i++) t.saveMatch(match());
  db.prepare('UPDATE play_matches SET createdAt = ? WHERE id <= 255').run(new Date(Date.now() - 91 * 86_400_000).toISOString());
  const S = await startServer({ cwd });
  const left = db.prepare("SELECT COUNT(*) FROM play_players WHERE name = 'Ada'").pluck();
  await S.until('only the new ones have names', () => left.get() === 5);
  assert.equal(db.prepare("SELECT COUNT(*) FROM play_matches WHERE note LIKE 'Ben %'").pluck().get(), 5);
  db.close(); await S.stop();
});

test('over the line: characters come with welcome, a match is written down, and a table that can not be made harms nobody', async () => {
  const S = await startServer();
  const a = await S.player({ name: 'Ada' });
  a.send('save', { char: { slot: 2, name: 'Rider', look: { top: 4, hat: 'cap', bad: { a: 1 } } } });
  assert.deepEqual((await a.next('chars')).list, [{ slot: 2, name: 'Rider', look: cleanLook({ top: 4, hat: 'cap' }) }]);
  a.send('save', { char: { slot: 3, name: 'x' } });
  assert.equal((await a.next('no')).code, 'NAME');
  const again = await S.player({ name: 'Ada', key: a.key });
  assert.equal(again.welcome.chars.length, 1);
  assert.deepEqual((await S.player()).welcome.chars, []);
  // Eight characters, and again with a new key, from one address.
  let saved = 0, why = '';
  for (let i = 0; i < 6; i++) {
    const p = await S.player({ ip: '203.0.113.9' });
    for (let slot = 0; slot < 8; slot++) p.send('save', { char: { slot, name: 'Troll', look: {} } });
    await p.until(() => p.heard.filter((m) => m.t === 'chars' || m.t === 'no').length === 8);
    saved += p.heard.filter((m) => m.t === 'chars').length; why = p.last('no')?.say || why; p.kill();
  }
  assert.deepEqual([saved, why], [40, 'Too many new characters in a short time. Please try again later.']);
  again.send('forget');
  assert.deepEqual((await again.next('chars')).list, []);
  const { a: x, b: y } = await (await twoIn(S, 'test-live', { options: { seconds: 1 } })).begun();
  await x.until(() => x.result);
  const db = new Database(path.join(S.cwd, 'data/sid.db'), { readonly: true });
  const row = await S.until('the match is written', () => db.prepare('SELECT * FROM play_matches').get());
  assert.deepEqual([row.game, row.seconds, row.people, row.winner, row.isOpen], ['test-live', 1, 2, null, 1]);
  const text = JSON.stringify(['play_characters', 'play_matches', 'play_players', 'play_hours'].map((name) => db.prepare(`SELECT * FROM ${name}`).all()));
  assert.ok(!text.includes('198.51.') && !text.includes(x.key));
  db.close();
  for (const p of [x, y, a, again]) p.kill();
  await S.stop();

  const cwd = path.resolve('broken');
  fs.mkdirSync(path.join(cwd, 'data'), { recursive: true });
  const bad = new Database(path.join(cwd, 'data/sid.db')); bad.exec('CREATE VIEW play_matches AS SELECT 1 AS id'); bad.close();
  const B = await startServer({ cwd });
  await B.until('it says so', () => /nothing can be saved/.test(B.log));
  const { a: c, b: d } = await (await twoIn(B, 'test-live', { options: { seconds: 1 } })).begun();
  await c.until(() => c.result);
  c.send('save', { char: { slot: 0, name: 'Rider', look: {} } });
  assert.match((await c.next('no')).say, /can not be saved right now/);
  c.kill(); d.kill();
  await B.stop();
});

test('when saving fails the line says why, and it comes back by itself', async (c) => {
  const lines = [], home = process.cwd(), until = async (test) => { for (let i = 0; i < 200 && !await test(); i++) await sleep(50); };
  for (const how of ['error', 'log']) c.mock.method(console, how, (...words) => lines.push(words.join(' ')));
  fs.mkdirSync('again/data', { recursive: true });
  process.chdir('again');
  const db = new Database('data/sid.db'), save = () => saveChar(key(1).toString('hex'), { slot: 0, name: 'Ada', look: {} });
  db.exec('CREATE VIEW play_matches AS SELECT 1 AS id');
  openStore(100);
  await until(() => lines.length);
  assert.match(lines[0], /nothing can be saved.*SQLITE_ERROR/);
  await assert.rejects(save, /can not be saved right now/);
  await sleep(600);
  assert.equal(lines.length, 1, 'said once, not at every try');
  db.exec('DROP VIEW play_matches');
  await until(() => save().then((list) => list.length === 1, () => false));
  assert.equal((await chars(key(1).toString('hex'))).length, 1);
  assert.match(lines.at(-1), /can be saved again/);
  await closeStore();
  db.close(); process.chdir(home);
});
