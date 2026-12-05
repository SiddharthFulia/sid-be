// Cloudinary cleanup for Sentinel recordings. The worker owns uploads
// (cloudinary_upload.py into sentinel/<sessionId>/); the BE only ever
// DESTROYS by the public_ids stored on the recordings row. mp4s live as
// resource_type 'video', events.jsonl as 'raw'. Failures are non-fatal —
// deletion of the DB row proceeds regardless, mirroring deleteImageByUrl
// in services/aiVideo/cloudinaryStore.js.

import { v2 as cloudinary } from 'cloudinary';
import {
  CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET,
} from '../../helpers/constants.js';
import logger from '../../helpers/logger.js';

let _configured = false;
function configure() {
  if (_configured) return true;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) return false;
  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });
  _configured = true;
  return true;
}

async function destroyOne(publicId, resourceType) {
  if (!publicId) return { ok: true, result: 'noop' };
  try {
    const r = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
    return { ok: r?.result === 'ok' || r?.result === 'not found', result: r?.result };
  } catch (e) {
    return { ok: false, result: e.message };
  }
}

export async function destroyRecordingAssets(recording) {
  if (!recording) return [];
  if (!configure()) {
    logger.warn('[sentinel] Cloudinary not configured — skipping asset destroy');
    return [];
  }
  const results = await Promise.all([
    destroyOne(recording.raw_public_id, 'video'),
    destroyOne(recording.annotated_public_id, 'video'),
    destroyOne(recording.events_public_id, 'raw'),
  ]);
  const failed = results.filter(r => !r.ok);
  if (failed.length) {
    logger.warn(`[sentinel] Cloudinary destroy issues for recording ${recording.id}: ${failed.map(f => f.result).join(', ')}`);
  }
  return results;
}
