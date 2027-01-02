// The judge: takes the next press out of the line, as long as there is a free slot, and sees it through to its result.
// It runs in a process of its own (workers/judge.js). What is waiting stands in the file (store.js), so it can end at any
// time: what it had at work comes again, with its old place in the line.

import fs from 'node:fs';
import os from 'node:os';
import logger from '../../helpers/logger.js';
import { receive } from './broker.js';
import { Built } from './built.js';
import { BEAT_MS, FULL_MS, MB, PRESS, ROOM } from './config.js';
import { seqOf, stoppedResult } from './events.js';
import { Maker } from './maker.js';
import { order as inOrder } from './order.js';
import { Broken, Refused, Stopped, press } from './press.js';
import * as store from './store.js';
import { callApi } from './wire.js';

const LOOK_MS = 1000;                                  // nobody has to say that there is work: it is found within this time
const TIDY_MS = 20_000;
const isRoomy = () => os.freemem() / MB > ROOM.freeMb;

/** The lowest priority for this process and everything it starts from now on: the API and the site come first. */
export function stepBack(nice = PRESS.nice) {
  let ids = [0];
  try { ids = fs.readdirSync('/proc/self/task').map(Number); } catch { /* not Linux */ }
  for (const id of ids) try { os.setPriority(id, nice); } catch { /* a thread that has just ended */ }
}

/** How many cores were at work since the last question. */
function meter() {
  const read = () => os.cpus().reduce((sum, { times }) => { const all = Object.values(times).reduce((a, b) => a + b, 0); return { busy: sum.busy + all - times.idle, all: sum.all + all }; }, { busy: 0, all: 0 });
  let was = read(), own = process.cpuUsage(), at = Date.now();
  return () => {
    const now = read(), mine = process.cpuUsage(own), ms = Math.max(1, Date.now() - at), cores = os.cpus().length;
    const busy = now.all > was.all ? ((now.busy - was.busy) / (now.all - was.all)) * cores : 0;
    was = now; own = process.cpuUsage(); at = Date.now();
    return { busy, own: (mine.user + mine.system) / 1000 / ms };
  };
}

/** What a visitor may choose: every language with the versions that are set up, the usual one marked. */
const offer = (LANGUAGES, { languages: here = {} }) => LANGUAGES.map(({ id, name, standard, versions }) => {
  const there = versions.filter((v) => here[id]?.includes(v.id)), usual = there.find((v) => v.id === standard) ?? there[0];
  return { id, name, ready: there.length > 0, versions: there.map((v) => ({ id: v.id, name: v.name, ...(v.standard && { standard: v.standard }), default: v === usual })) };
});

/**
 * rooms: { state, check, open, sweep }, room.js. languages: languages.js. slots: how many run at the same moment. With one, the
 * next press is prepared beside it: its room is open and its first input made when the one before is over.
 */
