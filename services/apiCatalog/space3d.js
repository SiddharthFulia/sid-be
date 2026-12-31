// 3D models from words or a picture, a furnished room, and scenes to walk around in.
import { laneLimit } from '../limits/lanes.js';
import { ASSIST, GROQ, PC_AND_STORE, UPLOADS } from './said.js';
import { PROMPT_CHARS } from '../scene3d.js';
import { entry } from './entry.js';

const MODELS = '/ai/3d', ROOM = '/ai/3d/room';

export default [
  { at: 'POST /api/ai/scene', kind: 'ai/assist', page: MODELS, service: GROQ, limit: `${ASSIST}; ${PROMPT_CHARS.toLocaleString('en-US')} letters`, body: ['prompt!=a lighthouse on a rock'], what: 'Builds a small scene of simple shapes from a description.' },

  { at: 'POST /api/mesh/generate', kind: 'mesh/generate', page: MODELS, service: PC_AND_STORE, limit: `${laneLimit('model')}; 600 letters`,
    body: ['prompt!=a wooden chair', 'model=shap-e', 'steps:number=32', 'seed:number', 'guidance:number', 'negativePrompt', 'meshQuality', 'textureQuality', 'textureResolution:number', 'polygonTarget:number', 'imageUrl'],
    what: 'Orders a 3D model from a description, or from a picture where the kind of model can do that.' },
  { at: 'GET /api/mesh/status/:jobId', kind: 'mesh/status', page: MODELS, what: `Says how far a 3D model is, and where to find the finished one. ${UPLOADS}` },
  { at: 'GET /api/mesh/list', kind: 'mesh/list', page: MODELS, query: ['status', 'page:number=1', 'pageSize:number=24'], example: '/api/mesh/list?pageSize=24', what: 'Lists the 3D models of all visitors, the newest first. The pictures they were made from are only shown to the browser they came from and to the owner.' },
  { at: 'GET /api/mesh/file/:jobId', kind: 'mesh/stream', page: MODELS, keep: 3600, what: 'Sends a 3D model that is kept in the database. Newer models are in the picture store and come from there.' },
  { at: 'DELETE /api/mesh/:jobId', kind: 'mesh/library', page: MODELS, who: 'vault', what: 'Deletes one 3D model.' },

  { at: 'POST /api/room/analyze', kind: 'room/analyze', page: ROOM, service: 'ffmpeg and the Python service on this server, a language model (Groq), the picture store (Cloudinary)', limit: `${laneLimit('room')}; 120 MB`, body: ['video!:file'], what: 'Looks at a short video of a room, finds the furniture in it and proposes how to furnish the room anew.' },
  { at: 'POST /api/room/render', kind: 'room/render', page: ROOM, who: 'vault', service: PC_AND_STORE, body: ['jobId!', 'pickedItems!:array'], what: 'Orders a video of a room with the furniture that was picked for it.' },
  { at: 'GET /api/room/status/:jobId', kind: 'room/status', page: ROOM, what: `Says how far the new furnishing of a room is, with what was found in the room and the finished video. ${UPLOADS} The PC with the graphics card reads its orders here too.` },
  { at: 'DELETE /api/room/:jobId', kind: 'room/library', who: 'vault', what: 'Deletes a room that was to be furnished anew, with its files. No page calls it.' },

  { at: 'GET /api/splat-sample/:slug', kind: 'room/splat', page: '/ai/3d/splat', example: '/api/splat-sample/bonsai.ksplat', what: 'Sends one of the three sample scenes to walk around in: a bonsai, a truck, a garden.' },
].map(entry('space3d'));
