import { success, error } from '../../helpers/res_helper.js';
import { textToSpeech } from '../../services/huggingface.js';
import { summarizeText } from '../../services/summarize.js';
import { CapacityError } from '../../services/swarm/errors.js';
import { takePicture } from '../../services/swarm/rateLimit.js';
import { ipHash } from '../../services/swarm/workspace.js';
import { isWorker } from '../../services/auth/workerKey.js';
import { generateImage, editImage, status, ImageError, PROVIDERS } from '../../services/imageGen/index.js';
import { sniff, pictureInfo } from '../../services/editor/sniff.js';
import logger from '../../helpers/logger.js';

// The visitor reads a plain sentence; the provider's own words are in the log.
const noPicture = (res, err, job) => {
  if (err.retryAfterMs) {
    res.set('Retry-After', String(Math.ceil(err.retryAfterMs / 1000)));
    return error(res, err.message, 429, { kind: 'limit' });
  }
  if (!(err instanceof ImageError)) logger.error(`Image ${job} failed`, err.stack);
  const failure = err instanceof ImageError ? err : new ImageError('unknown', err.message, job);
  error(res, failure.message, failure.status, { kind: failure.kind });
};

// Counted once the request is complete, so a mistake in it costs nothing. The owner is not limited,
// and neither is the PC with the graphics card when it says who it is.
const count = (req) => { if (!req.vault && !isWorker(req)) takePicture(ipHash(req)); };

export const postImageGen = async (req, res) => {
  try {
    const { prompt, provider = 'cloudflare' } = req.body || {};
    if (typeof prompt !== 'string' || !prompt.trim()) return error(res, 'Prompt is required', 400);
    if (!PROVIDERS.includes(provider)) return error(res, `Invalid provider. Use one of: ${PROVIDERS.join(', ')}`, 400);

    count(req);
    const start = Date.now();
    const result = await generateImage(prompt.trim().slice(0, 2_000), { provider });

    logger.info(`IMAGE RES | ${Date.now() - start}ms | asked=${provider} | made by ${result.model}`);
    success(res, result);
  } catch (err) { noPicture(res, err, 'make'); }
};

const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export const postImageEdit = async (req, res) => {
  try {
    const { image, prompt } = req.body || {};
    if (typeof image !== 'string' || !image) return error(res, 'Image is required', 400);
    if (typeof prompt !== 'string' || !prompt.trim()) return error(res, 'Prompt is required', 400);
    const bytes = Buffer.from(image.replace(/^data:[^,]*,/, ''), 'base64');
    const format = sniff(bytes);
    const size = TYPES[format] && pictureInfo(format, bytes);
    if (!size?.width || !size.height) return error(res, 'Send the photo as JPG, PNG or WebP.', 400);

    count(req);
    const start = Date.now();
    const result = await editImage({ bytes, type: TYPES[format], width: size.width, height: size.height }, prompt.trim().slice(0, 2_000));

    logger.info(`IMAGE EDIT RES | ${Date.now() - start}ms | made by ${result.model}`);
    success(res, result);
  } catch (err) { noPicture(res, err, 'edit'); }
};

/** What works right now, so that the pages offer nothing else. */
export const getImageTools = async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  success(res, await status());
};

export const postTTS = async (req, res) => {
  try {
    const { text, voice, lang } = req.body || {};
    if (typeof text !== 'string' || !text.trim()) return error(res, 'Text is required', 400);
    if (text.length > 200) return error(res, 'The text is too long. 200 characters is the most.', 400);

    const start = Date.now();
    const result = await textToSpeech(text, voice, lang);

    logger.info(`TTS RES | ${Date.now() - start}ms`);
    success(res, result);
  } catch (err) {
    logger.error('TTS failed', err.message);
    error(res, err.message, err.status);
  }
};

export const postSummarize = async (req, res) => {
  try {
    const { text } = req.body || {};
    if (typeof text !== 'string' || !text.trim()) return error(res, 'Text is required', 400);

    const start = Date.now();
    const result = await summarizeText(text.trim());

    logger.info(`SUMMARIZE RES | ${Date.now() - start}ms`);
    success(res, result);
  } catch (err) {
    logger.error('Summarize failed', err.message);
    if (err instanceof CapacityError) return error(res, 'The free AI models are busy right now. Please try again in a few minutes.', 429);
    error(res, 'The summary could not be made. Please try again.', 502);
  }
};
