// What a page can say (section 3 of README.md), the lobby, and the limits on rooms.

import { GAMES, hasGame } from './games.js';
import { takeInput } from './live.js';
import { anyLook, cleanLook } from './shared/look.js';
import { clock, exactTick } from './loop.js';
import {
  afterMove, agreeDraw, answer, attempt, change, close, comeBack, enter, giveUp, inMatch, isAlone, isRefused, knock, leave, lineGone, liveIsFull, lobbyCard,
  lookAfter, makeWay, maybeStart, newMember, newRoom, news, noName, refuseBack, rooms, sitDown, standUp, stepRoom, tellRoom, withdraw,
} from './room.js';
import { Writer } from './shared/codec.js';
import { cleanName } from './shared/names.js';
import { BIN, LIMITS, PROTOCOL, SAYINGS, STATUS, ticks } from './shared/protocol.js';
import { chars, dropChar, forgetChars, keyHash, saveChar } from './store.js';
import { noComputer } from './thinker.js';
import { move, offer, sendTables } from './turns.js';
import { binaryFrame, put, refuse, say, textFrame } from './wire.js';

const KEY = /^[A-Za-z0-9_-]{32,64}$/;
const MOST = { rooms: 60, ofBrowser: 2, ofAddress: 6, liveOfAddress: 2 };
const BOTS = ['', 'Computer', 'Computer', 'Computer'];

const own = (object, name) => (object && typeof object === 'object' && Object.hasOwn(object, name) ? object[name] : undefined);
const isFull = () => rooms.size >= MOST.rooms;

/** Why they can't open one more, or null; the rooms in `gone` don't count. */
function tooMany(conn, live, gone) {
  let mine = 0, near = 0, nearLive = 0;
  for (const room of rooms.values()) {
    if (gone.has(room)) continue;
    if (room.opener.key === conn.key) mine++;
    if (conn.address && room.opener.address === conn.address) { near++; if (room.info.kind === 'live') nearLive++; }
  }
  if (mine >= MOST.ofBrowser || near >= MOST.ofAddress) return ['MANY', 'You have several rooms open already. Close one first.'];
  if (live && nearLive >= MOST.liveOfAddress) return ['MANY', 'Two rooms for this kind of game are open from your network already. Join one of them, or close one first.'];
  return null;
}

// ── The lobby ───────────────────────────────────────────────────

const lobby = new Set();           // connections that look at it
const waiting = new Set();         // the ones that want the whole list again so soon that they wait for it
const shown = new Set();           // ids of the rooms they know
const LIST_AGAIN = ticks(3);
let list = null;                   // the frame with all rooms. It may lack what is in `news`: everybody hears that next

function sendList(conn) {
  if (!list) {
    const open = [...rooms.values()].filter((r) => r.isOpen).sort((a, b) => b.since - a.since);
    for (const room of open) shown.add(room.id);
    list = textFrame({ t: 'lobby', rooms: open.map(lobbyCard) });
  }
  conn.listed = clock.tick;
  lobby.add(conn);
  put(conn, list);
}

function tellLobby() {
  const set = [], gone = [];
  for (const id of news) {
    const room = rooms.get(id);
    if (room?.isOpen) { set.push(lobbyCard(room)); shown.add(id); } else if (shown.delete(id)) gone.push(id);
  }
  if (news.size) list = null;
  news.clear();
  if (lobby.size && set.length + gone.length) {
    const frame = textFrame({ t: 'lobby+', set, gone });
    for (const conn of lobby) put(conn, frame);
  }
  for (const conn of waiting) if (clock.tick - conn.listed > LIST_AGAIN) { waiting.delete(conn); sendList(conn); }
}

// ── Messages ────────────────────────────────────────────────────

const byKey = (code) => { for (const room of rooms.values()) if (room.key === code) return room; return undefined; };
const member = (room, pid) => room.members.find((m) => m.pid === pid);

