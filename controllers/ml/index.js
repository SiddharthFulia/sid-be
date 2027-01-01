// HTTP side of the machine learning section. The contract is services/ml/README.md. Nothing of what a visitor
// sent or trained is ever logged here: a log line has the code of a fault and nothing else.

import logger from '../../helpers/logger.js';
import { refuse } from '../../helpers/refuse.js';
import { isTangled } from '../../helpers/jsonShape.js';
import { holdMemory } from '../../services/limits/atOnce.js';
import { NoRoom } from '../../services/diskRoom.js';
import { readAway, readBody, sizeFor } from '../../services/ml/body.js';
import { LIMITS, PIECES } from '../../services/ml/config.js';
import { turnFor } from '../../services/ml/gate.js';
import * as datasets from '../../services/ml/datasets.js';
import { MlError, invalid } from '../../services/ml/errors.js';
import { idIn, named, runIn, runInPack } from '../../services/ml/input.js';
import { takeCall, takePieceCall } from '../../services/ml/limits.js';
import { closeTabs, openTab, status } from '../../services/ml/live.js';
import { mineOf, removeAll } from '../../services/ml/mine.js';
import { samples } from '../../services/ml/models.js';
import { lookAtTable } from '../../services/ml/check.js';
import { unpack } from '../../services/ml/pack.js';
import * as runs from '../../services/ml/runs.js';
import { shownOf } from '../../services/ml/line.js';
import { runOf } from '../../services/ml/store.js';
import { eventsAfter, frame, isEnd, listen, openFor } from '../../services/ml/stream.js';
import { addressOf, loginOf, mustBe, person } from '../../services/ml/who.js';
import { tables } from '../../services/ml/schema.js';

const ok = (res, data, status = 200) => res.status(status).json({ status: true, message: 'ok', data });

/** Every step of every route: a refusal is a sentence, anything else is a fault without details. */
export const safely = (what) => async (req, res, next) => {
  try {
    // Without the door in front (app.js) anybody's page could ask: then nothing works.
    if (!res.locals.playerDoor) throw new Error('the door is missing');
    return await what(req, res, next);
  } catch (err) { return fault(err, req, res); }
};
async function fault(err, req, res) {
  if (res.headersSent) { res.destroy(); return undefined; }
  if (req.destroyed && !req.readableEnded) return undefined;
  // A body without a length comes from no browser, and one that hardly comes would be waited for. The connection is closed, a moment after the answer.
  if (!req.readableEnded && (req.headers['transfer-encoding'] || err.code === 'TOO_SLOW')) { res.setHeader('Connection', 'close'); res.once('finish', () => { setTimeout(() => req.destroy(), 500).unref(); }); } else await readAway(req);
  if (err instanceof MlError || err instanceof NoRoom) return refuse(res, err.status, err.code, err.message, err.more);
  logger.error(`machine learning: ${req.method} ${req.route?.path ?? ''}`, err.code ?? err.message);
  return refuse(res, 500, 'FAILED', 'That did not work. Try again in a minute.');
}

// ── Before the body is read ─────────────────────────────────────

const knownBy = (take) => safely((req, res, next) => { const who = mustBe(req, res); take(who); tables(); res.locals.who = who; next(); });
export const known = knownBy(takeCall);
/** A piece counts as a piece, not as a question: there can be many in a minute. */
export const knownForPiece = knownBy(takePieceCall);
const TYPE = /^application\/octet-stream/i;
export const isPack = (req) => TYPE.test(req.headers['content-type'] ?? '');

