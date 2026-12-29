// ipify — public IP echo. Called from here it answers with this server's own
// address, so the OSINT page asks ipify from the browser instead.
import { fetchJson, cached } from './_common.js';

export default {
  name: 'ipify',
  description: 'Your public IP address, as other sites see it. Keyless.',
  paramSchema: [],
  needsKey: null,
  async run() {
    return cached('ipify', 60 * 1000, () =>
      fetchJson('https://api.ipify.org?format=json'));
  },
};
