// A room: who is in it, on which seat, and how it goes from gathering over the
// countdown and the match to the result and back. Everything that happens in a room is
// in this file; the match itself is in live.js or turns.js.

import { randomBytes, randomInt } from 'crypto';
import logger from '../../helpers/logger.js';
import { number } from './doors.js';
import { GAMES, rulesOf } from './games.js';
import { pace, sendFull, sendPictures, startLive, stepLive } from './live.js';
import { clock } from './loop.js';
import { cleanOptions } from './shared/games/list.js';
import { BACK_WITHIN, COUNTDOWN, LIMITS, STATUS, STEP_MS, ticks } from './shared/protocol.js';
import { saveMatch } from './store.js';
import { STRANGERS } from './tickets.js';
import { DRAW, resigned, sendTable, sendTables, startTurns, wentAway, watchTurns } from './turns.js';
import { put, refuse, say, textFrame } from './wire.js';

const { GATHER, PLAYING, RESULT } = STATUS;
const EMPTY = ticks(60);              // without anybody a room ends
const FORGOTTEN = ticks(30 * 60);     // with people in it, but nobody did anything
const ASKS = 10;                      // at the door of one room
const ALONE = ticks(5 * 60);          // after that a room gives way when all are taken

// Rooms for live games, and people in them, players and watchers: what the server can
// take with every step on time. To be raised in .env (ROOMS_LIVE, ROOMS_LIVE_PEOPLE)
// once `rooms` in /api/stats has shown how busy the loop really is.
export const MOST_LIVE = { rooms: number(process.env.ROOMS_LIVE, 16), people: number(process.env.ROOMS_LIVE_PEOPLE, 100) };

export const rooms = new Map();       // id -> room
export const news = new Set();        // ids of rooms the lobby has to hear about

const token = () => randomBytes(16).toString('base64url');
// No letters that look like others, and none that could make a word.
const LETTERS = 'bcdfghjkmnpqrstvwxz23456789';
const newId = () => { for (;;) { const id = Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); if (!rooms.has(id)) return id; } };

const isLive = (room) => room.info.kind === 'live';
export const inMatch = (room) => room.status === STATUS.COUNTDOWN || room.status === PLAYING;
const people = (room) => room.members.filter((m) => !m.bot);
const seated = (room) => room.seats.filter(Boolean);

/** The live games that have somebody in them, how many that are, and in how many rooms a match runs or is about to. */
export function liveNow() {
  const now = { live: 0, inLive: 0, playing: 0 };
  for (const room of rooms.values()) {
    if (isLive(room) && inMatch(room)) now.playing += 1;
    const here = isLive(room) ? room.members.filter((m) => m.conn).length : 0;
    if (here) { now.live += 1; now.inLive += here; }
  }
  return now;
}
const crowded = () => liveNow().inLive >= MOST_LIVE.people;
/** No new room for a live game: there are enough, or the loop is busy with those it has. */
export const liveIsFull = () => clock.full || liveNow().live >= MOST_LIVE.rooms || crowded();

// ── What everybody sees ─────────────────────────────────────────

// How far away they are: ms there and back, null while that is not known.
const near = (m) => (m.bot ? {} : { ms: m.conn?.ms ?? null });
const card = (m) => m && { name: m.name, look: m.look, bot: m.bot, ...near(m) };
export const lobbyCard = (room) => ({ id: room.id, game: room.game, options: room.options, seats: room.seats.map(card), status: room.status, watch: room.watch, since: room.since });

