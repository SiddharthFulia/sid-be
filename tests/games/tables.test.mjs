// The two tables of the scoreboards: they come into an older database without
// touching anything in it, no list reads a whole table, and a server that can't
// make them runs on without them.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const root = fileURLToPath(new URL('../../', import.meta.url));
const mod = (file) => JSON.stringify(pathToFileURL(path.join(root, file)).href);
const OURS = /scoreboard/;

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

test('an older database keeps every table and every row, and a second start changes nothing', () => {
  const old = newFolder('old');
  // Everything the server made before there were scoreboards, with rows in it.
  run(old, ['services/aiVideo/db.js', 'services/swarm/runs.js', 'services/chess/puzzleStore.js', 'services/toolbox/schema.js', 'services/editor/schema.js'].filter((f) => fs.existsSync(path.join(root, f))).map((f) => `await import(${mod(f)});`).join(''));
  const db = open(old); db.pragma('foreign_keys = OFF');
  const filled = [];
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%\\_fts%' ESCAPE '\\'").all()) {
    const columns = db.prepare(`PRAGMA table_info("${name}")`).all().filter((c) => c.notnull || c.pk);
    try {
      for (const n of [1, 2]) db.prepare(`INSERT INTO "${name}" (${columns.map((c) => `"${c.name}"`)}) VALUES (${columns.map(() => '?')})`).run(columns.map((c) => (/INT|REAL|NUM/i.test(c.type) ? n : `old ${n}`)));
      filled.push(name);
    } catch { /* a table with rules of its own stays empty */ }
  }
  db.close();
  assert.ok(filled.length > 25, `only ${filled.length} tables could be filled`);
  assert.ok(filled.includes('games_scores') && filled.includes('games_players'));

  const before = look(old);
  assert.ok(!before.objects.some((o) => OURS.test(o.name)));
  const copy = newFolder('copy');
  fs.copyFileSync(path.join(old, 'data/sid.db'), path.join(copy, 'data/sid.db'));
  const start = `await import(${mod('services/games/boardStore.js')}); console.log('up');`;
  assert.equal(run(copy, start), 'up');
  const after = look(copy);
  assert.deepEqual(others(after), others(before));
  assert.deepEqual(after.objects.filter((o) => OURS.test(o.tbl_name) && o.sql).map((o) => o.name).sort(), ['idx_scoreboard_all_time', 'idx_scoreboard_game_new', 'idx_scoreboard_new', 'idx_scoreboard_one_line', 'idx_scoreboard_week', 'scoreboard_lines', 'scoreboard_players']);
  run(copy, start);
  assert.deepEqual(look(copy), after);
});

test('when the tables cannot be made, the server starts and only the scoreboard is off', () => {
  const broken = newFolder('broken');
  run(broken, `await import(${mod('services/aiVideo/db.js')});`);
  const db = open(broken); db.exec('CREATE VIEW scoreboard_lines AS SELECT 1 AS id'); db.close();
  const said = run(broken, `
    const { default: app } = await import(${mod('app.js')});
    const { signVaultToken } = await import(${mod('services/auth/vault.js')});
    const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
    const ask = async (p, o) => { const res = await fetch('http://127.0.0.1:' + server.address().port + p, o); const b = await res.json(); return [res.status, b.message]; };
    const key = { 'x-client-key': 'k'.repeat(32), 'content-type': 'application/json' };
    const out = [
      await ask('/api/games/board?game=flappy&difficulty=Easy'),
      await ask('/api/games/board', { method: 'POST', headers: key, body: JSON.stringify({ game: 'flappy', difficulty: 'Easy', figure: 'kwame', value: 5, seconds: 20 }) }),
      await ask('/api/games/board', { method: 'DELETE', headers: key }),
      await ask('/api/admin/scoreboards', { headers: { authorization: 'Bearer ' + signVaultToken() } }),
      (await ask('/api/games/scores'))[0], (await ask('/api/health'))[0],
    ];
    process.stdout.write('\\n' + JSON.stringify(out) + '\\n', () => process.exit(0));`);
  const off = [503, 'The scoreboard is not available right now.'];
  assert.deepEqual(JSON.parse(said), [off, off, off, off, 200, 200]);
});

