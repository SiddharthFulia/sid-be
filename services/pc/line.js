// The line to the PC with the graphics card. It stands at the owner's home and nothing reaches it, so it
// keeps one long request open and gets its orders as the answer.
//
//   An order is carried out once at most. It is given to one program on the PC and to no other, and it is
//   void a minute after it was made, whether somebody took it or not. The same program gets it a second time
//   only if it asks again without having had it: it says the number of the last order it has (`after`).
//   Nothing is written down: after a restart of this server there are no orders.
//
//   One program holds the line. Who comes new takes it over, and the one before gets no orders any more until
//   the new one has been silent for a while. So two windows never both work for the owner. The small starter,
//   which only waits for somebody to ask for a start, never takes the line from a program that is alive.
//
// Times are measured by a clock that nobody can set. The clock on the wall only goes along, so that the PC can
// count down by the difference of two times of this server, whatever its own clock says.

import { performance } from 'node:perf_hooks';

const MOST_N = 2 ** 52;
const MOST_AT_ONCE = 12;

export function createLine({ waitMs = 25_000, voidMs = 60_000, silentMs = 45_000, mono = () => performance.now(), wall = Date.now, onGiven = () => {}, onVoid = () => {}, onHolder = () => {}, onSilent = () => {} } = {}) {
  let holder = null;            // { id, starter, seen, seenAt }
  let waiting = null;           // { id, after, done }
  let last = 0, closed = false, silence = null;
  const before = new Set();     // who had the line once
  const left = new Set();       // who said goodbye: a request of theirs that comes in after it doesn't count
  const orders = new Map();     // n -> { n, do, program, mode, madeAt, givenTo, timer }

  const alive = () => !!holder && mono() - holder.seen < silentMs;

  /** True when this program holds the line, which every sign of life makes sure of. */
  function claim(id, starter) {
    if (left.has(id)) return false;
    if (holder?.id !== id) {
      if (alive() && (before.has(id) || (starter && !holder.starter))) return false;
      const was = holder;
      if (was) before.add(was.id);
      if (before.size > 50) before.delete(before.values().next().value);
      before.delete(id);
      waiting?.done([]);
      holder = { id, starter };
      onHolder(!!was?.starter);
    }
    Object.assign(holder, { starter, seen: mono(), seenAt: wall() });
    clearTimeout(silence);
    silence = setTimeout(onSilent, silentMs + 5);
    silence.unref?.();
    return true;
  }

  const open = (o) => mono() - o.madeAt < voidMs;
  function take(id, after) {
    const mine = [...orders.values()].filter((o) => open(o) && (o.givenTo ? o.givenTo === id && o.n > after : true)).slice(0, MOST_AT_ONCE);
    const now = wall();
    return mine.map((o) => {
      const again = !!o.givenTo;
      o.givenTo = id;
      if (!again) onGiven(o.n);
      return { n: o.n, do: o.do, program: o.program, mode: o.mode, until: Math.round(now + voidMs - (mono() - o.madeAt)) };
    });
  }

  return {
    claim,
    on: alive,
    holder: () => (holder ? { id: holder.id, starter: holder.starter, seenAt: holder.seenAt } : null),
    isMine: (id) => holder?.id === id,

    /** The orders for the one who holds the line, as soon as there are some, or none after a while. `gone` ends it early. */
    ask(id, after, gone) {
      if (after > last && after <= MOST_N) last = after;             // it has seen a higher number: the clock of this server went back
      waiting?.done([]);                                             // one program, one request: the older one is a dead connection
      const now = take(id, after);
      if (now.length || closed) return Promise.resolve(now);
      return new Promise((resolve) => {
        const mine = { id, after };
        const timer = setTimeout(() => mine.done([]), waitMs);
        mine.done = (list) => {
          clearTimeout(timer);
          if (waiting === mine) waiting = null;
          resolve(list);
        };
        gone?.addEventListener('abort', () => mine.done([]), { once: true });
        waiting = mine;
      });
    },

    /** One order, from words that were checked. `numbered` hears its number before the PC can have it. */
    give({ do: verb, program, mode }, numbered = () => {}) {
      last = Math.max(last + 1, wall());
      const order = { n: last, do: verb, program, mode, madeAt: mono(), givenTo: null };
      order.timer = setTimeout(() => { orders.delete(order.n); onVoid(order.n, !!order.givenTo); }, voidMs);
      order.timer.unref?.();
      orders.set(order.n, order);
      numbered(order.n);
      if (waiting) { const { id, after, done } = waiting; done(take(id, after)); }
      return order.n;
    },
    /** The PC has said something about it, so it has it. */
    drop(n) { clearTimeout(orders.get(n)?.timer); orders.delete(n); },

    /** The program on the PC ends in order: whoever comes next needn't wait. */
    bye(id) {
      if (holder?.id !== id) return;
      left.add(id);                                                  // every start of a program has an id of its own
      if (left.size > 50) left.delete(left.values().next().value);
      waiting?.done([]);
      holder.seen = -Infinity;
    },
    /** This server ends: an open request would keep it waiting. */
    close() { closed = true; waiting?.done([]); clearTimeout(silence); for (const o of orders.values()) clearTimeout(o.timer); orders.clear(); },
  };
}
