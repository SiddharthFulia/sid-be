// /ml/*: training on the server and on the graphics card. The whole contract is services/ml/README.md.
// The door with its rules about origins stands in app.js, before the CORS rules of the site. Bodies are read by the
// controllers, after it is known who asks.

import { Router } from 'express';
import {
  deleteDataset, deleteMine, deleteModel, deleteRun, getCompare, getDataset, getDatasets, getEvents, getLive, getMine, getModel, getModels, getRows, getRun, getRunModel, getRuns, getSets, getStatus,
  holdPack, known, knownForPiece, patchDataset, patchModel, patchRun, postDataset, postMove, postPause, postResume, postRun, postStop, putPiece,
} from '../../controllers/ml/index.js';

const router = Router();

router.get( '/ml/status', getStatus);
router.get( '/ml/sets',   getSets);
router.get( '/ml/live',   getLive);

router.get(   '/ml/mine',             known, getMine);
router.delete('/ml/mine',             known, deleteMine);

router.post(  '/ml/runs',             known, holdPack, postRun);
router.get(   '/ml/runs',             known, getRuns);
router.get(   '/ml/runs/compare',     known, getCompare);
router.get(   '/ml/runs/:id',         known, getRun);
router.patch( '/ml/runs/:id',         known, patchRun);
router.delete('/ml/runs/:id',         known, deleteRun);
router.get(   '/ml/runs/:id/events',  known, getEvents);
router.post(  '/ml/runs/:id/stop',    known, postStop);
router.post(  '/ml/runs/:id/pause',   known, postPause);
router.post(  '/ml/runs/:id/resume',  known, postResume);
router.post(  '/ml/runs/:id/move',    known, postMove);
router.get(   '/ml/runs/:id/model',   known, getRunModel);
router.put(   '/ml/runs/:id/pieces/:pass/:part', knownForPiece, putPiece);

router.get(   '/ml/models',           known, getModels);
router.get(   '/ml/models/:id',       known, getModel);
router.patch( '/ml/models/:id',       known, patchModel);
router.delete('/ml/models/:id',       known, deleteModel);

router.post(  '/ml/datasets',         known, holdPack, postDataset);
router.get(   '/ml/datasets',         known, getDatasets);
router.get(   '/ml/datasets/:id',     known, getDataset);
router.get(   '/ml/datasets/:id/rows', known, getRows);
router.patch( '/ml/datasets/:id',     known, patchDataset);
router.delete('/ml/datasets/:id',     known, deleteDataset);

export default router;
