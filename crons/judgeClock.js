// Once a day: is there a newer gVisor for the room in which programs of visitors run? Only when the owner
// has switched that on in the settings (services/care/judge.js); it is off after the setup.

import { start } from '../services/care/index.js';
import { clock } from '../services/care/judge.js';

export default {
  name: 'judge_clock',
  schedule: '40 4 * * *',         // 04:40 in India, after the copy of the database
  handler: () => clock(start),
};
