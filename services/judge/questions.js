// Which questions this server has: the list beside their copy (scripts/copy-algo.mjs). The API and the judge both ask here, and
// neither has to read a question for it.

import fs from 'node:fs';
import { limitsOf } from './shared/run/limits.js';

const { slugs } = JSON.parse(fs.readFileSync(new URL('shared/list.json', import.meta.url), 'utf8'));

/** { section, level, core, time?, memory?, sections? } or null. */
export const questionOf = (slug) => (typeof slug === 'string' && Object.hasOwn(slugs, slug) ? slugs[slug] : null);
/** What stateOf(problem, lang) of shared/code/state.js says about the question here, or null without it. */
export function stateHere(slug, lang) {
  const question = questionOf(slug);
  if (!question) return null;
  const { time, memory } = limitsOf(question, lang);
  return `${question.core}.${time}.${memory}`;
}
