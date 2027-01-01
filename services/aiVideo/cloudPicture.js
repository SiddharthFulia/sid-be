// A picture restyled by a hosted model (enhanced_images with the engine 'cloud'): photo and words
// stand in the row, so after a restart it begins again by itself.
//
// Gemini often refuses long instructions about keeping a face, with IMAGE_OTHER or SAFETY. Then it is
// asked once more with a short, general one, which it accepts.

import logger from '../../helpers/logger.js';
import { begin, define } from '../care/work/long.js';
import { enhanceImageGemini } from '../gemini.js';
import { publicImage } from '../swarm/safeFetch.js';
import { uploadSourceImage } from './cloudinaryStore.js';
import { db } from './db.js';
import { getImage, updateImage } from './enhancedImageStore.js';

const FALLBACK_PROMPT = 'Enhance the image quality. Improve sharpness, lighting, contrast, and fine details. Keep the same composition, colors, and overall scene.';

define('picture', {
  over: (id) => getImage(id)?.status !== 'processing',
  async run(id) {
    const { sourceUrl, prompt } = getImage(id);
    const { type, buffer } = await publicImage(sourceUrl);
    const source = `data:${type};base64,${buffer.toString('base64')}`;
    const made = await enhanceImageGemini(source, prompt).catch((err) => {
      if (!/IMAGE_OTHER|SAFETY|RECITATION|blockReason/i.test(err.message || '')) throw err;
      logger.warn(`Gemini refused first try (${err.message.slice(0, 120)}) — retrying with softened prompt`);
      return enhanceImageGemini(source, FALLBACK_PROMPT);
    });
    const kept = await uploadSourceImage(`data:${made.mimeType};base64,${made.base64}`, { id });
    updateImage(id, { status: 'completed', outputUrl: kept.url, bytes: kept.bytes || made.base64.length, completedAt: new Date().toISOString() });
  },
  fail(id, message, err) {
    if (err) logger.error(`Cloud enhance ${id} failed: ${err.message}`);
    updateImage(id, { status: 'failed', error: (message ?? err.message).slice(0, 800), completedAt: new Date().toISOString() });
  },
  unfinished: () => db.prepare("SELECT imageId AS ref, createdAt FROM enhanced_images WHERE status = 'processing' AND engine = 'cloud'").all().map(({ ref, createdAt }) => ({ ref, args: null, at: Date.parse(createdAt) })),
});
export const startPicture = (id) => begin('picture', id);
