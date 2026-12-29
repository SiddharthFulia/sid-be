// Looks every five minutes whether the rocket launches are due; when and how
// often the source is really asked is decided in services/launches.js.

import { keepLaunches } from '../services/launches.js';

export default { name: 'launches_refresh', schedule: '*/5 * * * *', handler: keepLaunches };
