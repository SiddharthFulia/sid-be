// The pieces of a large file that are in memory: of the runs at work, and of the next few in line. Nobody else has any.
//
// A window is a row of places, one for each of the next pieces. A place is as large as a piece can be, so what is
// here and on its way can never be more than places × that size, however much is sent and however fast. A piece
// needs its place before its first byte is read. It is given away when the training takes it, and its place goes to
// the next one.

import { PIECES } from './config.js';

const all = new Set();
/** For the owner's page and the tests: what all windows hold now, here or on the way. */
export const heldNow = () => { let bytes = 0; for (const w of all) bytes += w.bytes(); return bytes; };
export const comingNow = () => { let n = 0; for (const w of all) n += w.coming.size; return n; };

/** The largest pack of one piece with so many columns. */
export const largest = (d) => Math.min(PIECES.bytes, PIECES.rows * d * 8) + PIECES.rows * 8 + PIECES.headBytes;

export class Window {
  constructor({ parts, passes, d, max, at = [0, 0] }) {
    Object.assign(this, { parts, passes, d, size: largest(d), here: new Map(), coming: new Map(), byUs: new Map(), since: Date.now(), begun: false, closed: false, atWork: false });
    this.next = at[0] * parts + at[1];
    this.end = parts * passes;
    this.resize(max);
    all.add(this);
  }

  /** From the smaller window of somebody in line to the one of a run at work, and back. What no longer has a place goes. */
  resize(max) {
    this.places = Math.max(1, Math.min(PIECES.most, Math.floor(max / this.size)));
    this.max = this.places * this.size;
    for (const k of [...this.here.keys()]) if (!this.inside(k)) this.here.delete(k);
    for (const [k, one] of [...this.coming]) if (!this.inside(k)) this.drop(k, one);
    for (const k of [...this.byUs.keys()]) if (!this.inside(k)) this.byUs.delete(k);
  }
  drop(k, one) { this.coming.delete(k); one.end(one.why()); }
  inside(k) { return !this.closed && k >= this.next && k < Math.min(this.end, this.next + this.places); }
  number(pass, part) { return pass * this.parts + part; }
  pair(k) { return [Math.floor(k / this.parts), k % this.parts]; }
  bytes() { let n = 0; for (const p of this.here.values()) n += p.length; for (const one of this.coming.values()) n += one.held; return n; }

  /** What should be sent, the most urgent first. A piece on its way is still in it. */
  want() {
    const list = [];
    for (let k = this.next; k < Math.min(this.end, this.next + this.places) && !this.closed; k++) if (!this.here.has(k)) list.push(this.pair(k));
    return list;
  }
  /** 'want', 'have' (here, or taken already) or 'no'. */
  asks(pass, part) {
    const k = this.number(pass, part);
    if (this.closed || part >= this.parts || pass >= this.passes) return 'no';
    return k < this.next || this.here.has(k) ? 'have' : this.inside(k) ? 'want' : 'no';
  }
  /** Is the next piece on its way, and did some of it come in the last seconds? */
  arriving() { const one = this.coming.get(this.next); return !!one && one.alive(); }
  ready() { return this.next >= this.end || this.here.has(this.next); }
  /** In how many ms the next piece is here if it goes on coming as fast as until now. null: too little of it came to say. */
  lacks() {
    if (this.ready()) return 0;
    const one = this.coming.get(this.next), took = Date.now() - (one?.from ?? Infinity);
    return one?.came > 0 && took >= 300 ? Math.min(PIECES.endMs, (Math.max(0, one.said - one.came) * took) / one.came) : null;
  }
  /**
   * The server itself keeps a piece waiting: at the door, while it is looked at, or until its page may ask again. That time
   * is counted for each piece, and whoever asks whether somebody is late or slow takes it off.
   */
  keeps(k, until = Infinity) { this.goes(k); const one = this.byUs.get(k) ?? { ms: 0 }; this.byUs.set(k, Object.assign(one, { from: Date.now(), until })); }
  goes(k) { const one = this.byUs.get(k); if (one) Object.assign(one, { ms: this.ours(k), until: 0 }); }
  /** ms of it for the next piece. */
  ours(k = this.next) { const one = this.byUs.get(k); return one ? one.ms + Math.max(0, Math.min(Date.now(), one.until) - one.from) : 0; }
  /** Nothing more has room. */
  full() { return !this.want().length; }

  /** A place for a piece that is about to be read. Who tries again takes over: the connection of before is lost. why(): the error for whoever loses it. */
  reserve(pass, part, why) {
    const k = this.number(pass, part), before = this.coming.get(k);
    if (before) this.drop(k, before);
    const one = { held: this.size, why, end() {}, alive: () => true };
    this.coming.set(k, one);
    this.begun = true;
    return {
      one,
      put: (pack) => { if (this.coming.get(k) !== one || !this.inside(k)) return false; this.coming.delete(k); this.here.set(k, pack); this.since = Date.now(); this.changed?.(); return true; },
      /** Gives true when it was still its own. */
      release: () => { if (this.coming.get(k) !== one) return false; this.coming.delete(k); this.goes(k); return true; },
    };
  }
  /** The next piece, out of the window, or null. */
  take() {
    const pack = this.here.get(this.next);
    if (!pack) return null;
    this.here.delete(this.next);
    const at = this.pair(this.next), ours = this.ours();
    this.byUs.delete(this.next);
    this.next += 1;
    this.since = Date.now();
    this.changed?.();
    return { pass: at[0], part: at[1], pack, ours };
  }
  /** What was taken was not learned after all: it will be needed again. */
  back([pass, part]) {
    const k = this.number(pass, part);
    if (k === this.next) return;
    this.next = k;
    this.since = Date.now();
    for (const key of [...this.here.keys()]) if (!this.inside(key)) this.here.delete(key);
    for (const [key, one] of [...this.coming]) if (!this.inside(key)) this.drop(key, one);
    for (const key of [...this.byUs.keys()]) if (!this.coming.has(key)) this.byUs.delete(key);
    this.changed?.();
  }
  close() {
    this.closed = true;
    all.delete(this);
    this.here.clear(); this.byUs.clear();
    for (const [k, one] of [...this.coming]) this.drop(k, one);
    this.changed = null;
  }
  shown() {
    const [pass, part] = this.pair(Math.min(this.next, this.end - 1));
    return { want: this.want(), pass, passes: this.passes, part, parts: this.parts, window: { bytes: [...this.here.values()].reduce((n, p) => n + p.length, 0), max: this.max } };
  }
}
