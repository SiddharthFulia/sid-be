// A picture restyled by a hosted model (enhanced_images with the engine 'cloud'): photo and words
// stand in the row, so after a restart it begins again by itself.
//
// What it made is paid for, so it lies in a file from that moment until it stands in the picture store:
// a restart in between uploads it again and does not have it painted twice. A restart while it is being
// painted does, nobody can ask for the first one again.
//
// Gemini often refuses long instructions about keeping a face, with IMAGE_OTHER or SAFETY. Then it is
// asked once more with a short, general one, which it accepts.

import fs from 'fs';
import path from 'path';
import { halfOf } from '../../helpers/half.js';
import logger from '../../helpers/logger.js';
import { begin, define } from '../care/work/long.js';
import { enhanceImageGemini } from '../gemini.js';
import { publicImage } from '../swarm/safeFetch.js';
import { uploadSourceImage } from './cloudinaryStore.js';
import { db } from './db.js';
import { getImage, updateImage } from './enhancedImageStore.js';

const FALLBACK_PROMPT = 'Enhance the image quality. Improve sharpness, lighting, contrast, and fine details. Keep the same composition, colors, and overall scene.';

const MADE = path.join(process.cwd(), 'data', 'open-pictures');
const fileOf = (id) => path.join(MADE, `${path.basename(String(id))}.json`);
const keptFrom = (id) => fs.promises.readFile(fileOf(id), 'utf8').then(JSON.parse, () => null);
const forget = (id) => fs.promises.rm(fileOf(id), { force: true }).catch(() => {});
async function keep(id, { mimeType, base64 }) {
  try {
    await fs.promises.mkdir(MADE, { recursive: true });
    const half = halfOf(fileOf(id));
    await fs.promises.writeFile(half, JSON.stringify({ mimeType, base64 }), { mode: 0o600 });
    await fs.promises.rename(half, fileOf(id));
  } catch (err) { logger.warn(`A picture could not be kept until it is uploaded: ${err.message}`); }
}

async function paint(id) {
  const { sourceUrl, prompt } = getImage(id);
  const { type, buffer } = await publicImage(sourceUrl);
  const source = `data:${type};base64,${buffer.toString('base64')}`;
  const made = await enhanceImageGemini(source, prompt).catch((err) => {
    if (!/IMAGE_OTHER|SAFETY|RECITATION|blockReason/i.test(err.message || '')) throw err;
    logger.warn(`Gemini refused first try (${err.message.slice(0, 120)}) — retrying with softened prompt`);
    return enhanceImageGemini(source, FALLBACK_PROMPT);
  });
  await keep(id, made);
  return made;
}

define('picture', {
  over(id) {
    if (getImage(id)?.status === 'processing') return false;
    forget(id);
    return true;
  },
  async run(id) {
    const made = await keptFrom(id) ?? await paint(id);
    const kept = await uploadSourceImage(`data:${made.mimeType};base64,${made.base64}`, { id });
    updateImage(id, { status: 'completed', outputUrl: kept.url, bytes: kept.bytes || made.base64.length, completedAt: new Date().toISOString() });
    await forget(id);
  },
  fail(id, message, err) {
    forget(id);
    if (err) logger.error(`Cloud enhance ${id} failed: ${err.message}`);
    updateImage(id, { status: 'failed', error: (message ?? err.message).slice(0, 800), completedAt: new Date().toISOString() });
  },
  unfinished: () => db.prepare("SELECT imageId AS ref, createdAt FROM enhanced_images WHERE status = 'processing' AND engine = 'cloud'").all().map(({ ref, createdAt }) => ({ ref, args: null, at: Date.parse(createdAt) })),
});
export const startPicture = (id) => begin('picture', id);
