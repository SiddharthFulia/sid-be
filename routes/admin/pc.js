// /admin/care/pc: what runs on the PC with the graphics card, and start, stop and restart there.
// /admin/pc/logs: the lines its programs print, live.

import { Router } from 'express';
import { getPc, getPcLogs, postPc } from '../../controllers/admin/pc.js';
import { requireVault } from '../../services/auth/vault.js';
import { requireCareKey } from '../../services/care/key.js';

const router = Router();

router.get( '/admin/care/pc', requireVault, getPc);
router.post('/admin/care/pc', requireVault, requireCareKey, postPc);
router.get( '/admin/pc/logs', requireVault, requireCareKey, getPcLogs);

export default router;
