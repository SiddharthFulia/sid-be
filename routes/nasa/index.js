// NASA + third-party API proxy — keeps API keys off the FE.
// Express 5 wildcard syntax: matches /nasa/planetary/apod, /proxy/iss, etc.

import { Router } from 'express';
import { getLaunchPicture, getNasa } from '../../controllers/nasa/index.js';

const router = Router();

router.get('/nasa/{*endpoint}',  getNasa);
router.get('/proxy/{*endpoint}', getNasa);
router.get('/launch-pictures/:file', getLaunchPicture);

export default router;
