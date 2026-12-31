// The tables of likes and plays: they come into an older database without touching
// anything in it, matches from before are taken over only when that is exact, no
// question reads a table that grows, and a server that can't make them runs on.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { SQL, countTables } from '../../services/games/countTables.js';
import { playTables } from '../../services/rooms/tables.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const mod = (file) => JSON.stringify(pathToFileURL(path.join(root, file)).href);
const OURS = /^(idx_)?game_(likes|counts|days)/;

/** Runs a piece of the server in a folder of its own and gives back what it prints last. */
function run(folder, code) {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: folder, encoding: 'utf8', env: { ...process.env, NODE_ENV: 'test', CRONS: 'off' } });
  assert.equal(status, 0, stderr);
  return stdout.trim().split('\n').pop();
}
const newFolder = (name) => { fs.mkdirSync(`${name}/data`, { recursive: true }); return path.resolve(name); };
const open = (folder) => new Database(path.join(folder, 'data/sid.db'));
const look = (folder) => {
  const db = open(folder);
  const objects = db.prepare('SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name').all();
  const rows = Object.fromEntries(objects.filter((o) => o.type === 'table' && !/_fts/.test(o.name)).map(({ name }) => [name, JSON.stringify(db.prepare(`SELECT * FROM "${name}"`).all())]));
  const version = db.pragma('schema_version', { simple: true });
  db.close();
  return { objects, rows, version };
};
const others = ({ objects, rows }) => ({ objects: objects.filter((o) => !OURS.test(o.tbl_name)), rows: Object.fromEntries(Object.entries(rows).filter(([name]) => !OURS.test(name))) });
const start = `const { counts } = await import(${mod('services/games/likes.js')}); console.log(JSON.stringify(counts()));`;

test('an older database keeps every table and every row, and a second start changes nothing', () => {
  const old = newFolder('old');
  run(old, ['services/aiVideo/db.js', 'services/swarm/runs.js', 'services/chess/puzzleStore.js', 'services/toolbox/schema.js', 'services/editor/schema.js', 'services/games/boardStore.js'].map((f) => `await import(${mod(f)});`).join(''));
  const db = open(old); db.pragma('foreign_keys = OFF');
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
  const before = look(old);
  assert.ok(!before.objects.some((o) => OURS.test(o.name)));
  const copy = newFolder('copy');
  fs.copyFileSync(path.join(old, 'data/sid.db'), path.join(copy, 'data/sid.db'));
  assert.equal(run(copy, start), '{}');
  const after = look(copy);
  assert.deepEqual(others(after), others(before));
  assert.deepEqual(after.objects.filter((o) => OURS.test(o.tbl_name) && o.sql).map((o) => o.name).sort(), ['game_counts', 'game_days', 'game_likes', 'idx_game_likes_who']);
  run(copy, start);
  assert.deepEqual(look(copy), after);
});

test('when the tables cannot be made, the server starts, only likes are off, and matches are still kept', () => {
  const broken = newFolder('broken');
  run(broken, `await import(${mod('services/aiVideo/db.js')});`);
  const db = open(broken); db.exec('CREATE VIEW game_counts AS SELECT 1 AS id'); db.close();
  const said = run(broken, `
    const { default: app } = await import(${mod('app.js')});
    const { signVaultToken } = await import(${mod('services/auth/vault.js')});
    const { playTables } = await import(${mod('services/rooms/tables.js')});
    const { db } = await import(${mod('services/aiVideo/db.js')});
    const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
    const ask = async (p, o) => { const res = await fetch('http://127.0.0.1:' + server.address().port + p, o); const b = await res.json(); return [res.status, b.message]; };
    const send = (body) => ({ method: 'POST', headers: { 'x-client-key': 'k'.repeat(32), 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const owner = { headers: { authorization: 'Bearer ' + signVaultToken() } };
    const t = playTables(db);
    t.saveMatch({ game: 'chess', options: {}, isOpen: true, startedAt: Date.now(), seconds: 60, winner: 0, note: '', players: [{ seat: 0, name: 'A', bot: 0, place: 1, score: 0 }] });
    const out = [
      await ask('/api/games/counts'), await ask('/api/games/like', send({ game: 'chess', on: true })),
      await ask('/api/games/played', send({ game: 'chess', seconds: 60, round: 'r'.repeat(20) })),
      await ask('/api/admin/play-counts', owner), await ask('/api/admin/play-counts/chess', owner),
      (await ask('/api/games/board?game=flappy&difficulty=Easy'))[0], (await ask('/api/health'))[0], t.matches({}).matches.length,
    ];
    process.stdout.write('\\n' + JSON.stringify(out) + '\\n', () => process.exit(0));`);
  const off = [503, 'Likes are not available right now.'];
  assert.deepEqual(JSON.parse(said), [off, off, off, off, off, 200, 200, 1]);
});

