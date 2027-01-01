// One entry of the catalogue, written short. entry() makes it whole.
//
//   at        'GET /api/chess/games/:id', the address as in routes/. A line that stays open: 'SOCKET /ws/rooms'
//             A route that is open at its end stands with a *: 'GET /api/nasa/*'
//   what      what it does, one sentence for the owner, not for a machine
//   page      where the site uses it: '/play', a list of addresses, or null: no page does
//   who       'everyone' (usual), 'vault' (the owner), 'worker' (the PC with the graphics card, by its secret),
//             'player' (somebody who plays: with a ticket for the rooms, or logged in as a player)
//   limit     in words, null when there is none of its own. How large a picture may be comes from services/limits/bodies.js
//   service   who does the work behind it, null when the server does it alone
//   kind      'category/part', the older grouping: api_metrics and older pages use the category
//   query, body, header    names of what can be sent, `name!` when it must be, `name:number` when it is no text, `name=example`
//   example   an address that can be tried as it is
//   keep      seconds the answer is kept
//   from      the address the server asks, with {places}; never a key

import { LARGE } from '../limits/bodies.js';

const TEXT = 'text';
const field = (source) => (words) => {
  const [, name, must, type = TEXT, example] = /^([\w.-]+)(!?)(?::(\w+))?(?:=(.*))?$/s.exec(words);
  return { name, type, required: must === '!', source, ...(example !== undefined && { example: type === 'number' ? Number(example) : example }) };
};
const PLACE = /:(\w+)/g;
/** An order with a key can be sent again: the same one twice is made once (orderKey in services/queues/keys.js). */
const ORDERS = new Set(['/ai-video/generate', '/image-enhance', '/lipsync', '/audio', '/music/generate', '/mesh/generate', '/room/analyze', '/room/render', '/deepfake/generate', '/yt-dl', '/combine', '/combine/:id/again',
  '/edit/upload', '/edit/process', '/realism/save-from-url', '/cinema', '/cinema/:projectId/render', '/cinema/render/:renderId/resume', '/sentinel/sessions', '/sentinel/sessions/:id/start',
  '/swarm/messages', '/editor/projects/:id/renders', '/editor/media/:id/clean', '/toolbox/jobs'].map((path) => `POST /api${path}`));
const AUTH = { vault: 'vault', worker: 'worker-token' };

export const entry = (section) => ({ at, what, page = null, who = 'everyone', limit: said = null, service = null, kind, query = [], body = [], header = [], example, keep = 0, from = null, tags, ...more }) => {
  const [method, endpoint] = at.split(' '), [category, subcategory = null] = kind.split('/');
  const limit = [said, LARGE[at.replace(' /api/', ' /')]?.brings].filter(Boolean).join('; ') || null;
  return {
    endpoint, method, section, what, page, who, limit, service,
    // From before there were sections. Older pages and the System Oracle read these.
    category, subcategory, description: what, upstream: from, upstream_name: service, auth_required: AUTH[who] || false, rate_limit: limit, cache_ttl_sec: keep,
    params: [...[...endpoint.matchAll(PLACE)].map(([, name]) => field('path')(`${name}!`)), ...query.map(field('query')), ...body.map(field('body')), ...[...header, ...(ORDERS.has(at) ? ['Idempotency-Key'] : [])].map(field('header'))],
    example_url: example ?? endpoint, tags: tags || [category, subcategory].filter(Boolean),
    ...more,
  };
};
