// /algo/*: stars, solved questions and the history of the algorithms section. The whole contract is
// services/algo/README.md. The door with its rules about origins stands in app.js, before the CORS rules of the site.

import { Router } from 'express';
import { deleteMine, deleteRun, deleteStar, getCounts, getDays, getMine, getRun, getRuns, postRun, putSolved, putStar } from '../../controllers/algo/index.js';

const router = Router();

router.get(   '/algo/counts',      getCounts);
router.put(   '/algo/stars/:slug', putStar);
router.delete('/algo/stars/:slug', deleteStar);

router.get(   '/algo/mine',        getMine);
router.delete('/algo/mine',        deleteMine);
router.get(   '/algo/mine/days',   getDays);
router.put(   '/algo/mine/solved', putSolved);

router.post(  '/algo/runs',        postRun);
router.get(   '/algo/runs',        getRuns);
router.get(   '/algo/runs/:id',    getRun);
router.delete('/algo/runs/:id',    deleteRun);

export default router;
