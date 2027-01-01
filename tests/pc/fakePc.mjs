// A PC with the graphics card, as remote.py is one, for the tests: it asks for orders, says what runs, and
// can be rude. Nothing in here starts a program.
import crypto from 'node:crypto';

export const NAMES = ['comfyui', 'pictures', 'sound', 'downloads', 'sentinel', 'learning'];
export const program = (name, more = {}) => ({ name, state: 'running', since: 1_000_000, restarts: 0, memory: 5e8, work: [], waitsFor: null, ...more });

export function fakePc(at, token, { starter = false, id = crypto.randomBytes(16).toString('hex') } = {}) {
  let after = 0, i = 0, ask = 0;
  const headers = { authorization: `Bearer ${token}`, 'x-watcher': id, ...(starter && { 'x-role': 'starter' }) };
  const me = {
    id, headers,
    /** One long request. What it brought counts as had, unless `lost`. */
    async ask({ lost = false, signal } = {}) {
      ask += 1;
      const res = await fetch(`${at}/api/gpu-worker/orders?after=${after}`, { headers: { ...headers, 'x-ask': String(ask) }, signal });
      const body = await res.json();
      if (!lost) for (const o of body.data?.orders ?? []) after = Math.max(after, o.n);
      return { ...body.data, status: res.status, code: body.code, asked: ask };
    },
    async say(more = {}, log = []) {
      const res = await fetch(`${at}/api/gpu-worker/state`, {
        method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify({ watcher: !starter, startsWithWindows: true, now: 1_000_060, programs: starter ? [] : NAMES.map((n) => program(n)), card: { temperature: 50, memoryUsed: 4e9, memoryTotal: 34e9, load: 20 }, log: log.map((l) => ({ i: (i += 1), at: 1_000_060, ...l })), ...more }),
      });
      return { ...(await res.json()), status: res.status };
    },
    step: (order, step, name) => me.say({}, [{ n: order.n, step, program: name ?? (order.program === 'all' ? undefined : order.program) }]),
  };
  return me;
}
