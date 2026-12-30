// Rooms that run while the server is restarted: written to a file at the end, read
// at the next start. The file is ours, but it is checked like anything from outside:
// it may be cut off, or come from an older version of a game.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from '../../helpers/logger.js';
import { GAMES, hasGame } from './games.js';
import { startLive } from './live.js';
import { cleanLook } from './shared/look.js';
import { clock } from './loop.js';
import { begin, elapsed, inMatch, newMember, newRoom, rooms } from './room.js';
import { cleanName } from './shared/names.js';
import { PROTOCOL, STATUS, ticks } from './shared/protocol.js';
import { leftNow, startTurns, turnOf } from './turns.js';

const FILE = path.join(process.cwd(), 'data', 'rooms-running.json');
const PID = path.join(process.cwd(), 'data', 'rooms.pid');
const FRESH = 2 * 60_000;
const WAIT = ticks(15);            // for the players; their pages try again after 1, 2, 4 and 8 seconds

// ── Writing ─────────────────────────────────────────────────────

function dump(room) {
  const { id, key, game, options, isOpen, watch, status, round, first, seed, result, since, startedAt, players, pids, match } = room;
  const saved = {
    id, key, game, v: room.info.v, options, isOpen, watch, seats: room.seats.length, round, first, seed, result, since, pids, host: room.host?.pid ?? 0, opener: room.opener.key,
    refused: [...room.refused], members: room.members.map((m) => ({ pid: m.pid, name: m.name, look: m.look, key: m.key, token: m.token, seat: m.seat, bot: m.bot, wins: m.wins })),
  };
  if (!inMatch(room)) return { ...saved, status };
  const turns = room.info.kind === 'turns' && { n: match.n, left: match.left.map((ms, seat) => (seat === turnOf(room) ? leftNow(match, seat) : ms)), offer: match.offer, offeredAt: match.offeredAt, last: match.last };
  return { ...saved, status: STATUS.PLAYING, startedAt, players, played: elapsed(room), match: { seats: match.seats, state: match.state, minds: match.minds || [], ...turns } };
}

export function saveRooms() {
  const list = [];
  for (const room of rooms.values()) try { list.push(JSON.stringify(dump(room))); } catch (err) { logger.warn(`[rooms] ${room.game} could not be kept: ${err.message}`); }
  if (!list.length) return 0;
  // First beside it, then in its place: whoever reads the file finds all of it or none.
  const part = `${FILE}.${process.pid}.tmp`;
  fs.writeFileSync(part, `{"p":${PROTOCOL},"at":${Date.now()},"rooms":[${list.join(',')}]}`);
  fs.renameSync(part, FILE);
  return list.length;
}

// ── Reading ─────────────────────────────────────────────────────

const need = (ok, what) => { if (!ok) throw new Error(`wrong ${what}`); };
const isText = (v, pattern) => typeof v === 'string' && pattern.test(v);
const whole = (v, low, high) => Number.isInteger(v) && v >= low && v <= high;
const HASH = /^[0-9a-f]{64}$/, TOKEN = /^[A-Za-z0-9_-]{22}$/, ID = /^[a-z0-9]{6}$/;

function restore(r) {
  need(r && typeof r === 'object' && hasGame(r.game) && GAMES[r.game].v === r.v, 'game');
  need(isText(r.id, ID) && !rooms.has(r.id) && isText(r.key, TOKEN) && isText(r.opener, HASH), 'names');
  need(whole(r.round, 0, 1e6) && whole(r.first, 0, 7) && whole(r.seed, 0, 2 ** 31) && whole(r.pids, 1, 1e6) && whole(r.since, 1, 1e14), 'numbers');
  need(GAMES[r.game].seats.includes(r.seats) && Array.isArray(r.members) && r.members.length <= 40, 'seats');
  const taken = new Set();
  const members = r.members.map((m) => {
    need(whole(m.pid, 1, r.pids) && whole(m.seat, -1, r.seats - 1) && whole(m.bot, 0, 3) && whole(m.wins, 0, 1e6) && isText(m.token, TOKEN) && (m.bot ? m.key === null && m.seat >= 0 : isText(m.key, HASH)), 'member');
    need(m.seat < 0 || !taken.has(m.seat), 'seat');
    taken.add(m.seat);
    return { pid: m.pid, name: m.bot || !m.name ? String(m.name).slice(0, 20) : cleanName(m.name).name || 'Player', look: cleanLook(m.look), key: m.key, token: m.token, seat: m.seat, bot: m.bot, wins: m.wins, goneAt: clock.tick };
  });
  const { game, options, isOpen, watch, seats, id, key, round, first, seed, since } = r;
  const room = newRoom({ game, options, isOpen, watch, seats, opener: { key: r.opener, address: null }, id, key, round, first, seed, since, aloneSince: clock.tick || 1 });
  try {
    for (const m of members) newMember(room, m).pid = m.pid;
    Object.assign(room, { pids: r.pids, host: room.members.find((m) => m.pid === r.host && !m.bot) || room.members.find((m) => !m.bot) || null, refused: new Set((r.refused || []).filter((k) => isText(k, HASH))) });
    if (r.status === STATUS.PLAYING) resume(room, r);
    else if (r.status === STATUS.RESULT && r.result && Array.isArray(r.result.places)) Object.assign(room, { status: STATUS.RESULT, result: r.result });
  } catch (err) { rooms.delete(room.id); throw err; }
}