test('with 100,000 lines no list reads a whole table', async () => {
  const { SQL, SHOWN, readBoard, listsOf, ownerLines, saveScore, weekOf } = await import('../../services/games/boardStore.js');
  const { BOARDS } = await import('../../services/games/boards.js');
  const { db } = await import('../../services/aiVideo/db.js');
  const games = Object.keys(BOARDS); const modes = ['Easy', 'Medium', 'Hard'];
  const week = weekOf(); const PLAYERS = 2000;
  db.transaction(() => {
    const player = db.prepare('INSERT INTO scoreboard_players (keyHash, number, createdAt) VALUES (?, ?, ?)');
    for (let i = 0; i < PLAYERS; i++) { const hash = Buffer.alloc(32); hash.writeUInt32BE(i + 1); player.run(hash, 10 + (i % 90), '2026-01-01T00:00:00.000Z'); }
    const line = db.prepare(`INSERT INTO scoreboard_lines (playerId, game, difficulty, level, kind, figure, best, bestSeconds, bestRank, bestAt, week, weekBest, weekSeconds, weekRank, weekAt, createdAt, updatedAt)
      VALUES (@p, @game, @difficulty, '', 'points', 'kwame', @v, 60, -@v, @at, @week, @v, 60, -@v, @at, @at, @at)`);
    const lists = games.flatMap((game) => modes.map((difficulty) => ({ game, difficulty })));
    for (let i = 0; i < 100_000; i++) {
      const list = lists[i % lists.length];
      line.run({ ...list, p: 1 + Math.floor(i / lists.length), v: 1 + ((i * 7919) % 100_003), week: i % 3 ? week : '2026-01-05', at: new Date(1.767e12 + i * 1000).toISOString() });
    }
  })();
  db.exec('ANALYZE');
  assert.equal(db.prepare('SELECT COUNT(*) FROM scoreboard_lines').pluck().get(), 100_000);

  const list = { game: 'galaga', difficulty: 'Medium', level: '', kind: 'points' };
  const words = { ...list, week, playerId: 5, rank: -500, at: '2026-06-01', now: new Date().toISOString(), limit: 51, offset: 0 };
  const plans = {};
  for (const [name, sql] of Object.entries(SQL)) {
    const used = Object.fromEntries([...new Set([...sql.matchAll(/@(\w+)/g)].map((m) => m[1]))].map((k) => [k, words[k]]));
    const plan = db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...(sql.includes('?') ? [Buffer.alloc(32)] : [used])).map((r) => r.detail);
    plans[name] = plan;
    assert.ok(!plan.some((step) => /^SCAN (?!CONSTANT)|TEMP B-TREE/.test(step)), `${name}: ${plan.join(' | ')}`);
  }
  assert.match(plans['top:week'][0], /SEARCH l USING INDEX idx_scoreboard_week \(game=\? AND difficulty=\? AND level=\? AND kind=\? AND week=\?\)/);
  assert.match(plans['top:all'][0], /SEARCH l USING INDEX idx_scoreboard_all_time \(game=\? AND difficulty=\? AND level=\? AND kind=\?\)/);
  assert.match(plans.ownerNew[0], /idx_scoreboard_new /); assert.match(plans.ownerGameNew[0], /idx_scoreboard_game_new /);

  const time = async (what) => { const t = []; let out; for (let i = 0; i < 25; i++) { const from = performance.now(); out = await what(i); t.push(performance.now() - from); } return { out, ms: t.sort((a, b) => a - b)[12] }; };
  const seen = {
    'the window, this week': await time(() => readBoard(list, 'week', 'x'.repeat(32))),
    'the window, all time': await time(() => readBoard(list, 'all', 'x'.repeat(32))),
    'sending a score': await time((i) => saveScore(list, { key: 'x'.repeat(32), figure: 'kwame', value: 10 + i, seconds: 60, rank: -(10 + i) })),
    'Settings, all lists': await time(() => listsOf(games)),
    'Settings, newest of a game': await time(() => ownerLines({ game: 'galaga', limit: 50, offset: 0 })),
    'Settings, newest of all': await time(() => ownerLines({ limit: 50, offset: 0 })),
    'Settings, one list from the top': await time(() => ownerLines({ game: 'galaga', list, limit: 50, offset: 0 })),
  };
  assert.equal(seen['the window, all time'].out.lines.length, SHOWN);
  assert.equal(seen['Settings, all lists'].out.length, games.length * 3);
  if (process.env.SHOW_PLANS) { for (const [n, p] of Object.entries(plans)) console.log(`${n}: ${p.join(' | ')}`); for (const [n, { ms }] of Object.entries(seen)) console.log(`${n}: ${ms.toFixed(2)} ms`); }
  for (const [name, { ms }] of Object.entries(seen)) assert.ok(ms < (name === 'Settings, all lists' ? 250 : 40), `${name}: ${ms} ms`);
});
