// The video of a room, from the upload to the list of what is missing in it: a copy goes to the picture
// store (the PC reads it there later), six pictures are taken out of it and looked at. The upload stays on
// the disk until that is over, so after a restart it begins again by itself.

import fs from 'fs';
import logger from '../../helpers/logger.js';
import { begin, define } from '../care/work/long.js';
import { uploadVideoBuffer } from './cloudinaryStore.js';
import { db } from './db.js';
import { appendLog } from './logStore.js';
import { analyzeRoom } from './roomPipeline.js';
import { getRoomJob, markAnalyzed, markFailed, updateProgress } from './roomStore.js';

const say = (jobId, line) => { appendLog(jobId, 'room', line); updateProgress(jobId, line); };
const setSource = db.prepare('UPDATE room_jobs SET sourceVideoUrl = ?, sourcePublicId = ? WHERE jobId = ?');
const remove = (file) => fs.promises.rm(file, { force: true }).catch(() => {});

// Without the copy in the store the room can still be looked at, only not furnished: postRenderRoom says so then.
// It is kept there under the name of the job, so a second time replaces the first.
async function keepSource(jobId, file, originalName) {
  if (getRoomJob(jobId)?.sourceVideoUrl) return;
  try {
    say(jobId, 'Uploading source video to Cloudinary…');
    const up = await uploadVideoBuffer(await fs.promises.readFile(file), jobId, { kind: 'room-source', originalName });
    const url = up?.secure_url || up?.url;
    if (url) setSource.run(url, up.public_id || null, jobId);
  } catch (err) {
    appendLog(jobId, 'room', `Cloudinary upload skipped: ${err.message}`);
    logger.warn(`[room/analyze] cloudinary skipped: ${err.message}`);
  }
}

define('room', {
  queue: 'films',
  over(jobId, { file }) {
    if (getRoomJob(jobId)?.status === 'analyzing') return false;
    remove(file);
    return true;
  },
  async run(jobId, { file, originalName }) {
    if (!fs.existsSync(file)) throw new Error('its upload is gone');
    await keepSource(jobId, file, originalName);
    const { analysis, keyframeCount, elapsedMs } = await analyzeRoom(file, { jobId });
    markAnalyzed(jobId, { analysisJson: analysis, keyframeUrls: [] });
    appendLog(jobId, 'room', `Analysis ready · ${keyframeCount} keyframes · ${elapsedMs}ms`);
    updateProgress(jobId, 'Ready · pick items to render');
    logger.info(`[room/analyze] ${jobId} done in ${elapsedMs}ms`);
    await remove(file);
  },
  fail(jobId, message, err, { file }) {
    if (file) remove(file);
    if (err) logger.error(`[room/analyze] ${jobId} failed: ${err.message}`);
    // The words of ffmpeg stay in the log above, the visitor reads these.
    const words = message ?? (/^ffmpeg (exit|produced)/.test(err?.message) ? 'That video could not be read. Try another one, an MP4 works best.' : 'Your room could not be read just now. Try again in a minute.');
    appendLog(jobId, 'room', words);
    markFailed(jobId, words);
  },
  // Without its line nobody knows where the upload lies.
  unfinished: () => db.prepare("SELECT jobId AS ref FROM room_jobs WHERE status = 'analyzing'").all(),
});
export const startAnalyze = (jobId, file, originalName) => begin('room', jobId, { file, originalName });