export function tellRoom(room) {
  news.add(room.id);
  const common = JSON.stringify({
    t: 'room', id: room.id, key: room.key, game: room.game, options: room.options, isOpen: room.isOpen, watch: room.watch, status: room.status,
    ...(inMatch(room) && { at: room.at }), host: room.host?.pid ?? 0, round: room.round, result: room.result,
    seats: room.seats.map((m) => m && { pid: m.pid, name: m.name, look: m.look, ready: m.bot > 0 || m.ready, here: m.bot > 0 || !!m.conn, bot: m.bot, wins: m.wins, ...near(m) }),
    watchers: room.members.filter((m) => m.seat < 0).map((m) => ({ pid: m.pid, name: m.name })),
  }).slice(0, -1);
  for (const m of room.members) {
    if (!m.conn) continue;
    const asks = m === room.host ? JSON.stringify(room.asks.map((a) => ({ pid: a.pid, name: a.conn.name, look: a.conn.look, watch: a.watch }))) : '[]';
    put(m.conn, textFrame(`${common},"you":${m.pid},"asks":${asks}}`));
  }
}

function tellAll(room, message) {
  const frame = textFrame(message);
  for (const m of room.members) if (m.conn) put(m.conn, frame);
}

/** The match that runs, or is about to, for one who comes in. */
function showMatch(room, member) {
  if (!inMatch(room) || !member.conn) return;
  say(member.conn, { t: 'begin', at: room.at, options: room.options, seats: room.match.seats });
  if (isLive(room)) sendFull(room, member); else sendTable(room, member);
}

/** Runs something of a game. What it throws ends this room and nothing else. */
export function attempt(room, what) {
  try { return what(); } catch (err) {
    logger.error(`[rooms] ${room.game} threw, its room ends`, err?.stack || err);
    close(room, 'closed', 'Something went wrong in this room.');
    return undefined;
  }
}

// ── Coming and going ────────────────────────────────────────────

export function newRoom({ game, options, isOpen, watch, seats, opener, ...saved }) {
  const info = GAMES[game], { play, url } = rulesOf(game);
  const room = {
    id: newId(), key: token(), game, info, play, url, options: cleanOptions(game, options), isOpen: isOpen === true, watch: watch !== false,
    seats: Array(info.seats.includes(seats) ? seats : info.seats[0]).fill(null), members: [], asks: [], refused: new Set(), refusedFrom: new Set(), pids: 0, host: null,
    status: GATHER, at: 0, round: 0, first: randomInt(2), seed: 0, result: null, match: null, players: [], startedAt: 0,
    played: 0, waits: false,          // after a restart: steps of the match before it, and whether it waits for its players
    opener, since: Date.now(), touched: clock.tick, aloneSince: clock.tick, soloSince: clock.tick, last: false, phase: 0, ...saved,
  };
  room.phase = quietPhase();
  rooms.set(room.id, room);
  return room;
}

// Pictures go out every 2, 4 or 8 steps. A new room gets the step in which the fewest others send theirs.
function quietPhase() {
  const used = Array(8).fill(0);
  for (const room of rooms.values()) used[room.phase] += 1;
  const cost = (p) => { let sum = used[p]; for (let q = p % 2; q < 8; q += 2) sum += used[q] * 100; for (let q = p % 4; q < 8; q += 4) sum += used[q] * 10; return sum; };
  return used.map((_, p) => p).sort((a, b) => cost(a) - cost(b))[0];
}

export function newMember(room, fields) {
  const member = { pid: ++room.pids, name: '', look: {}, key: null, token: token(), conn: null, seat: -1, ready: false, bot: 0, wins: 0, goneAt: 0, newest: -Infinity, margin: 127, active: clock.tick, wish: null, said: [], ...fields };
  room.members.push(member);
  if (member.seat >= 0) room.seats[member.seat] = member;
  return member;
}

const mayPlayNow = (room) => !inMatch(room) || room.info.late;

/** No seat without a name, and when theirs was refused, the reason. */
export const noName = (conn) => ['NAME', conn?.whyNot || 'Choose a name first.'];