function resume(room, { match, players, played, startedAt }) {
  need(match && typeof match.state === 'object' && whole(match.seats, 1, room.seats.length) && whole(played, 0, 1e8) && whole(startedAt, 1, 1e14), 'match');
  need(Array.isArray(players) && players.every((p) => p === null || typeof p?.name === 'string'), 'players');
  Object.assign(room, { status: STATUS.COUNTDOWN, at: clock.tick + WAIT, waits: true, played, startedAt, players });
  const { state, seats, minds, ...turns } = match;
  if (room.info.kind === 'live') startLive(room, seats, state, Array.isArray(minds) ? minds : []);
  else {
    need(Array.isArray(turns.left) && turns.left.length === seats && seats > 1 && turns.left.every(Number.isFinite) && whole(turns.n, 0, 1e5) && whole(turns.offer, -1, seats - 1) && whole(turns.offeredAt, -1, 1e5), 'clocks');
    startTurns(room, seats, { state, ...turns });
    room.play.view(state, 0);
  }
  begin(room);
}

export function readRooms() {
  let text;
  try {
    // What a process left that was ended while it wrote.
    for (const name of fs.readdirSync(path.dirname(FILE))) if (/^rooms-running\.json\.\d+\.tmp$/.test(name)) fs.rmSync(path.join(path.dirname(FILE), name), { force: true });
    text = fs.readFileSync(FILE, 'utf8');
    // Gone before it is used: a room that ends the process does so once.
    fs.rmSync(FILE);
  } catch (err) { if (err.code !== 'ENOENT') logger.warn(`[rooms] the file with the running rooms can not be used: ${err.message}`); return 0; }
  let kept = null;
  try { kept = JSON.parse(text); } catch { logger.warn('[rooms] the file with the running rooms can not be read'); }
  if (kept?.p !== PROTOCOL || !(Math.abs(Date.now() - kept.at) < FRESH) || !Array.isArray(kept.rooms)) return 0;
  let n = 0;
  for (const r of kept.rooms) try { restore(r); n++; } catch (err) { logger.warn(`[rooms] a room could not go on: ${err.message}`); }
  return n;
}

// ── The process before this one ─────────────────────────────────

const lives = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const WORKER = fileURLToPath(new URL('../../workers/rooms.js', import.meta.url));
/** The words a process was started with. Only Linux says so in a file; elsewhere nobody is ended. */
const wordsOf = (pid) => { try { return fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8'); } catch { return ''; } };
async function gone(pid, most) {
  for (const until = Date.now() + most; lives(pid) && Date.now() < until;) await new Promise((r) => { setTimeout(r, 50); });
  return !lives(pid);
}
/**
 * When the API was killed, the old rooms process may still be writing the file. One that hangs would
 * need a core for ever, so it is ended, but its number may belong to anything else by now.
 */
export async function waitForThePrevious(most = 3000, words = wordsOf) {
  let pid = 0;
  try { pid = Number(fs.readFileSync(PID, 'utf8')); } catch { /* the first one */ }
  if (pid > 0 && pid !== process.pid && !(await gone(pid, most)) && words(pid).split('\0').includes(WORKER)) {
    logger.warn(`[rooms] the process before this one (${pid}) hangs and is ended`);
    try { process.kill(pid, 'SIGKILL'); } catch { /* just now */ }
    await gone(pid, 1000);
  }
  // Without the file the rooms work as well: a full disk is no reason to have none.
  try { fs.mkdirSync(path.dirname(PID), { recursive: true }); fs.writeFileSync(PID, String(process.pid)); } catch (err) { logger.warn(`[rooms] rooms.pid could not be written: ${err.message}`); }
}
export function forgetPid() { try { if (Number(fs.readFileSync(PID, 'utf8')) === process.pid) fs.rmSync(PID); } catch { /* the next one has written its own */ } }
