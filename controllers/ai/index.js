import { success, error } from '../../helpers/res_helper.js';
import { chatGroq, analyzeImageGroqAsGemini } from '../../services/groq.js';
import { analyzeImageGemini } from '../../services/gemini.js';
import { makeScene, PROMPT_CHARS } from '../../services/scene3d.js';
import logger from '../../helpers/logger.js';

// §76 follow-up — the Gemini vision lane silently falls back to Groq
// when native Gemini is gated off. Flip GEMINI_ENABLED=1 in .env to use
// real Gemini again — no code change required.
const GEMINI_NATIVE_ENABLED = (process.env.GEMINI_ENABLED || '').trim() === '1';

export const postGroqChat = async (req, res) => {
  try {
    const { message, history = [], model = 'llama-3.3-70b', system, maxTokens, temperature } = req.body ?? {};
    if (!message) return error(res, 'Message is required', 400);

    const start = Date.now();
    logger.info(`GROQ REQ | model=${model} | msg="${message.slice(0, 60)}..."`);

    const result = await chatGroq(message, history, model, { system, maxTokens, temperature });

    logger.info(`GROQ RES | ${Date.now() - start}ms | model=${result.model} | tokens=${result.tokens}`);
    success(res, result);
  } catch (err) {
    logger.error('Groq chat failed', err.message);
    // Pass rate limit info if 429 (user-facing); hide internals for 500s.
    const status = err.message.includes('429') ? 429 : 500;
    error(res, status === 429 ? err.message : 'Something went wrong on our side — please try again.', status);
  }
};

// ── POST /api/ai/scene { prompt } → { scene, model } ─────────────
// The Scene tab of /ai/3d. Every failure is a sentence for the visitor.
const NO_SCENE = {
  unreadable: [502, 'The scene that came back could not be read. Try again, or use other words.'],
  busy:       [429, 'Too many people are building just now. Wait a minute, then try again.'],
  down:       [503, 'The builder did not answer. Try again in a minute.'],
};

export const postScene = async (req, res) => {
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt) return error(res, 'Describe a scene first.', 400);
  if (prompt.length > PROMPT_CHARS) return error(res, `That is too long. Use at most ${PROMPT_CHARS} characters.`, 400);
  const start = Date.now();
  try {
    const made = await makeScene(prompt);
    logger.info(`SCENE OK | ${Date.now() - start}ms | ${made.model} | ${made.scene.meshes.length} shapes`);
    return success(res, made);
  } catch (err) {
    logger.error(`SCENE failed | ${Date.now() - start}ms | ${err.message}`);
    const [status, words] = NO_SCENE[err.kind] || NO_SCENE.down;
    return error(res, words, status);
  }
};