export function startJudge({ rooms, languages, slots: many = PRESS.slots, exitMs = 8000 }) {
  const name = `${process.pid}-${store.newId().slice(0, 8)}`, slots = Array.from({ length: Math.max(2, many) }, () => ({ maker: new Maker(), at: null }));
  let fit = false, why = 'The judge has just started.', list = [], second = false, roomy = isRoomy(), lag = 0, working = 0, nth = 0, gaveWay = 0, broke = 0, stopping = false, resting = false, looking = false;
  const used = meter(), timers = [], atTheGate = new Map();                  // at → enter
  const refused = new Map();                           // id → how often its room didn't open
  const built = PRESS.keepBuilt ? new Built({ alive: (id) => Boolean(store.runOf(id)) }) : null;

  // A full disk: nothing can be written down, so nobody new begins, and only now and then somebody tries again. What is at work goes on.
  let fullUntil = 0;
  const full = () => Date.now() < fullUntil;
  const fault = (what, err) => { if (err.code === 'SQLITE_FULL') fullUntil = Date.now() + FULL_MS; logger.error(`[judge] ${what}`, err.code ?? err.message); };

  // ── What it says ──

  const hello = () => wire.send({ type: 'hello', runs: slots.filter((s) => s.at).map(({ at }) => at.run.id) });
  /** An API that has just come hears what has happened until now. */
  const allAgain = () => { hello(); for (const { at } of slots) for (const { seq, is, text } of at?.events ?? []) wire.send({ type: 'event', id: at.run.id, seq, is, old: true }, text); };
  const beat = () => {
    const state = rooms.state();
    if (fit && !state.ok) { fit = false; why = state.why; lookAtRoom(); }
    if (fit) list = offer(languages, state);
    store.beat(name, { slots: !fit ? 0 : second ? many : 1, most: many, ok: fit, why: fit ? null : why, languages: list });
  };

  // ── One press ──

  /** Resolves when it may use the processor, or when nobody wants it any more. */
  const gate = (at) => new Promise((go, no) => {
    const enter = () => {
      atTheGate.delete(at);
      if (at.stop.signal.aborted) { go(); return; }
      // The file can be out of reach for a moment. Then this press breaks, and the place is free for the next one.
      try { store.begin(at.run.id, name); } catch (err) { no(err); return; }
      at.working = true;
      working += 1;
      gaveWay = 0;
      go();
    };
    at.stop.signal.addEventListener('abort', enter, { once: true });
    atTheGate.set(at, enter);
    openGate();
  });
  /** Who was chosen first gets the place first, also when the room of the next one is ready sooner: that one may need a minute. */
  const mayEnter = (at) => working + slots.filter(({ at: one }) => one && !one.working && !one.why && one.nth < at.nth).length < many;
  const openGate = () => { for (const [at, enter] of atTheGate) if (mayEnter(at)) enter(); };

  async function work(slot, run) {
    const at = { run, events: [], tests: [], total: 0, working: false, stop: new AbortController(), why: null, nth: ++nth }, { id, turn } = run;
    slot.at = at;
    const tell = (event) => {
      if (event.type === 'test') { const { type, n, ...test } = event; at.tests.push(test); } else at.total = event.total;
      const seq = seqOf(turn, event), is = event.type, text = JSON.stringify({ ...event, ...(is === 'compiling' && turn > 1 && { again: true }), at: Date.now() });
      at.events.push({ seq, is, text });
      wire.send({ type: 'event', id, seq, is }, text);
    };
    // The same program with the same tests may have got its result while this one waited.
    const over = (end) => {
      const mine = store.end(id, name, end);
      refused.delete(id);
      if (mine) { broker.settle(id, end.code === 'BROKEN' ? 'failed' : 'done'); wire.send({ type: 'over', id }); }
      return mine;
    };
    const done = (result, more = {}) => over({ status: 'done', result, ...more });
    try {
      const same = store.sameRun(run.same);
      if (same) { over({ made: same }); return; }
      const order = store.orderOf(id);
      if (!order) { over({ status: 'failed', code: 'BROKEN' }); return; }
      const { file } = languages.find((l) => l.id === run.lang);
      const { result, cpuMs } = await press({ order: { ...order, file }, rooms, maker: slot.maker, tell, signal: at.stop.signal, gate: () => gate(at), keeper: built?.of(run, rooms.builtKey) });
      broke = 0;
      // Its time depends on the moment, so a program that was too slow may try again.
      done(result, { cpuMs, again: result.verdict !== 'time' });
      if (!['compile', 'time'].includes(result.verdict)) store.learn(run, result.took);
    } catch (err) {
      const cpuMs = err.cpuMs ?? 0;
      if (err instanceof Stopped && at.why === 'visitor') {
        done(stoppedResult(run, at.tests, at.total), { cpuMs });
      } else if (err instanceof Stopped) store.giveBack(id, name, { free: true, cpuMs });
      else if (err instanceof Refused) over({ status: 'failed', code: err.code, ...(err.code === 'INPUT' && { result: { code: err.code, message: err.message } }), cpuMs });
      else {
        logger.error('[judge] a press broke', err instanceof Broken ? `${err.message} ${String(err.detail ?? '').slice(0, 300)}` : err.stack);
        broke += 1;
        // Its room didn't open: it was never begun, and that may be because others have only just left theirs. Too many at the
        // same moment says nothing about the room either.
        const full = err.message === 'TOO_MANY', out = full || err.message === 'NO_ROOM', times = (refused.get(id) ?? 0) + 1, free = out && times <= PRESS.refused;
        if (out) { if (refused.size > 1000) refused.clear(); refused.set(id, times); }
        if (full) broke -= 1; else if (broke >= 2 || out) lookAtRoom();
        if (!free && run.attempt >= PRESS.attempts) over({ status: 'failed', code: 'BROKEN', cpuMs });
        else store.giveBack(id, name, { free, cpuMs });
      }
    } finally {
      slot.at = null;
      if (at.working) working -= 1;
      openGate();
      hello();                                         // what went back into the line isn't at work any more
      look();
    }
  }

  // ── Who is next ──

  /** The second one only while nobody else on this machine notices. To prepare one needs nothing but memory. */
  const mayBegin = () => { const busy = slots.filter((s) => s.at).length; return fit && !checking && !stopping && !resting && busy < slots.length && (busy === 0 || (many > 1 ? second : roomy)); };
  /** What was only prepared behind another one goes back into the line at once. */
  function sendBack() {
    const behind = slots.filter((s) => s.at && !s.at.working).map((s) => s.at).sort((a, b) => a.nth - b.nth).slice(Math.max(0, many - working));
    for (const at of behind) { at.why = 'ending'; at.stop.abort(); }
  }
  /** The next one was chosen while the one before still runs. When somebody else stands before it by now, it goes back. */
  function giveWay() {
    const at = slots.map((s) => s.at).find((one) => one && !one.working && !one.why);
    if (!at || working < many || gaveWay >= 3) return;   // a room was opened for nothing each time, so not for ever
    const { waiting, running, ...more } = store.line(), mine = running.find((r) => r.id === at.run.id);
    if (!mine || inOrder([...waiting.filter((r) => !r.stop), mine], { ...more, running: running.filter((r) => r.startedAt) })[0].ip === mine.ip) return;
    gaveWay += 1;
    at.why = 'ending';
    at.stop.abort();
  }
  function look() {
    if (looking || full()) return;
    looking = true;
    try {
      for (const run of store.stoppedWaiting()) if (store.endWaiting(run.id, 'done', null, stoppedResult(run))) { broker.settle(run.id, 'done'); wire.send({ type: 'over', id: run.id }); }
      giveWay();
      while (mayBegin()) {
        const { waiting, ...more } = store.line(), next = inOrder(waiting.filter((r) => !r.stop), more)[0];
        if (!next) break;
        if (next.attempt >= PRESS.attempts) { store.endWaiting(next.id, 'failed', 'BROKEN'); broker.settle(next.id, 'failed'); continue; }
        if (!store.claim(next.id, name)) continue;
        work(slots.find((s) => !s.at), store.runOf(next.id)).catch((err) => fault('a press could not be ended', err));
      }
    } catch (err) { fault('the line could not be read', err); } finally { looking = false; }
  }

  function checkStops() {
    const at = slots.filter((s) => s.at), stops = store.stops();
    // At work, and in no slot: its end could not be written down. It goes back into the line.
    if (!full()) for (const id of stops.keys()) if (!at.some((s) => s.at.run.id === id) && store.giveBack(id, name)) logger.warn('[judge] a press whose end could not be written down goes back into the line');
    if (!at.length) return;
    for (const { at: { run, stop, why: because }, at: one } of at) {
      if (because) continue;
      // Deleted: nobody wants it any more.
      if (!stops.has(run.id)) { one.why = 'gone'; stop.abort(); } else if (stops.get(run.id)) { one.why = 'visitor'; stop.abort(); }
    }
  }

  // ── The room ──

  let checking = null, again = null;
  /** One that only didn't open just now is tried again a few times. Meanwhile nobody new begins, and no program runs without its walls: every room looks for itself. */
  async function lookedAt() {
    for (let i = 0; ; i++) {
      const { ok, missing = [] } = await rooms.check(), state = rooms.state(), fine = ok && state.ok;
      if (fine || stopping || i >= ROOM.tryMs.length || !state.ok || missing.some((m) => m.wall !== 'room')) return { fine, missing, state };
      await new Promise((go) => setTimeout(go, ROOM.tryMs[i]));
    }
  }
  function lookAtRoom() {
    checking ??= (async () => {
      try {
        const { fine, missing, state } = await lookedAt();
        fit = fine;
        why = state.why ?? (missing.length ? 'The place where programs run is not ready.' : null);
        if (!fit) logger.error(`[judge] no room, nothing runs: ${missing.map((m) => `${m.wall} ${String(m.detail ?? m.why ?? '').slice(0, 300)}`).join(', ') || state.why}`);
        broke = 0;
      } catch (err) { fit = false; why = 'The place where programs run is not ready.'; logger.error('[judge] the room could not be checked', err.code ?? err.message); }
      clearTimeout(again);
      if (!fit && !stopping) { again = setTimeout(lookAtRoom, ROOM.againMs); again.unref(); }
      // When that can't be written down right now the next beat says it.
      try { beat(); } catch (err) { fault('it could not say that it is there', err); }
    })().finally(() => { checking = null; look(); });
    return checking;
  }

  // ── Begin ──

  const back = store.takeBack(name);
  if (back) logger.info(`[judge] ${back} cut off by a restart, back in the line`);
  const wire = callApi({
    came: allAgain,
    hear: (m) => {
      if (m.type === 'look') look();
      else if (m.type === 'stop') { checkStops(); built?.tidy(m.id); }
      else if (m.type === 'lag') lag = m.ms;
    },
  });
  const broker = receive({ heard: look, isOver: (id) => { const run = store.runOf(id); return !run || run.finishedAt ? (run?.code === 'BROKEN' ? 'failed' : 'done') : null; } });
  const every = (ms, name, what) => { timers.push(setInterval(() => { try { what(); } catch (err) { fault(name, err); } }, ms)); };
  every(BEAT_MS, 'it could not say that it is there', () => { if (!full()) beat(); });
  let tidying = null;
  const tidy = () => { tidying = null; try { if (store.tidy() && !stopping) { tidying = setTimeout(tidy, 25); } } catch (err) { fault('old runs could not be deleted', err); } };
  every(TIDY_MS, 'what was built could not be tidied', () => { built?.tidy(); if (!full()) tidying ??= setTimeout(tidy, 0); });
  every(LOOK_MS, 'the line could not be looked at', () => { checkStops(); look(); });
  every(ROOM.lookMs, 'the computer could not be looked at', () => {
    const { busy, own } = used(), at = working;
    roomy = isRoomy();
    // A program takes one core at most, so what is above that is somebody else.
    second = roomy && Math.max(0, busy - own - at) < ROOM.othersBusy && lag < ROOM.lagMs;
    if (roomy) look();
  });
  for (const { maker } of slots) maker.warm();
  const ready = lookAtRoom();

  return {
    name, ready, look,
    busy: () => slots.filter((s) => s.at).length,
    /** A restart is coming: nothing new begins, and what is at work may end. rest(false): nobody came, it goes on. */
    rest(on) { resting = on; if (on) sendBack(); else look(); },
    /** Nothing new, a moment for what is at work, and the rest goes back into the line. */
    async stop() {
      if (stopping) return;
      stopping = true;
      sendBack();
      const until = Date.now() + exitMs;
      while (slots.some((s) => s.at) && Date.now() < until) await new Promise((ok) => setTimeout(ok, 20));
      for (const { at } of slots) if (at && !at.why) { at.why = 'ending'; at.stop.abort(); }
      for (const end = Date.now() + 2500; slots.some((s) => s.at) && Date.now() < end;) await new Promise((ok) => setTimeout(ok, 20));
      timers.forEach(clearInterval);
      clearTimeout(tidying);
      await broker.close();
      wire.close();
      for (const { maker } of slots) maker.close();
      store.closeTables();
    },
  };
}
