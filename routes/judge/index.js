// /judge/*: a visitor's program on our own server. The whole contract is services/judge/README.md. The door with its rules
// about origins stands in app.js, before the CORS rules of the site.

import { Router } from 'express';
import { deleteRun, getEvents, getLanguages, postRun } from '../../controllers/judge/index.js';

const router = Router();

router.get(   '/judge/languages',       getLanguages);
router.post(  '/judge/runs',            postRun);
router.get(   '/judge/runs/:id/events', getEvents);
router.delete('/judge/runs/:id',        deleteRun);

export default router;
