// How much JSON one request may bring. Everything gets SMALL. The routes in LARGE need more, and
// each reads its body itself: largeBody() is the last step before the controller, so behind the
// login, the secret of the PC or the limit of an address. What was refused there is never kept in memory.
//
// Files that go as a form (multer) have limits of their own where they are taken in.

import express from 'express';
import { GPU_WORKER_TOKEN, NODE_ENV } from '../../helpers/constants.js';
import { jsonBody } from '../../helpers/jsonBody.js';
import { isTangled } from '../../helpers/jsonShape.js';
import { isWorker } from '../auth/workerKey.js';
import { LIMITS as CHESS } from '../chess/gameInput.js';
import { LIMITS as TRAINING } from '../ml/config.js';
import { sameOrder } from '../queues/keys.js';
import { LIMITS as CHAT } from '../swarm/config.js';
import { holdMemory } from './atOnce.js';
import { readLarge } from './readLarge.js';

const KB = 1024, MB = 1024 * KB;
/** A file of so many bytes as a data address (base64), and the words that go with it. */
const asText = (bytes, words = 64 * KB) => Math.ceil(bytes / 3) * 4 + words;
/** So many letters, whatever they are: in JSON one takes 6 bytes at most. */
const letters = (n, words = 16 * KB) => n * 6 + words;

export const SMALL = 200 * KB;
const MOST = 50 * MB;                      // as text: files of 37 MB

const picture = (mb) => ({ limit: asText(mb * MB), says: `That picture is too large. ${mb} MB is the most.`, brings: `a picture of ${mb} MB at most` });
const camera = { limit: 3 * MB, says: 'That picture is too large. 2 MB is the most.', brings: 'a picture of 2 MB at most' };      // the pages send 100 to 400 KB
const chatDocument = { limit: letters(CHAT.docChars), says: `That document is too long. ${CHAT.docChars.toLocaleString('en-US')} characters are the most.` };
const chessGame = { limit: letters(CHESS.pgn, 200 * KB), says: `That game is too long. ${CHESS.pgn.toLocaleString('en-US')} characters are the most.` };

// `files`: what is long in it is a file as a data address. The controller gets it unpacked (readLarge.js).
// `keeps`: of a large body the controller only gets these, because the rest would be copied for nothing.
export const LARGE = {
  'POST /ai-video/upload-image': { ...picture(25), files: true },
  'POST /image-enhance': { ...picture(8), files: true },
  'POST /image-edit': camera,
  'POST /face-analyze': camera,
  'POST /detect-objects': camera,
  'POST /gemini/vision': camera,
  'POST /lipsync': { limit: MOST, says: 'The portrait and the recording are too large. 37 MB together is the most.', brings: 'files of 37 MB together at most', files: true },
  'POST /audio': { limit: MOST, says: 'That recording is too large. 37 MB is the most.', brings: 'recordings of 37 MB together at most', files: true },
  'POST /stt': { limit: asText(25 * MB), says: 'That recording is too large. 25 MB is the most.', files: true },
  'POST /deepfake/generate': { limit: MOST, says: 'Those files are too large. 37 MB together is the most.', brings: 'files of 37 MB together at most', files: true },
  'POST /swarm/messages': { limit: asText(CHAT.imageBytes, letters(CHAT.attachments * CHAT.docChars + CHAT.messageChars)), says: 'That message is too large. It can hold a picture of 8 MB and three documents.', files: true },
  'POST /swarm/documents': chatDocument,
  'PUT /swarm/documents/:docId': chatDocument,
  'POST /chess/games': chessGame,
  'PATCH /chess/games/:id': chessGame,
  'POST /chess/games/bulk': { limit: 12 * MB, says: `Those games are too long. ${CHESS.upload.toLocaleString('en-US')} characters together are the most.` },
  'POST /qr-saves': { limit: 700 * KB, says: 'That QR code is too large. Its picture can have 500 KB.' },
  // The page sends 300,000 characters of saves at once (portfolio src/lib/player/sync.js), and as JSON inside JSON they get longer.
  'PUT /player/saves': { limit: 1500 * KB, says: 'That is too much progress for one request. 1.5 MB is the most.', brings: '1.5 MB in one request at most' },
  'POST /summarize': { limit: 2 * MB, says: 'That text is too long. 2 MB is the most.', brings: '2 MB of text at most' },
  'POST /agents/system/stream': { limit: 2 * MB, says: 'This conversation is too long. Start a new one.' },
  // Signed by the PC with the graphics card. A result that is refused is lost there, so nothing here is made smaller.
  'PATCH /sentinel/worker/sessions/:id': { limit: MOST, says: 'That result is too large. 50 MB is the most.', trusted: true, keeps: ['status', 'error', 'recording', 'attempt'] },
};
const WORKER = '/gpu-worker';              // all of it: workerBody

