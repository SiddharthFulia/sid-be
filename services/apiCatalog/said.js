// What many entries say with the same words. The numbers come from where they are set.
import { LIMITS } from '../swarm/config.js';

export const ASSIST = `${LIMITS.assistPerMinute} a minute and ${LIMITS.assistPerDay} a day for one address, none for the owner`;
export const DRAWN = `${LIMITS.picturesPerMinute} a minute and ${LIMITS.picturesPerDay} a day for one address, making and changing together, none for the owner`;

export const PC_AND_STORE = 'The PC with the graphics card, Cloudinary keeps the files';
export const GROQ = 'Groq';
export const FFMPEG = 'ffmpeg, on this server';

export const PRIVATE = 'Private ones are only shown to the owner.';

// The pages that show whether the PC is there. They all ask through src/lib/workerStatus.js of the site.
export const PAGES_WITH_PC = [
  '/ai', '/ai/video', '/ai/video/:id', '/ai/video/cinema/:id', '/ai/video/cinema/render/:renderId', '/ai/video/realism', '/ai/video/realism/job/:jobId',
  '/ai/video/lipsync', '/ai/video/lipsync/:id', '/ai/video/showreel', '/ai/image', '/ai/image/:id', '/ai/audio', '/ai/audio/:id', '/ai/3d', '/ai/3d/room',
  '/ai/vision', '/ai/vision/sentinel', '/deepfake', '/settings', '/machine', '/yt-dl',
];
