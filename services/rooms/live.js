// One match of a live game: the inputs of the seats, the steps, and the pictures.
// A picture is written once and its bytes go to everybody in the room. A game with
// `secret: true` is written once for every seat and once for those who watch.

import { randomInt } from 'crypto';
import { clock } from './loop.js';
import { Reader, Writer, diff } from './shared/codec.js';
import { BIN, EARLY, TPS, mostSeen, wholeTick } from './shared/protocol.js';
import { Track } from './shared/track.js';
import { binaryFrame, put } from './wire.js';

const SLOW = 32 * 1024;          // bytes waiting for a page before it misses pictures
const THINK = 8;                 // steps between two thoughts of a computer player: 16 a second
const AT_LEAST = 16;             // steps: a picture goes out then, changed or not
const FARTHEST = 100;            // of a margin; 127 says that no input came

const out = new Writer(40_000);

export function startLive(room, seats, state, minds = []) {
  const views = Array.from({ length: room.info.secret ? seats + 1 : 1 }, () => ({ now: new Writer(), before: new Writer(), tick: room.at }));
  room.match = { seats, state, minds, views, tracks: Array.from({ length: seats }, () => new Track(room.play.input.neutral)), inputs: Array(seats) };
  for (let v = 0; v < views.length; v++) write(room, v);
}

function write(room, v) {
  const w = room.match.views[v].now.start();
  if (room.info.secret) room.play.write(room.match.state, w, v - 1); else room.play.write(room.match.state, w);
  if (w.n > w.buf.length) throw new RangeError(`the picture has ${w.n} bytes`);
}

/**
 * The computer players' wishes for this step, everybody's inputs, the step. Gives back the result when it is over.
 * A free seat has the neutral input: null would tell the game that a page is guessing.
 */
export function stepLive(room, tick) {
  const { match, play } = room;
  for (let seat = 0; seat < match.seats; seat++) {
    const member = room.seats[seat];
    if (member?.bot && (tick + room.phase + seat) % THINK === 0) {
      // Not from the seed of the room: a game may send that, and its computer players could be foreseen.
      match.minds[seat] ??= { level: member.bot, rand: randomInt(2 ** 31) };
      match.tracks[seat].push(tick, play.bot(match.state, seat, match.minds[seat]));
    }
    match.inputs[seat] = match.tracks[seat].take(tick);
  }
  play.step(match.state, match.inputs);
  return play.over(match.state);
}

/** Steps between two pictures of this room at the moment. */
export const pace = (room) => TPS / Math.min(room.info.hz, clock.rate);

export function sendPictures(room, tick) {
  const { views } = room.match;
  for (let v = 0; v < views.length; v++) {
    const view = views[v], old = view.before;
    view.before = view.now; view.now = old;
    write(room, v);
    const changed = diff(view.before.bytes(), view.now.bytes(), out.start().u8(BIN.DELTA).u16(tick & 0xffff));
    if (!changed && tick - view.tick < AT_LEAST) continue;
    view.tick = tick;
    const delta = binaryFrame(out.bytes());
    let full = null;
    for (const member of room.members) {
      const { conn } = member;
      if (!conn || (views.length > 1 && member.seat + 1 !== v)) continue;
      if (conn.sock.writableLength > SLOW) { conn.missed ||= tick; continue; }
      if (conn.missed) { conn.missed = 0; put(conn, full ??= fullFrame(view)); } else put(conn, delta);
    }
  }
}

function fullFrame(view) { return binaryFrame(out.start().u8(BIN.FULL).u16(view.tick & 0xffff).put(view.now.bytes()).bytes()); }
/** For somebody who comes in: the last picture that went out, because the next change counts from there. */
export function sendFull(room, member) {
  member.conn.missed = 0;
  put(member.conn, fullFrame(room.match.views[room.info.secret ? member.seat + 1 : 0]));
}

/** False for bytes that are no input of this game. */
export function takeInput(room, member, bytes) {
  const r = new Reader(bytes, 1);
  let low, seen, input;
  try { low = r.u16(); seen = r.u8(); input = room.play.input.read(r); } catch { return false; }
  if (!input || r.left) return false;
  const tick = wholeTick(low, clock.tick), margin = tick - clock.tick - 1;
  member.margin = Math.min(member.margin, Math.max(-FARTHEST, Math.min(FARTHEST, margin)));
  // Too far ahead, or for a step before one it already sent an input for.
  if (margin > EARLY || tick < member.newest) return true;
  member.newest = tick;
  input.seen = Math.min(seen, mostSeen(member.conn.trip, pace(room)));
  room.match.tracks[member.seat].push(Math.max(tick, clock.tick + 1), input);
  if (!sameWish(member.wish, bytes)) { member.wish = Uint8Array.from(bytes); member.active = clock.tick; }
  return true;
}
function sameWish(old, bytes) {
  if (old?.length !== bytes.length) return false;
  for (let i = 4; i < bytes.length; i++) if (old[i] !== bytes[i]) return false;
  return true;
}
