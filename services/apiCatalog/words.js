// Short questions to a language model, voices and music.
import { laneLimit } from '../limits/lanes.js';
import { MOST_SECONDS, VISITOR_SECONDS } from '../speechToText/limits.js';
import { ASSIST, GROQ, LIST_OF_OWNER, PC_AND_STORE, UPLOADS } from './said.js';
import { entry } from './entry.js';

const AUDIO = '/ai/audio';

export default [
  { at: 'POST /api/groq', kind: 'ai/groq', service: GROQ, limit: ASSIST, body: ['message!=Hello', 'history:array', 'model', 'system', 'maxTokens:number', 'temperature:number'],
    what: 'Sends one question to a language model and gives the answer back. No page calls it any more, because the agent chat has its own way.' },
  { at: 'POST /api/ai/prompt-coach', kind: 'ai/assist', page: ['/ai/video', '/ai/image', '/ai/audio', '/ai/3d'], service: GROQ, limit: ASSIST, body: ['idea!=a cat on a roof', 'family=sdxl'],
    what: 'Turns a short idea into a good description for the kind of model that will make the picture, video, sound or 3D model.' },
  { at: 'POST /api/summarize', kind: 'tools/nlp', page: '/ai/summarize', service: 'Groq and Cloudflare Workers AI', limit: `${ASSIST}; reads the first 16,000 characters`, body: ['text!'],
    what: 'Sums up a text in two to five sentences.' },

  { at: 'POST /api/tts', kind: 'tools/audio', page: AUDIO, service: 'Google Text-to-Speech', limit: `${laneLimit('speech')}; 10 a minute and 50,000 characters a day for all visitors together; 200 characters a text`, body: ['text!', 'voice', 'lang'],
    what: 'Reads a text aloud and gives the sound back at once.' },
  { at: 'POST /api/stt', kind: 'tools/audio', page: ['/ai/chat/:chatId?', AUDIO], service: `${GROQ}, Cloudflare Workers AI when that fails; both with Whisper`,
    limit: `${laneLimit('listen')}; recordings up to 25 MB and ${MOST_SECONDS / 60} minutes, ${Math.round(VISITOR_SECONDS / 60)} minutes of sound a day for one address`, body: ['dataUrl!', 'language'],
    what: 'Writes down what is said in a recording or a film, with the time of each part.' },
  { at: 'POST /api/music/generate', kind: 'tools/audio', service: 'Hugging Face', limit: laneLimit('music'), body: ['prompt!=soft piano', 'duration:number=8'],
    what: 'Makes a short piece of music from a description. No page calls it, because the audio studio makes its music on the PC with the graphics card.' },

  { at: 'POST /api/audio', kind: 'studio/audio', page: AUDIO, service: PC_AND_STORE, limit: `${laneLimit('audio')}; 2,000 letters for voices, 1 to 60 seconds of music or sound`,
    body: ['kind!=music', 'model', 'prompt', 'duration:number', 'voice', 'audioDataUrl', 'referenceAudioDataUrl', 'melodyAudioDataUrl', 'language', 'withLyrics:boolean'],
    what: 'Orders a piece of audio: music, a sound, a voice, a copied or singing voice, a recording written down, or a song taken apart into its voices.' },
  { at: 'GET /api/audio/status/:jobId', kind: 'studio/audio', page: [AUDIO, '/ai/audio/:id'], what: `Says how far a piece of audio is, and where to find the finished file. ${UPLOADS} The PC with the graphics card reads its orders here too.` },
  { at: 'GET /api/audio/list', kind: 'studio/audio', page: AUDIO, limit: '100 in one answer', query: ['status', 'kind', 'page:number=1', 'limit:number=24'], example: '/api/audio/list?limit=24',
    what: `Lists the pieces of audio of all visitors, the newest first. ${LIST_OF_OWNER}` },
  { at: 'DELETE /api/audio/:jobId', kind: 'studio/audio', who: 'vault', what: 'Deletes one piece of audio. No page calls it, because the audio studio deletes several at once.' },
  { at: 'POST /api/audio/bulk', kind: 'studio/audio', page: AUDIO, who: 'vault', limit: '100 at once', body: ['action!=delete', 'ids!:array'], what: 'Deletes the picked pieces of audio.' },
].map(entry('words'));
