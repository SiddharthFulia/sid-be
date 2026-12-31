// Making pictures, changing them, and making them larger or sharper.
import { laneLimit } from '../limits/lanes.js';
import { DRAWN, PRIVATE_ONE } from './said.js';
import { entry } from './entry.js';

const IMAGE = '/ai/image';
const HOSTED = 'Cloudflare Workers AI';

export default [
  { at: 'POST /api/generate-image', kind: 'tools/image', page: [IMAGE, '/ai/vision'], service: `${HOSTED}, Hugging Face when that fails`, limit: `${DRAWN}; the first 2,000 characters count`, body: ['prompt!=a red fox in the snow', 'provider'],
    what: 'Makes a picture from a description and gives it back at once. The PC with the graphics card calls it too, when a 3D model needs a picture first.' },
  { at: 'POST /api/image-edit', kind: 'tools/image', page: '/ai/vision', service: HOSTED, limit: `${DRAWN}; JPG, PNG or WebP`, body: ['image!', 'prompt!'],
    what: 'Changes a photo the way it was described.' },
  { at: 'GET /api/image-tools', kind: 'tools/image', page: [IMAGE, '/ai/vision'], what: 'Says which ways of making and changing pictures work right now, so that the page only offers those.' },

  { at: 'POST /api/image-enhance', kind: 'imageEnhance/generate', page: ['/ai/video', IMAGE], service: 'The PC with the graphics card, or Google Gemini if that is switched on; the picture store (Cloudinary) keeps the files', limit: `${laneLimit('picture')}; adult descriptions only for the owner`,
    body: ['prompt!', 'dataUrl', 'imageUrl', 'type=fast', 'engine=atelier', 'workflow', 'steps:number', 'denoise:number', 'cfg:number', 'width:number', 'height:number', 'model', 'negativePrompt'],
    what: 'Orders a picture from the picture studio, new or made from one that was sent along.' },
  { at: 'GET /api/image-enhance/status/:imageId', kind: 'imageEnhance/status', page: ['/ai/video', IMAGE, '/ai/image/:id'], what: `Says how far a picture of the picture studio is, and where to find the finished one. The photo and the words it was made from are only told to the browser that ordered it and to the owner. ${PRIVATE_ONE} The PC with the graphics card reads its orders here too.` },
  { at: 'GET /api/image-enhance/list', kind: 'imageEnhance/list', page: ['/ai/video', IMAGE], limit: '100 in one answer', query: ['status', 'type', 'engine', 'visibility', 'page:number=1', 'limit:number=24'], example: '/api/image-enhance/list?limit=24',
    what: 'Lists the pictures of all visitors, the newest first, and only finished ones unless others are asked for. The photos and words they were made from are only shown to the owner, and so are private pictures.' },
  { at: 'DELETE /api/image-enhance/:imageId', kind: 'imageEnhance/library', page: IMAGE, who: 'vault', what: 'Deletes one picture of the picture studio.' },
  { at: 'POST /api/image-enhance/bulk', kind: 'imageEnhance/bulk', page: IMAGE, who: 'vault', limit: '100 at once', body: ['action!=make-public', 'ids!:array'], what: 'Deletes the picked pictures of the picture studio, makes them private or shows them to everybody.' },
].map(entry('pictures'));