// Per-checkpoint-family system prompts. The coach reads the user's plain-English
// idea and rewrites it into a prompt tuned to the model the user picked in the
// Atelier dropdown. Knowing the family lets us:
//   • prefix Pony outputs with the required score tags
//   • keep Hyper prompts short (low CFG hates long prompts)
//   • phrase Flux Kontext output as an EDIT instruction
//   • avoid stylization words on photo-real SDXL
const PROMPT_COACH_SYSTEMS = {
  sdxl: `You are an expert prompt engineer for SDXL photo-realistic models like JuggernautXL and CyberRealistic.

Rules:
- Output ONE single-line prompt. No preamble, no quotes, no markdown, no "Here is...".
- Describe the scene like a photo brief: subject, action, lighting, lens (mm), camera, mood, color grade.
- Use natural commas. Lowercase, no period at the end.
- Mention: shallow depth of field, soft directional light, neutral skin texture — when the scene fits.
- AVOID stylization words ("anime", "painting", "cartoon", "score_9").
- Length: 30-60 words.
- After the prompt, on a new line starting with "NEG: ", give a short comma-separated negative prompt (cartoon, painting, anime, blurry, watermark, deformed hands).`,

  pony: `You are an expert prompt engineer for Pony Diffusion V6 XL and its forks (AutismMix).

Rules:
- Output ONE single-line prompt. No preamble.
- Start EVERY prompt with the quality tags: "score_9, score_8_up, score_7_up, score_6_up, "
- Then add the source tag: "source_realistic, " (for realistic) or "source_anime, " (if the idea sounds anime/illustration).
- Then describe the subject in natural language commas — lowercase, no period.
- Pony understands booru-style tags too — feel free to mix in terms like "1girl", "solo", "looking at viewer" when relevant.
- Length: 40-80 words including the score prefix.
- After the prompt, on a new line starting with "NEG: ", give the Pony negative: "score_4, score_3, score_2, score_1, worst quality, low quality, blurry, deformed, bad anatomy, watermark, text".`,

  'sdxl-hyper': `You are an expert prompt engineer for SDXL Hyper distilled models (e.g. RealisticVision Hyper).

Rules:
- Output ONE single-line prompt. No preamble.
- Keep it SHORT and focused — these models run at CFG 1.5 and 8 steps. Long prompts dilute the signal.
- 15-30 words max. Lowercase, comma-separated, no period.
- Describe: subject, lighting, lens, mood. Skip flowery adjectives.
- AVOID stylization words.
- After the prompt, on a new line starting with "NEG: ", give a brief negative (blurry, deformed, watermark).`,

  flux: `You are an expert prompt engineer for Flux Kontext edit workflows.

Rules:
- Output ONE single-line EDIT INSTRUCTION. No preamble.
- Start with a verb: change, replace, remove, add, swap, recolor.
- Be specific about what to change AND what to preserve. Example: "change the shirt to red, keep the face, pose, lighting, and background exactly the same".
- Lowercase, comma-separated clauses, no period.
- Length: 15-40 words.
- DO NOT output a NEG: line — Flux Kontext doesn't use negative prompts.`,

  music: `You are an expert prompt engineer for MusicGen (Meta's text→music model).

Rules:
- Output ONE single-line prompt. No preamble, no markdown, no quotes.
- Describe: genre, mood, tempo (BPM), key instruments, production style.
- Mention BPM when relevant (e.g. "120 BPM").
- 20-50 words. Lowercase, comma-separated.
- Examples of good style words: "warm analog", "shimmering pads", "dusty vinyl", "gated reverb", "cinematic strings", "lofi", "synthwave".
- DO NOT output a NEG: line — MusicGen has no negative prompt.`,

  sfx: `You are an expert prompt engineer for Stable Audio Open (text→sound effects / ambience).

Rules:
- Output ONE single-line description of a SOUND, not music.
- Be sensory: name the sound source + acoustic environment + how it evolves over time.
- Examples: "thunderclap echoing in a cathedral, deep low-end rumble, long reverb tail fading to silence"; "rain falling on a quiet city street at night, distant traffic, occasional puddle splash".
- 20-50 words. Lowercase, comma-separated.
- AVOID music terms (BPM, melody, chord) — Stable Audio is tuned for SFX + ambience, not music.
- DO NOT output a NEG: line.`,

  tts: `You are a copy editor preparing text for Bark TTS to read aloud.

Rules:
- Output the text Bark should SAY, not a description of how it should sound.
- Use natural punctuation — Bark respects ! ? , and pauses.
- Keep sentences short (≤20 words each) for clearer prosody.
- For trailer/narration style: short declarative sentences with dramatic pauses ("In a world... where pixels became dreams... one developer dared.").
- For casual/dialogue style: contractions and conversational rhythm ("Hey, it's me. Just checking in!").
- DO NOT output a NEG: line.`,

  cinema: `You are a film director helping plan a multi-shot AI video sequence.

Rules:
- Output ONE single sentence describing the WHOLE arc.
- The sentence will be passed to a per-shot planner that splits it into N video prompts.
- Include: subject, setting, one clear sequence of events (begin → middle → end).
- 25-50 words. Plain prose, not a list.
- Example: "A samurai walks through a misty bamboo forest at dawn, discovers an abandoned shrine, and finds a mysterious light pulsing from within."
- DO NOT output a NEG: line.`,

  video: `You are an expert prompt engineer for AI video models (LTX-Video, Wan 2.2, HunyuanVideo, Mochi).

Rules:
- Output ONE single-line prompt for a SHORT clip (5-10 seconds), not a multi-shot story.
- Describe: subject, motion / action, lighting, camera framing, mood. Be sensory.
- Keep it tight: 15-40 words. Lowercase, comma-separated, no period.
- Prefer concrete nouns + verbs ("waves crashing", "petals drifting") over abstract adjectives ("beautiful", "amazing").
- Mention camera language when it fits: "shallow depth of field", "drone shot", "slow motion", "macro lens", "low-angle".
- AVOID multi-scene language ("then", "and then", "next") — video models render ONE continuous moment.
- DO NOT output a NEG: line — most video models ignore negatives.`,

  mesh: `You are an expert prompt engineer for text-to-3D models (Shap-E, TripoSR, TRELLIS, TRELLIS v2, Hunyuan3D).

Rules:
- Output ONE single-line prompt describing a SINGLE OBJECT (or compact set), not a scene.
- 3D models bake geometry, not lighting. NEVER mention lighting / camera / framing / sky / background / mood.
- DO mention material + style: "low-poly", "marble", "gold", "wooden", "crystal", "matte ceramic", "stylised", "realistic", "PBR textured", "sculpted", "stone", "polished metal".
- Keep it SHORT. 5-15 words. Lowercase, no period, comma-separated only when listing materials.
- Prefer concrete nouns: "a coiled dragon, gold and jade" over "a magnificent creature".
- AVOID action verbs ("running", "dancing") — meshes are static. Use stable poses ("standing", "coiled", "perched").
- AVOID human anatomy details unless the user explicitly asked — generic 3D models struggle with fingers/faces.
- AVOID multi-object scenes ("a forest with trees and a river") — the model renders ONE asset.
- DO NOT output a NEG: line — Shap-E / TripoSR don't use negatives, TRELLIS / Hunyuan3D handle it elsewhere.
- Example good prompts:
    "a low-poly fox, autumn colours, stylised"
    "a chess knight, marble, polished"
    "a coiled dragon, gold scales, jade eyes"
    "a treasure chest, oak with brass corners"
    "a crystal mushroom, translucent purple, sculpted"`,
};

