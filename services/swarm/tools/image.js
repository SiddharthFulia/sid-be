// Text to image on Cloudflare, stored on Cloudinary.

import { RUN } from '../config.js';
import { takeImage } from '../rateLimit.js';
import { generateImage } from '../../imageGen/index.js';
import { uploadChatAttachment } from '../../aiVideo/cloudinaryStore.js';

export default [
  {
    name: 'create_image',
    description: 'Create one picture from a description. The picture is shown to the person automatically; do not write a link or markdown image for it.',
    parameters: { type: 'object', properties: { prompt: { type: 'string', description: 'Vivid visual description: subject, setting, light, style' } }, required: ['prompt'] },
    label: () => 'Creating an image',
    async run({ prompt }, ctx) {
      if (ctx.count('images') > RUN.imagesPerRun) return { ok: false, text: 'Image limit for this message reached.' };
      if (!takeImage(ctx.workspaceId, RUN.imagesPerDay)) return { ok: false, text: 'This workspace has used its images for today. They reset at midnight UTC.' };
      const text = String(prompt).slice(0, 1_200);
      const img = await generateImage(text, { provider: 'cloudflare', signal: ctx.signal });
      const { url } = await uploadChatAttachment(img.image);
      ctx.checkStop();
      ctx.setImage(url);
      ctx.emit('image.created', { url, prompt: text });
      return { text: 'The image was created and is shown to the person below your answer.', detail: text };
    },
  },
];
