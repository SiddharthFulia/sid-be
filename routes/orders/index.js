// /orders/* - what became of an order, line by line (services/queues).

import { Router } from 'express';
import { getLog } from '../../controllers/orders/index.js';
import { maybeVault } from '../../services/auth/vault.js';

const router = Router();

router.get('/orders/:queue/:job/log', maybeVault, getLog);

export default router;
