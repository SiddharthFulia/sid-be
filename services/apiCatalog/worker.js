// The PC with the graphics card: how it gets its work and reports back. Its program is
// worker.py in another repository; routes/gpuWorker/index.js is the other end.
import { WORKER_FLOOR } from '../diskRoom.js';
import { entry } from './entry.js';

const GB = 1024 ** 3;
const done = 'where the finished file lies';
const lane = (part, name, a, { id = 'jobId', url = 'outputUrl!', where = done, says = ['message', 'step:number', 'total:number'] } = {}) => [
  { at: `POST /api/gpu-worker/${name}-progress`, part, body: [`${id}!`, ...says], what: `Says how far ${a} is, for the page that waits for it.` },
  { at: `POST /api/gpu-worker/${name}-complete`, part, body: [`${id}!`, url], what: `Says that ${a} is done and ${where}.` },
  { at: `POST /api/gpu-worker/${name}-failed`, part, body: [`${id}!`, 'error'], what: `Says that ${a} did not work out, and why.` },
];

export default [
  { at: 'POST /api/gpu-worker/register', part: 'lifecycle', body: ['workerId!', 'role'], what: 'A sign of life. From it the site knows that the PC is there.' },
  { at: 'GET /api/gpu-worker/next-job', part: 'lifecycle', query: ['workerId', 'role'], what: 'Asks for the next video to make, when the queue has nothing for the PC or is not there.' },

  ...lane('video', 'job', 'a video', { url: 'videoUrl!', says: ['message', 'step:number', 'totalSteps:number', 'estimatedSeconds:number', 'logLine'], where: `${done}. A language model writes a line about it, and a film goes on to its next shot` }),
  ...lane('image', 'image', 'a picture', { id: 'imageId', says: ['logLine', 'status'] }),
  ...lane('lipsync', 'lipsync', 'a lip sync', { says: ['logLine!'] }),
  ...lane('audio', 'audio', 'a piece of audio', { says: ['logLine!'], url: 'outputUrl', where: `${done}, or what was said in it` }),

  { at: 'GET /api/gpu-worker/mesh-job/:jobId', part: 'mesh', what: 'Gives the order for a 3D model.' },
  ...lane('mesh', 'mesh', 'a 3D model', { url: 'glbUrl!' }),
  { at: 'POST /api/gpu-worker/mesh-complete-binary', part: 'mesh', limit: '512 MB', body: ['jobId!', 'glb!:file', 'elapsedMs:number'], what: 'Takes the finished 3D model itself into the database. The program on the PC does not use it any more, it puts the models at Cloudinary.' },

  { at: 'GET /api/gpu-worker/deepfake-job/:jobId', part: 'deepfake', what: 'Gives the order for a swapped face or a copied voice.' },
  ...lane('deepfake', 'deepfake', 'a swapped face or a copied voice'),

  { at: 'GET /api/gpu-worker/yt-job/:jobId', part: 'ytdl', what: 'Gives the order for a download from YouTube.' },
  { at: 'POST /api/gpu-worker/yt-progress', part: 'ytdl', body: ['jobId!', 'percent:number', 'message'], what: 'Says how far a download is.' },
  { at: 'POST /api/gpu-worker/yt-complete/:jobId', part: 'ytdl', limit: `5 GB, and ${Math.round(WORKER_FLOOR / GB)} GB of the disk stay free`, body: ['file!:file', 'title', 'duration:number'], what: 'Brings the downloaded file to this server, where the visitor gets it.' },
  { at: 'POST /api/gpu-worker/yt-failed', part: 'ytdl', body: ['jobId!', 'error'], what: 'Says that a download did not work out, and why.' },

  ...lane('room', 'room', 'the video of a room', { url: 'mp4Url!', says: ['message'] }),
].map(({ part, ...e }) => entry('worker')({ who: 'worker', kind: `gpuWorker/${part}`, ...e }));
