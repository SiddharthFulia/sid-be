// The accounts of players: who they are, where they are logged in, what they have
// saved and what they have reached. Every question to these tables is in here, except
// those of the owner's page (owner.js).
//
// No mail address, no telephone number, no network address. A password, a restore
// code and the key in a cookie are only here as hashes, and those in two tables that
// nothing else opens: player_secrets and player_sessions. The database view of the
// owner (services/admin/dbExplorer.js) refuses both.
//
// The tables are only made after a good copy of the database (services/dbCopies). Until
// then, and if they can't be made, the server runs on without accounts: every function
// here throws PlayerError 503, and the next request asks again. When they are there and a
// later version wants one more, or an index, only what needs the new one waits for a copy.

import { db } from '../aiVideo/db.js';
import logger from '../../helpers/logger.js';
import { mayAddTables } from '../dbCopies/index.js';
import { assertRoom } from '../diskRoom.js';
import { forgetPlayer, likedBy, whoHash } from '../games/likes.js';
import { PlayerError } from './errors.js';
import { LIMITS, isBetter, taken } from './rules.js';

const DAY = 86_400_000;

// What an account shows of itself (games, results, bytes, seconds) is counted when
// something is saved, not when somebody looks. playedToday is there for the ceiling of
// a day (LIMITS.daySeconds). player_totals and player_days are the same for everybody
// together. An id is never used a second time, so nothing that is late can reach the
// next one.
// An account that nobody came back to after the day it was made on, and that keeps
// nothing. The words have to be the same in the index and in the question to it.
const UNUSED = 'results = 0 AND bytes = 0 AND seconds = 0 AND updatedAt = createdAt AND seenAt = substr(createdAt, 1, 10)';
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS player_accounts (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    handle     TEXT    NOT NULL UNIQUE CHECK (length(handle) BETWEEN 3 AND 20 AND handle NOT GLOB '*[^a-z0-9._-]*'),
    name       TEXT    NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
    bare       TEXT    NOT NULL CHECK (length(bare) BETWEEN 1 AND 80),
    figure     TEXT    NOT NULL DEFAULT '' CHECK (length(figure) <= 20),
    games      INTEGER NOT NULL DEFAULT 0 CHECK (games >= 0),
    results    INTEGER NOT NULL DEFAULT 0 CHECK (results >= 0),
    bytes      INTEGER NOT NULL DEFAULT 0 CHECK (bytes >= 0),
    seconds    INTEGER NOT NULL DEFAULT 0 CHECK (seconds >= 0),
    playedDay  TEXT    NOT NULL DEFAULT '' CHECK (length(playedDay) IN (0, 10)),
    playedToday INTEGER NOT NULL DEFAULT 0 CHECK (playedToday >= 0),
    createdAt  TEXT    NOT NULL,
    updatedAt  TEXT    NOT NULL,
    seenAt     TEXT    NOT NULL CHECK (length(seenAt) = 10)
  );
  CREATE INDEX IF NOT EXISTS idx_player_accounts_bare ON player_accounts(bare);
  CREATE INDEX IF NOT EXISTS idx_player_accounts_seen ON player_accounts(seenAt);
  CREATE INDEX IF NOT EXISTS idx_player_accounts_time ON player_accounts(seconds);
  CREATE INDEX IF NOT EXISTS idx_player_accounts_unused ON player_accounts(createdAt) WHERE ${UNUSED};

  CREATE TABLE IF NOT EXISTS player_secrets (
    playerId   INTEGER PRIMARY KEY REFERENCES player_accounts(id) ON DELETE CASCADE,
    passHash   BLOB    NOT NULL CHECK (length(passHash) = 32),
    passSalt   BLOB    NOT NULL CHECK (length(passSalt) = 16),
    passCost   TEXT    NOT NULL CHECK (length(passCost) BETWEEN 1 AND 40),
    codeHash   BLOB    NOT NULL CHECK (length(codeHash) = 32)
  );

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

  CREATE TABLE IF NOT EXISTS player_totals (
    id         INTEGER PRIMARY KEY CHECK (id = 1),
    accounts   INTEGER NOT NULL CHECK (accounts >= 0),
    bytes      INTEGER NOT NULL CHECK (bytes >= 0),
    results    INTEGER NOT NULL CHECK (results >= 0)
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
  secrets: 'SELECT playerId AS id, passHash, passSalt, passCost, codeHash FROM player_secrets WHERE playerId = ?',
  bySession: `SELECT a.*, s.seenAt AS sessionSeenAt FROM player_sessions s JOIN player_accounts a ON a.id = s.playerId WHERE s.tokenHash = @tokenHash AND s.expiresAt > @now`,
  sessions: 'SELECT createdAt, seenAt, expiresAt FROM player_sessions WHERE playerId = ?',
  save: 'SELECT value, rev, octet_length(value) AS bytes FROM player_saves WHERE playerId = ? AND key = ?',
  saves: 'SELECT key, value, rev, updatedAt FROM player_saves WHERE playerId = ? ORDER BY key',
  savesSize: 'SELECT COUNT(*) AS saves, COALESCE(SUM(octet_length(value)), 0) AS bytes FROM player_saves WHERE playerId = ?',
  result: `SELECT ${LINE} FROM player_results WHERE ${ONE_LINE}`,
  // The lines of one player lie next to each other, at most 3,000: sorting them is faster than an index of its own.
  results: `SELECT ${LINE} FROM player_results WHERE playerId = ? ORDER BY updatedAt DESC`,
  resultsSize: 'SELECT COUNT(*) AS results, COUNT(DISTINCT game) AS games FROM player_results WHERE playerId = ?',
  totals: 'SELECT accounts, bytes, results FROM player_totals WHERE id = 1',
  // Left to itself SQLite takes the index of the seconds, where most accounts of a quiet site have 0.
  unused: `SELECT id FROM player_accounts a INDEXED BY idx_player_accounts_unused WHERE ${UNUSED} AND createdAt < ? AND NOT EXISTS (SELECT 1 FROM player_saves WHERE playerId = a.id)
    AND NOT EXISTS (SELECT 1 FROM player_results WHERE playerId = a.id) ORDER BY createdAt LIMIT 200`,
};
export const CHANGES = {
  // Only while the password is still the one that was checked: checking takes a while.
  samePassword: 'SELECT 1 FROM player_secrets WHERE playerId = @id AND passHash = @passHash',
  addAccount: `INSERT INTO player_accounts (handle, name, bare, figure, createdAt, updatedAt, seenAt)
    VALUES (@handle, @name, @bare, @figure, @at, @at, @day) ON CONFLICT (handle) DO NOTHING`,
  addSecrets: 'INSERT INTO player_secrets (playerId, passHash, passSalt, passCost, codeHash) VALUES (@id, @passHash, @passSalt, @passCost, @codeHash)',
  setProfile: 'UPDATE player_accounts SET name = @name, bare = @bare, figure = @figure, updatedAt = @at WHERE id = @id',
  setPassword: 'UPDATE player_secrets SET passHash = @passHash, passSalt = @passSalt, passCost = @passCost WHERE playerId = @id AND passHash = @was',
  setBoth: 'UPDATE player_secrets SET passHash = @passHash, passSalt = @passSalt, passCost = @passCost, codeHash = @codeHash WHERE playerId = @id AND codeHash = @was',
  setCode: 'UPDATE player_secrets SET codeHash = @codeHash WHERE playerId = @id AND codeHash = @was AND passHash = @passHash',
  seen: 'UPDATE player_accounts SET seenAt = @day WHERE id = @id AND seenAt <> @day',
  used: 'UPDATE player_accounts SET updatedAt = @at WHERE id = @id',
  setBytes: 'UPDATE player_accounts SET bytes = @bytes WHERE id = @id',
  setResults: 'UPDATE player_accounts SET games = @games, results = @results WHERE id = @id',
  addSeconds: 'UPDATE player_accounts SET seconds = seconds + @seconds, playedDay = @day, playedToday = @today WHERE id = @id',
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
  addTotals: 'UPDATE player_totals SET accounts = accounts + @accounts, bytes = bytes + @bytes, results = results + @results WHERE id = 1',
  addJoined: 'INSERT INTO player_days (day, joined) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET joined = joined + 1',
};