function whyNotWatch(room, conn, watch) {
  if (!watch && !conn.name) return noName(conn);
  if (!room.watch) return inMatch(room) ? ['BUSY', 'They are playing right now, and this room has no watchers.'] : ['SEATS', watch ? 'This room has no watchers.' : 'All seats are taken.'];
  if (room.members.filter((m) => m.seat < 0).length >= LIMITS.watchers) return ['SEATS', 'This room is full.'];
  return isLive(room) && crowded() ? ['FULL', 'Many people are here right now, so nobody else can watch. Please try again in a moment.'] : null;
}

/** Lets a connection in: on a free seat, or else to watch. When that can't be it is told why. */
export function enter(room, conn, watch) {
  const seat = watch || !conn.name || !mayPlayNow(room) ? -1 : room.seats.indexOf(null);
  const no = seat < 0 && whyNotWatch(room, conn, watch);
  if (no) { refuse(conn, 'join', ...no); return; }
  const member = newMember(room, { name: conn.name, look: conn.look, key: conn.key, seat });
  room.host ??= member;
  attach(room, member, conn);
  if (seat >= 0 && inMatch(room)) attempt(room, () => joinMatch(room, member));
  if (!room.closed) arrive(room, member);
}

function attach(room, member, conn) {
  Object.assign(member, { conn, address: conn.address, goneAt: 0, newest: -Infinity, margin: 127, active: clock.tick });
  Object.assign(conn, { room, member, ask: null, missed: 0 });
  room.aloneSince = 0;
  room.touched = clock.tick;
}
function arrive(room, member) {
  tellRoom(room);
  say(member.conn, { t: 'seat', token: member.token });
  attempt(room, () => showMatch(room, member));
}

/** Somebody with the token of a seat has it back, also from another tab. */
export function comeBack(room, member, conn) {
  const old = member.conn;
  if (old && old !== conn) { Object.assign(old, { room: null, member: null }); say(old, { t: 'left', why: 'elsewhere' }); }
  attach(room, member, conn);
  // After a restart the match waits for them.
  if (room.waits && people(room).every((m) => m.conn)) {
    room.waits = false;
    setBegin(room, clock.tick + COUNTDOWN);
    attempt(room, () => { for (const m of room.members) if (m !== member) showMatch(room, m); });
  }
  if (!room.closed) arrive(room, member);
}

export function setBegin(room, at) {
  room.at = at;
  if (isLive(room)) for (const v of room.match.views) v.tick = at; else room.match.since = at;
}

export function lineGone(conn) {
  const { room, member } = conn;
  if (conn.ask) withdraw(conn);
  if (!room || member.conn !== conn) return;
  Object.assign(member, { conn: null, goneAt: clock.tick, ready: false });
  Object.assign(conn, { room: null, member: null });
  if (member.seat >= 0) room.match?.tracks?.[member.seat]?.release();      // stands still
  if (!people(room).some((m) => m.conn)) room.aloneSince = clock.tick;
  tellRoom(room);
}

/** `why` is for the one who goes: you, kicked, idle; nothing for somebody whose time to come back is over. */
export function leave(room, member, why) {
  standUp(room, member);
  if (room.closed) return;
  room.members.splice(room.members.indexOf(member), 1);
  const { conn } = member;
  if (conn) { Object.assign(conn, { room: null, member: null }); say(conn, { t: 'left', why }); }
  const left = people(room);
  if (!left.length && why) { close(room, 'closed'); return; }
  if (room.host === member) room.host = left.find((m) => m.conn) || left[0] || null;
  if (!left.some((m) => m.conn)) room.aloneSince ||= clock.tick;
  tellRoom(room);
  maybeStart(room);
}

export function close(room, why, text) {
  if (room.closed) return;
  room.closed = true;
  rooms.delete(room.id);
  news.add(room.id);
  const conns = [...room.members.map((m) => m.conn), ...room.asks.map((a) => a.conn)].filter(Boolean);
  const frame = textFrame({ t: 'left', why, ...(text && { say: text }) });
  for (const conn of conns) { Object.assign(conn, { room: null, member: null, ask: null }); put(conn, frame); }
}

