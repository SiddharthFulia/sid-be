// A player without a page: speaks the whole protocol of services/rooms/README.md.
// For the tests here, for the tests of the games, and for scripts/rooms-load.mjs.
//
//   const a = await connect(`ws://127.0.0.1:${port}`, { name: 'Ada' })
//   a.send('open', { game: 'glass-hockey', isOpen: true })
//   await a.until(() => a.room)                         the last `room` message
//   a.send('ready', { on: true })
//   await a.until(() => a.playing)                      the server's clock is past `begin.at`
//   a.input(rules, { x: 3 })                            goes out for a step a little ahead
//   a.state(rules)                                      what the newest picture says
//
// a.seat: the own seat or -1    a.token: to come back with { seat: a.token } in join
// a.heard: every JSON message   a.last('no'): the last one of a kind   await a.next('no'): the next one

import { randomBytes } from 'node:crypto';
import { WebSocket } from 'ws';
import { Reader, Writer, patch } from '../../services/rooms/shared/codec.js';
import { GAMES } from '../../services/rooms/shared/games/list.js';
import { BIN, PROTOCOL, STEP_MS, wholeTick } from '../../services/rooms/shared/protocol.js';

export const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
export const newKey = () => randomBytes(24).toString('base64url');

/** A ticket for this address, the way a page gets one. */
export const ticketFrom = async (base, ip) => (await (await fetch(`${base.replace(/^ws/, 'http')}/api/rooms/ticket`, { headers: { 'x-real-ip': ip } })).json()).data?.ticket;

/** `ip`: the address the player seems to come from; without one they have no ticket. `hello: false`: only the line. `games`: { id: v } besides the ones in the list. */
export async function connect(base, { key = newKey(), name = 'Ada', look = {}, games = {}, origin = 'http://localhost:3000', ip, ticket, hello = true, headers = {} } = {}) {
  if (ip) ticket ??= await ticketFrom(base, ip);
  const ws = new WebSocket(`${base}/ws/rooms`, ['rooms', ...(ticket ? [ticket] : [])], { perMessageDeflate: false, headers: { ...(origin && { origin }), ...headers } });
  const waiting = new Set();
  const c = {
    ws, key, heard: [], room: null, begin: null, table: null, result: null, token: null, lobby: null, closed: null,
    picture: null, tick: 0, pictures: 0, fulls: 0, bytesIn: 0, bytesOut: 0, margin: 127, ahead: null, trip: Infinity,

    get seat() { return c.room ? c.room.seats.findIndex((s) => s?.pid === c.room.you) : -1; },
    /** The server's tick now, with parts. */
    now: () => performance.now() / STEP_MS + c.ahead,
    get playing() { return c.room?.status === 'playing' && c.begin; },
    last: (t) => c.heard.findLast((m) => m.t === t),
    send(t, fields = {}) { c.raw(JSON.stringify({ t, ...fields })); },
    raw(data) { c.bytesOut += data.length; ws.send(data); },
    ping() { c.raw(new Writer(8).u8(BIN.PING).u32(Math.round(performance.now()) >>> 0).bytes()); },
    /** An input of the game for the step `ahead` of the server's clock. */
    input(rules, wish, { tick = Math.ceil(c.now()) + 6, seen = 0 } = {}) {
      const w = new Writer(64).u8(BIN.INPUT).u16(tick & 0xffff).u8(seen);
      rules.input.write({ ...rules.input.neutral, ...wish }, w);
      c.raw(w.bytes().slice());
    },
    state: (rules) => c.picture && rules.read(new Reader(c.picture)),

    async until(test, ms = 8000, what = '') {
      const now = test();
      if (now) return now;
      return new Promise((done, fail) => {
        const look = () => { const v = test(); if (v) { stop(); done(v); } };
        const stop = () => { clearTimeout(late); clearInterval(again); waiting.delete(look); };
        const again = setInterval(look, 50);
        const late = setTimeout(() => { stop(); fail(new Error(`timed out: ${what || test}\nlast heard: ${c.heard.slice(-4).map((m) => JSON.stringify(m)).join('\n')}`)); }, ms);
        waiting.add(look);
      });
    },
    async next(t, ms) { const from = c.heard.length; return c.until(() => c.heard.slice(from).find((m) => m.t === t), ms, `next ${t}`); },
    close() { ws.close(); return c.gone(); },
    kill() { ws.terminate(); },
    gone: (ms) => c.until(() => c.closed, ms, 'the line closes'),
  };

  // The server is at this step. On a busy PC its clock leaves out what it can't catch up with, and an
  // input by the old clock would be too far ahead, and refused.
  const follow = (tick) => { const off = c.now() - tick; if (off < 0 || off > 24) c.ahead -= off; };

  ws.on('message', (data, isBinary) => {
    c.bytesIn += data.length;
    if (!isBinary) {
      const m = JSON.parse(data);
      c.heard.push(m);
      if (c.heard.length > 2000) c.heard.splice(0, 1000);
      if (m.t === 'room') { if (m.status === 'playing' && c.room?.status === 'countdown') follow(m.at); c.room = m; if (m.status === 'gather') { c.begin = null; c.table = null; } }
      else if (m.t === 'begin') { c.begin = m; c.picture = null; }
      else if (m.t === 'seat') c.token = m.token;
      else if (m.t === 'table') c.table = m;
      else if (m.t === 'end') c.result = m.result;
      else if (m.t === 'left') c.room = null;
      else if (m.t === 'lobby') c.lobby = m.rooms;
      else if (m.t === 'lobby+' && c.lobby) c.lobby = [...m.set, ...c.lobby.filter((r) => !m.gone.includes(r.id) && !m.set.some((s) => s.id === r.id))];
    } else {
      const r = new Reader(data), kind = r.u8();
      if (kind === BIN.PONG) {
        const trip = performance.now() - r.u32();
        if (trip <= c.trip + 0.5) { c.trip = Math.min(trip, c.trip); c.ahead = r.u32() + r.u8() / 256 + trip / 2 / STEP_MS - performance.now() / STEP_MS; } else r.take(5);
        c.margin = r.i8();
      } else {
        c.tick = wholeTick(r.u16(), c.tick || c.begin.at);
        if (c.room.status === 'playing') follow(c.tick);      // the first one speaks of the step at which the match will begin
        c.picture = kind === BIN.FULL ? r.take(r.left).slice() : patch(c.picture, r);
        c.pictures++;
        if (kind === BIN.FULL) c.fulls++;
        c.onPicture?.(kind);
      }
    }
    for (const look of [...waiting]) look();
  });
  ws.on('close', (code, why) => { c.closed = { code, why: String(why) }; for (const look of [...waiting]) look(); });
  await new Promise((done, fail) => { ws.once('open', done); ws.once('error', fail); ws.once('unexpected-response', (_, res) => fail(Object.assign(new Error(`HTTP ${res.statusCode}`), { status: res.statusCode }))); });
  ws.on('error', () => {});
  if (!hello) return c;
  c.send('hello', { p: PROTOCOL, key, name, look, games: { ...Object.fromEntries(Object.entries(GAMES).map(([id, g]) => [id, g.v])), ...games } });
  c.welcome = await c.until(() => c.last('welcome') || c.closed);
  for (let i = 0; i < 3; i++) { c.ping(); await sleep(15); }
  await c.until(() => c.ahead !== null || c.closed);
  return c;
}
