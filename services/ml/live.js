// The live state (README.md, "The live state"): one stream for a tab, with what is going on in both places and how the
// runs of this visitor are. A hundred tabs must not cost a hundred questions, so there is one look at everything for all
// of them, once a second while somebody listens, and only what changed goes out. What belongs to a visitor is asked for
// when something of theirs changed (touched() in stream.js).
//
// Nothing waits here for somebody who reads slowly: what has no room is left out, and when there is room again the whole
// state of that moment goes out.

import logger from '../../helpers/logger.js';
import { onWork } from './account.js';
import { card } from './card.js';
import { LIMITS } from './config.js';
import { allowance, shownLimits } from './limits.js';
import { lanes, shownOf } from './line.js';
import { available, tables } from './schema.js';
import { kindOf, modelIdOf, showRun } from './store.js';
import { frame, onFull, onTouched } from './stream.js';

const SECOND = 1000, BEAT_MS = 15 * SECOND, MINUTE = 60 * SECOND;
const PLACES = ['server', 'gpu'], MINUTES_AT_ONCE = 20;
export const shown = (run) => showRun(run, { ...shownOf(run), ...(run.finishedAt && { modelId: modelIdOf(run) }) });

// ── The state ───────────────────────────────────────────────────

/** What is the same for everybody. */
function places() {
  const off = !available(), of = (lane, on) => ({ on: on && !off && !lane.closed, closed: !!lane.closed, waiting: off ? 0 : lane.rows().length, running: lane.jobs.length, slots: lane.slots(), pace: lane.pace.shown() });
  const pc = card();
  return { server: of(lanes.server, true), gpu: { ...pc, ...of(lanes.gpu, pc.on) } };
}
/** How long this visitor would wait in each place. */
const waitsOf = (who) => Object.fromEntries(PLACES.map((name) => [name, available() ? lanes[name].estimateFor(who?.owner ?? '', who?.ip) : null]));
const youOf = (who) => (who && available() ? { signedIn: who.signedIn, ...allowance(who), left: who.left } : null);
/** For GET /status, and the first thing a tab hears. */
export function status(who) {
  const all = places(), waits = waitsOf(who);
  return { you: youOf(who), ...Object.fromEntries(PLACES.map((name) => [name, { ...all[name], estimateMs: waits[name] }])), limits: shownLimits(who ? kindOf(who.owner) : 'guest') };
}

/** Each field as JSON, to see which one changed. */
const texts = (fields) => Object.fromEntries(Object.entries(fields ?? {}).map(([name, v]) => [name, JSON.stringify(v)]));
/** `"a":1,"b":2` of the fields that are not what they were. */
const changes = (now, before) => Object.keys(now).filter((name) => now[name] !== before[name]).map((name) => `"${name}":${now[name]}`).join();
/** A wait is told again when it has changed by more than a twentieth, and always when somebody could begin at once or nobody knows any more. */
const otherWait = (now, told) => now !== told && (now === null || told === null || told === undefined || now === 0 || told === 0 || Math.abs(now - told) > Math.max(5 * SECOND, told / 20));

// ── The tabs ────────────────────────────────────────────────────

const tabs = new Set(), byOwner = new Map();                            // owner → their tabs
const event = (type, body) => frame({ seq: null, type, at: Date.now(), body });
const runEvent = (row) => event('live.run', JSON.stringify({ run: shown(row) }));

class Tab {
  /** who: { owner, ip, … } or null. line: { write(text), full(), cut(), end() } of its connection. still(): is that login good yet? */
  constructor(who, line, still) { Object.assign(this, { who, line, still, behind: false, stuckAt: null, askedAt: Date.now() }); }
  get owner() { return this.who?.owner ?? null; }
  /** Everything as it is now, also for somebody who had no room for what came in between. */
  whole({ limits = false } = {}) {
    const now = status(this.who), { server, gpu, you } = now, { q } = available() ? tables() : {};
    if (!limits) delete now.limits;
    Object.assign(this, { behind: false, you: texts(you), waits: { server: server.estimateMs, gpu: gpu.estimateMs }, places: { server: texts(server), gpu: texts(gpu) } });
    const runs = q && this.owner ? [...q.activeOf.all({ owner: this.owner }), ...q.pausedOf.all({ owner: this.owner })] : [];
    this.line.write(event('live.status', JSON.stringify(now)) + runs.map(runEvent).join(''));
  }
  tell(text) { if (this.behind || this.line.full()) { this.behind = true; return false; } this.line.write(text); return true; }
  /** What changed for this tab. shared: { server, gpu } as text, the same for everybody. */
  look(all, shared, asks, now) {
    const parts = [];
    if (this.owner && asks) { const you = texts(youOf(this.who)), what = changes(you, this.you); if (what) { this.you = you; parts.push(`"you":{${what}}`); } }
    const waits = waitsOf(this.who);
    for (const name of PLACES) {
      // Who came since the last look has seen something newer than that.
      const some = [this.places ? changes(all[name], this.places[name]) : shared[name]].filter(Boolean);
      if (otherWait(waits[name], this.waits[name])) { some.push(`"estimateMs":${waits[name]}`); this.waits[name] = waits[name]; }
      if (some.length) parts.push(`"${name}":{${some.join()}}`);
    }
    this.places = null;
    if (parts.length) this.tell(event('live.status', `{${parts.join()}}`));
    if (asks) this.askedAt = now;
  }
}

