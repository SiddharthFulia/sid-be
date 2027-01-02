// How much of a press is kept and sent. Everything here is measured as JSON, because that is how it is kept and sent, and
// everything a program said is cut here, whatever it is: a program can name its own faults too.

import { PRESS } from './config.js';

const { all: ALL, first: FIRST, other: OTHER, error: ERROR } = PRESS.result;
/** What all the others leave for the first one that isn't right. */
const KEPT = FIRST + 2 * ERROR + 3 * PRESS.shown;
const size = (value) => Buffer.byteLength(JSON.stringify(value));
/** What is no letter: one sign instead of the six letters JSON has for it. */
const NO_LETTER = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/** The beginning of a text that needs at most `most` bytes, and a sign behind it when something is missing. */
export function short(text, most) {
  const cut = text.length > most, clean = (cut ? text.slice(0, most).replace(/[\uD800-\uDBFF]$/, '') : text).toWellFormed().replace(NO_LETTER, '\uFFFD');
  let s = clean;
  for (let is; (is = size(s)) > most;) s = s.slice(0, Math.min(s.length - 1, Math.floor((s.length * most) / is)));
  return cut || s.length < clean.length ? `${s.replace(/[\uD800-\uDBFF]$/, '')}\n…` : clean;
}

// Without the line that was cut in two, unless that is most of it.
const toLine = (piece) => { const at = piece.lastIndexOf('\n'); return at > piece.length / 2 ? piece.slice(0, at) : piece; };
const fromLine = (piece) => { const at = piece.indexOf('\n'); return at >= 0 && at < piece.length / 2 ? piece.slice(at + 1) : piece; };

/**
 * The same for what stopped a program: its beginning and its end, because some languages say first what it was and others last.
 * cut: the program wrote more than this, and the end of it is missing.
 */
export function ends(text, most, cut = false) {
  const all = cut ? toLine(text) : text;
  let s = short(all, Infinity);
  for (let n = most; size(s) > most; n = Math.floor(n * 0.9)) s = short(`${toLine(all.slice(0, Math.floor(n * 0.4)))}\n…\n${fromLine(all.slice(-Math.floor(n * 0.5)))}`, Infinity);
  return s;
}

const there = (fields) => Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined && v !== null && v !== ''));
/** What is always told of a test, some 200 bytes. */
const bare = ({ name, group, status, ms, memory, limit, changed, breaks, fault: f }) => ({
  name, group, status, ms, memory, limit, ...there({ breaks, changed: changed && short(String(changed), 80) }),
  ...(f && { fault: there({ fault: /^\w{1,16}$/.test(f.fault) ? f.fault : 'error', line: f.line, code: f.code, signal: f.signal }) }),
});
const isBad = ({ status }) => status !== 'right' && status !== 'skipped';

/**
 * The tests of one result, one after the other. What they printed and answered has ALL bytes together. The first one that
 * isn't right may use the most, because that is where somebody looks, and its part is kept free until then. A test that lost
 * something to this says `short: true`.
 */
export class Budget {
  #left = ALL;
  #seen = false;
  take(test) {
    const first = !this.#seen && isBad(test);
    if (first) this.#seen = true;
    const least = bare(test), may = this.#left - (this.#seen ? 0 : KEPT), { output, stderr, got, want, gotCut, wantCut, fault } = test, more = (o) => size(o) - size(least);
    // An answer can be null: that is what a function gives back that forgot its return.
    let out = { ...bare(test), ...(got !== undefined && { got }), ...(want !== undefined && { want }), ...there({ gotCut, wantCut, stderr: stderr && short(stderr, ERROR) }) };
    if (fault?.text) out.fault.text = short(fault.text, ERROR);
    if (more(out) > may) out = { ...least, short: true };
    if (output) {
      const room = Math.min(first ? FIRST : OTHER, may - more(out) - 40);
      if (room > 100) out.output = short(output, room); else out.short = true;
    }
    this.#left -= more(out);
    return out;
  }
}

/** A result as the text that is kept and sent. It is made once, in the judge, and nobody makes or reads it again. */
export function finished(result) {
  const text = Buffer.from(JSON.stringify(result));
  return text.length <= PRESS.result.most ? text : Buffer.from(JSON.stringify({ ...result, tests: result.tests?.slice(0, 200).map(bare), error: result.error && short(result.error, ERROR), short: true }));
}
/** The little of it the history of a visitor needs. Its error is what the language itself said, and where. */
export function briefOf({ verdict, passed, total, ms, memory, error, line, tests = [] }) {
  const bad = tests.find((t) => t.status !== 'unknown' && isBad(t)), { fault } = bad ?? {};
  const text = error ?? fault?.text ?? '', at = error ? line : fault?.line, where = text && at && !/\bline \d/i.test(text) ? `Line ${at}: ` : '';
  return there({ verdict, passed, total, ms, memory, error: short(where + text, ERROR), failed: bad && { name: bad.name, group: bad.group } });
}
