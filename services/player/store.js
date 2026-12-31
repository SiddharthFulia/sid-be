// The accounts of players: who they are, where they are logged in, what they have
// saved and what they have reached. Every question to these tables is in here.
//
// No mail address, no telephone number, no network address. A password, a restore
// code and the key in a cookie are only here as hashes.
//
// If the tables can't be made, the server runs on without accounts: every function
// here then throws PlayerError 503.

import { db } from '../aiVideo/db.js';
import logger from '../../helpers/logger.js';
import { assertRoom } from '../diskRoom.js';
import { PlayerError } from './errors.js';
import { LIMITS, isBetter, taken } from './rules.js';

const DAY = 86_400_000;

// What an account shows of itself (games, results, bytes, seconds) is counted when
// something is saved, not when somebody looks. player_totals and player_days are the
// same for everybody together. An id is never used a second time, so nothing that is
// late can reach the next one.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS player_accounts (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    handle     TEXT    NOT NULL UNIQUE CHECK (length(handle) BETWEEN 3 AND 20 AND handle NOT GLOB '*[^a-z0-9._-]*'),
    name       TEXT    NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
    bare       TEXT    NOT NULL CHECK (length(bare) BETWEEN 1 AND 80),
    figure     TEXT    NOT NULL DEFAULT '' CHECK (length(figure) <= 20),
    passHash   BLOB    NOT NULL CHECK (length(passHash) = 32),
    passSalt   BLOB    NOT NULL CHECK (length(passSalt) = 16),
    passCost   TEXT    NOT NULL CHECK (length(passCost) BETWEEN 1 AND 40),
    codeHash   BLOB    NOT NULL CHECK (length(codeHash) = 32),
    games      INTEGER NOT NULL DEFAULT 0 CHECK (games >= 0),
    results    INTEGER NOT NULL DEFAULT 0 CHECK (results >= 0),
    bytes      INTEGER NOT NULL DEFAULT 0 CHECK (bytes >= 0),
    seconds    INTEGER NOT NULL DEFAULT 0 CHECK (seconds >= 0),
    createdAt  TEXT    NOT NULL,
    updatedAt  TEXT    NOT NULL,
    seenAt     TEXT    NOT NULL CHECK (length(seenAt) = 10)
  );
  CREATE INDEX IF NOT EXISTS idx_player_accounts_bare ON player_accounts(bare);
  CREATE INDEX IF NOT EXISTS idx_player_accounts_seen ON player_accounts(seenAt);
  CREATE INDEX IF NOT EXISTS idx_player_accounts_time ON player_accounts(seconds);

  CREATE TABLE IF NOT EXISTS player_sessions (
    tokenHash  BLOB    PRIMARY KEY NOT NULL CHECK (length(tokenHash) = 32),
    playerId   INTEGER NOT NULL REFERENCES player_accounts(id) ON DELETE CASCADE,
    createdAt  TEXT    NOT NULL,
    seenAt     TEXT    NOT NULL CHECK (length(seenAt) = 10),
    expiresAt  TEXT    NOT NULL
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS idx_player_sessions_player ON player_sessions(playerId);
  CREATE INDEX IF NOT EXISTS idx_player_sessions_end    ON player_sessions(expiresAt);

  CREATE TABLE IF NOT EXISTS player_saves (
    playerId   INTEGER NOT NULL REFERENCES player_accounts(id) ON DELETE CASCADE,
    key        TEXT    NOT NULL CHECK (length(key) BETWEEN 1 AND 80),
    value      TEXT    NOT NULL CHECK (length(CAST(value AS BLOB)) <= 65536),
    rev        INTEGER NOT NULL CHECK (rev > 0),
    updatedAt  TEXT    NOT NULL,
    PRIMARY KEY (playerId, key)
  );

  CREATE TABLE IF NOT EXISTS player_results (
    playerId   INTEGER NOT NULL REFERENCES player_accounts(id) ON DELETE CASCADE,
    game       TEXT    NOT NULL CHECK (length(game) BETWEEN 1 AND 40),
    difficulty TEXT    NOT NULL CHECK (length(difficulty) <= 20),
    level      TEXT    NOT NULL CHECK (length(level) <= 20),
    kind       TEXT    NOT NULL CHECK (kind IN ('points', 'time', 'moves', 'strokes', 'stars', 'streak')),
    best       INTEGER NOT NULL CHECK (best >= 0),
    seconds    INTEGER NOT NULL CHECK (seconds >= 0),
    plays      INTEGER NOT NULL CHECK (plays > 0),
    firstAt    TEXT    NOT NULL,
    bestAt     TEXT    NOT NULL,
    updatedAt  TEXT    NOT NULL,
    PRIMARY KEY (playerId, game, difficulty, level, kind)
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS idx_player_results_new ON player_results(playerId, updatedAt DESC);

  CREATE TABLE IF NOT EXISTS player_totals (
    id         INTEGER PRIMARY KEY CHECK (id = 1),
    accounts   INTEGER NOT NULL CHECK (accounts >= 0),
    bytes      INTEGER NOT NULL CHECK (bytes >= 0)
  );
  CREATE TABLE IF NOT EXISTS player_days (
    day        TEXT    PRIMARY KEY NOT NULL CHECK (length(day) = 10),
    joined     INTEGER NOT NULL CHECK (joined >= 0)
  ) WITHOUT ROWID;
`;

const LINE = 'game, difficulty, level, kind, best, seconds, plays, firstAt, bestAt';
const ONE_LINE = 'playerId = @playerId AND game = @game AND difficulty = @difficulty AND level = @level AND kind = @kind';

export const SQL = {
  byHandle: 'SELECT * FROM player_accounts WHERE handle = ?',
  account: 'SELECT * FROM player_accounts WHERE id = ?',
  bySession: `SELECT a.*, s.seenAt AS sessionSeenAt FROM player_sessions s JOIN player_accounts a ON a.id = s.playerId WHERE s.tokenHash = @tokenHash AND s.expiresAt > @now`,
  sessions: 'SELECT createdAt, seenAt, expiresAt FROM player_sessions WHERE playerId = ?',
  sessionCount: 'SELECT COUNT(*) FROM player_sessions WHERE playerId = ?',
  save: 'SELECT value, rev, octet_length(value) AS bytes FROM player_saves WHERE playerId = ? AND key = ?',
  saves: 'SELECT key, value, rev FROM player_saves WHERE playerId = ? ORDER BY key',
  savesSize: 'SELECT COUNT(*) AS saves, COALESCE(SUM(octet_length(value)), 0) AS bytes FROM player_saves WHERE playerId = ?',
  result: `SELECT ${LINE} FROM player_results WHERE ${ONE_LINE}`,
  results: `SELECT ${LINE} FROM player_results WHERE playerId = ? ORDER BY updatedAt DESC`,
  resultsSize: 'SELECT COUNT(*) AS results, COUNT(DISTINCT game) AS games FROM player_results WHERE playerId = ?',
  totals: 'SELECT accounts, bytes FROM player_totals WHERE id = 1',
};
const CHANGES = {
  // Only while the password is still the one that was checked: checking takes a while.
  samePassword: 'SELECT 1 FROM player_accounts WHERE id = @id AND passHash = @passHash',
  addAccount: `INSERT INTO player_accounts (handle, name, bare, figure, passHash, passSalt, passCost, codeHash, createdAt, updatedAt, seenAt)
    VALUES (@handle, @name, @bare, @figure, @passHash, @passSalt, @passCost, @codeHash, @at, @at, @day) ON CONFLICT (handle) DO NOTHING`,
  setProfile: 'UPDATE player_accounts SET name = @name, bare = @bare, figure = @figure, updatedAt = @at WHERE id = @id',
  setPassword: 'UPDATE player_accounts SET passHash = @passHash, passSalt = @passSalt, passCost = @passCost, updatedAt = @at WHERE id = @id AND passHash = @was',
  setBoth: 'UPDATE player_accounts SET passHash = @passHash, passSalt = @passSalt, passCost = @passCost, codeHash = @codeHash, updatedAt = @at WHERE id = @id AND codeHash = @was',
  seen: 'UPDATE player_accounts SET seenAt = @day WHERE id = @id AND seenAt <> @day',
  setBytes: 'UPDATE player_accounts SET bytes = @bytes WHERE id = @id',
  setResults: 'UPDATE player_accounts SET games = @games, results = @results WHERE id = @id',
  addSeconds: 'UPDATE player_accounts SET seconds = seconds + @seconds WHERE id = @id',
  dropAccount: 'DELETE FROM player_accounts WHERE id = ?',
  addSession: 'INSERT INTO player_sessions (tokenHash, playerId, createdAt, seenAt, expiresAt) VALUES (@tokenHash, @id, @at, @day, @end)',
  renewSession: 'UPDATE player_sessions SET seenAt = @day, expiresAt = @end WHERE tokenHash = @tokenHash',
  dropSession: 'DELETE FROM player_sessions WHERE tokenHash = ?',
  dropSessions: 'DELETE FROM player_sessions WHERE playerId = ?',
  // Those not used for the longest time go, never the one that was just made.
  dropOldest: `DELETE FROM player_sessions WHERE tokenHash IN (SELECT tokenHash FROM player_sessions
    WHERE playerId = @id AND tokenHash <> @tokenHash ORDER BY seenAt DESC, createdAt DESC LIMIT -1 OFFSET ${LIMITS.sessions - 1})`,
  dropEnded: 'DELETE FROM player_sessions WHERE expiresAt <= ?',
  putSave: `INSERT INTO player_saves (playerId, key, value, rev, updatedAt) VALUES (@playerId, @key, @value, @rev, @at)
    ON CONFLICT (playerId, key) DO UPDATE SET value = @value, rev = @rev, updatedAt = @at`,
  dropSave: 'DELETE FROM player_saves WHERE playerId = ? AND key = ?',
  addResult: `INSERT INTO player_results (playerId, game, difficulty, level, kind, best, seconds, plays, firstAt, bestAt, updatedAt)
    VALUES (@playerId, @game, @difficulty, @level, @kind, @value, @seconds, 1, @at, @at, @at)`,
  setBest: `UPDATE player_results SET best = @value, seconds = @seconds, bestAt = @at, plays = plays + 1, updatedAt = @at WHERE ${ONE_LINE}`,
  addPlay: `UPDATE player_results SET plays = plays + 1, updatedAt = @at WHERE ${ONE_LINE}`,
  addTotals: 'UPDATE player_totals SET accounts = accounts + @accounts, bytes = bytes + @bytes WHERE id = 1',
  addJoined: 'INSERT INTO player_days (day, joined) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET joined = joined + 1',
};

let q = null;
try {
  db.exec(SCHEMA);
  q = Object.fromEntries(Object.entries({ ...SQL, ...CHANGES }).map(([name, sql]) => [name, db.prepare(sql)]));
  q.sessionCount.pluck();
  db.prepare('INSERT INTO player_totals (id, accounts, bytes) VALUES (1, 0, 0) ON CONFLICT (id) DO NOTHING').run();
  // Both are counted in the same transaction as what they count. Should they ever be wrong, this mends them.
  db.prepare(`UPDATE player_totals SET accounts = c.accounts, bytes = c.bytes FROM (SELECT COUNT(*) AS accounts, COALESCE(SUM(bytes), 0) AS bytes FROM player_accounts) c
    WHERE player_totals.accounts <> c.accounts OR player_totals.bytes <> c.bytes`).run();
} catch (err) {
  q = null;
  logger.error('The tables of the players could not be made, accounts stay off', err.message);
}

export const available = () => q !== null;
export const need = () => { if (!q) throw new PlayerError(503, 'NOT_AVAILABLE', 'Accounts are not available right now. You can play as a guest.'); };

// One transaction. What it deletes or overwrites is blanked in the file as well:
// SQLite would only mark the place as free and leave the old text standing there.
const change = (work) => {
  const inOne = db.transaction(work);
  return (...args) => {
    need();
    db.pragma('secure_delete = ON');
    try { return inOne.immediate(...args); } finally { db.pragma('secure_delete = OFF'); }
  };
};
const times = (now) => { const at = new Date(now).toISOString(); return { at, day: at.slice(0, 10), end: new Date(now + LIMITS.sessionDays * DAY).toISOString() }; };
const FULL_DISK = { message: 'The server is short of room, so it can\'t keep anything new right now. What is saved stays.' };

// ── Accounts ────────────────────────────────────────────────────

/** Also asks: is there a place at all? Before a password is hashed, and again when the account is made. */
export function assertPlace(handle) {
  need();
  assertRoom(0, FULL_DISK);
  if (q.byHandle.get(handle)) throw taken();
  if (q.totals.get().accounts >= LIMITS.accounts) throw new PlayerError(503, 'NO_PLACE', 'No new accounts can be made right now. You can play as a guest.');
}
export const byHandle = (handle) => { need(); return handle ? q.byHandle.get(handle) : undefined; };

function openSession(id, tokenHash, now) {
  const at = times(now);
  q.dropEnded.run(at.at);
  q.addSession.run({ id, tokenHash, ...at });
  q.dropOldest.run({ id, tokenHash });
  q.seen.run({ id, day: at.day });
  return q.account.get(id);
}

export const addAccount = change((account, tokenHash, now) => {
  assertPlace(account.handle);
  const at = times(now);
  const { changes, lastInsertRowid } = q.addAccount.run({ ...account, ...at });
  if (!changes) throw taken();
  q.addTotals.run({ accounts: 1, bytes: 0 });
  q.addJoined.run(at.day);
  return openSession(Number(lastInsertRowid), tokenHash, now);
});

/** `old` is the session this browser had until now, of whatever account. */
export const logIn = change(({ id, passHash }, tokenHash, old, now) => {
  if (!q.samePassword.get({ id, passHash })) return null;
  if (old) q.dropSession.run(old);
  return openSession(id, tokenHash, now);
});
export const logOut = change((tokenHash) => { q.dropSession.run(tokenHash); });

/** A new password. Everybody who is logged in has to do so again, except the one who asked. */
export const setPassword = change(({ id, passHash: was }, password, tokenHash, now) => {
  if (!q.setPassword.run({ id, was, ...password, at: times(now).at }).changes) return null;
  q.dropSessions.run(id);
  return openSession(id, tokenHash, now);
});
/** The same with a restore code, which is used up by this. */
export const restore = change(({ id, codeHash: was }, password, codeHash, tokenHash, now) => {
  if (!q.setBoth.run({ id, was, codeHash, ...password, at: times(now).at }).changes) return null;
  q.dropSessions.run(id);
  return openSession(id, tokenHash, now);
});

export const setProfile = change((id, { name, bare, figure }, now) => { q.setProfile.run({ id, name, bare, figure, at: times(now).at }); return q.account.get(id); });

const drop = ({ id, bytes }) => { q.dropAccount.run(id); q.addTotals.run({ accounts: -1, bytes: -bytes }); };
const dropChecked = change(({ id, passHash }) => {
  if (!q.samePassword.get({ id, passHash })) return false;
  drop(q.account.get(id));
  return true;
});
const dropAny = change((handle) => {
  const account = q.byHandle.get(handle);
  if (account) drop(account);
  return account !== undefined;
});

// What was deleted still stands in the write-ahead log until that is written into
// the file and cut off. Whoever is reading at that moment is waited for later.
function emptyLog(tries = 10) {
  const usual = db.pragma('busy_timeout', { simple: true });
  let busy = 1;
  try { db.pragma('busy_timeout = 50'); [{ busy }] = db.pragma('wal_checkpoint(TRUNCATE)'); } catch { /* the next checkpoint does it */ } finally { db.pragma(`busy_timeout = ${usual}`); }
  if (busy && tries > 1) setTimeout(emptyLog, 60_000, tries - 1).unref();
}
/** The only two places where an account ends: by the player, and by the owner. Everything that belongs to it goes with it. */
export const removeAccount = (account) => { const gone = dropChecked(account); if (gone) setImmediate(emptyLog); return gone; };
export const removeByOwner = (handle) => { const gone = dropAny(handle); if (gone) setImmediate(emptyLog); return gone; };

// ── Sessions ────────────────────────────────────────────────────

/** The account of a session, or undefined. */
export const bySession = (tokenHash, now) => { need(); return q.bySession.get({ tokenHash, now: new Date(now).toISOString() }); };

const renewIt = change((id, tokenHash, now) => { const at = times(now); q.renewSession.run({ tokenHash, ...at }); q.seen.run({ id, day: at.day }); });
/** Once a day a session in use gets its 180 days again. True when it did. */
export function renew(account, tokenHash, now) {
  if (account.sessionSeenAt === times(now).day) return false;
  try { renewIt(account.id, tokenHash, now); return true; } catch (err) { logger.warn('A session of a player could not be renewed', err.message); return false; }
}
export const sessionsOf = (id) => q.sessions.all(id);

// ── Saves ───────────────────────────────────────────────────────

export const savesOf = (id) => { need(); return Object.fromEntries(q.saves.all(id).map(({ key, value, rev }) => [key, { value, rev }])); };

/**
 * Takes what was changed in one browser. What somebody else has changed since
 * (`rev` is not the one that was last seen) is not overwritten, it comes back.
 * A rev is the time of saving, so it never comes again after a key was deleted.
 */
const putSavesTx = change((id, changes, now) => {
  const saved = {}, conflicts = {}, at = times(now).at;
  for (const { key, value, rev } of changes) {
    const kept = q.save.get(id, key);
    if (kept ? kept.value === value : value === null) saved[key] = kept?.rev ?? 0;
    else if (rev !== (kept?.rev ?? 0)) conflicts[key] = kept ? { value: kept.value, rev: kept.rev } : { value: null, rev: 0 };
    else if (value === null) { q.dropSave.run(id, key); saved[key] = 0; }
    else {
      saved[key] = Math.max(now, (kept?.rev ?? 0) + 1);
      q.putSave.run({ playerId: id, key, value, rev: saved[key], at });
    }
  }
  const was = q.account.get(id).bytes, { saves, bytes } = q.savesSize.get(id);
  if (bytes > was) {
    assertRoom(0, FULL_DISK);
    if (bytes > LIMITS.ownBytes) throw new PlayerError(413, 'FULL', 'This account has no more room for progress. What is saved stays.');
    if (q.totals.get().bytes + bytes - was > LIMITS.allBytes) throw new PlayerError(507, 'ALL_FULL', 'There is no room for new progress right now. What is saved stays.');
  }
  if (saves > LIMITS.saves) throw new PlayerError(413, 'FULL', 'This account has no more room for progress. What is saved stays.');
  if (bytes !== was) { q.setBytes.run({ id, bytes }); q.addTotals.run({ accounts: 0, bytes: bytes - was }); }
  return { saved, conflicts };
});
export const putSaves = (id, changes, now = Date.now()) => putSavesTx(id, changes, now);

// ── Results ─────────────────────────────────────────────────────

export const resultsOf = (id) => { need(); return q.results.all(id); };

const putResultsTx = change((playerId, results, now) => {
  const at = times(now).at;
  let isNew = false;
  for (const result of results) {
    const line = { playerId, at, ...result }, was = q.result.get(line);
    if (!was) { if (!isNew) assertRoom(0, FULL_DISK); q.addResult.run(line); isNew = true; } else if (isBetter(result.kind, result, was)) q.setBest.run(line); else q.addPlay.run(line);
  }
  if (isNew) {
    const size = q.resultsSize.get(playerId);
    if (size.results > LIMITS.results) throw new PlayerError(413, 'FULL', 'This account has no more room for results. What is saved stays.');
    q.setResults.run({ id: playerId, ...size });
  }
  q.addSeconds.run({ id: playerId, seconds: results.reduce((sum, r) => sum + r.seconds, 0) });
  const lines = new Map(results.map((r) => [JSON.stringify([r.game, r.difficulty, r.level, r.kind]), r]));
  return [...lines.values()].map((r) => q.result.get({ playerId, ...r }));
});
export const putResults = (id, results, now = Date.now()) => putResultsTx(id, results, now);
