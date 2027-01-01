// The line to the PC with the graphics card. It stands at the owner's home and nothing reaches it, so it
// keeps a long request open and gets its orders as the answer.
//
//   An order is carried out once at most. It is given to one program on the PC and to no other, and it is
//   void a minute after it was made, whether somebody took it or not. The same program gets it a second time
//   only if it asks again without having had it: it says the number of the last order it has (`after`).
//   Nothing is written down: after a restart of this server there are no orders.
//
//   Two listen there, each on a place of its own: the script (the window with the programs) and the small
//   starter, which opens a window and can end a script that hangs. An order is made for one of the two.
//   In one place only one program counts. Who comes new takes it over, and the one before gets no orders any
//   more until the new one has been silent for a while. So two windows never both work for the owner.
//
// Times are measured by a clock that nobody can set. The clock on the wall only goes along, so that the PC can
// count down by the difference of two times of this server, whatever its own clock says.

import { performance } from 'node:perf_hooks';

const MOST_N = 2 ** 52;
const MOST_AT_ONCE = 12;
export const ROLES = ['script', 'starter'];

export function createLine({ waitMs = 25_000, voidMs = 60_000, silentMs = 45_000, mono = () => performance.now(), wall = Date.now, onGiven = () => {}, onVoid = () => {}, onHolder = () => {}, onSilent = () => {} } = {}) {
  let last = 0, closed = false;
  // holder: { id, can, seen, seenAt } · waiting: { id, after, early, done } · before: who had the place once
  const places = Object.fromEntries(ROLES.map((role) => [role, { holder: null, waiting: null, silence: null, before: new Set() }]));
  const left = new Set();       // who said goodbye: a request of theirs that comes in after it doesn't count
  const orders = new Map();     // n -> { n, do, program, mode, to, madeAt, givenTo, timer }

  const quiet = (role) => (places[role].holder ? mono() - places[role].holder.seen : Infinity);
  const on = (role) => (role ? quiet(role) < silentMs : ROLES.some((one) => quiet(one) < silentMs));

  /** True when this program has the place, which every sign of life makes sure of. `can`: what it knows besides the three verbs. */
  function claim(id, role, can = []) {
    if (left.has(id)) return false;
    const place = places[role], { before } = place, fresh = place.holder?.id !== id;
    if (fresh) {
      if (on(role) && before.has(id)) return false;
      const was = place.holder;
      if (was) before.add(was.id);
      if (before.size > 50) before.delete(before.values().next().value);
      before.delete(id);
      place.waiting?.done([]);
      place.holder = { id };
    }
    Object.assign(place.holder, { can, seen: mono(), seenAt: wall() });
    clearTimeout(place.silence);
    place.silence = setTimeout(() => onSilent(role), silentMs + 5);
    place.silence.unref?.();
    if (fresh) onHolder(role);
    return true;
  }

  const open = (o) => mono() - o.madeAt < voidMs;
  function take(id, role, after) {
    const mine = [...orders.values()].filter((o) => o.to === role && open(o) && (o.givenTo ? o.givenTo === id && o.n > after : true)).slice(0, MOST_AT_ONCE);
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
    on,
    /** Milliseconds since it was heard of. */
    quiet,
    holder: (role) => { const { holder } = places[role]; return holder ? { id: holder.id, seenAt: holder.seenAt } : null; },
    can: (role, what) => !!places[role].holder?.can.includes(what),

    /**
     * The orders for the one who has the place, as soon as there are some, or none after a while. `gone` ends it
     * early, and so does `early()` when it says that there is something else to tell.
     */
    ask(id, role, after, { gone, early = () => false } = {}) {
      const place = places[role];
      if (after > last && after <= MOST_N) last = after;             // it has seen a higher number: the clock of this server went back
      place.waiting?.done([]);                                       // one program, one request: the older one is a dead connection
      const now = take(id, role, after);
      if (now.length || closed || early()) return Promise.resolve(now);
      return new Promise((resolve) => {
        const mine = { id, after, early };
        const timer = setTimeout(() => mine.done([]), waitMs);
        mine.done = (list) => {
          clearTimeout(timer);
          if (place.waiting === mine) place.waiting = null;
          resolve(list);
        };
        gone?.addEventListener('abort', () => mine.done([]), { once: true });
        place.waiting = mine;
      });
    },
    /** There may be something else to tell. */
    wake() { for (const { waiting } of Object.values(places)) if (waiting?.early()) waiting.done([]); },

    /** One order, from words that were checked. `numbered` hears its number before the PC can have it. */
    give({ do: verb, program, mode, to }, numbered = () => {}) {
      last = Math.max(last + 1, wall());
      const order = { n: last, do: verb, program, mode, to, madeAt: mono(), givenTo: null };
      order.timer = setTimeout(() => { orders.delete(order.n); onVoid(order.n, !!order.givenTo); }, voidMs);
      order.timer.unref?.();
      orders.set(order.n, order);
      numbered(order.n);
      const { waiting } = places[to];
      if (waiting) waiting.done(take(waiting.id, to, waiting.after));
      return order.n;
    },
    /** The PC has said something about it, so it has it. */
    drop(n) { clearTimeout(orders.get(n)?.timer); orders.delete(n); },

    /** The program on the PC ends in order: whoever comes next needn't wait. */
    bye(id, role) {
      const { holder, waiting } = places[role];
      if (holder?.id !== id) return;
      left.add(id);                                                  // every start of a program has an id of its own
      if (left.size > 50) left.delete(left.values().next().value);
      waiting?.done([]);
      holder.seen = -Infinity;
    },
    /** Somebody else has seen its end. Not for good, as a goodbye is: should it speak all the same, it is there again. */
    gone(id, role) {
      const { holder, waiting } = places[role];
      if (!id || holder?.id !== id) return false;
      waiting?.done([]);
      holder.seen = -Infinity;
      return true;
    },
    /** This server ends: an open request would keep it waiting. */
    close() {
      closed = true;
      for (const { waiting, silence } of Object.values(places)) { waiting?.done([]); clearTimeout(silence); }
      for (const o of orders.values()) clearTimeout(o.timer);
      orders.clear();
    },
  };
}
