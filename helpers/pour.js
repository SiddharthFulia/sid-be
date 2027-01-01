// Bytes into a stream piece by piece. In one go a file of 40 MB is packed for the other side (TLS) in one go as well, and
// nobody else is answered meanwhile. Who takes them slowly gets them slowly. What goes wrong is said by the stream.
import { setImmediate as breathe } from 'node:timers/promises';

const PIECE = 256 * 1024;

export async function pour(bytes, stream) {
  for (let i = 0; i < bytes.length && !stream.destroyed; i += PIECE) {
    if (stream.write(bytes.subarray(i, i + PIECE))) await breathe();
    else await new Promise((on) => { const go = () => { for (const e of ['drain', 'close', 'error']) stream.off(e, go); on(); }; for (const e of ['drain', 'close', 'error']) stream.on(e, go); });
  }
  if (!stream.destroyed) stream.end();
}
