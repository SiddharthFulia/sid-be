// Every night a copy of the database, while hardly anybody is there. How it is made,
// how many stay, and how one goes back to one: services/dbCopies/index.js.

import { makeCopy } from '../services/dbCopies/index.js';

export default {
  name: 'database_copy',
  schedule: '5 4 * * *',          // 04:05 in India, away from the sweepers of every hour
  handler: () => makeCopy('night'),
};
