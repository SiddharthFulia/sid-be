// urlscan.io — public scans are searchable without a key; URLSCAN_KEY (if set)
// only raises the rate limit.
import { fetchJson, cached, required } from './_common.js';

export default {
  name: 'urlscan',
  description: 'urlscan.io search index (submitted URL scans).',
  paramSchema: [
    { key: 'query', label: 'Query', type: 'text', placeholder: 'domain:google.com', helper: 'Lucene query (domain:x, ip:x, filename:x)', required: true, source: 'path' },
    { key: 'size',  label: 'Size',  type: 'number', placeholder: '5', helper: 'At most 100 results', required: false, source: 'query' },
  ],
  needsKey: null,
  async run({ query }, { size } = {}) {
    const q = required(query, 'query');
    const key = process.env.URLSCAN_KEY;
    const sz = Math.max(1, Math.min(100, parseInt(size, 10) || 5));
    return cached(`urlscan:${q}:${sz}`, 5 * 60 * 1000, () =>
      fetchJson(`https://urlscan.io/api/v1/search/?q=${encodeURIComponent(q)}&size=${sz}`, {
        headers: key ? { 'API-Key': key } : {},
      }));
  },
};