export const isAlone = (room, member) => people(room).every((m) => m === member);
const isSolo = (room) => people(room).length < 2 && !room.asks.length;
const giveWay = (room) => close(room, 'closed', 'All rooms were taken, and you had been alone in yours for a while. Open a new one when you like.');
/**
 * All rooms are taken: the one with the same single person in it for longest ends for another, if
 * that makes a place. A live one also when they play against computers. Then the match goes on until
 * it is over or has lasted for a while, and there is no other after it (maybeStart).
 */
export function makeWay(live) {
  if (live && liveNow().inLive > MOST_LIVE.people) return;       // one less changes nothing
  const long = (since) => clock.tick - since > ALONE;
  const gives = (r) => isSolo(r) && long(r.soloSince) && (isLive(r) ? !live || r.members.some((m) => m.conn) : !live && !inMatch(r) && long(r.touched));
  const solo = [...rooms.values()].filter(gives).sort((a, b) => a.soloSince - b.soloSince);
  // While the loop is too busy a place that gets free is not given to anybody yet.
  const now = live && clock.full ? null : solo.find((r) => !inMatch(r) || elapsed(r) > ALONE);
  if (now) giveWay(now); else if (solo[0]) solo[0].last = true;
}

/**
 * They stay out of this room, a member or somebody at the door: this browser, and because a new key
 * is made at once, their address as well. Not when somebody in the room has the same one, or when nobody knows it.
 */
export function refuseBack(room, who) {
  room.refused.add(who.key);
  if (who.address && who.address !== STRANGERS && !people(room).some((m) => m !== who && m.address === who.address)) room.refusedFrom.add(who.address);
}
export const isRefused = (room, conn) => room.refused.has(conn.key) || (room.refusedFrom.has(conn.address) && room.opener.key !== conn.key);

// ── At the door of a closed room ────────────────────────────────

export function knock(room, conn, watch) {
  if (room.asks.length >= ASKS) { refuse(conn, 'join', 'RATE', 'Many people ask to come in right now. Try again in a moment.'); return; }
  conn.ask = { room, conn, watch, pid: ++room.pids };
  room.asks.push(conn.ask);
  say(conn, { t: 'wait', game: room.game, host: room.host?.name || '' });
  tellRoom(room);
}
export function withdraw(conn) {
  const { room } = conn.ask;
  room.asks.splice(room.asks.indexOf(conn.ask), 1);
  conn.ask = null;
  tellRoom(room);
}
export function answer(room, ask, yes) {
  room.asks.splice(room.asks.indexOf(ask), 1);
  ask.conn.ask = null;
  if (yes) enter(room, ask.conn, ask.watch);
  else { refuseBack(room, ask.conn); say(ask.conn, { t: 'left', why: 'refused' }); }
  if (!room.closed) tellRoom(room);
}

// ── Seats ───────────────────────────────────────────────────────

function joinMatch(room, member) {
  room.players[member.seat] = { name: member.name, bot: member.bot };
  if (isLive(room)) room.play.join(room.match.state, member.seat);
}

/** Leaves the seat, and with it a match that runs. */
export function standUp(room, member) {
  const { seat } = member;
  if (seat < 0) return;
  room.seats[seat] = null;
  Object.assign(member, { seat: -1, ready: false });
  if (!inMatch(room) || seat >= room.match.seats) return;
  if (isLive(room)) {
    room.match.tracks[seat].release();
    attempt(room, () => room.play.leave(room.match.state, seat));
    if (room.closed) return;
  }
  const left = seated(room), somebody = left.some((m) => !m.bot);
  if (room.status !== PLAYING && !room.played) { if (!somebody || !room.info.late || !enough(room, left.length)) callOff(room); return; }
  const result = attempt(room, () => (isLive(room) ? room.play.over(room.match.state) : wentAway(room, seat)));
  if (room.closed) return;
  if (!somebody || (left.length < 2 && !underWay(room))) callOff(room);
  else if (result) finish(room, result);
  else if (left.length < 2) finish(room, { places: room.players.map((_, s) => ({ seat: s, place: room.seats[s] ? 1 : 2, score: 0 })), note: left.length ? `${room.players[left[0].seat].name} is the last one here.` : '' });
  else if (!isLive(room)) sendTables(room);
}
/** Steps of this match so far. */
export const elapsed = (room) => room.played + (room.status === PLAYING ? clock.tick - room.at : 0);
const underWay = (room) => (isLive(room) ? elapsed(room) > ticks(10) : room.match.n > 1);

