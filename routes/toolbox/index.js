// Tools section: saved work, ffmpeg jobs for what a browser can't do well, and a
// helper that names the right tool. The older /tools and /osint/tools routes are
// different features.
//
// Everything belongs to the caller's key: the header X-Toolbox-Key, 32 characters of
// Crockford base32 made in the browser, any case, dashes allowed. It is also the code
// that brings the work to another device. Only its hash is stored, and it is never
// part of an address. /files opens with a signed link instead, good for 12 to 24
// hours; &download=1 makes it a download with a name.
//
//   Work  { id, tool, title, bytes, createdAt, updatedAt }
//   Job   { id, kind, name, status: queued|running|done|failed, position, progress 0..1, error, outName, outBytes, seconds, url,
//           createdAt, expiresAt }. position 1 = next; the job at work and those of the editor count too. seconds is the length of the result.
//
//   GET    /limits -> every limit, jobsLeft, workerOnline, kinds, and roomBytes: the largest file that is taken right now.
//   GET    /work?tool= -> { items: [Work], usedBytes, maxBytes, keepDays }, newest first      GET /work/:id -> Work + { data }
//   PUT    /work/:id { tool, title?, data } -> Work. Creates or replaces. The browser makes the id, 12-40 of [A-Za-z0-9_-];
//          it is only unique for its key. data is any JSON. The last save wins.
//   DELETE /work/:id      DELETE /work -> everything of this key is gone: work, jobs and files.
//   POST   /jobs?kind=&name=&options=<JSON>, the file as the body -> 202 { job }. Then poll GET /jobs/:id.
//   GET    /jobs -> { items: [Job] }      DELETE /jobs/:id stops it and removes the files.
//   POST   /help { question } -> { picks: [{ slug, why }], say, model }. Up to 5 picks, best first; none when `say` asks back.
//
// Kinds and options (services/toolbox/kinds.js; unknown ones are refused):
//   video-convert { to: mp4|webm|mov|mkv }            video-compress { level: small|medium|high, height?: 1080|720|480|360 } or { targetMb: 1..190 }
//   video-trim { from, to }                           video-crop { x, y, w, h }, pixels of the upright picture
//   video-resize { width?, height? }                  video-rotate { turn: 0|90|180|270, flip?: h|v }
//   video-speed { speed: 0.25..4, keepPitch }         video-mute {}
//   video-gif { from?, to?, width: 160..960, fps: 5..30 }, at most 30 s
//   audio-extract { to: mp3|wav|m4a|ogg }             audio-convert { to: mp3|wav|m4a|ogg|flac, kbps?: 64..320 }
//   audio-tempo { tempo: 0.5..2, semitones: -12..12 } audio-normalize { lufs: -30..-8, to: mp3|wav|m4a|ogg|flac }
//
// Answers are { status, message, data }, errors { status: false, message, code, retryAfterMs? }:
//   400 TOOLBOX_KEY, VALIDATION, CUT_OFF   403 LINK   404 NOT_FOUND (also for what belongs to somebody else)   409 WORK_FULL
//   413 TOO_LARGE, FILES_FULL   415 UNSUPPORTED   429 RATE_MINUTE, RATE_DAY, JOBS_USED, WORK_USED, TOO_MANY_JOBS, HELP_USED
//   503 BUSY, HELP_OFF   507 DISK_FULL

import { Router } from 'express';
import { requireKey } from '../../services/toolbox/key.js';
import { editorErrors } from '../../controllers/editor/index.js';
import { orderKey } from '../../services/queues/keys.js';
import * as c from '../../controllers/toolbox/index.js';

const toolbox = Router();
toolbox.get('/files/:id', c.getFile);

toolbox.use(requireKey, c.countCall);
toolbox.get('/limits', c.getLimits);

toolbox.get('/work', c.listWork);
toolbox.delete('/work', c.deleteAll);
toolbox.get('/work/:id', c.getWork);
toolbox.put('/work/:id', c.putWork);
toolbox.delete('/work/:id', c.deleteWork);

toolbox.post('/jobs', orderKey, c.postJob);
toolbox.get('/jobs', c.listJobs);
toolbox.get('/jobs/:id', c.getJob);
toolbox.delete('/jobs/:id', c.deleteJob);

toolbox.post('/help', c.postHelp);

toolbox.use(editorErrors);

const router = Router();
router.use('/toolbox', toolbox);
export default router;
