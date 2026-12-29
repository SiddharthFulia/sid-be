// Video editor. The older /api/edit routes are a different feature.

import { Router } from 'express';
import { requireWorkspace } from '../../services/editor/workspace.js';
import * as c from '../../controllers/editor/index.js';

const editor = Router();
editor.get('/files/:kind/:id/:which', c.getFile);

editor.use(requireWorkspace, c.countCall);
editor.get('/limits', c.getLimits);

editor.get('/media', c.listMedia);
editor.post('/media', c.postMedia);
editor.get('/media/:id', c.getMedia);
editor.put('/media/:id/chunks/:index', c.putChunk);
editor.post('/media/:id/complete', c.postComplete);
editor.post('/media/:id/clean', c.postClean);
editor.delete('/media/:id', c.deleteMedia);

editor.get('/projects', c.listProjects);
editor.post('/projects', c.postProject);
editor.get('/projects/:id', c.getProject);
editor.put('/projects/:id', c.putProject);
editor.delete('/projects/:id', c.deleteProject);
editor.post('/projects/:id/duplicate', c.postDuplicate);
editor.put('/projects/:id/overlays/:key', c.ownProject, c.readPicture, c.putOverlay);

editor.post('/projects/:id/renders', c.postRender);
editor.get('/renders', c.listRenders);
editor.get('/renders/:id', c.getRender);
editor.post('/renders/:id/stop', c.postStop);
editor.delete('/renders/:id', c.deleteRender);

editor.use(c.editorErrors);

const router = Router();
router.use('/editor', editor);
export default router;