export function sitDown(room, member, to) {
  if (inMatch(room) && member.seat >= 0) return ['BUSY', 'You can change the seat after the match.'];
  if (!mayPlayNow(room)) return ['BUSY', 'They are playing right now. You can take a seat after the match.'];
  if (room.seats[to] !== null) return ['SEATS', 'This seat is taken.'];
  if (member.seat >= 0) room.seats[member.seat] = null;
  room.seats[to] = member;
  Object.assign(member, { seat: to, ready: false, newest: -Infinity, active: clock.tick });
  if (inMatch(room)) { attempt(room, () => joinMatch(room, member)); if (!room.closed) { tellRoom(room); showMatch(room, member); } } else tellRoom(room);
  return null;
}

/** Everybody moves to the first seats. */
const closeUp = (room) => { const list = seated(room); room.seats.fill(null); list.forEach((m, i) => { room.seats[i] = m; m.seat = i; }); };

export function change(room, { isOpen, watch, options, seats }) {
  if (seats !== undefined && seats !== room.seats.length) {
    if (!room.info.seats.includes(seats)) return ['SEATS', 'This game has no table for so many.'];
    if (seated(room).length > seats) return ['SEATS', 'More people than that sit at the table.'];
    if (seats < room.seats.length) closeUp(room);
    room.seats.length = Math.min(seats, room.seats.length);
    while (room.seats.length < seats) room.seats.push(null);
  }
  if (options !== undefined) room.options = cleanOptions(room.game, options);
  // Whoever was ready was so for other rules.
  if (options !== undefined || seats !== undefined) for (const m of room.members) m.ready = false;
  if (typeof watch === 'boolean') room.watch = watch;
  if (typeof isOpen === 'boolean') room.isOpen = isOpen;
  if (room.isOpen) for (const ask of [...room.asks]) answer(room, ask, true);
  tellRoom(room);
  return null;
}

// ── The match ───────────────────────────────────────────────────

const enough = (room, n) => (room.info.late ? n >= Math.min(...room.info.seats) : room.info.seats.includes(n));

/** All people on seats are ready and there are enough: the countdown. */
export function maybeStart(room) {
  if (room.closed || inMatch(room)) return false;
  const list = seated(room);
  if (!enough(room, list.length) || !list.some((m) => !m.bot) || !list.every((m) => m.bot || (m.ready && m.conn))) return false;
  if (room.last && isSolo(room) && liveIsFull()) { giveWay(room); return true; }
  attempt(room, () => {
    if (!room.info.late) closeUp(room);
    Object.assign(room, { status: STATUS.COUNTDOWN, at: clock.tick + COUNTDOWN, round: room.round + 1, seed: randomInt(2 ** 31), result: null, startedAt: Date.now(), played: 0 });
    room.players = room.seats.map((m) => m && { name: m.name, bot: m.bot });
    for (const m of room.members) Object.assign(m, { ready: false, newest: -Infinity, margin: 127, wish: null });
    const { options, seed } = room;
    if (isLive(room)) {
      const seats = room.info.late ? room.seats.length : list.length;
      const state = room.play.create({ options, seats, seed });
      for (let s = 0; s < seats; s++) if (!room.seats[s]) room.play.leave(state, s);
      startLive(room, seats, state);
    } else {
      startTurns(room, list.length, { state: room.play.create({ options, seats: list.length, seed, first: room.first % list.length }) });
      room.first = (room.first + 1) % list.length;
    }
    begin(room);
  });
  return true;
}
/** The room, and the match that is about to run, for everybody. */
export function begin(room) { tellRoom(room); for (const m of room.members) showMatch(room, m); }