test('a counter that does not fit its lines is put right at the start', () => {
  const bent = newFolder('bent');
  run(bent, `const { setLike, whoHash } = await import(${mod('services/games/likes.js')});
    for (const [game, n] of [['tetris', 5], ['golf', 3], ['chess', 2]]) for (let i = 0; i < n; i++) setLike(game, whoHash({ key: 'k' + i }), true);`);
  const db = open(bent);
  db.exec("UPDATE game_counts SET likes = 99, plays = 4, seconds = 60 WHERE game = 'tetris'; DELETE FROM game_counts WHERE game = 'golf'; INSERT INTO game_counts VALUES ('simon', 7, 0, 0, '')");
  db.close();
  assert.deepEqual(JSON.parse(run(bent, start)), { chess: { likes: 2, plays: 0, seconds: 0 }, golf: { likes: 3, plays: 0, seconds: 0 }, tetris: { likes: 5, plays: 4, seconds: 60 } });
  const right = look(bent);
  run(bent, start);
  assert.deepEqual(look(bent), right);
});

test('matches from before are counted once, and only when the kept ones are all there were', () => {
  const player = (seat, bot = 0) => ({ seat, name: `P${seat}`, bot, place: 1, score: 0 });
  const match = (game, seconds, ...players) => ({ game, options: {}, isOpen: true, startedAt: Date.now(), seconds, winner: null, note: '', players });
  const before = (db) => {
    const t = playTables(db);
    t.saveMatch(match('chess', 100, player(0), player(1))); t.saveMatch(match('chess', 30, player(0), player(1, 2))); t.saveMatch(match('tin-tanks', 50, player(0), player(1), player(2)));
    db.exec("DELETE FROM game_counts; DELETE FROM game_days; UPDATE play_matches SET createdAt = '2026-12-20T10:00:00.000Z' WHERE id = 1");
  };
  const all = new Database(':memory:'); before(all);
  countTables(all).count.run({ game: 'play-chess', likes: 1, plays: 0, seconds: 0, at: '' });   // a like is no match
  all.exec("DELETE FROM game_counts WHERE game <> 'play-chess'; UPDATE game_counts SET plays = 0, seconds = 0, likes = 1; DELETE FROM game_days");
  countTables(all); countTables(all);
  const seen = (db) => db.prepare('SELECT game, plays, seconds FROM game_counts ORDER BY game').all();
  assert.deepEqual(seen(all), [{ game: 'play-chess', plays: 3, seconds: 230 }, { game: 'play-tin-tanks', plays: 3, seconds: 150 }]);
  assert.deepEqual(all.prepare("SELECT plays, seconds FROM game_days WHERE game = 'play-chess' AND day = '2026-12-20'").get(), { plays: 2, seconds: 200 });
  assert.equal(all.prepare('SELECT SUM(plays) FROM game_days').pluck().get(), 6);
  playTables(all).saveMatch(match('chess', 10, player(0)));
  countTables(all);
  assert.deepEqual(seen(all)[0], { game: 'play-chess', plays: 4, seconds: 240 }, 'nothing is taken over a second time');

  const some = new Database(':memory:'); before(some);
  some.exec('DELETE FROM play_matches WHERE id = 1');
  countTables(some);
  assert.deepEqual(seen(some), [], 'one is gone, so it begins at zero');
});