const OWN = JSON.stringify([...SCHEMA.matchAll(/CREATE (?:TABLE|INDEX) IF NOT EXISTS (\w+)/g)].map(([, name]) => name));
const missing = db.prepare('SELECT COUNT(*) FROM json_each(?) WHERE value NOT IN (SELECT name FROM sqlite_master)').pluck();
// The first version makes all its tables in one step, so where this one is, the others are too.
const areThere = db.prepare("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'player_accounts'").pluck();

let q = null, whole = false;           // whole: nothing is missing any more
let failed = null;                     // { at, message } of the last error, so that not every request tries and writes it into the log
/** Are there accounts? Makes what is missing as soon as that is allowed. */
export function available() {
  if (whole) return true;
  if (failed && Math.abs(Date.now() - failed.at) < 60_000) return q !== null;
  try {
    if (!q && areThere.get()) q = open();
    if (missing.get(OWN)) {
      if (!mayAddTables()) return q !== null;
      db.transaction(() => db.exec(SCHEMA)).immediate();
      logger.info(`Players: ${q ? 'what was new' : 'the tables'} could be made after a good copy`);
      q = open();
    }
    whole = true;
  } catch (err) {
    if (failed?.message !== err.message) logger.error(`The tables of the players could not be made or opened, ${q ? 'what is new waits' : 'accounts stay off'}`, err.message);
    failed = { at: Date.now(), message: err.message };
  }
  return q !== null;
}
const notYet = () => new PlayerError(503, 'NOT_AVAILABLE', 'This is not available right now. Try again later.');
/** The questions, ready to be asked. One about something that isn't made yet says so when it is asked. */
function open() {
  const all = {};
  for (const [name, sql] of Object.entries({ ...SQL, ...CHANGES })) {
    try { all[name] = db.prepare(sql); } catch (err) {
      if (!/^no such (table|index|column)/.test(err.message)) throw err;
      Object.defineProperty(all, name, { get() { throw notYet(); } });
    }
  }
  db.prepare('INSERT INTO player_totals (id, accounts, bytes, results) VALUES (1, 0, 0, 0) ON CONFLICT (id) DO NOTHING').run();
  // All are counted in the same transaction as what they count. Should they ever be wrong, this mends them.
  db.prepare(`UPDATE player_totals SET accounts = c.accounts, bytes = c.bytes, results = c.results
    FROM (SELECT COUNT(*) AS accounts, COALESCE(SUM(bytes), 0) AS bytes, COALESCE(SUM(results), 0) AS results FROM player_accounts) c
    WHERE player_totals.accounts <> c.accounts OR player_totals.bytes <> c.bytes OR player_totals.results <> c.results`).run();
  return all;
}
available();