const TOO_MUCH = 'That is too much for one request. 200 KB is the most.';
const tangled = (shape) => (_req, _res, buf, encoding) => {
  if (encoding === 'utf-8' && !isTangled(buf, shape)) return;
  throw Object.assign(new Error('not a body any page sends'), { status: 400, type: 'entity.parse.failed' });
};
const SHAPE = { deep: 100, parts: 50_000 };
/** The same look at the brackets for a parser that stands before this one in app.js. */
export const fewBrackets = tangled(SHAPE);
const [readSmall, sayTooMuch] = jsonBody(SMALL, TOO_MUCH, undefined, fewBrackets);
const readForm = express.urlencoded({ extended: true, limit: SMALL });

const plain = (path) => path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/:\w+/g, '[^/]+');
const OWN = Object.keys(LARGE).map((at) => at.split(' ')).map(([method, path]) => [method, new RegExp(`^/api${plain(path)}/?$`, 'i')]);
const FROM_WORKER = new RegExp(`^/api${WORKER}/`, 'i');
const ML = /^\/api\/ml\//i;                // reads its bodies itself, as bytes (services/ml/body.js)

/** Does the route read this one? For the parsers in app.js that stand before the one for everything. */
export const readsItself = (req) => FROM_WORKER.test(req.baseUrl + req.path) || ML.test(req.baseUrl + req.path) || OWN.some(([method, path]) => method === req.method && path.test(req.baseUrl + req.path));

/** For app.js: every body that no route reads for itself. A route that is missed here only gets the small limit. */
export const smallBodies = [(req, res, next) => (readsItself(req) ? next() : readSmall(req, res, next)), readForm, sayTooMuch];

/** The steps of a route in LARGE. `at` is the route as it stands there. Now what was ordered is known: the same one again ends here (orderKey). */
export function largeBody(at) {
  const { limit, says, trusted, files, keeps } = LARGE[at];
  const [small, refuse] = jsonBody(limit, says, undefined, trusted ? undefined : fewBrackets);
  const read = readLarge(small, { limit, files, keeps, shape: trusted ? undefined : SHAPE });
  const own = Object.assign((req, res, next) => read(req, res, next), { body: at });
  return trusted ? [own, refuse] : [holdMemory(limit, { line: true }), own, refuse, sameOrder];
}

// The PC signs each request in its header, so that is known before the body is read.
const [readSmaller, sayTooLarge] = jsonBody(MOST, LARGE['PATCH /sentinel/worker/sessions/:id'].says);
const readWorkers = readLarge(readSmaller, { limit: MOST });
export const fromWorker = (req) => (GPU_WORKER_TOKEN ? isWorker(req) : NODE_ENV !== 'production');
// What is large of a training comes as bytes (controllers/gpuWorker/ml.js): JSON of that size would be read for half a second, and nobody answered.
const [readTrainings, sayAsBytes] = jsonBody(TRAINING.workerJson, 'That is too much as JSON. The large part comes as bytes.');
// What runs on the PC, for the settings (controllers/gpuWorker/pc.js): a few numbers and words.
const [readState, sayTooLong] = jsonBody(32 * KB, 'That is too much for one look at the PC.', undefined, tangled({ deep: 10, parts: 2000 }));
const [readLines, sayTooMany] = jsonBody(64 * KB, 'Those are too many lines at once.', undefined, tangled({ deep: 6, parts: 20_000 }));
export const workerBody = [
  (req, res, next) => {
    if (!fromWorker(req)) return readSmall(req, res, next);
    const [read, refuse] = /^\/ml-/i.test(req.path) ? [readTrainings, sayAsBytes]
      : /^\/state\/?$/i.test(req.path) ? [readState, sayTooLong]
        : /^\/logs\/?$/i.test(req.path) ? [readLines, sayTooMany] : [readWorkers, sayTooLarge];
    return read(req, res, (err) => (err ? refuse(err, req, res, next) : next()));
  },
  sayTooMuch,
];
