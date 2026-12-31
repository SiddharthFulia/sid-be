// /qr-saves/* — public shareable QR library. Owner identity is a
// browser fingerprint hash passed as X-QR-Owner: <hex>. No accounts.

import { Router } from 'express';
import { maybeVault } from '../../services/auth/vault.js';
import { limitLane } from '../../services/limits/lanes.js';
import {
  postCreate, getList, getOne, deleteOne, patchOne,
} from '../../controllers/qrSaves/index.js';
import { largeBody } from '../../services/limits/bodies.js';

const router = Router();

router.post(  '/qr-saves',      maybeVault, limitLane('qr'), largeBody('POST /qr-saves'), postCreate);
router.get(   '/qr-saves',      getList);
router.get(   '/qr-saves/:id',  getOne);
router.patch( '/qr-saves/:id',  patchOne);
router.delete('/qr-saves/:id',  deleteOne);

export default router;