test('with 1,000,000 likes and three years of days every question has its index and is quick', async () => {
  const { counts, doesLike, likedBy, ownerCounts, ownerDays, setLike, addPlay } = await import('../../services/games/likes.js');
  const { PLAYABLE } = await import('../../services/games/playable.js');
  const { db } = await import('../../services/aiVideo/db.js');
  const games = [...PLAYABLE], LIKES = 1_000_000, PEOPLE = 125_000, DAYS = 3 * 365, today = Date.now();
  const who = (n) => { const b = Buffer.alloc(32); b.writeUInt32BE(Math.imul(n, 2654435761) >>> 0); b.writeUInt32BE(n, 4); return b; };
  const day = (n) => new Date(today - (n % DAYS) * 86_400_000).toISOString().slice(0, 10);
  db.transaction(() => {
    const like = db.prepare('INSERT INTO game_likes VALUES (?, ?, ?)');
    for (const [g, game] of games.entries()) for (let p = 0; p < PEOPLE; p++) if ((p * 8 + g) % games.length < 8 && g < games.length) like.run(game, who(p), day(p + g));
    const line = db.prepare('INSERT INTO game_days VALUES (?, ?, 40, 9000, 5)');
    for (let d = 0; d < DAYS; d++) for (const game of games) line.run(day(d), game);
  })();
  const there = db.prepare('SELECT COUNT(*) FROM game_likes').pluck().get();
  assert.ok(there >= LIKES * 0.95, `${there} likes`);
  db.exec("INSERT INTO game_counts SELECT game, COUNT(*), 5000, 900000, '' FROM game_likes GROUP BY game; ANALYZE");

  const words = { game: 'chess', who: who(5), from: day(89), to: who(1e8), day: day(0), likes: 1, plays: 1, seconds: 1, at: '' };
  const one = { likes: 'chess', mine: who(5), dropAll: who(5), days: day(89) };
  for (const [name, sql] of Object.entries(SQL)) {
    const used = sql.includes('?') ? [one[name]] : /@/.test(sql) ? [Object.fromEntries([...new Set([...sql.matchAll(/@(\w+)/g)].map((m) => m[1]))].map((k) => [k, name === 'moveLikes' && k === 'from' ? who(5) : words[k]]))] : [];
    const plan = db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...used).map((r) => r.detail).join(' | ');
    if (process.env.SHOW_PLANS) console.log(`${name}: ${plan}`);
    // game_counts is read as a whole: it has a line for each game and doesn't grow.
    if (name === 'counts') assert.equal(plan, 'SCAN game_counts'); else assert.doesNotMatch(plan, /SCAN|TEMP B-TREE/, name);
  }
  const indexes = db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_game_%'").pluck().all().filter((n) => n.startsWith('idx_game_likes') || n.startsWith('idx_game_counts') || n.startsWith('idx_game_days'));
  assert.deepEqual(indexes, ['idx_game_likes_who'], 'none that no question uses');
  assert.match(db.prepare(`EXPLAIN QUERY PLAN ${SQL.mine}`).get(who(1)).detail, /SEARCH game_likes USING COVERING INDEX idx_game_likes_who/);

  const time = (what) => { const t = []; let out; for (let i = 0; i < 41; i++) { const from = performance.now(); out = what(i); t.push(performance.now() - from); } t.sort((a, b) => a - b); return { out, ms: t[20], most: t[40] }; };
  const page = {
    'the numbers of all games': time(() => counts()),
    'what one person likes': time((i) => likedBy(who(i * 997))),
    'does this person like it': time((i) => doesLike('chess', who(i * 997))),
    'a new like': time((i) => setLike('chess', who(2e6 + i), true)),
    'a like taken back': time((i) => setLike('chess', who(2e6 + i), false)),
    'a play': time(() => addPlay('chess', 60, true)),
  };
  const owner = {
    'the owner, 7 days': time(() => ownerCounts(7)), 'the owner, 30 days': time(() => ownerCounts(30)), 'the owner, 90 days': time(() => ownerCounts(90)),
    'the owner, one game, 90 days': time(() => ownerDays('chess', 90)),
  };
  if (process.env.SHOW_PLANS) for (const [n, { ms, most }] of Object.entries({ ...page, ...owner })) console.log(`${n}: ${ms.toFixed(2)} ms, at most ${most.toFixed(2)} ms`);
  assert.equal(page['what one person likes'].out.length, 8);
  assert.equal(owner['the owner, 90 days'].out.totals.playsWindow, 90 * games.length * 40 + 41);
  for (const [name, { ms }] of Object.entries(page)) assert.ok(ms < 5, `${name}: ${ms} ms`);
  for (const [name, { ms }] of Object.entries(owner)) assert.ok(ms < 50, `${name}: ${ms} ms`);

  // The start holds every counter against its lines.
  const from = performance.now();
  db.prepare('SELECT game, COUNT(*) AS likes FROM game_likes GROUP BY game').all();
  if (process.env.SHOW_PLANS) console.log(`the check at the start: ${(performance.now() - from).toFixed(0)} ms with ${there.toLocaleString()} likes, file ${(fs.statSync('data/sid.db').size / 2 ** 20).toFixed(0)} MB`);
});
