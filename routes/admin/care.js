// Looking after the server: services/care, scripts/care.sh.

import { Router } from 'express';
import { requireVault } from '../../services/auth/vault.js';
import { postOpen, requireCareKey } from '../../services/care/key.js';
import { fresh, getCare, getEvents, getHome, getJobs, getJudge, postForce, postJob } from '../../controllers/care/index.js';

const router = Router();

router.get( '/admin/care',                 requireVault, fresh, getCare);
router.post('/admin/care/open',            requireVault, fresh, postOpen);
router.get( '/admin/care/home',            requireVault, fresh, requireCareKey, getHome);
router.get( '/admin/care/judge',           requireVault, fresh, getJudge);
router.get( '/admin/care/jobs',            requireVault, fresh, getJobs);
router.post('/admin/care/jobs',            requireVault, fresh, requireCareKey, postJob);
router.get( '/admin/care/jobs/:id/events', requireVault, fresh, getEvents);
router.post('/admin/care/jobs/:id/force',  requireVault, fresh, requireCareKey, postForce);

export default router;
