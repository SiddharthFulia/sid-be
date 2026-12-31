// 3D models from words or a picture, a furnished room, and scenes to walk around in.
import { ASSIST, GROQ, PC_AND_STORE } from './said.js';
import { PROMPT_CHARS } from '../scene3d.js';
import { entry } from './entry.js';

const MODELS = '/ai/3d', ROOM = '/ai/3d/room';

export default [
  { at: 'POST /api/ai/scene', kind: 'ai/assist', page: MODELS, service: GROQ, limit: `${ASSIST}; ${PROMPT_CHARS.toLocaleString('en-US')} letters`, body: ['prompt!=a lighthouse on a rock'], what: 'Builds a small scene of simple shapes from a description.' },

  { at: 'POST /api/mesh/generate', kind: 'mesh/generate', page: MODELS, service: PC_AND_STORE, limit: '600 letters',
    body: ['prompt!=a wooden chair', 'model=shap-e', 'steps:number=32', 'seed:number', 'guidance:number', 'negativePrompt', 'meshQuality', 'textureQuality', 'textureResolution:number', 'polygonTarget:number', 'imageUrl'],
    what: 'Orders a 3D model from a description, or from a picture where the kind of model can do that.' },
  { at: 'GET /api/mesh/status/:jobId', kind: 'mesh/status', page: MODELS, what: 'Says how far a 3D model is, and where the finished one lies.' },
  { at: 'GET /api/mesh/list', kind: 'mesh/list', page: MODELS, query: ['status', 'page:number=1', 'pageSize:number=24'], example: '/api/mesh/list?pageSize=24', what: 'Lists the 3D models of all visitors, the newest first.' },
  { at: 'GET /api/mesh/file/:jobId', kind: 'mesh/stream', page: MODELS, keep: 3600, what: 'Sends a 3D model that is kept in the database. Newer ones lie at Cloudinary and come from there.' },
  { at: 'DELETE /api/mesh/:jobId', kind: 'mesh/library', page: MODELS, who: 'vault', what: 'Deletes a 3D model.' },

  { at: 'POST /api/room/analyze', kind: 'room/analyze', page: ROOM, service: 'ffmpeg and the Python service on this server, Groq, Cloudinary', limit: '120 MB', body: ['video!:file'], what: 'Looks at a short video of a room, finds what stands in it and proposes how to furnish it.' },
  { at: 'POST /api/room/render', kind: 'room/render', page: ROOM, who: 'vault', service: PC_AND_STORE, body: ['jobId!', 'pickedItems!:array'], what: 'Orders the video of the room with the furniture that was picked.' },
  { at: 'GET /api/room/status/:jobId', kind: 'room/status', page: ROOM, what: 'Says how far a room is, with what was found and the finished video. The PC reads its orders here too.' },
  { at: 'DELETE /api/room/:jobId', kind: 'room/library', who: 'vault', what: 'Deletes a room with its files. No page calls it.' },

  { at: 'GET /api/splat-sample/:slug', kind: 'room/splat', page: '/ai/3d/splat', example: '/api/splat-sample/bonsai.ksplat', what: 'Sends one of the three sample scenes to walk around in: a bonsai, a truck, a garden.' },
].map(entry('space3d'));
