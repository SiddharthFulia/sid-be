// AlienVault OTX — indicator reputation. Public without a key; OTX_KEY (if set)
// only raises the rate limit.
import { fetchJson, cached, required } from './_common.js';

export default {
  name: 'otx',
  description: 'AlienVault OTX indicator reputation (IP/domain/URL).',
  paramSchema: [
    { key: 'indicator', label: 'Indicator', type: 'text', placeholder: '8.8.8.8', helper: 'IP, domain, or URL', required: true, source: 'path' },
    { key: 'type',      label: 'Type',      type: 'text', placeholder: 'IPv4',    helper: 'IPv4 | IPv6 | domain | url (auto-detected if blank)', required: false, source: 'query' },
  ],
  needsKey: null,
  async run({ indicator }, { type } = {}) {
    const q = required(indicator, 'indicator');
    const key = process.env.OTX_KEY;
    // Auto-detect the OTX section from the shape of the input.
    const auto = type || (/^\d+\.\d+\.\d+\.\d+$/.test(q) ? 'IPv4' : /^https?:\/\//i.test(q) ? 'url' : 'domain');
    return cached(`otx:${auto}:${q}`, 30 * 60 * 1000, () =>
      fetchJson(`https://otx.alienvault.com/api/v1/indicators/${encodeURIComponent(auto)}/${encodeURIComponent(q)}/general`, {
        headers: key ? { 'X-OTX-API-KEY': key } : {},
      }));
  },
};