export const need = () => { if (!available()) throw new PlayerError(503, 'NOT_AVAILABLE', 'Accounts are not available right now. You can play as a guest.'); };

// One transaction. What it deletes or overwrites is blanked in the file as well:
// SQLite would only mark the place as free and leave the old text standing there.
// Older copies of a row elsewhere in the file it doesn't reach: db/schema/player.md.
const change = (work) => {
  const inOne = db.transaction(work);
  return (...args) => {
    need();
    db.pragma('secure_delete = ON');
    try { return inOne.immediate(...args); } finally { db.pragma('secure_delete = OFF'); }
  };
};
const times = (now) => { const at = new Date(now).toISOString(); return { at, day: at.slice(0, 10), end: new Date(now + LIMITS.sessionDays * DAY).toISOString() }; };
const NO_DISK = 'The server is short of room, so it can\'t keep anything new right now. What is saved stays.';
const hasDisk = () => { try { assertRoom(0); return true; } catch { return false; } };

// ── Accounts ────────────────────────────────────────────────────

const isFull = () => q.totals.get().accounts >= LIMITS.accounts;
/** Also asks: is there a place at all? Before a password is hashed, and again when the account is made. */
export function assertPlace(handle) {
  need();
  assertRoom(0, { message: NO_DISK });
  if (q.byHandle.get(handle)) throw taken();
  if (isFull()) throw new PlayerError(503, 'NO_PLACE', 'No new accounts can be made right now. You can play as a guest.');
}
export const byHandle = (handle) => { need(); return handle ? q.byHandle.get(handle) : undefined; };
export const byNumber = (id) => { need(); return q.account.get(id); };
/** { id, passHash, passSalt, passCost, codeHash }, only for whoever checks a password or a code. */
export const secretsOf = (account) => (account ? q.secrets.get(account.id) : undefined);

/** `old` is the session this browser had until now, of whatever account. Nobody could log it out any more. */
function openSession(id, tokenHash, now, old) {
  const at = times(now);
  if (old) q.dropSession.run(old);
  q.dropEnded.run(at.at);
  q.addSession.run({ id, tokenHash, ...at });
  q.dropOldest.run({ id, tokenHash });
  q.seen.run({ id, day: at.day });
  return q.account.get(id);
}

export const addAccount = change((account, secrets, tokenHash, old, now) => {
  assertPlace(account.handle);
  const at = times(now);
  const { changes, lastInsertRowid } = q.addAccount.run({ ...account, ...at });
  if (!changes) throw taken();
  const id = Number(lastInsertRowid);
  q.addSecrets.run({ id, ...secrets });
  q.addTotals.run({ accounts: 1, bytes: 0, results: 0 });
  q.addJoined.run(at.day);
  return openSession(id, tokenHash, now, old);
});

