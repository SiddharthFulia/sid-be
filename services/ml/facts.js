// The log of a run: what happened, as facts and numbers (README.md, "The log of a run"). The page makes sentences of it.
// Nothing of anybody's data is ever in a line: no value, no name of a file or a column.
//
// The lines are gathered here and written down as events of the run, run.log, once a second at most. Both places get the
// same lines by the same rules; only three of them the PC has to tell by itself.

import { note } from './stream.js';

const SECOND = 1000, USE_MS = 5 * SECOND, MOST = 60;
/** What only the PC knows, and the first of each has to be there: everything else it sends in a log is dropped. */
const FROM_PC = { loaded: ['rows', 'columns', 'bytes', 'ms'], use: ['memory', 'temperature', 'load', 'speed'], test: ['rows'] };
const number = (v) => typeof v === 'number' && Number.isFinite(v);
/** { a: 1, b: null } → { a: 1 } */
const known = (fields) => Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== null && v !== undefined));
/** Long runs have fewer lines about their rounds. */
const gapAt = (ran) => (ran < 60 * SECOND ? SECOND : ran < 300 * SECOND ? 2 * SECOND : 5 * SECOND);

// Which phases a run had already: they are told once, and a run with a file has many turns. Forgotten when it is over.
const phases = new Map();
const phasesOf = (id) => { if (!phases.has(id)) phases.set(id, new Set()); if (phases.size > 1000) phases.delete(phases.keys().next().value); return phases.get(id); };

export class Log {
  /** Of one turn of a run. */
  constructor(diary) { Object.assign(this, { diary, lines: [], begun: Date.now(), wroteAt: 0, last: 0, timer: null, round: null, roundAt: -Infinity, useAt: Date.now(), rows: 0, pieceAt: Date.now(), fromPc: new Set() }); }

  add(what, fields = {}, at = Date.now()) {
    if (this.lines.length >= MOST) this.write();
    this.lines.push({ at, what, ...known(fields) });
    this.timer ??= setTimeout(() => this.write(), Math.max(0, this.wroteAt + SECOND - Date.now())).unref();
  }
  /** What is there and not written down yet, in order. */
  take() {
    clearTimeout(this.timer);
    this.timer = null;
    const lines = this.lines.splice(0).map((line) => ({ ...line, at: Math.max(line.at, this.last) })).sort((a, b) => a.at - b.at);
    this.last = lines.at(-1)?.at ?? this.last;
    return lines;
  }
  write() {
    const lines = this.take();
    this.wroteAt = Date.now();
    if (lines.length) note(this.diary, 'run.log', { lines });
  }

  // ── What a run does ──

  /** A piece was learned. Several within a second are one line. */
  piece({ pass, passes, part, parts, rows, bytes }) {
    const now = Date.now(), ms = now - this.pieceAt, before = this.lines.at(-1);
    this.pieceAt = now;
    this.rows += rows;
    if (before?.what === 'piece' && before.pass === pass) { Object.assign(before, { at: now, part, rows: before.rows + rows, bytes: before.bytes + bytes, ms: before.ms + ms, count: (before.count ?? 1) + 1 }); return; }
    this.add('piece', { pass, passes, part, parts, rows, bytes, ms }, now);
  }
  /** After a restart of this server: what it had already. */
  knew({ phase, frames }) { const told = phasesOf(this.diary.id); for (const id of [phase, ...(frames ?? []).map((f) => f.phase)]) if (id) told.add(id); }
  /** What came of its frames: their phases, and the newest values. */
  steps({ step, of, phase, frames, points }) {
    const told = phasesOf(this.diary.id);
    for (const id of [...(frames ?? []).map((f) => f.phase), phase]) if (typeof id === 'string' && id && !told.has(id) && told.size < 60) { told.add(id); this.add('phase', { phase: id }); }
    const at = points?.at(-1), now = Date.now(), is = number(at?.step) ? at.step : step;
    if (!at || is === this.toldStep) return;                             // several frames of the same moment come with the same points
    this.round = { step: is, of, loss: number(at.loss) ? at.loss : null, score: number(at.accuracy) ? at.accuracy : null };
    if (now - this.roundAt >= gapAt(now - this.begun)) this.tellRound(now);
  }
  tellRound(now = Date.now()) { if (!this.round) return; this.add('round', this.round, now); Object.assign(this, { toldStep: this.round.step, round: null, roundAt: now }); }
  /** How much it takes, every few seconds, as long as the PC doesn't tell that by itself. */
  use({ memory, temperature, load }) {
    const now = Date.now(), took = now - this.useAt;
    if (took < USE_MS || this.fromPc.has('use') || !(memory > 0)) return;
    this.add('use', { memory: Math.round(memory), temperature: number(temperature) ? temperature : null, load: number(load) ? Math.round(load) : null, speed: this.rows ? Math.round((this.rows * SECOND) / took) : null }, now);
    Object.assign(this, { useAt: now, rows: 0 });
  }
  /** What the PC wrote. now: its clock when it sent this. */
  hear(lines, now) {
    if (!Array.isArray(lines)) return;
    const shift = number(now) ? Date.now() - now : 0;
    for (const line of lines.slice(0, 50)) {
      const fields = Object.hasOwn(FROM_PC, line?.what ?? '') ? FROM_PC[line.what] : null;
      if (!fields || !number(line[fields[0]])) continue;
      this.fromPc.add(line.what);
      this.add(line.what, Object.fromEntries(fields.filter((name) => number(line[name])).map((name) => [name, line[name]])), number(line.at) ? Math.min(Date.now(), Math.max(this.begun, Math.round(line.at + shift))) : Date.now());
    }
  }
  /** It gives its slot back. */
  gave(why) { this.tellRound(); this.add('gave', { why }); this.write(); }
}

/**
 * The last lines of a run, before its last event: there its stream ends. log: of its turn, null when it had none.
 * tested: rows it was scored on. saved: bytes of its model.
 */
export function lastLines(diary, log, { status, ms, code, tested, saved }) {
  log?.tellRound();
  const at = Date.now(), lines = log?.take() ?? [];
  if (tested > 0 && !log?.fromPc.has('test')) lines.push({ at, what: 'test', rows: tested });
  if (saved > 0) lines.push({ at, what: 'saved', bytes: saved });
  lines.push({ at, what: 'end', status, ms: Math.round(ms), ...(code && { code }) });
  note(diary, 'run.log', { lines });
  phases.delete(diary.id);
}
/** One line of a run that has no turn right now. While it has one, only its Log writes: two diaries of one run would count the same numbers. */
export const logLine = (diary, what, fields) => note(diary, 'run.log', { lines: [{ at: Date.now(), what, ...known(fields) }] });
