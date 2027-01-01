// /gpu-worker/ml-*: what the PC with the graphics card says about the runs of the machine learning section.
// services/ml/README.md, "The worker of the graphics card". The route asks for the worker's token first.

import zlib from 'zlib';
import logger from '../../helpers/logger.js';
import { GPU_WORKER_TOKEN, NODE_ENV } from '../../helpers/constants.js';
import { refuse } from '../../helpers/refuse.js';
import { isWorker } from '../../services/auth/workerKey.js';
import * as card from '../../services/ml/card.js';
import { MlError } from '../../services/ml/errors.js';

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
export const getJob = safely(async (req, res) => bytes(res, await card.takeJob(req.params.runId, worker(req))));
export const getPiece = safely(async (req, res) => {
  const { pack } = await card.pieceFor(req.params.runId, count(req.params.pass), count(req.params.part), worker(req));
  if (!pack) return res.status(204).end();
  res.setHeader('X-Piece-Sum', zlib.crc32(pack).toString(16).padStart(8, '0'));
  return bytes(res, pack);
});
export const postKeep = safely(async (_req, res, body) => ok(res, await card.keep(body)));
export const postProgress = safely((_req, res, body) => ok(res, card.progress(body)));
export const postComplete = safely(async (_req, res, body) => ok(res, await card.complete(body)));
export const postFailed = safely(async (_req, res, body) => ok(res, await card.failed(body)));
export const postStopped = safely(async (_req, res, body) => ok(res, await card.stopped(body)));