export const logIn = change(({ id, passHash }, tokenHash, old, now) => {
  if (!q.samePassword.get({ id, passHash })) return null;
  return openSession(id, tokenHash, now, old);
});
export const logOut = change((tokenHash) => { q.dropSession.run(tokenHash); });

/** A new password. Everybody who is logged in has to do so again, except the one who asked. */
export const setPassword = change(({ id, passHash: was }, password, tokenHash, now) => {
  if (!q.setPassword.run({ id, was, ...password }).changes) return null;
  q.dropSessions.run(id);
  return openSession(id, tokenHash, now);
});
/** The same with a restore code, which is used up by this. */
export const restore = change(({ id, codeHash: was }, password, codeHash, tokenHash, old, now) => {
  if (!q.setBoth.run({ id, was, codeHash, ...password }).changes) return null;
  q.dropSessions.run(id);
  return openSession(id, tokenHash, now, old);
});
/** A new restore code. False when the password or the code has changed meanwhile. */
export const setCode = change(({ id, passHash, codeHash: was }, codeHash) => q.setCode.run({ id, passHash, was, codeHash }).changes > 0);

export const setProfile = change((id, { name, bare, figure }, now) => { q.setProfile.run({ id, name, bare, figure, at: times(now).at }); return q.account.get(id); });

