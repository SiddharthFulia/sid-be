// Making pictures, changing them, and making them larger or sharper.
import { DRAWN, PRIVATE } from './said.js';
import { entry } from './entry.js';

const IMAGE = '/ai/image';
const HOSTED = 'Cloudflare Workers AI';

export default [
  { at: 'POST /api/generate-image', kind: 'tools/image', page: [IMAGE, '/ai/vision'], service: `${HOSTED}, Hugging Face when that fails`, limit: `${DRAWN}; the first 2,000 characters count`, body: ['prompt!=a red fox in the snow', 'provider'],
    what: 'Makes a picture from a description and gives it back at once. The PC with the graphics card calls it too, when a 3D model needs a picture first.' },
  { at: 'POST /api/image-edit', kind: 'tools/image', page: '/ai/vision', service: HOSTED, limit: `${DRAWN}; JPG, PNG or WebP`, body: ['image!', 'prompt!'],
    what: 'Changes a photo the way it was described.' },
  { at: 'GET /api/image-tools', kind: 'tools/image', page: [IMAGE, '/ai/vision'], what: 'Says which ways of making and changing pictures work right now, so that the page only offers those.' },

  { at: 'POST /api/image-enhance', kind: 'imageEnhance/generate', page: ['/ai/video', IMAGE], service: 'The PC with the graphics card, or Google Gemini if that is switched on; Cloudinary keeps the files', limit: 'adult descriptions only for the owner',
    body: ['prompt!', 'dataUrl', 'imageUrl', 'type=fast', 'engine=atelier', 'workflow', 'steps:number', 'denoise:number', 'cfg:number', 'width:number', 'height:number', 'model', 'negativePrompt'],
    what: 'Orders a picture from the picture studio, new or made from one that was sent along.' },
  { at: 'GET /api/image-enhance/status/:imageId', kind: 'imageEnhance/status', page: ['/ai/video', IMAGE, '/ai/image/:id'], what: 'Says how far a picture is, and where the finished one lies.' },
  { at: 'GET /api/image-enhance/list', kind: 'imageEnhance/list', page: ['/ai/video', IMAGE], limit: '100 in one answer', query: ['status', 'type', 'engine', 'visibility', 'page:number=1', 'limit:number=24'], example: '/api/image-enhance/list?limit=24',
    what: `Lists the pictures of all visitors, the newest first. ${PRIVATE}` },
  { at: 'DELETE /api/image-enhance/:imageId', kind: 'imageEnhance/library', page: IMAGE, who: 'vault', what: 'Deletes one picture.' },
  { at: 'POST /api/image-enhance/bulk', kind: 'imageEnhance/bulk', page: IMAGE, who: 'vault', limit: '100 at once', body: ['action!=make-public', 'ids!:array'], what: 'Deletes the picked pictures, makes them private or shows them to everybody.' },
].map(entry('pictures'));
