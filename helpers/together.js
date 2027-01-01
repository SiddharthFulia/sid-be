// Who asks for the same at the same moment gets the same, made once. A hundred people open the largest city: without
// this its 31 MB would be in memory a hundred times.

const going = new Map(), held = new Map();

/** One `make()` for everybody who asks for `key` until it is done. */
export function once(key, make) {
  if (!going.has(key)) going.set(key, make().finally(() => going.delete(key)));
  return going.get(key);
}

/**
 * The same for a large answer: it is shared until the last of these responses has been sent, because that long its bytes
 * are in memory. `make(signal)`; the signal fires when all of them have left.
 */
export async function shared(res, key, make) {
  const gone = () => Object.assign(new Error('nobody waits for it any more'), { code: 'GONE' });
  if (res.req.socket.destroyed) throw gone();       // its 'close' may be over, and nobody would give back
  let one = held.get(key);
  if (!one) {
    const stop = new AbortController();
    held.set(key, one = { people: 0, stop });
    one.answer = make(stop.signal);
  }
  one.people += 1;
  const leave = () => { if ((one.people -= 1) || held.get(key) !== one) return; held.delete(key); one.stop.abort(); };
  res.once('close', leave);
  try { return await one.answer; } catch (err) { if (held.get(key) === one) held.delete(key); throw err; }
}

/** How many large answers are held now. */
export const heldAnswers = () => held.size;