// Its likes go in the same transaction, so either all of an account is gone or nothing.
const drop = ({ id, bytes, results }) => { q.dropAccount.run(id); q.addTotals.run({ accounts: -1, bytes: -bytes, results: -results }); forgetPlayer(id); };
const dropChecked = change(({ id, passHash }) => {
  if (!q.samePassword.get({ id, passHash })) return false;
  drop(q.account.get(id));
  return true;
});
const dropAny = change((id) => {
  const account = q.account.get(id);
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
/** The first two of three places where an account ends: by the player, and by the owner. Everything that belongs to it goes with it. */
export const removeAccount = (account) => { const gone = dropChecked(account); if (gone) setImmediate(emptyLog); return gone; };
export const removeByOwner = (id) => { const gone = dropAny(id); if (gone) setImmediate(emptyLog); return gone; };

const before = (now) => new Date(now - LIMITS.unusedDays * DAY).toISOString();
// A like stands under a hash of the number, which SQL can't work out, so each one is asked
// for. Whoever likes something has used the account: that is noted, and the next search
// doesn't come across it again. Without the tables of the likes nobody can tell, and nobody goes.
const dropUnused = change((now) => {
  let gone = 0;
  for (let round = 0; round < 10 && !gone; round++) {
    const ids = q.unused.pluck().all(before(now));
    for (const id of ids) if (likedBy(whoHash({ account: id })).length) q.used.run({ id, at: times(now).at }); else { drop({ id, bytes: 0, results: 0 }); gone += 1; }
    if (!ids.length) break;
  }
  return gone;
});
/**
 * The third: when every place is taken, those that were never used are given to others,
 * 200 at a time. Not earlier, so that nobody loses an ID that is in nobody's way.
 * What another part of the server keeps for an account by its id has to be asked in dropUnused too.
 */
export function makePlace(now = Date.now()) {
  if (!q || !isFull()) return;
  try {
    if (!q.unused.pluck().get(before(now))) return;
    const many = dropUnused(now);
    if (!many) return;
    setImmediate(emptyLog);
    logger.info(`Players: every place was taken, ${many} accounts that were never used gave up theirs`);
  } catch (err) { logger.warn('Players: no place could be made', err.message); }
}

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
/** The same with the time of each, for the export. */
export const datedSavesOf = (id) => Object.fromEntries(q.saves.all(id).map(({ key, value, rev, updatedAt }) => [key, { value, rev, changedAt: updatedAt }]));

const NO_ROOM = {
  account: 'This account has no more room. What is saved stays.',
  first: 'A new account has less room on its first day. What is saved stays, and the rest can be saved tomorrow.',
  here: 'A lot was saved from here today. What is saved stays, and the rest can be saved tomorrow.',
  all: 'There is no room for anything new right now. What is saved stays.',
};
const isYoung = (account, now) => account.createdAt > times(now - DAY).at;

/**
 * Takes what was changed in one browser. What somebody else has changed since
 * (`rev` is not the one that was last seen) is not overwritten, it comes back.
 * What doesn't fit is left out and named in `refused`; the rest is saved.
 * A rev is the time of saving, so it never comes again after a key was deleted.
 * `room`: how many bytes may be added, and `grown`, how many were.
 */
const putSavesTx = change((id, changes, room, now) => {
  const saved = {}, conflicts = {}, refused = Object.create(null), at = times(now).at;
  const account = q.account.get(id), was = account.bytes, first = isYoung(account, now), size = q.savesSize.get(id), others = q.totals.get().bytes - was;
  let why = null;
  const noRoom = (more, isNew) => {
    if (isNew && size.saves >= LIMITS.saves) return NO_ROOM.account;
    if (more <= 0) return null;
    if (size.bytes + more > LIMITS.ownBytes) return NO_ROOM.account;
    if (first && size.bytes + more > LIMITS.firstBytes) return NO_ROOM.first;
    if (size.bytes - was + more > room) return NO_ROOM.here;
    if (others + size.bytes + more > LIMITS.allBytes && size.bytes + more > LIMITS.littleBytes) return NO_ROOM.all;
    return hasDisk() ? null : NO_DISK;
  };
  // What is deleted makes room for the rest.
  for (const { key, value, rev, no } of [...changes].sort((a, b) => (a.value !== null) - (b.value !== null))) {
    if (no) { refused[key] = no; continue; }
    const kept = q.save.get(id, key);
    if (kept ? kept.value === value : value === null) saved[key] = kept?.rev ?? 0;
    else if (rev !== (kept?.rev ?? 0)) conflicts[key] = kept ? { value: kept.value, rev: kept.rev } : { value: null, rev: 0 };
    else if (value === null) { q.dropSave.run(id, key); saved[key] = 0; size.saves -= 1; size.bytes -= kept.bytes; }
    else {
      const more = Buffer.byteLength(value) - (kept?.bytes ?? 0), full = noRoom(more, !kept);
      if (full) { refused[key] = 'FULL'; why = full; continue; }
      saved[key] = Math.max(now, (kept?.rev ?? 0) + 1);
      q.putSave.run({ playerId: id, key, value, rev: saved[key], at });
      size.bytes += more; if (!kept) size.saves += 1;
    }
  }
  if (size.bytes !== was) { q.setBytes.run({ id, bytes: size.bytes }); q.addTotals.run({ accounts: 0, bytes: size.bytes - was, results: 0 }); }
  return { saved, conflicts, refused, why, grown: size.bytes - was };
});
export const putSaves = (id, changes, room = Infinity, now = Date.now()) => putSavesTx(id, changes, room, now);

// ── Results ─────────────────────────────────────────────────────

export const resultsOf = (id) => { need(); return q.results.all(id); };

/** The better one stays, and each counts as a play. New lines that don't fit are left out and named, by their place in the list. */
const putResultsTx = change((id, results, room, now) => {
  const { at, day } = times(now), account = q.account.get(id), all = q.totals.get().results;
  const lines = new Map(), refused = {}, most = isYoung(account, now) ? LIMITS.firstResults : LIMITS.results;
  let added = 0, seconds = 0, why = null;
  results.forEach((result, index) => {
    if (result.no) { refused[index] = result.no; return; }
    const line = { playerId: id, at, ...result }, was = q.result.get(line);
    if (!was) {
      why ??= account.results + added >= most ? (most < LIMITS.results ? NO_ROOM.first : NO_ROOM.account)
        : added >= room ? NO_ROOM.here : all + added >= LIMITS.allResults && account.results + added >= LIMITS.littleResults ? NO_ROOM.all : !added && !hasDisk() ? NO_DISK : null;
      if (why) { refused[index] = 'FULL'; return; }
      q.addResult.run(line); added += 1;
    } else if (isBetter(result.kind, result, was)) q.setBest.run(line); else q.addPlay.run(line);
    seconds += result.seconds;
    lines.set(JSON.stringify([result.game, result.difficulty, result.level, result.kind]), line);
  });
  if (added) {
    const size = q.resultsSize.get(id);
    q.setResults.run({ id, ...size });
    q.addTotals.run({ accounts: 0, bytes: 0, results: size.results - account.results });
  }
  // Nobody plays more than a day in a day, whatever was sent.
  const today = account.playedDay === day ? account.playedToday : 0, more = Math.min(seconds, LIMITS.daySeconds - today);
  if (more > 0) q.addSeconds.run({ id, seconds: more, day, today: today + more });
  return { results: [...lines.values()].map((line) => q.result.get(line)), refused, why, grown: added };
});
export const putResults = (id, results, room = Infinity, now = Date.now()) => putResultsTx(id, results, room, now);