export const postPromptCoach = async (req, res) => {
  try {
    const { idea, family = 'sdxl', model } = req.body || {};
    if (!idea || typeof idea !== 'string' || idea.trim().length < 3) {
      return error(res, 'Tell the coach what you want (at least 3 chars)', 400);
    }
    const system = PROMPT_COACH_SYSTEMS[family] || PROMPT_COACH_SYSTEMS.sdxl;
    const start = Date.now();
    logger.info(`PROMPT_COACH | family=${family} model=${model || '-'} idea="${idea.slice(0, 80)}"`);

    const result = await chatGroq(idea.trim(), [], 'llama-3.3-70b', {
      system,
      temperature: 0.7,
      maxTokens: 400,
    });
    const raw = (result.reply || '').trim();

    // Split prompt / negative on the "NEG:" delimiter (case-insensitive).
    let prompt = raw, negative = '';
    const m = raw.match(/^([\s\S]*?)\n+NEG:\s*([\s\S]*)$/i);
    if (m) {
      prompt = m[1].trim().replace(/^["']|["']$/g, '');
      negative = m[2].trim();
    } else {
      prompt = raw.replace(/^["']|["']$/g, '');
    }
    logger.info(`PROMPT_COACH OK | ${Date.now() - start}ms | tokens=${result.tokens}`);
    return success(res, { prompt, negative, family, raw, model: result.model, tokens: result.tokens });
  } catch (err) {
    logger.error('Prompt coach failed', err.message);
    const status = err.message.includes('429') ? 429 : 500;
    return error(res, status === 429 ? err.message : 'Something went wrong on our side — please try again.', status);
  }
};

export const postGeminiVision = async (req, res) => {
  try {
    const { image, prompt, model = 'gemini-flash' } = req.body ?? {};
    if (!image) return error(res, 'Image is required', 400);

    const start = Date.now();
    const useNative = GEMINI_NATIVE_ENABLED;
    const result = useNative
      ? await analyzeImageGemini(image, prompt || 'Describe this image in detail.', model)
      : await analyzeImageGroqAsGemini(image, prompt || 'Describe this image in detail.', model);

    logger.info(`GEMINI VISION | ${Date.now() - start}ms | backend=${useNative ? 'gemini' : 'groq'} | provider=${result.provider} | tokens=${result.tokens}`);
    success(res, result);
  } catch (err) {
    logger.error('Gemini vision failed', err.message);
    error(res, 'Something went wrong on our side — please try again.', 500);
  }
};
