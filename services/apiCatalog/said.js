// What many entries say with the same words. The numbers come from where they are set.
import { LIMITS } from '../swarm/config.js';

export const ASSIST = `${LIMITS.assistPerMinute} a minute and ${LIMITS.assistPerDay} a day for one address; no limit for the owner`;
export const DRAWN = `${LIMITS.picturesPerMinute} a minute and ${LIMITS.picturesPerDay} a day for one address, making and changing together; no limit for the owner`;

export const PC_AND_STORE = 'The PC with the graphics card; the picture store (Cloudinary) keeps the files';
export const GROQ = 'Groq';
export const FFMPEG = 'ffmpeg, on this server';

export const STORE = 'The picture store (Cloudinary)';

// Who sees what. How it is held: services/auth/vaultOnly.js.
export const PRIVATE = 'Private ones are only shown to the owner.';
export const PRIVATE_ONE = 'A private one only opens for the owner.';
export const UPLOADS = 'Files that were sent in are only shown to the browser they came from and to the owner.';   // services/auth/madeBy.js
export const LIST_OF_OWNER = 'Only the owner gets the list, for everybody else it is empty.';

// The pages that show whether the PC is there. They all ask through src/lib/workerStatus.js of the site.
export const PAGES_WITH_PC = [
  '/ai', '/ai/video', '/ai/video/:id', '/ai/video/cinema/:id', '/ai/video/cinema/render/:renderId', '/ai/video/realism', '/ai/video/realism/job/:jobId',
  '/ai/video/lipsync', '/ai/video/lipsync/:id', '/ai/video/showreel', '/ai/image', '/ai/image/:id', '/ai/audio', '/ai/audio/:id', '/ai/3d', '/ai/3d/room',
  '/ai/vision', '/ai/vision/sentinel', '/deepfake', '/settings', '/machine', '/yt-dl',
];