function callOff(room) {
  Object.assign(room, { status: GATHER, match: null, waits: false, played: 0 });
  for (const m of room.members) m.ready = false;
  tellRoom(room);
}

/** What the rules say of a place, "63.42 s": plain text, short. Nothing when it isn't. */
const shortText = (text) => (typeof text === 'string' && /^[\x20-\x7e]{1,16}$/.test(text) ? { text } : {});

export function finish(room, { places, note }) {
  if (isLive(room)) sendPictures(room, clock.tick);        // the last one shows how it ended
  const list = places.filter((p) => room.players[p.seat]).map(({ seat, place, score, text }) => ({ seat, place, score, ...shortText(text), ...room.players[seat] }));
  const best = list.filter((p) => p.place === 1), draw = best.length === list.length;
  room.result = { places: list, note: String(note || '').replace(/\{(\d)\}/g, (_, seat) => room.players[seat]?.name ?? 'Somebody') };
  if (!draw) for (const p of best) if (room.seats[p.seat]) room.seats[p.seat].wins += 1;
  saveMatch({
    game: room.game, options: room.options, isOpen: room.isOpen, startedAt: room.startedAt, seconds: Math.round((elapsed(room) * STEP_MS) / 1000),
    players: list, winner: best.length === 1 ? best[0].seat : null, note: room.result.note,
  });
  Object.assign(room, { status: RESULT, match: null, waits: false, played: 0, touched: clock.tick });
  for (const m of room.members) Object.assign(m, { ready: false });
  tellAll(room, { t: 'end', result: room.result });
  tellRoom(room);
}

/** One step of the clock. `more`: so many steps follow at once, because the loop is late. */
export function stepRoom(room, tick, more) {
  if (tick >= room.at && room.status === STATUS.COUNTDOWN) {
    Object.assign(room, { status: PLAYING, waits: false });
    for (const m of room.members) m.active = tick;
    tellRoom(room);
  }
  if (tick <= room.at || room.status !== PLAYING) return;
  if (!isLive(room)) {
    const result = watchTurns(room, (err) => logger.warn(`[rooms] computer player of ${room.game}: ${err.message}`));
    if (result) { sendTables(room); finish(room, result); }
    return;
  }
  const result = stepLive(room, tick), every = pace(room);
  if (result) finish(room, result);
  else if ((tick + room.phase) % every === 0 && more < every) sendPictures(room, tick);
}

/** After a move, an offer or giving up: both see the table, and it may be the end. */
export function afterMove(room, result = null) {
  room.touched = clock.tick;
  sendTables(room);
  const end = result || room.play.over(room.match.state);
  if (end) finish(room, end);
}
export const giveUp = (room, seat) => afterMove(room, resigned(room, seat));
export const agreeDraw = (room) => afterMove(room, DRAW);

/** Once a second: seats nobody came back to, players who do nothing, rooms without people. */
export function lookAfter(room, tick) {
  if (people(room).length > 1) Object.assign(room, { soloSince: tick, last: false });
  for (const m of people(room)) {
    if (room.closed) return;
    if (!m.conn) { if (tick - m.goneAt > BACK_WITHIN && !room.waits) leave(room, m); continue; }
    if (room.status !== PLAYING || !isLive(room) || m.seat < 0) continue;
    if (room.play.isOut?.(room.match.state, m.seat)) m.active = tick;       // who is out may look on to the end
    else if (tick - m.active > ticks(room.info.idle)) leave(room, m, 'idle');
  }
  if (room.closed) return;
  if (room.aloneSince && tick - room.aloneSince > EMPTY) close(room, 'closed');
  else if (!inMatch(room) && tick - room.touched > FORGOTTEN) close(room, 'idle');
}