async function bytes(req, most) { return readBody(req, sizeFor(req, most)); }
async function json(req, most) {
  if (!Number(req.headers['content-length']) && !req.headers['transfer-encoding']) return {};
  const body = await bytes(req, most);
  if (isTangled(body, { deep: 20, parts: LIMITS.jsonParts })) throw invalid('body', 'The order could not be read.');
  let value;
  try { value = JSON.parse(body); } catch { throw invalid('body', 'The order could not be read.'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid('body', 'The order could not be read.');
  return value;
}
/** Large bodies wait for their turn and ask for their memory first (services/ml/gate.js, services/limits/atOnce.js). Until then nothing of them is read. */
export const holdPack = safely(async (req, res, next) => { if (!isPack(req)) return next(); await turnFor(res.locals.who.ip, res); return holdMemory(datasets.MOST)(req, res, next); });

const answer = (what) => safely((req, res) => what(req, res, res.locals.who));
const small = (what) => answer(async (req, res, who) => what(req, res, who, await json(req, 64 * 1024)));
const runId = (req) => idIn(req.params.id, 'This run'), dataId = (req) => idIn(req.params.id, 'This data set'), modelId = (req) => idIn(req.params.id, 'This model');

// ── Status and sample sets: for everybody ───────────────────────

export const getStatus = safely((req, res) => { const who = person(req, res); if (who) takeCall(who); return ok(res, status(who)); });
export const getSets = safely(async (_req, res) => {
  const { SETS } = await samples();
  res.setHeader('Cache-Control', 'private, max-age=3600');
  return ok(res, { items: SETS.map(({ id, title, task, usual, rows, features, classes, only }) => ({ id, title, task, rows: usual, features, classes, most: rows, ...(only && { only }) })) });
});

// ── Runs ────────────────────────────────────────────────────────

export const postRun = answer(async (req, res, who) => {
  let order;
  if (isPack(req)) {
    order = runInPack(unpack(await lookAtTable(await bytes(req, datasets.MOST))));
  } else order = runIn(await json(req, LIMITS.jsonBytes));
  return ok(res, { run: await runs.create(who, order) }, 202);
});
export const getRuns = answer((req, res, who) => ok(res, runs.list(who, req.query)));
export const getCompare = answer((req, res, who) => ok(res, runs.compare(who, req.query.ids)));
export const getRun = answer((req, res, who) => ok(res, { run: runs.one(who, runId(req)) }));
export const patchRun = small((req, res, who, body) => ok(res, { run: runs.name(who, runId(req), named(body.name)) }));
export const deleteRun = answer((req, res, who) => { runs.remove(who, runId(req)); return ok(res, { deleted: true }); });
export const postStop = answer((req, res, who) => ok(res, { run: runs.stop(who, runId(req)) }));
export const postPause = answer((req, res, who) => ok(res, { run: runs.pause(who, runId(req)) }));
export const postResume = small(async (req, res, who, body) => ok(res, { run: await runs.resume(who, runId(req), body) }));
export const postMove = small(async (req, res, who, body) => ok(res, { run: await runs.move(who, runId(req), body.where) }));
const count = (v) => (/^\d{1,7}$/.test(v) ? Number(v) : NaN);
export const putPiece = answer(async (req, res, who) => {
  const pass = count(req.params.pass), part = count(req.params.part);
  if (!(pass < PIECES.passes) || !(part < PIECES.parts)) throw invalid('piece', 'There is no such piece.');
  return ok(res, await runs.piece(req, who, runId(req), pass, part));
});

// ── Models ──────────────────────────────────────────────────────

export const getRunModel = answer((req, res, who) => runs.modelOfRun(who, runId(req), res));
export const getModels = answer((req, res, who) => ok(res, runs.models(who, req.query)));
export const getModel = answer((req, res, who) => runs.model(who, modelId(req), res));
export const patchModel = small((req, res, who, body) => ok(res, { model: runs.nameModel(who, modelId(req), named(body.name)) }));
export const deleteModel = answer((req, res, who) => { runs.removeModel(who, modelId(req)); return ok(res, { deleted: true }); });

// ── Everything of a visitor ─────────────────────────────────────

export const getMine = answer((req, res, who) => ok(res, mineOf(who.owner)));
export const deleteMine = small(async (req, res, who, body) => {
  if (body.sure !== true) throw invalid('sure', 'This deletes all your data sets, runs and models. Say that you are sure.');
  return ok(res, { deleted: await removeAll(who.owner) });
});

// ── Data sets ───────────────────────────────────────────────────

export const postDataset = answer(async (req, res, who) => {
  if (!isPack(req)) throw invalid('pack', 'A data set is sent as a pack.');
  return ok(res, { dataset: await datasets.add(who, await bytes(req, datasets.MOST)) }, 201);
});
export const getDatasets = answer((req, res, who) => ok(res, datasets.list(who, req.query)));
export const getDataset = answer((req, res, who) => ok(res, { dataset: datasets.one(who, dataId(req)) }));
export const getRows = answer((req, res, who) => { res.setHeader('Content-Type', 'application/octet-stream'); return datasets.rows(who, dataId(req), res); });
export const patchDataset = small((req, res, who, body) => ok(res, { dataset: datasets.change(who, dataId(req), body) }));
export const deleteDataset = answer((req, res, who) => ok(res, { deleted: true, ...datasets.remove(who, dataId(req)) }));

// ── Events ──────────────────────────────────────────────────────

const BEAT_MS = 15_000, STILL_MS = LIMITS.stillMs;
const streams = new Set();
export function closeStreams() { closeTabs(); for (const end of [...streams]) end(); }

/**
 * An answer that stays open. left(): gives its place back, gone(): what has to be done when it is over, once, from
 * whichever side. Gives over(cut). cut: the other side doesn't read, so what waits for it is thrown away and doesn't stay in memory.
 */
function keepOpen(res, left, gone) {
  const over = (cut = false) => {
    if (!streams.delete(over)) return;
    gone();
    if (cut) { res.destroy(); return; }
    res.end();
    const late = setTimeout(() => res.destroy(), STILL_MS);
    late.unref();
    res.once('close', () => clearTimeout(late));
  };
  streams.add(over);
  res.once('close', () => { over(true); left(); });
  res.on('error', () => over(true));                                   // without this a write that fails would end the whole server
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write(': hello\n\n');
  return over;
}

/** How everything is going, for a tab. Also for somebody without a key: then nothing of anybody is in it. */
export const getLive = safely((req, res) => {
  const who = person(req, res);
  if (who) takeCall(who);
  const left = openFor(who ?? { owner: null, ip: addressOf(req) }, { tab: true });
  let tab = null;
  const over = keepOpen(res, left, () => tab?.close());
  tab = openTab(who, { write: (text) => { res.write(text); }, full: () => res.writableNeedDrain, cut: () => over(true), end: () => over() }, who?.signedIn ? loginOf(req) : undefined);
  res.on('drain', () => tab.drained());
});

export const getEvents = answer(async (req, res, who) => {
  const id = runId(req);
  runOf(who.owner, id);
  let deaf = null, timer = null;
  const over = keepOpen(res, openFor(who, { run: id }), () => { deaf?.(); clearInterval(timer); });

  let last = Math.max(0, parseInt(req.query.after ?? req.headers['last-event-id'], 10) || 0);
  const here = () => streams.has(over), passing = new Map();
  const write = (event) => {
    if (!here()) return;
    if (event.seq !== null) { if (event.seq <= last) return; last = event.seq; }
    res.write(frame(event));
    if (isEnd(event.type)) over();
  };
  const read = () => new Promise((done) => {
    const late = setTimeout(() => over(true), STILL_MS), go = () => { clearTimeout(late); res.off('drain', go); res.off('close', go); done(); };
    res.on('drain', go); res.on('close', go);
  });
  // Everything after `last`, as fast as it is read: a run can have 4 MB of it, so only one event at a time is in memory for somebody who reads
  // slowly. What comes meanwhile is found by the next look; between the last look and `busy = false` nothing can happen. Of what is only told and
  // not written down the newest of each kind waits.
  let busy = false;
  const catchUp = async () => {
    busy = true;
    for (let event; here();) {
      if (res.writableNeedDrain) { await read(); continue; }
      if (([event] = eventsAfter(id, last, 1), event)) { write(event); continue; }
      const [told] = passing.values();
      if (!told) break;
      passing.delete(told.type);
      write(told);
    }
    busy = false;
  };
  const live = (event) => {
    if (!busy && !res.writableNeedDrain) { write(event); return; }
    if (event.seq === null) passing.set(event.type, event);
    if (!busy) catchUp().catch(() => over(true));
  };
  deaf = listen(id, (event) => { if (event) live(event); else over(); });
  await catchUp();
  if (!here()) return;
  const at = runOf(who.owner, id);                                     // it can't be gone: then the stream would be closed
  if (at.finishedAt) { over(); return; }
  timer = setInterval(() => { if (res.writableNeedDrain) { if (!busy) catchUp().catch(() => over(true)); } else res.write(': hb\n\n'); }, BEAT_MS);
  timer.unref();
  const { position, inLine, estimateMs, feed } = shownOf(at), say = (type, fields) => live({ seq: null, type, at: Date.now(), body: JSON.stringify(fields) });
  if (position) say('run.place', { position, inLine, estimateMs });
  if (feed) say('run.feed', feed);
});
