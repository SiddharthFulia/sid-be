// What a room is, how it feels and what is missing, from the list of things seen
// in the video. Without a usable answer there are general ideas, so the reading
// is never empty.

import { askJson } from '../askJson.js';
import logger from '../../helpers/logger.js';

const RULES = `You are an interior designer who critiques rooms from object-detection summaries.
You receive a list of items detected in a room video and the percentage of unused space.
You must respond with a SINGLE JSON object and NO prose, in this exact shape:

{
  "roomType": "Short label like 'Living room · approx 3 m × 4 m'",
  "toneNotes": ["3 short observations about lighting/palette/mood, one per item"],
  "missing": [
    { "label": "Item that's missing (e.g. 'Floor lamp')", "why": "One short reason, ≤ 14 words" }
  ]
}

Return 3-5 missing items. Keep every string under 90 chars. No markdown, no code fences.`;

const words = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 140) : '');
const list = (v) => (Array.isArray(v) ? v : []);

function check(raw) {
  const missing = [];
  for (const m of list(raw.missing)) {
    const label = words(m?.label);
    if (label && missing.length < 6 && !missing.some((x) => x.label === label)) missing.push({ label, why: words(m.why) });
  }
  if (!missing.length) return null;
  return { roomType: words(raw.roomType) || 'Indoor space', toneNotes: list(raw.toneNotes).map(words).filter(Boolean).slice(0, 5), missing };
}

const general = (detected) => ({
  roomType: detected.length ? `Indoor space · ${detected.length} items detected` : 'Indoor space',
  toneNotes: ['These are general ideas, because the designer did not answer this time'],
  missing: [
    { label: 'Floor lamp',         why: 'Layered lighting reads warmer than a single ceiling source' },
    { label: 'Plant or greenery',  why: 'Biophilia softens corners and adds depth' },
    { label: 'Art or photography', why: 'Wall area above eye-line is the easiest fill' },
  ],
});

export async function critiqueRoom({ detected, spaceGapPct }) {
  const seen = detected.map((d) => `${d.label} (conf ${(d.conf * 100).toFixed(0)}%, in ${(d.stability * 100).toFixed(0)}% of frames)`).join('; ');
  try {
    const { data } = await askJson({
      name: 'room', system: RULES, check, maxTokens: 1_500, temperature: 0.4,
      user: `Room scan summary:\nDetected items: ${seen || '(nothing detected)'}\nEstimated unused space: ${spaceGapPct}%\n\nCritique this room. Return the JSON only.`,
    });
    return data;
  } catch (err) {
    logger.warn(`[room] general ideas instead of a critique: ${err.message}`);
    return general(detected);
  }
}