/** Opens one. Gives { drained(), close() } for its connection. */
export function openTab(who, line, still = () => true) {
  const tab = new Tab(who, line, still);
  tabs.add(tab);
  if (tab.owner) { if (!byOwner.has(tab.owner)) byOwner.set(tab.owner, new Set()); byOwner.get(tab.owner).add(tab); }
  tab.whole({ limits: true });
  start();
  return {
    drained() { tab.stuckAt = null; if (tab.behind && tabs.has(tab)) tab.whole(); },
    close() { leave(tab); },
  };
}
function leave(tab) {
  if (!tabs.delete(tab)) return;
  const all = byOwner.get(tab.owner);
  if (all?.delete(tab) && !all.size) byOwner.delete(tab.owner);
  if (!tabs.size) stop();
}
const end = (tab) => { leave(tab); tab.line.end(); };
/** The streams of somebody who is somebody else now, or gone. The page opens a new one. */
export const endTabsOf = (owner) => { for (const tab of [...(byOwner.get(owner) ?? [])]) end(tab); };
export const closeTabs = () => { for (const tab of [...tabs]) end(tab); };
export const tabsNow = () => tabs.size;
// A run that is followed goes before a tab: without its events a file can't be sent. Whoever has no run at work or in a line leaves first.
onFull(() => {
  const ask = available() && tables().q.countActive.pluck(), one = [...tabs].find((tab) => !(ask && tab.owner && ask.get({ owner: tab.owner }))) ?? [...tabs][0];
  if (one) end(one);
  return !!one;
});

// ── Once a second ───────────────────────────────────────────────

let timer = null, last = null, beatAt = 0;
const dirty = new Set();                                                // owners of whom something changed
/** What goes wrong in here is never the end of the server. */
const safely = (what) => () => { try { what(); } catch (err) { logger.error('Machine learning: the live state', err.code ?? err.message); } };
function look() {
  const now = Date.now(), fresh = places(), all = { server: texts(fresh.server), gpu: texts(fresh.gpu) };
  const shared = Object.fromEntries(PLACES.map((name) => [name, changes(all[name], last?.[name] ?? {})])), beats = now - beatAt >= BEAT_MS;
  let minutes = MINUTES_AT_ONCE;                                         // a hundred tabs that opened in the same second are not all asked in the same one again
  last = all;
  if (beats) beatAt = now;
  for (const tab of [...tabs]) {
    if (tab.line.full()) { tab.behind = true; tab.stuckAt ??= now; if (now - tab.stuckAt > LIMITS.stillMs) { leave(tab); tab.line.cut(); } continue; }
    tab.stuckAt = null;
    if (tab.behind) { tab.whole(); continue; }
    // Once a minute by itself: a new day gives new runs, and the login may have ended.
    const minute = now - tab.askedAt >= MINUTE && minutes > 0;
    if (minute) minutes -= 1;
    if (minute && !tab.still()) { end(tab); continue; }
    tab.look(all, shared, minute || dirty.has(tab.owner), now);
    if (beats) tab.tell(': hb\n\n');
  }
  dirty.clear();
}
function start() { if (!timer) { last = null; beatAt = Date.now(); timer = setInterval(safely(look), SECOND); timer.unref(); } }
/** For the tests: once more now, and as if a minute had passed. */
export const lookNow = () => look();
export const minuteIsOver = () => { for (const tab of tabs) tab.askedAt = 0; };
function stop() { clearInterval(timer); timer = null; clearTimeout(later); later = null; pending.clear(); toldAt.clear(); dirty.clear(); }

// ── Single runs ─────────────────────────────────────────────────

// A change goes out at once when that run was quiet for a second, else when the second is over.
const pending = new Set(), toldAt = new Map();
let later = null;
function flush() {
  later = null;
  if (!available()) { pending.clear(); return; }
  const now = Date.now();
  let next = SECOND;
  for (const id of pending) {
    const wait = (toldAt.get(id) ?? 0) + SECOND - now;
    if (wait > 0) { next = Math.min(next, wait); continue; }
    pending.delete(id);
    const row = tables().q.runById.get({ id }), ears = row && byOwner.get(row.owner);
    if (!ears) continue;
    toldAt.set(id, now);
    dirty.add(row.owner);
    const text = runEvent(row);
    for (const tab of ears) tab.tell(text);
  }
  if (pending.size) later = setTimeout(safely(flush), next);
  if (toldAt.size > 1000) for (const [id, at] of toldAt) if (now - at > SECOND) toldAt.delete(id);
}
/** { id } of a run, { owner } of whom something changed, { owner, gone: [ids of runs] }. */
onTouched(({ id, owner, gone }) => {
  if (!tabs.size) return;
  if (id) { pending.add(id); later ??= setTimeout(safely(flush), 0); }
  if (owner) dirty.add(owner);
  if (!gone) return;
  for (const one of gone) { pending.delete(one); toldAt.delete(one); }
  const ears = byOwner.get(owner);
  if (ears) { const text = gone.map((one) => event('live.run', JSON.stringify({ id: one, gone: true }))).join(''); for (const tab of ears) tab.tell(text); }
});
onWork('left', endTabsOf);
// What a browser brought belongs to the account now: its tabs get everything as it is.
onWork('moved', (from, to) => { for (const tab of byOwner.get(to) ?? []) tab.behind = true; });
