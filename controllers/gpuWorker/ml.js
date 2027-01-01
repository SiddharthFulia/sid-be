// /gpu-worker/ml-*: what the PC with the graphics card says about the runs of the machine learning section.
// services/ml/README.md, "The worker of the graphics card". The route asks for the worker's token first.

import zlib from 'zlib';
import logger from '../../helpers/logger.js';
import { GPU_WORKER_TOKEN, NODE_ENV } from '../../helpers/constants.js';
import { refuse } from '../../helpers/refuse.js';
import { isWorker } from '../../services/auth/workerKey.js';
import { readBody, sizeFor } from '../../services/ml/body.js';
import * as card from '../../services/ml/card.js';
import { LIMITS, MB } from '../../services/ml/config.js';
import { MlError } from '../../services/ml/errors.js';
import { headAndRest } from '../../services/ml/pack.js';

const ok = (res, data) => res.json({ status: true, message: 'ok', data });
const may = (req) => (GPU_WORKER_TOKEN ? isWorker(req) : NODE_ENV !== 'production');
const safely = (what) => async (req, res) => {
  if (!may(req)) return refuse(res, 401, 'UNAUTHORIZED', 'Invalid worker token');
  try { return await what(req, res, req.body ?? {}); } catch (err) {
    if (err instanceof MlError) return refuse(res, err.status, err.code, err.message, err.more);
    logger.error(`machine learning, worker: ${req.route?.path ?? ''}`, err.code ?? err.message);
    return refuse(res, 500, 'FAILED', 'That did not work.');
  }
};
const worker = (req) => req.query.workerId ?? req.get('x-worker-id');
const bytes = (res, body) => { res.setHeader('Content-Type', 'application/octet-stream'); return res.end(body); };
const count = (v) => (/^\d{1,7}$/.test(v) ? Number(v) : -1);

export const postBeat = safely((_req, res, body) => ok(res, card.beat(body)));
export const getNext = safely((_req, res) => ok(res, card.nextRun()));
export const getJob = safely(async (req, res) => {
  const body = await card.takeJob(req.params.runId, worker(req));
  if (typeof body !== 'function') return bytes(res, body);
  res.setHeader('Content-Type', 'application/octet-stream');
  if (!await body(res)) throw new MlError(410, 'OVER', 'This run is over, or not for you.');
  return undefined;
});
/** What has a large part comes as a pack: its head is the body, and the packed JSON behind it goes to the disk as it is. */
const withRest = (name, most) => async (req, body) => {
  if (!/^application\/octet-stream/i.test(req.headers['content-type'] ?? '')) return body;
  const { head, rest } = headAndRest(await readBody(req, sizeFor(req, most)), LIMITS.workerJson);
  return { ...head, [name]: rest.length ? rest : null };
};
const keepIn = withRest('keep', LIMITS.keepBytes + MB), stateIn = withRest('state', LIMITS.stateBytes + LIMITS.workerJson + MB);
export const getPiece = safely(async (req, res) => {
  const { pack } = await card.pieceFor(req.params.runId, count(req.params.pass), count(req.params.part), worker(req));
  if (!pack) return res.status(204).end();
  res.setHeader('X-Piece-Sum', zlib.crc32(pack).toString(16).padStart(8, '0'));
  return bytes(res, pack);
});
export const postKeep = safely(async (req, res, body) => ok(res, await card.keep(await keepIn(req, body))));
export const postProgress = safely((_req, res, body) => ok(res, card.progress(body)));
export const postComplete = safely(async (req, res, body) => ok(res, await card.complete(await stateIn(req, body))));
export const postFailed = safely(async (_req, res, body) => ok(res, await card.failed(body)));
export const postStopped = safely(async (_req, res, body) => ok(res, await card.stopped(body)));