function out(conn) {
  if (conn.ask) withdraw(conn);
  if (conn.room) leave(conn.room, conn.member, 'you');
}
/** The name and the look somebody sent. A sentence when the name can't be. */
function dress(conn, m) {
  const { name, why } = cleanName(m.name);
  conn.name = name || '';
  conn.whyNot = m.name && why; // said when they want a seat
  conn.look = cleanLook(m.look);
  return why;
}
const wrongGame = (conn, id) => {
  if (!hasGame(id)) return ['GONE', 'This game is not here yet.'];
  return own(conn.games, id) === GAMES[id].v ? null : ['OLD', 'There is a newer version of this game. Please reload the page.'];
};
// For what only the host may do.
const asHost = (what) => (conn, m) => {
  const { room } = conn;
  if (!room) return ['GONE', 'You are in no room.'];
  if (room.host !== conn.member) return ['HOST', 'Only the host can do that.'];
  room.touched = clock.tick;
  return what(room, m, conn);
};
const atTable = (what) => (conn, m) => {
  const { room, member: me } = conn;
  if (!room || room.status !== STATUS.PLAYING || room.info.kind !== 'turns' || me.seat < 0) return ['MOVE', 'You are not playing right now.'];
  return what(room, me.seat, m);
};
const isPlaying = ['BUSY', 'Not while you play.'];

