// Bytes to the players. A message for many is put into its WebSocket frame once and
// the same buffer goes to every socket.

import { Sender } from 'ws';

const BINARY = { fin: true, opcode: 2, mask: false, rsv1: false, readOnly: true };
const TEXT = { ...BINARY, opcode: 1 };
const MOST = 256 * 1024;      // of JSON waiting for somebody who doesn't read

export const binaryFrame = (bytes) => Buffer.concat(Sender.frame(bytes, BINARY));
export const textFrame = (message) => Buffer.concat(Sender.frame(Buffer.from(typeof message === 'string' ? message : JSON.stringify(message)), TEXT));

export function put(conn, frame) {
  if (conn.ws.readyState !== 1) return;
  if (conn.sock.writableLength > MOST) { conn.ws.terminate(); return; }
  conn.sock.write(frame);
}
export const say = (conn, message) => { if (conn) put(conn, textFrame(message)); };
export const refuse = (conn, to, code, text) => say(conn, { t: 'no', to, code, say: text });
