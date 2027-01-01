// The short way between the API and the judge: a line on this computer, one JSON in each row. What goes over it makes
// things quick, and nothing depends on it. That somebody waits, and what came out, stands in the file both of them read
// (store.js), and a message in RabbitMQ wakes the judge as well. So either side may go and come back at any time.
//
//   API → judge     look                 there is something to do
//                   stop { id }          its visitor doesn't want it any more
//                   lag { ms }           how late the API is right now, because of its work
//   judge → API     hello { runs: [{ id, events }] }     what it has at work, everything of it from the beginning
//                   event { id, event }

import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { WIRE } from './config.js';

const ROW = 16 * 1024 * 1024;                          // longer is no message of ours
const BEHIND = 32 * 1024 * 1024;                       // who doesn't read for so long is cut off and comes again

/** Calls hear(message) for every row, and gives a function that sends one. */
function talk(socket, hear) {
  let parts = [], size = 0;
  socket.setNoDelay?.(true);
  socket.on('error', () => {});                        // 'close' follows
  socket.on('data', (data) => {
    for (let from = 0; ;) {
      const end = data.indexOf(10, from);
      if (end < 0) { parts.push(data.subarray(from)); size += data.length - from; break; }
      const row = parts.length ? Buffer.concat([...parts, data.subarray(from, end)]) : data.subarray(from, end);
      parts = []; size = 0; from = end + 1;
      let message;
      try { message = JSON.parse(row.toString('utf8')); } catch { socket.destroy(); return; }
      hear(message);
    }
    if (size > ROW) socket.destroy();
  });
  return (message) => {
    if (socket.destroyed || !socket.writable) return false;
    if (socket.writableLength > BEHIND) { socket.destroy(); return false; }
    socket.write(`${JSON.stringify(message)}\n`);
    return true;
  };
}

/** The API's end. hear(message) · send(message) → did anybody get it · close() */
export function listenForJudge({ hear, came = () => {}, gone = () => {}, where = WIRE }) {
  let server = null, over = false, again = null;
  const judges = new Map();                            // socket → send
  const begin = () => {
    if (over) return;
    if (process.platform !== 'win32') {
      fs.mkdirSync(path.dirname(where), { recursive: true, mode: 0o700 });
      fs.rmSync(where, { force: true });               // left behind by an API that was killed
    }
    server = net.createServer((socket) => {
      judges.set(socket, talk(socket, hear));
      socket.on('close', () => { judges.delete(socket); if (!judges.size) gone(); });
      came();
    });
    // The API before this one may still be ending. Until then the judge is woken by RabbitMQ and by looking.
    server.on('error', () => { again = setTimeout(begin, 1000); again.unref(); });
    server.listen(where, () => { if (process.platform !== 'win32') fs.chmodSync(where, 0o600); });
    server.unref();
  };
  begin();
  return {
    send: (message) => [...judges.values()].map((send) => send(message)).some(Boolean),
    here: () => judges.size > 0,
    close() {
      over = true;
      clearTimeout(again);
      for (const socket of judges.keys()) socket.destroy();
      return new Promise((done) => { if (server?.listening) server.close(() => done()); else done(); });
    },
  };
}

/** The judge's end. It comes back by itself: at once, then every quarter of a second, in the end every two seconds. */
export function callApi({ hear, came = () => {}, where = WIRE }) {
  let socket = null, send = () => false, over = false, wait = 0, again = null;
  const begin = () => {
    if (over) return;
    socket = net.connect(where);
    const mine = talk(socket, hear);
    socket.once('connect', () => { wait = 0; send = mine; came(); });
    socket.once('close', () => {
      send = () => false;
      if (over) return;
      wait = Math.min(2000, wait + 250);
      again = setTimeout(begin, wait);
      again.unref();
    });
    socket.unref();
  };
  begin();
  return { send: (message) => send(message), close() { over = true; clearTimeout(again); socket?.destroy(); } };
}