// Every handler gives back nothing, or [code, sentence] for a `no`; false means: this was no proper message.
const HEARD = {
  hello(conn, m) {
    if (conn.key || typeof m.key !== 'string' || !KEY.test(m.key)) return false;
    if (m.p !== PROTOCOL) return ['OLD', 'There is a newer version of this page. Please reload it.'];
    conn.key = keyHash(m.key);
    conn.games = m.games;
    dress(conn, m);
    chars(conn.key).then((list) => say(conn, { t: 'welcome', p: PROTOCOL, tick: clock.tick, name: conn.name, chars: list, full: isFull() || liveIsFull(), rate: clock.rate }));
    return null;
  },

  lobby(conn, m) {
    if (m.on !== true) { lobby.delete(conn); waiting.delete(conn); return null; }
    if (lobby.has(conn)) return null;
    if (clock.tick - conn.listed <= LIST_AGAIN) waiting.add(conn); else sendList(conn);
    return null;
  },

  open(conn, m) {
    const wrong = wrongGame(conn, m.game);
    if (wrong) return wrong;
    if (!conn.name) return noName(conn);
    const live = GAMES[m.game].kind === 'live', gone = new Set();
    // The room they are in ends with them when nobody else is there.
    if (conn.room && isAlone(conn.room, conn.member)) gone.add(conn.room);
    // A closed tab leaves a room behind that waits for a minute. Theirs make way, the oldest first.
    const empty = [...rooms.values()].filter((r) => r.aloneSince && r.opener.key === conn.key).sort((a, b) => a.aloneSince - b.aloneSince);
    let many = tooMany(conn, live, gone);
    while (many && empty.length) { gone.add(empty.shift()); many = tooMany(conn, live, gone); }
    if (many) return many;
    for (const room of gone) if (room !== conn.room) close(room, 'closed');
    if (isFull() || (live && liveIsFull())) makeWay(live);
    if (isFull()) return ['FULL', 'All rooms are taken right now. Please try again in a moment.'];
    // A table game needs next to nothing of the loop.
    if (live && liveIsFull()) return ['FULL', 'All rooms for this kind of game are taken right now. Please try again in a moment, or play a board game meanwhile.'];
    out(conn);
    enter(newRoom({ game: m.game, options: m.options, isOpen: m.isOpen, watch: m.watch, seats: m.seats, opener: { key: conn.key, address: conn.address } }), conn, false);
    return null;
  },

  join(conn, m) {
    if (typeof m.code !== 'string') return false;
    // The short id is for open rooms. A closed one is found by its key alone.
    const byId = rooms.get(m.code), room = byId || byKey(m.code);
    const mine = typeof m.seat === 'string' && room?.members.find((x) => x.token === m.seat && x.key === conn.key);
    if (mine) {
      if (conn.room === room && conn.member === mine) { tellRoom(room); return null; }
      out(conn);
      comeBack(room, mine, conn);
      return null;
    }
    if (!room || (byId && !room.isOpen && room.opener.key !== conn.key)) return ['GONE', 'This room is not there any more.'];
    const wrong = wrongGame(conn, room.game);
    if (wrong) return wrong;
    if (isRefused(room, conn)) return ['ASKED', 'The host has said no.'];
    if (conn.room === room || conn.ask?.room === room) return null;
    out(conn);
    if (room.closed) return ['GONE', 'This room is not there any more.'];
    const watch = m.watch === true;
    if (room.isOpen || room.opener.key === conn.key) enter(room, conn, watch);
    else if (!watch && !conn.name) return noName(conn);
    else knock(room, conn, watch);
    return null;
  },

  leave(conn) {
    if (conn.ask) { withdraw(conn); say(conn, { t: 'left', why: 'you' }); }
    if (conn.room) leave(conn.room, conn.member, 'you');
    return null;
  },

  sit(conn, m) {
    const { room, member: me } = conn;
    if (!room) return ['GONE', 'You are in no room.'];
    if (!Number.isInteger(m.to) || m.to < -1 || m.to >= room.seats.length) return false;
    room.touched = clock.tick;
    if (m.to >= 0) return me.name ? sitDown(room, me, m.to) : noName(me.conn);
    if (!room.watch) return ['SEATS', 'This room has no watchers.'];
    standUp(room, me);
    if (!room.closed) { tellRoom(room); maybeStart(room); }
    return null;
  },

  ready(conn, m) {
    const { room, member: me } = conn;
    if (!room || me.seat < 0) return ['SEATS', 'Take a seat first.'];
    if (inMatch(room)) return null;
    room.touched = clock.tick;
    me.ready = m.on === true;
    if (!maybeStart(room)) tellRoom(room);
    return null;
  },

  bot: asHost((room, m, conn) => {
    if (inMatch(room)) return isPlaying;
    if (m.drop !== undefined) {
      const bot = Number.isInteger(m.drop) ? room.seats[m.drop] : null;
      if (!bot?.bot) return ['SEATS', 'No computer player sits there.'];
      leave(room, bot);
      return null;
    }
    if (![1, 2, 3].includes(m.add)) return false;
    const no = noComputer(rooms, room, conn.address);
    if (no) return no;
    const seat = room.seats.indexOf(null);
    if (seat < 0) return ['SEATS', 'All seats are taken.'];
    const taken = new Set(room.members.map((x) => x.name));
    let name = BOTS[m.add];
    for (let i = 2; taken.has(name); i++) name = `${BOTS[m.add]} ${i}`;
    newMember(room, { name, look: anyLook(Math.random), bot: m.add, seat });
    if (!maybeStart(room)) tellRoom(room);
    return null;
  }),

  set: asHost((room, m) => (inMatch(room) ? isPlaying : change(room, m))),

  answer: asHost((room, m) => {
    const ask = room.asks.find((a) => a.pid === m.who);
    if (ask) answer(room, ask, m.yes === true);
    return null;
  }),

  kick: asHost((room, m, conn) => {
    const who = member(room, m.who);
    if (!who || who === conn.member || who.bot) return ['GONE', 'They have left already.'];
    // Nobody is thrown out of a match they might win.
    if (inMatch(room) && who.seat >= 0) return isPlaying;
    refuseBack(room, who);
    leave(room, who, 'kicked');
    return null;
  }),

  hand: asHost((room, m) => {
    const who = member(room, m.who);
    if (!who || who.bot || !who.conn) return ['GONE', 'They are not here right now.'];
    room.host = who;
    tellRoom(room);
    return null;
  }),

  me(conn, m) {
    if (conn.ask) return ['BUSY', 'The host is looking at your name right now. Wait for their answer, or stop asking first.'];
    const before = conn.name, why = dress(conn, m);
    if (why) { conn.name = before; return ['NAME', why]; }
    if (conn.room) { Object.assign(conn.member, { name: conn.name, look: conn.look }); tellRoom(conn.room); }
    return null;
  },

  say(conn, m) {
    const { room, member: me } = conn;
    if (!Number.isInteger(m.n) || m.n < 0 || m.n >= SAYINGS.length) return false;
    if (!room) return null;
    me.said = me.said.filter((t) => clock.tick - t < ticks(5));
    if (me.said.length >= 3) return ['RATE', 'Not so fast.'];
    me.said.push(clock.tick);
    const frame = textFrame({ t: 'said', who: me.pid, n: m.n });
    for (const other of room.members) if (other.conn) put(other.conn, frame);
    return null;
  },

  move: atTable((room, seat, m) => {
    if (m.n !== room.match.n) return ['MOVE', 'The table has changed in the meantime.'];
    // The move comes from outside. A game that stumbles over it must not cost the other player the match.
    const before = structuredClone(room.match.state);
    let why;
    try { why = move(room, seat, m.m); } catch { room.match.state = before; return false; }
    if (why) return ['MOVE', why];
    attempt(room, () => afterMove(room));
    return null;
  }),

  offer: atTable((room, seat) => {
    const said = offer(room, seat);
    if (said === 'draw') attempt(room, () => agreeDraw(room));
    else if (said) return ['MOVE', said];
    else sendTables(room);
    return null;
  }),

  resign: atTable((room, seat) => { attempt(room, () => giveUp(room, seat)); return null; }),

  save(conn, m) {
    const slot = own(m.char, 'slot'), { name, why } = cleanName(own(m.char, 'name'));
    if (!Number.isInteger(slot) || slot < 0 || slot >= LIMITS.characters) return false;
    if (why) return ['NAME', why];
    return tellChars(conn, saveChar(conn.key, { slot, name, look: cleanLook(m.char.look) }, conn.address));
  },
  drop(conn, m) {
    if (!Number.isInteger(m.slot)) return false;
    return tellChars(conn, dropChar(conn.key, m.slot));
  },
  forget: (conn) => tellChars(conn, forgetChars(conn.key)),
};
function tellChars(conn, work) {
  work.then((list) => say(conn, { t: 'chars', list }), (err) => refuse(conn, 'save', 'FULL', err.message));
  return null;
}

/** A text message. False when it was none of ours. */
export function heardText(conn, text) {
  let m;
  try { m = JSON.parse(text); } catch { return false; }
  if (typeof own(m, 't') !== 'string' || !Object.hasOwn(HEARD, m.t) || (!conn.key && m.t !== 'hello')) return false;
  const no = HEARD[m.t](conn, m);
  if (no) refuse(conn, m.t, ...no);
  return no !== false;
}

const pong = new Writer(16);
export function heardBytes(conn, bytes) {
  if (!conn.key) return false;
  if (bytes[0] === BIN.PING && bytes.length === 5) {
    const now = exactTick(), tick = Math.floor(now), me = conn.member;
    put(conn, binaryFrame(pong.start().u8(BIN.PONG).put(bytes.subarray(1, 5)).u32(tick).u8((now - tick) * 256).i8(me ? me.margin : 127).bytes()));
    if (me) me.margin = 127;
    return true;
  }
  if (bytes[0] !== BIN.INPUT) return false;
  const { room, member: me } = conn;
  // Late ones, after the match or the seat is gone, are nobody's fault.
  if (!room || me.seat < 0 || !inMatch(room) || room.info.kind !== 'live' || me.seat >= room.match.seats) return true;
  return takeInput(room, me, bytes);
}

export function hungUp(conn) { lobby.delete(conn); waiting.delete(conn); lineGone(conn); }

// ── The clock ───────────────────────────────────────────────────

export const anyLive = () => { for (const room of rooms.values()) if (room.info.kind === 'live' && inMatch(room)) return true; return false; };
export function stepAll(tick, more) { for (const room of rooms.values()) if (inMatch(room)) attempt(room, () => stepRoom(room, tick, more)); }
export function everySecond() {
  for (const room of rooms.values()) attempt(room, () => lookAfter(room, clock.tick));
  tellLobby();
}
